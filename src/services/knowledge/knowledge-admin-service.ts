import 'server-only';
import { getServerEnv } from '@/config/env';
import type { AdminPermissionCode } from '@/domain/admin/rbac';
import { DomainError } from '@/domain/errors';
import type {
  ApprovedKnowledgeSourceType,
  EmbeddingJobStatus,
  EmbeddingProvider,
  KnowledgeEmbeddingJobEntity,
  KnowledgeHealthSnapshotDTO,
  KnowledgeIndexVersionEntity,
  KnowledgeIngestionStatus,
  KnowledgeSourceEntity,
} from '@/domain/knowledge/types';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import { getIstCalendarKeys } from './embedding-budget-service';
import { processEmbeddingJobsBatch } from './embedding-job-service';
import { resolveConfiguredEmbeddingProvider } from './embedding-provider';
import {
  seedKnowledgeEvaluationCases,
  runKnowledgeEvaluationSuite,
  type KnowledgeEvaluationRunSummary,
} from './knowledge-evaluation-service';
import {
  activateKnowledgeIndexVersion,
  rollbackKnowledgeIndexVersion,
  startKnowledgeIndexVersionBuild,
} from './knowledge-index-version-service';
import {
  extractApprovedHospitalSourcesFromUow,
  ingestAllApprovedHospitalKnowledge,
  ingestAuthoritativeKnowledgeSource,
  withdrawKnowledgeSourceByKey,
} from './knowledge-ingestion-service';

export function assertKnowledgePermission(
  actorPermissions: ReadonlyArray<AdminPermissionCode>,
  required: Extract<AdminPermissionCode, 'knowledge.read' | 'knowledge.manage'>,
): void {
  const allowed =
    actorPermissions.includes(required) ||
    (required === 'knowledge.read' && actorPermissions.includes('knowledge.manage'));
  if (!allowed) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      internalMessage: `Staff account lacks required permission: ${required}.`,
    });
  }
}

export async function getKnowledgeHealthSnapshot(input: {
  readonly uow: UnitOfWorkManager;
  readonly actorPermissions: ReadonlyArray<AdminPermissionCode>;
  readonly provider?: EmbeddingProvider;
  readonly now?: Date;
}): Promise<KnowledgeHealthSnapshotDTO> {
  assertKnowledgePermission(input.actorPermissions, 'knowledge.read');

  const now = input.now ?? new Date();
  const env = getServerEnv();
  const provider = resolveConfiguredEmbeddingProvider({ provider: input.provider });
  const repo = input.uow.getReadRepositories().knowledge;
  const { usageDateIst, usageMonthIst } = getIstCalendarKeys(now);

  const [
    sources,
    activeIndex,
    pendingJobs,
    failedJobs,
    dailyUsage,
    monthlyUsage,
    recentMetrics,
  ] = await Promise.all([
    repo.listSources(),
    repo.getActiveIndexVersion(),
    repo.listEmbeddingJobs({ jobStatus: 'PENDING', limit: 100 }),
    repo.listEmbeddingJobs({ jobStatus: 'FAILED', limit: 100 }),
    repo.getOrCreateDailyUsageCounter({
      usageDateIst,
      usageMonthIst,
      providerName: provider.config.providerName,
      modelId: provider.config.modelId,
    }),
    repo.getMonthlyUsageSummary({
      usageMonthIst,
      providerName: provider.config.providerName,
      modelId: provider.config.modelId,
    }),
    repo.listRetrievalMetrics(200),
  ]);

  let activeChunksCount = 0;
  for (const s of sources) {
    if (s.knowledgeEligible && s.activeDocumentRevisionId) {
      const revChunks = await repo.listChunksByRevision(s.activeDocumentRevisionId);
      activeChunksCount += revChunks.filter((c) => c.isEligibleForRetrieval).length;
    }
  }

  let deterministicCount = 0;
  let hybridOrKeywordCount = 0;
  let vectorOnlyCount = 0;
  let insufficientEvidenceCount = 0;

  for (const m of recentMetrics) {
    if (m.retrievalMethod === 'deterministic_fact' || m.retrievalMethod === 'deterministic_faq') {
      deterministicCount += 1;
    } else if (m.retrievalMethod === 'hybrid_keyword_vector' || m.retrievalMethod === 'keyword_only') {
      hybridOrKeywordCount += 1;
    } else if (m.retrievalMethod === 'vector_only') {
      vectorOnlyCount += 1;
    } else if (m.outcomeCode === 'INSUFFICIENT_EVIDENCE') {
      insufficientEvidenceCount += 1;
    }
  }

  return {
    activeIndexVersion: activeIndex?.versionTag ?? env.AI_ACTIVE_INDEX_VERSION,
    embeddingProvider: provider.config.providerName,
    embeddingModelId: provider.config.modelId,
    embeddingDimensions: provider.config.dimensions,
    embeddingEnabled: provider.isAvailable(),
    eligibleSourcesCount: sources.filter((s) => s.knowledgeEligible).length,
    indexedSourcesCount: sources.filter((s) => s.ingestionStatus === 'INGESTED').length,
    staleSourcesCount: sources.filter(
      (s) =>
        s.ingestionStatus === 'STALE' ||
        (s.reverificationDueAt !== null && s.reverificationDueAt <= now),
    ).length,
    activeChunksCount,
    pendingJobsCount: pendingJobs.length,
    failedJobsCount: failedJobs.length,
    dailyRequestsUsed: dailyUsage.requestCount,
    dailyRequestsBudget: env.AI_DAILY_EMBEDDING_BUDGET,
    monthlyEstimatedCostInr: monthlyUsage.estimatedCostInr,
    monthlyCostLimitInr: env.AI_MONTHLY_COST_LIMIT_INR,
    retrievalStats: {
      deterministicCount,
      hybridOrKeywordCount,
      vectorOnlyCount,
      insufficientEvidenceCount,
    },
  };
}

