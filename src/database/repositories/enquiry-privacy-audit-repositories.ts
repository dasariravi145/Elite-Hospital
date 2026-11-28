import 'server-only';
import { and, asc, desc, eq, gte, ilike, isNull, lte, or, sql } from 'drizzle-orm';
import {
  auditEvents,
  communicationPreferences,
  enquiries,
  enquiryStatusHistory,
  legalDocumentVersions,
  notificationOutbox,
  privacyAcknowledgements,
} from '@/database/schema';
import { DomainError } from '@/domain/errors';
import { redactAuditMetadata } from '@/server/security/audit-log';
import type {
  ActorType,
  AuditEventEntity,
  CommunicationPreferencesEntity,
  EnquiryCategoryCode,
  EnquiryEntity,
  EnquiryStatusCode,
  EnquiryStatusHistoryEntity,
  LegalDocumentVersionEntity,
  NotificationOutboxEntity,
  OutboxAggregateType,
  OutboxEventType,
  PrivacyAcknowledgementEntity,
} from '@/domain/appointments/types';
import type {
  AuditEventRepository,
  CommunicationPreferenceRepository,
  EnquiryRepository,
  LegalDocumentVersionRepository,
  NotificationOutboxRepository,
  PaginationParams,
  PrivacyAcknowledgementRepository,
} from '@/repositories/interfaces';
import type { Locale } from '@/types/i18n';
import type { DrizzleQueryRunner } from './hospital-content-repositories';

function clampLimit(limit: number): number {
  return Math.max(1, Math.min(Math.trunc(limit), 100));
}

function clampOffset(offset: number): number {
  return Math.max(0, Math.trunc(offset));
}

export class DrizzleLegalDocumentVersionRepository
  implements LegalDocumentVersionRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  async findByTypeAndVersion(
    documentType: 'privacy-policy' | 'terms-and-conditions' | 'accessibility',
    versionTag: string,
  ): Promise<LegalDocumentVersionEntity | null> {
    const rows = await this.db
      .select()
      .from(legalDocumentVersions)
      .where(
        and(
          eq(legalDocumentVersions.documentType, documentType),
          eq(legalDocumentVersions.versionTag, versionTag),
        ),
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      id: row.id,
      documentType: row.documentType as LegalDocumentVersionEntity['documentType'],
      versionTag: row.versionTag,
      approvalStatus: row.approvalStatus,
      contentChecksum: row.contentChecksum,
      effectiveAt: row.effectiveAt,
      approvedAt: row.approvedAt,
      createdAt: row.createdAt,
    };
  }
}

export class DrizzlePrivacyAcknowledgementRepository
  implements PrivacyAcknowledgementRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  async record(input: {
    readonly patientId: string | null;
    readonly enquiryReferenceId: string | null;
    readonly legalDocumentVersionId: string;
    readonly processingPurpose: PrivacyAcknowledgementEntity['processingPurpose'];
    readonly acknowledgementType: PrivacyAcknowledgementEntity['acknowledgementType'];
    readonly consentState: PrivacyAcknowledgementEntity['consentState'];
    readonly language: Locale;
  }): Promise<PrivacyAcknowledgementEntity> {
    const rows = await this.db
      .insert(privacyAcknowledgements)
      .values({
        patientId: input.patientId,
        enquiryReferenceId: input.enquiryReferenceId,
        legalDocumentVersionId: input.legalDocumentVersionId,
        processingPurpose: input.processingPurpose,
        acknowledgementType: input.acknowledgementType,
        consentState: input.consentState,
        language: input.language,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to persist privacy acknowledgement.',
      });
    }

    return {
      id: row.id,
      patientId: row.patientId,
      enquiryReferenceId: row.enquiryReferenceId,
      legalDocumentVersionId: row.legalDocumentVersionId,
      processingPurpose: row.processingPurpose,
      acknowledgementType: row.acknowledgementType,
      consentState: row.consentState,
      language: row.language,
      recordedAt: row.recordedAt,
      withdrawnAt: row.withdrawnAt,
    };
  }
}

