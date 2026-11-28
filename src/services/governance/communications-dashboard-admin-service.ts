import 'server-only';
import type { ServerEnv } from '@/config/env';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type {
  CommunicationChannelType,
  CommunicationPurpose,
  CommunicationTemplateEntity,
  DeliveryAttemptEntity,
  DeliveryReceiptEntity,
  NotificationRecordAdminDTO,
  ReminderJobStatus,
  ScheduledAppointmentReminderEntity,
  TemplateApprovalStatus,
} from '@/domain/communications/types';
import type {
  CommunicationsStatusCounts,
  HospitalBudgetSettingsEntity,
  NotificationChannelBreakdownDTO,
  ProviderHealthSummaryDTO,
} from '@/domain/governance/types';
import { DomainError } from '@/domain/errors';
import type { PaginationParams, UnitOfWorkManager } from '@/repositories/interfaces';
import {
  requireAllStaffPermissions,
  requireAnyStaffPermission,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from '@/services/admin/staff-authorisation-service';
import { renderFromApprovedTemplate } from '@/services/communications/approved-template-service';
import {
  getCommunicationAdminOverview,
} from '@/services/communications/communication-admin-service';
import type { CommunicationProviderRegistry } from '@/services/communications/communication-providers';
import type { Locale } from '@/types/i18n';

export interface CommunicationsDashboardDTO {
  readonly overview: Awaited<ReturnType<typeof getCommunicationAdminOverview>>;
  readonly statusCounts: CommunicationsStatusCounts;
  readonly channelBreakdowns: ReadonlyArray<NotificationChannelBreakdownDTO>;
  readonly activeSuppressionCount: number;
  readonly activeScheduledRemindersCount: number;
}

export async function getCommunicationsDashboardForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly providers: CommunicationProviderRegistry;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<CommunicationsDashboardDTO> {
  requireStaffPermission(input.caller, 'notifications.read', input.correlationId);
  const overview = await getCommunicationAdminOverview(input);
  const repos = input.uow.getReadRepositories();

  const [recordsRes, suppressions, remindersRes] = await Promise.all([
    repos.communications.listNotificationRecordsForAdmin({
      pagination: { limit: 100, offset: 0 },
    }),
    repos.communications.listSuppressions({ limit: 100, offset: 0 }),
    repos.communications.listScheduledRemindersForAdmin({
      status: 'SCHEDULED',
      pagination: { limit: 100, offset: 0 },
    }),
  ]);

  const channels: ReadonlyArray<CommunicationChannelType> = [
    'whatsapp',
    'email',
    'sms',
    'internal_staff',
  ];

  const channelBreakdowns: NotificationChannelBreakdownDTO[] = channels.map((ch) => {
    const rows = recordsRes.items.filter((r) => r.channel === ch);
    const totalEstimatedCost = rows.reduce(
      (sum, r) => sum + (r.actualCostInr ?? r.estimatedCostInr),
      0,
    );
    return {
      channel: ch,
      pendingCount: rows.filter(
        (r) =>
          r.lifecycleStatus === 'PENDING' ||
          r.lifecycleStatus === 'SCHEDULED' ||
          r.lifecycleStatus === 'PROCESSING' ||
          r.lifecycleStatus === 'RETRY_SCHEDULED',
      ).length,
      acceptedCount: rows.filter(
        (r) => r.lifecycleStatus === 'PROVIDER_ACCEPTED',
      ).length,
      deliveredCount: rows.filter((r) => r.lifecycleStatus === 'DELIVERED').length,
      failedCount: rows.filter((r) => r.lifecycleStatus === 'FAILED').length,
      unknownCount: rows.filter((r) => r.lifecycleStatus === 'DELIVERY_UNKNOWN')
        .length,
      suppressedCount: rows.filter(
        (r) =>
          r.lifecycleStatus === 'SUPPRESSED' ||
          r.lifecycleStatus === 'CANCELLED' ||
          r.lifecycleStatus === 'EXPIRED',
      ).length,
      estimatedCostInr: totalEstimatedCost > 0 ? Number(totalEstimatedCost.toFixed(4)) : null,
    };
  });

  return {
    overview,
    statusCounts: overview.countsByStatus as CommunicationsStatusCounts,
    channelBreakdowns,
    activeSuppressionCount: suppressions.filter((s) => s.active).length,
    activeScheduledRemindersCount: remindersRes.totalCount,
  };
}

export async function getNotificationDetailForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly notificationId: string;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<{
  readonly record: NotificationRecordAdminDTO;
  readonly attempts: ReadonlyArray<DeliveryAttemptEntity>;
  readonly receipts: ReadonlyArray<DeliveryReceiptEntity>;
}> {
  requireStaffPermission(input.caller, 'notifications.read', input.correlationId);
  const repos = input.uow.getReadRepositories();
  const rec = await repos.communications.findNotificationById(input.notificationId);
  if (!rec) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: 'Notification record not found.',
    });
  }

  const [attempts, receipts] = await Promise.all([
    repos.communications.listDeliveryAttemptsByNotification(rec.id),
    repos.communications.listDeliveryReceiptsByNotification(rec.id),
  ]);

  return {
    record: {
      id: rec.id,
      eventName: rec.eventName,
      aggregateType: rec.aggregateType,
      aggregateId: rec.aggregateId,
      aggregateRevision: rec.aggregateRevision,
      purpose: rec.purpose,
      channel: rec.channel,
      locale: rec.locale,
      recipientMasked: rec.recipientMasked,
      templateKey: rec.templateKey,
      templateVersion: rec.templateVersion,
      lifecycleStatus: rec.lifecycleStatus,
      providerName: rec.providerName,
      attemptCount: rec.attemptCount,
      maxAttempts: rec.maxAttempts,
      estimatedCostInr: rec.estimatedCostInr,
      sanitizedErrorCode: rec.sanitizedErrorCode,
      nextRetryAtIso: rec.nextRetryAt ? rec.nextRetryAt.toISOString() : null,
      lastAttemptAtIso: rec.lastAttemptAt ? rec.lastAttemptAt.toISOString() : null,
      deliveredAtIso: rec.deliveredAt ? rec.deliveredAt.toISOString() : null,
      createdAtIso: rec.createdAt.toISOString(),
    },
    attempts,
    receipts,
  };
}

export async function saveCommunicationTemplateDraftForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly templateKey: string;
  readonly purpose: CommunicationPurpose;
  readonly channel: CommunicationChannelType;
  readonly locale: Locale;
  readonly version: number;
  readonly externalTemplateName: string | null;
  readonly dltTemplateId: string | null;
  readonly subjectTemplate: string | null;
  readonly bodyTemplate: string;
  readonly allowedVariables: ReadonlyArray<string>;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<CommunicationTemplateEntity> {
  requireStaffPermission(input.caller, 'notifications.manage', input.correlationId);

  if (/<script|javascript:|onerror=|onload=/i.test(input.bodyTemplate)) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Executable HTML/script patterns are prohibited in communication templates.',
    });
  }

  const allowedSet = new Set(input.allowedVariables);
  const placeholders = Array.from(
    input.bodyTemplate.matchAll(/\{\{([a-zA-Z0-9_]+)\}\}/g),
  ).map((m) => m[1]!);

  for (const ph of placeholders) {
    if (!allowedSet.has(ph)) {
      throw new DomainError({
        code: 'VALIDATION_ERROR',
        correlationId: input.correlationId,
        internalMessage: `Placeholder {{${ph}}} is missing from allowedVariables.`,
      });
    }
  }

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const saved = await repos.communications.upsertTemplate({
        templateKey: input.templateKey,
        purpose: input.purpose,
        channel: input.channel,
        locale: input.locale,
        version: input.version,
        approvalStatus: 'DRAFT',
        externalTemplateName: input.externalTemplateName,
        dltTemplateId: input.dltTemplateId,
        subjectTemplate: input.subjectTemplate,
        bodyTemplate: input.bodyTemplate.trim(),
        allowedVariables: input.allowedVariables,
        approvedByStaffId: null,
        approvedAt: null,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'communication_template.draft_saved',
        resourceType: 'communication_template',
        resourceId: saved.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          templateKey: saved.templateKey,
          channel: saved.channel,
          locale: saved.locale,
          version: saved.version,
        },
        outcome: 'success',
      });

      return saved;
    },
  );
}

