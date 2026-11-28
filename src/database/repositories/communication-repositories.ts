import {
  and,
  asc,
  desc,
  eq,
  inArray,
  lt,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import {
  communicationBudgetCounters,
  communicationDeliveryAttempts,
  communicationDeliveryReceipts,
  communicationNotificationRecords,
  communicationSuppressions,
  communicationTemplates,
  communicationWebhookNonces,
  notificationOutbox,
  scheduledAppointmentReminders,
} from '@/database/schema';
import type {
  NotificationOutboxEntity,
  OutboxAggregateType,
  OutboxEventType,
} from '@/domain/appointments/types';
import type {
  CanonicalHospitalEventName,
  CommunicationBudgetCounterEntity,
  CommunicationChannelType,
  CommunicationPurpose,
  CommunicationSuppressionEntity,
  CommunicationTemplateEntity,
  DeliveryAttemptEntity,
  DeliveryReceiptEntity,
  ExternalPatientChannel,
  NotificationLifecycleStatus,
  NotificationRecordEntity,
  ReminderJobStatus,
  ScheduledAppointmentReminderEntity,
  SuppressionReason,
  TemplateApprovalStatus,
} from '@/domain/communications/types';
import { DomainError } from '@/domain/errors';
import type { CommunicationRepository } from '@/repositories/communication-interfaces';
import type { PaginationParams } from '@/repositories/interfaces';
import type { Locale } from '@/types/i18n';
import type { DrizzleQueryRunner } from './hospital-content-repositories';

function clampLimit(limit: number): number {
  return Math.max(1, Math.min(Math.trunc(limit), 100));
}

function clampOffset(offset: number): number {
  return Math.max(0, Math.trunc(offset));
}

function mapOutboxRow(
  row: typeof notificationOutbox.$inferSelect,
): NotificationOutboxEntity {
  return {
    id: row.id,
    idempotencyKey: row.idempotencyKey,
    eventType: row.eventType as OutboxEventType,
    aggregateType: row.aggregateType as OutboxAggregateType,
    aggregateId: row.aggregateId,
    eventVersion: row.eventVersion,
    channel: row.channel as NotificationOutboxEntity['channel'],
    payload: row.payload,
    correlationId: row.correlationId,
    deliveryStatus: row.deliveryStatus,
    attemptCount: row.attemptCount,
    maxAttempts: row.maxAttempts,
    nextRetryAt: row.nextRetryAt,
    leaseOwner: row.leaseOwner,
    leaseExpiresAt: row.leaseExpiresAt,
    sanitizedErrorCode: row.sanitizedErrorCode,
    createdAt: row.createdAt,
    processedAt: row.processedAt,
  };
}

function mapTemplateRow(
  row: typeof communicationTemplates.$inferSelect,
): CommunicationTemplateEntity {
  return {
    id: row.id,
    templateKey: row.templateKey,
    purpose: row.purpose,
    channel: row.channel,
    locale: row.locale,
    version: row.version,
    approvalStatus: row.approvalStatus,
    externalTemplateName: row.externalTemplateName,
    dltTemplateId: row.dltTemplateId,
    subjectTemplate: row.subjectTemplate,
    bodyTemplate: row.bodyTemplate,
    allowedVariables: row.allowedVariables ?? [],
    approvedByStaffId: row.approvedByStaffId,
    approvedAt: row.approvedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapNotificationRecordRow(
  row: typeof communicationNotificationRecords.$inferSelect,
): NotificationRecordEntity {
  return {
    id: row.id,
    outboxId: row.outboxId,
    idempotencyKey: row.idempotencyKey,
    eventName: row.eventName as CanonicalHospitalEventName,
    aggregateType: row.aggregateType,
    aggregateId: row.aggregateId,
    aggregateRevision: row.aggregateRevision,
    patientId: row.patientId,
    purpose: row.purpose,
    channel: row.channel,
    locale: row.locale,
    recipientMasked: row.recipientMasked,
    templateKey: row.templateKey,
    templateVersion: row.templateVersion,
    lifecycleStatus: row.lifecycleStatus,
    providerName: row.providerName,
    providerMessageId: row.providerMessageId,
    correlationId: row.correlationId,
    attemptCount: row.attemptCount,
    maxAttempts: row.maxAttempts,
    nextRetryAt: row.nextRetryAt,
    estimatedCostInr: Number(row.estimatedCostInr),
    actualCostInr: row.actualCostInr !== null ? Number(row.actualCostInr) : null,
    sanitizedErrorCode: row.sanitizedErrorCode,
    scheduledFor: row.scheduledFor,
    lastAttemptAt: row.lastAttemptAt,
    deliveredAt: row.deliveredAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapAttemptRow(
  row: typeof communicationDeliveryAttempts.$inferSelect,
): DeliveryAttemptEntity {
  return {
    id: row.id,
    notificationRecordId: row.notificationRecordId,
    attemptNumber: row.attemptNumber,
    channel: row.channel,
    providerName: row.providerName,
    outcomeStatus: row.outcomeStatus,
    providerMessageId: row.providerMessageId,
    isTransientFailure: row.isTransientFailure,
    httpStatusCode: row.httpStatusCode,
    sanitizedErrorCode: row.sanitizedErrorCode,
    estimatedCostInr: Number(row.estimatedCostInr),
    correlationId: row.correlationId,
    durationMs: row.durationMs,
    createdAt: row.createdAt,
  };
}

function mapReceiptRow(
  row: typeof communicationDeliveryReceipts.$inferSelect,
): DeliveryReceiptEntity {
  return {
    id: row.id,
    notificationRecordId: row.notificationRecordId,
    providerName: row.providerName,
    providerMessageId: row.providerMessageId,
    providerEventKey: row.providerEventKey,
    channel: row.channel,
    reportedStatus: row.reportedStatus,
    rawStatusLabel: row.rawStatusLabel,
    occurredAt: row.occurredAt,
    appliedToRecord: row.appliedToRecord,
    ignoredReason: row.ignoredReason,
    correlationId: row.correlationId,
    receivedAt: row.receivedAt,
  };
}

function mapReminderRow(
  row: typeof scheduledAppointmentReminders.$inferSelect,
): ScheduledAppointmentReminderEntity {
  return {
    id: row.id,
    appointmentId: row.appointmentId,
    reminderKind: row.reminderKind,
    expectedAppointmentRevision: row.expectedAppointmentRevision,
    scheduledFor: row.scheduledFor,
    timezone: row.timezone,
    status: row.status,
    idempotencyKey: row.idempotencyKey,
    notificationRecordId: row.notificationRecordId,
    correlationId: row.correlationId,
    cancelledReason: row.cancelledReason,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    processedAt: row.processedAt,
  };
}

function mapBudgetRow(
  row: typeof communicationBudgetCounters.$inferSelect,
): CommunicationBudgetCounterEntity {
  return {
    id: row.id,
    periodScope: row.periodScope,
    periodKey: row.periodKey,
    channel: row.channel,
    reservedCount: row.reservedCount,
    sentCount: row.sentCount,
    failedCount: row.failedCount,
    reservedCostInr: Number(row.reservedCostInr),
    actualCostInr: Number(row.actualCostInr),
    updatedAt: row.updatedAt,
  };
}

function mapSuppressionRow(
  row: typeof communicationSuppressions.$inferSelect,
): CommunicationSuppressionEntity {
  return {
    id: row.id,
    channel: row.channel,
    destinationHash: row.destinationHash,
    destinationMasked: row.destinationMasked,
    reason: row.reason,
    active: row.active,
    sourceEventKey: row.sourceEventKey,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    liftedAt: row.liftedAt,
  };
}

export class DrizzleCommunicationRepository implements CommunicationRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  async claimPendingOutboxBatch(input: {
    readonly now: Date;
    readonly limit: number;
    readonly workerId: string;
    readonly leaseSeconds: number;
  }): Promise<ReadonlyArray<NotificationOutboxEntity>> {
    const safeLimit = clampLimit(input.limit);
    const leaseExpiresAt = new Date(
      input.now.getTime() + Math.max(5, input.leaseSeconds) * 1000,
    );

    const candidateSubquery = sql`(
      SELECT ${notificationOutbox.id}
      FROM ${notificationOutbox}
      WHERE (
        ${notificationOutbox.deliveryStatus} = 'PENDING'
        OR (
          ${notificationOutbox.deliveryStatus} = 'FAILED'
          AND (${notificationOutbox.nextRetryAt} IS NULL OR ${notificationOutbox.nextRetryAt} <= ${input.now})
        )
        OR (
          ${notificationOutbox.deliveryStatus} = 'PROCESSING'
          AND ${notificationOutbox.leaseExpiresAt} IS NOT NULL
          AND ${notificationOutbox.leaseExpiresAt} <= ${input.now}
        )
      )
      ORDER BY ${notificationOutbox.createdAt} ASC
      LIMIT ${safeLimit}
      FOR UPDATE SKIP LOCKED
    )`;

    const claimed = await this.db
      .update(notificationOutbox)
      .set({
        deliveryStatus: 'PROCESSING',
        status: 'processing',
        leaseOwner: input.workerId,
        leaseExpiresAt,
        processedAt: input.now,
      })
      .where(sql`${notificationOutbox.id} IN ${candidateSubquery}`)
      .returning();

    return claimed.map(mapOutboxRow);
  }

  async findOutboxById(outboxId: string): Promise<NotificationOutboxEntity | null> {
    const rows = await this.db
      .select()
      .from(notificationOutbox)
      .where(eq(notificationOutbox.id, outboxId))
      .limit(1);
    return rows[0] ? mapOutboxRow(rows[0]) : null;
  }

  async markOutboxSent(outboxId: string, now: Date): Promise<void> {
    await this.db
      .update(notificationOutbox)
      .set({
        deliveryStatus: 'SENT',
        status: 'dispatched',
        leaseOwner: null,
        leaseExpiresAt: null,
        dispatchedAt: now,
        processedAt: now,
        sanitizedErrorCode: null,
      })
      .where(eq(notificationOutbox.id, outboxId));
  }

  async scheduleOutboxRetry(input: {
    readonly outboxId: string;
    readonly attemptCount: number;
    readonly nextRetryAt: Date;
    readonly sanitizedErrorCode: string;
    readonly now: Date;
  }): Promise<void> {
    await this.db
      .update(notificationOutbox)
      .set({
        deliveryStatus: 'FAILED',
        status: 'retry_scheduled',
        attemptCount: input.attemptCount,
        nextRetryAt: input.nextRetryAt,
        sanitizedErrorCode: input.sanitizedErrorCode.slice(0, 64),
        leaseOwner: null,
        leaseExpiresAt: null,
        processedAt: input.now,
      })
      .where(eq(notificationOutbox.id, input.outboxId));
  }

  async markOutboxDeadLetter(input: {
    readonly outboxId: string;
    readonly attemptCount: number;
    readonly sanitizedErrorCode: string;
    readonly now: Date;
  }): Promise<void> {
    await this.db
      .update(notificationOutbox)
      .set({
        deliveryStatus: 'DEAD_LETTER',
        status: 'dead_letter',
        attemptCount: input.attemptCount,
        nextRetryAt: null,
        sanitizedErrorCode: input.sanitizedErrorCode.slice(0, 64),
        leaseOwner: null,
        leaseExpiresAt: null,
        processedAt: input.now,
      })
      .where(eq(notificationOutbox.id, input.outboxId));
  }

  async countOutboxByStatus(): Promise<Readonly<Record<string, number>>> {
    const rows = await this.db
      .select({
        status: notificationOutbox.deliveryStatus,
        cnt: sql<number>`count(*)::int`,
      })
      .from(notificationOutbox)
      .groupBy(notificationOutbox.deliveryStatus);

    const out: Record<string, number> = {};
    for (const row of rows) {
      out[row.status] = Number(row.cnt ?? 0);
    }
    return out;
  }

  async findNotificationById(id: string): Promise<NotificationRecordEntity | null> {
    const rows = await this.db
      .select()
      .from(communicationNotificationRecords)
      .where(eq(communicationNotificationRecords.id, id))
      .limit(1);
    return rows[0] ? mapNotificationRecordRow(rows[0]) : null;
  }

  async findNotificationByIdempotencyKey(
    idempotencyKey: string,
  ): Promise<NotificationRecordEntity | null> {
    const rows = await this.db
      .select()
      .from(communicationNotificationRecords)
      .where(eq(communicationNotificationRecords.idempotencyKey, idempotencyKey))
      .limit(1);
    return rows[0] ? mapNotificationRecordRow(rows[0]) : null;
  }

  async findNotificationByProviderMessageId(
    providerName: string,
    providerMessageId: string,
  ): Promise<NotificationRecordEntity | null> {
    const rows = await this.db
      .select()
      .from(communicationNotificationRecords)
      .where(
        and(
          eq(communicationNotificationRecords.providerName, providerName),
          eq(communicationNotificationRecords.providerMessageId, providerMessageId),
        ),
      )
      .limit(1);
    return rows[0] ? mapNotificationRecordRow(rows[0]) : null;
  }

  async createNotificationRecord(input: {
    readonly outboxId: string | null;
    readonly idempotencyKey: string;
    readonly eventName: CanonicalHospitalEventName;
    readonly aggregateType: NotificationRecordEntity['aggregateType'];
    readonly aggregateId: string;
    readonly aggregateRevision: number | null;
    readonly patientId: string | null;
    readonly purpose: CommunicationPurpose;
    readonly channel: CommunicationChannelType;
    readonly locale: Locale;
    readonly recipientMasked: string;
    readonly templateKey: string | null;
    readonly templateVersion: number | null;
    readonly lifecycleStatus: NotificationLifecycleStatus;
    readonly maxAttempts: number;
    readonly estimatedCostInr: number;
    readonly correlationId: string;
    readonly scheduledFor: Date | null;
  }): Promise<{ readonly record: NotificationRecordEntity; readonly created: boolean }> {
    const inserted = await this.db
      .insert(communicationNotificationRecords)
      .values({
        outboxId: input.outboxId,
        idempotencyKey: input.idempotencyKey,
        eventName: input.eventName,
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        aggregateRevision: input.aggregateRevision,
        patientId: input.patientId,
        purpose: input.purpose,
        channel: input.channel,
        locale: input.locale,
        recipientMasked: input.recipientMasked,
        templateKey: input.templateKey,
        templateVersion: input.templateVersion,
        lifecycleStatus: input.lifecycleStatus,
        maxAttempts: Math.max(1, input.maxAttempts),
        estimatedCostInr: input.estimatedCostInr.toFixed(4),
        correlationId: input.correlationId,
        scheduledFor: input.scheduledFor,
      })
      .onConflictDoNothing({
        target: communicationNotificationRecords.idempotencyKey,
      })
      .returning();

    if (inserted[0]) {
      return { record: mapNotificationRecordRow(inserted[0]), created: true };
    }

    const existing = await this.findNotificationByIdempotencyKey(input.idempotencyKey);
    if (!existing) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Notification idempotency record conflicted without existing row.',
      });
    }
    return { record: existing, created: false };
  }

  async updateNotificationRecord(input: {
    readonly notificationRecordId: string;
    readonly patch: {
      readonly lifecycleStatus?: NotificationLifecycleStatus;
      readonly providerName?: string | null;
      readonly providerMessageId?: string | null;
      readonly attemptCount?: number;
      readonly nextRetryAt?: Date | null;
      readonly estimatedCostInr?: number;
      readonly actualCostInr?: number | null;
      readonly sanitizedErrorCode?: string | null;
      readonly lastAttemptAt?: Date | null;
      readonly deliveredAt?: Date | null;
      readonly channel?: CommunicationChannelType;
      readonly templateKey?: string | null;
      readonly templateVersion?: number | null;
    };
  }): Promise<NotificationRecordEntity> {
    const updatePayload: Partial<typeof communicationNotificationRecords.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.patch.lifecycleStatus !== undefined) {
      updatePayload.lifecycleStatus = input.patch.lifecycleStatus;
    }
    if (input.patch.providerName !== undefined) {
      updatePayload.providerName = input.patch.providerName;
    }
    if (input.patch.providerMessageId !== undefined) {
      updatePayload.providerMessageId = input.patch.providerMessageId;
    }
    if (input.patch.attemptCount !== undefined) {
      updatePayload.attemptCount = input.patch.attemptCount;
    }
    if (input.patch.nextRetryAt !== undefined) {
      updatePayload.nextRetryAt = input.patch.nextRetryAt;
    }
    if (input.patch.estimatedCostInr !== undefined) {
      updatePayload.estimatedCostInr = input.patch.estimatedCostInr.toFixed(4);
    }
    if (input.patch.actualCostInr !== undefined) {
      updatePayload.actualCostInr =
        input.patch.actualCostInr !== null
          ? input.patch.actualCostInr.toFixed(4)
          : null;
    }
    if (input.patch.sanitizedErrorCode !== undefined) {
      updatePayload.sanitizedErrorCode = input.patch.sanitizedErrorCode;
    }
    if (input.patch.lastAttemptAt !== undefined) {
      updatePayload.lastAttemptAt = input.patch.lastAttemptAt;
    }
    if (input.patch.deliveredAt !== undefined) {
      updatePayload.deliveredAt = input.patch.deliveredAt;
    }
    if (input.patch.channel !== undefined) {
      updatePayload.channel = input.patch.channel;
    }
    if (input.patch.templateKey !== undefined) {
      updatePayload.templateKey = input.patch.templateKey;
    }
    if (input.patch.templateVersion !== undefined) {
      updatePayload.templateVersion = input.patch.templateVersion;
    }

    const [updated] = await this.db
      .update(communicationNotificationRecords)
      .set(updatePayload)
      .where(eq(communicationNotificationRecords.id, input.notificationRecordId))
      .returning();

    if (!updated) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Notification record not found for update.',
      });
    }

    return mapNotificationRecordRow(updated);
  }

  async listNotificationRecordsForAdmin(params: {
    readonly status?: NotificationLifecycleStatus;
    readonly channel?: CommunicationChannelType;
    readonly purpose?: CommunicationPurpose;
    readonly aggregateId?: string;
    readonly pagination: PaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<NotificationRecordEntity>;
    readonly totalCount: number;
  }> {
    const conds = [];
    if (params.status) {
      conds.push(eq(communicationNotificationRecords.lifecycleStatus, params.status));
    }
    if (params.channel) {
      conds.push(eq(communicationNotificationRecords.channel, params.channel));
    }
    if (params.purpose) {
      conds.push(eq(communicationNotificationRecords.purpose, params.purpose));
    }
    if (params.aggregateId) {
      conds.push(eq(communicationNotificationRecords.aggregateId, params.aggregateId));
    }

    const whereClause = conds.length > 0 ? and(...conds) : undefined;
    const rows = await this.db
      .select()
      .from(communicationNotificationRecords)
      .where(whereClause)
      .orderBy(desc(communicationNotificationRecords.createdAt))
      .limit(clampLimit(params.pagination.limit))
      .offset(clampOffset(params.pagination.offset));

    const [countRow] = await this.db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(communicationNotificationRecords)
      .where(whereClause);

    return {
      items: rows.map(mapNotificationRecordRow),
      totalCount: Number(countRow?.cnt ?? 0),
    };
  }

  async countNotificationsByStatus(): Promise<Readonly<Record<string, number>>> {
    const rows = await this.db
      .select({
        status: communicationNotificationRecords.lifecycleStatus,
        cnt: sql<number>`count(*)::int`,
      })
      .from(communicationNotificationRecords)
      .groupBy(communicationNotificationRecords.lifecycleStatus);

    const out: Record<string, number> = {};
    for (const row of rows) {
      out[row.status] = Number(row.cnt ?? 0);
    }
    return out;
  }

  async appendDeliveryAttempt(input: {
    readonly notificationRecordId: string;
    readonly attemptNumber: number;
    readonly channel: CommunicationChannelType;
    readonly providerName: string;
    readonly outcomeStatus: NotificationLifecycleStatus;
    readonly providerMessageId: string | null;
    readonly isTransientFailure: boolean;
    readonly httpStatusCode: number | null;
    readonly sanitizedErrorCode: string | null;
    readonly estimatedCostInr: number;
    readonly correlationId: string;
    readonly durationMs: number | null;
  }): Promise<DeliveryAttemptEntity> {
    const [inserted] = await this.db
      .insert(communicationDeliveryAttempts)
      .values({
        notificationRecordId: input.notificationRecordId,
        attemptNumber: input.attemptNumber,
        channel: input.channel,
        providerName: input.providerName,
        outcomeStatus: input.outcomeStatus,
        providerMessageId: input.providerMessageId,
        isTransientFailure: input.isTransientFailure,
        httpStatusCode: input.httpStatusCode,
        sanitizedErrorCode: input.sanitizedErrorCode,
        estimatedCostInr: input.estimatedCostInr.toFixed(4),
        correlationId: input.correlationId,
        durationMs: input.durationMs,
      })
      .returning();

    return mapAttemptRow(inserted!);
  }

  async listDeliveryAttemptsByNotification(
    notificationRecordId: string,
  ): Promise<ReadonlyArray<DeliveryAttemptEntity>> {
    const rows = await this.db
      .select()
      .from(communicationDeliveryAttempts)
      .where(
        eq(communicationDeliveryAttempts.notificationRecordId, notificationRecordId),
      )
      .orderBy(asc(communicationDeliveryAttempts.attemptNumber));
    return rows.map(mapAttemptRow);
  }

  async recordDeliveryReceiptIdempotent(input: {
    readonly notificationRecordId: string | null;
    readonly providerName: string;
    readonly providerMessageId: string;
    readonly providerEventKey: string;
    readonly channel: ExternalPatientChannel;
    readonly reportedStatus: NotificationLifecycleStatus;
    readonly rawStatusLabel: string;
    readonly occurredAt: Date;
    readonly appliedToRecord: boolean;
    readonly ignoredReason: string | null;
    readonly correlationId: string;
  }): Promise<{ readonly receipt: DeliveryReceiptEntity; readonly alreadyProcessed: boolean }> {
    const inserted = await this.db
      .insert(communicationDeliveryReceipts)
      .values({
        notificationRecordId: input.notificationRecordId,
        providerName: input.providerName,
        providerMessageId: input.providerMessageId,
        providerEventKey: input.providerEventKey,
        channel: input.channel,
        reportedStatus: input.reportedStatus,
        rawStatusLabel: input.rawStatusLabel,
        occurredAt: input.occurredAt,
        appliedToRecord: input.appliedToRecord,
        ignoredReason: input.ignoredReason,
        correlationId: input.correlationId,
      })
      .onConflictDoNothing({
        target: [
          communicationDeliveryReceipts.providerName,
          communicationDeliveryReceipts.providerEventKey,
        ],
      })
      .returning();

    if (inserted[0]) {
      return { receipt: mapReceiptRow(inserted[0]), alreadyProcessed: false };
    }

    const existing = await this.db
      .select()
      .from(communicationDeliveryReceipts)
      .where(
        and(
          eq(communicationDeliveryReceipts.providerName, input.providerName),
          eq(communicationDeliveryReceipts.providerEventKey, input.providerEventKey),
        ),
      )
      .limit(1);

    return {
      receipt: mapReceiptRow(existing[0]!),
      alreadyProcessed: true,
    };
  }

  async listTemplates(filter?: {
    readonly purpose?: CommunicationPurpose;
    readonly channel?: CommunicationChannelType;
    readonly locale?: Locale;
    readonly approvalStatus?: TemplateApprovalStatus;
  }): Promise<ReadonlyArray<CommunicationTemplateEntity>> {
    const conds = [];
    if (filter?.purpose) {
      conds.push(eq(communicationTemplates.purpose, filter.purpose));
    }
    if (filter?.channel) {
      conds.push(eq(communicationTemplates.channel, filter.channel));
    }
    if (filter?.locale) {
      conds.push(eq(communicationTemplates.locale, filter.locale));
    }
    if (filter?.approvalStatus) {
      conds.push(eq(communicationTemplates.approvalStatus, filter.approvalStatus));
    }

    const rows = await this.db
      .select()
      .from(communicationTemplates)
      .where(conds.length > 0 ? and(...conds) : undefined)
      .orderBy(asc(communicationTemplates.templateKey), desc(communicationTemplates.version));
    return rows.map(mapTemplateRow);
  }

  async findTemplateById(id: string): Promise<CommunicationTemplateEntity | null> {
    const rows = await this.db
      .select()
      .from(communicationTemplates)
      .where(eq(communicationTemplates.id, id))
      .limit(1);
    return rows[0] ? mapTemplateRow(rows[0]) : null;
  }

  async findApprovedTemplate(input: {
    readonly purpose: CommunicationPurpose;
    readonly channel: CommunicationChannelType;
    readonly locale: Locale;
  }): Promise<CommunicationTemplateEntity | null> {
    const rows = await this.db
      .select()
      .from(communicationTemplates)
      .where(
        and(
          eq(communicationTemplates.purpose, input.purpose),
          eq(communicationTemplates.channel, input.channel),
          eq(communicationTemplates.locale, input.locale),
          eq(communicationTemplates.approvalStatus, 'APPROVED'),
        ),
      )
      .orderBy(desc(communicationTemplates.version))
      .limit(1);
    return rows[0] ? mapTemplateRow(rows[0]) : null;
  }

  async upsertTemplate(input: {
    readonly templateKey: string;
    readonly purpose: CommunicationPurpose;
    readonly channel: CommunicationChannelType;
    readonly locale: Locale;
    readonly version: number;
    readonly approvalStatus: TemplateApprovalStatus;
    readonly externalTemplateName: string | null;
    readonly dltTemplateId: string | null;
    readonly subjectTemplate: string | null;
    readonly bodyTemplate: string;
    readonly allowedVariables: ReadonlyArray<string>;
    readonly approvedByStaffId: string | null;
    readonly approvedAt: Date | null;
  }): Promise<CommunicationTemplateEntity> {
    const [row] = await this.db
      .insert(communicationTemplates)
      .values({
        templateKey: input.templateKey,
        purpose: input.purpose,
        channel: input.channel,
        locale: input.locale,
        version: input.version,
        approvalStatus: input.approvalStatus,
        externalTemplateName: input.externalTemplateName,
        dltTemplateId: input.dltTemplateId,
        subjectTemplate: input.subjectTemplate,
        bodyTemplate: input.bodyTemplate,
        allowedVariables: [...input.allowedVariables],
        approvedByStaffId: input.approvedByStaffId,
        approvedAt: input.approvedAt,
      })
      .onConflictDoUpdate({
        target: [
          communicationTemplates.templateKey,
          communicationTemplates.channel,
          communicationTemplates.locale,
          communicationTemplates.version,
        ],
        set: {
          purpose: input.purpose,
          approvalStatus: input.approvalStatus,
          externalTemplateName: input.externalTemplateName,
          dltTemplateId: input.dltTemplateId,
          subjectTemplate: input.subjectTemplate,
          bodyTemplate: input.bodyTemplate,
          allowedVariables: [...input.allowedVariables],
          approvedByStaffId: input.approvedByStaffId,
          approvedAt: input.approvedAt,
          updatedAt: new Date(),
        },
      })
      .returning();

    return mapTemplateRow(row!);
  }

  async updateTemplateApprovalStatus(input: {
    readonly templateId: string;
    readonly approvalStatus: TemplateApprovalStatus;
    readonly staffId: string;
    readonly now: Date;
  }): Promise<CommunicationTemplateEntity> {
    const [updated] = await this.db
      .update(communicationTemplates)
      .set({
        approvalStatus: input.approvalStatus,
        approvedByStaffId:
          input.approvalStatus === 'APPROVED' ? input.staffId : undefined,
        approvedAt: input.approvalStatus === 'APPROVED' ? input.now : undefined,
        updatedAt: input.now,
      })
      .where(eq(communicationTemplates.id, input.templateId))
      .returning();

    if (!updated) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Communication template not found.',
      });
    }

    return mapTemplateRow(updated);
  }

  async upsertScheduledReminder(input: {
    readonly appointmentId: string;
    readonly reminderKind: '24h' | '2h';
    readonly expectedAppointmentRevision: number;
    readonly scheduledFor: Date;
    readonly idempotencyKey: string;
    readonly correlationId: string;
  }): Promise<ScheduledAppointmentReminderEntity> {
    const inserted = await this.db
      .insert(scheduledAppointmentReminders)
      .values({
        appointmentId: input.appointmentId,
        reminderKind: input.reminderKind,
        expectedAppointmentRevision: input.expectedAppointmentRevision,
        scheduledFor: input.scheduledFor,
        timezone: 'Asia/Kolkata',
        status: 'SCHEDULED',
        idempotencyKey: input.idempotencyKey,
        correlationId: input.correlationId,
      })
      .onConflictDoNothing({
        target: scheduledAppointmentReminders.idempotencyKey,
      })
      .returning();

    if (inserted[0]) {
      return mapReminderRow(inserted[0]);
    }

    const existing = await this.db
      .select()
      .from(scheduledAppointmentReminders)
      .where(eq(scheduledAppointmentReminders.idempotencyKey, input.idempotencyKey))
      .limit(1);
    return mapReminderRow(existing[0]!);
  }

  async listDueScheduledReminders(
    now: Date,
    limit: number,
  ): Promise<ReadonlyArray<ScheduledAppointmentReminderEntity>> {
    const rows = await this.db
      .select()
      .from(scheduledAppointmentReminders)
      .where(
        and(
          eq(scheduledAppointmentReminders.status, 'SCHEDULED'),
          lte(scheduledAppointmentReminders.scheduledFor, now),
        ),
      )
      .orderBy(asc(scheduledAppointmentReminders.scheduledFor))
      .limit(clampLimit(limit));
    return rows.map(mapReminderRow);
  }

  async claimScheduledReminder(
    reminderId: string,
    now: Date,
  ): Promise<ScheduledAppointmentReminderEntity | null> {
    const rows = await this.db
      .update(scheduledAppointmentReminders)
      .set({
        status: 'PROCESSING',
        updatedAt: now,
      })
      .where(
        and(
          eq(scheduledAppointmentReminders.id, reminderId),
          eq(scheduledAppointmentReminders.status, 'SCHEDULED'),
        ),
      )
      .returning();
    return rows[0] ? mapReminderRow(rows[0]) : null;
  }

  async markReminderOutcome(input: {
    readonly reminderId: string;
    readonly status: ReminderJobStatus;
    readonly notificationRecordId: string | null;
    readonly cancelledReason: string | null;
    readonly processedAt: Date;
  }): Promise<ScheduledAppointmentReminderEntity> {
    const [updated] = await this.db
      .update(scheduledAppointmentReminders)
      .set({
        status: input.status,
        notificationRecordId: input.notificationRecordId,
        cancelledReason: input.cancelledReason,
        processedAt: input.processedAt,
        updatedAt: input.processedAt,
      })
      .where(eq(scheduledAppointmentReminders.id, input.reminderId))
      .returning();

    if (!updated) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Scheduled reminder not found.',
      });
    }
    return mapReminderRow(updated);
  }

  async cancelPendingRemindersForAppointment(input: {
    readonly appointmentId: string;
    readonly reason: string;
    readonly now: Date;
  }): Promise<number> {
    const updated = await this.db
      .update(scheduledAppointmentReminders)
      .set({
        status: 'CANCELLED',
        cancelledReason: input.reason.slice(0, 120),
        processedAt: input.now,
        updatedAt: input.now,
      })
      .where(
        and(
          eq(scheduledAppointmentReminders.appointmentId, input.appointmentId),
          inArray(scheduledAppointmentReminders.status, ['SCHEDULED', 'PROCESSING']),
        ),
      )
      .returning({ id: scheduledAppointmentReminders.id });
    return updated.length;
  }

  async listRemindersForAppointment(
    appointmentId: string,
  ): Promise<ReadonlyArray<ScheduledAppointmentReminderEntity>> {
    const rows = await this.db
      .select()
      .from(scheduledAppointmentReminders)
      .where(eq(scheduledAppointmentReminders.appointmentId, appointmentId))
      .orderBy(desc(scheduledAppointmentReminders.createdAt));
    return rows.map(mapReminderRow);
  }

  async getBudgetCounter(
    periodScope: 'daily_ist' | 'monthly_ist',
    periodKey: string,
    channel: CommunicationChannelType | 'all',
  ): Promise<CommunicationBudgetCounterEntity | null> {
    const rows = await this.db
      .select()
      .from(communicationBudgetCounters)
      .where(
        and(
          eq(communicationBudgetCounters.periodScope, periodScope),
          eq(communicationBudgetCounters.periodKey, periodKey),
          eq(communicationBudgetCounters.channel, channel),
        ),
      )
      .limit(1);
    return rows[0] ? mapBudgetRow(rows[0]) : null;
  }

  private async ensureBudgetRow(
    periodScope: 'daily_ist' | 'monthly_ist',
    periodKey: string,
    channel: CommunicationChannelType | 'all',
    now: Date,
  ): Promise<void> {
    await this.db
      .insert(communicationBudgetCounters)
      .values({
        periodScope,
        periodKey,
        channel,
        reservedCount: 0,
        sentCount: 0,
        failedCount: 0,
        reservedCostInr: '0',
        actualCostInr: '0',
        updatedAt: now,
      })
      .onConflictDoNothing({
        target: [
          communicationBudgetCounters.periodScope,
          communicationBudgetCounters.periodKey,
          communicationBudgetCounters.channel,
        ],
      });
  }

  async reserveCommunicationBudget(input: {
    readonly dailyKey: string;
    readonly monthlyKey: string;
    readonly channel: CommunicationChannelType;
    readonly countDelta: number;
    readonly estimatedCostInr: number;
    readonly dailyLimit: number;
    readonly monthlyCostLimitInr: number;
    readonly now: Date;
  }): Promise<{
    readonly allowed: boolean;
    readonly reason?: 'daily_limit_reached' | 'monthly_cost_limit_reached';
    readonly dailyCount: number;
    readonly monthlyCostInr: number;
  }> {
    await this.ensureBudgetRow('daily_ist', input.dailyKey, 'all', input.now);
    await this.ensureBudgetRow('monthly_ist', input.monthlyKey, 'all', input.now);
    await this.ensureBudgetRow('daily_ist', input.dailyKey, input.channel, input.now);
    await this.ensureBudgetRow('monthly_ist', input.monthlyKey, input.channel, input.now);

    const safeDelta = Math.max(0, Math.trunc(input.countDelta));
    const safeCost = Math.max(0, input.estimatedCostInr);

    // Atomic conditional daily cap reservation
    const dailyReserved = await this.db
      .update(communicationBudgetCounters)
      .set({
        reservedCount: sql`${communicationBudgetCounters.reservedCount} + ${safeDelta}`,
        reservedCostInr: sql`${communicationBudgetCounters.reservedCostInr} + ${safeCost}`,
        updatedAt: input.now,
      })
      .where(
        and(
          eq(communicationBudgetCounters.periodScope, 'daily_ist'),
          eq(communicationBudgetCounters.periodKey, input.dailyKey),
          eq(communicationBudgetCounters.channel, 'all'),
          sql`${communicationBudgetCounters.reservedCount} + ${safeDelta} <= ${Math.max(0, Math.trunc(input.dailyLimit))}`,
        ),
      )
      .returning();

    if (!dailyReserved[0]) {
      const currentDaily = await this.getBudgetCounter(
        'daily_ist',
        input.dailyKey,
        'all',
      );
      const currentMonthly = await this.getBudgetCounter(
        'monthly_ist',
        input.monthlyKey,
        'all',
      );
      return {
        allowed: false,
        reason: 'daily_limit_reached',
        dailyCount: currentDaily?.reservedCount ?? 0,
        monthlyCostInr: currentMonthly?.reservedCostInr ?? 0,
      };
    }

    // Atomic conditional monthly INR ceiling reservation
    const monthlyReserved = await this.db
      .update(communicationBudgetCounters)
      .set({
        reservedCount: sql`${communicationBudgetCounters.reservedCount} + ${safeDelta}`,
        reservedCostInr: sql`${communicationBudgetCounters.reservedCostInr} + ${safeCost}`,
        updatedAt: input.now,
      })
      .where(
        and(
          eq(communicationBudgetCounters.periodScope, 'monthly_ist'),
          eq(communicationBudgetCounters.periodKey, input.monthlyKey),
          eq(communicationBudgetCounters.channel, 'all'),
          sql`${communicationBudgetCounters.reservedCostInr} + ${safeCost} <= ${Math.max(0, input.monthlyCostLimitInr)}`,
        ),
      )
      .returning();

    if (!monthlyReserved[0]) {
      // Roll back daily reservation cleanly if monthly limit would be exceeded
      await this.db
        .update(communicationBudgetCounters)
        .set({
          reservedCount: sql`GREATEST(0, ${communicationBudgetCounters.reservedCount} - ${safeDelta})`,
          reservedCostInr: sql`GREATEST(0, ${communicationBudgetCounters.reservedCostInr} - ${safeCost})`,
          updatedAt: input.now,
        })
        .where(eq(communicationBudgetCounters.id, dailyReserved[0].id));

      const currentMonthly = await this.getBudgetCounter(
        'monthly_ist',
        input.monthlyKey,
        'all',
      );
      return {
        allowed: false,
        reason: 'monthly_cost_limit_reached',
        dailyCount: Math.max(0, dailyReserved[0].reservedCount - safeDelta),
        monthlyCostInr: currentMonthly?.reservedCostInr ?? 0,
      };
    }

    // Increment per-channel telemetry counters unconditionally once aggregate caps allow
    await this.db
      .update(communicationBudgetCounters)
      .set({
        reservedCount: sql`${communicationBudgetCounters.reservedCount} + ${safeDelta}`,
        reservedCostInr: sql`${communicationBudgetCounters.reservedCostInr} + ${safeCost}`,
        updatedAt: input.now,
      })
      .where(
        or(
          and(
            eq(communicationBudgetCounters.periodScope, 'daily_ist'),
            eq(communicationBudgetCounters.periodKey, input.dailyKey),
            eq(communicationBudgetCounters.channel, input.channel),
          ),
          and(
            eq(communicationBudgetCounters.periodScope, 'monthly_ist'),
            eq(communicationBudgetCounters.periodKey, input.monthlyKey),
            eq(communicationBudgetCounters.channel, input.channel),
          ),
        ),
      );

    return {
      allowed: true,
      dailyCount: dailyReserved[0].reservedCount,
      monthlyCostInr: Number(monthlyReserved[0].reservedCostInr),
    };
  }

  async reconcileBudgetOutcome(input: {
    readonly dailyKey: string;
    readonly monthlyKey: string;
    readonly channel: CommunicationChannelType;
    readonly sentDelta: number;
    readonly failedDelta: number;
    readonly actualCostInr: number;
    readonly now: Date;
  }): Promise<void> {
    const safeSent = Math.max(0, Math.trunc(input.sentDelta));
    const safeFailed = Math.max(0, Math.trunc(input.failedDelta));
    const safeActualCost = Math.max(0, input.actualCostInr);

    const targets: ReadonlyArray<{
      readonly scope: 'daily_ist' | 'monthly_ist';
      readonly key: string;
      readonly chan: CommunicationChannelType | 'all';
    }> = [
      { scope: 'daily_ist', key: input.dailyKey, chan: 'all' },
      { scope: 'monthly_ist', key: input.monthlyKey, chan: 'all' },
      { scope: 'daily_ist', key: input.dailyKey, chan: input.channel },
      { scope: 'monthly_ist', key: input.monthlyKey, chan: input.channel },
    ];

    for (const target of targets) {
      await this.ensureBudgetRow(target.scope, target.key, target.chan, input.now);
      await this.db
        .update(communicationBudgetCounters)
        .set({
          sentCount: sql`${communicationBudgetCounters.sentCount} + ${safeSent}`,
          failedCount: sql`${communicationBudgetCounters.failedCount} + ${safeFailed}`,
          actualCostInr: sql`${communicationBudgetCounters.actualCostInr} + ${safeActualCost}`,
          updatedAt: input.now,
        })
        .where(
          and(
            eq(communicationBudgetCounters.periodScope, target.scope),
            eq(communicationBudgetCounters.periodKey, target.key),
            eq(communicationBudgetCounters.channel, target.chan),
          ),
        );
    }
  }

  async isDestinationSuppressed(
    channel: ExternalPatientChannel,
    destinationHash: string,
  ): Promise<boolean> {
    const rows = await this.db
      .select({ id: communicationSuppressions.id })
      .from(communicationSuppressions)
      .where(
        and(
          eq(communicationSuppressions.channel, channel),
          eq(communicationSuppressions.destinationHash, destinationHash),
          eq(communicationSuppressions.active, true),
        ),
      )
      .limit(1);
    return rows.length > 0;
  }

  async upsertSuppression(input: {
    readonly channel: ExternalPatientChannel;
    readonly destinationHash: string;
    readonly destinationMasked: string;
    readonly reason: SuppressionReason;
    readonly active: boolean;
    readonly sourceEventKey: string | null;
    readonly now: Date;
  }): Promise<CommunicationSuppressionEntity> {
    const [row] = await this.db
      .insert(communicationSuppressions)
      .values({
        channel: input.channel,
        destinationHash: input.destinationHash,
        destinationMasked: input.destinationMasked,
        reason: input.reason,
        active: input.active,
        sourceEventKey: input.sourceEventKey,
        updatedAt: input.now,
        liftedAt: input.active ? null : input.now,
      })
      .onConflictDoUpdate({
        target: [
          communicationSuppressions.channel,
          communicationSuppressions.destinationHash,
        ],
        set: {
          reason: input.reason,
          active: input.active,
          sourceEventKey: input.sourceEventKey,
          updatedAt: input.now,
          liftedAt: input.active ? null : input.now,
        },
      })
      .returning();

    return mapSuppressionRow(row!);
  }

  async listSuppressions(
    pagination: PaginationParams,
  ): Promise<ReadonlyArray<CommunicationSuppressionEntity>> {
    const rows = await this.db
      .select()
      .from(communicationSuppressions)
      .orderBy(desc(communicationSuppressions.updatedAt))
      .limit(clampLimit(pagination.limit))
      .offset(clampOffset(pagination.offset));
    return rows.map(mapSuppressionRow);
  }

  async consumeWebhookNonce(
    nonceKey: string,
    source: string,
    expiresAt: Date,
    now: Date,
  ): Promise<boolean> {
    // Opportunistic expired nonce cleanup keeps table bounded cleanly
    await this.db
      .delete(communicationWebhookNonces)
      .where(lt(communicationWebhookNonces.expiresAt, now));

    const inserted = await this.db
      .insert(communicationWebhookNonces)
      .values({
        nonceKey: nonceKey.slice(0, 180),
        source: source.slice(0, 48),
        expiresAt,
      })
      .onConflictDoNothing({
        target: communicationWebhookNonces.nonceKey,
      })
      .returning({ nonceKey: communicationWebhookNonces.nonceKey });

    return inserted.length > 0;
  }

  async listOutboxEventsForAdmin(params: {
    readonly deliveryStatus?: NotificationOutboxEntity['deliveryStatus'];
    readonly eventType?: string;
    readonly pagination: PaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<NotificationOutboxEntity>;
    readonly totalCount: number;
  }> {
    const conds = [];
    if (params.deliveryStatus) {
      conds.push(eq(notificationOutbox.deliveryStatus, params.deliveryStatus));
    }
    if (params.eventType) {
      conds.push(eq(notificationOutbox.eventType, params.eventType));
    }
    const whereClause = conds.length > 0 ? and(...conds) : undefined;
    const rows = await this.db
      .select()
      .from(notificationOutbox)
      .where(whereClause)
      .orderBy(desc(notificationOutbox.createdAt))
      .limit(clampLimit(params.pagination.limit))
      .offset(clampOffset(params.pagination.offset));

    const [countRow] = await this.db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(notificationOutbox)
      .where(whereClause);

    return {
      items: rows.map(mapOutboxRow),
      totalCount: Number(countRow?.cnt ?? 0),
    };
  }

  async listScheduledRemindersForAdmin(params: {
    readonly status?: ReminderJobStatus;
    readonly pagination: PaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<ScheduledAppointmentReminderEntity>;
    readonly totalCount: number;
  }> {
    const whereClause = params.status
      ? eq(scheduledAppointmentReminders.status, params.status)
      : undefined;
    const rows = await this.db
      .select()
      .from(scheduledAppointmentReminders)
      .where(whereClause)
      .orderBy(desc(scheduledAppointmentReminders.scheduledFor))
      .limit(clampLimit(params.pagination.limit))
      .offset(clampOffset(params.pagination.offset));

    const [countRow] = await this.db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(scheduledAppointmentReminders)
      .where(whereClause);

    return {
      items: rows.map(mapReminderRow),
      totalCount: Number(countRow?.cnt ?? 0),
    };
  }

  async listDeliveryReceiptsByNotification(
    notificationRecordId: string,
  ): Promise<ReadonlyArray<DeliveryReceiptEntity>> {
    const rows = await this.db
      .select()
      .from(communicationDeliveryReceipts)
      .where(
        eq(communicationDeliveryReceipts.notificationRecordId, notificationRecordId),
      )
      .orderBy(desc(communicationDeliveryReceipts.occurredAt));
    return rows.map(mapReceiptRow);
  }

  async listMonthlyBudgetCounters(
    monthlyKey: string,
  ): Promise<ReadonlyArray<CommunicationBudgetCounterEntity>> {
    const rows = await this.db
      .select()
      .from(communicationBudgetCounters)
      .where(
        and(
          eq(communicationBudgetCounters.periodScope, 'monthly_ist'),
          eq(communicationBudgetCounters.periodKey, monthlyKey),
        ),
      );
    return rows.map(mapBudgetRow);
  }
}
