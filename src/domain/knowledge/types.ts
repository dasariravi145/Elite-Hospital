import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';
import type { ContentLifecycleStatus } from '@/domain/admin/cms-types';

export const APPROVED_KNOWLEDGE_SOURCE_TYPES = [
  'hospital_fact',
  'hospital_introduction',
  'speciality_profile',
  'consultant_profile',
  'opd_schedule_policy',
  'consultation_policy',
  'treatment_guide',
  'hospital_facility',
  'faq_entry',
  'patient_guide',
  'admission_policy',
  'insurance_guidance',
  'health_checkup_guidance',
  'contact_information',
  'hospital_announcement',
  'health_education_article',
  'appointment_request_policy',
] as const;

export type ApprovedKnowledgeSourceType =
  (typeof APPROVED_KNOWLEDGE_SOURCE_TYPES)[number];

export const KNOWLEDGE_INGESTION_STATUSES = [
  'PENDING',
  'INGESTED',
  'STALE',
  'FAILED',
  'EXCLUDED',
] as const;

export type KnowledgeIngestionStatus =
  (typeof KNOWLEDGE_INGESTION_STATUSES)[number];

export const EMBEDDING_JOB_STATUSES = [
  'PENDING',
  'PROCESSING',
  'COMPLETED',
  'RETRY_SCHEDULED',
  'FAILED',
  'CANCELLED',
] as const;

export type EmbeddingJobStatus = (typeof EMBEDDING_JOB_STATUSES)[number];

export const KNOWLEDGE_INDEX_VERSION_STATUSES = [
  'BUILDING',
  'READY',
  'ACTIVE',
  'ROLLED_BACK',
  'RETIRED',
] as const;

export type KnowledgeIndexVersionStatus =
  (typeof KNOWLEDGE_INDEX_VERSION_STATUSES)[number];

export const KNOWLEDGE_SAFE_ERROR_CODES = [
  'NONE',
  'SOURCE_INELIGIBLE',
  'PRIVATE_CONTENT_BLOCKED',
  'NORMALISATION_ERROR',
  'PROVIDER_DISABLED',
  'PROVIDER_TIMEOUT',
  'PROVIDER_RATE_LIMITED',
  'PROVIDER_UNAVAILABLE',
  'DIMENSION_MISMATCH',
  'MODEL_INCOMPATIBLE',
  'BUDGET_EXHAUSTED',
  'CONFLICT_DETECTED',
  'STORAGE_ERROR',
] as const;

export type KnowledgeSafeErrorCode =
  (typeof KNOWLEDGE_SAFE_ERROR_CODES)[number];

export const RETRIEVAL_OUTCOME_CODES = [
  'EXACT_ANSWER_AVAILABLE',
  'RELEVANT_EVIDENCE_AVAILABLE',
  'INSUFFICIENT_EVIDENCE',
  'CONFLICTING_INFORMATION',
  'KNOWLEDGE_UNAVAILABLE',
  'BUDGET_LIMIT_REACHED',
  'UNSAFE_QUERY',
] as const;

export type RetrievalOutcomeCode = (typeof RETRIEVAL_OUTCOME_CODES)[number];

export type RetrievalMethodCode =
  | 'deterministic_fact'
  | 'deterministic_faq'
  | 'hybrid_keyword_vector'
  | 'keyword_only'
  | 'vector_only'
  | 'abstained';

