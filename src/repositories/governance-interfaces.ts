import type {
  AiEvaluationRunEntity,
  EvaluationDimensionResult,
  EvaluationRunStatus,
  FeedbackResolutionCategory,
  FeedbackTriageTaskEntity,
  FeedbackTriageTaskStatus,
  HealthAlertSeverity,
  HospitalAssistantSettingsEntity,
  HospitalBudgetSettingsEntity,
  ProviderConnectivityCheckEntity,
  ProviderConnectivityStatus,
  SystemHealthAlertEntity,
} from '@/domain/governance/types';
import type { Locale } from '@/types/i18n';

export interface GovernanceOperationsRepository {
  // Assistant Settings
  getAssistantSettings(): Promise<HospitalAssistantSettingsEntity>;
  updateAssistantSettingsWithOptimisticLock(input: {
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
      readonly updatedByStaffId: string;
    };
    readonly now: Date;
  }): Promise<HospitalAssistantSettingsEntity>;

  // Centralised FinOps Budget Settings
  getBudgetSettings(): Promise<HospitalBudgetSettingsEntity>;
  updateBudgetSettingsWithOptimisticLock(input: {
    readonly expectedVersion: number;
    readonly patch: {
      readonly dailyAiRequestLimit: number;
      readonly dailyEmbeddingLimit: number;
      readonly monthlyAiCostLimitInr: number;
      readonly dailyCommunicationLimit: number;
      readonly monthlyCommunicationCostLimitInr: number;
      readonly whatsappDailyLimit: number;
      readonly smsDailyLimit: number;
      readonly emailDailyLimit: number;
      readonly maxConcurrentRequests: number;
      readonly communicationMaxRetries: number;
      readonly warningThreshold70Pct: boolean;
      readonly warningThreshold90Pct: boolean;
      readonly warningThreshold100Pct: boolean;
      readonly reminderEnabled: boolean;
      readonly reminderLeadHours: number;
      readonly secondReminderEnabled: boolean;
      readonly secondReminderLeadHours: number;
      readonly updatedByStaffId: string;
    };
    readonly now: Date;
  }): Promise<HospitalBudgetSettingsEntity>;

  // Feedback triage & review state
  markFeedbackReviewedAndUpsertTriage(input: {
    readonly feedbackId: string;
    readonly resolutionCategory: FeedbackResolutionCategory;
    readonly taskStatus: FeedbackTriageTaskStatus;
    readonly affectedSourceId: string | null;
    readonly cmsCorrectionNote: string | null;
    readonly staffId: string;
    readonly now: Date;
  }): Promise<FeedbackTriageTaskEntity>;
  listFeedbackTriageTasks(): Promise<ReadonlyArray<FeedbackTriageTaskEntity>>;

  // Evaluation runs
  createEvaluationRun(input: {
    readonly suiteName: string;
    readonly scopeCategory: string;
    readonly status: EvaluationRunStatus;
    readonly totalCases: number;
    readonly passedCases: number;
    readonly failedCases: number;
    readonly avgLatencyMs: number | null;
    readonly totalTokens: number;
    readonly estimatedCostInr: number;
    readonly dimensions: ReadonlyArray<EvaluationDimensionResult>;
    readonly triggeredByStaffId: string | null;
    readonly completedAt: Date | null;
  }): Promise<AiEvaluationRunEntity>;
  listEvaluationRuns(limit?: number): Promise<ReadonlyArray<AiEvaluationRunEntity>>;

  // Provider connectivity telemetry
  upsertProviderConnectivityCheck(input: {
    readonly providerKey: string;
    readonly lastCheckStatus: ProviderConnectivityStatus;
    readonly latencyMs: number | null;
    readonly sanitizedErrorCode: string | null;
    readonly checkedByStaffId: string | null;
    readonly checkedAt: Date;
  }): Promise<ProviderConnectivityCheckEntity>;
  listProviderConnectivityChecks(): Promise<
    ReadonlyArray<ProviderConnectivityCheckEntity>
  >;

  // Deduplicated system health alerts with cooldown tracking
  upsertHealthAlertWithCooldown(input: {
    readonly alertKey: string;
    readonly category: string;
    readonly severity: HealthAlertSeverity;
    readonly summaryText: string;
    readonly sourceEntityType: string | null;
    readonly sourceEntityId: string | null;
    readonly cooldownMinutes: number;
    readonly now: Date;
  }): Promise<SystemHealthAlertEntity>;
  listHealthAlerts(): Promise<ReadonlyArray<SystemHealthAlertEntity>>;
  acknowledgeHealthAlert(input: {
    readonly alertId: string;
    readonly staffId: string;
    readonly now: Date;
  }): Promise<SystemHealthAlertEntity>;
}
