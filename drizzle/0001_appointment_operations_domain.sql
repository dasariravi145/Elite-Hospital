-- Elite Hospital, Tirupati — Appointment Operations, Allocations, Privacy, Enquiries & Audit Migration (0001)
-- Depends on: 0000_elite_hospital_foundation.sql
-- Non-destructive evolution: preserves existing tables/rows, evolves columns cleanly, adds relational invariants
-- and btree_gist overlap exclusion constraints for double-booking protection.

CREATE EXTENSION IF NOT EXISTS "btree_gist";
--> statement-breakpoint

CREATE TYPE "approval_status" AS ENUM ('draft', 'pending_review', 'approved', 'rejected');
--> statement-breakpoint
CREATE TYPE "opd_session_preference" AS ENUM ('MORNING', 'EVENING', 'ANY_APPROVED_SESSION');
--> statement-breakpoint
CREATE TYPE "appointment_lifecycle_status" AS ENUM (
  'REQUESTED',
  'UNDER_REVIEW',
  'RESCHEDULE_PROPOSED',
  'CONFIRMED',
  'CHECKED_IN',
  'COMPLETED',
  'CANCELLED',
  'DECLINED',
  'NO_SHOW',
  'EXPIRED'
);
--> statement-breakpoint
CREATE TYPE "appointment_request_source" AS ENUM ('public_web', 'reception_desk', 'telephone_enquiry');
--> statement-breakpoint
CREATE TYPE "allocation_status" AS ENUM ('ACTIVE', 'RELEASED');
--> statement-breakpoint
CREATE TYPE "allocation_mode" AS ENUM ('exact_slot', 'session_capacity');
--> statement-breakpoint
CREATE TYPE "schedule_exception_type" AS ENUM (
  'unavailable',
  'leave',
  'modified_schedule',
  'additional_approved_session',
  'temporary_closure'
);
--> statement-breakpoint
CREATE TYPE "hospital_closure_scope" AS ENUM ('opd_only', 'speciality_only', 'complete_hospital_notice');
--> statement-breakpoint
CREATE TYPE "actor_type" AS ENUM ('patient', 'reception_staff', 'administrator', 'system');
--> statement-breakpoint
CREATE TYPE "appointment_access_token_purpose" AS ENUM (
  'status_lookup',
  'reschedule_response',
  'cancel_verification'
);
--> statement-breakpoint
CREATE TYPE "idempotency_processing_status" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'FAILED');
--> statement-breakpoint
CREATE TYPE "enquiry_category" AS ENUM (
  'general_hospital_information',
  'consultation_information',
  'admission_information',
  'insurance_and_billing',
  'health_checkup_information',
  'online_consultation_information',
  'recruitment_information',
  'other_non_medical'
);
--> statement-breakpoint
CREATE TYPE "enquiry_status" AS ENUM ('RECEIVED', 'UNDER_REVIEW', 'RESPONDED', 'CLOSED', 'SPAM');
--> statement-breakpoint
CREATE TYPE "legal_document_type" AS ENUM ('privacy-policy', 'terms-and-conditions', 'accessibility');
--> statement-breakpoint
CREATE TYPE "processing_purpose" AS ENUM (
  'appointment_request',
  'general_enquiry',
  'appointment_communications',
  'optional_marketing'
);
--> statement-breakpoint
CREATE TYPE "acknowledgement_type" AS ENUM (
  'notice_acknowledgement',
  'explicit_consent',
  'communication_opt_in'
);
--> statement-breakpoint
CREATE TYPE "consent_state" AS ENUM ('ACKNOWLEDGED', 'GRANTED', 'DECLINED', 'WITHDRAWN');
--> statement-breakpoint
CREATE TYPE "outbox_delivery_status" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'DEAD_LETTER');
--> statement-breakpoint
CREATE TYPE "audit_outcome" AS ENUM ('success', 'denied', 'error');
--> statement-breakpoint