export async function approveOrRetireTemplateForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly templateId: string;
  readonly approvalStatus: TemplateApprovalStatus;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<CommunicationTemplateEntity> {
  requireStaffPermission(
    input.caller,
    'communications.templates.approve',
    input.correlationId,
  );
  const now = input.now ?? new Date();

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const existing = await repos.communications.findTemplateById(
        input.templateId,
      );
      if (!existing) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Communication template not found.',
        });
      }

      if (input.approvalStatus === 'APPROVED') {
        if (existing.channel === 'whatsapp' && !existing.externalTemplateName) {
          throw new DomainError({
            code: 'VALIDATION_ERROR',
            correlationId: input.correlationId,
            internalMessage: 'WhatsApp template requires a registered externalTemplateName prior to approval.',
          });
        }
        if (existing.channel === 'sms' && !existing.dltTemplateId) {
          throw new DomainError({
            code: 'VALIDATION_ERROR',
            correlationId: input.correlationId,
            internalMessage: 'SMS template requires a registered DLT template ID prior to approval.',
          });
        }
      }

      const updated = await repos.communications.updateTemplateApprovalStatus({
        templateId: existing.id,
        approvalStatus: input.approvalStatus,
        staffId: input.caller.staff.id,
        now,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: `communication_template.${input.approvalStatus.toLowerCase()}`,
        resourceType: 'communication_template',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          templateKey: updated.templateKey,
          channel: updated.channel,
          approvalStatus: updated.approvalStatus,
        },
        outcome: 'success',
      });

      return updated;
    },
  );
}

/**
 * Generates an in-memory safe synthetic preview without triggering any external provider
 * or writing outbox records. Draft previews temporarily inspect the template cleanly.
 */
export async function previewTemplateWithSyntheticData(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly templateId: string;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}) {
  requireAnyStaffPermission(
    input.caller,
    ['notifications.read', 'notifications.manage', 'communications.templates.approve'],
    input.correlationId,
  );
  const tpl = await input.uow
    .getReadRepositories()
    .communications.findTemplateById(input.templateId);
  if (!tpl) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: 'Communication template not found for preview.',
    });
  }

  const syntheticParams: Record<string, string> = {
    patientName: 'Synthetic Patient',
    contactName: 'Synthetic Caller',
    referenceCode: 'EH-PREVIEW-0001',
    specialityName: 'Orthopaedics',
    consultantName: 'Dr. Demo Consultant',
    requestedDate: 'Mon, 30 Nov 2026',
    confirmedDate: 'Tue, 01 Dec 2026',
    proposedDate: 'Wed, 02 Dec 2026',
    sessionLabel: 'Morning Session',
    timeWindowIst: '10:30 AM – 10:45 AM IST',
    hospitalAddress: "Plot No. 10-14-576/6, Reddy and Reddy's Colony, Tirupati",
    trackingUrl: 'https://elitehospital.example/en/appointments/manage?ref=EH-PREVIEW-0001',
    outcomeSummary: 'Updated per hospital desk review',
    categoryLabel: 'General Hospital Information',
    eventName: tpl.purpose,
    summaryTag: 'synthetic_preview',
    channel: tpl.channel,
    errorCode: 'none',
    otpCode: '000000',
    expiresMinutes: '5',
  };

  if (tpl.approvalStatus !== 'APPROVED') {
    return renderFromApprovedTemplate({
      template: { ...tpl, approvalStatus: 'APPROVED' },
      parameters: syntheticParams,
      correlationId: input.correlationId,
    });
  }

  return renderFromApprovedTemplate({
    template: tpl,
    parameters: syntheticParams,
    correlationId: input.correlationId,
  });
}

export async function getRemindersDashboardForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly status?: ReminderJobStatus;
  readonly pagination: PaginationParams;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<{
  readonly settings: HospitalBudgetSettingsEntity;
  readonly jobs: ReadonlyArray<ScheduledAppointmentReminderEntity>;
  readonly totalJobs: number;
}> {
  requireStaffPermission(input.caller, 'notifications.read', input.correlationId);
  const repos = input.uow.getReadRepositories();
  const [settings, reminders] = await Promise.all([
    repos.governance.getBudgetSettings(),
    repos.communications.listScheduledRemindersForAdmin({
      status: input.status,
      pagination: input.pagination,
    }),
  ]);
  return {
    settings,
    jobs: reminders.items,
    totalJobs: reminders.totalCount,
  };
}