export class DrizzleCommunicationPreferenceRepository
  implements CommunicationPreferenceRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(
    row: typeof communicationPreferences.$inferSelect,
  ): CommunicationPreferencesEntity {
    return {
      id: row.id,
      patientId: row.patientId,
      allowPhoneCalls: row.allowPhoneCalls,
      allowSms: row.allowSms,
      allowEmail: row.allowEmail,
      allowWhatsappTransactional: row.allowWhatsappTransactional,
      allowMarketingCommunications: row.allowMarketingCommunications,
      preferredLanguage: row.preferredLanguage,
      consentVersion: row.consentVersion,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  async findByPatientId(patientId: string): Promise<CommunicationPreferencesEntity | null> {
    const rows = await this.db
      .select()
      .from(communicationPreferences)
      .where(eq(communicationPreferences.patientId, patientId))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async upsertForPatient(input: {
    readonly patientId: string;
    readonly allowPhoneCalls: boolean;
    readonly allowSms: boolean;
    readonly allowEmail: boolean;
    readonly allowWhatsappTransactional: boolean;
    readonly allowMarketingCommunications: boolean;
    readonly preferredLanguage: Locale;
    readonly consentVersion: string;
  }): Promise<CommunicationPreferencesEntity> {
    const existing = await this.findByPatientId(input.patientId);
    const rows = await this.db
      .insert(communicationPreferences)
      .values({
        patientId: input.patientId,
        allowPhoneCalls: input.allowPhoneCalls,
        allowSms: input.allowSms,
        allowEmail: input.allowEmail,
        allowWhatsappTransactional: input.allowWhatsappTransactional,
        allowMarketingCommunications: input.allowMarketingCommunications,
        preferredLanguage: input.preferredLanguage,
        consentVersion: input.consentVersion,
        updatedAt: new Date(),
        version: (existing?.version ?? 0) + 1,
      })
      .onConflictDoUpdate({
        target: communicationPreferences.patientId,
        set: {
          allowPhoneCalls: input.allowPhoneCalls,
          allowSms: input.allowSms,
          allowEmail: input.allowEmail,
          allowWhatsappTransactional: input.allowWhatsappTransactional,
          allowMarketingCommunications: input.allowMarketingCommunications,
          preferredLanguage: input.preferredLanguage,
          consentVersion: input.consentVersion,
          updatedAt: new Date(),
          version: (existing?.version ?? 1) + 1,
        },
      })
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to save communication preferences.',
      });
    }
    return this.mapRow(rows[0]);
  }
}

export class DrizzleEnquiryRepository implements EnquiryRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(row: typeof enquiries.$inferSelect): EnquiryEntity {
    return {
      id: row.id,
      referenceCode: row.referenceCode,
      contactName: row.contactName,
      phoneE164: row.phoneE164,
      email: row.email,
      category: row.category,
      messageBody: row.messageBody,
      preferredLanguage: row.preferredLanguage,
      privacyAcknowledgementId: row.privacyAcknowledgementId,
      status: row.status,
      assignedStaffId: row.assignedStaffId,
      retentionExpiresAt: row.retentionExpiresAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  async findById(id: string): Promise<EnquiryEntity | null> {
    const rows = await this.db
      .select()
      .from(enquiries)
      .where(eq(enquiries.id, id))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findByReferenceCode(referenceCode: string): Promise<EnquiryEntity | null> {
    const rows = await this.db
      .select()
      .from(enquiries)
      .where(eq(enquiries.referenceCode, referenceCode))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async create(input: {
    readonly referenceCode: string;
    readonly contactName: string;
    readonly phoneE164: string;
    readonly email: string | null;
    readonly category: EnquiryCategoryCode;
    readonly messageBody: string | null;
    readonly preferredLanguage: Locale;
    readonly privacyAcknowledgementId: string;
    readonly status: EnquiryStatusCode;
  }): Promise<EnquiryEntity> {
    const rows = await this.db
      .insert(enquiries)
      .values({
        referenceCode: input.referenceCode,
        contactName: input.contactName,
        phoneE164: input.phoneE164,
        email: input.email,
        category: input.category,
        messageBody: input.messageBody,
        preferredLanguage: input.preferredLanguage,
        privacyAcknowledgementId: input.privacyAcknowledgementId,
        status: input.status,
      })
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Enquiry insert failed to return created row.',
      });
    }
    return this.mapRow(rows[0]);
  }

