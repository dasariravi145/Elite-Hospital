-- Prompt 22: Centralised AI Governance, FinOps Budget Settings, Feedback Triage,
-- Evaluation Runs, Provider Connectivity Status & System Health Alerts.

CREATE TABLE IF NOT EXISTS "hospital_assistant_settings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "singleton_key" varchar(64) DEFAULT 'elite_care_assistant' NOT NULL,
  "display_name_en" varchar(120) DEFAULT 'Elite Care Assistant' NOT NULL,
  "display_name_te" varchar(160) DEFAULT 'ఎలైట్ కేర్ అసిస్టెంట్' NOT NULL,
  "welcome_message_en" text NOT NULL,
  "welcome_message_te" text NOT NULL,
  "fallback_message_en" text NOT NULL,
  "fallback_message_te" text NOT NULL,
  "assistant_enabled" boolean DEFAULT false NOT NULL,
  "deterministic_only_mode" boolean DEFAULT true NOT NULL,
  "external_generation_enabled" boolean DEFAULT false NOT NULL,
  "feedback_enabled" boolean DEFAULT true NOT NULL,
  "preferred_default_locale" "locale" DEFAULT 'en' NOT NULL,
  "max_turns_per_session" integer DEFAULT 20 NOT NULL,
  "max_context_tokens" integer DEFAULT 2200 NOT NULL,
  "max_output_tokens" integer DEFAULT 350 NOT NULL,
  "request_timeout_ms" integer DEFAULT 12000 NOT NULL,
  "updated_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "hosp_assistant_turns_chk" CHECK ("max_turns_per_session" BETWEEN 3 AND 50),
  CONSTRAINT "hosp_assistant_ctx_chk" CHECK ("max_context_tokens" BETWEEN 500 AND 6000),
  CONSTRAINT "hosp_assistant_out_chk" CHECK ("max_output_tokens" BETWEEN 64 AND 1024),
  CONSTRAINT "hosp_assistant_timeout_chk" CHECK ("request_timeout_ms" BETWEEN 2000 AND 30000)
);

CREATE UNIQUE INDEX IF NOT EXISTS "hosp_assistant_settings_key_uidx"
  ON "hospital_assistant_settings" ("singleton_key");

INSERT INTO "hospital_assistant_settings" (
  "singleton_key",
  "welcome_message_en",
  "welcome_message_te",
  "fallback_message_en",
  "fallback_message_te"
) VALUES (
  'elite_care_assistant',
  'Namaste! Welcome to Elite Care Assistant for Elite Hospital, Tirupati. How may I assist you with doctor profiles, OPD timings, or booking information?',
  'నమస్కారం! ఎలైట్ హాస్పిటల్, తిరుపతి సహాయక అసిస్టెంట్‌కు స్వాగతం. వైద్యులు, ఓపీడీ సమయాలు లేదా అపాయింట్‌మెంట్ వివరాలతో నేను ఎలా సహాయం చేయగలను?',
  'I do not have verified information on that specific request right now. Please contact Elite Hospital reception at 077998 10077 during OPD hours.',
  'ఈ అంశంపై నిర్ధారించబడిన సమాచారం ప్రస్తుతం అందుబాటులో లేదు. దయచేసి ఎలైట్ హాస్పిటల్ రిసెప్షన్‌ను 077998 10077 ద్వారా సంప్రదించండి.'
) ON CONFLICT ("singleton_key") DO NOTHING;

CREATE TABLE IF NOT EXISTS "hospital_budget_settings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "singleton_key" varchar(64) DEFAULT 'default' NOT NULL,
  "daily_ai_request_limit" integer DEFAULT 1000 NOT NULL,
  "daily_embedding_limit" integer DEFAULT 5000 NOT NULL,
  "monthly_ai_cost_limit_inr" numeric(12, 2) DEFAULT 1000 NOT NULL,
  "daily_communication_limit" integer DEFAULT 1000 NOT NULL,
  "monthly_communication_cost_limit_inr" numeric(12, 2) DEFAULT 1500 NOT NULL,
  "whatsapp_daily_limit" integer DEFAULT 600 NOT NULL,
  "sms_daily_limit" integer DEFAULT 200 NOT NULL,
  "email_daily_limit" integer DEFAULT 600 NOT NULL,
  "max_concurrent_requests" integer DEFAULT 10 NOT NULL,
  "communication_max_retries" integer DEFAULT 3 NOT NULL,
  "warning_threshold_70_pct" boolean DEFAULT true NOT NULL,
  "warning_threshold_90_pct" boolean DEFAULT true NOT NULL,
  "warning_threshold_100_pct" boolean DEFAULT true NOT NULL,
  "reminder_enabled" boolean DEFAULT false NOT NULL,
  "reminder_lead_hours" integer DEFAULT 24 NOT NULL,
  "second_reminder_enabled" boolean DEFAULT false NOT NULL,
  "second_reminder_lead_hours" integer DEFAULT 2 NOT NULL,
  "updated_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "hosp_budget_ai_req_chk" CHECK ("daily_ai_request_limit" >= 1),
  CONSTRAINT "hosp_budget_embed_chk" CHECK ("daily_embedding_limit" >= 1),
  CONSTRAINT "hosp_budget_comm_chk" CHECK ("daily_communication_limit" >= 1),
  CONSTRAINT "hosp_budget_rem_hrs_chk" CHECK ("reminder_lead_hours" BETWEEN 1 AND 168)
);

