import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  actorTypeEnum,
  allocationModeEnum,
  allocationStatusEnum,
  appointmentAccessTokenPurposeEnum,
  appointmentLifecycleStatusEnum,
  appointmentOperationalNoteCategoryEnum,
  appointmentQueueStatusEnum,
  appointmentRequestSourceEnum,
  consultationTypeEnum,
  idempotencyProcessingStatusEnum,
  localeEnum,
  opdSessionEnum,
  opdSessionPreferenceEnum,
  patientChangeRequestStatusEnum,
  patientChangeRequestTypeEnum,
  rescheduleProposalStatusEnum,
  verificationChallengeStatusEnum,
  verificationChannelEnum,
  verificationDeliveryStateEnum,
} from './enums';
import { staffAccounts } from './admin-auth';
import { consultants, specialities } from './hospital-content';
import {
  patients,
  privacyAcknowledgements,
} from './privacy-foundation';

export const appointmentSlots = pgTable(
  'appointment_slots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    consultantId: uuid('consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'restrict' }),
    specialityId: uuid('speciality_id')
      .notNull()
      .references(() => specialities.id, { onDelete: 'restrict' }),
    slotDate: date('slot_date').notNull(),
    sessionId: opdSessionEnum('session_id').notNull(),
    startTime: varchar('start_time', { length: 5 }).notNull(),
    endTime: varchar('end_time', { length: 5 }).notNull(),
    isBlocked: boolean('is_blocked').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('appointment_slots_consultant_time_unique_idx').on(
      table.consultantId,
      table.slotDate,
      table.startTime,
    ),
    index('appointment_slots_date_speciality_idx').on(table.slotDate, table.specialityId),
    check('appointment_slots_time_order_chk', sql`${table.startTime} < ${table.endTime}`),
  ],
);

export const appointments = pgTable(
  'appointments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    referenceCode: varchar('reference_code', { length: 24 }).notNull().unique(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'restrict' }),
    specialityId: uuid('speciality_id')
      .notNull()
      .references(() => specialities.id, { onDelete: 'restrict' }),
    requestedConsultantId: uuid('requested_consultant_id').references(
      () => consultants.id,
      { onDelete: 'set null' },
    ),
    assignedConsultantId: uuid('assigned_consultant_id').references(
      () => consultants.id,
      { onDelete: 'set null' },
    ),
    slotId: uuid('slot_id').references(() => appointmentSlots.id, {
      onDelete: 'set null',
    }),
    consultationType: consultationTypeEnum('consultation_type')
      .notNull()
      .default('in_person'),
    requestSource: appointmentRequestSourceEnum('request_source')
      .notNull()
      .default('public_web'),
    /** Patient's requested local IST calendar date — preserved even upon reschedule. */
    preferredDate: date('preferred_date').notNull(),
    /** Patient's requested OPD session — preserved even upon reschedule. */
    preferredSession: opdSessionPreferenceEnum('preferred_session').notNull(),
    confirmedStartAt: timestamp('confirmed_start_at', { withTimezone: true }),
    confirmedEndAt: timestamp('confirmed_end_at', { withTimezone: true }),
    status: appointmentLifecycleStatusEnum('status').notNull().default('REQUESTED'),
    privacyAcknowledgementId: uuid('privacy_acknowledgement_id')
      .notNull()
      .references(() => privacyAcknowledgements.id, { onDelete: 'restrict' }),
    patientFacingMessageEn: varchar('patient_facing_message_en', { length: 400 }),
    patientFacingMessageTe: varchar('patient_facing_message_te', { length: 500 }),
    preferredLanguage: localeEnum('preferred_language').notNull().default('en'),
    receptionVerifiedBy: uuid('reception_verified_by').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    retentionExpiresAt: timestamp('retention_expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('appointments_status_pref_date_idx').on(table.status, table.preferredDate),
    index('appointments_consultant_confirmed_start_idx').on(
      table.assignedConsultantId,
      table.confirmedStartAt,
    ),
    index('appointments_speciality_status_idx').on(table.specialityId, table.status),
    index('appointments_patient_created_idx').on(table.patientId, table.createdAt),
    index('appointments_created_at_idx').on(table.createdAt),
    check(
      'appointments_confirmed_range_chk',
      sql`${table.confirmedEndAt} IS NULL OR (${table.confirmedStartAt} IS NOT NULL AND ${table.confirmedEndAt} > ${table.confirmedStartAt})`,
    ),
    check('appointments_version_chk', sql`${table.version} >= 1`),
  ],
);

