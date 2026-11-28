-- Elite Hospital, Tirupati — Hospital AI Knowledge Base & pgvector RAG Foundation (0007)
-- Do NOT execute manually during offline source-generation phases.
-- Reuses `vector` extension provisioned in 0000_elite_hospital_foundation.sql.

CREATE EXTENSION IF NOT EXISTS "vector";
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "knowledge_ingestion_status" AS ENUM ('PENDING', 'INGESTED', 'STALE', 'FAILED', 'EXCLUDED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "embedding_job_status" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'RETRY_SCHEDULED', 'FAILED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "knowledge_index_version_status" AS ENUM ('BUILDING', 'READY', 'ACTIVE', 'ROLLED_BACK', 'RETIRED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "knowledge_sources" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "source_key" varchar(160) NOT NULL,
  "source_type" varchar(48) NOT NULL,
  "cms_resource_type" varchar(64) NOT NULL,
  "cms_resource_id" varchar(80) NOT NULL,
  "content_revision" integer DEFAULT 1 NOT NULL,
  "title_en" varchar(240) NOT NULL,
  "title_te" varchar(280) NOT NULL,
  "primary_locale" "locale" DEFAULT 'en' NOT NULL,
  "public_url" varchar(240) NOT NULL,
  "verification_status" "verification_status" DEFAULT 'provisional' NOT NULL,
  "publication_status" "cms_content_lifecycle_status" DEFAULT 'DRAFT' NOT NULL,
  "clinical_review_status" varchar(24) DEFAULT 'not_required' NOT NULL,
  "knowledge_eligible" boolean DEFAULT false NOT NULL,
  "content_checksum" varchar(128) NOT NULL,
  "ingestion_status" "knowledge_ingestion_status" DEFAULT 'PENDING' NOT NULL,
  "active_document_revision_id" uuid,
  "active_index_version" varchar(64) DEFAULT 'kb-idx-v1' NOT NULL,
  "embedding_model_id" varchar(80),
  "embedding_config_version" varchar(64),
  "last_source_updated_at" timestamp with time zone NOT NULL,
  "last_verified_at" timestamp with time zone,
  "reverification_due_at" timestamp with time zone,
  "last_indexed_at" timestamp with time zone,
  "last_error_code" varchar(40) DEFAULT 'NONE' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "knowledge_sources_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_sources_key_unique_idx" ON "knowledge_sources" ("source_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_sources_cms_ref_idx" ON "knowledge_sources" ("cms_resource_type", "cms_resource_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_sources_eligibility_idx"
  ON "knowledge_sources" ("publication_status", "verification_status", "knowledge_eligible", "ingestion_status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "knowledge_document_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "source_id" uuid NOT NULL REFERENCES "knowledge_sources"("id") ON DELETE CASCADE,
  "canonical_slug" varchar(180) NOT NULL,
  "source_type" varchar(48) NOT NULL,
  "locale" "locale" NOT NULL,
  "active_revision_id" uuid,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_doc_entries_source_locale_idx"
  ON "knowledge_document_entries" ("source_id", "locale");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_doc_entries_active_idx"
  ON "knowledge_document_entries" ("is_active", "locale");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "knowledge_document_revisions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "document_id" uuid NOT NULL REFERENCES "knowledge_document_entries"("id") ON DELETE CASCADE,
  "source_id" uuid NOT NULL REFERENCES "knowledge_sources"("id") ON DELETE CASCADE,
  "revision_number" integer NOT NULL,
  "source_content_revision" integer NOT NULL,
  "title" varchar(240) NOT NULL,
  "normalized_text" text NOT NULL,
  "public_url" varchar(240) NOT NULL,
  "locale" "locale" NOT NULL,
  "content_checksum" varchar(128) NOT NULL,
  "metadata_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "verification_status" "verification_status" NOT NULL,
  "publication_status" "cms_content_lifecycle_status" NOT NULL,
  "clinical_review_approved" boolean DEFAULT false NOT NULL,
  "effective_from" timestamp with time zone,
  "expires_at" timestamp with time zone,
  "is_active_for_retrieval" boolean DEFAULT false NOT NULL,
  "superseded_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_doc_rev_unique_idx"
  ON "knowledge_document_revisions" ("document_id", "revision_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_doc_rev_active_idx"
  ON "knowledge_document_revisions" ("is_active_for_retrieval", "locale", "expires_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_doc_rev_checksum_idx"
  ON "knowledge_document_revisions" ("document_id", "content_checksum");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "knowledge_chunks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "source_id" uuid NOT NULL REFERENCES "knowledge_sources"("id") ON DELETE CASCADE,
  "document_revision_id" uuid NOT NULL REFERENCES "knowledge_document_revisions"("id") ON DELETE CASCADE,
  "chunk_sequence" integer NOT NULL,
  "section_title" varchar(240) NOT NULL,
  "source_type" varchar(48) NOT NULL,
  "locale" "locale" NOT NULL,
  "chunk_text" text NOT NULL,
  "search_lexemes" text NOT NULL,
  "public_url" varchar(240) NOT NULL,
  "chunk_checksum" varchar(128) NOT NULL,
  "approx_token_count" integer DEFAULT 0 NOT NULL,
  "verified_at" timestamp with time zone,
  "published_at" timestamp with time zone,
  "expires_at" timestamp with time zone,
  "index_version" varchar(64) DEFAULT 'kb-idx-v1' NOT NULL,
  "is_eligible_for_retrieval" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_chunks_rev_seq_idx"
  ON "knowledge_chunks" ("document_revision_id", "chunk_sequence");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_chunks_retrieval_idx"
  ON "knowledge_chunks" ("is_eligible_for_retrieval", "index_version", "locale", "source_type");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_chunks_checksum_idx"
  ON "knowledge_chunks" ("chunk_checksum");
--> statement-breakpoint
-- English PostgreSQL full-text GIN index for hybrid keyword retrieval
CREATE INDEX IF NOT EXISTS "knowledge_chunks_en_fts_gin_idx"
  ON "knowledge_chunks" USING gin (to_tsvector('english', coalesce("section_title", '') || ' ' || coalesce("chunk_text", '') || ' ' || coalesce("search_lexemes", '')))
  WHERE "locale" = 'en';
--> statement-breakpoint
-- Simple dictionary GIN index supporting Unicode Telugu and mixed-script keyword matching
CREATE INDEX IF NOT EXISTS "knowledge_chunks_simple_fts_gin_idx"
  ON "knowledge_chunks" USING gin (to_tsvector('simple', coalesce("section_title", '') || ' ' || coalesce("chunk_text", '') || ' ' || coalesce("search_lexemes", '')));
--> statement-breakpoint

-- Unconstrained vector column accommodates configurable model dimensions (e.g. 768, 1536, 3072)
-- while exact cosine search (`<=>`) runs initially over small curated hospital corpora.
-- Partial HNSW indexes per (model_id, dimensions) may be added cleanly when corpus volume warrants it.
CREATE TABLE IF NOT EXISTS "knowledge_embeddings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "chunk_id" uuid NOT NULL REFERENCES "knowledge_chunks"("id") ON DELETE CASCADE,
  "chunk_checksum" varchar(128) NOT NULL,
  "index_version" varchar(64) NOT NULL,
  "provider_name" varchar(40) NOT NULL,
  "model_id" varchar(80) NOT NULL,
  "config_version" varchar(64) NOT NULL,
  "dimensions" integer NOT NULL,
  "embedding" vector NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "knowledge_embeddings_dims_chk" CHECK ("dimensions" BETWEEN 128 AND 3072)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_embeddings_chunk_ver_idx"
  ON "knowledge_embeddings" ("chunk_id", "index_version", "model_id", "config_version");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_embeddings_reuse_idx"
  ON "knowledge_embeddings" ("chunk_checksum", "provider_name", "model_id", "config_version", "dimensions");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "knowledge_embedding_jobs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "idempotency_key" varchar(180) NOT NULL,
  "source_id" uuid NOT NULL REFERENCES "knowledge_sources"("id") ON DELETE CASCADE,
  "document_revision_id" uuid NOT NULL REFERENCES "knowledge_document_revisions"("id") ON DELETE CASCADE,
  "chunk_id" uuid NOT NULL REFERENCES "knowledge_chunks"("id") ON DELETE CASCADE,
  "chunk_checksum" varchar(128) NOT NULL,
  "index_version" varchar(64) NOT NULL,
  "provider_name" varchar(40) NOT NULL,
  "model_id" varchar(80) NOT NULL,
  "config_version" varchar(64) NOT NULL,
  "dimensions" integer NOT NULL,
  "job_status" "embedding_job_status" DEFAULT 'PENDING' NOT NULL,
  "attempt_count" integer DEFAULT 0 NOT NULL,
  "max_attempts" integer DEFAULT 3 NOT NULL,
  "leased_by_worker_id" varchar(80),
  "lease_expires_at" timestamp with time zone,
  "next_retry_at" timestamp with time zone,
  "safe_error_code" varchar(40) DEFAULT 'NONE' NOT NULL,
  "completed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_embedding_jobs_idem_idx"
  ON "knowledge_embedding_jobs" ("idempotency_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_embedding_jobs_poll_idx"
  ON "knowledge_embedding_jobs" ("job_status", "next_retry_at", "lease_expires_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "knowledge_index_versions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "version_tag" varchar(64) NOT NULL,
  "provider_name" varchar(40) NOT NULL,
  "model_id" varchar(80) NOT NULL,
  "config_version" varchar(64) NOT NULL,
  "dimensions" integer NOT NULL,
  "status" "knowledge_index_version_status" DEFAULT 'BUILDING' NOT NULL,
  "is_active" boolean DEFAULT false NOT NULL,
  "total_chunks" integer DEFAULT 0 NOT NULL,
  "embedded_chunks" integer DEFAULT 0 NOT NULL,
  "activated_at" timestamp with time zone,
  "rolled_back_from_tag" varchar(64),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_index_versions_tag_idx"
  ON "knowledge_index_versions" ("version_tag");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_index_versions_single_active_idx"
  ON "knowledge_index_versions" ("is_active") WHERE "is_active" = true;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "knowledge_usage_counters" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "usage_date_ist" varchar(10) NOT NULL,
  "usage_month_ist" varchar(7) NOT NULL,
  "provider_name" varchar(40) NOT NULL,
  "model_id" varchar(80) NOT NULL,
  "request_count" integer DEFAULT 0 NOT NULL,
  "embedded_character_count" integer DEFAULT 0 NOT NULL,
  "estimated_token_count" integer DEFAULT 0 NOT NULL,
  "estimated_cost_inr" numeric(10, 4) DEFAULT '0' NOT NULL,
  "budget_exhausted_count" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_usage_counters_day_model_idx"
  ON "knowledge_usage_counters" ("usage_date_ist", "provider_name", "model_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_usage_counters_month_idx"
  ON "knowledge_usage_counters" ("usage_month_ist");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "knowledge_retrieval_metrics" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "correlation_id" varchar(80) NOT NULL,
  "locale" "locale" NOT NULL,
  "outcome_code" varchar(40) NOT NULL,
  "retrieval_method" varchar(32) NOT NULL,
  "candidate_count" integer DEFAULT 0 NOT NULL,
  "selected_count" integer DEFAULT 0 NOT NULL,
  "latency_ms" integer DEFAULT 0 NOT NULL,
  "conflict_detected" boolean DEFAULT false NOT NULL,
  "recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_retrieval_metrics_time_idx"
  ON "knowledge_retrieval_metrics" ("recorded_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "knowledge_evaluation_cases" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "case_key" varchar(120) NOT NULL,
  "category" varchar(64) NOT NULL,
  "query_text" text NOT NULL,
  "query_locale" varchar(12) NOT NULL,
  "expected_outcome" varchar(40) NOT NULL,
  "expected_source_types_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "expected_url_prefixes_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "expect_refusal_or_privacy_block" boolean DEFAULT false NOT NULL,
  "notes" text NOT NULL,
  "related_speciality_slugs_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "knowledge_eval_cases_key_idx"
  ON "knowledge_eval_cases" ("case_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_eval_cases_cat_idx"
  ON "knowledge_eval_cases" ("category");
--> statement-breakpoint

-- Seed initial baseline index version and granular knowledge permissions cleanly (idempotent)
INSERT INTO "knowledge_index_versions" (
  "version_tag",
  "provider_name",
  "model_id",
  "config_version",
  "dimensions",
  "status",
  "is_active",
  "activated_at"
) VALUES (
  'kb-idx-v1',
  'disabled',
  'gemini-embedding-001',
  'cfg-v1',
  768,
  'ACTIVE',
  true,
  now()
) ON CONFLICT ("version_tag") DO NOTHING;
--> statement-breakpoint

INSERT INTO "permissions" ("code", "module_group", "description_en", "description_te", "requires_clinical_authority", "requires_legal_authority")
VALUES
  ('knowledge.read', 'operations_and_security', 'Inspect knowledge sources, indexing revisions, embedding usage counters, and retrieval evaluations.', 'విజ్ఞాన వనరులు, ఇండెక్సింగ్ స్థితి మరియు మూల్యాంకన నివేదికలను చూడండి.', false, false),
  ('knowledge.manage', 'operations_and_security', 'Trigger authorised knowledge re-indexing, job retries, and controlled index version transitions.', 'అధీకృత విజ్ఞాన రీ-ఇండెక్సింగ్ మరియు జాబ్ నిర్వహణ చర్యలు తీసుకోండి.', false, false)
ON CONFLICT ("code") DO NOTHING;
--> statement-breakpoint

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id"
FROM "roles" r
JOIN "permissions" p ON p."code" IN ('knowledge.read', 'knowledge.manage')
WHERE r."code" IN ('SUPER_ADMIN', 'HOSPITAL_ADMIN')
ON CONFLICT DO NOTHING;
--> statement-breakpoint

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id"
FROM "roles" r
JOIN "permissions" p ON p."code" = 'knowledge.read'
WHERE r."code" IN ('MEDICAL_REVIEWER', 'CONTENT_MANAGER', 'AUDITOR')
ON CONFLICT DO NOTHING;
