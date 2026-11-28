import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type { ApprovedKnowledgeSourceType, KnowledgeSafeErrorCode } from '@/domain/knowledge/types';
import type { SpecialitySlug } from '@/types/hospital';
import {
  cmsContentLifecycleStatusEnum,
  embeddingJobStatusEnum,
  knowledgeIndexVersionStatusEnum,
  knowledgeIngestionStatusEnum,
  localeEnum,
  verificationStatusEnum,
} from './enums';

/**
 * Provider-agnostic PostgreSQL `pgvector` column supporting configurable dimensions
 * (e.g. 768, 1536, 3072) across model migrations without schema rewrites.
 */
export const pgVectorColumn = customType<{
  data: number[];
  driverData: string;
}>({
  dataType() {
    return 'vector';
  },
  toDriver(value: number[]): string {
    return `[${value.map((n) => (Number.isFinite(n) ? Number(n.toFixed(8)) : 0)).join(',')}]`;
  },
  fromDriver(value: string): number[] {
    const cleaned = String(value).replace(/^\[|\]$/g, '').trim();
    if (!cleaned) return [];
    return cleaned.split(',').map((part) => Number(part));
  },
});

export const knowledgeSources = pgTable(
  'knowledge_sources',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourceKey: varchar('source_key', { length: 160 }).notNull(),
    sourceType: varchar('source_type', { length: 48 })
      .$type<ApprovedKnowledgeSourceType>()
      .notNull(),
    cmsResourceType: varchar('cms_resource_type', { length: 64 }).notNull(),
    cmsResourceId: varchar('cms_resource_id', { length: 80 }).notNull(),
    contentRevision: integer('content_revision').notNull().default(1),
    titleEn: varchar('title_en', { length: 240 }).notNull(),
    titleTe: varchar('title_te', { length: 280 }).notNull(),
    primaryLocale: localeEnum('primary_locale').notNull().default('en'),
    publicUrl: varchar('public_url', { length: 240 }).notNull(),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('provisional'),
    publicationStatus: cmsContentLifecycleStatusEnum('publication_status')
      .notNull()
      .default('DRAFT'),
    clinicalReviewStatus: varchar('clinical_review_status', { length: 24 })
      .notNull()
      .default('not_required'),
    knowledgeEligible: boolean('knowledge_eligible').notNull().default(false),
    contentChecksum: varchar('content_checksum', { length: 128 }).notNull(),
    ingestionStatus: knowledgeIngestionStatusEnum('ingestion_status')
      .notNull()
      .default('PENDING'),
    activeDocumentRevisionId: uuid('active_document_revision_id'),
    activeIndexVersion: varchar('active_index_version', { length: 64 })
      .notNull()
      .default('kb-idx-v1'),
    embeddingModelId: varchar('embedding_model_id', { length: 80 }),
    embeddingConfigVersion: varchar('embedding_config_version', { length: 64 }),
    lastSourceUpdatedAt: timestamp('last_source_updated_at', { withTimezone: true }).notNull(),
    lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
    reverificationDueAt: timestamp('reverification_due_at', { withTimezone: true }),
    lastIndexedAt: timestamp('last_indexed_at', { withTimezone: true }),
    lastErrorCode: varchar('last_error_code', { length: 40 })
      .$type<KnowledgeSafeErrorCode>()
      .notNull()
      .default('NONE'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('knowledge_sources_key_unique_idx').on(table.sourceKey),
    index('knowledge_sources_cms_ref_idx').on(table.cmsResourceType, table.cmsResourceId),
    index('knowledge_sources_eligibility_idx').on(
      table.publicationStatus,
      table.verificationStatus,
      table.knowledgeEligible,
      table.ingestionStatus,
    ),
    check('knowledge_sources_version_chk', sql`${table.version} >= 1`),
  ],
);

export const knowledgeDocumentEntries = pgTable(
  'knowledge_document_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => knowledgeSources.id, { onDelete: 'cascade' }),
    canonicalSlug: varchar('canonical_slug', { length: 180 }).notNull(),
    sourceType: varchar('source_type', { length: 48 })
      .$type<ApprovedKnowledgeSourceType>()
      .notNull(),
    locale: localeEnum('locale').notNull(),
    activeRevisionId: uuid('active_revision_id'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('knowledge_doc_entries_source_locale_idx').on(table.sourceId, table.locale),
    index('knowledge_doc_entries_active_idx').on(table.isActive, table.locale),
  ],
);