export const appointmentStatusHistory = pgTable(
  'appointment_status_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointments.id, { onDelete: 'restrict' }),
    previousStatus: appointmentLifecycleStatusEnum('previous_status'),
    newStatus: appointmentLifecycleStatusEnum('new_status').notNull(),
    actorType: actorTypeEnum('actor_type').notNull(),
    actorId: uuid('actor_id'),
    reasonCode: varchar('reason_code', { length: 80 }),
    patientFacingMessageEn: varchar('patient_facing_message_en', { length: 400 }),
    patientFacingMessageTe: varchar('patient_facing_message_te', { length: 500 }),
    correlationId: varchar('correlation_id', { length: 80 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('appointment_history_appt_created_idx').on(table.appointmentId, table.createdAt)],
);

/**
 * Confirmed consultation allocations kept strictly separate from unconfirmed requests.
 * Partial unique index guarantees only one active allocation per appointment and prevents
 * identical active slot collisions; PostgreSQL EXCLUDE constraint enforces overlap protection.
 */
export const appointmentScheduleAllocations = pgTable(
  'appointment_schedule_allocations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointments.id, { onDelete: 'restrict' }),
    consultantId: uuid('consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'restrict' }),
    allocationMode: allocationModeEnum('allocation_mode').notNull().default('session_capacity'),
    slotDate: date('slot_date').notNull(),
    sessionId: opdSessionEnum('session_id').notNull(),
    confirmedStartAt: timestamp('confirmed_start_at', { withTimezone: true }).notNull(),
    confirmedEndAt: timestamp('confirmed_end_at', { withTimezone: true }).notNull(),
    allocationStatus: allocationStatusEnum('allocation_status')
      .notNull()
      .default('ACTIVE'),
    capacityResourceRef: varchar('capacity_resource_ref', { length: 120 }),
    approvedCapacitySnapshot: integer('approved_capacity_snapshot'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('allocations_active_appointment_unique_idx')
      .on(table.appointmentId)
      .where(sql`${table.allocationStatus} = 'ACTIVE'`),
    uniqueIndex('allocations_active_exact_slot_unique_idx')
      .on(table.consultantId, table.confirmedStartAt, table.confirmedEndAt)
      .where(sql`${table.allocationStatus} = 'ACTIVE' AND ${table.allocationMode} = 'exact_slot'`),
    index('allocations_consultant_date_session_idx').on(
      table.consultantId,
      table.slotDate,
      table.sessionId,
      table.allocationStatus,
    ),
    check(
      'allocations_valid_time_range_chk',
      sql`${table.confirmedEndAt} > ${table.confirmedStartAt}`,
    ),
    check(
      'allocations_capacity_snapshot_chk',
      sql`${table.approvedCapacitySnapshot} IS NULL OR ${table.approvedCapacitySnapshot} >= 0`,
    ),
    check('allocations_version_chk', sql`${table.version} >= 1`),
  ],
);

export const appointmentAccessTokens = pgTable(
  'appointment_access_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointments.id, { onDelete: 'cascade' }),
    purpose: appointmentAccessTokenPurposeEnum('purpose').notNull(),
    tokenHash: varchar('token_hash', { length: 128 }).notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
  },
  (table) => [
    index('appointment_access_tokens_appt_idx').on(table.appointmentId, table.purpose),
    check('appointment_access_tokens_expiry_chk', sql`${table.expiresAt} > ${table.createdAt}`),
  ],
);

export const appointmentIdempotencyKeys = pgTable(
  'appointment_idempotency_keys',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    operationScope: varchar('operation_scope', { length: 64 }).notNull(),
    idempotencyKey: varchar('idempotency_key', { length: 128 }).notNull(),
    requestFingerprint: varchar('request_fingerprint', { length: 128 }).notNull(),
    appointmentId: uuid('appointment_id').references(() => appointments.id, {
      onDelete: 'set null',
    }),
    processingStatus: idempotencyProcessingStatusEnum('processing_status')
      .notNull()
      .default('IN_PROGRESS'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex('idempotency_scope_key_unique_idx').on(
      table.operationScope,
      table.idempotencyKey,
    ),
    check('idempotency_expiry_chk', sql`${table.expiresAt} > ${table.createdAt}`),
  ],
);

/**
 * Cryptographic verification challenges keyed strictly with server HMAC secrets.
 * Raw OTP codes are NEVER persisted or returned in queries or audit logs.
 */
export const patientVerificationChallenges = pgTable(
  'patient_verification_challenges',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointments.id, { onDelete: 'cascade' }),
    purpose: appointmentAccessTokenPurposeEnum('purpose').notNull(),
    channel: verificationChannelEnum('channel').notNull(),
    protectedDestination: varchar('protected_destination', { length: 120 }).notNull(),
    codeDigest: varchar('code_digest', { length: 128 }).notNull(),
    attemptCount: integer('attempt_count').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    challengeStatus: verificationChallengeStatusEnum('challenge_status')
      .notNull()
      .default('PENDING'),
    deliveryState: verificationDeliveryStateEnum('delivery_state')
      .notNull()
      .default('NOT_SENT'),
    correlationId: varchar('correlation_id', { length: 80 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => [
    index('verification_challenges_appt_status_idx').on(
      table.appointmentId,
      table.challengeStatus,
      table.createdAt,
    ),
    check(
      'verification_challenges_attempts_chk',
      sql`${table.attemptCount} >= 0 AND ${table.attemptCount} <= ${table.maxAttempts}`,
    ),
    check(
      'verification_challenges_expiry_chk',
      sql`${table.expiresAt} > ${table.createdAt}`,
    ),
  ],
);

/**
 * Short-lived appointment-scoped patient sessions backed by SHA-256 token hashes.
 * Grants access strictly to one verified appointment reference and permitted scopes.
 */
export const patientAccessSessions = pgTable(
  'patient_access_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointments.id, { onDelete: 'cascade' }),
    challengeId: uuid('challenge_id').references(
      () => patientVerificationChallenges.id,
      { onDelete: 'set null' },
    ),
    tokenHash: varchar('token_hash', { length: 128 }).notNull().unique(),
    permittedOperations: jsonb('permitted_operations')
      .$type<
        Array<
          | 'status:read'
          | 'cancellation:request'
          | 'reschedule:request'
          | 'reschedule:respond'
        >
      >()
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    lastAccessedAt: timestamp('last_accessed_at', { withTimezone: true }),
  },
  (table) => [
    index('patient_access_sessions_appt_idx').on(table.appointmentId, table.expiresAt),
    check('patient_access_sessions_expiry_chk', sql`${table.expiresAt} > ${table.createdAt}`),
  ],
);

export const patientChangeRequests = pgTable(
  'patient_change_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointments.id, { onDelete: 'restrict' }),
    requestType: patientChangeRequestTypeEnum('request_type').notNull(),
    requestedAlternativeDate: date('requested_alternative_date'),
    requestedAlternativeSession: opdSessionPreferenceEnum('requested_alternative_session'),
    status: patientChangeRequestStatusEnum('status').notNull().default('PENDING'),
    idempotencyKey: varchar('idempotency_key', { length: 128 }),
    reviewedByStaffId: uuid('reviewed_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('patient_change_requests_appt_status_idx').on(
      table.appointmentId,
      table.requestType,
      table.status,
    ),
    uniqueIndex('patient_change_requests_idempotency_idx')
      .on(table.appointmentId, table.idempotencyKey)
      .where(sql`${table.idempotencyKey} IS NOT NULL`),
    check('patient_change_requests_version_chk', sql`${table.version} >= 1`),
  ],
);

