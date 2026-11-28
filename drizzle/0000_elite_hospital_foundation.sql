-- Elite Hospital, Tirupati — Initial Database Foundation Migration (0000)
-- Do NOT execute manually in application source generation phases.
-- Preserves Prompt 01 baseline tables, enums, and double-booking slot index.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS "vector";
--> statement-breakpoint

CREATE TYPE "verification_status" AS ENUM ('provisional', 'verified', 'pending_review');
--> statement-breakpoint
CREATE TYPE "publication_status" AS ENUM ('unpublished', 'published', 'archived');
--> statement-breakpoint
CREATE TYPE "consultation_type" AS ENUM ('in_person', 'follow_up', 'online');
--> statement-breakpoint
CREATE TYPE "locale" AS ENUM ('en', 'te');
--> statement-breakpoint
CREATE TYPE "opd_session" AS ENUM ('morning', 'evening');
--> statement-breakpoint
CREATE TYPE "appointment_status" AS ENUM ('pending', 'confirmed', 'rescheduled', 'cancelled', 'completed', 'no_show');
--> statement-breakpoint
CREATE TYPE "staff_role" AS ENUM ('super_admin', 'hospital_admin', 'reception_staff', 'content_editor');
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "specialities" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(80) NOT NULL UNIQUE,
  "name_en" varchar(140) NOT NULL,
  "name_te" varchar(180) NOT NULL,
  "summary_en" text NOT NULL,
  "summary_te" text NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL,
  "verification_status" "verification_status" DEFAULT 'provisional' NOT NULL,
  "source_reference" varchar(240) NOT NULL,
  "last_verified_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "consultants" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(100) NOT NULL UNIQUE,
  "full_name" varchar(160) NOT NULL,
  "approved_title" varchar(40),
  "designation_en" varchar(160),
  "designation_te" varchar(200),
  "qualifications" varchar(240) NOT NULL,
  "registration_number" varchar(80),
  "registration_authority" varchar(140),
  "registration_verified" boolean DEFAULT false NOT NULL,
  "speciality_id" uuid NOT NULL REFERENCES "specialities"("id") ON DELETE RESTRICT,
  "biography_en" text,
  "biography_te" text,
  "languages_spoken" jsonb NOT NULL,
  "portrait_asset_key" varchar(80),
  "consultation_fee_minor_units" integer,
  "fee_approved" boolean DEFAULT false NOT NULL,
  "display_order" integer DEFAULT 0 NOT NULL,
  "is_active" boolean DEFAULT false NOT NULL,
  "appointment_request_eligible" boolean DEFAULT false NOT NULL,
  "online_consultation_eligible" boolean DEFAULT false NOT NULL,
  "publication_status" "publication_status" DEFAULT 'unpublished' NOT NULL,
  "verification_status" "verification_status" DEFAULT 'pending_review' NOT NULL,
  "source_reference" varchar(240) NOT NULL,
  "last_verified_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "consultants_speciality_idx" ON "consultants" ("speciality_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "consultants_publication_idx" ON "consultants" ("publication_status", "verification_status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "consultant_schedules" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "consultant_id" uuid NOT NULL REFERENCES "consultants"("id") ON DELETE CASCADE,
  "day_of_week" integer NOT NULL,
  "session_id" "opd_session" NOT NULL,
  "consultation_type" "consultation_type" DEFAULT 'in_person' NOT NULL,
  "start_time" varchar(5) NOT NULL,
  "end_time" varchar(5) NOT NULL,
  "effective_start_date" date NOT NULL,
  "effective_end_date" date,
  "timezone" varchar(40) DEFAULT 'Asia/Kolkata' NOT NULL,
  "slot_duration_minutes" integer DEFAULT 15 NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "is_approved" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "consultant_schedule_unique_idx"
  ON "consultant_schedules" ("consultant_id", "day_of_week", "session_id", "start_time");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "consultant_schedule_exceptions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "consultant_id" uuid REFERENCES "consultants"("id") ON DELETE CASCADE,
  "exception_date" date NOT NULL,
  "kind" varchar(40) NOT NULL,
  "session_scope" varchar(16) DEFAULT 'all' NOT NULL,
  "override_start_time" varchar(5),
  "override_end_time" varchar(5),
  "reason_summary_en" varchar(200),
  "reason_summary_te" varchar(240),
  "is_active" boolean DEFAULT true NOT NULL,
  "is_approved" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "consultant_schedule_exceptions_date_idx"
  ON "consultant_schedule_exceptions" ("exception_date");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "appointment_slots" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "consultant_id" uuid NOT NULL REFERENCES "consultants"("id") ON DELETE CASCADE,
  "speciality_id" uuid NOT NULL REFERENCES "specialities"("id") ON DELETE RESTRICT,
  "slot_date" date NOT NULL,
  "session_id" "opd_session" NOT NULL,
  "start_time" varchar(5) NOT NULL,
  "end_time" varchar(5) NOT NULL,
  "is_blocked" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "appointment_slots_consultant_time_unique_idx"
  ON "appointment_slots" ("consultant_id", "slot_date", "start_time");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointment_slots_date_speciality_idx"
  ON "appointment_slots" ("slot_date", "speciality_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "staff_users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "email" varchar(160) NOT NULL UNIQUE,
  "display_name" varchar(120) NOT NULL,
  "role" "staff_role" DEFAULT 'reception_staff' NOT NULL,
  "password_hash" text NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "last_login_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "consent_records" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "consent_version" varchar(32) NOT NULL,
  "privacy_policy_accepted" boolean NOT NULL,
  "appointment_contact_consent" boolean NOT NULL,
  "preferred_language" "locale" DEFAULT 'en' NOT NULL,
  "ip_hash" varchar(128),
  "captured_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "appointments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "reference_code" varchar(24) NOT NULL UNIQUE,
  "speciality_id" uuid NOT NULL REFERENCES "specialities"("id") ON DELETE RESTRICT,
  "consultant_id" uuid REFERENCES "consultants"("id") ON DELETE SET NULL,
  "slot_id" uuid REFERENCES "appointment_slots"("id") ON DELETE SET NULL,
  "consent_record_id" uuid NOT NULL REFERENCES "consent_records"("id") ON DELETE RESTRICT,
  "appointment_date" date NOT NULL,
  "appointment_session" "opd_session" NOT NULL,
  "scheduled_time" varchar(5),
  "status" "appointment_status" DEFAULT 'pending' NOT NULL,
  "patient_full_name" varchar(120) NOT NULL,
  "patient_phone_e164" varchar(20) NOT NULL,
  "patient_phone_last4" varchar(4) NOT NULL,
  "patient_email" varchar(160),
  "patient_age" integer,
  "visit_reason_summary" varchar(300),
  "preferred_language" "locale" DEFAULT 'en' NOT NULL,
  "notification_channel" varchar(24) DEFAULT 'whatsapp' NOT NULL,
  "allow_whatsapp_updates" boolean DEFAULT false NOT NULL,
  "allow_email_updates" boolean DEFAULT false NOT NULL,
  "reception_verified_by" uuid REFERENCES "staff_users"("id") ON DELETE SET NULL,
  "confirmed_at" timestamp with time zone,
  "check_in_at" timestamp with time zone,
  "retention_expires_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "appointments_active_slot_unique_idx"
  ON "appointments" ("slot_id")
  WHERE "status" IN ('pending', 'confirmed', 'rescheduled') AND "slot_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointments_date_status_idx"
  ON "appointments" ("appointment_date", "status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointments_lookup_idx"
  ON "appointments" ("reference_code", "patient_phone_last4");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "appointment_status_history" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL REFERENCES "appointments"("id") ON DELETE CASCADE,
  "previous_status" "appointment_status",
  "new_status" "appointment_status" NOT NULL,
  "actor_staff_id" uuid REFERENCES "staff_users"("id") ON DELETE SET NULL,
  "note" varchar(400),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appointment_history_appt_idx"
  ON "appointment_status_history" ("appointment_id");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "knowledge_documents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(120) NOT NULL UNIQUE,
  "title_en" varchar(200) NOT NULL,
  "title_te" varchar(240),
  "content_en" text NOT NULL,
  "content_te" text,
  "category" varchar(64) NOT NULL,
  "source_reference" varchar(240) NOT NULL,
  "verification_status" "verification_status" DEFAULT 'pending_review' NOT NULL,
  "is_approved_for_assistant" boolean DEFAULT false NOT NULL,
  "embedding" vector(768),
  "last_verified_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "knowledge_docs_approved_idx"
  ON "knowledge_documents" ("is_approved_for_assistant");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "media_assets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "asset_key" varchar(80) NOT NULL UNIQUE,
  "category" varchar(64) NOT NULL,
  "object_key" varchar(255),
  "alt_en" varchar(240) NOT NULL,
  "alt_te" varchar(280) NOT NULL,
  "width" integer NOT NULL,
  "height" integer NOT NULL,
  "ownership_and_license" text NOT NULL,
  "consent_status" varchar(32) NOT NULL,
  "verification_status" "verification_status" DEFAULT 'pending_review' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "notification_outbox" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "idempotency_key" varchar(120) NOT NULL UNIQUE,
  "event_type" varchar(80) NOT NULL,
  "channel" varchar(32) NOT NULL,
  "payload" jsonb NOT NULL,
  "status" varchar(32) DEFAULT 'queued' NOT NULL,
  "attempt_count" integer DEFAULT 0 NOT NULL,
  "next_retry_at" timestamp with time zone,
  "last_error" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "dispatched_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notification_outbox_status_idx"
  ON "notification_outbox" ("status", "next_retry_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "actor_user_id" uuid REFERENCES "staff_users"("id") ON DELETE SET NULL,
  "actor_role" varchar(40) NOT NULL,
  "action" varchar(100) NOT NULL,
  "resource_type" varchar(64) NOT NULL,
  "resource_id" varchar(80),
  "outcome" varchar(24) NOT NULL,
  "redacted_metadata" jsonb NOT NULL,
  "ip_hash" varchar(128),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_logs_created_idx" ON "audit_logs" ("created_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "chatbot_usage_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "session_id_hash" varchar(128) NOT NULL,
  "locale" "locale" NOT NULL,
  "intent" varchar(64) NOT NULL,
  "resolution_mode" varchar(32) NOT NULL,
  "token_count_estimate" integer DEFAULT 0 NOT NULL,
  "latency_ms" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