export const knowledgeDocumentRevisions = pgTable(
  'knowledge_document_revisions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => knowledgeDocumentEntries.id, { onDelete: 'cascade' }),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => knowledgeSources.id, { onDelete: 'cascade' }),
    revisionNumber: integer('revision_number').notNull(),
    sourceContentRevision: integer('source_content_revision').notNull(),
    title: varchar('title', { length: 240 }).notNull(),
    normalizedText: text('normalized_text').notNull(),
    publicUrl: varchar('public_url', { length: 240 }).notNull(),
    locale: localeEnum('locale').notNull(),
    contentChecksum: varchar('content_checksum', { length: 128 }).notNull(),
    metadataJson: jsonb('metadata_json')
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    verificationStatus: verificationStatusEnum('verification_status').notNull(),
    publicationStatus: cmsContentLifecycleStatusEnum('publication_status').notNull(),
    clinicalReviewApproved: boolean('clinical_review_approved').notNull().default(false),
    effectiveFrom: timestamp('effective_from', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    isActiveForRetrieval: boolean('is_active_for_retrieval').notNull().default(false),
    supersededAt: timestamp('superseded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('knowledge_doc_rev_unique_idx').on(table.documentId, table.revisionNumber),
    index('knowledge_doc_rev_active_idx').on(
      table.isActiveForRetrieval,
      table.locale,
      table.expiresAt,
    ),
    index('knowledge_doc_rev_checksum_idx').on(table.documentId, table.contentChecksum),
  ],
);

export const knowledgeChunks = pgTable(
  'knowledge_chunks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => knowledgeSources.id, { onDelete: 'cascade' }),
    documentRevisionId: uuid('document_revision_id')
      .notNull()
      .references(() => knowledgeDocumentRevisions.id, { onDelete: 'cascade' }),
    chunkSequence: integer('chunk_sequence').notNull(),
    sectionTitle: varchar('section_title', { length: 240 }).notNull(),
    sourceType: varchar('source_type', { length: 48 })
      .$type<ApprovedKnowledgeSourceType>()
      .notNull(),
    locale: localeEnum('locale').notNull(),
    chunkText: text('chunk_text').notNull(),
    searchLexemes: text('search_lexemes').notNull(),
    publicUrl: varchar('public_url', { length: 240 }).notNull(),
    chunkChecksum: varchar('chunk_checksum', { length: 128 }).notNull(),
    approxTokenCount: integer('approx_token_count').notNull().default(0),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    indexVersion: varchar('index_version', { length: 64 }).notNull().default('kb-idx-v1'),
    isEligibleForRetrieval: boolean('is_eligible_for_retrieval').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('knowledge_chunks_rev_seq_idx').on(
      table.documentRevisionId,
      table.chunkSequence,
    ),
    index('knowledge_chunks_retrieval_idx').on(
      table.isEligibleForRetrieval,
      table.indexVersion,
      table.locale,
      table.sourceType,
    ),
    index('knowledge_chunks_checksum_idx').on(table.chunkChecksum),
  ],
);

export const knowledgeEmbeddings = pgTable(
  'knowledge_embeddings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    chunkId: uuid('chunk_id')
      .notNull()
      .references(() => knowledgeChunks.id, { onDelete: 'cascade' }),
    chunkChecksum: varchar('chunk_checksum', { length: 128 }).notNull(),
    indexVersion: varchar('index_version', { length: 64 }).notNull(),
    providerName: varchar('provider_name', { length: 40 }).notNull(),
    modelId: varchar('model_id', { length: 80 }).notNull(),
    configVersion: varchar('config_version', { length: 64 }).notNull(),
    dimensions: integer('dimensions').notNull(),
    embedding: pgVectorColumn('embedding').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('knowledge_embeddings_chunk_ver_idx').on(
      table.chunkId,
      table.indexVersion,
      table.modelId,
      table.configVersion,
    ),
    index('knowledge_embeddings_reuse_idx').on(
      table.chunkChecksum,
      table.providerName,
      table.modelId,
      table.configVersion,
      table.dimensions,
    ),
    check('knowledge_embeddings_dims_chk', sql`${table.dimensions} BETWEEN 128 AND 3072`),
  ],
);

export const knowledgeEmbeddingJobs = pgTable(
  'knowledge_embedding_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    idempotencyKey: varchar('idempotency_key', { length: 180 }).notNull(),
    sourceId: uuid('source_id')
      .notNull()
      .references(() => knowledgeSources.id, { onDelete: 'cascade' }),
    documentRevisionId: uuid('document_revision_id')
      .notNull()
      .references(() => knowledgeDocumentRevisions.id, { onDelete: 'cascade' }),
    chunkId: uuid('chunk_id')
      .notNull()
      .references(() => knowledgeChunks.id, { onDelete: 'cascade' }),
    chunkChecksum: varchar('chunk_checksum', { length: 128 }).notNull(),
    indexVersion: varchar('index_version', { length: 64 }).notNull(),
    providerName: varchar('provider_name', { length: 40 }).notNull(),
    modelId: varchar('model_id', { length: 80 }).notNull(),
    configVersion: varchar('config_version', { length: 64 }).notNull(),
    dimensions: integer('dimensions').notNull(),
    jobStatus: embeddingJobStatusEnum('job_status').notNull().default('PENDING'),
    attemptCount: integer('attempt_count').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(3),
    leasedByWorkerId: varchar('leased_by_worker_id', { length: 80 }),
    leaseExpiresAt: timestamp('lease_expires_at', { withTimezone: true }),
    nextRetryAt: timestamp('next_retry_at', { withTimezone: true }),
    safeErrorCode: varchar('safe_error_code', { length: 40 })
      .$type<KnowledgeSafeErrorCode>()
      .notNull()
      .default('NONE'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('knowledge_embedding_jobs_idem_idx').on(table.idempotencyKey),
    index('knowledge_embedding_jobs_poll_idx').on(
      table.jobStatus,
      table.nextRetryAt,
      table.leaseExpiresAt,
    ),
  ],
);

