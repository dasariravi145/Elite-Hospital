import 'server-only';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import {
  appointmentRescheduleProposals,
  patientAccessSessions,
  patientChangeRequests,
  patientVerificationChallenges,
} from '@/database/schema';
import { DomainError } from '@/domain/errors';
import type {
  PatientAccessOperation,
  PatientAccessSessionEntity,
  PatientChangeRequestEntity,
  PatientChangeRequestType,
  RescheduleProposalEntity,
  VerificationChallengeEntity,
} from '@/domain/appointments/types';
import type {
  PatientAccessSessionRepository,
  PatientChangeRequestRepository,
  RescheduleProposalRepository,
  VerificationChallengeRepository,
} from '@/repositories/interfaces';
import type { DrizzleQueryRunner } from './hospital-content-repositories';

export class DrizzleVerificationChallengeRepository
  implements VerificationChallengeRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(
    row: typeof patientVerificationChallenges.$inferSelect,
  ): VerificationChallengeEntity {
    return {
      id: row.id,
      appointmentId: row.appointmentId,
      purpose: row.purpose,
      channel: row.channel,
      protectedDestination: row.protectedDestination,
      codeDigest: row.codeDigest,
      attemptCount: row.attemptCount,
      maxAttempts: row.maxAttempts,
      challengeStatus: row.challengeStatus,
      deliveryState: row.deliveryState,
      correlationId: row.correlationId,
      createdAt: row.createdAt,
      lastAttemptAt: row.lastAttemptAt,
      expiresAt: row.expiresAt,
      consumedAt: row.consumedAt,
      revokedAt: row.revokedAt,
    };
  }

  async create(input: {
    readonly appointmentId: string;
    readonly purpose: VerificationChallengeEntity['purpose'];
    readonly channel: VerificationChallengeEntity['channel'];
    readonly protectedDestination: string;
    readonly codeDigest: string;
    readonly maxAttempts: number;
    readonly deliveryState: VerificationChallengeEntity['deliveryState'];
    readonly correlationId: string;
    readonly expiresAt: Date;
  }): Promise<VerificationChallengeEntity> {
    const rows = await this.db
      .insert(patientVerificationChallenges)
      .values({
        appointmentId: input.appointmentId,
        purpose: input.purpose,
        channel: input.channel,
        protectedDestination: input.protectedDestination,
        codeDigest: input.codeDigest,
        maxAttempts: input.maxAttempts,
        deliveryState: input.deliveryState,
        correlationId: input.correlationId,
        expiresAt: input.expiresAt,
      })
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create verification challenge.',
      });
    }
    return this.mapRow(rows[0]);
  }

  async findById(id: string): Promise<VerificationChallengeEntity | null> {
    const rows = await this.db
      .select()
      .from(patientVerificationChallenges)
      .where(eq(patientVerificationChallenges.id, id))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findLatestForAppointment(
    appointmentId: string,
    purpose: VerificationChallengeEntity['purpose'],
  ): Promise<VerificationChallengeEntity | null> {
    const rows = await this.db
      .select()
      .from(patientVerificationChallenges)
      .where(
        and(
          eq(patientVerificationChallenges.appointmentId, appointmentId),
          eq(patientVerificationChallenges.purpose, purpose),
        ),
      )
      .orderBy(desc(patientVerificationChallenges.createdAt))
      .limit(1);

    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async revokePendingForAppointment(
    appointmentId: string,
    purpose: VerificationChallengeEntity['purpose'],
    revokedAt: Date,
  ): Promise<void> {
    await this.db
      .update(patientVerificationChallenges)
      .set({
        challengeStatus: 'REVOKED',
        revokedAt,
      })
      .where(
        and(
          eq(patientVerificationChallenges.appointmentId, appointmentId),
          eq(patientVerificationChallenges.purpose, purpose),
          eq(patientVerificationChallenges.challengeStatus, 'PENDING'),
        ),
      );
  }

  async incrementAttemptOrLock(input: {
    readonly challengeId: string;
    readonly now: Date;
  }): Promise<VerificationChallengeEntity | null> {
    const rows = await this.db
      .update(patientVerificationChallenges)
      .set({
        attemptCount: sql`${patientVerificationChallenges.attemptCount} + 1`,
        lastAttemptAt: input.now,
        challengeStatus: sql`CASE WHEN ${patientVerificationChallenges.attemptCount} + 1 >= ${patientVerificationChallenges.maxAttempts} THEN 'LOCKED'::"verification_challenge_status" ELSE ${patientVerificationChallenges.challengeStatus} END`,
      })
      .where(
        and(
          eq(patientVerificationChallenges.id, input.challengeId),
          eq(patientVerificationChallenges.challengeStatus, 'PENDING'),
          sql`${patientVerificationChallenges.attemptCount} < ${patientVerificationChallenges.maxAttempts}`,
        ),
      )
      .returning();

    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async markVerifiedAndConsume(input: {
    readonly challengeId: string;
    readonly now: Date;
  }): Promise<VerificationChallengeEntity | null> {
    const rows = await this.db
      .update(patientVerificationChallenges)
      .set({
        challengeStatus: 'VERIFIED',
        consumedAt: input.now,
        lastAttemptAt: input.now,
      })
      .where(
        and(
          eq(patientVerificationChallenges.id, input.challengeId),
          eq(patientVerificationChallenges.challengeStatus, 'PENDING'),
          isNull(patientVerificationChallenges.consumedAt),
          isNull(patientVerificationChallenges.revokedAt),
          gt(patientVerificationChallenges.expiresAt, input.now),
        ),
      )
      .returning();

    return rows[0] ? this.mapRow(rows[0]) : null;
  }
}

export class DrizzlePatientAccessSessionRepository
  implements PatientAccessSessionRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(
    row: typeof patientAccessSessions.$inferSelect,
  ): PatientAccessSessionEntity {
    return {
      id: row.id,
      appointmentId: row.appointmentId,
      challengeId: row.challengeId,
      tokenHash: row.tokenHash,
      permittedOperations: row.permittedOperations,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      lastAccessedAt: row.lastAccessedAt,
    };
  }

  async create(input: {
    readonly appointmentId: string;
    readonly challengeId: string | null;
    readonly tokenHash: string;
    readonly permittedOperations: ReadonlyArray<PatientAccessOperation>;
    readonly expiresAt: Date;
  }): Promise<PatientAccessSessionEntity> {
    const rows = await this.db
      .insert(patientAccessSessions)
      .values({
        appointmentId: input.appointmentId,
        challengeId: input.challengeId,
        tokenHash: input.tokenHash,
        permittedOperations: [...input.permittedOperations],
        expiresAt: input.expiresAt,
      })
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to persist scoped patient access session.',
      });
    }
    return this.mapRow(rows[0]);
  }

  async findValidByTokenHash(
    tokenHash: string,
    now: Date,
  ): Promise<PatientAccessSessionEntity | null> {
    const rows = await this.db
      .select()
      .from(patientAccessSessions)
      .where(
        and(
          eq(patientAccessSessions.tokenHash, tokenHash),
          isNull(patientAccessSessions.revokedAt),
          gt(patientAccessSessions.expiresAt, now),
        ),
      )
      .limit(1);

    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async touchLastAccessed(sessionId: string, accessedAt: Date): Promise<void> {
    await this.db
      .update(patientAccessSessions)
      .set({ lastAccessedAt: accessedAt })
      .where(eq(patientAccessSessions.id, sessionId));
  }

  async revokeByTokenHash(tokenHash: string, revokedAt: Date): Promise<boolean> {
    const rows = await this.db
      .update(patientAccessSessions)
      .set({ revokedAt })
      .where(
        and(
          eq(patientAccessSessions.tokenHash, tokenHash),
          isNull(patientAccessSessions.revokedAt),
        ),
      )
      .returning({ id: patientAccessSessions.id });
    return rows.length > 0;
  }

  async revokeActiveForAppointment(
    appointmentId: string,
    revokedAt: Date,
  ): Promise<void> {
    await this.db
      .update(patientAccessSessions)
      .set({ revokedAt })
      .where(
        and(
          eq(patientAccessSessions.appointmentId, appointmentId),
          isNull(patientAccessSessions.revokedAt),
        ),
      );
  }
}

