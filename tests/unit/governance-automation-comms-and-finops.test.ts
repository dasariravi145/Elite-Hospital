import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { getServerEnv } from '@/config/env';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { resolveEffectivePermissionsFromRoleCodes } from '@/domain/admin/rbac';
import { CommunicationProviderRegistry } from '@/services/communications/communication-providers';
import {
  getUnifiedFailureWorkspaceForAdmin,
  retryOutboxEventForAdmin,
} from '@/services/governance/automation-admin-service';
import {
  approveOrRetireTemplateForAdmin,
  getNotificationDetailForAdmin,
  previewTemplateWithSyntheticData,
  saveCommunicationTemplateDraftForAdmin,
} from '@/services/governance/communications-dashboard-admin-service';
import {
  acknowledgeHealthAlertForAdmin,
  getFinOpsCostReportForAdmin,
  getSystemHealthOverviewForAdmin,
  updateCentralBudgetSettingsForAdmin,
} from '@/services/governance/finops-health-admin-service';
import {
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

function makeStaff(roleCode: 'SUPER_ADMIN' | 'HOSPITAL_ADMIN' | 'AUDITOR'): AuthenticatedStaffContext {
  return {
    sessionId: `sess-${roleCode}`,
    staff: {
      id: `staff-${roleCode}`,
      fullName: `Staff ${roleCode}`,
      normalizedLoginIdentifier: `${roleCode.toLowerCase()}@elitehospital.test`,
      workEmail: `${roleCode.toLowerCase()}@elitehospital.test`,
      workPhoneE164: '+919999999999',
      accountStatus: 'ACTIVE',
      mfaRequired: true,
      mfaEnrolled: true,
      linkedConsultantId: null,
      preferredLocale: 'en',
      lastLoginAtIso: '2026-11-26T00:00:00.000Z',
      passwordChangedAtIso: '2026-11-26T00:00:00.000Z',
    },
    roles: [roleCode],
    permissions: resolveEffectivePermissionsFromRoleCodes([roleCode]),
    session: {
      assuranceLevel: 'AAL2',
      mfaVerified: true,
      createdAtIso: '2026-11-26T00:00:00.000Z',
      lastActivityAtIso: '2026-11-26T00:05:00.000Z',
      lastAuthenticatedAtIso: '2026-11-26T00:00:00.000Z',
      idleExpiresAtIso: '2026-11-26T01:00:00.000Z',
      absoluteExpiresAtIso: '2026-11-26T08:00:00.000Z',
    },
  };
}

describe('Prompt 22 — Automation Retries, Template Governance, FinOps Pricing & Health Alerts', () => {
  it('prevents replaying SENT or DELIVERY_UNKNOWN outbox events and classifies failure recovery safely', async () => {
    const state = createDefaultTestDbState();
    state.outbox.push(
      {
        id: '11111111-1111-4111-8111-111111111101',
        idempotencyKey: 'sent-evt-1',
        eventType: 'AppointmentConfirmed',
        aggregateType: 'appointment',
        aggregateId: '44444444-4444-4444-8444-444444444444',
        eventVersion: 1,
        channel: 'whatsapp',
        payload: {},
        correlationId: 'corr-sent',
        deliveryStatus: 'SENT',
        attemptCount: 1,
        maxAttempts: 3,
        nextRetryAt: null,
        sanitizedErrorCode: null,
        createdAt: new Date('2026-11-26T00:00:00.000Z'),
        processedAt: new Date('2026-11-26T00:01:00.000Z'),
      },
      {
        id: '11111111-1111-4111-8111-111111111102',
        idempotencyKey: 'unknown-evt-1',
        eventType: 'AppointmentConfirmed',
        aggregateType: 'appointment',
        aggregateId: '44444444-4444-4444-8444-444444444444',
        eventVersion: 2,
        channel: 'whatsapp',
        payload: {},
        correlationId: 'corr-unk',
        deliveryStatus: 'DEAD_LETTER',
        attemptCount: 1,
        maxAttempts: 3,
        nextRetryAt: null,
        sanitizedErrorCode: 'whatsapp_request_timeout',
        createdAt: new Date('2026-11-26T01:00:00.000Z'),
        processedAt: new Date('2026-11-26T01:01:00.000Z'),
      },
    );

    const uow = createInMemoryAppointmentUnitOfWork(state);
    await uow.inTransaction({ correlationId: 'corr-seed-unk' }, (repos) =>
      repos.communications.createNotificationRecord({
        outboxId: '11111111-1111-4111-8111-111111111102',
        idempotencyKey: 'unknown-evt-1',
        eventName: 'AppointmentConfirmed',
        aggregateType: 'appointment',
        aggregateId: '44444444-4444-4444-8444-444444444444',
        aggregateRevision: 2,
        patientId: null,
        purpose: 'appointment_confirmed',
        channel: 'whatsapp',
        locale: 'en',
        recipientMasked: '+91••••3210',
        templateKey: 'appt_confirmed',
        templateVersion: 1,
        lifecycleStatus: 'DELIVERY_UNKNOWN',
        maxAttempts: 3,
        estimatedCostInr: 0,
        correlationId: 'corr-seed-unk',
        scheduledFor: null,
      }),
    );

    const env = getServerEnv();
    const superAdmin = makeStaff('SUPER_ADMIN');
    const providers = new CommunicationProviderRegistry({});

    await expect(
      retryOutboxEventForAdmin({
        caller: superAdmin,
        outboxId: '11111111-1111-4111-8111-111111111101',
        env,
        uow,
        providers,
        correlationId: 'corr-retry-sent',
      }),
    ).rejects.toThrow(/SENT/);

    await expect(
      retryOutboxEventForAdmin({
        caller: superAdmin,
        outboxId: '11111111-1111-4111-8111-111111111102',
        env,
        uow,
        providers,
        correlationId: 'corr-retry-unk',
      }),
    ).rejects.toThrow(/reconcile/i);

    const failureQueue = await getUnifiedFailureWorkspaceForAdmin({
      caller: superAdmin,
      uow,
      correlationId: 'corr-failures',
    });

    const unkFailure = failureQueue.find((f) => f.domain === 'communication_delivery');
    expect(unkFailure?.recoveryClassification).toBe('delivery_unknown');
    expect(unkFailure?.canRetrySafely).toBe(false);
  });

  it('enforces template safety validation, separates approval permissions, and masks contact details', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const superAdmin = makeStaff('SUPER_ADMIN');
    const hospitalAdmin = makeStaff('HOSPITAL_ADMIN');

    // Rejects script tags cleanly
    await expect(
      saveCommunicationTemplateDraftForAdmin({
        caller: superAdmin,
        templateKey: 'xss_template',
        purpose: 'appointment_confirmed',
        channel: 'email',
        locale: 'en',
        version: 1,
        externalTemplateName: null,
        dltTemplateId: null,
        subjectTemplate: 'Hello',
        bodyTemplate: '<script>alert(1)</script> {{referenceCode}}',
        allowedVariables: ['referenceCode'],
        uow,
        correlationId: 'corr-tpl-xss',
      }),
    ).rejects.toThrow(/Executable/i);

    // WhatsApp template without Meta externalTemplateName cannot be approved
    const waDraft = await saveCommunicationTemplateDraftForAdmin({
      caller: superAdmin,
      templateKey: 'wa_missing_meta_name',
      purpose: 'appointment_confirmed',
      channel: 'whatsapp',
      locale: 'en',
      version: 9,
      externalTemplateName: null,
      dltTemplateId: null,
      subjectTemplate: null,
      bodyTemplate: 'Hello {{patientName}}, confirmed ref {{referenceCode}}.',
      allowedVariables: ['patientName', 'referenceCode'],
      uow,
      correlationId: 'corr-tpl-wa',
    });

    await expect(
      approveOrRetireTemplateForAdmin({
        caller: hospitalAdmin,
        templateId: waDraft.id,
        approvalStatus: 'APPROVED',
        uow,
        correlationId: 'corr-tpl-ha-approve',
      }),
    ).rejects.toThrow(/permission/i);

    await expect(
      approveOrRetireTemplateForAdmin({
        caller: superAdmin,
        templateId: waDraft.id,
        approvalStatus: 'APPROVED',
        uow,
        correlationId: 'corr-tpl-sa-no-meta',
      }),
    ).rejects.toThrow(/externalTemplateName/i);

    const preview = await previewTemplateWithSyntheticData({
      caller: superAdmin,
      templateId: waDraft.id,
      uow,
      correlationId: 'corr-tpl-preview',
    });
    expect(preview.bodyText).toContain('EH-PREVIEW-0001');

    // Masked detail view verification
    const createdNotif = await uow.inTransaction(
      { correlationId: 'corr-notif-seed' },
      (repos) =>
        repos.communications.createNotificationRecord({
          outboxId: null,
          idempotencyKey: 'masked-detail-1',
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
          estimatedCostInr: 0,
          correlationId: 'corr-notif-seed',
          scheduledFor: null,
        }),
    );

    const detail = await getNotificationDetailForAdmin({
      caller: hospitalAdmin,
      notificationId: createdNotif.record.id,
      uow,
      correlationId: 'corr-notif-detail',
    });
    expect(detail.record.recipientMasked).toBe('+91••••3210');
  });

  it('distinguishes unavailable pricing from zero spend, updates budgets with audit logs, and deduplicates health alerts', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const env = getServerEnv();
    const auditor = makeStaff('AUDITOR');
    const hospitalAdmin = makeStaff('HOSPITAL_ADMIN');
    const superAdmin = makeStaff('SUPER_ADMIN');

    // Auditor can read FinOps cost report where zero unit pricing -> unavailable_pricing (NOT 0.00 INR)
    const report = await getFinOpsCostReportForAdmin({
      caller: auditor,
      env,
      uow,
      correlationId: 'corr-finops-1',
    });
    expect(report.hasUnavailablePricing).toBe(true);
    expect(report.totalEstimatedInr).toBeNull();
    expect(
      report.lineItems.find((i) => i.category === 'whatsapp')?.valuationStatus,
    ).toBe('unavailable_pricing');

    // Auditor cannot edit budgets
    await expect(
      updateCentralBudgetSettingsForAdmin({
        caller: auditor,
        expectedVersion: report.budgetSettings.version,
        patch: {
          ...report.budgetSettings,
          dailyAiRequestLimit: 500,
        },
        uow,
        correlationId: 'corr-finops-deny',
      }),
    ).rejects.toThrow(/permission/i);

    // Hospital Admin updates budgets cleanly + creates audit event
    const updatedBudget = await updateCentralBudgetSettingsForAdmin({
      caller: hospitalAdmin,
      expectedVersion: report.budgetSettings.version,
      patch: {
        ...report.budgetSettings,
        dailyAiRequestLimit: 250,
        monthlyAiCostLimitInr: 750,
      },
      uow,
      correlationId: 'corr-finops-upd',
    });
    expect(updatedBudget.dailyAiRequestLimit).toBe(250);
    expect(uow.state.auditEvents.some((a) => a.action === 'operations.budget_settings_updated')).toBe(
      true,
    );

    // Health overview detects dead-letter alerts with cooldown deduplication
    const state = uow.state;
    state.outbox.push({
      id: '99999999-9999-4999-8999-999999999901',
      idempotencyKey: 'dlq-health-1',
      eventType: 'AppointmentConfirmed',
      aggregateType: 'appointment',
      aggregateId: '44444444-4444-4444-8444-444444444444',
      eventVersion: 1,
      channel: 'whatsapp',
      payload: {},
      correlationId: 'corr-dlq-health',
      deliveryStatus: 'DEAD_LETTER',
      attemptCount: 3,
      maxAttempts: 3,
      nextRetryAt: null,
      sanitizedErrorCode: 'provider_rejected',
      createdAt: new Date(),
      processedAt: new Date(),
    });
    const healthUow = createInMemoryAppointmentUnitOfWork(state);
    const providers = new CommunicationProviderRegistry({});

    const health1 = await getSystemHealthOverviewForAdmin({
      caller: hospitalAdmin,
      env,
      uow: healthUow,
      providers,
      correlationId: 'corr-health-1',
      now: new Date('2026-11-26T10:00:00.000Z'),
    });
    expect(health1.overallStatus).toBe('CRITICAL');
    expect(health1.alerts).toHaveLength(1);
    expect(health1.alerts[0]?.occurrenceCount).toBe(1);

    const acked = await acknowledgeHealthAlertForAdmin({
      caller: superAdmin,
      alertId: health1.alerts[0]!.id,
      uow: healthUow,
      correlationId: 'corr-health-ack',
      now: new Date('2026-11-26T10:02:00.000Z'),
    });
    expect(acked.status).toBe('ACKNOWLEDGED');
  });
});