export async function listKnowledgeSourcesForAdmin(input: {
  readonly uow: UnitOfWorkManager;
  readonly actorPermissions: ReadonlyArray<AdminPermissionCode>;
  readonly filter?: {
    readonly onlyEligible?: boolean;
    readonly sourceType?: ApprovedKnowledgeSourceType;
    readonly ingestionStatus?: KnowledgeIngestionStatus;
  };
}): Promise<ReadonlyArray<KnowledgeSourceEntity>> {
  assertKnowledgePermission(input.actorPermissions, 'knowledge.read');
  return input.uow.getReadRepositories().knowledge.listSources(input.filter);
}

export async function listEmbeddingJobsForAdmin(input: {
  readonly uow: UnitOfWorkManager;
  readonly actorPermissions: ReadonlyArray<AdminPermissionCode>;
  readonly filter?: {
    readonly jobStatus?: EmbeddingJobStatus;
    readonly limit?: number;
  };
}): Promise<ReadonlyArray<KnowledgeEmbeddingJobEntity>> {
  assertKnowledgePermission(input.actorPermissions, 'knowledge.read');
  return input.uow.getReadRepositories().knowledge.listEmbeddingJobs(input.filter);
}

export async function triggerKnowledgeReindexByAdmin(input: {
  readonly uow: UnitOfWorkManager;
  readonly actorStaffId: string;
  readonly actorPermissions: ReadonlyArray<AdminPermissionCode>;
  readonly correlationId: string;
  readonly sourceKey?: string;
  readonly forceReindex?: boolean;
  readonly runJobsAfterEnqueue?: boolean;
  readonly provider?: EmbeddingProvider;
  readonly now?: Date;
}) {
  assertKnowledgePermission(input.actorPermissions, 'knowledge.manage');
  const provider = resolveConfiguredEmbeddingProvider({ provider: input.provider });

  if (input.sourceKey) {
    const approved = await extractApprovedHospitalSourcesFromUow({
      uow: input.uow,
      now: input.now,
    });
    const match = approved.find((s) => s.sourceKey === input.sourceKey);
    if (!match) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: `Approved knowledge source "${input.sourceKey}" not found.`,
      });
    }
    const outcome = await ingestAuthoritativeKnowledgeSource({
      uow: input.uow,
      source: match,
      provider,
      forceReindex: input.forceReindex ?? true,
      now: input.now,
    });
    if (input.runJobsAfterEnqueue && outcome.enqueuedJobsCount > 0 && provider.isAvailable()) {
      await processEmbeddingJobsBatch({
        uow: input.uow,
        provider,
        workerId: `admin:${input.actorStaffId}`,
        limit: outcome.enqueuedJobsCount,
        now: input.now,
      });
    }
    await input.uow.inTransaction(
      { correlationId: input.correlationId },
      async (repos) =>
        repos.auditEvents.append({
          actorType: 'administrator',
          actorId: input.actorStaffId,
          action: 'knowledge.source.reindexed',
          resourceType: 'knowledge_source',
          resourceId: match.cmsResourceId,
          correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          sourceKey: match.sourceKey,
          action: outcome.action,
        },
        outcome: 'success',
      }),
    );
    return outcome;
  }

  const summary = await ingestAllApprovedHospitalKnowledge({
    uow: input.uow,
    provider,
    forceReindex: input.forceReindex ?? false,
    runJobsAfterEnqueue: input.runJobsAfterEnqueue ?? false,
    workerId: `admin:${input.actorStaffId}`,
    now: input.now,
  });

  await input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) =>
      repos.auditEvents.append({
        actorType: 'administrator',
        actorId: input.actorStaffId,
        action: 'knowledge.corpus.reindexed',
        resourceType: 'knowledge_index',
        resourceId: null,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          totalExtractedSources: summary.totalExtractedSources,
          ingestedCount: summary.ingestedCount,
          jobsEnqueued: summary.jobsEnqueued,
        },
        outcome: 'success',
      }),
  );

  return summary;
}