CREATE UNIQUE INDEX IF NOT EXISTS "hosp_budget_settings_key_uidx"
  ON "hospital_budget_settings" ("singleton_key");

INSERT INTO "hospital_budget_settings" ("singleton_key")
VALUES ('default')
ON CONFLICT ("singleton_key") DO NOTHING;

CREATE TABLE IF NOT EXISTS "ai_feedback_triage_tasks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "feedback_id" uuid NOT NULL REFERENCES "ai_response_feedback"("id") ON DELETE CASCADE,
  "resolution_category" varchar(48) NOT NULL,
  "task_status" varchar(40) DEFAULT 'PENDING_TRIAGE' NOT NULL,
  "affected_source_id" uuid REFERENCES "knowledge_sources"("id") ON DELETE SET NULL,
  "cms_correction_note" varchar(320),
  "created_by_staff_id" uuid NOT NULL REFERENCES "staff_accounts"("id") ON DELETE RESTRICT,
  "resolved_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "ai_feedback_triage_fb_uidx"
  ON "ai_feedback_triage_tasks" ("feedback_id");
CREATE INDEX IF NOT EXISTS "ai_feedback_triage_status_idx"
  ON "ai_feedback_triage_tasks" ("task_status", "created_at");

CREATE TABLE IF NOT EXISTS "ai_evaluation_runs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "suite_name" varchar(120) NOT NULL,
  "scope_category" varchar(64) NOT NULL,
  "status" varchar(24) DEFAULT 'NOT_EVALUATED' NOT NULL,
  "total_cases" integer DEFAULT 0 NOT NULL,
  "passed_cases" integer DEFAULT 0 NOT NULL,
  "failed_cases" integer DEFAULT 0 NOT NULL,
  "avg_latency_ms" integer,
  "total_tokens" integer DEFAULT 0 NOT NULL,
  "estimated_cost_inr" numeric(12, 4) DEFAULT 0 NOT NULL,
  "dimensions_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "triggered_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "completed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "ai_eval_runs_created_idx"
  ON "ai_evaluation_runs" ("created_at");

CREATE TABLE IF NOT EXISTS "provider_connectivity_checks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "provider_key" varchar(64) NOT NULL,
  "last_check_status" varchar(24) DEFAULT 'UNVERIFIED' NOT NULL,
  "latency_ms" integer,
  "sanitized_error_code" varchar(80),
  "checked_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "checked_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "provider_conn_checks_key_uidx"
  ON "provider_connectivity_checks" ("provider_key");

CREATE TABLE IF NOT EXISTS "system_health_alerts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "alert_key" varchar(120) NOT NULL,
  "category" varchar(48) NOT NULL,
  "severity" varchar(20) NOT NULL,
  "summary_text" varchar(320) NOT NULL,
  "source_entity_type" varchar(48),
  "source_entity_id" varchar(80),
  "occurrence_count" integer DEFAULT 1 NOT NULL,
  "first_detected_at" timestamp with time zone DEFAULT now() NOT NULL,
  "last_detected_at" timestamp with time zone DEFAULT now() NOT NULL,
  "cooldown_until" timestamp with time zone,
  "status" varchar(24) DEFAULT 'ACTIVE' NOT NULL,
  "acknowledged_by_staff_id" uuid REFERENCES "staff_accounts"("id") ON DELETE SET NULL,
  "acknowledged_at" timestamp with time zone
);

CREATE UNIQUE INDEX IF NOT EXISTS "system_health_alerts_key_uidx"
  ON "system_health_alerts" ("alert_key");
CREATE INDEX IF NOT EXISTS "system_health_alerts_status_sev_idx"
  ON "system_health_alerts" ("status", "severity");
