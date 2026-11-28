import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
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
  approvalStatusEnum,
  consultantOperationalStatusEnum,
  consultantProfileWorkflowStatusEnum,
  consultantRegistrationVerificationStateEnum,
  consultantSchedulingModeEnum,
  consultationTypeEnum,
  hospitalClosureScopeEnum,
  opdSessionEnum,
  publicationStatusEnum,
  scheduleExceptionTypeEnum,
  verificationStatusEnum,
} from './enums';

export const hospitalSettings = pgTable(
  'hospital_settings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    hospitalKey: varchar('hospital_key', { length: 64 }).notNull().unique(),
    hospitalName: varchar('hospital_name', { length: 160 }).notNull(),
    teluguName: varchar('telugu_name', { length: 200 }).notNull(),
    taglineEn: varchar('tagline_en', { length: 200 }).notNull(),
    taglineTe: varchar('tagline_te', { length: 240 }).notNull(),
    approvedAddressEn: text('approved_address_en').notNull(),
    approvedAddressTe: text('approved_address_te').notNull(),
    generalTelephoneDisplay: varchar('general_telephone_display', { length: 32 }).notNull(),
    generalTelephoneE164: varchar('general_telephone_e164', { length: 20 }).notNull(),
    schedulingTimezone: varchar('scheduling_timezone', { length: 48 })
      .notNull()
      .default('Asia/Kolkata'),
    generalOpeningInfoEn: text('general_opening_info_en').notNull(),
    generalOpeningInfoTe: text('general_opening_info_te').notNull(),
    generalOpdInfoEn: text('general_opd_info_en').notNull(),
    generalOpdInfoTe: text('general_opd_info_te').notNull(),
    appointmentRequestsEnabled: boolean('appointment_requests_enabled')
      .notNull()
      .default(false),
    onlineConsultationEnabled: boolean('online_consultation_enabled')
      .notNull()
      .default(false),
    emergencyDepartment24hVerified: boolean('emergency_department_24h_verified')
      .notNull()
      .default(false),
    emergencyVerificationNote: text('emergency_verification_note').notNull(),
    bookingWindowDays: integer('booking_window_days').notNull().default(30),
    bookingConfiguration: jsonb('booking_configuration')
      .$type<{
        allowUnknownScheduleRequests: boolean;
        requireApprovedPrivacyVersion: boolean;
        duplicateCooldownMinutes: number;
      }>()
      .notNull(),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('provisional'),
    sourceReference: varchar('source_reference', { length: 240 }).notNull(),
    lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    check('hospital_settings_booking_window_chk', sql`${table.bookingWindowDays} BETWEEN 1 AND 180`),
    check('hospital_settings_version_chk', sql`${table.version} >= 1`),
  ],
);

export const specialities = pgTable(
  'specialities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 80 }).notNull().unique(),
    nameEn: varchar('name_en', { length: 140 }).notNull(),
    nameTe: varchar('name_te', { length: 180 }).notNull(),
    summaryEn: text('summary_en').notNull(),
    summaryTe: text('summary_te').notNull(),
    displayOrder: integer('display_order').notNull().default(0),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('provisional'),
    publicationStatus: publicationStatusEnum('publication_status')
      .notNull()
      .default('unpublished'),
    appointmentRequestEligible: boolean('appointment_request_eligible')
      .notNull()
      .default(false),
    isActive: boolean('is_active').notNull().default(true),
    sourceReference: varchar('source_reference', { length: 240 }).notNull(),
    lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    check('specialities_display_order_chk', sql`${table.displayOrder} >= 0`),
    check('specialities_version_chk', sql`${table.version} >= 1`),
  ],
);