export async function withdrawKnowledgeSourceByAdmin(input: {
  readonly uow: UnitOfWorkManager;
  readonly actorStaffId: string;
  readonly actorPermissions: ReadonlyArray<AdminPermissionCode>;
  readonly sourceKey: string;
  readonly correlationId: string;
}): Promise<boolean> {
  assertKnowledgePermission(input.actorPermissions, 'knowledge.manage');
  return withdrawKnowledgeSourceByKey({
    uow: input.uow,
    sourceKey: input.sourceKey,
    reasonCode: 'SOURCE_INELIGIBLE',
    actorStaffId: input.actorStaffId,
    correlationId: input.correlationId,
  });
}

export async function processQueuedEmbeddingsByAdmin(input: {
  readonly uow: UnitOfWorkManager;
  readonly actorStaffId: string;
  readonly actorPermissions: ReadonlyArray<AdminPermissionCode>;
  readonly correlationId: string;
  readonly provider?: EmbeddingProvider;
  readonly limit?: number;
  readonly now?: Date;
}) {
  assertKnowledgePermission(input.actorPermissions, 'knowledge.manage');
  const provider = resolveConfiguredEmbeddingProvider({ provider: input.provider });
  const batchResult = await processEmbeddingJobsBatch({
    uow: input.uow,
    provider,
    workerId: `admin:${input.actorStaffId}`,
    limit: input.limit ?? 25,
    now: input.now,
  });

  await input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) =>
      repos.auditEvents.append({
        actorType: 'administrator',
        actorId: input.actorStaffId,
        action: 'knowledge.embedding_jobs.processed',
        resourceType: 'knowledge_embedding_job',
        resourceId: null,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          status: batchResult.status,
          claimedCount: batchResult.claimedCount,
          embeddedCount: batchResult.embeddedCount,
          deadLetterFailedCount: batchResult.deadLetterFailedCount,
        },
        outcome: 'success',
      }),
  );

  return batchResult;
}

export async function manageKnowledgeIndexVersionByAdmin(input: {
  readonly uow: UnitOfWorkManager;
  readonly actorStaffId: string;
  readonly actorPermissions: ReadonlyArray<AdminPermissionCode>;
  readonly action: 'start_build' | 'activate' | 'rollback';
  readonly versionTag: string;
  readonly requireAllChunksEmbedded?: boolean;
  readonly provider?: EmbeddingProvider;
  readonly correlationId: string;
}): Promise<KnowledgeIndexVersionEntity> {
  assertKnowledgePermission(input.actorPermissions, 'knowledge.manage');
  const provider = resolveConfiguredEmbeddingProvider({ provider: input.provider });

  if (input.action === 'start_build') {
    return startKnowledgeIndexVersionBuild({
      uow: input.uow,
      versionTag: input.versionTag,
      provider,
      actorStaffId: input.actorStaffId,
      correlationId: input.correlationId,
    });
  }
  if (input.action === 'activate') {
    return activateKnowledgeIndexVersion({
      uow: input.uow,
      targetVersionTag: input.versionTag,
      expectedProvider: provider,
      requireAllChunksEmbedded: input.requireAllChunksEmbedded ?? false,
      actorStaffId: input.actorStaffId,
      correlationId: input.correlationId,
    });
  }
  return rollbackKnowledgeIndexVersion({
    uow: input.uow,
    fallbackVersionTag: input.versionTag,
    actorStaffId: input.actorStaffId,
    correlationId: input.correlationId,
  });
}

export async function runKnowledgeEvaluationByAdmin(input: {
  readonly uow: UnitOfWorkManager;
  readonly actorPermissions: ReadonlyArray<AdminPermissionCode>;
  readonly provider?: EmbeddingProvider;
  readonly seedBenchmarkFirst?: boolean;
  readonly now?: Date;
}): Promise<KnowledgeEvaluationRunSummary> {
  assertKnowledgePermission(input.actorPermissions, 'knowledge.read');
  if (input.seedBenchmarkFirst) {
    await seedKnowledgeEvaluationCases({ uow: input.uow });
  }
  return runKnowledgeEvaluationSuite({
    uow: input.uow,
    provider: input.provider,
    now: input.now,
  });
}
