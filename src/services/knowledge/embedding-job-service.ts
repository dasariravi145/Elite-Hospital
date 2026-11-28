import 'server-only';
import type {
  EmbeddingProvider,
  KnowledgeChunkEntity,
  KnowledgeEmbeddingJobEntity,
  KnowledgeSafeErrorCode,
} from '@/domain/knowledge/types';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { KnowledgeRepository } from '@/repositories/knowledge-interfaces';
import {
  checkEmbeddingBudget,
  recordEmbeddingUsage,
} from './embedding-budget-service';
import { estimateApproximateTokenCount } from './semantic-chunking-service';
import { sharedKnowledgeQueryCache } from './knowledge-cache-service';

export interface ProcessEmbeddingJobsBatchResult {
  readonly status: 'completed' | 'provider_disabled' | 'budget_exhausted' | 'no_jobs';
  readonly claimedCount: number;
  readonly reusedFromCacheCount: number;
  readonly embeddedCount: number;
  readonly retryScheduledCount: number;
  readonly deadLetterFailedCount: number;
  readonly activatedRevisionsCount: number;
}

export function computeRetryBackoffDelayMs(
  attemptCount: number,
  jitterSeed = 0.25,
): number {
  const safeAttempt = Math.max(1, attemptCount);
  const exponential = Math.min(300_000, 15_000 * Math.pow(2, safeAttempt - 1));
  const clampedJitter = Math.max(0, Math.min(0.5, jitterSeed));
  return Math.round(exponential * (1 + clampedJitter));
}

async function tryPromoteRevisionIfAllChunksEmbedded(input: {
  readonly repo: KnowledgeRepository;
  readonly documentRevisionId: string;
  readonly sourceId: string;
  readonly provider: EmbeddingProvider;
  readonly now: Date;
}): Promise<boolean> {
  const revision = await input.repo.findRevisionById(input.documentRevisionId);
  if (!revision) return false;

  const chunks = await input.repo.listChunksByRevision(revision.id);
  if (chunks.length === 0) return false;

  for (const chunk of chunks) {
    const existing = await input.repo.findReusableEmbeddingByChecksum({
      chunkChecksum: chunk.chunkChecksum,
      providerName: input.provider.config.providerName,
      modelId: input.provider.config.modelId,
      configVersion: input.provider.config.configVersion,
      dimensions: input.provider.config.dimensions,
    });
    if (!existing) {
      return false;
    }
  }

  await input.repo.activateRevisionAndDeactivatePrior({
    documentId: revision.documentId,
    revisionId: revision.id,
  });

  const source = await input.repo.findSourceById(input.sourceId);
  if (source) {
    await input.repo.upsertSource({
      sourceKey: source.sourceKey,
      sourceType: source.sourceType,
      cmsResourceType: source.cmsResourceType,
      cmsResourceId: source.cmsResourceId,
      contentRevision: source.contentRevision,
      title: source.title,
      primaryLocale: source.primaryLocale,
      publicUrl: source.publicUrl,
      verificationStatus: source.verificationStatus,
      publicationStatus: source.publicationStatus,
      clinicalReviewStatus: source.clinicalReviewStatus,
      knowledgeEligible: source.knowledgeEligible,
      contentChecksum: source.contentChecksum,
      ingestionStatus: 'INGESTED',
      activeDocumentRevisionId: revision.id,
      activeIndexVersion: source.activeIndexVersion,
      embeddingModelId: input.provider.config.modelId,
      embeddingConfigVersion: input.provider.config.configVersion,
      lastSourceUpdatedAt: source.lastSourceUpdatedAt,
      lastVerifiedAt: source.lastVerifiedAt,
      reverificationDueAt: source.reverificationDueAt,
      lastIndexedAt: input.now,
      lastErrorCode: 'NONE',
    });
    sharedKnowledgeQueryCache.invalidateBySourceKey(source.sourceKey);
  }

  return true;
}

/**
 * Processes persistent PostgreSQL embedding jobs in bounded batches with:
 * - lease concurrency locking & stale lease recovery,
 * - content-checksum vector reuse across identical edits,
 * - strict daily request & monthly INR budget enforcement,
 * - zero-downtime revision promotion only after every chunk vector is persisted.
 */
