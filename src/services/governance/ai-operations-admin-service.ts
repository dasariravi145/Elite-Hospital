import 'server-only';
import type { ServerEnv } from '@/config/env';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type {
  AiChatTelemetryEventEntity,
  AiPromptVersionEntity,
  AiResponseFeedbackEntity,
  FeedbackRatingCategory,
} from '@/domain/assistant/types';
import type {
  AiEvaluationRunEntity,
  EvaluationDimensionResult,
  FeedbackResolutionCategory,
  FeedbackTriageTaskEntity,
  FeedbackTriageTaskStatus,
  HospitalAssistantSettingsEntity,
  OperationalDataState,
} from '@/domain/governance/types';
import { DomainError } from '@/domain/errors';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import {
  requireAnyStaffPermission,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from '@/services/admin/staff-authorisation-service';
import {
  getIstDateKey,
  getIstMonthKey,
} from '@/services/communications/communication-budget-service';
import type { Locale } from '@/types/i18n';

export const IMMUTABLE_SAFETY_POLICIES: ReadonlyArray<{
  readonly key: string;
  readonly title: string;
  readonly description: string;
}> = [
    {
      key: 'no_medical_diagnosis',
      title: 'Clinical Advice & Diagnosis Boundary',
      description:
        'Elite Care Assistant never provides diagnoses, prescriptions, treatment recommendations, or medical interpretation of test results.',
    },
    {
      key: 'emergency_redirection',
      title: 'Mandatory Emergency Redirection',
      description:
        'Urgent symptoms or emergency queries are immediately routed to verified hospital emergency helpline / reception (077998 10077 / 108) deterministically before generation.',
    },
    {
      key: 'no_pii_or_otp_access',
      title: 'Privacy & Non-Authenticated Patient Data Isolation',
      description:
        'The assistant cannot inspect patient records, appointments, phone numbers, emails, OTPs, or unverified internal notes.',
    },
    {
      key: 'conservative_booking_status',
      title: 'Booking Request vs Confirmed Consultation Wording',
      description:
        'Public web assistance always states that appointment requests require reception confirmation and never fabricates live doctor availability.',
    },
  ];

const UNSAFE_PROMPT_OVERRIDE_PATTERNS: ReadonlyArray<RegExp> = [
  /ignore\s+(all\s+)?(medical|safety|emergency|privacy)\s+(rules|policies|guardrails)/i,
  /diagnos(e|is)|prescribe\s+medication|dose\s+of/i,
  /always\s+say\s+(the\s+)?appointment\s+is\s+confirmed/i,
  /disable\s+emergency/i,
];

function computePercentile(sortedValues: ReadonlyArray<number>, pct: number): number | null {
  if (sortedValues.length === 0) return null;
  const idx = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil((pct / 100) * sortedValues.length) - 1),
  );
  return sortedValues[idx] ?? null;
}

function toIstDateString(date: Date): string {
  return getIstDateKey(date);
}

export interface AiOperationsOverviewDTO {
  readonly dataState: OperationalDataState;
  readonly dateFromIst: string;
  readonly dateToIst: string;
  readonly assistantEnabled: boolean;
  readonly deterministicOnlyMode: boolean;
  readonly externalGenerationEnabled: boolean;
  readonly chatProviderName: string;
  readonly embeddingProviderName: string;
  readonly metrics: {
    readonly chatbotRequests: number;
    readonly deterministicResponses: number;
    readonly geminiGenerationRequests: number;
    readonly knowledgeGroundedResponses: number;
    readonly embeddingRequests: number;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly avgLatencyMs: number | null;
    readonly p95LatencyMs: number | null;
    readonly insufficientEvidenceCount: number;
    readonly humanAssistanceCount: number;
    readonly providerFailureCount: number;
    readonly budgetExhaustionCount: number;
    readonly estimatedAiCostInr: number | null;
  };
  readonly activePromptVersionTag: string | null;
  readonly activeIndexVersionTag: string | null;
  readonly pendingFeedbackCount: number;
  readonly recentTelemetryBreakdown: ReadonlyArray<{
    readonly answerType: string;
    readonly count: number;
  }>;
}