export class DrizzlePatientChangeRequestRepository
  implements PatientChangeRequestRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(
    row: typeof patientChangeRequests.$inferSelect,
  ): PatientChangeRequestEntity {
    return {
      id: row.id,
      appointmentId: row.appointmentId,
      requestType: row.requestType,
      requestedAlternativeDate: row.requestedAlternativeDate,
      requestedAlternativeSession: row.requestedAlternativeSession,
      status: row.status,
      idempotencyKey: row.idempotencyKey,
      reviewedByStaffId: row.reviewedByStaffId,
      createdAt: row.createdAt,
      reviewedAt: row.reviewedAt,
      resolvedAt: row.resolvedAt,
      updatedAt: row.updatedAt,
      version: row.version,
    };
  }

  async findByIdempotencyKey(
    appointmentId: string,
    idempotencyKey: string,
  ): Promise<PatientChangeRequestEntity | null> {
    const rows = await this.db
      .select()
      .from(patientChangeRequests)
      .where(
        and(
          eq(patientChangeRequests.appointmentId, appointmentId),
          eq(patientChangeRequests.idempotencyKey, idempotencyKey),
        ),
      )
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findPendingByAppointmentAndType(
    appointmentId: string,
    requestType: PatientChangeRequestType,
  ): Promise<PatientChangeRequestEntity | null> {
    const rows = await this.db
      .select()
      .from(patientChangeRequests)
      .where(
        and(
          eq(patientChangeRequests.appointmentId, appointmentId),
          eq(patientChangeRequests.requestType, requestType),
          eq(patientChangeRequests.status, 'PENDING'),
        ),
      )
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async create(input: {
    readonly appointmentId: string;
    readonly requestType: PatientChangeRequestType;
    readonly requestedAlternativeDate: string | null;
    readonly requestedAlternativeSession:
      | PatientChangeRequestEntity['requestedAlternativeSession']
      | null;
    readonly idempotencyKey: string | null;
  }): Promise<PatientChangeRequestEntity> {
    const rows = await this.db
      .insert(patientChangeRequests)
      .values({
        appointmentId: input.appointmentId,
        requestType: input.requestType,
        requestedAlternativeDate: input.requestedAlternativeDate,
        requestedAlternativeSession: input.requestedAlternativeSession,
        idempotencyKey: input.idempotencyKey,
        status: 'PENDING',
      })
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed to create patient change request.',
      });
    }
    return this.mapRow(rows[0]);
  }

  async listByAppointmentId(
    appointmentId: string,
  ): Promise<ReadonlyArray<PatientChangeRequestEntity>> {
    const rows = await this.db
      .select()
      .from(patientChangeRequests)
      .where(eq(patientChangeRequests.appointmentId, appointmentId))
      .orderBy(desc(patientChangeRequests.createdAt))
      .limit(25);
    return rows.map((r) => this.mapRow(r));
  }
}