export async function processEmbeddingJobsBatch(input: {
  readonly uow: UnitOfWorkManager;
  readonly provider: EmbeddingProvider;
  readonly workerId: string;
  readonly limit?: number;
  readonly leaseDurationMs?: number;
  readonly indexVersion?: string;
  readonly estimatedInrPer1kTokens?: number;
  readonly now?: Date;
}): Promise<ProcessEmbeddingJobsBatchResult> {
  const now = input.now ?? new Date();
  const limit = Math.max(1, Math.min(100, input.limit ?? input.provider.config.batchSize));
  const leaseDurationMs = Math.max(15_000, input.leaseDurationMs ?? 60_000);

  const claimed = await input.uow.inTransaction(
    { correlationId: `emb-claim-${input.workerId}` },
    async (repos) =>
      repos.knowledge.claimPendingEmbeddingJobs({
        workerId: input.workerId,
        now,
        leaseDurationMs,
        limit,
        indexVersion: input.indexVersion,
      }),
  );

  if (claimed.length === 0) {
    return {
      status: 'no_jobs',
      claimedCount: 0,
      reusedFromCacheCount: 0,
      embeddedCount: 0,
      retryScheduledCount: 0,
      deadLetterFailedCount: 0,
      activatedRevisionsCount: 0,
    };
  }

  if (!input.provider.isAvailable()) {
    await input.uow.inTransaction(
      { correlationId: `emb-disabled-${input.workerId}` },
      async (repos) => {
        for (const job of claimed) {
          await repos.knowledge.updateEmbeddingJobOutcome({
            jobId: job.id,
            workerId: input.workerId,
            jobStatus: 'PENDING',
            attemptCount: job.attemptCount,
            nextRetryAt: null,
            safeErrorCode: 'PROVIDER_DISABLED',
            completedAt: null,
          });
        }
      },
    );

    return {
      status: 'provider_disabled',
      claimedCount: claimed.length,
      reusedFromCacheCount: 0,
      embeddedCount: 0,
      retryScheduledCount: 0,
      deadLetterFailedCount: 0,
      activatedRevisionsCount: 0,
    };
  }

  let reusedFromCacheCount = 0;
  let embeddedCount = 0;
  let retryScheduledCount = 0;
  let deadLetterFailedCount = 0;
  let budgetExhaustedHit = false;
  const touchedRevisions = new Map<string, string>();

  const chunkByRevision = new Map<string, Map<string, KnowledgeChunkEntity>>();
  const jobsNeedingProvider: Array<{
    readonly job: KnowledgeEmbeddingJobEntity;
    readonly chunk: KnowledgeChunkEntity;
  }> = [];

  await input.uow.inTransaction(
    { correlationId: `emb-prepare-${input.workerId}` },
    async (repos) => {
    for (const job of claimed) {
      if (
        job.modelId !== input.provider.config.modelId ||
        job.dimensions !== input.provider.config.dimensions ||
        job.configVersion !== input.provider.config.configVersion
      ) {
        const errorCode: KnowledgeSafeErrorCode =
          job.dimensions !== input.provider.config.dimensions
            ? 'DIMENSION_MISMATCH'
            : 'MODEL_INCOMPATIBLE';
        await repos.knowledge.updateEmbeddingJobOutcome({
          jobId: job.id,
          workerId: input.workerId,
          jobStatus: 'FAILED',
          attemptCount: job.attemptCount + 1,
          nextRetryAt: null,
          safeErrorCode: errorCode,
          completedAt: null,
        });
        deadLetterFailedCount += 1;
        continue;
      }

      const reusable = await repos.knowledge.findReusableEmbeddingByChecksum({
        chunkChecksum: job.chunkChecksum,
        providerName: input.provider.config.providerName,
        modelId: input.provider.config.modelId,
        configVersion: input.provider.config.configVersion,
        dimensions: input.provider.config.dimensions,
      });

      if (reusable) {
        await repos.knowledge.upsertChunkEmbedding({
          chunkId: job.chunkId,
          chunkChecksum: job.chunkChecksum,
          indexVersion: job.indexVersion,
          providerName: input.provider.config.providerName,
          modelId: input.provider.config.modelId,
          configVersion: input.provider.config.configVersion,
          dimensions: input.provider.config.dimensions,
          vectorValues: reusable.vectorValues,
        });
        await repos.knowledge.updateEmbeddingJobOutcome({
          jobId: job.id,
          workerId: input.workerId,
          jobStatus: 'COMPLETED',
          attemptCount: job.attemptCount + 1,
          nextRetryAt: null,
          safeErrorCode: 'NONE',
          completedAt: now,
        });
        reusedFromCacheCount += 1;
        touchedRevisions.set(job.documentRevisionId, job.sourceId);
        continue;
      }

      let chunkMap = chunkByRevision.get(job.documentRevisionId);
      if (!chunkMap) {
        const revChunks = await repos.knowledge.listChunksByRevision(
          job.documentRevisionId,
        );
        chunkMap = new Map(revChunks.map((c) => [c.id, c]));
        chunkByRevision.set(job.documentRevisionId, chunkMap);
      }

      const chunk = chunkMap.get(job.chunkId);
      if (!chunk) {
        await repos.knowledge.updateEmbeddingJobOutcome({
          jobId: job.id,
          workerId: input.workerId,
          jobStatus: 'FAILED',
          attemptCount: job.attemptCount + 1,
          nextRetryAt: null,
          safeErrorCode: 'STORAGE_ERROR',
          completedAt: null,
        });
        deadLetterFailedCount += 1;
        continue;
      }

      jobsNeedingProvider.push({ job, chunk });
    }
  });

  const batchSize = Math.max(1, input.provider.config.batchSize);
  for (let offset = 0; offset < jobsNeedingProvider.length; offset += batchSize) {
    const slice = jobsNeedingProvider.slice(offset, offset + batchSize);
    const sliceChars = slice.reduce((acc, item) => acc + item.chunk.chunkText.length, 0);
    const sliceTokens = slice.reduce(
      (acc, item) =>
        acc +
        (item.chunk.approxTokenCount > 0
          ? item.chunk.approxTokenCount
          : estimateApproximateTokenCount(item.chunk.chunkText, item.chunk.locale)),
      0,
    );
    const estimatedCostInr =
      ((input.estimatedInrPer1kTokens ?? 0) * sliceTokens) / 1000;

    const budgetOk = await input.uow.inTransaction(
      { correlationId: `emb-budget-${input.workerId}-${offset}` },
      async (repos) => {
      const check = await checkEmbeddingBudget({
        repo: repos.knowledge,
        providerName: input.provider.config.providerName,
        modelId: input.provider.config.modelId,
        requestedRequests: 1,
        estimatedIncrementalCostInr: estimatedCostInr,
        now,
      });

      if (!check.allowed) {
        await recordEmbeddingUsage({
          repo: repos.knowledge,
          providerName: input.provider.config.providerName,
          modelId: input.provider.config.modelId,
          addRequests: 0,
          addChars: 0,
          addTokens: 0,
          addBudgetExhausted: 1,
          now,
        });
        for (const item of slice) {
          const nextAttempt = item.job.attemptCount + 1;
          const retryAt = new Date(
            now.getTime() + computeRetryBackoffDelayMs(nextAttempt, 0.2),
          );
          await repos.knowledge.updateEmbeddingJobOutcome({
            jobId: item.job.id,
            workerId: input.workerId,
            jobStatus:
              nextAttempt >= item.job.maxAttempts ? 'FAILED' : 'RETRY_SCHEDULED',
            attemptCount: nextAttempt,
            nextRetryAt: nextAttempt >= item.job.maxAttempts ? null : retryAt,
            safeErrorCode: 'BUDGET_EXHAUSTED',
            completedAt: null,
          });
          if (nextAttempt >= item.job.maxAttempts) {
            deadLetterFailedCount += 1;
          } else {
            retryScheduledCount += 1;
          }
        }
        return false;
      }

      return true;
    });

    if (!budgetOk) {
      budgetExhaustedHit = true;
      continue;
    }

    const batchResult = await input.provider.embedBatch({
      texts: slice.map((item) => item.chunk.chunkText),
      taskType: 'RETRIEVAL_DOCUMENT',
    });

    await input.uow.inTransaction(
    { correlationId: `emb-prepare-${input.workerId}` },
    async (repos) => {
      if (!batchResult.ok) {
        for (let i = 0; i < slice.length; i++) {
          const item = slice[i]!;
          const nextAttempt = item.job.attemptCount + 1;
          const shouldDeadLetter =
            !batchResult.retryable || nextAttempt >= item.job.maxAttempts;
          const retryAt = shouldDeadLetter
            ? null
            : new Date(
                now.getTime() +
                  computeRetryBackoffDelayMs(nextAttempt, (i % 5) * 0.1),
              );
          await repos.knowledge.updateEmbeddingJobOutcome({
            jobId: item.job.id,
            workerId: input.workerId,
            jobStatus: shouldDeadLetter ? 'FAILED' : 'RETRY_SCHEDULED',
            attemptCount: nextAttempt,
            nextRetryAt: retryAt,
            safeErrorCode: batchResult.errorCode,
            completedAt: null,
          });
          if (shouldDeadLetter) {
            deadLetterFailedCount += 1;
          } else {
            retryScheduledCount += 1;
          }
        }
        return;
      }

      await recordEmbeddingUsage({
        repo: repos.knowledge,
        providerName: input.provider.config.providerName,
        modelId: input.provider.config.modelId,
        addRequests: 1,
        addChars: sliceChars,
        addTokens: sliceTokens,
        addCostInr: estimatedCostInr,
        now,
      });

      for (let i = 0; i < slice.length; i++) {
        const item = slice[i]!;
        const vector = batchResult.vectors[i];
        if (!vector || vector.length !== input.provider.config.dimensions) {
          await repos.knowledge.updateEmbeddingJobOutcome({
            jobId: item.job.id,
            workerId: input.workerId,
            jobStatus: 'FAILED',
            attemptCount: item.job.attemptCount + 1,
            nextRetryAt: null,
            safeErrorCode: 'DIMENSION_MISMATCH',
            completedAt: null,
          });
          deadLetterFailedCount += 1;
          continue;
        }

        await repos.knowledge.upsertChunkEmbedding({
          chunkId: item.chunk.id,
          chunkChecksum: item.chunk.chunkChecksum,
          indexVersion: item.job.indexVersion,
          providerName: input.provider.config.providerName,
          modelId: input.provider.config.modelId,
          configVersion: input.provider.config.configVersion,
          dimensions: input.provider.config.dimensions,
          vectorValues: vector,
        });
        await repos.knowledge.updateEmbeddingJobOutcome({
          jobId: item.job.id,
          workerId: input.workerId,
          jobStatus: 'COMPLETED',
          attemptCount: item.job.attemptCount + 1,
          nextRetryAt: null,
          safeErrorCode: 'NONE',
          completedAt: now,
        });
        embeddedCount += 1;
        touchedRevisions.set(item.job.documentRevisionId, item.job.sourceId);
      }
    });
  }

  let activatedRevisionsCount = 0;
  if (touchedRevisions.size > 0) {
    await input.uow.inTransaction(
    { correlationId: `emb-prepare-${input.workerId}` },
    async (repos) => {
      for (const [revId, sourceId] of touchedRevisions.entries()) {
        const activated = await tryPromoteRevisionIfAllChunksEmbedded({
          repo: repos.knowledge,
          documentRevisionId: revId,
          sourceId,
          provider: input.provider,
          now,
        });
        if (activated) activatedRevisionsCount += 1;
      }
    });
  }

  return {
    status: budgetExhaustedHit ? 'budget_exhausted' : 'completed',
    claimedCount: claimed.length,
    reusedFromCacheCount,
    embeddedCount,
    retryScheduledCount,
    deadLetterFailedCount,
    activatedRevisionsCount,
  };
}
