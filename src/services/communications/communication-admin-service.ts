import 'server-only';
import type { ServerEnv } from '@/config/env';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type {
  CommunicationAdminOverviewDTO,
  CommunicationChannelType,
  CommunicationPurpose,
  CommunicationSuppressionEntity,
  CommunicationTemplateEntity,
  NotificationLifecycleStatus,
  NotificationRecordAdminDTO,
  NotificationRecordEntity,
  TemplateApprovalStatus,
} from '@/domain/communications/types';
import { DomainError } from '@/domain/errors';
import type { PaginationParams, UnitOfWorkManager } from '@/repositories/interfaces';
import {
  requireAnyStaffPermission,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from '@/services/admin/staff-authorisation-service';
import type { Locale } from '@/types/i18n';
import { getIstDateKey, getIstMonthKey } from './communication-budget-service';
import type { CommunicationProviderRegistry } from './communication-providers';
import {
  type OrchestrateNotificationOutcome,
  orchestrateHospitalNotification,
} from './notification-orchestrator-service';
import {
  type OutboxDispatchSummary,
  dispatchPendingOutboxBatch,
} from './outbox-dispatcher-service';

function toNotificationAdminDto(
  row: NotificationRecordEntity,
): NotificationRecordAdminDTO {
  return {
    id: row.id,
    eventName: row.eventName,
    aggregateType: row.aggregateType,
    aggregateId: row.aggregateId,
    aggregateRevision: row.aggregateRevision,
    purpose: row.purpose,
    channel: row.channel,
    locale: row.locale,
    recipientMasked: row.recipientMasked,
    templateKey: row.templateKey,
    templateVersion: row.templateVersion,
    lifecycleStatus: row.lifecycleStatus,
    providerName: row.providerName,
    attemptCount: row.attemptCount,
    maxAttempts: row.maxAttempts,
    estimatedCostInr: row.estimatedCostInr,
    sanitizedErrorCode: row.sanitizedErrorCode,
    nextRetryAtIso: row.nextRetryAt ? row.nextRetryAt.toISOString() : null,
    lastAttemptAtIso: row.lastAttemptAt ? row.lastAttemptAt.toISOString() : null,
    deliveredAtIso: row.deliveredAt ? row.deliveredAt.toISOString() : null,
    createdAtIso: row.createdAt.toISOString(),
  };
}

/**
 * Operational overview contract reserved for Prompt 22 Admin Automation & Notifications UI.
 * Enforces `notifications.read` / `automation.read` RBAC and returns masked/aggregate telemetry only.
 */
export async function getCommunicationAdminOverview(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly providers: CommunicationProviderRegistry;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<CommunicationAdminOverviewDTO> {
  requireAnyStaffPermission(
    input.caller,
    ['notifications.read', 'automation.read'],
    input.correlationId,
  );

  const now = input.now ?? new Date();
  const dailyKey = getIstDateKey(now);
  const monthlyKey = getIstMonthKey(now);
  const repos = input.uow.getReadRepositories();

  const [dailyCounter, monthlyCounter, countsByStatus, outboxCounts] =
    await Promise.all([
      repos.communications.getBudgetCounter('daily_ist', dailyKey, 'all'),
      repos.communications.getBudgetCounter('monthly_ist', monthlyKey, 'all'),
      repos.communications.countNotificationsByStatus(),
      repos.communications.countOutboxByStatus(),
    ]);

  const wa = input.providers.get('whatsapp');
  const em = input.providers.get('email');
  const sms = input.providers.get('sms');

  return {
    communicationsEnabled: input.env.COMMUNICATIONS_ENABLED,
    n8nAutomationEnabled: input.env.N8N_AUTOMATION_ENABLED,
    remindersEnabled: input.env.APPOINTMENT_REMINDERS_ENABLED,
    reminderLeadHours: input.env.APPOINTMENT_REMINDER_HOURS,
    secondReminderEnabled: input.env.APPOINTMENT_SECOND_REMINDER_ENABLED,
    secondReminderLeadHours: input.env.APPOINTMENT_SECOND_REMINDER_HOURS,
    budget: {
      dailyCount: dailyCounter?.reservedCount ?? 0,
      dailyLimit: input.env.COMMUNICATION_DAILY_LIMIT,
      monthlyEstimatedCostInr: monthlyCounter?.reservedCostInr ?? 0,
      monthlyLimitInr: input.env.COMMUNICATION_MONTHLY_COST_LIMIT_INR,
    },
    countsByStatus,
    channelCapabilities: [
      {
        channel: 'whatsapp',
        configured: wa.isConfigured,
        enabled: wa.isEnabled,
        providerName: wa.providerName,
      },
      {
        channel: 'email',
        configured: em.isConfigured,
        enabled: em.isEnabled,
        providerName: em.providerName,
      },
      {
        channel: 'sms',
        configured: sms.isConfigured,
        enabled: sms.isEnabled,
        providerName: sms.providerName,
      },
    ],
    pendingOutboxCount:
      (outboxCounts.PENDING ?? 0) + (outboxCounts.PROCESSING ?? 0),
    deadLetterCount: outboxCounts.DEAD_LETTER ?? 0,
  };
}

export async function listNotificationsForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly uow: UnitOfWorkManager;
  readonly status?: NotificationLifecycleStatus;
  readonly channel?: CommunicationChannelType;
  readonly purpose?: CommunicationPurpose;
  readonly aggregateId?: string;
  readonly pagination: PaginationParams;
  readonly correlationId: string;
}): Promise<{
  readonly items: ReadonlyArray<NotificationRecordAdminDTO>;
  readonly totalCount: number;
}> {
  requireAnyStaffPermission(
    input.caller,
    ['notifications.read', 'automation.read'],
    input.correlationId,
  );

  const res = await input.uow
    .getReadRepositories()
    .communications.listNotificationRecordsForAdmin({
      status: input.status,
      channel: input.channel,
      purpose: input.purpose,
      aggregateId: input.aggregateId,
      pagination: input.pagination,
    });

  return {
    items: res.items.map(toNotificationAdminDto),
    totalCount: res.totalCount,
  };
}