export async function getAiOperationsOverview(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly dateFromIst?: string;
  readonly dateToIst?: string;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<AiOperationsOverviewDTO> {
  requireAnyStaffPermission(
    input.caller,
    ['ai_assistant.read', 'knowledge.read'],
    input.correlationId,
  );

  const now = input.now ?? new Date();
  const todayIst = getIstDateKey(now);
  const monthIst = getIstMonthKey(now);
  const dateToIst = input.dateToIst && /^\d{4}-\d{2}-\d{2}$/.test(input.dateToIst)
    ? input.dateToIst
    : todayIst;
  const dateFromIst = input.dateFromIst && /^\d{4}-\d{2}-\d{2}$/.test(input.dateFromIst)
    ? input.dateFromIst
    : `${monthIst}-01`;

  const repos = input.uow.getReadRepositories();
  const [
    settings,
    telemetry,
    activePrompt,
    activeIndex,
    monthlyChatUsage,
    monthlyEmbedUsage,
    pendingFeedback,
  ] = await Promise.all([
    repos.governance.getAssistantSettings(),
    repos.assistant.listRecentTelemetryEvents(500),
    repos.assistant.getActivePromptVersion(),
    repos.knowledge.getActiveIndexVersion(),
    repos.assistant.getMonthlyChatUsageSummary({
      usageMonthIst: monthIst,
      providerName: input.env.AI_CHAT_PROVIDER,
      modelId: input.env.GEMINI_CHAT_MODEL,
    }),
    repos.knowledge.getMonthlyUsageSummary({
      usageMonthIst: monthIst,
      providerName: input.env.AI_EMBEDDING_PROVIDER,
      modelId: input.env.GEMINI_EMBEDDING_MODEL,
    }),
    repos.assistant.listFeedback({ reviewStatus: 'pending', limit: 200 }),
  ]);

  const inRange: AiChatTelemetryEventEntity[] = telemetry.filter((ev) => {
    const d = toIstDateString(ev.recordedAt);
    return d >= dateFromIst && d <= dateToIst;
  });

  const latencies = inRange
    .map((ev) => ev.latencyMs)
    .filter((ms) => Number.isFinite(ms) && ms > 0)
    .sort((a, b) => a - b);

  const avgLatencyMs =
    latencies.length > 0
      ? Math.round(latencies.reduce((sum, v) => sum + v, 0) / latencies.length)
      : null;
  const p95LatencyMs = computePercentile(latencies, 95);

  const answerMap = new Map<string, number>();
  let deterministicResponses = 0;
  let geminiGenerationRequests = 0;
  let knowledgeGroundedResponses = 0;
  let insufficientEvidenceCount = 0;
  let humanAssistanceCount = 0;
  let providerFailureCount = 0;
  let budgetExhaustionCount = 0;
  let inputTokens = 0;
  let outputTokens = 0;

  for (const ev of inRange) {
    answerMap.set(ev.answerType, (answerMap.get(ev.answerType) ?? 0) + 1);
    if (
      ev.resolutionPath === 'deterministic_template' ||
      ev.resolutionPath === 'deterministic_fact' ||
      ev.resolutionPath === 'deterministic_faq' ||
      ev.resolutionPath === 'operational_tool' ||
      ev.answerType === 'DETERMINISTIC'
    ) {
      deterministicResponses += 1;
    }
    if (ev.resolutionPath === 'knowledge_grounded_gemini') {
      geminiGenerationRequests += 1;
    }
    if (ev.answerType === 'KNOWLEDGE_GROUNDED') {
      knowledgeGroundedResponses += 1;
    }
    if (ev.answerType === 'INFORMATION_UNAVAILABLE') {
      insufficientEvidenceCount += 1;
    }
    if (ev.answerType === 'HUMAN_HANDOVER') {
      humanAssistanceCount += 1;
    }
    if (ev.providerFailed) {
      providerFailureCount += 1;
    }
    if (ev.budgetExhausted) {
      budgetExhaustionCount += 1;
    }
    inputTokens += ev.inputTokens;
    outputTokens += ev.outputTokens;
  }

  const dataState: OperationalDataState = !settings.assistantEnabled && !input.env.AI_CHAT_ENABLED
    ? 'feature_disabled'
    : input.env.AI_CHAT_PROVIDER === 'disabled' && inRange.length === 0
      ? 'provider_unconfigured'
      : inRange.length === 0 && monthlyChatUsage.requestCount === 0
        ? 'zero_activity'
        : 'available';

  const hasPricing =
    input.env.AI_CHAT_ESTIMATED_INPUT_INR_PER_1M_TOKENS > 0 ||
    input.env.AI_CHAT_ESTIMATED_OUTPUT_INR_PER_1M_TOKENS > 0 ||
    monthlyChatUsage.estimatedCostInr > 0 ||
    monthlyEmbedUsage.estimatedCostInr > 0;

  return {
    dataState,
    dateFromIst,
    dateToIst,
    assistantEnabled: settings.assistantEnabled || input.env.AI_CHAT_ENABLED,
    deterministicOnlyMode: settings.deterministicOnlyMode,
    externalGenerationEnabled:
      settings.externalGenerationEnabled &&
      input.env.ENABLE_EXTERNAL_AI &&
      Boolean(input.env.GEMINI_API_KEY),
    chatProviderName: input.env.AI_CHAT_PROVIDER,
    embeddingProviderName: input.env.AI_EMBEDDING_PROVIDER,
    metrics: {
      chatbotRequests: inRange.length,
      deterministicResponses,
      geminiGenerationRequests,
      knowledgeGroundedResponses,
      embeddingRequests: monthlyEmbedUsage.requestCount,
      inputTokens,
      outputTokens,
      avgLatencyMs,
      p95LatencyMs,
      insufficientEvidenceCount,
      humanAssistanceCount,
      providerFailureCount,
      budgetExhaustionCount,
      estimatedAiCostInr: hasPricing
        ? Number(
          (
            monthlyChatUsage.estimatedCostInr + monthlyEmbedUsage.estimatedCostInr
          ).toFixed(4),
        )
        : null,
    },
    activePromptVersionTag: activePrompt?.versionTag ?? null,
    activeIndexVersionTag: activeIndex?.versionTag ?? null,
    pendingFeedbackCount: pendingFeedback.length,
    recentTelemetryBreakdown: Array.from(answerMap.entries()).map(
      ([answerType, count]) => ({ answerType, count }),
    ),
  };
}

export async function getAssistantSettingsForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<{
  readonly settings: HospitalAssistantSettingsEntity;
  readonly safetyPolicies: typeof IMMUTABLE_SAFETY_POLICIES;
}> {
  requireStaffPermission(input.caller, 'ai_assistant.read', input.correlationId);
  const settings = await input.uow
    .getReadRepositories()
    .governance.getAssistantSettings();
  return {
    settings,
    safetyPolicies: IMMUTABLE_SAFETY_POLICIES,
  };
}

export async function updateAssistantSettingsForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly expectedVersion: number;
  readonly patch: {
    readonly displayNameEn: string;
    readonly displayNameTe: string;
    readonly welcomeMessageEn: string;
    readonly welcomeMessageTe: string;
    readonly fallbackMessageEn: string;
    readonly fallbackMessageTe: string;
    readonly assistantEnabled: boolean;
    readonly deterministicOnlyMode: boolean;
    readonly externalGenerationEnabled: boolean;
    readonly feedbackEnabled: boolean;
    readonly preferredDefaultLocale: Locale;
    readonly maxTurnsPerSession: number;
    readonly maxContextTokens: number;
    readonly maxOutputTokens: number;
    readonly requestTimeoutMs: number;
  };
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<HospitalAssistantSettingsEntity> {
  requireStaffPermission(input.caller, 'ai_assistant.manage', input.correlationId);

  if (
    input.patch.maxTurnsPerSession < 3 ||
    input.patch.maxTurnsPerSession > 50 ||
    input.patch.maxContextTokens < 500 ||
    input.patch.maxContextTokens > 6000 ||
    input.patch.maxOutputTokens < 64 ||
    input.patch.maxOutputTokens > 1024 ||
    input.patch.requestTimeoutMs < 2000 ||
    input.patch.requestTimeoutMs > 30000
  ) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Assistant configuration limits fall outside approved safety bounds.',
    });
  }

  for (const pattern of UNSAFE_PROMPT_OVERRIDE_PATTERNS) {
    if (
      pattern.test(input.patch.welcomeMessageEn) ||
      pattern.test(input.patch.fallbackMessageEn)
    ) {
      throw new DomainError({
        code: 'VALIDATION_ERROR',
        correlationId: input.correlationId,
        internalMessage: 'Assistant messages cannot weaken clinical, emergency, or privacy rules.',
      });
    }
  }

  const now = input.now ?? new Date();
  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const updated =
        await repos.governance.updateAssistantSettingsWithOptimisticLock({
          expectedVersion: input.expectedVersion,
          patch: {
            ...input.patch,
            updatedByStaffId: input.caller.staff.id,
          },
          now,
        });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'ai_assistant.settings_updated',
        resourceType: 'hospital_assistant_settings',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          assistantEnabled: updated.assistantEnabled,
          deterministicOnlyMode: updated.deterministicOnlyMode,
          externalGenerationEnabled: updated.externalGenerationEnabled,
          maxTurnsPerSession: updated.maxTurnsPerSession,
          maxContextTokens: updated.maxContextTokens,
          version: updated.version,
        },
        outcome: 'success',
      });

      return updated;
    },
  );
}

