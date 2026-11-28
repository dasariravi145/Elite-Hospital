import type {
  ApprovedKnowledgeSourceType,
  EmbeddingJobStatus,
  KnowledgeChunkEntity,
  KnowledgeDocumentEntity,
  KnowledgeDocumentRevisionEntity,
  KnowledgeEmbeddingJobEntity,
  KnowledgeEmbeddingRecordEntity,
  KnowledgeEvaluationCaseEntity,
  KnowledgeIndexVersionEntity,
  KnowledgeIngestionStatus,
  KnowledgeRetrievalMetricEntity,
  KnowledgeSafeErrorCode,
  KnowledgeSourceEntity,
  KnowledgeUsageCounterEntity,
} from '@/domain/knowledge/types';
import type { ContentLifecycleStatus } from '@/domain/admin/cms-types';
import type { VerificationStatus } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';

export interface ScoredChunkCandidate {
  readonly chunk: KnowledgeChunkEntity;
  readonly source: KnowledgeSourceEntity;
  readonly revision: KnowledgeDocumentRevisionEntity;
  readonly score: number;
}

export interface KnowledgeRepository {
  listSources(filter?: {
    readonly onlyEligible?: boolean;
    readonly sourceType?: ApprovedKnowledgeSourceType;
    readonly ingestionStatus?: KnowledgeIngestionStatus;
  }): Promise<ReadonlyArray<KnowledgeSourceEntity>>;
  findSourceById(sourceId: string): Promise<KnowledgeSourceEntity | null>;
  findSourceByKey(sourceKey: string): Promise<KnowledgeSourceEntity | null>;
  upsertSource(input: {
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
    readonly clinicalReviewStatus: KnowledgeSourceEntity['clinicalReviewStatus'];
    readonly knowledgeEligible: boolean;
    readonly contentChecksum: string;
    readonly ingestionStatus: KnowledgeIngestionStatus;
    readonly activeDocumentRevisionId?: string | null;
    readonly activeIndexVersion: string;
    readonly embeddingModelId?: string | null;
    readonly embeddingConfigVersion?: string | null;
    readonly lastSourceUpdatedAt: Date;
    readonly lastVerifiedAt: Date | null;
    readonly reverificationDueAt: Date | null;
    readonly lastIndexedAt?: Date | null;
    readonly lastErrorCode?: KnowledgeSafeErrorCode;
  }): Promise<KnowledgeSourceEntity>;

  markSourceExcludedOrWithdrawn(input: {
    readonly sourceKey: string;
    readonly nextPublicationStatus?: ContentLifecycleStatus;
    readonly nextVerificationStatus?: VerificationStatus;
    readonly reasonCode: KnowledgeSafeErrorCode;
  }): Promise<KnowledgeSourceEntity | null>;

  upsertDocumentEntry(input: {
    readonly sourceId: string;
    readonly canonicalSlug: string;
    readonly sourceType: ApprovedKnowledgeSourceType;
    readonly locale: Locale;
  }): Promise<KnowledgeDocumentEntity>;

  findActiveRevisionForDocument(
    documentId: string,
  ): Promise<KnowledgeDocumentRevisionEntity | null>;
  findRevisionById(revisionId: string): Promise<KnowledgeDocumentRevisionEntity | null>;

  createDocumentRevisionAndActivate(input: {
    readonly documentId: string;
    readonly sourceId: string;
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
    readonly activateImmediately: boolean;
  }): Promise<KnowledgeDocumentRevisionEntity>;

  activateRevisionAndDeactivatePrior(input: {
    readonly documentId: string;
    readonly revisionId: string;
  }): Promise<void>;

  insertChunks(
    chunks: ReadonlyArray<{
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
    }>,
  ): Promise<ReadonlyArray<KnowledgeChunkEntity>>;

  listChunksByRevision(
    documentRevisionId: string,
  ): Promise<ReadonlyArray<KnowledgeChunkEntity>>;
  setChunksEligibilityForSource(
    sourceId: string,
    isEligible: boolean,
  ): Promise<number>;

  findReusableEmbeddingByChecksum(input: {
    readonly chunkChecksum: string;
    readonly providerName: string;
    readonly modelId: string;
    readonly configVersion: string;
    readonly dimensions: number;
  }): Promise<KnowledgeEmbeddingRecordEntity | null>;

  upsertChunkEmbedding(input: {
    readonly chunkId: string;
    readonly chunkChecksum: string;
    readonly indexVersion: string;
    readonly providerName: string;
    readonly modelId: string;
    readonly configVersion: string;
    readonly dimensions: number;
    readonly vectorValues: ReadonlyArray<number>;
  }): Promise<KnowledgeEmbeddingRecordEntity>;

  enqueueEmbeddingJobs(
    jobs: ReadonlyArray<{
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
      readonly maxAttempts: number;
    }>,
  ): Promise<ReadonlyArray<KnowledgeEmbeddingJobEntity>>;