export async function retryFailedNotificationForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly notificationRecordId: string;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly providers: CommunicationProviderRegistry;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<OrchestrateNotificationOutcome> {
  requireAnyStaffPermission(
    input.caller,
    ['notifications.manage', 'automation.manage'],
    input.correlationId,
  );

  const repos = input.uow.getReadRepositories();
  const existing = await repos.communications.findNotificationById(
    input.notificationRecordId,
  );
  if (!existing) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: 'Notification record not found for manual retry.',
    });
  }

  if (
    existing.lifecycleStatus === 'DELIVERED' ||
    existing.lifecycleStatus === 'SUPPRESSED' ||
    existing.lifecycleStatus === 'CANCELLED'
  ) {
    throw new DomainError({
      code: 'INVALID_STATUS_TRANSITION',
      correlationId: input.correlationId,
      internalMessage: `Cannot retry notification in status ${existing.lifecycleStatus}.`,
    });
  }

  await input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (txRepos) => {
      await txRepos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'communication.manual_retry_requested',
        resourceType: 'communication_notification',
        resourceId: existing.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          previousStatus: existing.lifecycleStatus,
          channel: existing.channel,
          purpose: existing.purpose,
        },
        outcome: 'success',
      });
    },
  );

  return orchestrateHospitalNotification({
    request: {
      outboxId: existing.outboxId,
      idempotencyKey: `${existing.idempotencyKey}:retry:${Date.now()}`,
      eventName: existing.eventName,
      aggregateType: existing.aggregateType,
      aggregateId: existing.aggregateId,
      expectedRevision: existing.aggregateRevision,
      correlationId: input.correlationId,
      preferredLanguage: existing.locale,
      forceRetryRecordId: existing.id,
    },
    env: input.env,
    uow: input.uow,
    providers: input.providers,
    now: input.now,
  });
}

export async function listCommunicationTemplatesForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly uow: UnitOfWorkManager;
  readonly purpose?: CommunicationPurpose;
  readonly channel?: CommunicationChannelType;
  readonly locale?: Locale;
  readonly approvalStatus?: TemplateApprovalStatus;
  readonly correlationId: string;
}): Promise<ReadonlyArray<CommunicationTemplateEntity>> {
  requireAnyStaffPermission(
    input.caller,
    ['notifications.read', 'automation.read'],
    input.correlationId,
  );

  return input.uow.getReadRepositories().communications.listTemplates({
    purpose: input.purpose,
    channel: input.channel,
    locale: input.locale,
    approvalStatus: input.approvalStatus,
  });
}

export async function updateTemplateApprovalStatusForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly templateId: string;
  readonly approvalStatus: TemplateApprovalStatus;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<CommunicationTemplateEntity> {
  requireStaffPermission(input.caller, 'automation.manage', input.correlationId);
  const now = input.now ?? new Date();

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const updated = await repos.communications.updateTemplateApprovalStatus({
        templateId: input.templateId,
        approvalStatus: input.approvalStatus,
        staffId: input.caller.staff.id,
        now,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'communication_template.approval_updated',
        resourceType: 'communication_template',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          templateKey: updated.templateKey,
          approvalStatus: updated.approvalStatus,
          version: updated.version,
        },
        outcome: 'success',
      });

      return updated;
    },
  );
}

export async function listSuppressionsForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly uow: UnitOfWorkManager;
  readonly pagination: PaginationParams;
  readonly correlationId: string;
}): Promise<ReadonlyArray<CommunicationSuppressionEntity>> {
  requireAnyStaffPermission(
    input.caller,
    ['notifications.read', 'automation.read'],
    input.correlationId,
  );
  return input.uow
    .getReadRepositories()
    .communications.listSuppressions(input.pagination);
}

export async function triggerAdminOutboxDispatch(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly batchSize?: number;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly providers: CommunicationProviderRegistry;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<OutboxDispatchSummary> {
  requireStaffPermission(input.caller, 'automation.manage', input.correlationId);
  return dispatchPendingOutboxBatch({
    env: input.env,
    uow: input.uow,
    providers: input.providers,
    batchSize: input.batchSize,
    now: input.now,
    correlationId: input.correlationId,
  });
}