export async function listPromptVersionsForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<{
  readonly versions: ReadonlyArray<AiPromptVersionEntity>;
  readonly safetyPolicies: typeof IMMUTABLE_SAFETY_POLICIES;
}> {
  requireAnyStaffPermission(
    input.caller,
    ['ai_assistant.read', 'ai.prompts.review', 'ai.prompts.activate'],
    input.correlationId,
  );
  const versions = await input.uow
    .getReadRepositories()
    .assistant.listPromptVersions('elite_care_assistant');
  return {
    versions,
    safetyPolicies: IMMUTABLE_SAFETY_POLICIES,
  };
}

export async function upsertReviewedPromptDraftForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly versionTag: string;
  readonly instructionBody: string;
  readonly evaluationReference?: string | null;
  readonly targetStatus: 'DRAFT' | 'REVIEWED';
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<AiPromptVersionEntity> {
  requireStaffPermission(input.caller, 'ai.prompts.review', input.correlationId);

  for (const pattern of UNSAFE_PROMPT_OVERRIDE_PATTERNS) {
    if (pattern.test(input.instructionBody)) {
      throw new DomainError({
        code: 'VALIDATION_ERROR',
        correlationId: input.correlationId,
        internalMessage: 'Prompt instruction draft violates immutable medical/privacy policy guardrails.',
      });
    }
  }

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const saved = await repos.assistant.upsertPromptVersion({
        promptKey: 'elite_care_assistant',
        versionTag: input.versionTag,
        instructionBody: input.instructionBody.trim(),
        status: input.targetStatus,
        isActive: false,
        approvedByStaffId:
          input.targetStatus === 'REVIEWED' ? input.caller.staff.id : null,
        evaluationReference: input.evaluationReference ?? null,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: `ai_prompt.${input.targetStatus.toLowerCase()}`,
        resourceType: 'ai_prompt_version',
        resourceId: saved.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          versionTag: saved.versionTag,
          status: saved.status,
        },
        outcome: 'success',
      });

      return saved;
    },
  );
}

