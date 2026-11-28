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
  approvalStatusEnum,
  consultantLeaveReasonCategoryEnum,
  consultantLeaveStatusEnum,
  consultantSchedulingModeEnum,
  consultationTypeEnum,
  opdSessionEnum,
  scheduleConflictResolutionStatusEnum,
  scheduleConflictTypeEnum,
} from './enums';
import { staffAccounts } from './admin-auth';
import { consultants, specialities } from './hospital-content';

export const consultantConsultationFees = pgTable(
  'consultant_consultation_fees',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    consultantId: uuid('consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'cascade' }),
    consultationType: consultationTypeEnum('consultation_type').notNull(),
    amountMinorUnits: integer('amount_minor_units').notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('INR'),
    effectiveStartDate: date('effective_start_date').notNull(),
    effectiveEndDate: date('effective_end_date'),
    approvalStatus: approvalStatusEnum('approval_status')
      .notNull()
      .default('pending_review'),
    approvedForPublic: boolean('approved_for_public').notNull().default(false),
    approvedByStaffId: uuid('approved_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('consultant_fees_consultant_type_idx').on(
      table.consultantId,
      table.consultationType,
      table.approvalStatus,
    ),
    check('consultant_fees_positive_chk', sql`${table.amountMinorUnits} > 0`),
    check('consultant_fees_version_chk', sql`${table.version} >= 1`),
  ],
);

export const consultantLeaveRequests = pgTable(
  'consultant_leave_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    consultantId: uuid('consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'restrict' }),
    submittedByStaffId: uuid('submitted_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    leaveStartDate: date('leave_start_date').notNull(),
    leaveEndDate: date('leave_end_date').notNull(),
    isFullDay: boolean('is_full_day').notNull().default(true),
    startTime: varchar('start_time', { length: 5 }),
    endTime: varchar('end_time', { length: 5 }),
    reasonCategory: consultantLeaveReasonCategoryEnum('reason_category')
      .notNull()
      .default('planned_leave'),
    status: consultantLeaveStatusEnum('status').notNull().default('REQUESTED'),
    reviewedByStaffId: uuid('reviewed_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    operationalImpactSnapshot: jsonb('operational_impact_snapshot').$type<{
      overlappingLeaveCount: number;
      affectedScheduleCount: number;
      affectedConfirmedAppointmentCount: number;
      affectedPendingProposalCount: number;
    } | null>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('consultant_leave_requests_consultant_date_idx').on(
      table.consultantId,
      table.leaveStartDate,
      table.leaveEndDate,
      table.status,
    ),
    check(
      'consultant_leave_date_order_chk',
      sql`${table.leaveEndDate} >= ${table.leaveStartDate}`,
    ),
    check(
      'consultant_leave_time_order_chk',
      sql`${table.startTime} IS NULL OR ${table.endTime} IS NULL OR ${table.startTime} < ${table.endTime}`,
    ),
    check('consultant_leave_version_chk', sql`${table.version} >= 1`),
  ],
);

export const consultationCapacityRules = pgTable(
  'consultation_capacity_rules',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    consultantId: uuid('consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'cascade' }),
    consultationType: consultationTypeEnum('consultation_type')
      .notNull()
      .default('in_person'),
    sessionId: opdSessionEnum('session_id').notNull(),
    specificDate: date('specific_date'),
    schedulingMode: consultantSchedulingModeEnum('scheduling_mode')
      .notNull()
      .default('session_based'),
    maxConfirmedAppointments: integer('max_confirmed_appointments').notNull(),
    slotDurationMinutes: integer('slot_duration_minutes'),
    effectiveStartDate: date('effective_start_date').notNull(),
    effectiveEndDate: date('effective_end_date'),
    approvalStatus: approvalStatusEnum('approval_status')
      .notNull()
      .default('approved'),
    isActive: boolean('is_active').notNull().default(true),
    createdByStaffId: uuid('created_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('consultation_capacity_rules_lookup_idx').on(
      table.consultantId,
      table.sessionId,
      table.specificDate,
      table.isActive,
    ),
    check('capacity_max_positive_chk', sql`${table.maxConfirmedAppointments} > 0`),
    check(
      'capacity_slot_duration_positive_chk',
      sql`${table.slotDurationMinutes} IS NULL OR ${table.slotDurationMinutes} > 0`,
    ),
    check('capacity_rules_version_chk', sql`${table.version} >= 1`),
  ],
);

