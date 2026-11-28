-- Elite Hospital Prompt 17 Migration: Enterprise CMS, Media Governance, Clinical/Legal Review & Knowledge Publication

DO $$ BEGIN
  CREATE TYPE "cms_content_lifecycle_status" AS ENUM (
    'DRAFT', 'PENDING_REVIEW', 'CHANGES_REQUESTED', 'APPROVED',
    'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "cms_approval_decision" AS ENUM ('APPROVE', 'REJECT', 'CHANGES_REQUESTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint

ALTER TYPE "legal_document_type" ADD VALUE IF NOT EXISTS 'appointment-request-terms';
ALTER TYPE "legal_document_type" ADD VALUE IF NOT EXISTS 'communication-preferences';
ALTER TYPE "legal_document_type" ADD VALUE IF NOT EXISTS 'cookie-information';
ALTER TYPE "legal_document_type" ADD VALUE IF NOT EXISTS 'medical-disclaimer';
--> statement-breakpoint

ALTER TABLE "managed_media_assets"
  ADD COLUMN IF NOT EXISTS "sha256_checksum" varchar(64),
  ADD COLUMN IF NOT EXISTS "caption_en" varchar(400),
  ADD COLUMN IF NOT EXISTS "caption_te" varchar(450),
  ADD COLUMN IF NOT EXISTS "is_identifiable_patient_present" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "archived_at" timestamp with time zone;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_content_pages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "page_key" varchar(80) NOT NULL,
  "slug" varchar(140) NOT NULL,
  "title_en" varchar(240) NOT NULL,
  "title_te" varchar(280) NOT NULL,
  "summary_en" text,
  "summary_te" text,
  "status" "cms_content_lifecycle_status" DEFAULT 'DRAFT' NOT NULL,
  "requires_clinical_review" boolean DEFAULT false NOT NULL,
  "clinical_review_status" varchar(24) DEFAULT 'not_required' NOT NULL,
  "clinical_reviewed_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "clinical_reviewed_at" timestamp with time zone,
  "translation_status" varchar(24) DEFAULT 'complete' NOT NULL,
  "draft_blocks_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "published_blocks_json" jsonb,
  "draft_payload_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "published_payload_json" jsonb,
  "scheduled_publish_at" timestamp with time zone,
  "published_at" timestamp with time zone,
  "reverification_due_at" timestamp with time zone,
  "last_edited_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "last_approved_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "current_revision_number" integer DEFAULT 1 NOT NULL,
  "knowledge_eligible" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "cms_content_pages_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cms_content_pages_key_unique_idx" ON "cms_content_pages" ("page_key");
CREATE INDEX IF NOT EXISTS "cms_content_pages_status_idx" ON "cms_content_pages" ("status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_content_revisions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "entity_type" varchar(48) NOT NULL,
  "entity_id" uuid NOT NULL,
  "revision_number" integer NOT NULL,
  "author_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "change_summary" varchar(300) NOT NULL,
  "snapshot_payload_json" jsonb NOT NULL,
  "review_status" varchar(32) NOT NULL,
  "publication_status" "cms_content_lifecycle_status" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cms_revisions_entity_rev_unique_idx"
  ON "cms_content_revisions" ("entity_type", "entity_id", "revision_number");
CREATE INDEX IF NOT EXISTS "cms_revisions_entity_created_idx"
  ON "cms_content_revisions" ("entity_type", "entity_id", "created_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_content_approvals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "entity_type" varchar(48) NOT NULL,
  "entity_id" uuid NOT NULL,
  "revision_number" integer NOT NULL,
  "approval_kind" varchar(32) NOT NULL,
  "reviewer_staff_id" uuid NOT NULL REFERENCES "staff_accounts"("id") ON DELETE RESTRICT,
  "decision" "cms_approval_decision" NOT NULL,
  "review_notes" varchar(600),
  "reverification_due_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cms_approvals_entity_idx"
  ON "cms_content_approvals" ("entity_type", "entity_id", "created_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_hospital_facts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "fact_key" varchar(80) NOT NULL,
  "category" varchar(40) NOT NULL,
  "label_en" varchar(160) NOT NULL,
  "label_te" varchar(200) NOT NULL,
  "value_en" text NOT NULL,
  "value_te" text NOT NULL,
  "source_reference" varchar(240) NOT NULL,
  "verification_status" "verification_status" DEFAULT 'provisional' NOT NULL,
  "verified_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "verified_at" timestamp with time zone,
  "reverification_due_at" timestamp with time zone,
  "is_publicly_visible" boolean DEFAULT false NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cms_hospital_facts_key_unique_idx" ON "cms_hospital_facts" ("fact_key");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_treatments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(120) NOT NULL,
  "name_en" varchar(200) NOT NULL,
  "name_te" varchar(240) NOT NULL,
  "summary_en" text NOT NULL,
  "summary_te" text NOT NULL,
  "consultation_info_en" text,
  "consultation_info_te" text,
  "related_speciality_slugs_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "related_consultant_ids_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "illustrative_media_asset_key" varchar(120),
  "faqs_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "clinical_review_status" varchar(24) DEFAULT 'pending' NOT NULL,
  "reviewed_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "last_reviewed_at" timestamp with time zone,
  "reverification_due_at" timestamp with time zone,
  "status" "cms_content_lifecycle_status" DEFAULT 'DRAFT' NOT NULL,
  "seo_title_en" varchar(200),
  "seo_title_te" varchar(240),
  "seo_description_en" varchar(400),
  "seo_description_te" varchar(500),
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cms_treatments_slug_unique_idx" ON "cms_treatments" ("slug");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_hospital_facilities" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(120) NOT NULL,
  "category" varchar(48) NOT NULL,
  "name_en" varchar(200) NOT NULL,
  "name_te" varchar(240) NOT NULL,
  "description_en" text NOT NULL,
  "description_te" text NOT NULL,
  "media_asset_key" varchar(120),
  "display_order" integer DEFAULT 100 NOT NULL,
  "verification_status" "verification_status" DEFAULT 'provisional' NOT NULL,
  "verified_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "status" "cms_content_lifecycle_status" DEFAULT 'DRAFT' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cms_hospital_facilities_slug_unique_idx" ON "cms_hospital_facilities" ("slug");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_gallery_albums" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(120) NOT NULL,
  "title_en" varchar(200) NOT NULL,
  "title_te" varchar(240) NOT NULL,
  "description_en" text,
  "description_te" text,
  "cover_media_asset_key" varchar(120),
  "status" "cms_content_lifecycle_status" DEFAULT 'DRAFT' NOT NULL,
  "display_order" integer DEFAULT 100 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cms_gallery_albums_slug_unique_idx" ON "cms_gallery_albums" ("slug");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_gallery_album_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "album_id" uuid NOT NULL REFERENCES "cms_gallery_albums"("id") ON DELETE CASCADE,
  "media_asset_key" varchar(120) NOT NULL,
  "caption_en" varchar(300),
  "caption_te" varchar(350),
  "alt_en" varchar(240) NOT NULL,
  "alt_te" varchar(280) NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cms_gallery_items_album_idx" ON "cms_gallery_album_items" ("album_id", "display_order");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_health_articles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(140) NOT NULL,
  "title_en" varchar(240) NOT NULL,
  "title_te" varchar(280) NOT NULL,
  "summary_en" text NOT NULL,
  "summary_te" text NOT NULL,
  "topic_category" varchar(64) NOT NULL,
  "sections_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "related_speciality_slugs_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "related_treatment_slugs_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "featured_media_asset_key" varchar(120),
  "author_display_name" varchar(160),
  "author_role" varchar(120),
  "medical_reviewer_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "medical_reviewer_public_name" varchar(160),
  "source_references_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "clinical_review_status" varchar(24) DEFAULT 'pending_review' NOT NULL,
  "clinical_reviewed_at" timestamp with time zone,
  "reverification_due_at" timestamp with time zone,
  "status" "cms_content_lifecycle_status" DEFAULT 'DRAFT' NOT NULL,
  "scheduled_publish_at" timestamp with time zone,
  "published_at" timestamp with time zone,
  "seo_title_en" varchar(200),
  "seo_title_te" varchar(240),
  "seo_description_en" varchar(400),
  "seo_description_te" varchar(500),
  "estimated_reading_minutes" integer DEFAULT 4 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cms_health_articles_slug_unique_idx" ON "cms_health_articles" ("slug");
CREATE INDEX IF NOT EXISTS "cms_health_articles_status_idx" ON "cms_health_articles" ("status", "clinical_review_status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_hospital_announcements" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "title_en" varchar(200) NOT NULL,
  "title_te" varchar(240) NOT NULL,
  "message_en" text NOT NULL,
  "message_te" text NOT NULL,
  "category" varchar(48) NOT NULL,
  "applicable_pages_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "starts_at" timestamp with time zone DEFAULT now() NOT NULL,
  "expires_at" timestamp with time zone,
  "priority" integer DEFAULT 10 NOT NULL,
  "status" "cms_content_lifecycle_status" DEFAULT 'DRAFT' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cms_announcements_active_idx" ON "cms_hospital_announcements" ("status", "starts_at", "expires_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_faqs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "category_slug" varchar(64) NOT NULL,
  "related_page_path" varchar(140) NOT NULL,
  "question_en" varchar(400) NOT NULL,
  "question_te" varchar(500) NOT NULL,
  "answer_en" text NOT NULL,
  "answer_te" text NOT NULL,
  "display_order" integer DEFAULT 100 NOT NULL,
  "clinical_review_required" boolean DEFAULT false NOT NULL,
  "clinical_review_approved" boolean DEFAULT false NOT NULL,
  "reviewed_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "last_reviewed_at" timestamp with time zone,
  "knowledge_eligible" boolean DEFAULT true NOT NULL,
  "status" "cms_content_lifecycle_status" DEFAULT 'DRAFT' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cms_faqs_cat_status_idx" ON "cms_faqs" ("category_slug", "status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_patient_experiences" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "display_name_or_initials" varchar(120) NOT NULL,
  "excerpt_en" text NOT NULL,
  "excerpt_te" text NOT NULL,
  "source_label" varchar(120) NOT NULL,
  "original_review_date_iso" varchar(24),
  "consent_approved" boolean DEFAULT false NOT NULL,
  "is_snapshot_metric_only" boolean DEFAULT false NOT NULL,
  "verification_status" "verification_status" DEFAULT 'pending_review' NOT NULL,
  "display_order" integer DEFAULT 100 NOT NULL,
  "status" "cms_content_lifecycle_status" DEFAULT 'DRAFT' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_career_openings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(120) NOT NULL,
  "title_en" varchar(200) NOT NULL,
  "title_te" varchar(240) NOT NULL,
  "department_en" varchar(160) NOT NULL,
  "department_te" varchar(200) NOT NULL,
  "employment_type" varchar(32) NOT NULL,
  "location_en" varchar(160) NOT NULL,
  "location_te" varchar(200) NOT NULL,
  "description_en" text NOT NULL,
  "description_te" text NOT NULL,
  "qualification_requirements_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "experience_requirements_en" varchar(240),
  "experience_requirements_te" varchar(280),
  "application_instructions_en" text NOT NULL,
  "application_instructions_te" text NOT NULL,
  "opens_at_iso" varchar(24),
  "closes_at_iso" varchar(24),
  "vacancy_status" varchar(24) DEFAULT 'open' NOT NULL,
  "status" "cms_content_lifecycle_status" DEFAULT 'DRAFT' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cms_career_openings_slug_unique_idx" ON "cms_career_openings" ("slug");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_legal_documents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "legal_document_version_id" uuid NOT NULL REFERENCES "legal_document_versions"("id") ON DELETE RESTRICT,
  "document_type" varchar(64) NOT NULL,
  "version_tag" varchar(40) NOT NULL,
  "title_en" varchar(240) NOT NULL,
  "title_te" varchar(280) NOT NULL,
  "subtitle_en" text NOT NULL,
  "subtitle_te" text NOT NULL,
  "sections_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "legal_review_status" varchar(24) DEFAULT 'draft' NOT NULL,
  "reviewed_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "approved_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "effective_at" timestamp with time zone,
  "status" "cms_content_lifecycle_status" DEFAULT 'DRAFT' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cms_legal_docs_version_fk_unique_idx" ON "cms_legal_documents" ("legal_document_version_id");
CREATE INDEX IF NOT EXISTS "cms_legal_docs_type_status_idx" ON "cms_legal_documents" ("document_type", "status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_seo_metadata" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "route_path" varchar(160) NOT NULL,
  "page_title_en" varchar(200) NOT NULL,
  "page_title_te" varchar(240) NOT NULL,
  "meta_description_en" varchar(400) NOT NULL,
  "meta_description_te" varchar(500) NOT NULL,
  "canonical_url" varchar(260),
  "og_title_en" varchar(200),
  "og_title_te" varchar(240),
  "og_description_en" varchar(400),
  "og_description_te" varchar(500),
  "og_image_asset_key" varchar(120),
  "indexable" boolean DEFAULT true NOT NULL,
  "include_in_sitemap" boolean DEFAULT true NOT NULL,
  "structured_data_config_json" jsonb,
  "status" "cms_content_lifecycle_status" DEFAULT 'DRAFT' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cms_seo_metadata_path_unique_idx" ON "cms_seo_metadata" ("route_path");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "cms_redirects" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "source_path" varchar(180) NOT NULL,
  "destination_path" varchar(180) NOT NULL,
  "status_code" integer DEFAULT 301 NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cms_redirects_source_unique_idx" ON "cms_redirects" ("source_path");
--> statement-breakpoint

-- Seed Prompt 17 Legal Reviewer role, CMS permissions, and initial provisional supplied hospital facts cleanly
INSERT INTO "roles" ("code", "name_en", "name_te", "description_en", "description_te", "is_system_role", "is_approved_for_use", "mfa_required")
VALUES
  (
    'LEGAL_REVIEWER',
    'Authorised Legal Reviewer',
    'చట్టపరమైన సమీక్ష అధికారి',
    'Reviews and approves legal, privacy policy, terms, and consent wording prior to publication.',
    'గోప్యతా విధానం, నిబంధనలు మరియు చట్టపరమైన పత్రాలను సమీక్షించి ఆమోదిస్తారు.',
    true,
    true,
    true
  )
ON CONFLICT ("code") DO NOTHING;
--> statement-breakpoint

INSERT INTO "permissions" ("code", "module_group", "description_en", "description_te", "requires_clinical_authority", "requires_legal_authority")
VALUES
  ('media.manage', 'website_content', 'Register, annotate, replace, and archive approved hospital and consultant media assets.', 'ఆసుపత్రి మరియు వైద్యుల మీడియా ఆస్తుల మెటాడేటాను నిర్వహించండి.', false, false),
  ('seo.manage', 'website_content', 'Edit approved public page SEO titles, meta descriptions, canonical rules, and safe redirects.', 'అనుమతించబడిన పేజీ SEO మెటాడేటా మరియు రీడైరెక్ట్ నియమాలను నిర్వహించండి.', false, false),
  ('facts.verify', 'clinical_and_legal_governance', 'Verify and certify central hospital operational facts before public display.', 'ప్రధాన ఆసుపత్రి వాస్తవ వివరాలను ప్రచురణకు ముందు ధృవీకరించండి.', false, false)
ON CONFLICT ("code") DO NOTHING;
--> statement-breakpoint

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id"
FROM "roles" r
JOIN "permissions" p ON (
  (r."code" = 'LEGAL_REVIEWER' AND p."code" IN ('content.read', 'legal_content.review', 'legal_content.publish', 'audit.read'))
  OR (r."code" = 'CONTENT_MANAGER' AND p."code" IN ('media.manage', 'seo.manage'))
  OR (r."code" = 'HOSPITAL_ADMIN' AND p."code" IN ('media.manage', 'seo.manage', 'facts.verify'))
  OR (r."code" = 'MEDICAL_REVIEWER' AND p."code" = 'facts.verify')
)
ON CONFLICT ("role_id", "permission_id") DO NOTHING;
--> statement-breakpoint

INSERT INTO "cms_hospital_facts" ("fact_key", "category", "label_en", "label_te", "value_en", "value_te", "source_reference", "verification_status", "is_publicly_visible")
VALUES
  ('hospital_total_beds', 'capacity', 'Total Hospital Beds', 'మొత్తం ఆసుపత్రి పడకలు', '100 beds (directory-supplied provisional count)', '100 పడకలు (తాత్కాలిక సమాచారం)', 'Initial hospital intake brief', 'provisional', true),
  ('hospital_icu_beds', 'capacity', 'ICU Beds', 'ఐసియు పడకలు', '10 ICU beds (directory-supplied provisional count)', '10 ఐసియు పడకలు (తాత్కాలిక సమాచారం)', 'Initial hospital intake brief', 'provisional', true),
  ('hospital_xray_facility', 'facilities', 'X-Ray Facility', 'ఎక్స్-రే సౌకర్యం', 'In-house X-ray facility (requires management verification)', 'ఆసుపత్రి లోపల ఎక్స్-రే సౌకర్యం', 'Initial hospital intake brief', 'provisional', true),
  ('hospital_pharmacy_facility', 'facilities', 'Pharmacy Facility', 'ఫార్మసీ సౌకర్యం', 'In-house pharmacy facility (requires management verification)', 'ఆసుపత్రి ఫార్మసీ సౌకర్యం', 'Initial hospital intake brief', 'provisional', true)
ON CONFLICT ("fact_key") DO NOTHING;
