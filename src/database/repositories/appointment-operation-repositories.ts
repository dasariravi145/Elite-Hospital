import 'server-only';
import { and, asc, desc, eq, gt, lt, sql } from 'drizzle-orm';
import {
  appointmentAccessTokens,
  appointmentIdempotencyKeys,
  appointmentScheduleAllocations,
  appointmentStatusHistory,
  appointments,
  patients,
} from '@/database/schema';
import { DomainError } from '@/domain/errors';
import type {
  AppointmentAccessTokenEntity,
  AppointmentAllocationEntity,
  AppointmentEntity,
  AppointmentIdempotencyEntity,
  AppointmentLifecycleStatus,
  AppointmentStatusHistoryEntity,
  PatientContactEntity,
} from '@/domain/appointments/types';
import type {
  AppointmentAccessTokenRepository,
  AppointmentAllocationRepository,
  AppointmentRepository,
  AppointmentStatusHistoryRepository,
  IdempotencyRepository,
  PaginationParams,
  PatientRepository,
} from '@/repositories/interfaces';
import type { Locale, LocalizedText } from '@/types/i18n';
import type { DrizzleQueryRunner } from './hospital-content-repositories';

function clampLimit(limit: number): number {
  return Math.max(1, Math.min(Math.trunc(limit), 100));
}

function clampOffset(offset: number): number {
  return Math.max(0, Math.trunc(offset));
}

export class DrizzlePatientRepository implements PatientRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(row: typeof patients.$inferSelect): PatientContactEntity {
    return {
      id: row.id,
      fullName: row.fullName,
      phoneE164: row.phoneE164,
      phoneLast4: row.phoneLast4,
      email: row.email,
      preferredLanguage: row.preferredLanguage,
      isRepresentedPatient: row.isRepresentedPatient,
      representativeName: row.representativeName,
      representativeRelationship: row.representativeRelationship,
      retentionExpiresAt: row.retentionExpiresAt,
      anonymizedAt: row.anonymizedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  async findById(id: string): Promise<PatientContactEntity | null> {
    const rows = await this.db
      .select()
      .from(patients)
      .where(eq(patients.id, id))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findByPhoneE164(phoneE164: string): Promise<ReadonlyArray<PatientContactEntity>> {
    const rows = await this.db
      .select()
      .from(patients)
      .where(eq(patients.phoneE164, phoneE164))
      .orderBy(desc(patients.createdAt))
      .limit(20);
    return rows.map((row) => this.mapRow(row));
  }

  async create(input: {
    readonly fullName: string;
    readonly phoneE164: string;
    readonly phoneLast4: string;
    readonly email: string | null;
    readonly preferredLanguage: Locale;
    readonly isRepresentedPatient: boolean;
    readonly representativeName: string | null;
    readonly representativeRelationship: string | null;
  }): Promise<PatientContactEntity> {
    const rows = await this.db
      .insert(patients)
      .values({
        fullName: input.fullName,
        phoneE164: input.phoneE164,
        phoneLast4: input.phoneLast4,
        email: input.email,
        preferredLanguage: input.preferredLanguage,
        isRepresentedPatient: input.isRepresentedPatient,
        representativeName: input.representativeName,
        representativeRelationship: input.representativeRelationship,
      })
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Patient creation failed to return persisted row.',
      });
    }
    return this.mapRow(rows[0]);
  }

  async anonymize(
    patientId: string,
    anonymizedAt: Date,
    expectedVersion: number,
  ): Promise<void> {
    const updated = await this.db
      .update(patients)
      .set({
        fullName: 'ANONYMIZED',
        phoneE164: '+910000000000',
        phoneLast4: '0000',
        email: null,
        representativeName: null,
        anonymizedAt,
        updatedAt: anonymizedAt,
        version: expectedVersion + 1,
      })
      .where(and(eq(patients.id, patientId), eq(patients.version, expectedVersion)))
      .returning({ id: patients.id });

    if (updated.length === 0) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Optimistic lock mismatch while anonymising patient contact.',
      });
    }
  }
}