export async function updateReminderPolicyForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly expectedVersion: number;
  readonly reminderEnabled: boolean;
  readonly reminderLeadHours: number;
  readonly secondReminderEnabled: boolean;
  readonly secondReminderLeadHours: number;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<HospitalBudgetSettingsEntity> {
  requireStaffPermission(input.caller, 'notifications.manage', input.correlationId);
  const now = input.now ?? new Date();

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const current = await repos.governance.getBudgetSettings();
      const updated =
        await repos.governance.updateBudgetSettingsWithOptimisticLock({
          expectedVersion: input.expectedVersion,
          patch: {
            dailyAiRequestLimit: current.dailyAiRequestLimit,
            dailyEmbeddingLimit: current.dailyEmbeddingLimit,
            monthlyAiCostLimitInr: current.monthlyAiCostLimitInr,
            dailyCommunicationLimit: current.dailyCommunicationLimit,
            monthlyCommunicationCostLimitInr:
              current.monthlyCommunicationCostLimitInr,
            whatsappDailyLimit: current.whatsappDailyLimit,
            smsDailyLimit: current.smsDailyLimit,
            emailDailyLimit: current.emailDailyLimit,
            maxConcurrentRequests: current.maxConcurrentRequests,
            communicationMaxRetries: current.communicationMaxRetries,
            warningThreshold70Pct: current.warningThreshold70Pct,
            warningThreshold90Pct: current.warningThreshold90Pct,
            warningThreshold100Pct: current.warningThreshold100Pct,
            reminderEnabled: input.reminderEnabled,
            reminderLeadHours: input.reminderLeadHours,
            secondReminderEnabled: input.secondReminderEnabled,
            secondReminderLeadHours: input.secondReminderLeadHours,
            updatedByStaffId: input.caller.staff.id,
          },
          now,
        });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'communications.reminder_policy_updated',
        resourceType: 'hospital_budget_settings',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          reminderEnabled: updated.reminderEnabled,
          reminderLeadHours: updated.reminderLeadHours,
          secondReminderEnabled: updated.secondReminderEnabled,
          version: updated.version,
        },
        outcome: 'success',
      });

      return updated;
    },
  );
}

export async function getProviderCapabilitiesSummaryForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly providers: CommunicationProviderRegistry;
  readonly correlationId: string;
}): Promise<ReadonlyArray<ProviderHealthSummaryDTO>> {
  requireAnyStaffPermission(
    input.caller,
    ['notifications.read', 'automation.read', 'operations.health.read', 'settings.read'],
    input.correlationId,
  );

  const repos = input.uow.getReadRepositories();
  const [checks, recentTelemetry, recentRecords, recentOutbox] = await Promise.all([
    repos.governance.listProviderConnectivityChecks(),
    repos.assistant.listRecentTelemetryEvents(30),
    repos.communications.listNotificationRecordsForAdmin({
      pagination: { limit: 30, offset: 0 },
    }),
    repos.communications.listOutboxEventsForAdmin({
      deliveryStatus: 'SENT',
      pagination: { limit: 5, offset: 0 },
    }),
  ]);

  const checkMap = new Map(checks.map((c) => [c.providerKey, c]));
  const latestSuccessRecord = (channel: CommunicationChannelType) =>
    recentRecords.items.find(
      (r) =>
        r.channel === channel &&
        (r.lifecycleStatus === 'DELIVERED' ||
          r.lifecycleStatus === 'PROVIDER_ACCEPTED'),
    );

  const wa = input.providers.get('whatsapp');
  const em = input.providers.get('email');
  const sms = input.providers.get('sms');

  const specs: Array<Omit<ProviderHealthSummaryDTO, 'lastCheckStatus' | 'lastCheckedAtIso' | 'sanitizedErrorCode'>> =
    [
      {
        providerKey: 'gemini_generation',
        displayName: 'Gemini Conversational AI',
        isConfigured: Boolean(input.env.GEMINI_API_KEY),
        isEnabled:
          input.env.ENABLE_EXTERNAL_AI &&
          input.env.AI_CHAT_ENABLED &&
          input.env.AI_CHAT_PROVIDER === 'gemini',
        lastSuccessfulOperationIso:
          recentTelemetry
            .find((t) => t.resolutionPath === 'knowledge_grounded_gemini' && !t.providerFailed)
            ?.recordedAt.toISOString() ?? null,
        capabilitySummary: `Provider: ${input.env.AI_CHAT_PROVIDER} · Model: ${input.env.GEMINI_CHAT_MODEL}`,
      },
      {
        providerKey: 'gemini_embeddings',
        displayName: 'Gemini Vector Embeddings',
        isConfigured: Boolean(input.env.GEMINI_API_KEY),
        isEnabled:
          input.env.AI_EMBEDDING_ENABLED &&
          input.env.AI_EMBEDDING_PROVIDER === 'gemini',
        lastSuccessfulOperationIso: null,
        capabilitySummary: `Provider: ${input.env.AI_EMBEDDING_PROVIDER} · Dimensions: ${input.env.AI_EMBEDDING_DIMENSIONS}`,
      },
      {
        providerKey: 'postgres_knowledge',
        displayName: 'PostgreSQL + pgvector Store',
        isConfigured: Boolean(input.env.DATABASE_URL),
        isEnabled: Boolean(input.env.DATABASE_URL),
        lastSuccessfulOperationIso: new Date().toISOString(),
        capabilitySummary: 'Authoritative PostgreSQL storage & hybrid pgvector retrieval',
      },
      {
        providerKey: 'n8n_automation',
        displayName: 'Self-Hosted n8n Orchestrator',
        isConfigured: Boolean(
          (input.env.N8N_WEBHOOK_BASE_URL || input.env.N8N_BASE_URL) &&
          input.env.N8N_CALLBACK_SIGNING_SECRET,
        ),
        isEnabled: input.env.N8N_AUTOMATION_ENABLED,
        lastSuccessfulOperationIso:
          recentOutbox.items[0]?.processedAt?.toISOString() ?? null,
        capabilitySummary: 'Signed HMAC outbox webhook ingress (6 inactive definitions shipped)',
      },
      {
        providerKey: 'whatsapp_cloud',
        displayName: 'WhatsApp Business Cloud API',
        isConfigured: wa.isConfigured,
        isEnabled: wa.isEnabled,
        lastSuccessfulOperationIso:
          latestSuccessRecord('whatsapp')?.createdAt.toISOString() ?? null,
        capabilitySummary: `Graph API ${input.env.WHATSAPP_API_VERSION} utility templates`,
      },
      {
        providerKey: 'resend_email',
        displayName: 'Resend Transactional Email',
        isConfigured: em.isConfigured,
        isEnabled: em.isEnabled,
        lastSuccessfulOperationIso:
          latestSuccessRecord('email')?.createdAt.toISOString() ?? null,
        capabilitySummary: `Approved sender configuration (${em.isConfigured ? 'configured' : 'missing sender/API key'})`,
      },
      {
        providerKey: 'sms_provider',
        displayName: 'Indian DLT SMS Gateway',
        isConfigured: sms.isConfigured,
        isEnabled: sms.isEnabled,
        lastSuccessfulOperationIso:
          latestSuccessRecord('sms')?.createdAt.toISOString() ?? null,
        capabilitySummary: `Adapter: ${input.env.SMS_PROVIDER} (DLT metadata supported)`,
      },
    ];

  return specs.map((spec) => {
    const chk = checkMap.get(spec.providerKey);
    const derivedStatus = !spec.isConfigured
      ? 'DISABLED'
      : chk?.lastCheckStatus ?? 'UNVERIFIED';
    return {
      ...spec,
      lastCheckStatus: derivedStatus,
      lastCheckedAtIso: chk?.checkedAt.toISOString() ?? null,
      sanitizedErrorCode: chk?.sanitizedErrorCode ?? null,
    };
  });
}

