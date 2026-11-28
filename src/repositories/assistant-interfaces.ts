import type {
  AiChatTelemetryEventEntity,
  AiChatUsageCounterEntity,
  AiPromptVersionEntity,
  AiResponseFeedbackEntity,
  AssistantAnswerType,
  AssistantIntentCode,
  AssistantSafetyClassification,
  ConversationResolutionPath,
  ConversationSessionEntity,
  ConversationSessionStatus,
  FeedbackRatingCategory,
  PromptVersionStatus,
  SanitizedConversationTurn,
} from '@/domain/assistant/types';
import type { SpecialitySlug } from '@/types/hospital';
import type { Locale } from '@/types/i18n';

export interface AssistantRepository {
  createSession(input: {
    readonly sessionTokenHash: string;
    readonly preferredLocale: Locale;
    readonly expiresAt: Date;
  }): Promise<ConversationSessionEntity>;

  findSessionByTokenHash(
    sessionTokenHash: string,
  ): Promise<ConversationSessionEntity | null>;

  updateSessionTurnState(input: {
    readonly sessionTokenHash: string;
    readonly preferredLocale: Locale;
    readonly lastIntent: AssistantIntentCode;
    readonly selectedSpecialitySlug: SpecialitySlug | null;
    readonly selectedConsultantSlug: string | null;
    readonly recentSafeTurns: ReadonlyArray<SanitizedConversationTurn>;
    readonly incrementTurnCountBy: number;
    readonly unsuccessfulTurnsCount: number;
    readonly lastInteractionAt: Date;
  }): Promise<ConversationSessionEntity | null>;

  endSessionByTokenHash(
    sessionTokenHash: string,
    endedAt: Date,
  ): Promise<ConversationSessionEntity | null>;

  purgeExpiredSessions(before: Date): Promise<number>;

  getActivePromptVersion(promptKey?: string): Promise<AiPromptVersionEntity | null>;
  listPromptVersions(promptKey?: string): Promise<ReadonlyArray<AiPromptVersionEntity>>;

  upsertPromptVersion(input: {
    readonly promptKey: string;
    readonly versionTag: string;
    readonly instructionBody: string;
    readonly status: PromptVersionStatus;
    readonly isActive: boolean;
    readonly approvedByStaffId?: string | null;
    readonly evaluationReference?: string | null;
    readonly rolledBackFromTag?: string | null;
  }): Promise<AiPromptVersionEntity>;

  activatePromptVersion(input: {
    readonly promptKey: string;
    readonly versionTag: string;
    readonly approvedByStaffId: string;
  }): Promise<AiPromptVersionEntity>;

  getOrCreateDailyChatUsageCounter(input: {
    readonly usageDateIst: string;
    readonly usageMonthIst: string;
    readonly providerName: string;
    readonly modelId: string;
  }): Promise<AiChatUsageCounterEntity>;

  getMonthlyChatUsageSummary(input: {
    readonly usageMonthIst: string;
    readonly providerName: string;
    readonly modelId: string;
  }): Promise<{
    readonly requestCount: number;
    readonly deterministicCount: number;
    readonly generationRequestCount: number;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly estimatedCostInr: number;
    readonly budgetExhaustedCount: number;
  }>;

  incrementChatUsageCounter(input: {
    readonly usageDateIst: string;
    readonly usageMonthIst: string;
    readonly providerName: string;
    readonly modelId: string;
    readonly addRequests: number;
    readonly addDeterministic: number;
    readonly addGenerationRequests: number;
    readonly addInputTokens: number;
    readonly addOutputTokens: number;
    readonly addCostInr: number;
    readonly addBudgetExhausted?: number;
  }): Promise<AiChatUsageCounterEntity>;

  recordChatTelemetryEvent(input: {
    readonly correlationId: string;
    readonly sessionIdHash: string;
    readonly locale: Locale;
    readonly intent: AssistantIntentCode;
    readonly answerType: AssistantAnswerType;
    readonly resolutionPath: ConversationResolutionPath;
    readonly safetyClassification: AssistantSafetyClassification;
    readonly providerName: string;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly latencyMs: number;
    readonly retrievalLatencyMs: number;
    readonly providerLatencyMs: number;
    readonly cacheHit: boolean;
    readonly providerFailed: boolean;
    readonly budgetExhausted: boolean;
    readonly rateLimited: boolean;
  }): Promise<AiChatTelemetryEventEntity>;

  listRecentTelemetryEvents(
    limit?: number,
  ): Promise<ReadonlyArray<AiChatTelemetryEventEntity>>;

  submitResponseFeedback(input: {
    readonly responseId: string;
    readonly sessionIdHash: string;
    readonly locale: Locale;
    readonly ratingCategory: FeedbackRatingCategory;
    readonly intent: AssistantIntentCode;
    readonly answerType: AssistantAnswerType;
  }): Promise<AiResponseFeedbackEntity>;

  listFeedback(filter?: {
    readonly ratingCategory?: FeedbackRatingCategory;
    readonly reviewStatus?: 'pending' | 'reviewed';
    readonly limit?: number;
  }): Promise<ReadonlyArray<AiResponseFeedbackEntity>>;

  markSessionStatusIfExpired(
    sessionTokenHash: string,
    status: ConversationSessionStatus,
  ): Promise<void>;
}
