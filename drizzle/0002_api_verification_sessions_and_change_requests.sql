-- Elite Hospital, Tirupati — Patient Verification, Scoped Access Sessions,
-- Patient Change Requests, Reschedule Proposals & Distributed Rate Limiting (0002)
-- Depends on: 0001_appointment_operations_domain.sql

CREATE TYPE "verification_channel" AS ENUM ('sms', 'email', 'whatsapp');
--> statement-breakpoint
CREATE TYPE "verification_challenge_status" AS ENUM ('PENDING', 'VERIFIED', 'LOCKED', 'EXPIRED', 'REVOKED');
--> statement-breakpoint
CREATE TYPE "verification_delivery_state" AS ENUM ('NOT_SENT', 'PROVIDER_UNAVAILABLE', 'DISPATCHED', 'FAILED');
--> statement-breakpoint
CREATE TYPE "patient_change_request_type" AS ENUM ('CANCELLATION_REQUEST', 'RESCHEDULE_REQUEST');
--> statement-breakpoint
CREATE TYPE "patient_change_request_status" AS ENUM ('PENDING', 'APPROVED', 'DECLINED', 'WITHDRAWN', 'EXPIRED');
--> statement-breakpoint
CREATE TYPE "reschedule_proposal_status" AS ENUM ('PENDING_PATIENT_RESPONSE', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'SUPERSEDED');
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "patient_verification_challenges" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL REFERENCES "appointments"("id") ON DELETE CASCADE,
  "purpose" "appointment_access_token_purpose" NOT NULL,
  "channel" "verification_channel" NOT NULL,
  "protected_destination" varchar(120) NOT NULL,
  "code_digest" varchar(128) NOT NULL,
  "attempt_count" integer DEFAULT 0 NOT NULL,
  "max_attempts" integer DEFAULT 5 NOT NULL,
  "challenge_status" "verification_challenge_status" DEFAULT 'PENDING' NOT NULL,
  "delivery_state" "verification_delivery_state" DEFAULT 'NOT_SENT' NOT NULL,
  "correlation_id" varchar(80) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "last_attempt_at" timestamp with time zone,
  "expires_at" timestamp with time zone NOT NULL,
  "consumed_at" timestamp with time zone,
  "revoked_at" timestamp with time zone,
  CONSTRAINT "verification_challenges_attempts_chk" CHECK ("attempt_count" >= 0 AND "attempt_count" <= "max_attempts"),
  CONSTRAINT "verification_challenges_expiry_chk" CHECK ("expires_at" > "created_at")
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "verification_challenges_appt_status_idx"
  ON "patient_verification_challenges" ("appointment_id", "challenge_status", "created_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "patient_access_sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL REFERENCES "appointments"("id") ON DELETE CASCADE,
  "challenge_id" uuid REFERENCES "patient_verification_challenges"("id") ON DELETE SET NULL,
  "token_hash" varchar(128) NOT NULL UNIQUE,
  "permitted_operations" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "revoked_at" timestamp with time zone,
  "last_accessed_at" timestamp with time zone,
  CONSTRAINT "patient_access_sessions_expiry_chk" CHECK ("expires_at" > "created_at")
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "patient_access_sessions_appt_idx"
  ON "patient_access_sessions" ("appointment_id", "expires_at");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "patient_change_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL REFERENCES "appointments"("id") ON DELETE RESTRICT,
  "request_type" "patient_change_request_type" NOT NULL,
  "requested_alternative_date" date,
  "requested_alternative_session" "opd_session_preference",
  "status" "patient_change_request_status" DEFAULT 'PENDING' NOT NULL,
  "idempotency_key" varchar(128),
  "reviewed_by_staff_id" uuid REFERENCES "staff_users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "reviewed_at" timestamp with time zone,
  "resolved_at" timestamp with time zone,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "patient_change_requests_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "patient_change_requests_appt_status_idx"
  ON "patient_change_requests" ("appointment_id", "request_type", "status");
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "patient_change_requests_idempotency_idx"
  ON "patient_change_requests" ("appointment_id", "idempotency_key")
  WHERE "idempotency_key" IS NOT NULL;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "appointment_reschedule_proposals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL REFERENCES "appointments"("id") ON DELETE RESTRICT,
  "proposed_consultant_id" uuid NOT NULL REFERENCES "consultants"("id") ON DELETE RESTRICT,
  "allocation_mode" "allocation_mode" DEFAULT 'exact_slot' NOT NULL,
  "proposed_date" date NOT NULL,
  "proposed_session" "opd_session" NOT NULL,
  "proposed_start_at" timestamp with time zone NOT NULL,
  "proposed_end_at" timestamp with time zone NOT NULL,
  "status" "reschedule_proposal_status" DEFAULT 'PENDING_PATIENT_RESPONSE' NOT NULL,
  "proposed_by_staff_id" uuid REFERENCES "staff_users"("id") ON DELETE SET NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "patient_responded_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "reschedule_proposals_time_range_chk" CHECK ("proposed_end_at" > "proposed_start_at"),
  CONSTRAINT "reschedule_proposals_version_chk" CHECK ("version" >= 1)
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "reschedule_proposals_appt_status_idx"
  ON "appointment_reschedule_proposals" ("appointment_id", "status");
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "api_rate_limits" (
  "bucket_key" varchar(180) PRIMARY KEY NOT NULL,
  "hit_count" integer DEFAULT 1 NOT NULL,
  "window_expires_at" timestamp with time zone NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "api_rate_limits_expiry_idx"
  ON "api_rate_limits" ("window_expires_at");