-- 1. Hospital Settings & Reference Content Tables
CREATE TABLE IF NOT EXISTS "hospital_settings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "hospital_key" varchar(64) NOT NULL UNIQUE,
  "hospital_name" varchar(160) NOT NULL,
  "telugu_name" varchar(200) NOT NULL,
  "tagline_en" varchar(200) NOT NULL,
  "tagline_te" varchar(240) NOT NULL,
  "approved_address_en" text NOT NULL,
  "approved_address_te" text NOT NULL,
  "general_telephone_display" varchar(32) NOT NULL,
  "general_telephone_e164" varchar(20) NOT NULL,
  "scheduling_timezone" varchar(48) DEFAULT 'Asia/Kolkata' NOT NULL,
  "general_opening_info_en" text NOT NULL,
  "general_opening_info_te" text NOT NULL,
  "general_opd_info_en" text NOT NULL,
  "general_opd_info_te" text NOT NULL,
  "appointment_requests_enabled" boolean DEFAULT false NOT NULL,
  "online_consultation_enabled" boolean DEFAULT false NOT NULL,
  "emergency_department_24h_verified" boolean DEFAULT false NOT NULL,
  "emergency_verification_note" text NOT NULL,
  "booking_window_days" integer DEFAULT 30 NOT NULL,
  "booking_configuration" jsonb NOT NULL,
  "verification_status" "verification_status" DEFAULT 'provisional' NOT NULL,
  "source_reference" varchar(240) NOT NULL,
  "last_verified_at" timestamp with time zone,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "hospital_settings_booking_window_chk" CHECK ("booking_window_days" BETWEEN 1 AND 180),
  CONSTRAINT "hospital_settings_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint

ALTER TABLE "specialities"
  ADD COLUMN IF NOT EXISTS "publication_status" "publication_status" DEFAULT 'unpublished' NOT NULL,
  ADD COLUMN IF NOT EXISTS "appointment_request_eligible" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT true NOT NULL,
  ADD COLUMN IF NOT EXISTS "version" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE "specialities"
  DROP CONSTRAINT IF EXISTS "specialities_display_order_chk",
  ADD CONSTRAINT "specialities_display_order_chk" CHECK ("display_order" >= 0),
  DROP CONSTRAINT IF EXISTS "specialities_version_chk",
  ADD CONSTRAINT "specialities_version_chk" CHECK ("version" >= 1);
--> statement-breakpoint