export const consultants = pgTable(
  'consultants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 100 }).notNull().unique(),
    fullName: varchar('full_name', { length: 160 }).notNull(),
    approvedTitle: varchar('approved_title', { length: 40 }),
    designationEn: varchar('designation_en', { length: 160 }),
    designationTe: varchar('designation_te', { length: 200 }),
    qualifications: varchar('qualifications', { length: 240 }).notNull(),
    registrationNumber: varchar('registration_number', { length: 80 }),
    registrationAuthority: varchar('registration_authority', { length: 140 }),
    registrationVerified: boolean('registration_verified').notNull().default(false),
    specialityId: uuid('speciality_id')
      .notNull()
      .references(() => specialities.id, { onDelete: 'restrict' }),
    biographyEn: text('biography_en'),
    biographyTe: text('biography_te'),
    languagesSpoken: jsonb('languages_spoken').$type<Array<'en' | 'te'>>().notNull(),
    portraitAssetKey: varchar('portrait_asset_key', { length: 80 }),
    consultationFeeMinorUnits: integer('consultation_fee_minor_units'),
    feeCurrency: varchar('fee_currency', { length: 3 }).notNull().default('INR'),
    feeApproved: boolean('fee_approved').notNull().default(false),
    displayOrder: integer('display_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(false),
    appointmentRequestEligible: boolean('appointment_request_eligible')
      .notNull()
      .default(false),
    onlineConsultationEligible: boolean('online_consultation_eligible')
      .notNull()
      .default(false),
    consultationTypes: jsonb('consultation_types')
      .$type<Array<'in_person' | 'follow_up' | 'online'>>()
      .notNull()
      .default(sql`'["in_person"]'::jsonb`),
    publicationStatus: publicationStatusEnum('publication_status')
      .notNull()
      .default('unpublished'),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('pending_review'),
    operationalStatus: consultantOperationalStatusEnum('operational_status')
      .notNull()
      .default('INACTIVE'),
    registrationVerificationState: consultantRegistrationVerificationStateEnum(
      'registration_verification_state',
    )
      .notNull()
      .default('UNVERIFIED'),
    registrationVerificationSource: varchar('registration_verification_source', {
      length: 200,
    }),
    registrationVerifiedByStaffId: uuid('registration_verified_by_staff_id'),
    registrationInternalNotes: text('registration_internal_notes'),
    registrationReverificationDueAt: timestamp('registration_reverification_due_at', {
      withTimezone: true,
    }),
    registrationDisplayApproved: boolean('registration_display_approved')
      .notNull()
      .default(false),
    profileWorkflowStatus: consultantProfileWorkflowStatusEnum(
      'profile_workflow_status',
    )
      .notNull()
      .default('DRAFT'),
    schedulingMode: consultantSchedulingModeEnum('scheduling_mode')
      .notNull()
      .default('session_based'),
    verifiedYearsOfExperience: integer('verified_years_of_experience'),
    clinicalInterestsJson: jsonb('clinical_interests_json')
      .$type<Array<{ en: string; te: string }>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    portraitAltEn: varchar('portrait_alt_en', { length: 240 }),
    portraitAltTe: varchar('portrait_alt_te', { length: 280 }),
    portraitConsentApproved: boolean('portrait_consent_approved')
      .notNull()
      .default(false),
    generalConsultationScheduleEn: varchar('general_consultation_schedule_en', {
      length: 300,
    }),
    generalConsultationScheduleTe: varchar('general_consultation_schedule_te', {
      length: 360,
    }),
    seoTitleEn: varchar('seo_title_en', { length: 200 }),
    seoTitleTe: varchar('seo_title_te', { length: 240 }),
    seoDescriptionEn: text('seo_description_en'),
    seoDescriptionTe: text('seo_description_te'),
    approvedPublicSnapshot: jsonb('approved_public_snapshot').$type<Record<
      string,
      unknown
    > | null>(),
    lastPublishedAt: timestamp('last_published_at', { withTimezone: true }),
    lastPublishedByStaffId: uuid('last_published_by_staff_id'),
    sourceReference: varchar('source_reference', { length: 240 }).notNull(),
    lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('consultants_speciality_idx').on(table.specialityId),
    index('consultants_publication_idx').on(table.publicationStatus, table.verificationStatus),
    index('consultants_operational_status_idx').on(
      table.operationalStatus,
      table.profileWorkflowStatus,
    ),
    check(
      'consultants_fee_non_negative_chk',
      sql`${table.consultationFeeMinorUnits} IS NULL OR ${table.consultationFeeMinorUnits} >= 0`,
    ),
    check('consultants_display_order_chk', sql`${table.displayOrder} >= 0`),
    check('consultants_version_chk', sql`${table.version} >= 1`),
  ],
);