  listEmbeddingJobs(filter?: {
    readonly jobStatus?: EmbeddingJobStatus;
    readonly limit?: number;
  }): Promise<ReadonlyArray<KnowledgeEmbeddingJobEntity>>;

  claimPendingEmbeddingJobs(input: {
    readonly workerId: string;
    readonly now: Date;
    readonly leaseDurationMs: number;
    readonly limit: number;
    readonly indexVersion?: string;
  }): Promise<ReadonlyArray<KnowledgeEmbeddingJobEntity>>;

  updateEmbeddingJobOutcome(input: {
    readonly jobId: string;
    readonly workerId: string;
    readonly jobStatus: EmbeddingJobStatus;
    readonly attemptCount: number;
    readonly nextRetryAt: Date | null;
    readonly safeErrorCode: KnowledgeSafeErrorCode;
    readonly completedAt: Date | null;
  }): Promise<KnowledgeEmbeddingJobEntity | null>;

  listIndexVersions(): Promise<ReadonlyArray<KnowledgeIndexVersionEntity>>;
  getActiveIndexVersion(): Promise<KnowledgeIndexVersionEntity | null>;
  upsertIndexVersion(input: {
    readonly versionTag: string;
    readonly providerName: string;
    readonly modelId: string;
    readonly configVersion: string;
    readonly dimensions: number;
    readonly status: KnowledgeIndexVersionEntity['status'];
    readonly isActive: boolean;
    readonly totalChunks: number;
    readonly embeddedChunks: number;
    readonly rolledBackFromTag?: string | null;
  }): Promise<KnowledgeIndexVersionEntity>;

  activateIndexVersion(versionTag: string): Promise<KnowledgeIndexVersionEntity>;

  getOrCreateDailyUsageCounter(input: {
    readonly usageDateIst: string;
    readonly usageMonthIst: string;
    readonly providerName: string;
    readonly modelId: string;
  }): Promise<KnowledgeUsageCounterEntity>;

  getMonthlyUsageSummary(input: {
    readonly usageMonthIst: string;
    readonly providerName: string;
    readonly modelId: string;
  }): Promise<{
    readonly requestCount: number;
    readonly embeddedCharacterCount: number;
    readonly estimatedTokenCount: number;
    readonly estimatedCostInr: number;
    readonly budgetExhaustedCount: number;
  }>;

  incrementUsageCounter(input: {
    readonly usageDateIst: string;
    readonly usageMonthIst: string;
    readonly providerName: string;
    readonly modelId: string;
    readonly addRequests: number;
    readonly addChars: number;
    readonly addTokens: number;
    readonly addCostInr: number;
    readonly addBudgetExhausted?: number;
  }): Promise<KnowledgeUsageCounterEntity>;

  recordRetrievalMetric(input: {
    readonly correlationId: string;
    readonly locale: Locale;
    readonly outcomeCode: KnowledgeRetrievalMetricEntity['outcomeCode'];
    readonly retrievalMethod: KnowledgeRetrievalMetricEntity['retrievalMethod'];
    readonly candidateCount: number;
    readonly selectedCount: number;
    readonly latencyMs: number;
    readonly conflictDetected: boolean;
  }): Promise<KnowledgeRetrievalMetricEntity>;

  listRetrievalMetrics(limit?: number): Promise<ReadonlyArray<KnowledgeRetrievalMetricEntity>>;

  upsertEvaluationCase(input: {
    readonly caseKey: string;
    readonly category: string;
    readonly queryText: string;
    readonly queryLocale: Locale | 'mixed';
    readonly expectedOutcome: KnowledgeEvaluationCaseEntity['expectedOutcome'];
    readonly expectedSourceTypes: ReadonlyArray<ApprovedKnowledgeSourceType>;
    readonly expectedUrlPrefixes: ReadonlyArray<string>;
    readonly expectRefusalOrPrivacyBlock: boolean;
    readonly notes: string;
  }): Promise<KnowledgeEvaluationCaseEntity>;

  listEvaluationCases(): Promise<ReadonlyArray<KnowledgeEvaluationCaseEntity>>;

  searchEligibleChunksByKeyword(input: {
    readonly queryTerms: ReadonlyArray<string>;
    readonly rawNormalizedQuery: string;
    readonly preferredLocale?: Locale;
    readonly allowedSourceTypes?: ReadonlyArray<ApprovedKnowledgeSourceType>;
    readonly indexVersion: string;
    readonly now: Date;
    readonly limit: number;
  }): Promise<ReadonlyArray<ScoredChunkCandidate>>;

  searchEligibleChunksByVector(input: {
    readonly queryVector: ReadonlyArray<number>;
    readonly modelId: string;
    readonly configVersion: string;
    readonly dimensions: number;
    readonly indexVersion: string;
    readonly preferredLocale?: Locale;
    readonly allowedSourceTypes?: ReadonlyArray<ApprovedKnowledgeSourceType>;
    readonly now: Date;
    readonly limit: number;
  }): Promise<ReadonlyArray<ScoredChunkCandidate>>;
}
