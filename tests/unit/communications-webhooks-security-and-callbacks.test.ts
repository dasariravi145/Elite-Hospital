import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { getServerEnv } from '@/config/env';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import {
  getCommunicationAdminOverview,
  listNotificationsForAdmin,
  retryFailedNotificationForAdmin,
  updateTemplateApprovalStatusForAdmin,
} from '@/services/communications/communication-admin-service';
import {
  CommunicationProviderRegistry,
  createRuntimeVerificationOtpRegistry,
} from '@/services/communications/communication-providers';
import {
  orchestrateHospitalNotification,
  reconcileProviderDeliveryCallback,
} from '@/services/communications/notification-orchestrator-service';
import {
  computeHmacSha256Hex,
  signInternalWebhookPayload,
  verifyHmacSignedWebhookRequest,
  verifyResendWebhookSignature,
  verifyWhatsAppHubSignature,
} from '@/services/communications/webhook-security-service';
import {
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

function makeStaffContext(
  role: 'SUPER_ADMIN' | 'CONTENT_EDITOR',
): AuthenticatedStaffContext {
  return {
    sessionId: 'sess-1',
    staff: {
      id: 'staff-1',
      fullName: 'Hospital Ops User',
      normalizedLoginIdentifier: 'ops@elitehospital.test',
      workEmail: 'ops@elitehospital.test',
      workPhoneE164: '+919999999999',
      accountStatus: 'ACTIVE',
      mfaRequired: true,
      mfaEnrolled: true,
      linkedConsultantId: null,
      preferredLocale: 'en',
      lastLoginAtIso: '2026-11-26T00:00:00.000Z',
      passwordChangedAtIso: '2026-11-26T00:00:00.000Z',
    },
    roles: [role],
    permissions:
      role === 'SUPER_ADMIN'
        ? [
            'notifications.read',
            'notifications.manage',
            'automation.read',
            'automation.manage',
          ]
        : ['content.read', 'content.update'],
    session: {
      assuranceLevel: 'AAL2',
      mfaVerified: true,
      createdAtIso: '2026-11-26T00:00:00.000Z',
      lastActivityAtIso: '2026-11-26T00:10:00.000Z',
      lastAuthenticatedAtIso: '2026-11-26T00:00:00.000Z',
      idleExpiresAtIso: '2026-11-26T01:00:00.000Z',
      absoluteExpiresAtIso: '2026-11-26T08:00:00.000Z',
    },
  };
}

describe('Prompt 21 — Webhook Security, Out-of-Order Callbacks, OTP Isolation & Admin RBAC', () => {
  it('enforces HMAC signatures, timestamp window, and nonce replay prevention', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const commRepo = uow.getReadRepositories().communications;
    const secret = 'test-hmac-secret-at-least-32-chars-long';
    const now = new Date('2026-11-26T10:00:00.000Z');
    const rawBody = JSON.stringify({ eventId: 'evt-1', eventName: 'AppointmentConfirmed' });

    const signed = await signInternalWebhookPayload({
      secret,
      rawBody,
      now,
      nonce: 'nonce-12345678',
      correlationId: 'corr-sec-1',
    });

    const ok = await verifyHmacSignedWebhookRequest({
      secret,
      signatureHeader: signed.headers['x-eh-signature'],
      timestampHeader: signed.headers['x-eh-timestamp'],
      nonceHeader: signed.headers['x-eh-nonce'],
      rawBody,
      source: 'test_source',
      communicationRepo: commRepo,
      correlationId: 'corr-sec-1',
      now,
    });
    expect(ok.verified).toBe(true);

    // Exact replay with same nonce MUST fail
    await expect(
      verifyHmacSignedWebhookRequest({
        secret,
        signatureHeader: signed.headers['x-eh-signature'],
        timestampHeader: signed.headers['x-eh-timestamp'],
        nonceHeader: signed.headers['x-eh-nonce'],
        rawBody,
        source: 'test_source',
        communicationRepo: commRepo,
        correlationId: 'corr-sec-replay',
        now,
      }),
    ).rejects.toThrow(/replay/i);

    // Expired timestamp (>300s) MUST fail
    await expect(
      verifyHmacSignedWebhookRequest({
        secret,
        signatureHeader: signed.headers['x-eh-signature'],
        timestampHeader: signed.headers['x-eh-timestamp'],
        nonceHeader: 'nonce-fresh-9999',
        rawBody,
        source: 'test_source',
        communicationRepo: commRepo,
        correlationId: 'corr-sec-expired',
        now: new Date(now.getTime() + 400_000),
      }),
    ).rejects.toThrow(/timestamp/i);

    // Bad WhatsApp X-Hub-Signature-256 fails and valid succeeds
    const waSecret = 'wa-app-secret-123456';
    const waSig = `sha256=${await computeHmacSha256Hex(waSecret, rawBody)}`;
    await expect(
      verifyWhatsAppHubSignature({
        appSecret: waSecret,
        signatureHeader: 'sha256=deadbeef',
        rawBody,
        correlationId: 'corr-wa-bad',
      }),
    ).rejects.toThrow(/mismatch/i);
    await expect(
      verifyWhatsAppHubSignature({
        appSecret: waSecret,
        signatureHeader: waSig,
        rawBody,
        correlationId: 'corr-wa-ok',
      }),
    ).resolves.toBeUndefined();

    // Resend Svix webhook rejects invalid signature cleanly
    await expect(
      verifyResendWebhookSignature({
        signingSecret: `whsec_${btoa('1234567890abcdef')}`,
        svixId: 'msg_1',
        svixTimestamp: String(Math.floor(now.getTime() / 1000)),
        svixSignature: 'v1,invalidBase64Signature==',
        rawBody,
        correlationId: 'corr-svix-bad',
        now,
      }),
    ).rejects.toThrow(/mismatch/i);
  });

  it('handles idempotent and out-of-order delivery receipts and records opt-out suppressions', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());

    const created = await uow.inTransaction({ correlationId: 'corr-cb-seed' }, async (repos) => {
      const rec = await repos.communications.createNotificationRecord({
        outboxId: null,
        idempotencyKey: 'cb-test-1',
        eventName: 'AppointmentConfirmed',
        aggregateType: 'appointment',
        aggregateId: '44444444-4444-4444-8444-444444444444',
        aggregateRevision: 1,
        patientId: null,
        purpose: 'appointment_confirmed',
        channel: 'whatsapp',
        locale: 'en',
        recipientMasked: '+91••••3210',
        templateKey: 'appt_confirmed',
        templateVersion: 1,
        lifecycleStatus: 'PROVIDER_ACCEPTED',
        maxAttempts: 3,
        estimatedCostInr: 0.85,
        correlationId: 'corr-cb-seed',
        scheduledFor: null,
      });
      return repos.communications.updateNotificationRecord({
        notificationRecordId: rec.record.id,
        patch: {
          providerName: 'meta-whatsapp-cloud',
          providerMessageId: 'wamid.test.123',
          lastAttemptAt: new Date('2026-11-26T10:00:00.000Z'),
        },
      });
    });

    // Apply DELIVERED callback
    const deliveredRes = await reconcileProviderDeliveryCallback({
      providerName: 'meta-whatsapp-cloud',
      providerMessageId: 'wamid.test.123',
      providerEventKey: 'wa:wamid.test.123:delivered:1',
      channel: 'whatsapp',
      reportedStatus: 'DELIVERED',
      rawStatusLabel: 'delivered',
      occurredAt: new Date('2026-11-26T10:02:00.000Z'),
      correlationId: 'corr-cb-deliv',
      uow,
    });
    expect(deliveredRes.alreadyProcessed).toBe(false);
    expect(deliveredRes.appliedToRecord).toBe(true);

    // Duplicate callback is ignored idempotently
    const dupRes = await reconcileProviderDeliveryCallback({
      providerName: 'meta-whatsapp-cloud',
      providerMessageId: 'wamid.test.123',
      providerEventKey: 'wa:wamid.test.123:delivered:1',
      channel: 'whatsapp',
      reportedStatus: 'DELIVERED',
      rawStatusLabel: 'delivered',
      occurredAt: new Date('2026-11-26T10:02:00.000Z'),
      correlationId: 'corr-cb-dup',
      uow,
    });
    expect(dupRes.alreadyProcessed).toBe(true);

    // Stale out-of-order PROVIDER_ACCEPTED ("sent") callback must NEVER downgrade DELIVERED!
    const staleRes = await reconcileProviderDeliveryCallback({
      providerName: 'meta-whatsapp-cloud',
      providerMessageId: 'wamid.test.123',
      providerEventKey: 'wa:wamid.test.123:sent:0',
      channel: 'whatsapp',
      reportedStatus: 'PROVIDER_ACCEPTED',
      rawStatusLabel: 'sent',
      occurredAt: new Date('2026-11-26T10:00:30.000Z'),
      suppressionDestination: '+919876543210',
      suppressionReason: 'patient_opt_out',
      correlationId: 'corr-cb-stale',
      uow,
    });
    expect(staleRes.appliedToRecord).toBe(false);
    expect(staleRes.ignoredReason).toBe('out_of_order_or_already_terminal');

    const latestRecord = await uow
      .getReadRepositories()
      .communications.findNotificationById(created.id);
    expect(latestRecord?.lifecycleStatus).toBe('DELIVERED');
    expect(uow.communicationState.suppressions).toHaveLength(1);
    expect(uow.communicationState.suppressions[0]?.reason).toBe('patient_opt_out');
  });

  it('prohibits OTPs from async notification orchestrator / outbox and leaves disabled OTP registry safe', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const env = getServerEnv();
    const providers = new CommunicationProviderRegistry({});

    const otpAttempt = await orchestrateHospitalNotification({
      request: {
        idempotencyKey: 'otp-never-outbox',
        eventName: 'AppointmentVerificationRequested',
        aggregateType: 'appointment',
        aggregateId: '44444444-4444-4444-8444-444444444444',
        correlationId: 'corr-otp-iso',
      },
      env,
      uow,
      providers,
    });
    expect(otpAttempt.status).toBe('suppressed_or_cancelled');
    expect(otpAttempt.reasonCode).toBe('otp_isolated_direct_channel_only');

    const otpRegistry = createRuntimeVerificationOtpRegistry(env, providers);
    expect(otpRegistry.hasAnyOperationalVerificationProvider()).toBe(false);
  });

  it('enforces RBAC on Prompt 22 admin automation contracts and prevents retrying DELIVERED messages', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const env = getServerEnv();
    const providers = new CommunicationProviderRegistry({});
    const editor = makeStaffContext('CONTENT_EDITOR');
    const superAdmin = makeStaffContext('SUPER_ADMIN');

    await expect(
      getCommunicationAdminOverview({
        caller: editor,
        env,
        uow,
        providers,
        correlationId: 'corr-rbac-1',
      }),
    ).rejects.toThrow(/permission/i);

    const overview = await getCommunicationAdminOverview({
      caller: superAdmin,
      env,
      uow,
      providers,
      correlationId: 'corr-rbac-2',
    });
    expect(overview.communicationsEnabled).toBe(false);
    expect(overview.budget.dailyLimit).toBeGreaterThan(0);

    const rec = await uow.inTransaction({ correlationId: 'corr-adm-rec' }, (repos) =>
      repos.communications.createNotificationRecord({
        outboxId: null,
        idempotencyKey: 'adm-rec-delivered',
        eventName: 'AppointmentConfirmed',
        aggregateType: 'appointment',
        aggregateId: '44444444-4444-4444-8444-444444444444',
        aggregateRevision: 1,
        patientId: null,
        purpose: 'appointment_confirmed',
        channel: 'whatsapp',
        locale: 'en',
        recipientMasked: '+91••••3210',
        templateKey: 'appt_confirmed',
        templateVersion: 1,
        lifecycleStatus: 'DELIVERED',
        maxAttempts: 3,
        estimatedCostInr: 0.85,
        correlationId: 'corr-adm-rec',
        scheduledFor: null,
      }),
    );

    const list = await listNotificationsForAdmin({
      caller: superAdmin,
      uow,
      pagination: { limit: 10, offset: 0 },
      correlationId: 'corr-adm-list',
    });
    expect(list.items[0]?.recipientMasked).toBe('+91••••3210');

    await expect(
      retryFailedNotificationForAdmin({
        caller: superAdmin,
        notificationRecordId: rec.record.id,
        env,
        uow,
        providers,
        correlationId: 'corr-adm-retry-delivered',
      }),
    ).rejects.toThrow(/DELIVERED/);

    const firstTemplateId = uow.communicationState.templates[0]!.id;
    const toggled = await updateTemplateApprovalStatusForAdmin({
      caller: superAdmin,
      templateId: firstTemplateId,
      approvalStatus: 'DISABLED',
      uow,
      correlationId: 'corr-adm-tpl-disable',
    });
    expect(toggled.approvalStatus).toBe('DISABLED');
  });
});
