-- Prompt 19: Elite Care Assistant Conversational Engine Persistence Schema
-- Privacy-minimised session metadata, prompt version governance, atomic IST usage budgets,
-- non-sensitive telemetry, and structured anonymous response feedback.

DO $$ BEGIN
  CREATE TYPE "public"."conversation_session_status" AS ENUM ('ACTIVE', 'ENDED', 'EXPIRED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."ai_prompt_version_status" AS ENUM ('DRAFT', 'REVIEWED', 'ACTIVE', 'ROLLED_BACK', 'RETIRED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."ai_feedback_rating_category" AS ENUM (
    'HELPFUL',
    'NOT_HELPFUL',
    'INCORRECT_INFORMATION',
    'INFORMATION_UNAVAILABLE',
    'LANGUAGE_ISSUE'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "conversation_sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "session_token_hash" varchar(128) NOT NULL,
  "preferred_locale" "locale" DEFAULT 'en' NOT NULL,
  "last_intent" varchar(64) DEFAULT 'UNKNOWN' NOT NULL,
  "selected_speciality_slug" varchar(64),
  "selected_consultant_slug" varchar(120),
  "recent_safe_turns_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "turn_count" integer DEFAULT 0 NOT NULL,
  "unsuccessful_turns_count" integer DEFAULT 0 NOT NULL,
  "status" "conversation_session_status" DEFAULT 'ACTIVE' NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "last_interaction_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "conversation_sessions_turn_count_chk" CHECK ("turn_count" >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS "conversation_sessions_hash_unique_idx"
  ON "conversation_sessions" ("session_token_hash");
CREATE INDEX IF NOT EXISTS "conversation_sessions_status_exp_idx"
  ON "conversation_sessions" ("status", "expires_at");

CREATE TABLE IF NOT EXISTS "ai_prompt_versions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "prompt_key" varchar(80) DEFAULT 'elite_care_assistant' NOT NULL,
  "version_tag" varchar(64) NOT NULL,
  "instruction_body" text NOT NULL,
  "status" "ai_prompt_version_status" DEFAULT 'DRAFT' NOT NULL,
  "is_active" boolean DEFAULT false NOT NULL,
  "approved_by_staff_id" uuid,
  "evaluation_reference" varchar(160),
  "rolled_back_from_tag" varchar(64),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "activated_at" timestamp with time zone
);

CREATE UNIQUE INDEX IF NOT EXISTS "ai_prompt_versions_tag_unique_idx"
  ON "ai_prompt_versions" ("version_tag");
CREATE INDEX IF NOT EXISTS "ai_prompt_versions_active_idx"
  ON "ai_prompt_versions" ("is_active", "status");

CREATE TABLE IF NOT EXISTS "ai_chat_usage_counters" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "usage_date_ist" varchar(10) NOT NULL,
  "usage_month_ist" varchar(7) NOT NULL,
  "provider_name" varchar(40) NOT NULL,
  "model_id" varchar(80) NOT NULL,
  "request_count" integer DEFAULT 0 NOT NULL,
  "deterministic_count" integer DEFAULT 0 NOT NULL,
  "generation_request_count" integer DEFAULT 0 NOT NULL,
  "input_tokens" integer DEFAULT 0 NOT NULL,
  "output_tokens" integer DEFAULT 0 NOT NULL,
  "estimated_cost_inr" numeric(12, 4) DEFAULT 0 NOT NULL,
  "budget_exhausted_count" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "ai_chat_usage_daily_unique_idx"
  ON "ai_chat_usage_counters" ("usage_date_ist", "provider_name", "model_id");
CREATE INDEX IF NOT EXISTS "ai_chat_usage_month_idx"
  ON "ai_chat_usage_counters" ("usage_month_ist", "provider_name", "model_id");

CREATE TABLE IF NOT EXISTS "ai_chat_telemetry_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "correlation_id" varchar(80) NOT NULL,
  "session_id_hash" varchar(128) NOT NULL,
  "locale" "locale" DEFAULT 'en' NOT NULL,
  "intent" varchar(64) NOT NULL,
  "answer_type" varchar(48) NOT NULL,
  "resolution_path" varchar(48) NOT NULL,
  "safety_classification" varchar(40) NOT NULL,
  "provider_name" varchar(40) NOT NULL,
  "input_tokens" integer DEFAULT 0 NOT NULL,
  "output_tokens" integer DEFAULT 0 NOT NULL,
  "latency_ms" integer DEFAULT 0 NOT NULL,
  "retrieval_latency_ms" integer DEFAULT 0 NOT NULL,
  "provider_latency_ms" integer DEFAULT 0 NOT NULL,
  "cache_hit" boolean DEFAULT false NOT NULL,
  "provider_failed" boolean DEFAULT false NOT NULL,
  "budget_exhausted" boolean DEFAULT false NOT NULL,
  "rate_limited" boolean DEFAULT false NOT NULL,
  "recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "ai_chat_telemetry_recorded_idx"
  ON "ai_chat_telemetry_events" ("recorded_at");
CREATE INDEX IF NOT EXISTS "ai_chat_telemetry_outcome_idx"
  ON "ai_chat_telemetry_events" ("answer_type", "safety_classification", "resolution_path");

CREATE TABLE IF NOT EXISTS "ai_response_feedback" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "response_id" varchar(80) NOT NULL,
  "session_id_hash" varchar(128) NOT NULL,
  "locale" "locale" DEFAULT 'en' NOT NULL,
  "rating_category" "ai_feedback_rating_category" NOT NULL,
  "intent" varchar(64) NOT NULL,
  "answer_type" varchar(48) NOT NULL,
  "review_status" varchar(24) DEFAULT 'pending' NOT NULL,
  "reviewed_by_staff_id" uuid,
  "reviewed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "ai_response_feedback_resp_unique_idx"
  ON "ai_response_feedback" ("response_id", "session_id_hash");
CREATE INDEX IF NOT EXISTS "ai_response_feedback_review_idx"
  ON "ai_response_feedback" ("rating_category", "review_status");

-- Initial baseline server-governed prompt version (editable safety guardrails remain hardcoded in server policy)
INSERT INTO "ai_prompt_versions" (
  "prompt_key",
  "version_tag",
  "instruction_body",
  "status",
  "is_active",
  "evaluation_reference",
  "activated_at"
) VALUES (
  'elite_care_assistant',
  'prompt-v1',
  'Speak warmly, patiently, concisely, and respectfully as Elite Care Assistant for Elite Hospital, Tirupati. Answer strictly using the supplied <hospital_evidence_data> context blocks, prefer the patient''s language (English or natural Telugu), preserve medical terms and consultant names accurately, cite matching evidence IDs, and defer unverified or clinical matters to hospital reception (077998 10077) or a qualified doctor.',
  'ACTIVE',
  true,
  'baseline-initial-seed',
  now()
)
ON CONFLICT ("version_tag") DO NOTHING;