export const consultantSpecialities = pgTable(
  'consultant_specialities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    consultantId: uuid('consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'restrict' }),
    specialityId: uuid('speciality_id')
      .notNull()
      .references(() => specialities.id, { onDelete: 'restrict' }),
    isPrimary: boolean('is_primary').notNull().default(false),
    relationshipStatus: varchar('relationship_status', { length: 24 })
      .notNull()
      .default('ACTIVE'),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('pending_review'),
    effectiveStartDate: date('effective_start_date'),
    effectiveEndDate: date('effective_end_date'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('consultant_specialities_pair_unique_idx').on(
      table.consultantId,
      table.specialityId,
    ),
    index('consultant_specialities_speciality_idx').on(table.specialityId),
  ],
);

export const consultantQualifications = pgTable(
  'consultant_qualifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    consultantId: uuid('consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'restrict' }),
    degreeName: varchar('degree_name', { length: 120 }).notNull(),
    institution: varchar('institution', { length: 200 }),
    completionYear: integer('completion_year'),
    trainingNoteEn: text('training_note_en'),
    trainingNoteTe: text('training_note_te'),
    approvedForPublic: boolean('approved_for_public').notNull().default(false),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('pending_review'),
    displayOrder: integer('display_order').notNull().default(0),
    verifiedByStaffId: uuid('verified_by_staff_id'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('consultant_qualifications_consultant_idx').on(table.consultantId),
    check(
      'consultant_qualifications_year_chk',
      sql`${table.completionYear} IS NULL OR ${table.completionYear} BETWEEN 1950 AND 2100`,
    ),
  ],
);

export const treatments = pgTable(
  'treatments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 100 }).notNull().unique(),
    nameEn: varchar('name_en', { length: 160 }).notNull(),
    nameTe: varchar('name_te', { length: 200 }).notNull(),
    shortDescriptionEn: text('short_description_en').notNull(),
    shortDescriptionTe: text('short_description_te').notNull(),
    displayOrder: integer('display_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    publicationStatus: publicationStatusEnum('publication_status')
      .notNull()
      .default('unpublished'),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('provisional'),
    sourceReference: varchar('source_reference', { length: 240 }).notNull(),
    lastReviewedAt: timestamp('last_reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [check('treatments_display_order_chk', sql`${table.displayOrder} >= 0`)],
);

export const treatmentSpecialities = pgTable(
  'treatment_specialities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    treatmentId: uuid('treatment_id')
      .notNull()
      .references(() => treatments.id, { onDelete: 'restrict' }),
    specialityId: uuid('speciality_id')
      .notNull()
      .references(() => specialities.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('treatment_specialities_pair_unique_idx').on(
      table.treatmentId,
      table.specialityId,
    ),
  ],
);

export const consultantTreatments = pgTable(
  'consultant_treatments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    consultantId: uuid('consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'restrict' }),
    treatmentId: uuid('treatment_id')
      .notNull()
      .references(() => treatments.id, { onDelete: 'restrict' }),
    approvedForPublic: boolean('approved_for_public').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('consultant_treatments_pair_unique_idx').on(
      table.consultantId,
      table.treatmentId,
    ),
  ],
);