export class DrizzleAppointmentRepository implements AppointmentRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(row: typeof appointments.$inferSelect): AppointmentEntity {
    return {
      id: row.id,
      referenceCode: row.referenceCode,
      patientId: row.patientId,
      specialityId: row.specialityId,
      requestedConsultantId: row.requestedConsultantId,
      assignedConsultantId: row.assignedConsultantId,
      consultationType: row.consultationType,
      requestSource: row.requestSource,
      preferredDate: row.preferredDate,
      preferredSession: row.preferredSession,
      confirmedStartAt: row.confirmedStartAt,
      confirmedEndAt: row.confirmedEndAt,
      status: row.status,
      privacyAcknowledgementId: row.privacyAcknowledgementId,
      patientFacingMessage:
        row.patientFacingMessageEn && row.patientFacingMessageTe
          ? { en: row.patientFacingMessageEn, te: row.patientFacingMessageTe }
          : null,
      preferredLanguage: row.preferredLanguage,
      receptionVerifiedBy: row.receptionVerifiedBy,
      confirmedAt: row.confirmedAt,
      cancelledAt: row.cancelledAt,
      completedAt: row.completedAt,
      retentionExpiresAt: row.retentionExpiresAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  async findById(id: string): Promise<AppointmentEntity | null> {
    const rows = await this.db
      .select()
      .from(appointments)
      .where(eq(appointments.id, id))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findByReferenceCode(referenceCode: string): Promise<AppointmentEntity | null> {
    const rows = await this.db
      .select()
      .from(appointments)
      .where(eq(appointments.referenceCode, referenceCode))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async listByPatientId(
    patientId: string,
    pagination: PaginationParams,
  ): Promise<ReadonlyArray<AppointmentEntity>> {
    const rows = await this.db
      .select()
      .from(appointments)
      .where(eq(appointments.patientId, patientId))
      .orderBy(desc(appointments.createdAt))
      .limit(clampLimit(pagination.limit))
      .offset(clampOffset(pagination.offset));

    return rows.map((row) => this.mapRow(row));
  }

  async listForAdmin(params: {
    readonly status?: AppointmentLifecycleStatus;
    readonly specialityId?: string;
    readonly preferredDate?: string;
    readonly pagination: PaginationParams;
  }): Promise<ReadonlyArray<AppointmentEntity>> {
    const conditions = [];
    if (params.status) {
      conditions.push(eq(appointments.status, params.status));
    }
    if (params.specialityId) {
      conditions.push(eq(appointments.specialityId, params.specialityId));
    }
    if (params.preferredDate) {
      conditions.push(eq(appointments.preferredDate, params.preferredDate));
    }

    const rows = await this.db
      .select()
      .from(appointments)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(appointments.createdAt))
      .limit(clampLimit(params.pagination.limit))
      .offset(clampOffset(params.pagination.offset));

    return rows.map((row) => this.mapRow(row));
  }

  async create(input: {
    readonly referenceCode: string;
    readonly patientId: string;
    readonly specialityId: string;
    readonly requestedConsultantId: string | null;
    readonly assignedConsultantId: string | null;
    readonly consultationType: AppointmentEntity['consultationType'];
    readonly requestSource: AppointmentEntity['requestSource'];
    readonly preferredDate: string;
    readonly preferredSession: AppointmentEntity['preferredSession'];
    readonly status: AppointmentLifecycleStatus;
    readonly privacyAcknowledgementId: string;
    readonly patientFacingMessage: LocalizedText;
    readonly preferredLanguage: Locale;
    readonly createdAt?: Date;
  }): Promise<AppointmentEntity> {
    const rows = await this.db
      .insert(appointments)
      .values({
        referenceCode: input.referenceCode,
        patientId: input.patientId,
        specialityId: input.specialityId,
        requestedConsultantId: input.requestedConsultantId,
        assignedConsultantId: input.assignedConsultantId,
        consultationType: input.consultationType,
        requestSource: input.requestSource,
        preferredDate: input.preferredDate,
        preferredSession: input.preferredSession,
        status: input.status,
        privacyAcknowledgementId: input.privacyAcknowledgementId,
        patientFacingMessageEn: input.patientFacingMessage.en,
        patientFacingMessageTe: input.patientFacingMessage.te,
        preferredLanguage: input.preferredLanguage,
        ...(input.createdAt ? { createdAt: input.createdAt, updatedAt: input.createdAt } : {}),
      })
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Appointment insert failed to return created row.',
      });
    }
    return this.mapRow(rows[0]);
  }

  async updateWithOptimisticLock(input: {
    readonly appointmentId: string;
    readonly expectedVersion: number;
    readonly patch: {
      readonly status: AppointmentLifecycleStatus;
      readonly assignedConsultantId?: string | null;
      readonly confirmedStartAt?: Date | null;
      readonly confirmedEndAt?: Date | null;
      readonly receptionVerifiedBy?: string | null;
      readonly patientFacingMessage?: LocalizedText | null;
      readonly confirmedAt?: Date | null;
      readonly cancelledAt?: Date | null;
      readonly completedAt?: Date | null;
    };
  }): Promise<AppointmentEntity> {
    const updatedRows = await this.db
      .update(appointments)
      .set({
        status: input.patch.status,
        assignedConsultantId: input.patch.assignedConsultantId,
        confirmedStartAt: input.patch.confirmedStartAt,
        confirmedEndAt: input.patch.confirmedEndAt,
        receptionVerifiedBy: input.patch.receptionVerifiedBy,
        patientFacingMessageEn: input.patch.patientFacingMessage?.en,
        patientFacingMessageTe: input.patch.patientFacingMessage?.te,
        confirmedAt: input.patch.confirmedAt,
        cancelledAt: input.patch.cancelledAt,
        completedAt: input.patch.completedAt,
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(appointments.id, input.appointmentId),
          eq(appointments.version, input.expectedVersion),
        ),
      )
      .returning();

    if (!updatedRows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: `Optimistic concurrency check failed for appointment ${input.appointmentId}.`,
      });
    }

    return this.mapRow(updatedRows[0]);
  }
}

