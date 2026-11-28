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
  EvaluationDimensionResult,
  EvaluationRunStatus,
  FeedbackResolutionCategory,
  FeedbackTriageTaskStatus,
  HealthAlertSeverity,
  ProviderConnectivityStatus,
} from '@/domain/governance/types';
import { staffAccounts } from './admin-auth';
import { aiResponseFeedback } from './ai-chat';
import { localeEnum } from './enums';
import { knowledgeSources } from './knowledge-base';

/**
 * Persistent server-validated runtime operational settings for Elite Care Assistant.
 * Mandatory clinical/emergency/privacy guardrails remain non-editable in code.
 */
export const hospitalAssistantSettings = pgTable(
  'hospital_assistant_settings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    singletonKey: varchar('singleton_key', { length: 64 })
      .notNull()
      .default('elite_care_assistant'),
    displayNameEn: varchar('display_name_en', { length: 120 })
      .notNull()
      .default('Elite Care Assistant'),
    displayNameTe: varchar('display_name_te', { length: 160 })
      .notNull()
      .default('ఎలైట్ కేర్ అసిస్టెంట్'),
    welcomeMessageEn: text('welcome_message_en').notNull(),
    welcomeMessageTe: text('welcome_message_te').notNull(),
    fallbackMessageEn: text('fallback_message_en').notNull(),
    fallbackMessageTe: text('fallback_message_te').notNull(),
    assistantEnabled: boolean('assistant_enabled').notNull().default(false),
    deterministicOnlyMode: boolean('deterministic_only_mode').notNull().default(true),
    externalGenerationEnabled: boolean('external_generation_enabled')
      .notNull()
      .default(false),
    feedbackEnabled: boolean('feedback_enabled').notNull().default(true),
    preferredDefaultLocale: localeEnum('preferred_default_locale')
      .notNull()
      .default('en'),
    maxTurnsPerSession: integer('max_turns_per_session').notNull().default(20),
    maxContextTokens: integer('max_context_tokens').notNull().default(2200),
    maxOutputTokens: integer('max_output_tokens').notNull().default(350),
    requestTimeoutMs: integer('request_timeout_ms').notNull().default(12000),
    updatedByStaffId: uuid('updated_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('hosp_assistant_settings_key_uidx').on(table.singletonKey),
    check('hosp_assistant_turns_chk', sql`${table.maxTurnsPerSession} BETWEEN 3 AND 50`),
    check('hosp_assistant_ctx_chk', sql`${table.maxContextTokens} BETWEEN 500 AND 6000`),
    check('hosp_assistant_out_chk', sql`${table.maxOutputTokens} BETWEEN 64 AND 1024`),
    check('hosp_assistant_timeout_chk', sql`${table.requestTimeoutMs} BETWEEN 2000 AND 30000`),
  ],
);

/**
 * Centralised AI, Knowledge Embedding, Communication, and Automation FinOps Ceilings.
 */
export const hospitalBudgetSettings = pgTable(
  'hospital_budget_settings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    singletonKey: varchar('singleton_key', { length: 64 }).notNull().default('default'),
    dailyAiRequestLimit: integer('daily_ai_request_limit').notNull().default(1000),
    dailyEmbeddingLimit: integer('daily_embedding_limit').notNull().default(5000),
    monthlyAiCostLimitInr: numericNumber('monthly_ai_cost_limit_inr', 12, 2)
      .notNull()
      .default(1000),
    dailyCommunicationLimit: integer('daily_communication_limit').notNull().default(1000),
    monthlyCommunicationCostLimitInr: numericNumber(
      'monthly_communication_cost_limit_inr',
      12,
      2,
    )
      .notNull()
      .default(1500),
    whatsappDailyLimit: integer('whatsapp_daily_limit').notNull().default(600),
    smsDailyLimit: integer('sms_daily_limit').notNull().default(200),
    emailDailyLimit: integer('email_daily_limit').notNull().default(600),
    maxConcurrentRequests: integer('max_concurrent_requests').notNull().default(10),
    communicationMaxRetries: integer('communication_max_retries').notNull().default(3),
    warningThreshold70Pct: boolean('warning_threshold_70_pct').notNull().default(true),
    warningThreshold90Pct: boolean('warning_threshold_90_pct').notNull().default(true),
    warningThreshold100Pct: boolean('warning_threshold_100_pct').notNull().default(true),
    reminderEnabled: boolean('reminder_enabled').notNull().default(false),
    reminderLeadHours: integer('reminder_lead_hours').notNull().default(24),
    secondReminderEnabled: boolean('second_reminder_enabled').notNull().default(false),
    secondReminderLeadHours: integer('second_reminder_lead_hours').notNull().default(2),
    updatedByStaffId: uuid('updated_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('hosp_budget_settings_key_uidx').on(table.singletonKey),
    check('hosp_budget_ai_req_chk', sql`${table.dailyAiRequestLimit} >= 1`),
    check('hosp_budget_embed_chk', sql`${table.dailyEmbeddingLimit} >= 1`),
    check('hosp_budget_comm_chk', sql`${table.dailyCommunicationLimit} >= 1`),
    check('hosp_budget_rem_hrs_chk', sql`${table.reminderLeadHours} BETWEEN 1 AND 168`),
  ],
);