  async updateStatusWithOptimisticLock(input: {
    readonly enquiryId: string;
    readonly expectedVersion: number;
    readonly nextStatus: EnquiryStatusCode;
    readonly assignedStaffId?: string | null;
  }): Promise<EnquiryEntity> {
    const rows = await this.db
      .update(enquiries)
      .set({
        status: input.nextStatus,
        assignedStaffId: input.assignedStaffId,
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(enquiries.id, input.enquiryId),
          eq(enquiries.version, input.expectedVersion),
        ),
      )
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: `Optimistic lock failure updating enquiry ${input.enquiryId}.`,
      });
    }
    return this.mapRow(rows[0]);
  }

  async appendHistory(input: {
    readonly enquiryId: string;
    readonly previousStatus: EnquiryStatusCode | null;
    readonly newStatus: EnquiryStatusCode;
    readonly actorType: ActorType;
    readonly actorId: string | null;
    readonly reasonCode: string | null;
    readonly correlationId: string;
  }): Promise<EnquiryStatusHistoryEntity> {
    const rows = await this.db
      .insert(enquiryStatusHistory)
      .values({
        enquiryId: input.enquiryId,
        previousStatus: input.previousStatus,
        newStatus: input.newStatus,
        actorType: input.actorType,
        actorId: input.actorId,
        reasonCode: input.reasonCode,
        correlationId: input.correlationId,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to append enquiry status history.',
      });
    }

    return {
      id: row.id,
      enquiryId: row.enquiryId,
      previousStatus: row.previousStatus,
      newStatus: row.newStatus,
      actorType: row.actorType,
      actorId: row.actorId,
      reasonCode: row.reasonCode,
      correlationId: row.correlationId,
      createdAt: row.createdAt,
    };
  }
}

export class DrizzleNotificationOutboxRepository
  implements NotificationOutboxRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(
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
      sanitizedErrorCode: row.sanitizedErrorCode,
      createdAt: row.createdAt,
      processedAt: row.processedAt,
    };
  }

  async enqueue(input: {
    readonly idempotencyKey: string;
    readonly eventType: OutboxEventType;
    readonly aggregateType: OutboxAggregateType;
    readonly aggregateId: string;
    readonly channel: NotificationOutboxEntity['channel'];
    readonly payload: Readonly<Record<string, unknown>>;
    readonly correlationId: string;
  }): Promise<NotificationOutboxEntity> {
    const rows = await this.db
      .insert(notificationOutbox)
      .values({
        idempotencyKey: input.idempotencyKey,
        eventType: input.eventType,
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        channel: input.channel,
        payload: { ...input.payload },
        correlationId: input.correlationId,
        status: 'queued',
        deliveryStatus: 'PENDING',
      })
      .onConflictDoNothing({ target: notificationOutbox.idempotencyKey })
      .returning();

    if (rows[0]) {
      return this.mapRow(rows[0]);
    }

    const existing = await this.db
      .select()
      .from(notificationOutbox)
      .where(eq(notificationOutbox.idempotencyKey, input.idempotencyKey))
      .limit(1);

    if (!existing[0]) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to enqueue notification outbox event.',
      });
    }
    return this.mapRow(existing[0]);
  }

  async listPendingBatch(
    now: Date,
    limit: number,
  ): Promise<ReadonlyArray<NotificationOutboxEntity>> {
    const rows = await this.db
      .select()
      .from(notificationOutbox)
      .where(
        and(
          eq(notificationOutbox.deliveryStatus, 'PENDING'),
          or(
            isNull(notificationOutbox.nextRetryAt),
            lte(notificationOutbox.nextRetryAt, now),
          ),
        ),
      )
      .orderBy(asc(notificationOutbox.createdAt))
      .limit(clampLimit(limit));

    return rows.map((row) => this.mapRow(row));
  }
}