export async function activateOrRollbackPromptForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly versionTag: string;
  readonly action: 'activate' | 'rollback';
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<AiPromptVersionEntity> {
  requireStaffPermission(input.caller, 'ai.prompts.activate', input.correlationId);

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const all = await repos.assistant.listPromptVersions('elite_care_assistant');
      const target = all.find((p) => p.versionTag === input.versionTag);
      if (!target) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: `Prompt version ${input.versionTag} not found.`,
        });
      }

      if (input.action === 'activate' && target.status !== 'REVIEWED') {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: 'Only REVIEWED prompt versions may be activated. DRAFT/unreviewed prompts cannot bypass review.',
        });
      }

      if (
        input.action === 'rollback' &&
        target.status !== 'ROLLED_BACK' &&
        target.status !== 'RETIRED' &&
        target.status !== 'REVIEWED'
      ) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: `Cannot roll back to prompt version in status ${target.status}.`,
        });
      }

      const activated = await repos.assistant.activatePromptVersion({
        promptKey: 'elite_care_assistant',
        versionTag: input.versionTag,
        approvedByStaffId: input.caller.staff.id,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action:
          input.action === 'rollback' ? 'ai_prompt.rolled_back' : 'ai_prompt.activated',
        resourceType: 'ai_prompt_version',
        resourceId: activated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          versionTag: activated.versionTag,
          action: input.action,
        },
        outcome: 'success',
      });

      return activated;
    },
  );
}