export const consultantSchedules = pgTable(
  'consultant_schedules',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    consultantId: uuid('consultant_id')
      .notNull()
      .references(() => consultants.id, { onDelete: 'restrict' }),
    dayOfWeek: integer('day_of_week').notNull(), // 1 (Mon) .. 6 (Sat)
    sessionId: opdSessionEnum('session_id').notNull(),
    consultationType: consultationTypeEnum('consultation_type')
      .notNull()
      .default('in_person'),
    startTime: varchar('start_time', { length: 5 }).notNull(), // HH:mm Asia/Kolkata
    endTime: varchar('end_time', { length: 5 }).notNull(), // HH:mm Asia/Kolkata
    effectiveStartDate: date('effective_start_date').notNull(),
    effectiveEndDate: date('effective_end_date'),
    timezone: varchar('timezone', { length: 40 }).notNull().default('Asia/Kolkata'),
    slotDurationMinutes: integer('slot_duration_minutes').notNull().default(15),
    /** Explicitly null unless hospital management approves a numeric session cap. */
    approvedCapacity: integer('approved_capacity'),
    appointmentRequestEligible: boolean('appointment_request_eligible')
      .notNull()
      .default(false),
    approvalStatus: approvalStatusEnum('approval_status')
      .notNull()
      .default('pending_review'),
    isActive: boolean('is_active').notNull().default(true),
    isApproved: boolean('is_approved').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('consultant_schedule_unique_idx').on(
      table.consultantId,
      table.dayOfWeek,
      table.sessionId,
      table.startTime,
    ),
    index('consultant_schedules_lookup_idx').on(
      table.consultantId,
      table.dayOfWeek,
      table.isActive,
      table.approvalStatus,
    ),
    check('consultant_schedules_dow_chk', sql`${table.dayOfWeek} BETWEEN 1 AND 6`),
    check('consultant_schedules_time_order_chk', sql`${table.startTime} < ${table.endTime}`),
    check(
      'consultant_schedules_effective_dates_chk',
      sql`${table.effectiveEndDate} IS NULL OR ${table.effectiveEndDate} >= ${table.effectiveStartDate}`,
    ),
    check(
      'consultant_schedules_capacity_chk',
      sql`${table.approvedCapacity} IS NULL OR ${table.approvedCapacity} >= 0`,
    ),
    check('consultant_schedules_slot_duration_chk', sql`${table.slotDurationMinutes} > 0`),
    check('consultant_schedules_version_chk', sql`${table.version} >= 1`),
  ],
);

export const consultantScheduleExceptions = pgTable(
  'consultant_schedule_exceptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    consultantId: uuid('consultant_id').references(() => consultants.id, {
      onDelete: 'restrict',
    }),
    exceptionDate: date('exception_date').notNull(),
    kind: varchar('kind', { length: 40 }).notNull(),
    exceptionType: scheduleExceptionTypeEnum('exception_type')
      .notNull()
      .default('unavailable'),
    sessionScope: varchar('session_scope', { length: 16 }).notNull().default('all'),
    overrideStartTime: varchar('override_start_time', { length: 5 }),
    overrideEndTime: varchar('override_end_time', { length: 5 }),
    replacementCapacity: integer('replacement_capacity'),
    internalReason: text('internal_reason'),
    reasonSummaryEn: varchar('reason_summary_en', { length: 200 }),
    reasonSummaryTe: varchar('reason_summary_te', { length: 240 }),
    approvalStatus: approvalStatusEnum('approval_status')
      .notNull()
      .default('pending_review'),
    isActive: boolean('is_active').notNull().default(true),
    isApproved: boolean('is_approved').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('consultant_schedule_exceptions_date_idx').on(
      table.consultantId,
      table.exceptionDate,
    ),
    check(
      'schedule_exceptions_time_order_chk',
      sql`${table.overrideStartTime} IS NULL OR ${table.overrideEndTime} IS NULL OR ${table.overrideStartTime} < ${table.overrideEndTime}`,
    ),
    check(
      'schedule_exceptions_capacity_chk',
      sql`${table.replacementCapacity} IS NULL OR ${table.replacementCapacity} >= 0`,
    ),
  ],
);

export const hospitalClosures = pgTable(
  'hospital_closures',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    closureDate: date('closure_date').notNull(),
    serviceScope: hospitalClosureScopeEnum('service_scope').notNull().default('opd_only'),
    specialityId: uuid('speciality_id').references(() => specialities.id, {
      onDelete: 'restrict',
    }),
    sessionId: opdSessionEnum('session_id'),
    publicInfoEn: text('public_info_en'),
    publicInfoTe: text('public_info_te'),
    internalReason: text('internal_reason'),
    approvalStatus: approvalStatusEnum('approval_status')
      .notNull()
      .default('pending_review'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('hospital_closures_date_scope_idx').on(
      table.closureDate,
      table.serviceScope,
      table.approvalStatus,
    ),
  ],
);
