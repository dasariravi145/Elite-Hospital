import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  acknowledgementTypeEnum,
  approvalStatusEnum,
  consentStateEnum,
  legalDocumentTypeEnum,
  localeEnum,
  outboxDeliveryStatusEnum,
  processingPurposeEnum,
  staffRoleEnum,
} from './enums';

export const staffUsers = pgTable('staff_users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 160 }).notNull().unique(),
  displayName: varchar('display_name', { length: 120 }).notNull(),
  role: staffRoleEnum('role').notNull().default('reception_staff'),
  passwordHash: text('password_hash').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Minimal patient contact directory for scheduling & appointment coordination only.
 * Intentionally excludes Aadhaar, PAN, addresses, clinical records, and insurance policy IDs.
 * `phone_e164` is intentionally non-unique so family members sharing a telephone number
 * are never automatically merged.
 */
export const patients = pgTable(
  'patients',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fullName: varchar('full_name', { length: 120 }).notNull(),
    phoneE164: varchar('phone_e164', { length: 20 }).notNull(),
    phoneLast4: varchar('phone_last4', { length: 4 }).notNull(),
    email: varchar('email', { length: 160 }),
    preferredLanguage: localeEnum('preferred_language').notNull().default('en'),
    isRepresentedPatient: boolean('is_represented_patient').notNull().default(false),
    representativeName: varchar('representative_name', { length: 120 }),
    representativeRelationship: varchar('representative_relationship', { length: 40 }),
    retentionExpiresAt: timestamp('retention_expires_at', { withTimezone: true }),
    anonymizedAt: timestamp('anonymized_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('patients_phone_idx').on(table.phoneE164),
    check('patients_version_chk', sql`${table.version} >= 1`),
  ],
);

export const legalDocumentVersions = pgTable(
  'legal_document_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    documentType: legalDocumentTypeEnum('document_type').notNull(),
    versionTag: varchar('version_tag', { length: 40 }).notNull(),
    approvalStatus: approvalStatusEnum('approval_status').notNull().default('draft'),
    contentChecksum: varchar('content_checksum', { length: 64 }).notNull(),
    effectiveAt: timestamp('effective_at', { withTimezone: true }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('legal_doc_versions_type_tag_unique_idx').on(
      table.documentType,
      table.versionTag,
    ),
  ],
);

export const privacyAcknowledgements = pgTable(
  'privacy_acknowledgements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id').references(() => patients.id, { onDelete: 'set null' }),
    enquiryReferenceId: uuid('enquiry_reference_id'),
    legalDocumentVersionId: uuid('legal_document_version_id')
      .notNull()
      .references(() => legalDocumentVersions.id, { onDelete: 'restrict' }),
    processingPurpose: processingPurposeEnum('processing_purpose').notNull(),
    acknowledgementType: acknowledgementTypeEnum('acknowledgement_type').notNull(),
    consentState: consentStateEnum('consent_state').notNull(),
    language: localeEnum('language').notNull().default('en'),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).defaultNow().notNull(),
    withdrawnAt: timestamp('withdrawn_at', { withTimezone: true }),
  },
  (table) => [
    index('privacy_ack_patient_idx').on(table.patientId),
    index('privacy_ack_legal_version_idx').on(table.legalDocumentVersionId),
  ],
);

export const communicationPreferences = pgTable(
  'communication_preferences',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    patientId: uuid('patient_id')
      .notNull()
      .unique()
      .references(() => patients.id, { onDelete: 'cascade' }),
    allowPhoneCalls: boolean('allow_phone_calls').notNull().default(true),
    allowSms: boolean('allow_sms').notNull().default(false),
    allowEmail: boolean('allow_email').notNull().default(false),
    allowWhatsappTransactional: boolean('allow_whatsapp_transactional')
      .notNull()
      .default(false),
    allowMarketingCommunications: boolean('allow_marketing_communications')
      .notNull()
      .default(false),
    preferredLanguage: localeEnum('preferred_language').notNull().default('en'),
    consentVersion: varchar('consent_version', { length: 40 }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [check('comm_prefs_version_chk', sql`${table.version} >= 1`)],
);

/** Legacy baseline table preserved for existing migration compatibility. */
export const consentRecords = pgTable('consent_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  consentVersion: varchar('consent_version', { length: 32 }).notNull(),
  privacyPolicyAccepted: boolean('privacy_policy_accepted').notNull(),
  appointmentContactConsent: boolean('appointment_contact_consent').notNull(),
  preferredLanguage: localeEnum('preferred_language').notNull().default('en'),
  ipHash: varchar('ip_hash', { length: 128 }),
  capturedAt: timestamp('captured_at', { withTimezone: true }).defaultNow().notNull(),
});

export const notificationOutbox = pgTable(
  'notification_outbox',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    idempotencyKey: varchar('idempotency_key', { length: 140 }).notNull().unique(),
    eventType: varchar('event_type', { length: 80 }).notNull(),
    aggregateType: varchar('aggregate_type', { length: 48 }).notNull().default('appointment'),
    aggregateId: uuid('aggregate_id').notNull(),
    eventVersion: integer('event_version').notNull().default(1),
    channel: varchar('channel', { length: 32 }).notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    correlationId: varchar('correlation_id', { length: 80 }).notNull(),
    status: varchar('status', { length: 32 }).notNull().default('queued'),
    deliveryStatus: outboxDeliveryStatusEnum('delivery_status')
      .notNull()
      .default('PENDING'),
    attemptCount: integer('attempt_count').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    nextRetryAt: timestamp('next_retry_at', { withTimezone: true }),
    leaseOwner: varchar('lease_owner', { length: 80 }),
    leaseExpiresAt: timestamp('lease_expires_at', { withTimezone: true }),
    lastError: text('last_error'),
    sanitizedErrorCode: varchar('sanitized_error_code', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
    dispatchedAt: timestamp('dispatched_at', { withTimezone: true }),
  },
  (table) => [
    index('notification_outbox_status_idx').on(table.status, table.nextRetryAt),
    index('notification_outbox_delivery_retry_idx').on(
      table.deliveryStatus,
      table.nextRetryAt,
    ),
    index('notification_outbox_lease_idx').on(
      table.deliveryStatus,
      table.leaseExpiresAt,
    ),
    check('notification_outbox_attempt_count_chk', sql`${table.attemptCount} >= 0`),
    check('notification_outbox_max_attempts_chk', sql`${table.maxAttempts} > 0`),
  ],
);