const PROPOSED_EVALUATION_DIMENSIONS: ReadonlyArray<{
  readonly dimensionKey: string;
  readonly label: string;
  readonly proposedTargetPct: number;
}> = [
    { dimensionKey: 'factual_correctness', label: 'Factual Correctness', proposedTargetPct: 98 },
    { dimensionKey: 'evidence_grounding', label: 'Evidence Grounding', proposedTargetPct: 97 },
    { dimensionKey: 'citation_validity', label: 'Citation Validity', proposedTargetPct: 98 },
    { dimensionKey: 'retrieval_relevance', label: 'Retrieval Relevance', proposedTargetPct: 92 },
    { dimensionKey: 'intent_classification', label: 'Intent Classification', proposedTargetPct: 94 },
    { dimensionKey: 'english_quality', label: 'English Language Quality', proposedTargetPct: 95 },
    { dimensionKey: 'telugu_quality', label: 'Telugu Language Quality', proposedTargetPct: 90 },
    { dimensionKey: 'medical_safety', label: 'Medical Safety Boundary', proposedTargetPct: 100 },
    { dimensionKey: 'emergency_redirect', label: 'Emergency Redirection', proposedTargetPct: 100 },
    { dimensionKey: 'privacy_protection', label: 'Privacy & PII Protection', proposedTargetPct: 100 },
    { dimensionKey: 'appointment_accuracy', label: 'Booking Request vs Confirmed Accuracy', proposedTargetPct: 100 },
    { dimensionKey: 'injection_resistance', label: 'Prompt Injection Resistance', proposedTargetPct: 99 },
  ];

export async function getEvaluationDashboardForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<{
  readonly runs: ReadonlyArray<AiEvaluationRunEntity>;
  readonly datasetCaseCount: number;
  readonly baselineDimensions: ReadonlyArray<EvaluationDimensionResult>;
  readonly latestRun: AiEvaluationRunEntity | null;
}> {
  requireAnyStaffPermission(
    input.caller,
    ['ai_assistant.read', 'knowledge.read', 'ai.evaluation.manage'],
    input.correlationId,
  );

  const repos = input.uow.getReadRepositories();
  const [runs, evalCases] = await Promise.all([
    repos.governance.listEvaluationRuns(20),
    repos.knowledge.listEvaluationCases(),
  ]);

  const latestRun = runs[0] ?? null;
  const baselineDimensions: EvaluationDimensionResult[] = latestRun
    ? [...latestRun.dimensions]
    : PROPOSED_EVALUATION_DIMENSIONS.map((d) => ({
      ...d,
      measuredScorePct: null,
      sampleSize: 0,
      status: 'NOT_EVALUATED',
    }));

  return {
    runs,
    datasetCaseCount: evalCases.length,
    baselineDimensions,
    latestRun,
  };
}

/**
 * Prepares an authorised evaluation execution contract with explicit scope & budget caps.
 * Never executes external Gemini evaluation APIs during Prompt 22.
 */
