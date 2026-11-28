import 'server-only';
import type { ServerEnv } from '@/config/env';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type { NotificationOutboxEntity } from '@/domain/appointments/types';
import type {
  AutomationWorkflowCatalogItemDTO,
  UnifiedFailureItemDTO,
} from '@/domain/governance/types';
import { DomainError } from '@/domain/errors';
import type { PaginationParams, UnitOfWorkManager } from '@/repositories/interfaces';
import {
  requireAnyStaffPermission,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from '@/services/admin/staff-authorisation-service';
import type { CommunicationProviderRegistry } from '@/services/communications/communication-providers';
import { orchestrateHospitalNotification } from '@/services/communications/notification-orchestrator-service';

const STATIC_WORKFLOW_BLUEPRINTS: ReadonlyArray<{
  readonly workflowKey: string;
  readonly name: string;
  readonly purpose: string;
  readonly triggerType: 'webhook' | 'subworkflow' | 'schedule';
  readonly expectedEvents: ReadonlyArray<string>;
}> = [
  {
    workflowKey: '01-hospital-event-ingress',
    name: '01 - Elite Hospital Event Ingress',
    purpose: 'Verifies HMAC headers, rejects OTP events, and routes canonical hospital events.',
    triggerType: 'webhook',
    expectedEvents: [
      'AppointmentRequested',
      'AppointmentConfirmed',
      'AppointmentRescheduleProposed',
      'AppointmentRescheduled',
      'AppointmentCancelled',
      'AppointmentDeclined',
      'HospitalEnquiryReceived',
      'HospitalEnquiryAssigned',
      'ConsultantScheduleChanged',
      'CommunicationDeliveryFailed',
    ],
  },
  {
    workflowKey: '02-appointment-notification',
    name: '02 - Elite Hospital Appointment Notification',
    purpose: 'Calls authoritative Next.js notification orchestrator for patient appointment updates.',
    triggerType: 'subworkflow',
    expectedEvents: [
      'AppointmentRequested',
      'AppointmentConfirmed',
      'AppointmentRescheduleProposed',
      'AppointmentRescheduled',
      'AppointmentCancelled',
      'AppointmentDeclined',
    ],
  },
  {
    workflowKey: '03-appointment-reminder-dispatch',
    name: '03 - Elite Hospital Appointment Reminder Dispatch',
    purpose: 'Scheduled IST sweep invoking /api/v1/internal/automation/process-reminders.',
    triggerType: 'schedule',
    expectedEvents: ['AppointmentReminderDue'],
  },
  {
    workflowKey: '04-enquiry-and-staff-notification',
    name: '04 - Elite Hospital Enquiry & Staff Notification',
    purpose: 'Routes patient enquiry acknowledgements and internal reception/consultant operational alerts.',
    triggerType: 'subworkflow',
    expectedEvents: [
      'HospitalEnquiryReceived',
      'HospitalEnquiryAssigned',
      'ConsultantScheduleChanged',
    ],
  },
  {
    workflowKey: '05-provider-delivery-status',
    name: '05 - Elite Hospital Provider Delivery Status',
    purpose: 'Forwards provider webhook callbacks idempotently to /api/v1/internal/automation/delivery-callback.',
    triggerType: 'webhook',
    expectedEvents: ['DeliveryReceiptCallback'],
  },
  {
    workflowKey: '06-communication-failure-and-retry',
    name: '06 - Elite Hospital Communication Failure and Retry',
    purpose: 'Triggers bounded outbox retry sweeps and escalates dead-letter communication failures.',
    triggerType: 'schedule',
    expectedEvents: ['CommunicationDeliveryFailed'],
  },
];

export interface AutomationOverviewDTO {
  readonly n8nAutomationEnabled: boolean;
  readonly communicationsEnabled: boolean;
  readonly webhookBaseConfigured: boolean;
  readonly hmacSecretConfigured: boolean;
  readonly workflowCatalog: ReadonlyArray<AutomationWorkflowCatalogItemDTO>;
  readonly outboxCounts: Readonly<Record<string, number>>;
  readonly staleLeaseCount: number;
  readonly lastRecordedOutboxActivityIso: string | null;
  readonly successfulDispatchCount: number;
  readonly failedOrDeadLetterCount: number;
}

export async function getAutomationOverviewForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<AutomationOverviewDTO> {
  requireStaffPermission(input.caller, 'automation.read', input.correlationId);
  const now = input.now ?? new Date();
  const repos = input.uow.getReadRepositories();

  const [outboxCounts, recentOutbox] = await Promise.all([
    repos.communications.countOutboxByStatus(),
    repos.communications.listOutboxEventsForAdmin({
      pagination: { limit: 50, offset: 0 },
    }),
  ]);

  const staleLeaseCount = recentOutbox.items.filter(
    (o) =>
      o.deliveryStatus === 'PROCESSING' &&
      Boolean(o.leaseExpiresAt) &&
      o.leaseExpiresAt!.getTime() <= now.getTime(),
  ).length;

  const webhookBaseConfigured = Boolean(
    input.env.N8N_WEBHOOK_BASE_URL || input.env.N8N_BASE_URL,
  );
  const hmacSecretConfigured = Boolean(input.env.N8N_CALLBACK_SIGNING_SECRET);

  const configuredStatus: AutomationWorkflowCatalogItemDTO['configuredStatus'] =
    !input.env.N8N_AUTOMATION_ENABLED
      ? 'disabled'
      : webhookBaseConfigured && hmacSecretConfigured
        ? 'unverified'
        : 'disabled';

  const latestIso = recentOutbox.items[0]?.processedAt
    ? recentOutbox.items[0].processedAt.toISOString()
    : recentOutbox.items[0]?.createdAt.toISOString() ?? null;

  const workflowCatalog: AutomationWorkflowCatalogItemDTO[] =
    STATIC_WORKFLOW_BLUEPRINTS.map((wf) => {
      const matching = recentOutbox.items.filter((row) =>
        wf.expectedEvents.includes(row.eventType),
      );
      const lastMatch = matching[0];
      return {
        ...wf,
        configuredStatus,
        lastActivityIso: lastMatch
          ? (lastMatch.processedAt ?? lastMatch.createdAt).toISOString()
          : null,
        recentFailureCount: matching.filter(
          (m) =>
            m.deliveryStatus === 'FAILED' || m.deliveryStatus === 'DEAD_LETTER',
        ).length,
      };
    });

  return {
    n8nAutomationEnabled: input.env.N8N_AUTOMATION_ENABLED,
    communicationsEnabled: input.env.COMMUNICATIONS_ENABLED,
    webhookBaseConfigured,
    hmacSecretConfigured,
    workflowCatalog,
    outboxCounts,
    staleLeaseCount,
    lastRecordedOutboxActivityIso: latestIso,
    successfulDispatchCount: outboxCounts.SENT ?? 0,
    failedOrDeadLetterCount:
      (outboxCounts.FAILED ?? 0) + (outboxCounts.DEAD_LETTER ?? 0),
  };
}

export async function listOutboxEventsForAdminService(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly deliveryStatus?: NotificationOutboxEntity['deliveryStatus'];
  readonly eventType?: string;
  readonly pagination: PaginationParams;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<{
  readonly items: ReadonlyArray<NotificationOutboxEntity>;
  readonly totalCount: number;
}> {
  requireStaffPermission(input.caller, 'automation.read', input.correlationId);
  return input.uow
    .getReadRepositories()
    .communications.listOutboxEventsForAdmin({
      deliveryStatus: input.deliveryStatus,
      eventType: input.eventType,
      pagination: input.pagination,
    });
}

/**
 * Safely retries an eligible FAILED or DEAD_LETTER outbox event after revalidating
 * authoritative DB state, freshness, previous delivery outcome, and budgets.
 */
export async function retryOutboxEventForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly outboxId: string;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly providers: CommunicationProviderRegistry;
  readonly correlationId: string;
  readonly now?: Date;
}) {
  requireStaffPermission(input.caller, 'automation.manage', input.correlationId);
  const now = input.now ?? new Date();
  const repos = input.uow.getReadRepositories();
  const row = await repos.communications.findOutboxById(input.outboxId);

  if (!row) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: 'Outbox event not found.',
    });
  }

  if (row.deliveryStatus === 'SENT') {
    throw new DomainError({
      code: 'INVALID_STATUS_TRANSITION',
      correlationId: input.correlationId,
      internalMessage: 'Completed SENT outbox events cannot be replayed.',
    });
  }

  if (
    row.deliveryStatus === 'PROCESSING' &&
    row.leaseExpiresAt &&
    row.leaseExpiresAt.getTime() > now.getTime()
  ) {
    throw new DomainError({
      code: 'CONCURRENT_MODIFICATION',
      correlationId: input.correlationId,
      internalMessage: 'Outbox event holds an active processing lease.',
    });
  }

  const existingRecord =
    await repos.communications.findNotificationByIdempotencyKey(row.idempotencyKey);
  if (
    existingRecord &&
    existingRecord.lifecycleStatus === 'DELIVERY_UNKNOWN'
  ) {
    throw new DomainError({
      code: 'INVALID_STATUS_TRANSITION',
      correlationId: input.correlationId,
      internalMessage:
        'Delivery outcome is currently unknown; reconcile provider callback before retrying.',
    });
  }

  await input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (txRepos) => {
      await txRepos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'automation.outbox_retry_requested',
        resourceType: 'notification_outbox',
        resourceId: row.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          eventType: row.eventType,
          previousStatus: row.deliveryStatus,
        },
        outcome: 'success',
      });
    },
  );

  const outcome = await orchestrateHospitalNotification({
    request: {
      outboxId: row.id,
      idempotencyKey: row.idempotencyKey,
      eventName: row.eventType,
      aggregateType:
        row.aggregateType === 'enquiry'
          ? 'enquiry'
          : row.aggregateType === 'consultant'
            ? 'consultant'
            : row.aggregateType === 'communication_notification'
              ? 'communication_notification'
              : 'appointment',
      aggregateId: row.aggregateId,
      expectedRevision:
        typeof row.payload.expectedAppointmentRevision === 'number'
          ? row.payload.expectedAppointmentRevision
          : undefined,
      correlationId: input.correlationId,
      preferredLanguage: row.payload.preferredLanguage === 'te' ? 'te' : 'en',
      payload: row.payload,
      forceRetryRecordId: existingRecord?.id,
    },
    env: input.env,
    uow: input.uow,
    providers: input.providers,
    now,
  });

  if (
    outcome.status === 'dispatched' ||
    outcome.status === 'delivered' ||
    outcome.status === 'already_handled' ||
    outcome.status === 'suppressed_or_cancelled'
  ) {
    await input.uow.inTransaction(
      { correlationId: input.correlationId },
      (txRepos) => txRepos.communications.markOutboxSent(row.id, now),
    );
  }

  return outcome;
}

export async function getUnifiedFailureWorkspaceForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<ReadonlyArray<UnifiedFailureItemDTO>> {
  requireAnyStaffPermission(
    input.caller,
    ['automation.read', 'notifications.read', 'operations.health.read'],
    input.correlationId,
  );

  const repos = input.uow.getReadRepositories();
  const [outboxRes, notifRes, remindersRes, embedJobs] = await Promise.all([
    repos.communications.listOutboxEventsForAdmin({
      pagination: { limit: 100, offset: 0 },
    }),
    repos.communications.listNotificationRecordsForAdmin({
      pagination: { limit: 100, offset: 0 },
    }),
    repos.communications.listScheduledRemindersForAdmin({
      pagination: { limit: 100, offset: 0 },
    }),
    repos.knowledge.listEmbeddingJobs({ limit: 100 }),
  ]);

  const failures: UnifiedFailureItemDTO[] = [];

  for (const row of outboxRes.items) {
    if (row.deliveryStatus !== 'FAILED' && row.deliveryStatus !== 'DEAD_LETTER') {
      continue;
    }
    const err = row.sanitizedErrorCode ?? 'outbox_dispatch_failed';
    const isConfigIssue = err.includes('disabled') || err.includes('auth');
    failures.push({
      id: row.id,
      domain: 'outbox',
      failureCategory:
        row.deliveryStatus === 'DEAD_LETTER' ? 'dead_letter_event' : 'outbox_retry',
      recoveryClassification: isConfigIssue
        ? 'requires_config_fix'
        : row.deliveryStatus === 'DEAD_LETTER'
          ? 'requires_manual_review'
          : 'retryable',
      referenceCode: row.eventType,
      sanitizedErrorCode: err,
      attemptCount: row.attemptCount,
      maxAttempts: row.maxAttempts,
      canRetrySafely: !isConfigIssue,
      occurredAtIso: (row.processedAt ?? row.createdAt).toISOString(),
    });
  }

  for (const rec of notifRes.items) {
    if (
      rec.lifecycleStatus !== 'FAILED' &&
      rec.lifecycleStatus !== 'RETRY_SCHEDULED' &&
      rec.lifecycleStatus !== 'DELIVERY_UNKNOWN'
    ) {
      continue;
    }
    const err = rec.sanitizedErrorCode ?? rec.lifecycleStatus.toLowerCase();
    const isUnknown = rec.lifecycleStatus === 'DELIVERY_UNKNOWN';
    const isConfigIssue =
      err.includes('disabled') || err.includes('template') || err.includes('auth');
    failures.push({
      id: rec.id,
      domain: 'communication_delivery',
      failureCategory: `${rec.channel}_${rec.lifecycleStatus.toLowerCase()}`,
      recoveryClassification: isUnknown
        ? 'delivery_unknown'
        : isConfigIssue
          ? 'requires_config_fix'
          : rec.attemptCount >= rec.maxAttempts
            ? 'permanent'
            : 'retryable',
      referenceCode: rec.recipientMasked,
      sanitizedErrorCode: err,
      attemptCount: rec.attemptCount,
      maxAttempts: rec.maxAttempts,
      canRetrySafely: !isUnknown && !isConfigIssue,
      occurredAtIso: (rec.lastAttemptAt ?? rec.createdAt).toISOString(),
    });
  }

  for (const rem of remindersRes.items) {
    if (rem.status !== 'EXPIRED' && rem.status !== 'SKIPPED') continue;
    failures.push({
      id: rem.id,
      domain: 'reminder_job',
      failureCategory: `reminder_${rem.status.toLowerCase()}`,
      recoveryClassification: rem.status === 'EXPIRED' ? 'expired' : 'requires_manual_review',
      referenceCode: `${rem.reminderKind}:${rem.appointmentId.slice(0, 8)}`,
      sanitizedErrorCode: rem.cancelledReason ?? rem.status.toLowerCase(),
      attemptCount: 1,
      maxAttempts: 1,
      canRetrySafely: false,
      occurredAtIso: (rem.processedAt ?? rem.updatedAt).toISOString(),
    });
  }

  for (const job of embedJobs) {
    if (job.jobStatus !== 'FAILED' && job.jobStatus !== 'RETRY_SCHEDULED') continue;
    const isConfigIssue =
      job.safeErrorCode === 'PROVIDER_DISABLED' ||
      job.safeErrorCode === 'DIMENSION_MISMATCH' ||
      job.safeErrorCode === 'MODEL_INCOMPATIBLE';
    failures.push({
      id: job.id,
      domain: 'knowledge_ingestion',
      failureCategory: 'embedding_job_failure',
      recoveryClassification: isConfigIssue
        ? 'requires_config_fix'
        : job.attemptCount >= job.maxAttempts
          ? 'permanent'
          : 'retryable',
      referenceCode: `chunk:${job.chunkId.slice(0, 8)}`,
      sanitizedErrorCode: job.safeErrorCode,
      attemptCount: job.attemptCount,
      maxAttempts: job.maxAttempts,
      canRetrySafely: !isConfigIssue && job.attemptCount < job.maxAttempts,
      occurredAtIso: job.updatedAt.toISOString(),
    });
  }

  return failures.sort((a, b) =>
    b.occurredAtIso.localeCompare(a.occurredAtIso),
  );
}