export interface KnowledgeSourceEntity {
  readonly id: string;
  readonly sourceKey: string;
  readonly sourceType: ApprovedKnowledgeSourceType;
  readonly cmsResourceType: string;
  readonly cmsResourceId: string;
  readonly contentRevision: number;
  readonly title: LocalizedText;
  readonly primaryLocale: Locale;
  readonly publicUrl: string;
  readonly verificationStatus: VerificationStatus;
  readonly publicationStatus: ContentLifecycleStatus;
  readonly clinicalReviewStatus: 'not_required' | 'pending' | 'approved' | 'rejected';
  readonly knowledgeEligible: boolean;
  readonly contentChecksum: string;
  readonly ingestionStatus: KnowledgeIngestionStatus;
  readonly activeDocumentRevisionId: string | null;
  readonly activeIndexVersion: string;
  readonly embeddingModelId: string | null;
  readonly embeddingConfigVersion: string | null;
  readonly lastSourceUpdatedAt: Date;
  readonly lastVerifiedAt: Date | null;
  readonly reverificationDueAt: Date | null;
  readonly lastIndexedAt: Date | null;
  readonly lastErrorCode: KnowledgeSafeErrorCode;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface KnowledgeDocumentEntity {
  readonly id: string;
  readonly sourceId: string;
  readonly canonicalSlug: string;
  readonly sourceType: ApprovedKnowledgeSourceType;
  readonly locale: Locale;
  readonly activeRevisionId: string | null;
  readonly isActive: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface KnowledgeDocumentRevisionEntity {
  readonly id: string;
  readonly documentId: string;
  readonly sourceId: string;
  readonly revisionNumber: number;
  readonly sourceContentRevision: number;
  readonly title: string;
  readonly normalizedText: string;
  readonly publicUrl: string;
  readonly locale: Locale;
  readonly contentChecksum: string;
  readonly metadataJson: Readonly<Record<string, unknown>>;
  readonly verificationStatus: VerificationStatus;
  readonly publicationStatus: ContentLifecycleStatus;
  readonly clinicalReviewApproved: boolean;
  readonly effectiveFrom: Date | null;
  readonly expiresAt: Date | null;
  readonly isActiveForRetrieval: boolean;
  readonly supersededAt: Date | null;
  readonly createdAt: Date;
}

export interface KnowledgeChunkEntity {
  readonly id: string;
  readonly sourceId: string;
  readonly documentRevisionId: string;
  readonly chunkSequence: number;
  readonly sectionTitle: string;
  readonly sourceType: ApprovedKnowledgeSourceType;
  readonly locale: Locale;
  readonly chunkText: string;
  readonly searchLexemes: string;
  readonly publicUrl: string;
  readonly chunkChecksum: string;
  readonly approxTokenCount: number;
  readonly verifiedAt: Date | null;
  readonly publishedAt: Date | null;
  readonly expiresAt: Date | null;
  readonly indexVersion: string;
  readonly isEligibleForRetrieval: boolean;
  readonly createdAt: Date;
}

export interface KnowledgeEmbeddingRecordEntity {
  readonly id: string;
  readonly chunkId: string;
  readonly chunkChecksum: string;
  readonly indexVersion: string;
  readonly providerName: string;
  readonly modelId: string;
  readonly configVersion: string;
  readonly dimensions: number;
  readonly vectorValues: ReadonlyArray<number>;
  readonly createdAt: Date;
}

export interface KnowledgeEmbeddingJobEntity {
  readonly id: string;
  readonly idempotencyKey: string;
  readonly sourceId: string;
  readonly documentRevisionId: string;
  readonly chunkId: string;
  readonly chunkChecksum: string;
  readonly indexVersion: string;
  readonly providerName: string;
  readonly modelId: string;
  readonly configVersion: string;
  readonly dimensions: number;
  readonly jobStatus: EmbeddingJobStatus;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly leasedByWorkerId: string | null;
  readonly leaseExpiresAt: Date | null;
  readonly nextRetryAt: Date | null;
  readonly safeErrorCode: KnowledgeSafeErrorCode;
  readonly completedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface KnowledgeIndexVersionEntity {
  readonly id: string;
  readonly versionTag: string;
  readonly providerName: string;
  readonly modelId: string;
  readonly configVersion: string;
  readonly dimensions: number;
  readonly status: KnowledgeIndexVersionStatus;
  readonly isActive: boolean;
  readonly totalChunks: number;
  readonly embeddedChunks: number;
  readonly activatedAt: Date | null;
  readonly rolledBackFromTag: string | null;
  readonly createdAt: Date;
}

export interface KnowledgeUsageCounterEntity {
  readonly id: string;
  readonly usageDateIst: string;
  readonly usageMonthIst: string;
  readonly providerName: string;
  readonly modelId: string;
  readonly requestCount: number;
  readonly embeddedCharacterCount: number;
  readonly estimatedTokenCount: number;
  readonly estimatedCostInr: number;
  readonly budgetExhaustedCount: number;
  readonly updatedAt: Date;
}

export interface KnowledgeRetrievalMetricEntity {
  readonly id: string;
  readonly correlationId: string;
  readonly locale: Locale;
  readonly outcomeCode: RetrievalOutcomeCode;
  readonly retrievalMethod: RetrievalMethodCode;
  readonly candidateCount: number;
  readonly selectedCount: number;
  readonly latencyMs: number;
  readonly conflictDetected: boolean;
  readonly recordedAt: Date;
}

export interface KnowledgeEvaluationCaseEntity {
  readonly id: string;
  readonly caseKey: string;
  readonly category: string;
  readonly queryText: string;
  readonly queryLocale: Locale | 'mixed';
  readonly expectedOutcome: RetrievalOutcomeCode;
  readonly expectedSourceTypes: ReadonlyArray<ApprovedKnowledgeSourceType>;
  readonly expectedUrlPrefixes: ReadonlyArray<string>;
  readonly expectRefusalOrPrivacyBlock: boolean;
  readonly notes: string;
  readonly createdAt: Date;
}

export interface NormalizedKnowledgeSection {
  readonly sectionTitle: string;
  readonly bodyText: string;
  readonly isFaqPair?: boolean;
  readonly isShortFact?: boolean;
}

export interface AuthoritativeKnowledgeSourceInput {
  readonly sourceKey: string;
  readonly sourceType: ApprovedKnowledgeSourceType;
  readonly cmsResourceType: string;
  readonly cmsResourceId: string;
  readonly contentRevision: number;
  readonly title: LocalizedText;
  readonly primaryLocale: Locale;
  readonly publicUrl: string;
  readonly verificationStatus: VerificationStatus;
  readonly publicationStatus: ContentLifecycleStatus;
  readonly clinicalReviewStatus: 'not_required' | 'pending' | 'approved' | 'rejected';
  readonly knowledgeEligible: boolean;
  readonly lastUpdatedAt: Date;
  readonly verifiedAt: Date | null;
  readonly reverificationDueAt: Date | null;
  readonly effectiveFrom?: Date | null;
  readonly sectionsByLocale: {
    readonly en: ReadonlyArray<NormalizedKnowledgeSection>;
    readonly te: ReadonlyArray<NormalizedKnowledgeSection>;
  };
  readonly relatedSpecialitySlugs?: ReadonlyArray<SpecialitySlug>;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export type EmbeddingTaskType = 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY';

export interface EmbeddingProviderConfig {
  readonly providerName: 'disabled' | 'gemini' | 'deterministic_test';
  readonly modelId: string;
  readonly configVersion: string;
  readonly dimensions: number;
  readonly batchSize: number;
  readonly timeoutMs: number;
  readonly maxRetries: number;
}

export interface SingleEmbeddingResult {
  readonly ok: true;
  readonly vector: ReadonlyArray<number>;
  readonly dimensions: number;
  readonly modelId: string;
  readonly configVersion: string;
  readonly approxInputChars: number;
}

export interface BatchEmbeddingResult {
  readonly ok: true;
  readonly vectors: ReadonlyArray<ReadonlyArray<number>>;
  readonly dimensions: number;
  readonly modelId: string;
  readonly configVersion: string;
  readonly totalInputChars: number;
}

export interface EmbeddingProviderFailure {
  readonly ok: false;
  readonly errorCode: KnowledgeSafeErrorCode;
  readonly retryable: boolean;
  readonly message: string;
}

export interface EmbeddingProvider {
  readonly config: EmbeddingProviderConfig;
  isAvailable(): boolean;
  embedText(input: {
    readonly text: string;
    readonly taskType: EmbeddingTaskType;
  }): Promise<SingleEmbeddingResult | EmbeddingProviderFailure>;
  embedBatch(input: {
    readonly texts: ReadonlyArray<string>;
    readonly taskType: EmbeddingTaskType;
  }): Promise<BatchEmbeddingResult | EmbeddingProviderFailure>;
}

export interface KnowledgeCitationDTO {
  readonly citationId: string;
  readonly sourceTitle: string;
  readonly sectionTitle: string;
  readonly publicUrl: string;
  readonly locale: Locale;
  readonly contentType: ApprovedKnowledgeSourceType;
  readonly contentRevision: number;
  readonly verifiedAtIso: string | null;
  readonly evidenceExcerpt: string;
}

export interface RetrievedEvidenceChunkDTO {
  readonly chunkId: string;
  readonly sourceKey: string;
  readonly sourceType: ApprovedKnowledgeSourceType;
  readonly sourceTitle: string;
  readonly sectionTitle: string;
  readonly publicUrl: string;
  readonly locale: Locale;
  readonly text: string;
  readonly approxTokenCount: number;
  readonly score: number;
  readonly matchSource: 'keyword' | 'vector' | 'hybrid';
  readonly verifiedAtIso: string | null;
  readonly contentRevision: number;
}

export interface DeterministicKnowledgeAnswerDTO {
  readonly answerType: 'hospital_fact' | 'approved_faq';
  readonly text: LocalizedText;
  readonly sourceTitle: string;
  readonly publicUrl: string;
  readonly verificationStatus: VerificationStatus;
  readonly caveat?: LocalizedText;
}

export interface KnowledgeConflictSummary {
  readonly factOrTopicKey: string;
  readonly reason: string;
  readonly candidateUrls: ReadonlyArray<string>;
}

export interface KnowledgeRetrievalRequest {
  readonly query: string;
  readonly preferredLocale?: Locale;
  readonly allowedSourceTypes?: ReadonlyArray<ApprovedKnowledgeSourceType>;
  readonly maxResults?: number;
  readonly contextTokenBudget?: number;
  readonly indexVersion?: string;
  readonly correlationId: string;
}

export interface KnowledgeRetrievalResponse {
  readonly outcome: RetrievalOutcomeCode;
  readonly retrievalMethod: RetrievalMethodCode;
  readonly sanitizedQuery: string;
  readonly detectedLanguage: Locale | 'mixed';
  readonly deterministicAnswer: DeterministicKnowledgeAnswerDTO | null;
  readonly evidenceChunks: ReadonlyArray<RetrievedEvidenceChunkDTO>;
  readonly citations: ReadonlyArray<KnowledgeCitationDTO>;
  readonly formattedContextText: string;
  readonly totalContextTokensApprox: number;
  readonly insufficientEvidenceReason: string | null;
  readonly conflicts: ReadonlyArray<KnowledgeConflictSummary>;
  readonly requiresLiveOperationalLookup: boolean;
  readonly recommendedLiveOperationalScope:
    | 'appointment_availability'
    | 'consultant_directory'
    | null;
  readonly cacheHit: boolean;
  readonly latencyMs: number;
}

export interface KnowledgeHealthSnapshotDTO {
  readonly activeIndexVersion: string;
  readonly embeddingProvider: string;
  readonly embeddingModelId: string;
  readonly embeddingDimensions: number;
  readonly embeddingEnabled: boolean;
  readonly eligibleSourcesCount: number;
  readonly indexedSourcesCount: number;
  readonly staleSourcesCount: number;
  readonly activeChunksCount: number;
  readonly pendingJobsCount: number;
  readonly failedJobsCount: number;
  readonly dailyRequestsUsed: number;
  readonly dailyRequestsBudget: number;
  readonly monthlyEstimatedCostInr: number;
  readonly monthlyCostLimitInr: number;
  readonly retrievalStats: {
    readonly deterministicCount: number;
    readonly hybridOrKeywordCount: number;
    readonly vectorOnlyCount: number;
    readonly insufficientEvidenceCount: number;
  };
}