export class DrizzleAppointmentStatusHistoryRepository
  implements AppointmentStatusHistoryRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  async append(input: {
    readonly appointmentId: string;
    readonly previousStatus: AppointmentLifecycleStatus | null;
    readonly newStatus: AppointmentLifecycleStatus;
    readonly actorType: AppointmentStatusHistoryEntity['actorType'];
    readonly actorId: string | null;
    readonly reasonCode: string | null;
    readonly patientFacingMessage: LocalizedText | null;
    readonly correlationId: string;
  }): Promise<AppointmentStatusHistoryEntity> {
    const rows = await this.db
      .insert(appointmentStatusHistory)
      .values({
        appointmentId: input.appointmentId,
        previousStatus: input.previousStatus,
        newStatus: input.newStatus,
        actorType: input.actorType,
        actorId: input.actorId,
        reasonCode: input.reasonCode,
        patientFacingMessageEn: input.patientFacingMessage?.en ?? null,
        patientFacingMessageTe: input.patientFacingMessage?.te ?? null,
        correlationId: input.correlationId,
      })
      .returning();

    const row = rows[0];
    if (!row) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to record appointment status history entry.',
      });
    }

    return {
      id: row.id,
      appointmentId: row.appointmentId,
      previousStatus: row.previousStatus,
      newStatus: row.newStatus,
      actorType: row.actorType,
      actorId: row.actorId,
      reasonCode: row.reasonCode,
      patientFacingMessage:
        row.patientFacingMessageEn && row.patientFacingMessageTe
          ? { en: row.patientFacingMessageEn, te: row.patientFacingMessageTe }
          : null,
      correlationId: row.correlationId,
      createdAt: row.createdAt,
    };
  }

  async listByAppointmentId(
    appointmentId: string,
  ): Promise<ReadonlyArray<AppointmentStatusHistoryEntity>> {
    const rows = await this.db
      .select()
      .from(appointmentStatusHistory)
      .where(eq(appointmentStatusHistory.appointmentId, appointmentId))
      .orderBy(asc(appointmentStatusHistory.createdAt))
      .limit(100);

    return rows.map((row) => ({
      id: row.id,
      appointmentId: row.appointmentId,
      previousStatus: row.previousStatus,
      newStatus: row.newStatus,
      actorType: row.actorType,
      actorId: row.actorId,
      reasonCode: row.reasonCode,
      patientFacingMessage:
        row.patientFacingMessageEn && row.patientFacingMessageTe
          ? { en: row.patientFacingMessageEn, te: row.patientFacingMessageTe }
          : null,
      correlationId: row.correlationId,
      createdAt: row.createdAt,
    }));
  }
}

