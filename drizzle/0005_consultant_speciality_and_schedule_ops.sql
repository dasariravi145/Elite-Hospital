-- Prompt 16: Enterprise Consultant Governance, Specialities, Schedules, Leave, Capacity & Conflict Tasks

DO $$ BEGIN
  CREATE TYPE "consultant_operational_status" AS ENUM (
    'ACTIVE',
    'TEMPORARILY_UNAVAILABLE',
    'INACTIVE',
    'ARCHIVED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "consultant_registration_verification_state" AS ENUM (
    'UNVERIFIED',
    'PENDING_REVIEW',
    'VERIFIED',
    'REJECTED',
    'REVERIFICATION_REQUIRED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "consultant_profile_workflow_status" AS ENUM (
    'DRAFT',
    'PENDING_REVIEW',
    'APPROVED',
    'PUBLISHED',
    'UNPUBLISHED',
    'ARCHIVED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "consultant_scheduling_mode" AS ENUM (
    'session_based',
    'exact_slot'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "consultant_leave_status" AS ENUM (
    'REQUESTED',
    'APPROVED',
    'DECLINED',
    'WITHDRAWN',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "consultant_leave_reason_category" AS ENUM (
    'planned_leave',
    'conference_cme',
    'administrative_duty',
    'emergency_personal',
    'other_non_clinical'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "schedule_conflict_type" AS ENUM (
    'LEAVE_AFFECTING_APPOINTMENTS',
    'SCHEDULE_CHANGE_AFFECTING_ALLOCATIONS',
    'CAPACITY_REDUCTION_BELOW_ALLOCATIONS',
    'OVERLAPPING_SCHEDULES',
    'CONFLICTING_EXCEPTIONS',
    'CONSULTANT_DEACTIVATION_WITH_BOOKINGS',
    'SPECIALITY_CHANGE_WITH_PENDING_REQUESTS'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "schedule_conflict_resolution_status" AS ENUM (
    'OPEN',
    'IN_REVIEW',
    'RESOLVED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

ALTER TABLE "consultants"
  ADD COLUMN IF NOT EXISTS "operational_status" "consultant_operational_status" DEFAULT 'INACTIVE' NOT NULL,
  ADD COLUMN IF NOT EXISTS "registration_verification_state" "consultant_registration_verification_state" DEFAULT 'UNVERIFIED' NOT NULL,
  ADD COLUMN IF NOT EXISTS "registration_verification_source" varchar(200),
  ADD COLUMN IF NOT EXISTS "registration_verified_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "registration_internal_notes" text,
  ADD COLUMN IF NOT EXISTS "registration_reverification_due_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "registration_display_approved" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "profile_workflow_status" "consultant_profile_workflow_status" DEFAULT 'DRAFT' NOT NULL,
  ADD COLUMN IF NOT EXISTS "scheduling_mode" "consultant_scheduling_mode" DEFAULT 'session_based' NOT NULL,
  ADD COLUMN IF NOT EXISTS "verified_years_of_experience" integer,
  ADD COLUMN IF NOT EXISTS "clinical_interests_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  ADD COLUMN IF NOT EXISTS "portrait_alt_en" varchar(240),
  ADD COLUMN IF NOT EXISTS "portrait_alt_te" varchar(280),
  ADD COLUMN IF NOT EXISTS "portrait_consent_approved" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "general_consultation_schedule_en" varchar(300),
  ADD COLUMN IF NOT EXISTS "general_consultation_schedule_te" varchar(360),
  ADD COLUMN IF NOT EXISTS "seo_title_en" varchar(200),
  ADD COLUMN IF NOT EXISTS "seo_title_te" varchar(240),
  ADD COLUMN IF NOT EXISTS "seo_description_en" text,
  ADD COLUMN IF NOT EXISTS "seo_description_te" text,
  ADD COLUMN IF NOT EXISTS "approved_public_snapshot" jsonb,
  ADD COLUMN IF NOT EXISTS "last_published_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "last_published_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL;
--> statement-breakpoint

UPDATE "consultants"
SET
  "operational_status" = CASE WHEN "is_active" THEN 'ACTIVE'::"consultant_operational_status" ELSE 'INACTIVE'::"consultant_operational_status" END,
  "registration_verification_state" = CASE
    WHEN "registration_verified" OR "verification_status" = 'verified' THEN 'VERIFIED'::"consultant_registration_verification_state"
    WHEN "verification_status" = 'pending_review' THEN 'PENDING_REVIEW'::"consultant_registration_verification_state"
    ELSE 'UNVERIFIED'::"consultant_registration_verification_state"
  END,
  "profile_workflow_status" = CASE
    WHEN "publication_status" = 'published' THEN 'PUBLISHED'::"consultant_profile_workflow_status"
    WHEN "publication_status" = 'archived' THEN 'ARCHIVED'::"consultant_profile_workflow_status"
    ELSE 'DRAFT'::"consultant_profile_workflow_status"
  END;
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "consultants_operational_status_idx"
  ON "consultants" ("operational_status", "profile_workflow_status");
--> statement-breakpoint

ALTER TABLE "consultant_specialities"
  ADD COLUMN IF NOT EXISTS "relationship_status" varchar(24) DEFAULT 'ACTIVE' NOT NULL,
  ADD COLUMN IF NOT EXISTS "verification_status" "verification_status" DEFAULT 'pending_review' NOT NULL,
  ADD COLUMN IF NOT EXISTS "effective_start_date" date,
  ADD COLUMN IF NOT EXISTS "effective_end_date" date;
--> statement-breakpoint

ALTER TABLE "consultant_qualifications"
  ADD COLUMN IF NOT EXISTS "verified_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "verified_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "consultant_consultation_fees" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "consultant_id" uuid NOT NULL REFERENCES "consultants"("id") ON DELETE CASCADE,
  "consultation_type" "consultation_type" NOT NULL,
  "amount_minor_units" integer NOT NULL,
  "currency" varchar(3) DEFAULT 'INR' NOT NULL,
  "effective_start_date" date NOT NULL,
  "effective_end_date" date,
  "approval_status" "approval_status" DEFAULT 'pending_review' NOT NULL,
  "approved_for_public" boolean DEFAULT false NOT NULL,
  "approved_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "approved_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "consultant_fees_positive_chk" CHECK ("amount_minor_units" > 0),
  CONSTRAINT "consultant_fees_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultant_fees_consultant_type_idx"
  ON "consultant_consultation_fees" ("consultant_id", "consultation_type", "approval_status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "consultant_leave_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "consultant_id" uuid NOT NULL REFERENCES "consultants"("id") ON DELETE RESTRICT,
  "submitted_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "leave_start_date" date NOT NULL,
  "leave_end_date" date NOT NULL,
  "is_full_day" boolean DEFAULT true NOT NULL,
  "start_time" varchar(5),
  "end_time" varchar(5),
  "reason_category" "consultant_leave_reason_category" DEFAULT 'planned_leave' NOT NULL,
  "status" "consultant_leave_status" DEFAULT 'REQUESTED' NOT NULL,
  "reviewed_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "reviewed_at" timestamp with time zone,
  "operational_impact_snapshot" jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "consultant_leave_date_order_chk" CHECK ("leave_end_date" >= "leave_start_date"),
  CONSTRAINT "consultant_leave_time_order_chk" CHECK ("start_time" IS NULL OR "end_time" IS NULL OR "start_time" < "end_time"),
  CONSTRAINT "consultant_leave_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultant_leave_requests_consultant_date_idx"
  ON "consultant_leave_requests" ("consultant_id", "leave_start_date", "leave_end_date", "status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "consultation_capacity_rules" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "consultant_id" uuid NOT NULL REFERENCES "consultants"("id") ON DELETE CASCADE,
  "consultation_type" "consultation_type" DEFAULT 'in_person' NOT NULL,
  "session_id" "opd_session" NOT NULL,
  "specific_date" date,
  "scheduling_mode" "consultant_scheduling_mode" DEFAULT 'session_based' NOT NULL,
  "max_confirmed_appointments" integer NOT NULL,
  "slot_duration_minutes" integer,
  "effective_start_date" date NOT NULL,
  "effective_end_date" date,
  "approval_status" "approval_status" DEFAULT 'approved' NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "capacity_max_positive_chk" CHECK ("max_confirmed_appointments" > 0),
  CONSTRAINT "capacity_slot_duration_positive_chk" CHECK ("slot_duration_minutes" IS NULL OR "slot_duration_minutes" > 0),
  CONSTRAINT "capacity_rules_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultation_capacity_rules_lookup_idx"
  ON "consultation_capacity_rules" ("consultant_id", "session_id", "specific_date", "is_active");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "consultant_profile_change_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "consultant_id" uuid NOT NULL REFERENCES "consultants"("id") ON DELETE CASCADE,
  "submitted_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "requested_changes_summary" jsonb NOT NULL,
  "status" "approval_status" DEFAULT 'pending_review' NOT NULL,
  "reviewed_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "reviewed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultant_profile_requests_idx"
  ON "consultant_profile_change_requests" ("consultant_id", "status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "speciality_governance_profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "speciality_id" uuid NOT NULL UNIQUE REFERENCES "specialities"("id") ON DELETE CASCADE,
  "headline_en" varchar(240),
  "headline_te" varchar(280),
  "introduction_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "approved_services_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "faqs_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "hero_image_asset_id" varchar(100),
  "seo_title_en" varchar(200),
  "seo_title_te" varchar(240),
  "seo_description_en" varchar(400),
  "seo_description_te" varchar(500),
  "medical_review_status" varchar(32) DEFAULT 'pending_medical_review' NOT NULL,
  "reviewed_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "last_reviewed_at" timestamp with time zone,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "schedule_conflict_tasks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "conflict_type" "schedule_conflict_type" NOT NULL,
  "consultant_id" uuid REFERENCES "consultants"("id") ON DELETE SET NULL,
  "speciality_id" uuid REFERENCES "specialities"("id") ON DELETE SET NULL,
  "conflict_date" date NOT NULL,
  "affected_appointment_count" integer DEFAULT 0 NOT NULL,
  "affected_appointment_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "source_entity_type" varchar(48) NOT NULL,
  "source_entity_id" uuid,
  "resolution_status" "schedule_conflict_resolution_status" DEFAULT 'OPEN' NOT NULL,
  "resolved_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "resolved_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "schedule_conflict_count_non_negative_chk" CHECK ("affected_appointment_count" >= 0),
  CONSTRAINT "schedule_conflict_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "schedule_conflict_tasks_status_date_idx"
  ON "schedule_conflict_tasks" ("resolution_status", "conflict_date");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "managed_media_assets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "asset_key" varchar(100) NOT NULL,
  "object_key" varchar(240),
  "category" varchar(64) DEFAULT 'doctor_portrait' NOT NULL,
  "mime_type" varchar(64) NOT NULL,
  "byte_size" integer NOT NULL,
  "width" integer NOT NULL,
  "height" integer NOT NULL,
  "alt_en" varchar(240) NOT NULL,
  "alt_te" varchar(280) NOT NULL,
  "provenance" varchar(240) NOT NULL,
  "consent_approved" boolean DEFAULT false NOT NULL,
  "publication_eligible" boolean DEFAULT false NOT NULL,
  "storage_provider_status" varchar(32) DEFAULT 'storage_unavailable' NOT NULL,
  "created_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "managed_media_bytes_positive_chk" CHECK ("byte_size" > 0),
  CONSTRAINT "managed_media_dims_positive_chk" CHECK ("width" > 0 AND "height" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "managed_media_assets_key_unique_idx"
  ON "managed_media_assets" ("asset_key");
--> statement-breakpoint

-- Seed Prompt 16 RBAC Role & Granular Permissions
INSERT INTO "roles" ("code", "name_en", "name_te", "description_en", "description_te", "is_system_role", "is_approved_for_use", "mfa_required")
VALUES
  (
    'MEDICAL_REVIEWER',
    'Authorised Medical Reviewer',
    'వైద్య సమీక్ష అధికారి',
    'Reviews consultant qualifications, medical registrations, and clinical claims within hospital governance authority.',
    'వైద్యుల అర్హతలు, రిజిస్ట్రేషన్ మరియు వైద్య సమాచార ఖచ్చితత్వాన్ని సమీక్షిస్తారు.',
    true,
    true,
    true
  )
ON CONFLICT ("code") DO NOTHING;
--> statement-breakpoint

INSERT INTO "permissions" ("code", "module_group", "description_en", "description_te", "requires_clinical_authority", "requires_legal_authority")
VALUES
  ('consultants.verify', 'clinical_and_legal_governance', 'Perform formal verification of consultant qualifications and medical registration evidence.', 'వైద్యుల అర్హతలు మరియు వైద్య రిజిస్ట్రేషన్ పత్రాలను ధృవీకరించండి.', true, false),
  ('consultants.request_profile_update', 'consultants_and_schedules', 'Submit own consultant profile change requests for authorised hospital review.', 'స్వంత ప్రొఫైల్ మార్పు అభ్యర్థనలను సమీక్ష కోసం పంపండి.', false, false),
  ('schedules.request_leave', 'consultants_and_schedules', 'Submit own consultant leave requests for administrative operational approval.', 'స్వంత సెలవు అభ్యర్థనలను ఆమోదం కోసం పంపండి.', false, false),
  ('schedules.review_leave', 'consultants_and_schedules', 'Review consultant leave requests and evaluate scheduling conflict impact.', 'వైద్యుల సెలవు అభ్యర్థనలను సమీక్షించి ప్రభావాన్ని తనిఖీ చేయండి.', false, false)
ON CONFLICT ("code") DO NOTHING;
--> statement-breakpoint

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id"
FROM "roles" r
JOIN "permissions" p ON (
  (r."code" = 'HOSPITAL_ADMIN' AND p."code" = 'schedules.review_leave')
  OR (r."code" = 'CONSULTANT' AND p."code" IN ('consultants.request_profile_update', 'schedules.request_leave'))
  OR (r."code" = 'MEDICAL_REVIEWER' AND p."code" IN ('consultants.read', 'consultants.verify', 'content.read', 'medical_content.review', 'schedules.read'))
)
ON CONFLICT ("role_id", "permission_id") DO NOTHING;
--> statement-breakpoint

-- Tighten CONSULTANT permissions away from unrestricted schedules.manage cleanly
DELETE FROM "role_permissions" rp
USING "roles" r, "permissions" p
WHERE rp."role_id" = r."id"
  AND rp."permission_id" = p."id"
  AND r."code" = 'CONSULTANT'
  AND p."code" = 'schedules.manage';