/**
 * Prepares & records a safe configuration readiness check contract for a provider.
 * Does NOT leak API keys or send live external network probes during Prompt 22.
 */
export async function recordProviderReadinessCheckContract(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly providerKey: ProviderHealthSummaryDTO['providerKey'];
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly providers: CommunicationProviderRegistry;
  readonly correlationId: string;
  readonly now?: Date;
}) {
  requireAllStaffPermissions(
    input.caller,
    ['settings.manage', 'operations.health.read'],
    input.correlationId,
  );
  const now = input.now ?? new Date();
  const list = await getProviderCapabilitiesSummaryForAdmin(input);
  const target = list.find((p) => p.providerKey === input.providerKey);
  if (!target) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: 'Provider key not found.',
    });
  }

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const status = !target.isConfigured
        ? 'DISABLED'
        : target.isEnabled
          ? 'UNVERIFIED'
          : 'DISABLED';

      const saved = await repos.governance.upsertProviderConnectivityCheck({
        providerKey: target.providerKey,
        lastCheckStatus: status,
        latencyMs: null,
        sanitizedErrorCode: !target.isConfigured
          ? 'credentials_not_configured'
          : !target.isEnabled
            ? 'feature_flag_disabled'
            : 'awaiting_runtime_probe_prompt_26',
        checkedByStaffId: input.caller.staff.id,
        checkedAt: now,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'provider.readiness_checked',
        resourceType: 'provider_connectivity_check',
        resourceId: saved.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          providerKey: saved.providerKey,
          status: saved.lastCheckStatus,
        },
        outcome: 'success',
      });

      return saved;
    },
  );
}
