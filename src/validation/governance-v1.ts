import { z } from 'zod';
import {
  COMMUNICATION_CHANNEL_TYPES,
  COMMUNICATION_PURPOSES,
  TEMPLATE_APPROVAL_STATUSES,
} from '@/domain/communications/types';

export const assistantSettingsUpdateSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    displayNameEn: z.string().trim().min(2).max(120),
    displayNameTe: z.string().trim().min(2).max(160),
    welcomeMessageEn: z.string().trim().min(10).max(600),
    welcomeMessageTe: z.string().trim().min(10).max(800),
    fallbackMessageEn: z.string().trim().min(10).max(600),
    fallbackMessageTe: z.string().trim().min(10).max(800),
    assistantEnabled: z.boolean(),
    deterministicOnlyMode: z.boolean(),
    externalGenerationEnabled: z.boolean(),
    feedbackEnabled: z.boolean(),
    preferredDefaultLocale: z.enum(['en', 'te']),
    maxTurnsPerSession: z.number().int().min(3).max(50),
    maxContextTokens: z.number().int().min(500).max(6000),
    maxOutputTokens: z.number().int().min(64).max(1024),
    requestTimeoutMs: z.number().int().min(2000).max(30000),
  })
  .strict();

export const promptDraftUpsertSchema = z
  .object({
    versionTag: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9._-]{3,64}$/, 'Use alphanumeric prompt tag format.'),
    instructionBody: z.string().trim().min(20).max(4000),
    evaluationReference: z.string().trim().max(160).nullable().optional(),
    targetStatus: z.enum(['DRAFT', 'REVIEWED']),
  })
  .strict();

export const promptActivateSchema = z
  .object({
    versionTag: z.string().trim().min(2).max(64),
    action: z.enum(['activate', 'rollback']),
  })
  .strict();

export const evaluationPrepareSchema = z
  .object({
    suiteName: z.string().trim().min(3).max(120),
    scopeCategory: z.string().trim().min(2).max(64),
    maxCases: z.number().int().min(1).max(200),
  })
  .strict();

export const feedbackTriageSchema = z
  .object({
    feedbackId: z.string().uuid(),
    resolutionCategory: z.enum([
      'accurate_no_change',
      'cms_content_update_needed',
      'knowledge_reindex_needed',
      'prompt_clarity_adjustment',
      'language_translation_fix',
      'duplicate_or_out_of_scope',
    ]),
    taskStatus: z.enum([
      'PENDING_TRIAGE',
      'CMS_CORRECTION_REQUESTED',
      'REVIEWED_NO_ACTION',
      'RESOLVED',
    ]),
    affectedSourceId: z.string().uuid().nullable().optional(),
    cmsCorrectionNote: z.string().trim().max(320).nullable().optional(),
  })
  .strict();

export const knowledgeReindexSchema = z
  .object({
    sourceId: z.string().uuid(),
    confirmedOperation: z.literal(true),
  })
  .strict();

export const embeddingJobRetrySchema = z
  .object({
    jobId: z.string().uuid(),
  })
  .strict();

export const indexActivationSchema = z
  .object({
    versionTag: z.string().trim().min(2).max(64),
    action: z.enum(['activate', 'rollback']),
    confirmedOperation: z.literal(true),
  })
  .strict();

export const outboxRetrySchema = z
  .object({
    outboxId: z.string().uuid(),
  })
  .strict();

export const communicationTemplateDraftSchema = z
  .object({
    templateKey: z
      .string()
      .trim()
      .regex(/^[a-z0-9_]{3,100}$/, 'Use lowercase snake_case templateKey.'),
    purpose: z.enum(COMMUNICATION_PURPOSES),
    channel: z.enum(COMMUNICATION_CHANNEL_TYPES),
    locale: z.enum(['en', 'te']),
    version: z.number().int().min(1).max(100),
    externalTemplateName: z.string().trim().max(120).nullable().optional(),
    dltTemplateId: z.string().trim().max(80).nullable().optional(),
    subjectTemplate: z.string().trim().max(240).nullable().optional(),
    bodyTemplate: z.string().trim().min(10).max(2000),
    allowedVariables: z.array(z.string().trim().min(1).max(40)).max(20),
  })
  .strict();

export const communicationTemplateApproveSchema = z
  .object({
    templateId: z.string().uuid(),
    approvalStatus: z.enum(TEMPLATE_APPROVAL_STATUSES),
  })
  .strict();

export const reminderSettingsUpdateSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    reminderEnabled: z.boolean(),
    reminderLeadHours: z.number().int().min(1).max(168),
    secondReminderEnabled: z.boolean(),
    secondReminderLeadHours: z.number().int().min(1).max(48),
  })
  .strict();

export const centralBudgetUpdateSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    dailyAiRequestLimit: z.number().int().min(1).max(100000),
    dailyEmbeddingLimit: z.number().int().min(1).max(500000),
    monthlyAiCostLimitInr: z.number().min(0).max(500000),
    dailyCommunicationLimit: z.number().int().min(1).max(100000),
    monthlyCommunicationCostLimitInr: z.number().min(0).max(500000),
    whatsappDailyLimit: z.number().int().min(0).max(50000),
    smsDailyLimit: z.number().int().min(0).max(50000),
    emailDailyLimit: z.number().int().min(0).max(50000),
    maxConcurrentRequests: z.number().int().min(1).max(50),
    communicationMaxRetries: z.number().int().min(0).max(10),
    warningThreshold70Pct: z.boolean(),
    warningThreshold90Pct: z.boolean(),
    warningThreshold100Pct: z.boolean(),
  })
  .strict();

export const providerCheckRequestSchema = z
  .object({
    providerKey: z.enum([
      'gemini_generation',
      'gemini_embeddings',
      'postgres_knowledge',
      'n8n_automation',
      'whatsapp_cloud',
      'resend_email',
      'sms_provider',
    ]),
  })
  .strict();

export const healthAlertAckSchema = z
  .object({
    alertId: z.string().uuid(),
  })
  .strict();
