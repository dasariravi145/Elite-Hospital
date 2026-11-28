import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { type ServerEnv, getServerEnv } from '@/config/env';
import type {
  AppointmentEntity,
  CommunicationPreferencesEntity,
  PatientContactEntity,
} from '@/domain/appointments/types';
import {
  type CommunicationChannelProvider,
  CommunicationProviderRegistry,
  InternalStaffChannelProvider,
} from '@/services/communications/communication-providers';
import { orchestrateHospitalNotification } from '@/services/communications/notification-orchestrator-service';
import { dispatchPendingOutboxBatch } from '@/services/communications/outbox-dispatcher-service';
import { computeHmacSha256Hex } from '@/services/communications/webhook-security-service';
import {
  TEST_ORTHO_SPEC_ID,
  TEST_PRIVACY_VERSION_ID,
  TEST_VERIFIED_CONSULTANT_ID,
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

function buildTestEnv(overrides?: Partial<ServerEnv>): ServerEnv {
  return {
    ...getServerEnv(),
    COMMUNICATIONS_ENABLED: true,
    N8N_AUTOMATION_ENABLED: false,
    WHATSAPP_ENABLED: true,
    EMAIL_ENABLED: true,
    SMS_ENABLED: false,
    APPOINTMENT_REMINDERS_ENABLED: true,
    COMMUNICATION_DAILY_LIMIT: 50,
    COMMUNICATION_MONTHLY_COST_LIMIT_INR: 500,
    COMMUNICATION_WHATSAPP_ESTIMATED_INR: 0.85,
    COMMUNICATION_EMAIL_ESTIMATED_INR: 0.05,
    COMMUNICATION_MAX_RETRIES: 3,
    ...overrides,
  };
}

function seedAppointmentWithConsent() {
  const state = createDefaultTestDbState();
  const patient: PatientContactEntity = {
    id: 'pat-outbox-1',
    fullName: 'Lakshmi Narayana',
    phoneE164: '+919876543210',
    phoneLast4: '3210',
    email: 'lakshmi@example.com',
    preferredLanguage: 'en',
    isRepresentedPatient: false,
    representativeName: null,
    representativeRelationship: null,
    anonymizedAt: null,
    retentionExpiresAt: null,
    createdAt: new Date('2026-11-26T00:00:00.000Z'),
    updatedAt: new Date('2026-11-26T00:00:00.000Z'),
    version: 1,
  };
  const prefs: CommunicationPreferencesEntity = {
    id: 'pref-outbox-1',
    patientId: patient.id,
    allowPhoneCalls: true,
    allowSms: false,
    allowEmail: true,
    allowWhatsappTransactional: true,
    allowMarketingCommunications: false,
    preferredLanguage: 'en',
    consentVersion: 'v1',
    updatedAt: new Date('2026-11-26T00:00:00.000Z'),
    version: 1,
  };
  const appointment: AppointmentEntity = {
    id: '44444444-4444-4444-8444-444444444444',
    referenceCode: 'EH-2026-4444',
    patientId: patient.id,
    specialityId: TEST_ORTHO_SPEC_ID,
    requestedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
    assignedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
    consultationType: 'in_person',
    requestSource: 'WEBSITE',
    preferredDate: '2026-12-01',
    preferredSession: 'MORNING',
    confirmedStartAt: new Date('2026-12-01T04:30:00.000Z'),
    confirmedEndAt: new Date('2026-12-01T04:45:00.000Z'),
    status: 'CONFIRMED',
    privacyAcknowledgementId: TEST_PRIVACY_VERSION_ID,
    receptionVerifiedBy: null,
    patientFacingMessage: { en: 'Confirmed', te: 'నిర్ధారించబడింది' },
    preferredLanguage: 'en',
    createdAt: new Date('2026-11-26T00:00:00.000Z'),
    updatedAt: new Date('2026-11-26T00:00:00.000Z'),
    confirmedAt: new Date('2026-11-26T01:00:00.000Z'),
    cancelledAt: null,
    completedAt: null,
    retentionExpiresAt: null,
    version: 2,
  };

  state.patients.push(patient);
  state.communicationPreferences.push(prefs);
  state.appointments.push(appointment);
  state.outbox.push({
    id: '55555555-5555-4555-8555-555555555555',
    idempotencyKey: `AppointmentConfirmed:${appointment.id}:v2`,
    eventType: 'AppointmentConfirmed',
    aggregateType: 'appointment',
    aggregateId: appointment.id,
    eventVersion: 2,
    channel: 'whatsapp',
    payload: {
      appointmentId: appointment.id,
      referenceCode: appointment.referenceCode,
      preferredLanguage: 'en',
      expectedAppointmentRevision: 2,
    },
    correlationId: 'corr-outbox-1',
    deliveryStatus: 'PENDING',
    attemptCount: 0,
    maxAttempts: 3,
    nextRetryAt: null,
    sanitizedErrorCode: null,
    createdAt: new Date('2026-11-26T01:00:00.000Z'),
    processedAt: null,
  });

  return { state, appointment };
}

describe('Prompt 21 — Outbox Dispatcher, Worker Leases, Backoff Retries, Fallback & Unknown Timeout', () => {
  it('fails closed when COMMUNICATIONS_ENABLED is false without losing queued outbox rows', async () => {
    const { state } = seedAppointmentWithConsent();
    const uow = createInMemoryAppointmentUnitOfWork(state);
    const providers = new CommunicationProviderRegistry({
      internal_staff: new InternalStaffChannelProvider(),
    });

    const summary = await dispatchPendingOutboxBatch({
      env: buildTestEnv({ COMMUNICATIONS_ENABLED: false }),
      uow,
      providers,
      correlationId: 'corr-disabled',
    });

    expect(summary.mode).toBe('disabled');
    expect(summary.skippedReason).toBe('communications_disabled');
    expect(uow.state.outbox[0]?.deliveryStatus).toBe('PENDING');
  });

  it('prevents concurrent duplicate claims via atomic lease and recovers expired leases', async () => {
    const { state } = seedAppointmentWithConsent();
    const uow = createInMemoryAppointmentUnitOfWork(state);
    const t0 = new Date('2026-11-26T02:00:00.000Z');

    const claimedWorkerA = await uow.inTransaction(
      { correlationId: 'corr-claim-a' },
      (repos) =>
        repos.communications.claimPendingOutboxBatch({
          now: t0,
          limit: 10,
          workerId: 'worker-a',
          leaseSeconds: 60,
        }),
    );
    expect(claimedWorkerA).toHaveLength(1);

    // Concurrent worker B inside active lease window claims 0
    const claimedWorkerB = await uow.inTransaction(
      { correlationId: 'corr-claim-b' },
      (repos) =>
        repos.communications.claimPendingOutboxBatch({
          now: new Date('2026-11-26T02:00:30.000Z'),
          limit: 10,
          workerId: 'worker-b',
          leaseSeconds: 60,
        }),
    );
    expect(claimedWorkerB).toHaveLength(0);

    // Worker C after lease expiration (>60s) recovers stale PROCESSING row safely
    const recoveredWorkerC = await uow.inTransaction(
      { correlationId: 'corr-claim-c' },
      (repos) =>
        repos.communications.claimPendingOutboxBatch({
          now: new Date('2026-11-26T02:01:05.000Z'),
          limit: 10,
          workerId: 'worker-c',
          leaseSeconds: 60,
        }),
    );
    expect(recoveredWorkerC).toHaveLength(1);
    expect(recoveredWorkerC[0]?.leaseOwner).toBe('worker-c');
  });

  it('dispatches signed HMAC envelopes to n8n webhook and schedules retries/dead-letter on failure', async () => {
    const { state } = seedAppointmentWithConsent();
    const uow = createInMemoryAppointmentUnitOfWork(state);
    const providers = new CommunicationProviderRegistry({});
    const signingSecret = 'super-secret-n8n-hmac-key-for-testing-32';
    const capturedHeaders: Record<string, string>[] = [];
    const capturedBodies: string[] = [];

    const mockFetchOk = vi.fn(async (_url: string, init?: RequestInit) => {
      capturedHeaders.push(init?.headers as Record<string, string>);
      capturedBodies.push(String(init?.body ?? ''));
      return new Response(JSON.stringify({ accepted: true }), { status: 202 });
    });

    const env = buildTestEnv({
      N8N_AUTOMATION_ENABLED: true,
      N8N_WEBHOOK_BASE_URL: 'https://n8n.internal.elitehospital.test',
      N8N_CALLBACK_SIGNING_SECRET: signingSecret,
    });

    const summary = await dispatchPendingOutboxBatch({
      env,
      uow,
      providers,
      now: new Date('2026-11-26T03:00:00.000Z'),
      fetchImpl: mockFetchOk as unknown as typeof fetch,
      correlationId: 'corr-n8n-ok',
    });

    expect(summary.mode).toBe('n8n_webhook');
    expect(summary.sentCount).toBe(1);
    expect(uow.state.outbox[0]?.deliveryStatus).toBe('SENT');
    expect(mockFetchOk).toHaveBeenCalledTimes(1);

    const hdrs = capturedHeaders[0]!;
    const rawBody = capturedBodies[0]!;
    const expectedHex = await computeHmacSha256Hex(
      signingSecret,
      `${hdrs['x-eh-timestamp']}.${hdrs['x-eh-nonce']}.${rawBody}`,
    );
    expect(hdrs['x-eh-signature']).toBe(`sha256=${expectedHex}`);

    // Now test transient 503 failure -> backoff -> dead letter at attempt 3
    const { state: failState } = seedAppointmentWithConsent();
    const failUow = createInMemoryAppointmentUnitOfWork(failState);
    const mockFetch503 = vi.fn(async () => new Response('Unavailable', { status: 503 }));

    const t1 = new Date('2026-11-26T04:00:00.000Z');
    const step1 = await dispatchPendingOutboxBatch({
      env,
      uow: failUow,
      providers,
      now: t1,
      fetchImpl: mockFetch503 as unknown as typeof fetch,
      correlationId: 'corr-503-1',
    });
    expect(step1.retryScheduledCount).toBe(1);
    expect(failUow.state.outbox[0]?.deliveryStatus).toBe('FAILED');
    expect(failUow.state.outbox[0]?.nextRetryAt).not.toBeNull();

    const step2 = await dispatchPendingOutboxBatch({
      env,
      uow: failUow,
      providers,
      now: failUow.state.outbox[0]!.nextRetryAt!,
      fetchImpl: mockFetch503 as unknown as typeof fetch,
      correlationId: 'corr-503-2',
    });
    expect(step2.retryScheduledCount).toBe(1);

    const step3 = await dispatchPendingOutboxBatch({
      env,
      uow: failUow,
      providers,
      now: failUow.state.outbox[0]!.nextRetryAt!,
      fetchImpl: mockFetch503 as unknown as typeof fetch,
      correlationId: 'corr-503-3',
    });
    expect(step3.deadLetteredCount).toBe(1);
    expect(failUow.state.outbox[0]?.deliveryStatus).toBe('DEAD_LETTER');
  });

  it('halts fallback on DELIVERY_UNKNOWN timeout and falls back cleanly on definitive WhatsApp rejection', async () => {
    const { state, appointment } = seedAppointmentWithConsent();

    // Case A: WhatsApp timeout (DELIVERY_UNKNOWN) MUST NOT double-send via Email!
    const uowTimeout = createInMemoryAppointmentUnitOfWork(state);
    const emailSpy = vi.fn(async () => ({
      accepted: true,
      lifecycleStatus: 'PROVIDER_ACCEPTED' as const,
      providerName: 'resend-email',
      providerMessageId: 'em-1',
      isTransientFailure: false,
      isUnknownTimeout: false,
      httpStatusCode: 200,
      sanitizedErrorCode: null,
      durationMs: 12,
    }));

    const timeoutProviders = new CommunicationProviderRegistry({
      whatsapp: {
        channel: 'whatsapp',
        providerName: 'meta-whatsapp-cloud',
        isConfigured: true,
        isEnabled: true,
        async send() {
          return {
            accepted: false,
            lifecycleStatus: 'DELIVERY_UNKNOWN',
            providerName: 'meta-whatsapp-cloud',
            providerMessageId: null,
            isTransientFailure: true,
            isUnknownTimeout: true,
            httpStatusCode: null,
            sanitizedErrorCode: 'whatsapp_request_timeout',
            durationMs: 8000,
          };
        },
      },
      email: {
        channel: 'email',
        providerName: 'resend-email',
        isConfigured: true,
        isEnabled: true,
        send: emailSpy,
      },
    });

    const timeoutRes = await orchestrateHospitalNotification({
      request: {
        idempotencyKey: `AppointmentConfirmed:${appointment.id}:v2`,
        eventName: 'AppointmentConfirmed',
        aggregateType: 'appointment',
        aggregateId: appointment.id,
        expectedRevision: 2,
        correlationId: 'corr-timeout-safe',
      },
      env: buildTestEnv(),
      uow: uowTimeout,
      providers: timeoutProviders,
    });

    expect(timeoutRes.lifecycleStatus).toBe('DELIVERY_UNKNOWN');
    expect(emailSpy).not.toHaveBeenCalled();

    // Case B: Definitive permanent rejection on WhatsApp (400) -> falls back to Email ONCE
    const { state: fbState, appointment: fbAppt } = seedAppointmentWithConsent();
    const uowFallback = createInMemoryAppointmentUnitOfWork(fbState);
    const waPermanentReject: CommunicationChannelProvider = {
      channel: 'whatsapp',
      providerName: 'meta-whatsapp-cloud',
      isConfigured: true,
      isEnabled: true,
      async send() {
        return {
          accepted: false,
          lifecycleStatus: 'FAILED',
          providerName: 'meta-whatsapp-cloud',
          providerMessageId: null,
          isTransientFailure: false,
          isUnknownTimeout: false,
          httpStatusCode: 400,
          sanitizedErrorCode: 'provider_rejected_400',
          durationMs: 40,
        };
      },
    };

    const fallbackProviders = new CommunicationProviderRegistry({
      whatsapp: waPermanentReject,
      email: {
        channel: 'email',
        providerName: 'resend-email',
        isConfigured: true,
        isEnabled: true,
        send: emailSpy,
      },
    });

    const fbRes = await orchestrateHospitalNotification({
      request: {
        idempotencyKey: `AppointmentConfirmed:${fbAppt.id}:v2`,
        eventName: 'AppointmentConfirmed',
        aggregateType: 'appointment',
        aggregateId: fbAppt.id,
        expectedRevision: 2,
        correlationId: 'corr-fb-email',
      },
      env: buildTestEnv(),
      uow: uowFallback,
      providers: fallbackProviders,
    });

    expect(fbRes.status).toBe('dispatched');
    expect(fbRes.channel).toBe('email');
    expect(emailSpy).toHaveBeenCalledTimes(1);
    expect(uowFallback.communicationState.deliveryAttempts).toHaveLength(2);
  });
});