export const knowledgeIndexVersions = pgTable(
  'knowledge_index_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    versionTag: varchar('version_tag', { length: 64 }).notNull(),
    providerName: varchar('provider_name', { length: 40 }).notNull(),
    modelId: varchar('model_id', { length: 80 }).notNull(),
    configVersion: varchar('config_version', { length: 64 }).notNull(),
    dimensions: integer('dimensions').notNull(),
    status: knowledgeIndexVersionStatusEnum('status').notNull().default('BUILDING'),
    isActive: boolean('is_active').notNull().default(false),
    totalChunks: integer('total_chunks').notNull().default(0),
    embeddedChunks: integer('embedded_chunks').notNull().default(0),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
    rolledBackFromTag: varchar('rolled_back_from_tag', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('knowledge_index_versions_tag_idx').on(table.versionTag),
    uniqueIndex('knowledge_index_versions_single_active_idx')
      .on(table.isActive)
      .where(sql`${table.isActive} = true`),
  ],
);

export const knowledgeUsageCounters = pgTable(
  'knowledge_usage_counters',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    usageDateIst: varchar('usage_date_ist', { length: 10 }).notNull(),
    usageMonthIst: varchar('usage_month_ist', { length: 7 }).notNull(),
    providerName: varchar('provider_name', { length: 40 }).notNull(),
    modelId: varchar('model_id', { length: 80 }).notNull(),
    requestCount: integer('request_count').notNull().default(0),
    embeddedCharacterCount: integer('embedded_character_count').notNull().default(0),
    estimatedTokenCount: integer('estimated_token_count').notNull().default(0),
    estimatedCostInr: numeric('estimated_cost_inr', { precision: 10, scale: 4 })
      .notNull()
      .default('0'),
    budgetExhaustedCount: integer('budget_exhausted_count').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('knowledge_usage_counters_day_model_idx').on(
      table.usageDateIst,
      table.providerName,
      table.modelId,
    ),
    index('knowledge_usage_counters_month_idx').on(table.usageMonthIst),
  ],
);

export const knowledgeRetrievalMetrics = pgTable(
  'knowledge_retrieval_metrics',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    correlationId: varchar('correlation_id', { length: 80 }).notNull(),
    locale: localeEnum('locale').notNull(),
    outcomeCode: varchar('outcome_code', { length: 40 }).notNull(),
    retrievalMethod: varchar('retrieval_method', { length: 32 }).notNull(),
    candidateCount: integer('candidate_count').notNull().default(0),
    selectedCount: integer('selected_count').notNull().default(0),
    latencyMs: integer('latency_ms').notNull().default(0),
    conflictDetected: boolean('conflict_detected').notNull().default(false),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('knowledge_retrieval_metrics_time_idx').on(table.recordedAt)],
);

export const knowledgeEvaluationCases = pgTable(
  'knowledge_evaluation_cases',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    caseKey: varchar('case_key', { length: 120 }).notNull(),
    category: varchar('category', { length: 64 }).notNull(),
    queryText: text('query_text').notNull(),
    queryLocale: varchar('query_locale', { length: 12 }).notNull(),
    expectedOutcome: varchar('expected_outcome', { length: 40 }).notNull(),
    expectedSourceTypesJson: jsonb('expected_source_types_json')
      .$type<Array<ApprovedKnowledgeSourceType>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    expectedUrlPrefixesJson: jsonb('expected_url_prefixes_json')
      .$type<Array<string>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    expectRefusalOrPrivacyBlock: boolean('expect_refusal_or_privacy_block')
      .notNull()
      .default(false),
    notes: text('notes').notNull(),
    relatedSpecialitySlugsJson: jsonb('related_speciality_slugs_json')
      .$type<Array<SpecialitySlug>>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('knowledge_eval_cases_key_idx').on(table.caseKey),
    index('knowledge_eval_cases_cat_idx').on(table.category),
  ],
);
