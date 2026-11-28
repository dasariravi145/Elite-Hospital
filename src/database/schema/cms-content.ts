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
import { staffAccounts } from './admin-auth';
import {
  cmsApprovalDecisionEnum,
  cmsContentLifecycleStatusEnum,
  verificationStatusEnum,
} from './enums';
import { legalDocumentVersions } from './privacy-foundation';
import type { StructuredContentBlock } from '@/domain/admin/cms-types';
import type { SpecialitySlug } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';
import type { LegalDocumentSection } from '@/types/public-pages';

export const cmsContentPages = pgTable(
  'cms_content_pages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pageKey: varchar('page_key', { length: 80 }).notNull(),
    slug: varchar('slug', { length: 140 }).notNull(),
    titleEn: varchar('title_en', { length: 240 }).notNull(),
    titleTe: varchar('title_te', { length: 280 }).notNull(),
    summaryEn: text('summary_en'),
    summaryTe: text('summary_te'),
    status: cmsContentLifecycleStatusEnum('status').notNull().default('DRAFT'),
    requiresClinicalReview: boolean('requires_clinical_review').notNull().default(false),
    clinicalReviewStatus: varchar('clinical_review_status', { length: 24 })
      .notNull()
      .default('not_required'),
    clinicalReviewedByStaffId: uuid('clinical_reviewed_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    clinicalReviewedAt: timestamp('clinical_reviewed_at', { withTimezone: true }),
    translationStatus: varchar('translation_status', { length: 24 })
      .notNull()
      .default('complete'),
    draftBlocksJson: jsonb('draft_blocks_json')
      .$type<Array<StructuredContentBlock>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    publishedBlocksJson: jsonb('published_blocks_json').$type<Array<StructuredContentBlock>>(),
    draftPayloadJson: jsonb('draft_payload_json')
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    publishedPayloadJson: jsonb('published_payload_json').$type<Record<string, unknown>>(),
    scheduledPublishAt: timestamp('scheduled_publish_at', { withTimezone: true }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    reverificationDueAt: timestamp('reverification_due_at', { withTimezone: true }),
    lastEditedByStaffId: uuid('last_edited_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    lastApprovedByStaffId: uuid('last_approved_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    currentRevisionNumber: integer('current_revision_number').notNull().default(1),
    knowledgeEligible: boolean('knowledge_eligible').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('cms_content_pages_key_unique_idx').on(table.pageKey),
    index('cms_content_pages_status_idx').on(table.status),
    check('cms_content_pages_version_chk', sql`${table.version} >= 1`),
  ],
);

export const cmsContentRevisions = pgTable(
  'cms_content_revisions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    entityType: varchar('entity_type', { length: 48 }).notNull(),
    entityId: uuid('entity_id').notNull(),
    revisionNumber: integer('revision_number').notNull(),
    authorStaffId: uuid('author_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    changeSummary: varchar('change_summary', { length: 300 }).notNull(),
    snapshotPayloadJson: jsonb('snapshot_payload_json')
      .$type<Record<string, unknown>>()
      .notNull(),
    reviewStatus: varchar('review_status', { length: 32 }).notNull(),
    publicationStatus: cmsContentLifecycleStatusEnum('publication_status').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('cms_revisions_entity_rev_unique_idx').on(
      table.entityType,
      table.entityId,
      table.revisionNumber,
    ),
    index('cms_revisions_entity_created_idx').on(table.entityType, table.entityId, table.createdAt),
  ],
);

export const cmsContentApprovals = pgTable(
  'cms_content_approvals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    entityType: varchar('entity_type', { length: 48 }).notNull(),
    entityId: uuid('entity_id').notNull(),
    revisionNumber: integer('revision_number').notNull(),
    approvalKind: varchar('approval_kind', { length: 32 }).notNull(),
    reviewerStaffId: uuid('reviewer_staff_id')
      .notNull()
      .references(() => staffAccounts.id, { onDelete: 'restrict' }),
    decision: cmsApprovalDecisionEnum('decision').notNull(),
    reviewNotes: varchar('review_notes', { length: 600 }),
    reverificationDueAt: timestamp('reverification_due_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('cms_approvals_entity_idx').on(table.entityType, table.entityId, table.createdAt),
  ],
);

export const cmsHospitalFacts = pgTable(
  'cms_hospital_facts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    factKey: varchar('fact_key', { length: 80 }).notNull(),
    category: varchar('category', { length: 40 }).notNull(),
    labelEn: varchar('label_en', { length: 160 }).notNull(),
    labelTe: varchar('label_te', { length: 200 }).notNull(),
    valueEn: text('value_en').notNull(),
    valueTe: text('value_te').notNull(),
    sourceReference: varchar('source_reference', { length: 240 }).notNull(),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('provisional'),
    verifiedByStaffId: uuid('verified_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    reverificationDueAt: timestamp('reverification_due_at', { withTimezone: true }),
    isPubliclyVisible: boolean('is_publicly_visible').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [uniqueIndex('cms_hospital_facts_key_unique_idx').on(table.factKey)],
);

export const cmsTreatments = pgTable(
  'cms_treatments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 120 }).notNull(),
    nameEn: varchar('name_en', { length: 200 }).notNull(),
    nameTe: varchar('name_te', { length: 240 }).notNull(),
    summaryEn: text('summary_en').notNull(),
    summaryTe: text('summary_te').notNull(),
    consultationInfoEn: text('consultation_info_en'),
    consultationInfoTe: text('consultation_info_te'),
    relatedSpecialitySlugsJson: jsonb('related_speciality_slugs_json')
      .$type<Array<SpecialitySlug>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    relatedConsultantIdsJson: jsonb('related_consultant_ids_json')
      .$type<Array<string>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    illustrativeMediaAssetKey: varchar('illustrative_media_asset_key', { length: 120 }),
    faqsJson: jsonb('faqs_json')
      .$type<Array<{ id: string; question: LocalizedText; answer: LocalizedText }>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    clinicalReviewStatus: varchar('clinical_review_status', { length: 24 })
      .notNull()
      .default('pending'),
    reviewedByStaffId: uuid('reviewed_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    lastReviewedAt: timestamp('last_reviewed_at', { withTimezone: true }),
    reverificationDueAt: timestamp('reverification_due_at', { withTimezone: true }),
    status: cmsContentLifecycleStatusEnum('status').notNull().default('DRAFT'),
    seoTitleEn: varchar('seo_title_en', { length: 200 }),
    seoTitleTe: varchar('seo_title_te', { length: 240 }),
    seoDescriptionEn: varchar('seo_description_en', { length: 400 }),
    seoDescriptionTe: varchar('seo_description_te', { length: 500 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [uniqueIndex('cms_treatments_slug_unique_idx').on(table.slug)],
);

export const cmsHospitalFacilities = pgTable(
  'cms_hospital_facilities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 120 }).notNull(),
    category: varchar('category', { length: 48 }).notNull(),
    nameEn: varchar('name_en', { length: 200 }).notNull(),
    nameTe: varchar('name_te', { length: 240 }).notNull(),
    descriptionEn: text('description_en').notNull(),
    descriptionTe: text('description_te').notNull(),
    mediaAssetKey: varchar('media_asset_key', { length: 120 }),
    displayOrder: integer('display_order').notNull().default(100),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('provisional'),
    verifiedByStaffId: uuid('verified_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    status: cmsContentLifecycleStatusEnum('status').notNull().default('DRAFT'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [uniqueIndex('cms_hospital_facilities_slug_unique_idx').on(table.slug)],
);

export const cmsGalleryAlbums = pgTable(
  'cms_gallery_albums',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 120 }).notNull(),
    titleEn: varchar('title_en', { length: 200 }).notNull(),
    titleTe: varchar('title_te', { length: 240 }).notNull(),
    descriptionEn: text('description_en'),
    descriptionTe: text('description_te'),
    coverMediaAssetKey: varchar('cover_media_asset_key', { length: 120 }),
    status: cmsContentLifecycleStatusEnum('status').notNull().default('DRAFT'),
    displayOrder: integer('display_order').notNull().default(100),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [uniqueIndex('cms_gallery_albums_slug_unique_idx').on(table.slug)],
);

export const cmsGalleryAlbumItems = pgTable(
  'cms_gallery_album_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    albumId: uuid('album_id')
      .notNull()
      .references(() => cmsGalleryAlbums.id, { onDelete: 'cascade' }),
    mediaAssetKey: varchar('media_asset_key', { length: 120 }).notNull(),
    captionEn: varchar('caption_en', { length: 300 }),
    captionTe: varchar('caption_te', { length: 350 }),
    altEn: varchar('alt_en', { length: 240 }).notNull(),
    altTe: varchar('alt_te', { length: 280 }).notNull(),
    displayOrder: integer('display_order').notNull().default(0),
  },
  (table) => [index('cms_gallery_items_album_idx').on(table.albumId, table.displayOrder)],
);

export const cmsHealthArticles = pgTable(
  'cms_health_articles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 140 }).notNull(),
    titleEn: varchar('title_en', { length: 240 }).notNull(),
    titleTe: varchar('title_te', { length: 280 }).notNull(),
    summaryEn: text('summary_en').notNull(),
    summaryTe: text('summary_te').notNull(),
    topicCategory: varchar('topic_category', { length: 64 }).notNull(),
    sectionsJson: jsonb('sections_json')
      .$type<Array<{ id: string; heading: LocalizedText; paragraphs: Array<LocalizedText> }>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    relatedSpecialitySlugsJson: jsonb('related_speciality_slugs_json')
      .$type<Array<SpecialitySlug>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    relatedTreatmentSlugsJson: jsonb('related_treatment_slugs_json')
      .$type<Array<string>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    featuredMediaAssetKey: varchar('featured_media_asset_key', { length: 120 }),
    authorDisplayName: varchar('author_display_name', { length: 160 }),
    authorRole: varchar('author_role', { length: 120 }),
    medicalReviewerStaffId: uuid('medical_reviewer_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    medicalReviewerPublicName: varchar('medical_reviewer_public_name', { length: 160 }),
    sourceReferencesJson: jsonb('source_references_json')
      .$type<Array<string>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    clinicalReviewStatus: varchar('clinical_review_status', { length: 24 })
      .notNull()
      .default('pending_review'),
    clinicalReviewedAt: timestamp('clinical_reviewed_at', { withTimezone: true }),
    reverificationDueAt: timestamp('reverification_due_at', { withTimezone: true }),
    status: cmsContentLifecycleStatusEnum('status').notNull().default('DRAFT'),
    scheduledPublishAt: timestamp('scheduled_publish_at', { withTimezone: true }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    seoTitleEn: varchar('seo_title_en', { length: 200 }),
    seoTitleTe: varchar('seo_title_te', { length: 240 }),
    seoDescriptionEn: varchar('seo_description_en', { length: 400 }),
    seoDescriptionTe: varchar('seo_description_te', { length: 500 }),
    estimatedReadingMinutes: integer('estimated_reading_minutes').notNull().default(4),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('cms_health_articles_slug_unique_idx').on(table.slug),
    index('cms_health_articles_status_idx').on(table.status, table.clinicalReviewStatus),
  ],
);

export const cmsHospitalAnnouncements = pgTable(
  'cms_hospital_announcements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    titleEn: varchar('title_en', { length: 200 }).notNull(),
    titleTe: varchar('title_te', { length: 240 }).notNull(),
    messageEn: text('message_en').notNull(),
    messageTe: text('message_te').notNull(),
    category: varchar('category', { length: 48 }).notNull(),
    applicablePagesJson: jsonb('applicable_pages_json')
      .$type<Array<string>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    startsAt: timestamp('starts_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    priority: integer('priority').notNull().default(10),
    status: cmsContentLifecycleStatusEnum('status').notNull().default('DRAFT'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [index('cms_announcements_active_idx').on(table.status, table.startsAt, table.expiresAt)],
);

export const cmsFaqs = pgTable(
  'cms_faqs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    categorySlug: varchar('category_slug', { length: 64 }).notNull(),
    relatedPagePath: varchar('related_page_path', { length: 140 }).notNull(),
    questionEn: varchar('question_en', { length: 400 }).notNull(),
    questionTe: varchar('question_te', { length: 500 }).notNull(),
    answerEn: text('answer_en').notNull(),
    answerTe: text('answer_te').notNull(),
    displayOrder: integer('display_order').notNull().default(100),
    clinicalReviewRequired: boolean('clinical_review_required').notNull().default(false),
    clinicalReviewApproved: boolean('clinical_review_approved').notNull().default(false),
    reviewedByStaffId: uuid('reviewed_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    lastReviewedAt: timestamp('last_reviewed_at', { withTimezone: true }),
    knowledgeEligible: boolean('knowledge_eligible').notNull().default(true),
    status: cmsContentLifecycleStatusEnum('status').notNull().default('DRAFT'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [index('cms_faqs_cat_status_idx').on(table.categorySlug, table.status)],
);

export const cmsPatientExperiences = pgTable(
  'cms_patient_experiences',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    displayNameOrInitials: varchar('display_name_or_initials', { length: 120 }).notNull(),
    excerptEn: text('excerpt_en').notNull(),
    excerptTe: text('excerpt_te').notNull(),
    sourceLabel: varchar('source_label', { length: 120 }).notNull(),
    originalReviewDateIso: varchar('original_review_date_iso', { length: 24 }),
    consentApproved: boolean('consent_approved').notNull().default(false),
    isSnapshotMetricOnly: boolean('is_snapshot_metric_only').notNull().default(false),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('pending_review'),
    displayOrder: integer('display_order').notNull().default(100),
    status: cmsContentLifecycleStatusEnum('status').notNull().default('DRAFT'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
);

export const cmsCareerOpenings = pgTable(
  'cms_career_openings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 120 }).notNull(),
    titleEn: varchar('title_en', { length: 200 }).notNull(),
    titleTe: varchar('title_te', { length: 240 }).notNull(),
    departmentEn: varchar('department_en', { length: 160 }).notNull(),
    departmentTe: varchar('department_te', { length: 200 }).notNull(),
    employmentType: varchar('employment_type', { length: 32 }).notNull(),
    locationEn: varchar('location_en', { length: 160 }).notNull(),
    locationTe: varchar('location_te', { length: 200 }).notNull(),
    descriptionEn: text('description_en').notNull(),
    descriptionTe: text('description_te').notNull(),
    qualificationRequirementsJson: jsonb('qualification_requirements_json')
      .$type<Array<LocalizedText>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    experienceRequirementsEn: varchar('experience_requirements_en', { length: 240 }),
    experienceRequirementsTe: varchar('experience_requirements_te', { length: 280 }),
    applicationInstructionsEn: text('application_instructions_en').notNull(),
    applicationInstructionsTe: text('application_instructions_te').notNull(),
    opensAtIso: varchar('opens_at_iso', { length: 24 }),
    closesAtIso: varchar('closes_at_iso', { length: 24 }),
    vacancyStatus: varchar('vacancy_status', { length: 24 }).notNull().default('open'),
    status: cmsContentLifecycleStatusEnum('status').notNull().default('DRAFT'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [uniqueIndex('cms_career_openings_slug_unique_idx').on(table.slug)],
);

export const cmsLegalDocuments = pgTable(
  'cms_legal_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    legalDocumentVersionId: uuid('legal_document_version_id')
      .notNull()
      .references(() => legalDocumentVersions.id, { onDelete: 'restrict' }),
    documentType: varchar('document_type', { length: 64 }).notNull(),
    versionTag: varchar('version_tag', { length: 40 }).notNull(),
    titleEn: varchar('title_en', { length: 240 }).notNull(),
    titleTe: varchar('title_te', { length: 280 }).notNull(),
    subtitleEn: text('subtitle_en').notNull(),
    subtitleTe: text('subtitle_te').notNull(),
    sectionsJson: jsonb('sections_json')
      .$type<Array<LegalDocumentSection>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    legalReviewStatus: varchar('legal_review_status', { length: 24 })
      .notNull()
      .default('draft'),
    reviewedByStaffId: uuid('reviewed_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    approvedByStaffId: uuid('approved_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    effectiveAt: timestamp('effective_at', { withTimezone: true }),
    status: cmsContentLifecycleStatusEnum('status').notNull().default('DRAFT'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('cms_legal_docs_version_fk_unique_idx').on(table.legalDocumentVersionId),
    index('cms_legal_docs_type_status_idx').on(table.documentType, table.status),
  ],
);

export const cmsSeoMetadata = pgTable(
  'cms_seo_metadata',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    routePath: varchar('route_path', { length: 160 }).notNull(),
    pageTitleEn: varchar('page_title_en', { length: 200 }).notNull(),
    pageTitleTe: varchar('page_title_te', { length: 240 }).notNull(),
    metaDescriptionEn: varchar('meta_description_en', { length: 400 }).notNull(),
    metaDescriptionTe: varchar('meta_description_te', { length: 500 }).notNull(),
    canonicalUrl: varchar('canonical_url', { length: 260 }),
    ogTitleEn: varchar('og_title_en', { length: 200 }),
    ogTitleTe: varchar('og_title_te', { length: 240 }),
    ogDescriptionEn: varchar('og_description_en', { length: 400 }),
    ogDescriptionTe: varchar('og_description_te', { length: 500 }),
    ogImageAssetKey: varchar('og_image_asset_key', { length: 120 }),
    indexable: boolean('indexable').notNull().default(true),
    includeInSitemap: boolean('include_in_sitemap').notNull().default(true),
    structuredDataConfigJson: jsonb('structured_data_config_json').$type<Record<string, unknown>>(),
    status: cmsContentLifecycleStatusEnum('status').notNull().default('DRAFT'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [uniqueIndex('cms_seo_metadata_path_unique_idx').on(table.routePath)],
);

export const cmsRedirects = pgTable(
  'cms_redirects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourcePath: varchar('source_path', { length: 180 }).notNull(),
    destinationPath: varchar('destination_path', { length: 180 }).notNull(),
    statusCode: integer('status_code').notNull().default(301),
    isActive: boolean('is_active').notNull().default(true),
    createdByStaffId: uuid('created_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('cms_redirects_source_unique_idx').on(table.sourcePath)],
);