ALTER TABLE "consultants"
  ADD COLUMN IF NOT EXISTS "fee_currency" varchar(3) DEFAULT 'INR' NOT NULL,
  ADD COLUMN IF NOT EXISTS "consultation_types" jsonb DEFAULT '["in_person"]'::jsonb NOT NULL,
  ADD COLUMN IF NOT EXISTS "version" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE "consultants"
  DROP CONSTRAINT IF EXISTS "consultants_fee_non_negative_chk",
  ADD CONSTRAINT "consultants_fee_non_negative_chk" CHECK ("consultation_fee_minor_units" IS NULL OR "consultation_fee_minor_units" >= 0),
  DROP CONSTRAINT IF EXISTS "consultants_display_order_chk",
  ADD CONSTRAINT "consultants_display_order_chk" CHECK ("display_order" >= 0),
  DROP CONSTRAINT IF EXISTS "consultants_version_chk",
  ADD CONSTRAINT "consultants_version_chk" CHECK ("version" >= 1);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "consultant_specialities" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "consultant_id" uuid NOT NULL REFERENCES "consultants"("id") ON DELETE RESTRICT,
  "speciality_id" uuid NOT NULL REFERENCES "specialities"("id") ON DELETE RESTRICT,
  "is_primary" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "consultant_specialities_pair_unique_idx"
  ON "consultant_specialities" ("consultant_id", "speciality_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultant_specialities_speciality_idx"
  ON "consultant_specialities" ("speciality_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "consultant_qualifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "consultant_id" uuid NOT NULL REFERENCES "consultants"("id") ON DELETE RESTRICT,
  "degree_name" varchar(120) NOT NULL,
  "institution" varchar(200),
  "completion_year" integer,
  "training_note_en" text,
  "training_note_te" text,
  "approved_for_public" boolean DEFAULT false NOT NULL,
  "verification_status" "verification_status" DEFAULT 'pending_review' NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "consultant_qualifications_year_chk" CHECK ("completion_year" IS NULL OR "completion_year" BETWEEN 1950 AND 2100)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultant_qualifications_consultant_idx"
  ON "consultant_qualifications" ("consultant_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "treatments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(100) NOT NULL UNIQUE,
  "name_en" varchar(160) NOT NULL,
  "name_te" varchar(200) NOT NULL,
  "short_description_en" text NOT NULL,
  "short_description_te" text NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "publication_status" "publication_status" DEFAULT 'unpublished' NOT NULL,
  "verification_status" "verification_status" DEFAULT 'provisional' NOT NULL,
  "source_reference" varchar(240) NOT NULL,
  "last_reviewed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "treatments_display_order_chk" CHECK ("display_order" >= 0)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "treatment_specialities" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "treatment_id" uuid NOT NULL REFERENCES "treatments"("id") ON DELETE RESTRICT,
  "speciality_id" uuid NOT NULL REFERENCES "specialities"("id") ON DELETE RESTRICT,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "treatment_specialities_pair_unique_idx"
  ON "treatment_specialities" ("treatment_id", "speciality_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "consultant_treatments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "consultant_id" uuid NOT NULL REFERENCES "consultants"("id") ON DELETE RESTRICT,
  "treatment_id" uuid NOT NULL REFERENCES "treatments"("id") ON DELETE RESTRICT,
  "approved_for_public" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "consultant_treatments_pair_unique_idx"
  ON "consultant_treatments" ("consultant_id", "treatment_id");
--> statement-breakpoint

ALTER TABLE "consultant_schedules"
  ADD COLUMN IF NOT EXISTS "approved_capacity" integer,
  ADD COLUMN IF NOT EXISTS "appointment_request_eligible" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "approval_status" "approval_status" DEFAULT 'pending_review' NOT NULL,
  ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  ADD COLUMN IF NOT EXISTS "version" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE "consultant_schedules"
  DROP CONSTRAINT IF EXISTS "consultant_schedules_dow_chk",
  ADD CONSTRAINT "consultant_schedules_dow_chk" CHECK ("day_of_week" BETWEEN 1 AND 6),
  DROP CONSTRAINT IF EXISTS "consultant_schedules_time_order_chk",
  ADD CONSTRAINT "consultant_schedules_time_order_chk" CHECK ("start_time" < "end_time"),
  DROP CONSTRAINT IF EXISTS "consultant_schedules_effective_dates_chk",
  ADD CONSTRAINT "consultant_schedules_effective_dates_chk" CHECK ("effective_end_date" IS NULL OR "effective_end_date" >= "effective_start_date"),
  DROP CONSTRAINT IF EXISTS "consultant_schedules_capacity_chk",
  ADD CONSTRAINT "consultant_schedules_capacity_chk" CHECK ("approved_capacity" IS NULL OR "approved_capacity" >= 0),
  DROP CONSTRAINT IF EXISTS "consultant_schedules_slot_duration_chk",
  ADD CONSTRAINT "consultant_schedules_slot_duration_chk" CHECK ("slot_duration_minutes" > 0),
  DROP CONSTRAINT IF EXISTS "consultant_schedules_version_chk",
  ADD CONSTRAINT "consultant_schedules_version_chk" CHECK ("version" >= 1);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultant_schedules_lookup_idx"
  ON "consultant_schedules" ("consultant_id", "day_of_week", "is_active", "approval_status");
--> statement-breakpoint

ALTER TABLE "consultant_schedule_exceptions"
  ADD COLUMN IF NOT EXISTS "exception_type" "schedule_exception_type" DEFAULT 'unavailable' NOT NULL,
  ADD COLUMN IF NOT EXISTS "replacement_capacity" integer,
  ADD COLUMN IF NOT EXISTS "internal_reason" text,
  ADD COLUMN IF NOT EXISTS "approval_status" "approval_status" DEFAULT 'pending_review' NOT NULL,
  ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "consultant_schedule_exceptions"
  DROP CONSTRAINT IF EXISTS "schedule_exceptions_time_order_chk",
  ADD CONSTRAINT "schedule_exceptions_time_order_chk" CHECK ("override_start_time" IS NULL OR "override_end_time" IS NULL OR "override_start_time" < "override_end_time"),
  DROP CONSTRAINT IF EXISTS "schedule_exceptions_capacity_chk",
  ADD CONSTRAINT "schedule_exceptions_capacity_chk" CHECK ("replacement_capacity" IS NULL OR "replacement_capacity" >= 0);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultant_schedule_exceptions_consultant_date_idx"
  ON "consultant_schedule_exceptions" ("consultant_id", "exception_date");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "hospital_closures" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "closure_date" date NOT NULL,
  "service_scope" "hospital_closure_scope" DEFAULT 'opd_only' NOT NULL,
  "speciality_id" uuid REFERENCES "specialities"("id") ON DELETE RESTRICT,
  "session_id" "opd_session",
  "public_info_en" text,
  "public_info_te" text,
  "internal_reason" text,
  "approval_status" "approval_status" DEFAULT 'pending_review' NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hospital_closures_date_scope_idx"
  ON "hospital_closures" ("closure_date", "service_scope", "approval_status");
--> statement-breakpoint

-- 2. Minimal Patient Contact, Legal Versioning & Privacy Tables
CREATE TABLE IF NOT EXISTS "patients" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "full_name" varchar(120) NOT NULL,
  "phone_e164" varchar(20) NOT NULL,
  "phone_last4" varchar(4) NOT NULL,
  "email" varchar(160),
  "preferred_language" "locale" DEFAULT 'en' NOT NULL,
  "is_represented_patient" boolean DEFAULT false NOT NULL,
  "representative_name" varchar(120),
  "representative_relationship" varchar(40),
  "retention_expires_at" timestamp with time zone,
  "anonymized_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "patients_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "patients_phone_idx" ON "patients" ("phone_e164");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "legal_document_versions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "document_type" "legal_document_type" NOT NULL,
  "version_tag" varchar(40) NOT NULL,
  "approval_status" "approval_status" DEFAULT 'draft' NOT NULL,
  "content_checksum" varchar(64) NOT NULL,
  "effective_at" timestamp with time zone,
  "approved_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "legal_doc_versions_type_tag_unique_idx"
  ON "legal_document_versions" ("document_type", "version_tag");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "privacy_acknowledgements" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "patient_id" uuid REFERENCES "patients"("id") ON DELETE SET NULL,
  "enquiry_reference_id" uuid,
  "legal_document_version_id" uuid NOT NULL REFERENCES "legal_document_versions"("id") ON DELETE RESTRICT,
  "processing_purpose" "processing_purpose" NOT NULL,
  "acknowledgement_type" "acknowledgement_type" NOT NULL,
  "consent_state" "consent_state" NOT NULL,
  "language" "locale" DEFAULT 'en' NOT NULL,
  "recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
  "withdrawn_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "privacy_ack_patient_idx" ON "privacy_acknowledgements" ("patient_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "privacy_ack_legal_version_idx"
  ON "privacy_acknowledgements" ("legal_document_version_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "communication_preferences" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "patient_id" uuid NOT NULL UNIQUE REFERENCES "patients"("id") ON DELETE CASCADE,
  "allow_phone_calls" boolean DEFAULT true NOT NULL,
  "allow_sms" boolean DEFAULT false NOT NULL,
  "allow_email" boolean DEFAULT false NOT NULL,
  "allow_whatsapp_transactional" boolean DEFAULT false NOT NULL,
  "allow_marketing_communications" boolean DEFAULT false NOT NULL,
  "preferred_language" "locale" DEFAULT 'en' NOT NULL,
  "consent_version" varchar(40) NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "comm_prefs_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint

-- 3. Non-Destructive Evolution of Appointments, Status History, Allocations, Tokens & Idempotency
DROP INDEX IF EXISTS "appointments_active_slot_unique_idx";
--> statement-breakpoint

ALTER TABLE "appointments"
  ALTER COLUMN "consent_record_id" DROP NOT NULL,
  ALTER COLUMN "appointment_date" DROP NOT NULL,
  ALTER COLUMN "appointment_session" DROP NOT NULL,
  ALTER COLUMN "patient_full_name" DROP NOT NULL,
  ALTER COLUMN "patient_phone_e164" DROP NOT NULL,
  ALTER COLUMN "patient_phone_last4" DROP NOT NULL;
--> statement-breakpoint

ALTER TABLE "appointments"
  ADD COLUMN IF NOT EXISTS "patient_id" uuid REFERENCES "patients"("id") ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS "requested_consultant_id" uuid REFERENCES "consultants"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "assigned_consultant_id" uuid REFERENCES "consultants"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "consultation_type" "consultation_type" DEFAULT 'in_person' NOT NULL,
  ADD COLUMN IF NOT EXISTS "request_source" "appointment_request_source" DEFAULT 'public_web' NOT NULL,
  ADD COLUMN IF NOT EXISTS "preferred_date" date,
  ADD COLUMN IF NOT EXISTS "preferred_session" "opd_session_preference",
  ADD COLUMN IF NOT EXISTS "confirmed_start_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "confirmed_end_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "privacy_acknowledgement_id" uuid REFERENCES "privacy_acknowledgements"("id") ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS "patient_facing_message_en" varchar(400),
  ADD COLUMN IF NOT EXISTS "patient_facing_message_te" varchar(500),
  ADD COLUMN IF NOT EXISTS "cancelled_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "completed_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "version" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint

-- Safely evolve "status" enum into canonical Prompt 10 lifecycle values without dropping data
ALTER TABLE "appointments"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "appointment_lifecycle_status"
  USING (
    CASE "status"::text
      WHEN 'confirmed' THEN 'CONFIRMED'::"appointment_lifecycle_status"
      WHEN 'rescheduled' THEN 'RESCHEDULE_PROPOSED'::"appointment_lifecycle_status"
      WHEN 'cancelled' THEN 'CANCELLED'::"appointment_lifecycle_status"
      WHEN 'completed' THEN 'COMPLETED'::"appointment_lifecycle_status"
      WHEN 'no_show' THEN 'NO_SHOW'::"appointment_lifecycle_status"
      ELSE 'REQUESTED'::"appointment_lifecycle_status"
    END
  ),
  ALTER COLUMN "status" SET DEFAULT 'REQUESTED';
--> statement-breakpoint

UPDATE "appointments"
SET
  "preferred_date" = COALESCE("preferred_date", "appointment_date"),
  "preferred_session" = COALESCE(
    "preferred_session",
    CASE "appointment_session"::text
      WHEN 'morning' THEN 'MORNING'::"opd_session_preference"
      ELSE 'EVENING'::"opd_session_preference"
    END
  ),
  "requested_consultant_id" = COALESCE("requested_consultant_id", "consultant_id")
WHERE "preferred_date" IS NULL OR "preferred_session" IS NULL;
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "appointments_active_slot_unique_idx"
  ON "appointments" ("slot_id")
  WHERE "status" IN ('REQUESTED', 'UNDER_REVIEW', 'RESCHEDULE_PROPOSED', 'CONFIRMED', 'CHECKED_IN') AND "slot_id" IS NOT NULL;
--> statement-breakpoint

ALTER TABLE "appointments"
  DROP CONSTRAINT IF EXISTS "appointments_confirmed_range_chk",
  ADD CONSTRAINT "appointments_confirmed_range_chk" CHECK ("confirmed_end_at" IS NULL OR ("confirmed_start_at" IS NOT NULL AND "confirmed_end_at" > "confirmed_start_at")),
  DROP CONSTRAINT IF EXISTS "appointments_version_chk",
  ADD CONSTRAINT "appointments_version_chk" CHECK ("version" >= 1);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "appointments_status_pref_date_idx"
  ON "appointments" ("status", "preferred_date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointments_consultant_confirmed_start_idx"
  ON "appointments" ("assigned_consultant_id", "confirmed_start_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointments_speciality_status_idx"
  ON "appointments" ("speciality_id", "status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointments_patient_created_idx"
  ON "appointments" ("patient_id", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointments_created_at_idx" ON "appointments" ("created_at");
--> statement-breakpoint

ALTER TABLE "appointment_status_history"
  DROP CONSTRAINT IF EXISTS "appointment_status_history_appointment_id_fkey",
  ADD CONSTRAINT "appointment_status_history_appointment_id_fkey"
    FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT;
--> statement-breakpoint

ALTER TABLE "appointment_status_history"
  ALTER COLUMN "previous_status" TYPE "appointment_lifecycle_status"
  USING (
    CASE "previous_status"::text
      WHEN 'confirmed' THEN 'CONFIRMED'::"appointment_lifecycle_status"
      WHEN 'rescheduled' THEN 'RESCHEDULE_PROPOSED'::"appointment_lifecycle_status"
      WHEN 'cancelled' THEN 'CANCELLED'::"appointment_lifecycle_status"
      WHEN 'completed' THEN 'COMPLETED'::"appointment_lifecycle_status"
      WHEN 'no_show' THEN 'NO_SHOW'::"appointment_lifecycle_status"
      WHEN 'pending' THEN 'REQUESTED'::"appointment_lifecycle_status"
      ELSE NULL
    END
  ),
  ALTER COLUMN "new_status" TYPE "appointment_lifecycle_status"
  USING (
    CASE "new_status"::text
      WHEN 'confirmed' THEN 'CONFIRMED'::"appointment_lifecycle_status"
      WHEN 'rescheduled' THEN 'RESCHEDULE_PROPOSED'::"appointment_lifecycle_status"
      WHEN 'cancelled' THEN 'CANCELLED'::"appointment_lifecycle_status"
      WHEN 'completed' THEN 'COMPLETED'::"appointment_lifecycle_status"
      WHEN 'no_show' THEN 'NO_SHOW'::"appointment_lifecycle_status"
      ELSE 'REQUESTED'::"appointment_lifecycle_status"
    END
  );
--> statement-breakpoint

ALTER TABLE "appointment_status_history"
  ADD COLUMN IF NOT EXISTS "actor_type" "actor_type" DEFAULT 'system' NOT NULL,
  ADD COLUMN IF NOT EXISTS "actor_id" uuid,
  ADD COLUMN IF NOT EXISTS "reason_code" varchar(80),
  ADD COLUMN IF NOT EXISTS "patient_facing_message_en" varchar(400),
  ADD COLUMN IF NOT EXISTS "patient_facing_message_te" varchar(500),
  ADD COLUMN IF NOT EXISTS "correlation_id" varchar(80) DEFAULT 'legacy' NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointment_history_appt_created_idx"
  ON "appointment_status_history" ("appointment_id", "created_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "appointment_schedule_allocations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL REFERENCES "appointments"("id") ON DELETE RESTRICT,
  "consultant_id" uuid NOT NULL REFERENCES "consultants"("id") ON DELETE RESTRICT,
  "allocation_mode" "allocation_mode" DEFAULT 'session_capacity' NOT NULL,
  "slot_date" date NOT NULL,
  "session_id" "opd_session" NOT NULL,
  "confirmed_start_at" timestamp with time zone NOT NULL,
  "confirmed_end_at" timestamp with time zone NOT NULL,
  "allocation_status" "allocation_status" DEFAULT 'ACTIVE' NOT NULL,
  "capacity_resource_ref" varchar(120),
  "approved_capacity_snapshot" integer,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "released_at" timestamp with time zone,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "allocations_valid_time_range_chk" CHECK ("confirmed_end_at" > "confirmed_start_at"),
  CONSTRAINT "allocations_capacity_snapshot_chk" CHECK ("approved_capacity_snapshot" IS NULL OR "approved_capacity_snapshot" >= 0),
  CONSTRAINT "allocations_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "allocations_active_appointment_unique_idx"
  ON "appointment_schedule_allocations" ("appointment_id")
  WHERE "allocation_status" = 'ACTIVE';
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "allocations_active_exact_slot_unique_idx"
  ON "appointment_schedule_allocations" ("consultant_id", "confirmed_start_at", "confirmed_end_at")
  WHERE "allocation_status" = 'ACTIVE' AND "allocation_mode" = 'exact_slot';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "allocations_consultant_date_session_idx"
  ON "appointment_schedule_allocations" ("consultant_id", "slot_date", "session_id", "allocation_status");
--> statement-breakpoint

-- PostgreSQL range exclusion guard preventing overlapping confirmed exact-slot bookings per consultant
ALTER TABLE "appointment_schedule_allocations"
  DROP CONSTRAINT IF EXISTS "allocations_no_overlapping_exact_slot_excl",
  ADD CONSTRAINT "allocations_no_overlapping_exact_slot_excl"
  EXCLUDE USING gist (
    "consultant_id" WITH =,
    tstzrange("confirmed_start_at", "confirmed_end_at", '[)') WITH &&
  )
  WHERE ("allocation_status" = 'ACTIVE' AND "allocation_mode" = 'exact_slot');
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "appointment_access_tokens" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL REFERENCES "appointments"("id") ON DELETE CASCADE,
  "purpose" "appointment_access_token_purpose" NOT NULL,
  "token_hash" varchar(128) NOT NULL UNIQUE,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "revoked_at" timestamp with time zone,
  "consumed_at" timestamp with time zone,
  CONSTRAINT "appointment_access_tokens_expiry_chk" CHECK ("expires_at" > "created_at")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointment_access_tokens_appt_idx"
  ON "appointment_access_tokens" ("appointment_id", "purpose");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "appointment_idempotency_keys" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "operation_scope" varchar(64) NOT NULL,
  "idempotency_key" varchar(128) NOT NULL,
  "request_fingerprint" varchar(128) NOT NULL,
  "appointment_id" uuid REFERENCES "appointments"("id") ON DELETE SET NULL,
  "processing_status" "idempotency_processing_status" DEFAULT 'IN_PROGRESS' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  CONSTRAINT "idempotency_expiry_chk" CHECK ("expires_at" > "created_at")
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "idempotency_scope_key_unique_idx"
  ON "appointment_idempotency_keys" ("operation_scope", "idempotency_key");
--> statement-breakpoint

-- 4. General Enquiries, Outbox Extensions & Append-Oriented Audit Events
CREATE TABLE IF NOT EXISTS "enquiries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "reference_code" varchar(24) NOT NULL UNIQUE,
  "contact_name" varchar(120) NOT NULL,
  "phone_e164" varchar(20) NOT NULL,
  "email" varchar(160),
  "category" "enquiry_category" NOT NULL,
  "message_body" varchar(400),
  "preferred_language" "locale" DEFAULT 'en' NOT NULL,
  "privacy_acknowledgement_id" uuid NOT NULL REFERENCES "privacy_acknowledgements"("id") ON DELETE RESTRICT,
  "status" "enquiry_status" DEFAULT 'RECEIVED' NOT NULL,
  "assigned_staff_id" uuid REFERENCES "staff_users"("id") ON DELETE SET NULL,
  "retention_expires_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "enquiries_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "enquiries_status_created_idx" ON "enquiries" ("status", "created_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "enquiry_status_history" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "enquiry_id" uuid NOT NULL REFERENCES "enquiries"("id") ON DELETE RESTRICT,
  "previous_status" "enquiry_status",
  "new_status" "enquiry_status" NOT NULL,
  "actor_type" "actor_type" NOT NULL,
  "actor_id" uuid,
  "reason_code" text,
  "correlation_id" varchar(80) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "enquiry_history_enquiry_idx"
  ON "enquiry_status_history" ("enquiry_id", "created_at");
--> statement-breakpoint

ALTER TABLE "notification_outbox"
  ADD COLUMN IF NOT EXISTS "aggregate_type" varchar(48) DEFAULT 'appointment' NOT NULL,
  ADD COLUMN IF NOT EXISTS "aggregate_id" uuid,
  ADD COLUMN IF NOT EXISTS "event_version" integer DEFAULT 1 NOT NULL,
  ADD COLUMN IF NOT EXISTS "correlation_id" varchar(80) DEFAULT 'legacy' NOT NULL,
  ADD COLUMN IF NOT EXISTS "delivery_status" "outbox_delivery_status" DEFAULT 'PENDING' NOT NULL,
  ADD COLUMN IF NOT EXISTS "max_attempts" integer DEFAULT 5 NOT NULL,
  ADD COLUMN IF NOT EXISTS "sanitized_error_code" varchar(64),
  ADD COLUMN IF NOT EXISTS "processed_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "notification_outbox"
  DROP CONSTRAINT IF EXISTS "notification_outbox_attempt_count_chk",
  ADD CONSTRAINT "notification_outbox_attempt_count_chk" CHECK ("attempt_count" >= 0),
  DROP CONSTRAINT IF EXISTS "notification_outbox_max_attempts_chk",
  ADD CONSTRAINT "notification_outbox_max_attempts_chk" CHECK ("max_attempts" > 0);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notification_outbox_delivery_retry_idx"
  ON "notification_outbox" ("delivery_status", "next_retry_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "audit_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "actor_type" "actor_type" NOT NULL,
  "actor_id" uuid,
  "action" varchar(100) NOT NULL,
  "resource_type" varchar(64) NOT NULL,
  "resource_id" varchar(80),
  "correlation_id" varchar(80) NOT NULL,
  "sanitized_change_metadata" jsonb NOT NULL,
  "outcome" "audit_outcome" NOT NULL,
  "ip_hash" varchar(128),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_events_resource_idx" ON "audit_events" ("resource_type", "resource_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_events_created_idx" ON "audit_events" ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_events_correlation_idx" ON "audit_events" ("correlation_id");
--> statement-breakpoint

-- Operational runtime DB role hardening guidance (execute manually during DB provisioning):
-- GRANT INSERT, SELECT ON TABLE audit_events, appointment_status_history, enquiry_status_history TO app_runtime_role;
-- REVOKE UPDATE, DELETE ON TABLE audit_events, appointment_status_history, enquiry_status_history FROM app_runtime_role;