export class DrizzleAuditEventRepository implements AuditEventRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  async append(input: {
    readonly actorType: ActorType;
    readonly actorId: string | null;
    readonly action: string;
    readonly resourceType: string;
    readonly resourceId: string | null;
    readonly correlationId: string;
    readonly sanitizedChangeMetadata: Readonly<
      Record<string, string | number | boolean | null>
    >;
    readonly outcome: 'success' | 'denied' | 'error';
    readonly ipHash?: string | null;
  }): Promise<AuditEventEntity> {
    // Re-apply redaction barrier inside the persistence layer so caller leaks are blocked.
    const sanitizedMetadata = redactAuditMetadata({
      ...input.sanitizedChangeMetadata,
    });

    const rows = await this.db
      .insert(auditEvents)
      .values({
        actorType: input.actorType,
        actorId: input.actorId,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: sanitizedMetadata,
        outcome: input.outcome,
        ipHash: input.ipHash ?? null,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to append redacted audit event.',
      });
    }

    return {
      id: row.id,
      actorType: row.actorType,
      actorId: row.actorId,
      action: row.action,
      resourceType: row.resourceType,
      resourceId: row.resourceId,
      correlationId: row.correlationId,
      sanitizedChangeMetadata: row.sanitizedChangeMetadata,
      outcome: row.outcome,
      ipHash: row.ipHash,
      createdAt: row.createdAt,
    };
  }

  async listByResource(
    resourceType: string,
    resourceId: string,
    pagination: PaginationParams,
  ): Promise<ReadonlyArray<AuditEventEntity>> {
    const rows = await this.db
      .select()
      .from(auditEvents)
      .where(
        and(
          eq(auditEvents.resourceType, resourceType),
          eq(auditEvents.resourceId, resourceId),
        ),
      )
      .orderBy(desc(auditEvents.createdAt))
      .limit(clampLimit(pagination.limit))
      .offset(clampOffset(pagination.offset));

    return rows.map((row) => ({
      id: row.id,
      actorType: row.actorType,
      actorId: row.actorId,
      action: row.action,
      resourceType: row.resourceType,
      resourceId: row.resourceId,
      correlationId: row.correlationId,
      sanitizedChangeMetadata: row.sanitizedChangeMetadata,
      outcome: row.outcome,
      ipHash: row.ipHash,
      createdAt: row.createdAt,
    }));
  }

  async querySanitizedEvents(params: {
    readonly actorId?: string;
    readonly action?: string;
    readonly resourceType?: string;
    readonly outcome?: 'success' | 'denied' | 'error';
    readonly correlationId?: string;
    readonly dateFrom?: Date;
    readonly dateTo?: Date;
    readonly pagination: PaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<AuditEventEntity>;
    readonly totalCount: number;
  }> {
    const conditions = [];
    if (params.actorId) {
      conditions.push(eq(auditEvents.actorId, params.actorId));
    }
    if (params.action?.trim()) {
      conditions.push(ilike(auditEvents.action, `%${params.action.trim()}%`));
    }
    if (params.resourceType?.trim()) {
      conditions.push(eq(auditEvents.resourceType, params.resourceType.trim()));
    }
    if (params.outcome) {
      conditions.push(eq(auditEvents.outcome, params.outcome));
    }
    if (params.correlationId?.trim()) {
      conditions.push(eq(auditEvents.correlationId, params.correlationId.trim()));
    }
    if (params.dateFrom) {
      conditions.push(gte(auditEvents.createdAt, params.dateFrom));
    }
    if (params.dateTo) {
      conditions.push(lte(auditEvents.createdAt, params.dateTo));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const countRows = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(auditEvents)
      .where(whereClause);

    const rows = await this.db
      .select()
      .from(auditEvents)
      .where(whereClause)
      .orderBy(desc(auditEvents.createdAt))
      .limit(clampLimit(params.pagination.limit))
      .offset(clampOffset(params.pagination.offset));

    return {
      items: rows.map((row) => ({
        id: row.id,
        actorType: row.actorType,
        actorId: row.actorId,
        action: row.action,
        resourceType: row.resourceType,
        resourceId: row.resourceId,
        correlationId: row.correlationId,
        sanitizedChangeMetadata: row.sanitizedChangeMetadata,
        outcome: row.outcome,
        ipHash: row.ipHash,
        createdAt: row.createdAt,
      })),
      totalCount: countRows[0]?.count ?? 0,
    };
  }
}
