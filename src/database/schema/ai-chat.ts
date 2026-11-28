import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

const numericNumber = (name: string, precision: number, scale: number) =>
  customType<{ data: number; driverData: string }>({
    dataType: () => `numeric(${precision}, ${scale})`,
    toDriver: (value: number) => String(value),
    fromDriver: (value: string) => Number(value),
  })(name);
import type {
  AssistantAnswerType,
  AssistantIntentCode,
  AssistantSafetyClassification,
  ConversationResolutionPath,
  SanitizedConversationTurn,
} from '@/domain/assistant/types';
import type { SpecialitySlug } from '@/types/hospital';
import {
  aiFeedbackRatingCategoryEnum,
  aiPromptVersionStatusEnum,
  conversationSessionStatusEnum,
  localeEnum,
} from './enums';

/**
 * Minimal, privacy-preserving conversational session metadata. Stores only an opaque
 * session hash, locale, active navigation topic, and at most 4 sanitised turn metadata records.
 */
export const conversationSessions = pgTable(
  'conversation_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionTokenHash: varchar('session_token_hash', { length: 128 }).notNull(),
    preferredLocale: localeEnum('preferred_locale').notNull().default('en'),
    lastIntent: varchar('last_intent', { length: 64 })
      .$type<AssistantIntentCode>()
      .notNull()
      .default('UNKNOWN'),
    selectedSpecialitySlug: varchar('selected_speciality_slug', { length: 64 })
      .$type<SpecialitySlug | null>(),
    selectedConsultantSlug: varchar('selected_consultant_slug', { length: 120 }),
    recentSafeTurnsJson: jsonb('recent_safe_turns_json')
      .$type<SanitizedConversationTurn[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    turnCount: integer('turn_count').notNull().default(0),
    unsuccessfulTurnsCount: integer('unsuccessful_turns_count').notNull().default(0),
    status: conversationSessionStatusEnum('status').notNull().default('ACTIVE'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    lastInteractionAt: timestamp('last_interaction_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('conversation_sessions_hash_unique_idx').on(table.sessionTokenHash),
    index('conversation_sessions_status_exp_idx').on(table.status, table.expiresAt),
    check('conversation_sessions_turn_count_chk', sql`${table.turnCount} >= 0`),
  ],
);

/**
 * Version-controlled, clinically/administratively reviewed system prompt store.
 * Core medical safety and privacy constraints remain hardcoded outside this table.
 */
export const aiPromptVersions = pgTable(
  'ai_prompt_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    promptKey: varchar('prompt_key', { length: 80 }).notNull().default('elite_care_assistant'),
    versionTag: varchar('version_tag', { length: 64 }).notNull(),
    instructionBody: text('instruction_body').notNull(),
    status: aiPromptVersionStatusEnum('status').notNull().default('DRAFT'),
    isActive: boolean('is_active').notNull().default(false),
    approvedByStaffId: uuid('approved_by_staff_id'),
    evaluationReference: varchar('evaluation_reference', { length: 160 }),
    rolledBackFromTag: varchar('rolled_back_from_tag', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('ai_prompt_versions_tag_unique_idx').on(table.versionTag),
    index('ai_prompt_versions_active_idx').on(table.isActive, table.status),
  ],
);

/**
 * Daily IST & Monthly IST atomic conversational AI usage and budget counters.
 * Tracks estimated INR expenditure cleanly separately from actual billing.
 */
export const aiChatUsageCounters = pgTable(
  'ai_chat_usage_counters',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    usageDateIst: varchar('usage_date_ist', { length: 10 }).notNull(),
    usageMonthIst: varchar('usage_month_ist', { length: 7 }).notNull(),
    providerName: varchar('provider_name', { length: 40 }).notNull(),
    modelId: varchar('model_id', { length: 80 }).notNull(),
    requestCount: integer('request_count').notNull().default(0),
    deterministicCount: integer('deterministic_count').notNull().default(0),
    generationRequestCount: integer('generation_request_count').notNull().default(0),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    estimatedCostInr: numericNumber('estimated_cost_inr', 12, 4)
      .notNull()
      .default(0),
    budgetExhaustedCount: integer('budget_exhausted_count').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('ai_chat_usage_daily_unique_idx').on(
      table.usageDateIst,
      table.providerName,
      table.modelId,
    ),
    index('ai_chat_usage_month_idx').on(
      table.usageMonthIst,
      table.providerName,
      table.modelId,
    ),
  ],
);

/**
 * Privacy-preserving telemetry events storing only classifications, token counts,
 * latencies, and correlation IDs — NEVER raw patient message content.
 */
export const aiChatTelemetryEvents = pgTable(
  'ai_chat_telemetry_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    correlationId: varchar('correlation_id', { length: 80 }).notNull(),
    sessionIdHash: varchar('session_id_hash', { length: 128 }).notNull(),
    locale: localeEnum('locale').notNull().default('en'),
    intent: varchar('intent', { length: 64 }).$type<AssistantIntentCode>().notNull(),
    answerType: varchar('answer_type', { length: 48 })
      .$type<AssistantAnswerType>()
      .notNull(),
    resolutionPath: varchar('resolution_path', { length: 48 })
      .$type<ConversationResolutionPath>()
      .notNull(),
    safetyClassification: varchar('safety_classification', { length: 40 })
      .$type<AssistantSafetyClassification>()
      .notNull(),
    providerName: varchar('provider_name', { length: 40 }).notNull(),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    latencyMs: integer('latency_ms').notNull().default(0),
    retrievalLatencyMs: integer('retrieval_latency_ms').notNull().default(0),
    providerLatencyMs: integer('provider_latency_ms').notNull().default(0),
    cacheHit: boolean('cache_hit').notNull().default(false),
    providerFailed: boolean('provider_failed').notNull().default(false),
    budgetExhausted: boolean('budget_exhausted').notNull().default(false),
    rateLimited: boolean('rate_limited').notNull().default(false),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('ai_chat_telemetry_recorded_idx').on(table.recordedAt),
    index('ai_chat_telemetry_outcome_idx').on(
      table.answerType,
      table.safetyClassification,
      table.resolutionPath,
    ),
  ],
);

/**
 * Minimal, anonymous response feedback associated only with an opaque responseId.
 */
export const aiResponseFeedback = pgTable(
  'ai_response_feedback',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    responseId: varchar('response_id', { length: 80 }).notNull(),
    sessionIdHash: varchar('session_id_hash', { length: 128 }).notNull(),
    locale: localeEnum('locale').notNull().default('en'),
    ratingCategory: aiFeedbackRatingCategoryEnum('rating_category').notNull(),
    intent: varchar('intent', { length: 64 }).$type<AssistantIntentCode>().notNull(),
    answerType: varchar('answer_type', { length: 48 })
      .$type<AssistantAnswerType>()
      .notNull(),
    reviewStatus: varchar('review_status', { length: 24 }).notNull().default('pending'),
    reviewedByStaffId: uuid('reviewed_by_staff_id'),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('ai_response_feedback_resp_unique_idx').on(
      table.responseId,
      table.sessionIdHash,
    ),
    index('ai_response_feedback_review_idx').on(table.ratingCategory, table.reviewStatus),
  ],
);
