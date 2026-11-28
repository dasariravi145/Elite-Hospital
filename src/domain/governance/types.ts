import type { NotificationLifecycleStatus } from '@/domain/communications/types';
import type { ApprovedKnowledgeSourceType, KnowledgeIngestionStatus } from '@/domain/knowledge/types';
import type { Locale } from '@/types/i18n';

export type OperationalDataState =
  | 'available'
  | 'zero_activity'
  | 'data_unavailable'
  | 'provider_unconfigured'
  | 'feature_disabled'
  | 'permission_restricted';

export type HealthAlertSeverity = 'INFORMATION' | 'WARNING' | 'CRITICAL';

export type ProviderConnectivityStatus =
  | 'UNVERIFIED'
  | 'OPERATIONAL'
  | 'DEGRADED'
  | 'DISABLED'
  | 'FAILED';

export interface HospitalAssistantSettingsEntity {
  readonly id: string;
  readonly singletonKey: string;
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
  readonly updatedByStaffId: string | null;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface HospitalBudgetSettingsEntity {
  readonly id: string;
  readonly singletonKey: string;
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
  readonly updatedByStaffId: string | null;
  readonly updatedAt: Date;
  readonly version: number;
}

export type FeedbackTriageTaskStatus =
  | 'PENDING_TRIAGE'
  | 'CMS_CORRECTION_REQUESTED'
  | 'REVIEWED_NO_ACTION'
  | 'RESOLVED';

export type FeedbackResolutionCategory =
  | 'accurate_no_change'
  | 'cms_content_update_needed'
  | 'knowledge_reindex_needed'
  | 'prompt_clarity_adjustment'
  | 'language_translation_fix'
  | 'duplicate_or_out_of_scope';

export interface FeedbackTriageTaskEntity {
  readonly id: string;
  readonly feedbackId: string;
  readonly resolutionCategory: FeedbackResolutionCategory;
  readonly taskStatus: FeedbackTriageTaskStatus;
  readonly affectedSourceId: string | null;
  readonly cmsCorrectionNote: string | null;
  readonly createdByStaffId: string;
  readonly resolvedByStaffId: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export type EvaluationRunStatus =
  | 'NOT_EVALUATED'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export interface EvaluationDimensionResult {
  readonly dimensionKey: string;
  readonly label: string;
  readonly proposedTargetPct: number;
  readonly measuredScorePct: number | null;
  readonly sampleSize: number;
  readonly status: 'NOT_EVALUATED' | 'MEETS_TARGET' | 'BELOW_TARGET';
}

export interface AiEvaluationRunEntity {
  readonly id: string;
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
  readonly createdAt: Date;
}

export interface ProviderConnectivityCheckEntity {
  readonly id: string;
  readonly providerKey: string;
  readonly lastCheckStatus: ProviderConnectivityStatus;
  readonly latencyMs: number | null;
  readonly sanitizedErrorCode: string | null;
  readonly checkedByStaffId: string | null;
  readonly checkedAt: Date;
}

export interface SystemHealthAlertEntity {
  readonly id: string;
  readonly alertKey: string;
  readonly category: string;
  readonly severity: HealthAlertSeverity;
  readonly summaryText: string;
  readonly sourceEntityType: string | null;
  readonly sourceEntityId: string | null;
  readonly occurrenceCount: number;
  readonly firstDetectedAt: Date;
  readonly lastDetectedAt: Date;
  readonly cooldownUntil: Date | null;
  readonly status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';
  readonly acknowledgedByStaffId: string | null;
  readonly acknowledgedAt: Date | null;
}

export interface KnowledgeSourceAdminListItem {
  readonly id: string;
  readonly sourceKey: string;
  readonly titleEn: string;
  readonly titleTe: string;
  readonly sourceType: ApprovedKnowledgeSourceType;
  readonly primaryLocale: Locale;
  readonly publicationStatus: string;
  readonly verificationStatus: string;
  readonly knowledgeEligible: boolean;
  readonly contentRevision: number;
  readonly indexedRevision: number | null;
  readonly isRevisionStale: boolean;
  readonly ingestionStatus: KnowledgeIngestionStatus;
  readonly chunkCount: number;
  readonly activeIndexVersion: string;
  readonly embeddingModelId: string | null;
  readonly embeddingConfigVersion: string | null;
  readonly lastVerifiedAtIso: string | null;
  readonly lastIndexedAtIso: string | null;
  readonly lastErrorCode: string;
}

export interface DeterministicCostInsightDTO {
  readonly insightKey: string;
  readonly severity: HealthAlertSeverity;
  readonly category: 'ai' | 'knowledge' | 'communications' | 'automation';
  readonly title: string;
  readonly evidenceSummary: string;
  readonly recommendedAction: string;
}

export type ExpenditureValuationStatus =
  | 'estimated'
  | 'verified_billing'
  | 'unavailable_pricing'
  | 'unreconciled'
  | 'fixed_subscription';

export interface FinOpsCostLineItem {
  readonly category: 'ai_generation' | 'ai_embeddings' | 'whatsapp' | 'sms' | 'email' | 'n8n_automation';
  readonly label: string;
  readonly usageCount: number;
  readonly unitDetail: string;
  readonly estimatedCostInr: number | null;
  readonly valuationStatus: ExpenditureValuationStatus;
}

export interface UnifiedFailureItemDTO {
  readonly id: string;
  readonly domain:
    | 'outbox'
    | 'communication_delivery'
    | 'knowledge_ingestion'
    | 'reminder_job';
  readonly failureCategory: string;
  readonly recoveryClassification:
    | 'retryable'
    | 'permanent'
    | 'requires_config_fix'
    | 'requires_manual_review'
    | 'delivery_unknown'
    | 'expired';
  readonly referenceCode: string;
  readonly sanitizedErrorCode: string;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly canRetrySafely: boolean;
  readonly occurredAtIso: string;
}

export interface AutomationWorkflowCatalogItemDTO {
  readonly workflowKey: string;
  readonly name: string;
  readonly purpose: string;
  readonly triggerType: 'webhook' | 'subworkflow' | 'schedule';
  readonly expectedEvents: ReadonlyArray<string>;
  readonly configuredStatus: 'configured' | 'disabled' | 'unverified';
  readonly lastActivityIso: string | null;
  readonly recentFailureCount: number;
}

export interface ProviderHealthSummaryDTO {
  readonly providerKey:
    | 'gemini_generation'
    | 'gemini_embeddings'
    | 'postgres_knowledge'
    | 'n8n_automation'
    | 'whatsapp_cloud'
    | 'resend_email'
    | 'sms_provider';
  readonly displayName: string;
  readonly isConfigured: boolean;
  readonly isEnabled: boolean;
  readonly lastCheckStatus: ProviderConnectivityStatus;
  readonly lastCheckedAtIso: string | null;
  readonly lastSuccessfulOperationIso: string | null;
  readonly sanitizedErrorCode: string | null;
  readonly capabilitySummary: string;
}

export interface NotificationChannelBreakdownDTO {
  readonly channel: 'whatsapp' | 'email' | 'sms' | 'internal_staff';
  readonly pendingCount: number;
  readonly acceptedCount: number;
  readonly deliveredCount: number;
  readonly failedCount: number;
  readonly unknownCount: number;
  readonly suppressedCount: number;
  readonly estimatedCostInr: number | null;
}

export type CommunicationsStatusCounts = Partial<
  Record<NotificationLifecycleStatus, number>
>;
