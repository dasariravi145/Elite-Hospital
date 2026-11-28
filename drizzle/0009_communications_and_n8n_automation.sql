-- Prompt 21: Enterprise n8n Automation, Appointment Notifications, Reminders,
-- Delivery Tracking, Suppresssion Governance, and Communication Cost Controls.

DO $$ BEGIN
  CREATE TYPE "public"."notification_lifecycle_status" AS ENUM (
    'PENDING',
    'SCHEDULED',
    'PROCESSING',
    'PROVIDER_ACCEPTED',
    'DELIVERED',
    'FAILED',
    'RETRY_SCHEDULED',
    'DELIVERY_UNKNOWN',
    'SUPPRESSED',
    'CANCELLED',
    'EXPIRED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."communication_channel_type" AS ENUM (
    'whatsapp',
    'email',
    'sms',
    'internal_staff'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."communication_purpose" AS ENUM (
    'appointment_request_received',
    'appointment_confirmed',
    'appointment_reminder',
    'appointment_reschedule_proposal',
    'appointment_rescheduled',
    'appointment_cancelled_or_declined',
    'appointment_verification_otp',
    'enquiry_received',
    'staff_operational_alert',
    'communication_failure_alert'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."template_approval_status" AS ENUM (
    'DRAFT',
    'APPROVED',
    'DISABLED',
    'RETIRED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."reminder_job_status" AS ENUM (
    'SCHEDULED',
    'PROCESSING',
    'TRIGGERED',
    'CANCELLED',
    'SKIPPED',
    'EXPIRED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."suppression_reason" AS ENUM (
    'patient_opt_out',
    'hard_bounce',
    'spam_complaint',
    'dlt_blocked',
    'invalid_destination',
    'staff_suppressed'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "notification_outbox"
  ADD COLUMN IF NOT EXISTS "lease_owner" varchar(80),
  ADD COLUMN IF NOT EXISTS "lease_expires_at" timestamp with time zone;

CREATE INDEX IF NOT EXISTS "notification_outbox_lease_idx"
  ON "notification_outbox" ("delivery_status", "lease_expires_at");

CREATE TABLE IF NOT EXISTS "communication_templates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "template_key" varchar(100) NOT NULL,
  "purpose" "communication_purpose" NOT NULL,
  "channel" "communication_channel_type" NOT NULL,
  "locale" "locale" NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  "approval_status" "template_approval_status" DEFAULT 'DRAFT' NOT NULL,
  "external_template_name" varchar(120),
  "dlt_template_id" varchar(80),
  "subject_template" varchar(240),
  "body_template" text NOT NULL,
  "allowed_variables" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "approved_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "approved_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "comm_templates_version_chk" CHECK ("version" >= 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS "comm_templates_key_chan_loc_ver_uidx"
  ON "communication_templates" ("template_key", "channel", "locale", "version");
CREATE INDEX IF NOT EXISTS "comm_templates_lookup_idx"
  ON "communication_templates" ("purpose", "channel", "locale", "approval_status");

CREATE TABLE IF NOT EXISTS "communication_notification_records" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "outbox_id" uuid REFERENCES "notification_outbox"("id") ON DELETE SET NULL,
  "idempotency_key" varchar(180) NOT NULL,
  "event_name" varchar(80) NOT NULL,
  "aggregate_type" varchar(48) NOT NULL,
  "aggregate_id" uuid NOT NULL,
  "aggregate_revision" integer,
  "patient_id" uuid REFERENCES "patients"("id") ON DELETE SET NULL,
  "purpose" "communication_purpose" NOT NULL,
  "channel" "communication_channel_type" NOT NULL,
  "locale" "locale" DEFAULT 'en' NOT NULL,
  "recipient_masked" varchar(160) NOT NULL,
  "template_key" varchar(100),
  "template_version" integer,
  "lifecycle_status" "notification_lifecycle_status" DEFAULT 'PENDING' NOT NULL,
  "provider_name" varchar(80),
  "provider_message_id" varchar(160),
  "correlation_id" varchar(80) NOT NULL,
  "attempt_count" integer DEFAULT 0 NOT NULL,
  "max_attempts" integer DEFAULT 3 NOT NULL,
  "next_retry_at" timestamp with time zone,
  "estimated_cost_inr" numeric(10, 4) DEFAULT 0 NOT NULL,
  "actual_cost_inr" numeric(10, 4),
  "sanitized_error_code" varchar(100),
  "scheduled_for" timestamp with time zone,
  "last_attempt_at" timestamp with time zone,
  "delivered_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "comm_records_attempt_chk" CHECK ("attempt_count" >= 0),
  CONSTRAINT "comm_records_max_attempts_chk" CHECK ("max_attempts" >= 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS "comm_records_idempotency_uidx"
  ON "communication_notification_records" ("idempotency_key");
CREATE INDEX IF NOT EXISTS "comm_records_status_retry_idx"
  ON "communication_notification_records" ("lifecycle_status", "next_retry_at");
CREATE INDEX IF NOT EXISTS "comm_records_aggregate_idx"
  ON "communication_notification_records" ("aggregate_type", "aggregate_id");
CREATE INDEX IF NOT EXISTS "comm_records_provider_msg_idx"
  ON "communication_notification_records" ("provider_name", "provider_message_id");
CREATE INDEX IF NOT EXISTS "comm_records_created_idx"
  ON "communication_notification_records" ("created_at");

CREATE TABLE IF NOT EXISTS "communication_delivery_attempts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "notification_record_id" uuid NOT NULL REFERENCES "communication_notification_records"("id") ON DELETE CASCADE,
  "attempt_number" integer NOT NULL,
  "channel" "communication_channel_type" NOT NULL,
  "provider_name" varchar(80) NOT NULL,
  "outcome_status" "notification_lifecycle_status" NOT NULL,
  "provider_message_id" varchar(160),
  "is_transient_failure" boolean DEFAULT false NOT NULL,
  "http_status_code" integer,
  "sanitized_error_code" varchar(100),
  "estimated_cost_inr" numeric(10, 4) DEFAULT 0 NOT NULL,
  "correlation_id" varchar(80) NOT NULL,
  "duration_ms" integer,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "comm_attempts_record_num_uidx"
  ON "communication_delivery_attempts" ("notification_record_id", "attempt_number");
CREATE INDEX IF NOT EXISTS "comm_attempts_created_idx"
  ON "communication_delivery_attempts" ("created_at");

CREATE TABLE IF NOT EXISTS "communication_delivery_receipts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "notification_record_id" uuid REFERENCES "communication_notification_records"("id") ON DELETE SET NULL,
  "provider_name" varchar(80) NOT NULL,
  "provider_message_id" varchar(160) NOT NULL,
  "provider_event_key" varchar(180) NOT NULL,
  "channel" varchar(24) NOT NULL,
  "reported_status" "notification_lifecycle_status" NOT NULL,
  "raw_status_label" varchar(80) NOT NULL,
  "occurred_at" timestamp with time zone NOT NULL,
  "applied_to_record" boolean DEFAULT false NOT NULL,
  "ignored_reason" varchar(100),
  "correlation_id" varchar(80) NOT NULL,
  "received_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "comm_receipts_provider_event_uidx"
  ON "communication_delivery_receipts" ("provider_name", "provider_event_key");
CREATE INDEX IF NOT EXISTS "comm_receipts_provider_msg_idx"
  ON "communication_delivery_receipts" ("provider_name", "provider_message_id");

CREATE TABLE IF NOT EXISTS "scheduled_appointment_reminders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL REFERENCES "appointments"("id") ON DELETE RESTRICT,
  "reminder_kind" varchar(16) NOT NULL,
  "expected_appointment_revision" integer NOT NULL,
  "scheduled_for" timestamp with time zone NOT NULL,
  "timezone" varchar(32) DEFAULT 'Asia/Kolkata' NOT NULL,
  "status" "reminder_job_status" DEFAULT 'SCHEDULED' NOT NULL,
  "idempotency_key" varchar(180) NOT NULL,
  "notification_record_id" uuid REFERENCES "communication_notification_records"("id") ON DELETE SET NULL,
  "correlation_id" varchar(80) NOT NULL,
  "cancelled_reason" varchar(120),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "processed_at" timestamp with time zone
);

CREATE UNIQUE INDEX IF NOT EXISTS "sched_reminders_idempotency_uidx"
  ON "scheduled_appointment_reminders" ("idempotency_key");
CREATE INDEX IF NOT EXISTS "sched_reminders_due_idx"
  ON "scheduled_appointment_reminders" ("status", "scheduled_for");
CREATE INDEX IF NOT EXISTS "sched_reminders_appt_idx"
  ON "scheduled_appointment_reminders" ("appointment_id", "status");

CREATE TABLE IF NOT EXISTS "communication_budget_counters" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "period_scope" varchar(24) NOT NULL,
  "period_key" varchar(16) NOT NULL,
  "channel" varchar(24) NOT NULL,
  "reserved_count" integer DEFAULT 0 NOT NULL,
  "sent_count" integer DEFAULT 0 NOT NULL,
  "failed_count" integer DEFAULT 0 NOT NULL,
  "reserved_cost_inr" numeric(12, 4) DEFAULT 0 NOT NULL,
  "actual_cost_inr" numeric(12, 4) DEFAULT 0 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "comm_budget_reserved_cnt_chk" CHECK ("reserved_count" >= 0),
  CONSTRAINT "comm_budget_sent_cnt_chk" CHECK ("sent_count" >= 0),
  CONSTRAINT "comm_budget_failed_cnt_chk" CHECK ("failed_count" >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS "comm_budget_scope_key_chan_uidx"
  ON "communication_budget_counters" ("period_scope", "period_key", "channel");

CREATE TABLE IF NOT EXISTS "communication_suppressions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "channel" varchar(24) NOT NULL,
  "destination_hash" varchar(128) NOT NULL,
  "destination_masked" varchar(160) NOT NULL,
  "reason" "suppression_reason" NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "source_event_key" varchar(180),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "lifted_at" timestamp with time zone
);

CREATE UNIQUE INDEX IF NOT EXISTS "comm_suppressions_chan_hash_uidx"
  ON "communication_suppressions" ("channel", "destination_hash");
CREATE INDEX IF NOT EXISTS "comm_suppressions_active_idx"
  ON "communication_suppressions" ("channel", "active");

CREATE TABLE IF NOT EXISTS "communication_webhook_nonces" (
  "nonce_key" varchar(180) PRIMARY KEY NOT NULL,
  "source" varchar(48) NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "comm_webhook_nonces_exp_idx"
  ON "communication_webhook_nonces" ("expires_at");

-- Seed baseline hospital-approved transactional templates idempotently
INSERT INTO "communication_templates" (
  "id", "template_key", "purpose", "channel", "locale", "version",
  "approval_status", "external_template_name", "dlt_template_id",
  "subject_template", "body_template", "allowed_variables", "approved_at"
) VALUES
  ('91000000-0000-4000-8000-000000000001', 'appt_request_received', 'appointment_request_received', 'whatsapp', 'en', 1, 'APPROVED', 'eh_appt_request_received_en_v1', NULL, NULL, 'Elite Hospital, Tirupati: We received your appointment request (Ref: {{referenceCode}}) for {{specialityName}} on {{requestedDate}} ({{sessionLabel}}). This is a request awaiting reception confirmation, not a confirmed booking. Track status: {{trackingUrl}} | Reception: 077998 10077. Reply STOP to opt out.', '["referenceCode","specialityName","requestedDate","sessionLabel","trackingUrl"]'::jsonb, '2026-11-26T00:00:00.000Z'),
  ('91000000-0000-4000-8000-000000000002', 'appt_request_received', 'appointment_request_received', 'whatsapp', 'te', 1, 'APPROVED', 'eh_appt_request_received_te_v1', NULL, NULL, 'ఎలైట్ హాస్పిటల్, తిరుపతి: {{requestedDate}} ({{sessionLabel}}) కోసం {{specialityName}} అపాయింట్‌మెంట్ అభ్యర్థన (Ref: {{referenceCode}}) అందింది. ఇది ఇంకా నిర్ధారించబడిన బుకింగ్ కాదు; రిసెప్షన్ నిర్ధారణ అవసరం. స్థితి: {{trackingUrl}} | ఫోన్: 077998 10077.', '["referenceCode","specialityName","requestedDate","sessionLabel","trackingUrl"]'::jsonb, '2026-11-26T00:00:00.000Z'),
  ('91000000-0000-4000-8000-000000000003', 'appt_request_received', 'appointment_request_received', 'email', 'en', 1, 'APPROVED', NULL, NULL, 'Appointment Request Received (Ref: {{referenceCode}}) — Elite Hospital, Tirupati', 'Dear {{patientName}},\n\nThank you for contacting Elite Hospital, Tirupati. Your appointment request (Reference: {{referenceCode}}) for {{specialityName}} on {{requestedDate}} ({{sessionLabel}}) has been received and is awaiting reception review.\n\nPlease note: this request is NOT yet a confirmed consultation slot.\n\nTrack your request securely: {{trackingUrl}}\nReception desk: 077998 10077', '["patientName","referenceCode","specialityName","requestedDate","sessionLabel","trackingUrl"]'::jsonb, '2026-11-26T00:00:00.000Z'),
  ('91000000-0000-4000-8000-000000000006', 'appt_confirmed', 'appointment_confirmed', 'whatsapp', 'en', 1, 'APPROVED', 'eh_appt_confirmed_en_v1', NULL, NULL, 'Elite Hospital, Tirupati: Your appointment (Ref: {{referenceCode}}) is CONFIRMED with {{consultantName}} ({{specialityName}}) on {{confirmedDate}} ({{sessionLabel}}, {{timeWindowIst}}). Address: {{hospitalAddress}} | Manage: {{trackingUrl}} | Helpline: 077998 10077.', '["referenceCode","consultantName","specialityName","confirmedDate","sessionLabel","timeWindowIst","hospitalAddress","trackingUrl"]'::jsonb, '2026-11-26T00:00:00.000Z'),
  ('91000000-0000-4000-8000-000000000007', 'appt_confirmed', 'appointment_confirmed', 'whatsapp', 'te', 1, 'APPROVED', 'eh_appt_confirmed_te_v1', NULL, NULL, 'ఎలైట్ హాస్పిటల్, తిరుపతి: మీ అపాయింట్‌మెంట్ (Ref: {{referenceCode}}) {{confirmedDate}} ({{sessionLabel}}, {{timeWindowIst}}) నాడు {{consultantName}} ({{specialityName}}) గారితో నిర్ధారించబడింది. చిరునామా: {{hospitalAddress}} | నిర్వహణ: {{trackingUrl}} | ఫోన్: 077998 10077.', '["referenceCode","consultantName","specialityName","confirmedDate","sessionLabel","timeWindowIst","hospitalAddress","trackingUrl"]'::jsonb, '2026-11-26T00:00:00.000Z'),
  ('91000000-0000-4000-8000-000000000010', 'appt_reminder', 'appointment_reminder', 'whatsapp', 'en', 1, 'APPROVED', 'eh_appt_reminder_en_v1', NULL, NULL, 'Reminder — Elite Hospital, Tirupati: Your confirmed appointment (Ref: {{referenceCode}}) with {{consultantName}} ({{specialityName}}) is scheduled for {{confirmedDate}} ({{timeWindowIst}}). Need changes? Visit {{trackingUrl}} or call 077998 10077.', '["referenceCode","consultantName","specialityName","confirmedDate","timeWindowIst","trackingUrl"]'::jsonb, '2026-11-26T00:00:00.000Z'),
  ('91000000-0000-4000-8000-000000000011', 'appt_reminder', 'appointment_reminder', 'whatsapp', 'te', 1, 'APPROVED', 'eh_appt_reminder_te_v1', NULL, NULL, 'జ్ఞాపిక — ఎలైట్ హాస్పిటల్, తిరుపతి: {{confirmedDate}} ({{timeWindowIst}}) నాడు {{consultantName}} ({{specialityName}}) గారితో మీ అపాయింట్‌మెంట్ (Ref: {{referenceCode}}) ఉంది. మార్పుల కోసం {{trackingUrl}} లేదా 077998 10077 ను సంప్రదించండి.', '["referenceCode","consultantName","specialityName","confirmedDate","timeWindowIst","trackingUrl"]'::jsonb, '2026-11-26T00:00:00.000Z'),
  ('91000000-0000-4000-8000-000000000014', 'appt_reschedule_proposal', 'appointment_reschedule_proposal', 'whatsapp', 'en', 1, 'APPROVED', 'eh_appt_reschedule_proposal_en_v1', NULL, NULL, 'Elite Hospital, Tirupati: Our reception team has PROPOSED an updated slot for appointment {{referenceCode}}: {{proposedDate}} ({{timeWindowIst}}) with {{consultantName}}. Please accept or decline securely at {{trackingUrl}} or call 077998 10077.', '["referenceCode","proposedDate","timeWindowIst","consultantName","trackingUrl"]'::jsonb, '2026-11-26T00:00:00.000Z'),
  ('91000000-0000-4000-8000-000000000017', 'appt_rescheduled', 'appointment_rescheduled', 'whatsapp', 'en', 1, 'APPROVED', 'eh_appt_rescheduled_en_v1', NULL, NULL, 'Elite Hospital, Tirupati: Your appointment (Ref: {{referenceCode}}) is now RESCHEDULED and CONFIRMED with {{consultantName}} ({{specialityName}}) on {{confirmedDate}} ({{timeWindowIst}}). Manage: {{trackingUrl}} | Helpline: 077998 10077.', '["referenceCode","consultantName","specialityName","confirmedDate","timeWindowIst","trackingUrl"]'::jsonb, '2026-11-26T00:00:00.000Z'),
  ('91000000-0000-4000-8000-000000000020', 'appt_cancelled_or_declined', 'appointment_cancelled_or_declined', 'whatsapp', 'en', 1, 'APPROVED', 'eh_appt_cancelled_en_v1', NULL, NULL, 'Elite Hospital, Tirupati: Update regarding appointment Ref {{referenceCode}} — {{outcomeSummary}}. For rebooking or assistance, visit {{trackingUrl}} or call reception at 077998 10077.', '["referenceCode","outcomeSummary","trackingUrl"]'::jsonb, '2026-11-26T00:00:00.000Z'),
  ('91000000-0000-4000-8000-000000000025', 'enquiry_received_ack', 'enquiry_received', 'whatsapp', 'en', 1, 'APPROVED', 'eh_enquiry_received_en_v1', NULL, NULL, 'Elite Hospital, Tirupati: Thank you for your enquiry (Ref: {{referenceCode}}, Category: {{categoryLabel}}). Our reception team will respond during hospital hours. Helpline: 077998 10077.', '["referenceCode","categoryLabel"]'::jsonb, '2026-11-26T00:00:00.000Z'),
  ('91000000-0000-4000-8000-000000000027', 'staff_operational_alert', 'staff_operational_alert', 'internal_staff', 'en', 1, 'APPROVED', NULL, NULL, 'Operational Alert: {{eventName}} ({{referenceCode}})', 'Reception/Admin Alert [{{eventName}}]: Reference {{referenceCode}} ({{summaryTag}}). Review inside the Elite Hospital Admin Dashboard.', '["eventName","referenceCode","summaryTag"]'::jsonb, '2026-11-26T00:00:00.000Z'),
  ('91000000-0000-4000-8000-000000000028', 'comm_failure_alert', 'communication_failure_alert', 'internal_staff', 'en', 1, 'APPROVED', NULL, NULL, 'Delivery Failure Alert: {{referenceCode}} ({{channel}})', 'Communication Failure Alert: Event {{eventName}} for reference {{referenceCode}} could not be delivered via {{channel}} (Code: {{errorCode}}). Please check Patient Communication Status in Reception Desk.', '["eventName","referenceCode","channel","errorCode"]'::jsonb, '2026-11-26T00:00:00.000Z')
ON CONFLICT ("template_key", "channel", "locale", "version") DO NOTHING;
