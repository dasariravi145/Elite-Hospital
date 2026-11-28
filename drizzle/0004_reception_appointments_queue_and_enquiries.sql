-- Prompt 15: Reception Operations, Queue Tokens, Internal Notes, Enquiry Responses & Staff Account FK Alignment

ALTER TYPE "appointment_request_source" ADD VALUE IF NOT EXISTS 'WEBSITE';
--> statement-breakpoint
ALTER TYPE "appointment_request_source" ADD VALUE IF NOT EXISTS 'RECEPTION';
--> statement-breakpoint
ALTER TYPE "appointment_request_source" ADD VALUE IF NOT EXISTS 'TELEPHONE';
--> statement-breakpoint
ALTER TYPE "appointment_request_source" ADD VALUE IF NOT EXISTS 'WALK_IN';
--> statement-breakpoint
ALTER TYPE "appointment_request_source" ADD VALUE IF NOT EXISTS 'APPROVED_ASSISTED_BOOKING';
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "appointment_operational_note_category" AS ENUM (
    'reception_contact_attempt',
    'scheduling_clarification',
    'alternative_session_requested',
    'patient_communication_recorded',
    'consultant_coordination'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "appointment_queue_status" AS ENUM (
    'CHECKED_IN',
    'CALLED',
    'COMPLETED',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "enquiry_response_channel" AS ENUM (
    'phone_call',
    'email',
    'sms',
    'whatsapp',
    'reception_desk'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

DO $$ BEGIN
  CREATE TYPE "enquiry_response_delivery_status" AS ENUM (
    'DRAFT',
    'RECORDED',
    'QUEUED',
    'DISPATCHED',
    'FAILED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint

-- Safely realign nullable staff FKs from legacy staff_users to canonical Prompt 14 staff_accounts
DO $$
DECLARE
  fk_record RECORD;
BEGIN
  FOR fk_record IN
    SELECT tc.table_name, tc.constraint_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.constraint_column_usage ccu
      ON ccu.constraint_name = tc.constraint_name
     AND ccu.constraint_schema = tc.constraint_schema
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_schema = 'public'
      AND tc.table_name IN (
        'appointments',
        'enquiries',
        'patient_change_requests',
        'appointment_reschedule_proposals'
      )
      AND ccu.table_name = 'staff_users'
  LOOP
    EXECUTE format(
      'ALTER TABLE %I DROP CONSTRAINT IF EXISTS %I',
      fk_record.table_name,
      fk_record.constraint_name
    );
  END LOOP;
END $$;
--> statement-breakpoint

UPDATE "appointments"
SET "reception_verified_by" = NULL
WHERE "reception_verified_by" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "staff_accounts" sa WHERE sa."id" = "appointments"."reception_verified_by"
  );
--> statement-breakpoint
ALTER TABLE "appointments"
  DROP CONSTRAINT IF EXISTS "appointments_reception_verified_by_staff_account_fk",
  ADD CONSTRAINT "appointments_reception_verified_by_staff_account_fk"
    FOREIGN KEY ("reception_verified_by") REFERENCES "staff_accounts"("id") ON DELETE SET NULL;
--> statement-breakpoint

UPDATE "enquiries"
SET "assigned_staff_id" = NULL
WHERE "assigned_staff_id" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "staff_accounts" sa WHERE sa."id" = "enquiries"."assigned_staff_id"
  );
--> statement-breakpoint
ALTER TABLE "enquiries"
  DROP CONSTRAINT IF EXISTS "enquiries_assigned_staff_id_staff_account_fk",
  ADD CONSTRAINT "enquiries_assigned_staff_id_staff_account_fk"
    FOREIGN KEY ("assigned_staff_id") REFERENCES "staff_accounts"("id") ON DELETE SET NULL;
--> statement-breakpoint

UPDATE "patient_change_requests"
SET "reviewed_by_staff_id" = NULL
WHERE "reviewed_by_staff_id" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "staff_accounts" sa WHERE sa."id" = "patient_change_requests"."reviewed_by_staff_id"
  );
--> statement-breakpoint
ALTER TABLE "patient_change_requests"
  DROP CONSTRAINT IF EXISTS "patient_change_requests_reviewed_by_staff_account_fk",
  ADD CONSTRAINT "patient_change_requests_reviewed_by_staff_account_fk"
    FOREIGN KEY ("reviewed_by_staff_id") REFERENCES "staff_accounts"("id") ON DELETE SET NULL;
--> statement-breakpoint

UPDATE "appointment_reschedule_proposals"
SET "proposed_by_staff_id" = NULL
WHERE "proposed_by_staff_id" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "staff_accounts" sa WHERE sa."id" = "appointment_reschedule_proposals"."proposed_by_staff_id"
  );
--> statement-breakpoint
ALTER TABLE "appointment_reschedule_proposals"
  DROP CONSTRAINT IF EXISTS "reschedule_proposals_proposed_by_staff_account_fk",
  ADD CONSTRAINT "reschedule_proposals_proposed_by_staff_account_fk"
    FOREIGN KEY ("proposed_by_staff_id") REFERENCES "staff_accounts"("id") ON DELETE SET NULL;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "appointment_operational_notes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL REFERENCES "appointments"("id") ON DELETE RESTRICT,
  "note_category" "appointment_operational_note_category" NOT NULL,
  "note_text" varchar(400) NOT NULL,
  "created_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appt_operational_notes_appt_created_idx"
  ON "appointment_operational_notes" ("appointment_id", "created_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "appointment_queue_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL REFERENCES "appointments"("id") ON DELETE RESTRICT,
  "queue_date_ist" date NOT NULL,
  "session_id" "opd_session" NOT NULL,
  "consultant_id" uuid REFERENCES "consultants"("id") ON DELETE SET NULL,
  "scope_key" varchar(80) NOT NULL,
  "queue_number" integer NOT NULL,
  "queue_status" "appointment_queue_status" DEFAULT 'CHECKED_IN' NOT NULL,
  "checked_in_at" timestamp with time zone DEFAULT now() NOT NULL,
  "checked_in_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "called_at" timestamp with time zone,
  "completed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "appt_queue_number_positive_chk" CHECK ("queue_number" >= 1),
  CONSTRAINT "appt_queue_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "appt_queue_active_appointment_unique_idx"
  ON "appointment_queue_entries" ("appointment_id")
  WHERE "queue_status" IN ('CHECKED_IN', 'CALLED');
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "appt_queue_date_scope_number_unique_idx"
  ON "appointment_queue_entries" ("queue_date_ist", "scope_key", "queue_number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "appt_queue_date_session_status_idx"
  ON "appointment_queue_entries" ("queue_date_ist", "session_id", "queue_status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "enquiry_responses" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "enquiry_id" uuid NOT NULL REFERENCES "enquiries"("id") ON DELETE RESTRICT,
  "response_channel" "enquiry_response_channel" NOT NULL,
  "response_summary" varchar(400) NOT NULL,
  "delivery_status" "enquiry_response_delivery_status" DEFAULT 'RECORDED' NOT NULL,
  "recorded_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "enquiry_responses_enquiry_created_idx"
  ON "enquiry_responses" ("enquiry_id", "created_at");
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "appointments_pref_date_status_created_idx"
  ON "appointments" ("preferred_date", "status", "created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "enquiries_category_status_created_idx"
  ON "enquiries" ("category", "status", "created_at");