/**
 * Feedback triage and CMS correction task records. Never stores raw patient text or PII.
 */
export const aiFeedbackTriageTasks = pgTable(
  'ai_feedback_triage_tasks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    feedbackId: uuid('feedback_id')
      .notNull()
      .references(() => aiResponseFeedback.id, { onDelete: 'cascade' }),
    resolutionCategory: varchar('resolution_category', { length: 48 })
      .$type<FeedbackResolutionCategory>()
      .notNull(),
    taskStatus: varchar('task_status', { length: 40 })
      .$type<FeedbackTriageTaskStatus>()
      .notNull()
      .default('PENDING_TRIAGE'),
    affectedSourceId: uuid('affected_source_id').references(() => knowledgeSources.id, {
      onDelete: 'set null',
    }),
    cmsCorrectionNote: varchar('cms_correction_note', { length: 320 }),
    createdByStaffId: uuid('created_by_staff_id')
      .notNull()
      .references(() => staffAccounts.id, { onDelete: 'restrict' }),
    resolvedByStaffId: uuid('resolved_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('ai_feedback_triage_fb_uidx').on(table.feedbackId),
    index('ai_feedback_triage_status_idx').on(table.taskStatus, table.createdAt),
  ],
);

/**
 * Persisted AI/RAG evaluation runs capturing real measured scores without synthetic fabrication.
 */
export const aiEvaluationRuns = pgTable(
  'ai_evaluation_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    suiteName: varchar('suite_name', { length: 120 }).notNull(),
    scopeCategory: varchar('scope_category', { length: 64 }).notNull(),
    status: varchar('status', { length: 24 })
      .$type<EvaluationRunStatus>()
      .notNull()
      .default('NOT_EVALUATED'),
    totalCases: integer('total_cases').notNull().default(0),
    passedCases: integer('passed_cases').notNull().default(0),
    failedCases: integer('failed_cases').notNull().default(0),
    avgLatencyMs: integer('avg_latency_ms'),
    totalTokens: integer('total_tokens').notNull().default(0),
    estimatedCostInr: numericNumber('estimated_cost_inr', 12, 4)
      .notNull()
      .default(0),
    dimensionsJson: jsonb('dimensions_json')
      .$type<EvaluationDimensionResult[]>()
      .notNull()
      .default([]),
    triggeredByStaffId: uuid('triggered_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('ai_eval_runs_created_idx').on(table.createdAt)],
);

export const providerConnectivityChecks = pgTable(
  'provider_connectivity_checks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    providerKey: varchar('provider_key', { length: 64 }).notNull(),
    lastCheckStatus: varchar('last_check_status', { length: 24 })
      .$type<ProviderConnectivityStatus>()
      .notNull()
      .default('UNVERIFIED'),
    latencyMs: integer('latency_ms'),
    sanitizedErrorCode: varchar('sanitized_error_code', { length: 80 }),
    checkedByStaffId: uuid('checked_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    checkedAt: timestamp('checked_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('provider_conn_checks_key_uidx').on(table.providerKey),
  ],
);

export const systemHealthAlerts = pgTable(
  'system_health_alerts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    alertKey: varchar('alert_key', { length: 120 }).notNull(),
    category: varchar('category', { length: 48 }).notNull(),
    severity: varchar('severity', { length: 20 })
      .$type<HealthAlertSeverity>()
      .notNull(),
    summaryText: varchar('summary_text', { length: 320 }).notNull(),
    sourceEntityType: varchar('source_entity_type', { length: 48 }),
    sourceEntityId: varchar('source_entity_id', { length: 80 }),
    occurrenceCount: integer('occurrence_count').notNull().default(1),
    firstDetectedAt: timestamp('first_detected_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastDetectedAt: timestamp('last_detected_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    cooldownUntil: timestamp('cooldown_until', { withTimezone: true }),
    status: varchar('status', { length: 24 })
      .$type<'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED'>()
      .notNull()
      .default('ACTIVE'),
    acknowledgedByStaffId: uuid('acknowledged_by_staff_id').references(
      () => staffAccounts.id,
      { onDelete: 'set null' },
    ),
    acknowledgedAt: timestamp('acknowledged_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('system_health_alerts_key_uidx').on(table.alertKey),
    index('system_health_alerts_status_sev_idx').on(table.status, table.severity),
  ],
);