export class DrizzleRescheduleProposalRepository
  implements RescheduleProposalRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  private mapRow(
    row: typeof appointmentRescheduleProposals.$inferSelect,
  ): RescheduleProposalEntity {
    return {
      id: row.id,
      appointmentId: row.appointmentId,
      proposedConsultantId: row.proposedConsultantId,
      allocationMode: row.allocationMode,
      proposedDate: row.proposedDate,
      proposedSession: row.proposedSession,
      proposedStartAt: row.proposedStartAt,
      proposedEndAt: row.proposedEndAt,
      status: row.status,
      proposedByStaffId: row.proposedByStaffId,
      expiresAt: row.expiresAt,
      patientRespondedAt: row.patientRespondedAt,
      createdAt: row.createdAt,
      version: row.version,
    };
  }

  async findById(id: string): Promise<RescheduleProposalEntity | null> {
    const rows = await this.db
      .select()
      .from(appointmentRescheduleProposals)
      .where(eq(appointmentRescheduleProposals.id, id))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async findLatestPendingByAppointment(
    appointmentId: string,
  ): Promise<RescheduleProposalEntity | null> {
    const rows = await this.db
      .select()
      .from(appointmentRescheduleProposals)
      .where(
        and(
          eq(appointmentRescheduleProposals.appointmentId, appointmentId),
          eq(appointmentRescheduleProposals.status, 'PENDING_PATIENT_RESPONSE'),
        ),
      )
      .orderBy(desc(appointmentRescheduleProposals.createdAt))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async updateDecisionWithOptimisticLock(input: {
    readonly proposalId: string;
    readonly expectedVersion: number;
    readonly nextStatus: 'ACCEPTED' | 'DECLINED';
    readonly patientRespondedAt: Date;
  }): Promise<RescheduleProposalEntity> {
    const rows = await this.db
      .update(appointmentRescheduleProposals)
      .set({
        status: input.nextStatus,
        patientRespondedAt: input.patientRespondedAt,
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(appointmentRescheduleProposals.id, input.proposalId),
          eq(appointmentRescheduleProposals.version, input.expectedVersion),
          eq(appointmentRescheduleProposals.status, 'PENDING_PATIENT_RESPONSE'),
        ),
      )
      .returning();

    if (!rows[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: `Reschedule proposal ${input.proposalId} could not be updated or was already resolved.`,
      });
    }
    return this.mapRow(rows[0]);
  }
}