export class DrizzleAppointmentAllocationRepository
  implements AppointmentAllocationRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(
    row: typeof appointmentScheduleAllocations.$inferSelect,
  ): AppointmentAllocationEntity {
    return {
      id: row.id,
      appointmentId: row.appointmentId,
      consultantId: row.consultantId,
      allocationMode: row.allocationMode,
      slotDate: row.slotDate,
      sessionId: row.sessionId,
      confirmedStartAt: row.confirmedStartAt,
      confirmedEndAt: row.confirmedEndAt,
      allocationStatus: row.allocationStatus,
      capacityResourceRef: row.capacityResourceRef,
      approvedCapacitySnapshot: row.approvedCapacitySnapshot,
      createdAt: row.createdAt,
      releasedAt: row.releasedAt,
      version: row.version,
    };
  }

  async findActiveByAppointmentId(
    appointmentId: string,
  ): Promise<AppointmentAllocationEntity | null> {
    const rows = await this.db
      .select()
      .from(appointmentScheduleAllocations)
      .where(
        and(
          eq(appointmentScheduleAllocations.appointmentId, appointmentId),
          eq(appointmentScheduleAllocations.allocationStatus, 'ACTIVE'),
        ),
      )
      .limit(1);

    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async countActiveForConsultantSession(
    consultantId: string,
    slotDate: string,
    sessionId: 'morning' | 'evening',
  ): Promise<number> {
    const rows = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(appointmentScheduleAllocations)
      .where(
        and(
          eq(appointmentScheduleAllocations.consultantId, consultantId),
          eq(appointmentScheduleAllocations.slotDate, slotDate),
          eq(appointmentScheduleAllocations.sessionId, sessionId),
          eq(appointmentScheduleAllocations.allocationStatus, 'ACTIVE'),
        ),
      );

    return rows[0]?.count ?? 0;
  }

  async hasOverlappingActiveExactAllocation(
    consultantId: string,
    confirmedStartAt: Date,
    confirmedEndAt: Date,
  ): Promise<boolean> {
    const rows = await this.db
      .select({ id: appointmentScheduleAllocations.id })
      .from(appointmentScheduleAllocations)
      .where(
        and(
          eq(appointmentScheduleAllocations.consultantId, consultantId),
          eq(appointmentScheduleAllocations.allocationStatus, 'ACTIVE'),
          eq(appointmentScheduleAllocations.allocationMode, 'exact_slot'),
          lt(appointmentScheduleAllocations.confirmedStartAt, confirmedEndAt),
          gt(appointmentScheduleAllocations.confirmedEndAt, confirmedStartAt),
        ),
      )
      .limit(1);

    return rows.length > 0;
  }

  async createActiveAllocation(input: {
    readonly appointmentId: string;
    readonly consultantId: string;
    readonly allocationMode: 'exact_slot' | 'session_capacity';
    readonly slotDate: string;
    readonly sessionId: 'morning' | 'evening';
    readonly confirmedStartAt: Date;
    readonly confirmedEndAt: Date;
    readonly capacityResourceRef: string | null;
    readonly approvedCapacitySnapshot: number | null;
  }): Promise<AppointmentAllocationEntity> {
    const rows = await this.db
      .insert(appointmentScheduleAllocations)
      .values({
        appointmentId: input.appointmentId,
        consultantId: input.consultantId,
        allocationMode: input.allocationMode,
        slotDate: input.slotDate,
        sessionId: input.sessionId,
        confirmedStartAt: input.confirmedStartAt,
        confirmedEndAt: input.confirmedEndAt,
        allocationStatus: 'ACTIVE',
        capacityResourceRef: input.capacityResourceRef,
        approvedCapacitySnapshot: input.approvedCapacitySnapshot,
      })
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create active schedule allocation.',
      });
    }
    return this.mapRow(rows[0]);
  }

  async releaseActiveAllocation(
    appointmentId: string,
    releasedAt: Date,
    expectedVersion: number,
  ): Promise<AppointmentAllocationEntity | null> {
    const rows = await this.db
      .update(appointmentScheduleAllocations)
      .set({
        allocationStatus: 'RELEASED',
        releasedAt,
        version: expectedVersion + 1,
      })
      .where(
        and(
          eq(appointmentScheduleAllocations.appointmentId, appointmentId),
          eq(appointmentScheduleAllocations.allocationStatus, 'ACTIVE'),
          eq(appointmentScheduleAllocations.version, expectedVersion),
        ),
      )
      .returning();

    return rows[0] ? this.mapRow(rows[0]) : null;
  }
}