export const appointmentRescheduleProposals = pgTable(
  'appointment_reschedule_proposals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointments.id, { onDelete: 'restrict' }),
    proposedConsultantId: uuid('proposed_consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'restrict' }),
    allocationMode: allocationModeEnum('allocation_mode').notNull().default('exact_slot'),
    proposedDate: date('proposed_date').notNull(),
    proposedSession: opdSessionEnum('proposed_session').notNull(),
    proposedStartAt: timestamp('proposed_start_at', { withTimezone: true }).notNull(),
    proposedEndAt: timestamp('proposed_end_at', { withTimezone: true }).notNull(),
    status: rescheduleProposalStatusEnum('status')
      .notNull()
      .default('PENDING_PATIENT_RESPONSE'),
    proposedByStaffId: uuid('proposed_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    patientRespondedAt: timestamp('patient_responded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('reschedule_proposals_appt_status_idx').on(table.appointmentId, table.status),
    check(
      'reschedule_proposals_time_range_chk',
      sql`${table.proposedEndAt} > ${table.proposedStartAt}`,
    ),
    check('reschedule_proposals_version_chk', sql`${table.version} >= 1`),
  ],
);

/** Distributed atomic fixed-window rate limiter buckets for Cloudflare Workers & Node. */
export const apiRateLimits = pgTable(
  'api_rate_limits',
  {
    bucketKey: varchar('bucket_key', { length: 180 }).primaryKey(),
    hitCount: integer('hit_count').notNull().default(1),
    windowExpiresAt: timestamp('window_expires_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('api_rate_limits_expiry_idx').on(table.windowExpiresAt)],
);

/**
 * Restricted internal reception operational coordination notes (strictly non-clinical).
 * Never exposed to public appointment lookup APIs or notification outbox payloads.
 */
export const appointmentOperationalNotes = pgTable(
  'appointment_operational_notes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointments.id, { onDelete: 'restrict' }),
    noteCategory: appointmentOperationalNoteCategoryEnum('note_category').notNull(),
    noteText: varchar('note_text', { length: 400 }).notNull(),
    createdByStaffId: uuid('created_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('appt_operational_notes_appt_created_idx').on(
      table.appointmentId,
      table.createdAt,
    ),
  ],
);

/**
 * Transactional OPD check-in and consultation queue token assignments scoped per consultant/date/session.
 */
export const appointmentQueueEntries = pgTable(
  'appointment_queue_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointments.id, { onDelete: 'restrict' }),
    queueDateIst: date('queue_date_ist').notNull(),
    sessionId: opdSessionEnum('session_id').notNull(),
    consultantId: uuid('consultant_id').references(() => consultants.id, {
      onDelete: 'set null',
    }),
    scopeKey: varchar('scope_key', { length: 80 }).notNull(),
    queueNumber: integer('queue_number').notNull(),
    queueStatus: appointmentQueueStatusEnum('queue_status')
      .notNull()
      .default('CHECKED_IN'),
    checkedInAt: timestamp('checked_in_at', { withTimezone: true }).defaultNow().notNull(),
    checkedInByStaffId: uuid('checked_in_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    calledAt: timestamp('called_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('appt_queue_active_appointment_unique_idx')
      .on(table.appointmentId)
      .where(sql`${table.queueStatus} IN ('CHECKED_IN', 'CALLED')`),
    uniqueIndex('appt_queue_date_scope_number_unique_idx').on(
      table.queueDateIst,
      table.scopeKey,
      table.queueNumber,
    ),
    index('appt_queue_date_session_status_idx').on(
      table.queueDateIst,
      table.sessionId,
      table.queueStatus,
    ),
    check('appt_queue_number_positive_chk', sql`${table.queueNumber} >= 1`),
    check('appt_queue_version_chk', sql`${table.version} >= 1`),
  ],
);