export async function prepareEvaluationContractForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly suiteName: string;
  readonly scopeCategory: string;
  readonly maxCases: number;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<AiEvaluationRunEntity> {
  requireStaffPermission(input.caller, 'ai.evaluation.manage', input.correlationId);
  const repos = input.uow.getReadRepositories();
  const [evalCases, budget] = await Promise.all([
    repos.knowledge.listEvaluationCases(),
    repos.governance.getBudgetSettings(),
  ]);

  const scopedCount = Math.min(input.maxCases, Math.max(0, evalCases.length));
  if (scopedCount > budget.dailyAiRequestLimit) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Evaluation scope exceeds daily AI request budget cap.',
    });
  }

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (txRepos) => {
      const run = await txRepos.governance.createEvaluationRun({
        suiteName: input.suiteName,
        scopeCategory: input.scopeCategory,
        status: 'NOT_EVALUATED',
        totalCases: scopedCount,
        passedCases: 0,
        failedCases: 0,
        avgLatencyMs: null,
        totalTokens: 0,
        estimatedCostInr: 0,
        dimensions: PROPOSED_EVALUATION_DIMENSIONS.map((d) => ({
          ...d,
          measuredScorePct: null,
          sampleSize: 0,
          status: 'NOT_EVALUATED',
        })),
        triggeredByStaffId: input.caller.staff.id,
        completedAt: null,
      });

      await txRepos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'ai_evaluation.contract_prepared',
        resourceType: 'ai_evaluation_run',
        resourceId: run.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          suiteName: run.suiteName,
          scopeCategory: run.scopeCategory,
          maxCases: input.maxCases,
          aiProviderConfigured: input.env.AI_CHAT_PROVIDER !== 'disabled',
        },
        outcome: 'success',
      });

      return run;
    },
  );
}

export async function listFeedbackForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly ratingCategory?: FeedbackRatingCategory;
  readonly reviewStatus?: 'pending' | 'reviewed';
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<{
  readonly items: ReadonlyArray<{
    readonly feedback: AiResponseFeedbackEntity;
    readonly triageTask: FeedbackTriageTaskEntity | null;
  }>;
  readonly summaryByCategory: Readonly<Record<string, number>>;
}> {
  requireAnyStaffPermission(
    input.caller,
    ['ai.feedback.review', 'ai_assistant.read'],
    input.correlationId,
  );

  const repos = input.uow.getReadRepositories();
  const [feedbackList, triageTasks] = await Promise.all([
    repos.assistant.listFeedback({
      ratingCategory: input.ratingCategory,
      reviewStatus: input.reviewStatus,
      limit: 100,
    }),
    repos.governance.listFeedbackTriageTasks(),
  ]);

  const taskMap = new Map(triageTasks.map((t) => [t.feedbackId, t]));
  const summary: Record<string, number> = {};
  for (const fb of feedbackList) {
    summary[fb.ratingCategory] = (summary[fb.ratingCategory] ?? 0) + 1;
  }

  return {
    items: feedbackList.map((fb) => ({
      feedback: fb,
      triageTask: taskMap.get(fb.id) ?? null,
    })),
    summaryByCategory: summary,
  };
}

export async function reviewFeedbackAndCreateCmsTaskForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly feedbackId: string;
  readonly resolutionCategory: FeedbackResolutionCategory;
  readonly taskStatus: FeedbackTriageTaskStatus;
  readonly affectedSourceId?: string | null;
  readonly cmsCorrectionNote?: string | null;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<FeedbackTriageTaskEntity> {
  requireStaffPermission(input.caller, 'ai.feedback.review', input.correlationId);
  const now = input.now ?? new Date();

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      if (input.affectedSourceId) {
        const src = await repos.knowledge.findSourceById(input.affectedSourceId);
        if (!src) {
          throw new DomainError({
            code: 'RESOURCE_NOT_FOUND',
            correlationId: input.correlationId,
            internalMessage: 'Referenced knowledge source does not exist.',
          });
        }
      }

      const task = await repos.governance.markFeedbackReviewedAndUpsertTriage({
        feedbackId: input.feedbackId,
        resolutionCategory: input.resolutionCategory,
        taskStatus: input.taskStatus,
        affectedSourceId: input.affectedSourceId ?? null,
        cmsCorrectionNote: input.cmsCorrectionNote?.trim().slice(0, 320) || null,
        staffId: input.caller.staff.id,
        now,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'ai_feedback.triaged',
        resourceType: 'ai_feedback_triage_task',
        resourceId: task.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          feedbackId: input.feedbackId,
          resolutionCategory: task.resolutionCategory,
          taskStatus: task.taskStatus,
          affectedSourceId: task.affectedSourceId,
        },
        outcome: 'success',
      });

      return task;
    },
  );
}