export const consultantProfileChangeRequests = pgTable(
  'consultant_profile_change_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    consultantId: uuid('consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'cascade' }),
    submittedByStaffId: uuid('submitted_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    requestedChangesSummary: jsonb('requested_changes_summary')
      .$type<Record<string, unknown>>()
      .notNull(),
    status: approvalStatusEnum('status').notNull().default('pending_review'),
    reviewedByStaffId: uuid('reviewed_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('consultant_profile_requests_idx').on(table.consultantId, table.status),
  ],
);

export const specialityGovernanceProfiles = pgTable(
  'speciality_governance_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    specialityId: uuid('speciality_id')
      .notNull()
      .unique()
      .references(() => specialities.id, { onDelete: 'cascade' }),
    headlineEn: varchar('headline_en', { length: 240 }),
    headlineTe: varchar('headline_te', { length: 280 }),
    introductionJson: jsonb('introduction_json')
      .$type<Array<{ en: string; te: string }>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    approvedServicesJson: jsonb('approved_services_json')
      .$type<Array<{ en: string; te: string }>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    faqsJson: jsonb('faqs_json')
      .$type<
        Array<{
          id: string;
          question: { en: string; te: string };
          answer: { en: string; te: string };
        }>
      >()
      .notNull()
      .default(sql`'[]'::jsonb`),
    heroImageAssetId: varchar('hero_image_asset_id', { length: 100 }),
    seoTitleEn: varchar('seo_title_en', { length: 200 }),
    seoTitleTe: varchar('seo_title_te', { length: 240 }),
    seoDescriptionEn: varchar('seo_description_en', { length: 400 }),
    seoDescriptionTe: varchar('seo_description_te', { length: 500 }),
    medicalReviewStatus: varchar('medical_review_status', { length: 32 })
      .notNull()
      .default('pending_medical_review'),
    reviewedByStaffId: uuid('reviewed_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    lastReviewedAt: timestamp('last_reviewed_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
);

export const scheduleConflictTasks = pgTable(
  'schedule_conflict_tasks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conflictType: scheduleConflictTypeEnum('conflict_type').notNull(),
    consultantId: uuid('consultant_id').references(() => consultants.id, {
      onDelete: 'set null',
    }),
    specialityId: uuid('speciality_id').references(() => specialities.id, {
      onDelete: 'set null',
    }),
    conflictDate: date('conflict_date').notNull(),
    affectedAppointmentCount: integer('affected_appointment_count')
      .notNull()
      .default(0),
    affectedAppointmentIds: jsonb('affected_appointment_ids')
      .$type<Array<string>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    sourceEntityType: varchar('source_entity_type', { length: 48 }).notNull(),
    sourceEntityId: uuid('source_entity_id'),
    resolutionStatus: scheduleConflictResolutionStatusEnum('resolution_status')
      .notNull()
      .default('OPEN'),
    resolvedByStaffId: uuid('resolved_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('schedule_conflict_tasks_status_date_idx').on(
      table.resolutionStatus,
      table.conflictDate,
    ),
    check(
      'schedule_conflict_count_non_negative_chk',
      sql`${table.affectedAppointmentCount} >= 0`,
    ),
    check('schedule_conflict_version_chk', sql`${table.version} >= 1`),
  ],
);

export const managedMediaAssets = pgTable(
  'managed_media_assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    assetKey: varchar('asset_key', { length: 100 }).notNull(),
    objectKey: varchar('object_key', { length: 240 }),
    category: varchar('category', { length: 64 }).notNull().default('doctor_portrait'),
    mimeType: varchar('mime_type', { length: 64 }).notNull(),
    byteSize: integer('byte_size').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    altEn: varchar('alt_en', { length: 240 }).notNull(),
    altTe: varchar('alt_te', { length: 280 }).notNull(),
    provenance: varchar('provenance', { length: 240 }).notNull(),
    consentApproved: boolean('consent_approved').notNull().default(false),
    publicationEligible: boolean('publication_eligible').notNull().default(false),
    storageProviderStatus: varchar('storage_provider_status', { length: 32 })
      .notNull()
      .default('storage_unavailable'),
    sha256Checksum: varchar('sha256_checksum', { length: 64 }),
    captionEn: varchar('caption_en', { length: 400 }),
    captionTe: varchar('caption_te', { length: 450 }),
    isIdentifiablePatientPresent: boolean('is_identifiable_patient_present')
      .notNull()
      .default(false),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdByStaffId: uuid('created_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('managed_media_assets_key_unique_idx').on(table.assetKey),
    check('managed_media_bytes_positive_chk', sql`${table.byteSize} > 0`),
    check('managed_media_dims_positive_chk', sql`${table.width} > 0 AND ${table.height} > 0`),
  ],
);