export class DrizzleAppointmentAccessTokenRepository
  implements AppointmentAccessTokenRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(
    row: typeof appointmentAccessTokens.$inferSelect,
  ): AppointmentAccessTokenEntity {
    return {
      id: row.id,
      appointmentId: row.appointmentId,
      purpose: row.purpose,
      tokenHash: row.tokenHash,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      consumedAt: row.consumedAt,
    };
  }

  async create(input: {
    readonly appointmentId: string;
    readonly purpose: AppointmentAccessTokenEntity['purpose'];
    readonly tokenHash: string;
    readonly expiresAt: Date;
  }): Promise<AppointmentAccessTokenEntity> {
    const rows = await this.db
      .insert(appointmentAccessTokens)
      .values({
        appointmentId: input.appointmentId,
        purpose: input.purpose,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      })
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to store hashed access token.',
      });
    }
    return this.mapRow(rows[0]);
  }

  async findByTokenHash(tokenHash: string): Promise<AppointmentAccessTokenEntity | null> {
    const rows = await this.db
      .select()
      .from(appointmentAccessTokens)
      .where(eq(appointmentAccessTokens.tokenHash, tokenHash))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async markConsumed(tokenId: string, consumedAt: Date): Promise<void> {
    await this.db
      .update(appointmentAccessTokens)
      .set({ consumedAt })
      .where(eq(appointmentAccessTokens.id, tokenId));
  }

  async revokeActiveForAppointment(
    appointmentId: string,
    revokedAt: Date,
  ): Promise<void> {
    await this.db
      .update(appointmentAccessTokens)
      .set({ revokedAt })
      .where(eq(appointmentAccessTokens.appointmentId, appointmentId));
  }
}

export class DrizzleIdempotencyRepository implements IdempotencyRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(
    row: typeof appointmentIdempotencyKeys.$inferSelect,
  ): AppointmentIdempotencyEntity {
    return {
      id: row.id,
      operationScope: row.operationScope,
      idempotencyKey: row.idempotencyKey,
      requestFingerprint: row.requestFingerprint,
      appointmentId: row.appointmentId,
      processingStatus: row.processingStatus,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
    };
  }

  async findByScopeAndKey(
    operationScope: string,
    idempotencyKey: string,
  ): Promise<AppointmentIdempotencyEntity | null> {
    const rows = await this.db
      .select()
      .from(appointmentIdempotencyKeys)
      .where(
        and(
          eq(appointmentIdempotencyKeys.operationScope, operationScope),
          eq(appointmentIdempotencyKeys.idempotencyKey, idempotencyKey),
        ),
      )
      .limit(1);

    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async tryAcquire(input: {
    readonly operationScope: string;
    readonly idempotencyKey: string;
    readonly requestFingerprint: string;
    readonly expiresAt: Date;
  }): Promise<{
    readonly acquired: boolean;
    readonly existing: AppointmentIdempotencyEntity | null;
  }> {
    const inserted = await this.db
      .insert(appointmentIdempotencyKeys)
      .values({
        operationScope: input.operationScope,
        idempotencyKey: input.idempotencyKey,
        requestFingerprint: input.requestFingerprint,
        processingStatus: 'IN_PROGRESS',
        expiresAt: input.expiresAt,
      })
      .onConflictDoNothing({
        target: [
          appointmentIdempotencyKeys.operationScope,
          appointmentIdempotencyKeys.idempotencyKey,
        ],
      })
      .returning();

    if (inserted[0]) {
      return {
        acquired: true,
        existing: this.mapRow(inserted[0]),
      };
    }

    const existing = await this.findByScopeAndKey(
      input.operationScope,
      input.idempotencyKey,
    );
    return { acquired: false, existing };
  }

  async markCompleted(id: string, appointmentId: string | null): Promise<void> {
    await this.db
      .update(appointmentIdempotencyKeys)
      .set({
        appointmentId,
        processingStatus: 'COMPLETED',
      })
      .where(eq(appointmentIdempotencyKeys.id, id));
  }

  async markFailed(id: string): Promise<void> {
    await this.db
      .update(appointmentIdempotencyKeys)
      .set({ processingStatus: 'FAILED' })
      .where(eq(appointmentIdempotencyKeys.id, id));
  }
}
