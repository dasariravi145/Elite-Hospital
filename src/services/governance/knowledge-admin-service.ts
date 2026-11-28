import 'server-only';
import type { ServerEnv } from '@/config/env';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type { AuditEventEntity } from '@/domain/appointments/types';
import type { KnowledgeSourceAdminListItem } from '@/domain/governance/types';
import type {
  ApprovedKnowledgeSourceType,
  EmbeddingJobStatus,
  KnowledgeChunkEntity,
  KnowledgeDocumentRevisionEntity,
  KnowledgeEmbeddingJobEntity,
  KnowledgeIndexVersionEntity,
  KnowledgeIngestionStatus,
  KnowledgeSourceEntity,
} from '@/domain/knowledge/types';
import { DomainError } from '@/domain/errors';
import type { PaginationParams, UnitOfWorkManager } from '@/repositories/interfaces';
import {
  requireAllStaffPermissions,
  requireAnyStaffPermission,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from '@/services/admin/staff-authorisation-service';
import { getIstDateKey } from '@/services/communications/communication-budget-service';

export interface KnowledgeRegistryListResult {
  readonly items: ReadonlyArray<KnowledgeSourceAdminListItem>;
  readonly totalCount: number;
  readonly summary: {
    readonly totalSources: number;
    readonly eligibleCount: number;
    readonly indexedCount: number;
    readonly pendingCount: number;
    readonly staleRevisionCount: number;
    readonly failedCount: number;
    readonly withdrawnCount: number;
  };
  readonly activeIndexVersion: KnowledgeIndexVersionEntity | null;
}

export async function listKnowledgeSourcesForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly search?: string;
  readonly sourceType?: ApprovedKnowledgeSourceType;
  readonly ingestionStatus?: KnowledgeIngestionStatus;
  readonly eligibleOnly?: boolean;
  readonly pagination: PaginationParams;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<KnowledgeRegistryListResult> {
  requireStaffPermission(input.caller, 'knowledge.read', input.correlationId);

  const repos = input.uow.getReadRepositories();
  const [allSources, activeIndexVersion] = await Promise.all([
    repos.knowledge.listSources(),
    repos.knowledge.getActiveIndexVersion(),
  ]);

  let eligibleCount = 0;
  let indexedCount = 0;
  let pendingCount = 0;
  let staleRevisionCount = 0;
  let failedCount = 0;
  let withdrawnCount = 0;

  const enriched: KnowledgeSourceAdminListItem[] = [];
  for (const src of allSources) {
    const rev = src.activeDocumentRevisionId
      ? await repos.knowledge.findRevisionById(src.activeDocumentRevisionId)
      : null;
    const chunks = rev
      ? await repos.knowledge.listChunksByRevision(rev.id)
      : [];

    const indexedRevision = rev?.sourceContentRevision ?? null;
    const isRevisionStale =
      src.knowledgeEligible &&
      (src.ingestionStatus === 'STALE' ||
        (indexedRevision !== null && src.contentRevision > indexedRevision));

    if (src.knowledgeEligible) eligibleCount += 1;
    if (src.ingestionStatus === 'INGESTED') indexedCount += 1;
    if (src.ingestionStatus === 'PENDING') pendingCount += 1;
    if (isRevisionStale) staleRevisionCount += 1;
    if (src.ingestionStatus === 'FAILED') failedCount += 1;
    if (!src.knowledgeEligible || src.ingestionStatus === 'EXCLUDED') {
      withdrawnCount += 1;
    }

    enriched.push({
      id: src.id,
      sourceKey: src.sourceKey,
      titleEn: src.title.en,
      titleTe: src.title.te,
      sourceType: src.sourceType,
      primaryLocale: src.primaryLocale,
      publicationStatus: src.publicationStatus,
      verificationStatus: src.verificationStatus,
      knowledgeEligible: src.knowledgeEligible,
      contentRevision: src.contentRevision,
      indexedRevision,
      isRevisionStale,
      ingestionStatus: src.ingestionStatus,
      chunkCount: chunks.length,
      activeIndexVersion: src.activeIndexVersion,
      embeddingModelId: src.embeddingModelId,
      embeddingConfigVersion: src.embeddingConfigVersion,
      lastVerifiedAtIso: src.lastVerifiedAt ? src.lastVerifiedAt.toISOString() : null,
      lastIndexedAtIso: src.lastIndexedAt ? src.lastIndexedAt.toISOString() : null,
      lastErrorCode: src.lastErrorCode,
    });
  }

  const term = input.search?.trim().toLowerCase();
  const filtered = enriched.filter((item) => {
    if (input.sourceType && item.sourceType !== input.sourceType) return false;
    if (input.ingestionStatus && item.ingestionStatus !== input.ingestionStatus) {
      return false;
    }
    if (input.eligibleOnly !== undefined && item.knowledgeEligible !== input.eligibleOnly) {
      return false;
    }
    if (term) {
      const hay = `${item.titleEn} ${item.titleTe} ${item.sourceKey}`.toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });

  const paged = filtered.slice(
    input.pagination.offset,
    input.pagination.offset + input.pagination.limit,
  );

  return {
    items: paged,
    totalCount: filtered.length,
    summary: {
      totalSources: allSources.length,
      eligibleCount,
      indexedCount,
      pendingCount,
      staleRevisionCount,
      failedCount,
      withdrawnCount,
    },
    activeIndexVersion,
  };
}

function resolveCmsOriginRoute(source: KnowledgeSourceEntity): string {
  switch (source.cmsResourceType) {
    case 'consultant':
      return '/admin/consultants';
    case 'speciality':
      return '/admin/specialities';
    case 'health_article':
      return '/admin/health-library';
    case 'legal_document':
      return '/admin/legal';
    default:
      return '/admin/content';
  }
}

export async function getKnowledgeSourceDetailForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly sourceId: string;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<{
  readonly source: KnowledgeSourceEntity;
  readonly activeRevision: KnowledgeDocumentRevisionEntity | null;
  readonly chunks: ReadonlyArray<KnowledgeChunkEntity>;
  readonly jobs: ReadonlyArray<KnowledgeEmbeddingJobEntity>;
  readonly auditEvents: ReadonlyArray<AuditEventEntity>;
  readonly embeddingCompatibility: {
    readonly configuredModelId: string;
    readonly configuredDimensions: number;
    readonly sourceModelMatches: boolean;
  };
  readonly cmsOriginPath: string;
}> {
  requireStaffPermission(input.caller, 'knowledge.read', input.correlationId);

  const repos = input.uow.getReadRepositories();
  const source = await repos.knowledge.findSourceById(input.sourceId);
  if (!source) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: `Knowledge source ${input.sourceId} not found.`,
    });
  }

  const [activeRevision, allJobs, auditEvents] = await Promise.all([
    source.activeDocumentRevisionId
      ? repos.knowledge.findRevisionById(source.activeDocumentRevisionId)
      : Promise.resolve(null),
    repos.knowledge.listEmbeddingJobs({ limit: 100 }),
    repos.auditEvents.listByResource('knowledge_source', source.id, {
      limit: 20,
      offset: 0,
    }),
  ]);

  const chunks = activeRevision
    ? await repos.knowledge.listChunksByRevision(activeRevision.id)
    : [];
  const jobs = allJobs.filter((j) => j.sourceId === source.id);

  return {
    source,
    activeRevision,
    chunks,
    jobs,
    auditEvents,
    embeddingCompatibility: {
      configuredModelId: input.env.GEMINI_EMBEDDING_MODEL,
      configuredDimensions: input.env.AI_EMBEDDING_DIMENSIONS,
      sourceModelMatches:
        !source.embeddingModelId ||
        source.embeddingModelId === input.env.GEMINI_EMBEDDING_MODEL,
    },
    cmsOriginPath: resolveCmsOriginRoute(source),
  };
}

export async function getKnowledgeSyncAndJobsOverview(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly jobStatus?: EmbeddingJobStatus;
  readonly pagination: PaginationParams;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<{
  readonly jobs: ReadonlyArray<KnowledgeEmbeddingJobEntity>;
  readonly totalJobs: number;
  readonly jobCountsByStatus: Readonly<Record<string, number>>;
  readonly indexVersions: ReadonlyArray<KnowledgeIndexVersionEntity>;
  readonly activeIndexVersion: KnowledgeIndexVersionEntity | null;
  readonly embeddingConfig: {
    readonly providerName: string;
    readonly modelId: string;
    readonly dimensions: number;
    readonly embeddingEnabled: boolean;
    readonly dailyUsed: number;
    readonly dailyLimit: number;
  };
}> {
  requireAnyStaffPermission(
    input.caller,
    ['knowledge.read', 'knowledge.manage'],
    input.correlationId,
  );

  const now = input.now ?? new Date();
  const dateIst = getIstDateKey(now);
  const monthIst = dateIst.slice(0, 7);
  const repos = input.uow.getReadRepositories();

  const [allJobs, indexVersions, activeIndexVersion, dailyUsage, budgetSettings] =
    await Promise.all([
      repos.knowledge.listEmbeddingJobs({ limit: 200 }),
      repos.knowledge.listIndexVersions(),
      repos.knowledge.getActiveIndexVersion(),
      repos.knowledge.getOrCreateDailyUsageCounter({
        usageDateIst: dateIst,
        usageMonthIst: monthIst,
        providerName: input.env.AI_EMBEDDING_PROVIDER,
        modelId: input.env.GEMINI_EMBEDDING_MODEL,
      }),
      repos.governance.getBudgetSettings(),
    ]);

  const counts: Record<string, number> = {
    PENDING: 0,
    PROCESSING: 0,
    COMPLETED: 0,
    RETRY_SCHEDULED: 0,
    FAILED: 0,
    CANCELLED: 0,
  };
  for (const job of allJobs) {
    counts[job.jobStatus] = (counts[job.jobStatus] ?? 0) + 1;
  }

  const filtered = input.jobStatus
    ? allJobs.filter((j) => j.jobStatus === input.jobStatus)
    : allJobs;

  return {
    jobs: filtered.slice(
      input.pagination.offset,
      input.pagination.offset + input.pagination.limit,
    ),
    totalJobs: filtered.length,
    jobCountsByStatus: counts,
    indexVersions,
    activeIndexVersion,
    embeddingConfig: {
      providerName: input.env.AI_EMBEDDING_PROVIDER,
      modelId: input.env.GEMINI_EMBEDDING_MODEL,
      dimensions: input.env.AI_EMBEDDING_DIMENSIONS,
      embeddingEnabled: input.env.AI_EMBEDDING_ENABLED,
      dailyUsed: dailyUsage.requestCount,
      dailyLimit: budgetSettings.dailyEmbeddingLimit,
    },
  };
}

/**
 * Safely schedules re-indexing for a specific eligible knowledge source without running
 * external embedding APIs or reactivating withdrawn/unpublished CMS items.
 */
export async function scheduleSafeSourceReindexForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly sourceId: string;
  readonly confirmedOperation: boolean;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<{
  readonly scheduledJobCount: number;
  readonly estimatedOperations: number;
  readonly skippedReason: string | null;
}> {
  requireStaffPermission(input.caller, 'knowledge.manage', input.correlationId);
  if (!input.confirmedOperation) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Explicit administrative confirmation is required before queueing knowledge re-indexing.',
    });
  }

  const now = input.now ?? new Date();
  const dateIst = getIstDateKey(now);
  const monthIst = dateIst.slice(0, 7);

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const source = await repos.knowledge.findSourceById(input.sourceId);
      if (!source) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Knowledge source not found.',
        });
      }

      // Protect withdrawn or unverified CMS knowledge from ever being indexed
      if (
        !source.knowledgeEligible ||
        source.publicationStatus !== 'PUBLISHED' ||
        source.verificationStatus !== 'verified' ||
        source.clinicalReviewStatus === 'rejected'
      ) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage:
            'Only published, verified, and eligible CMS knowledge sources may be queued for re-indexing.',
        });
      }

      const [existingJobs, activeRevision, dailyUsage, budgetSettings] =
        await Promise.all([
          repos.knowledge.listEmbeddingJobs({ limit: 200 }),
          source.activeDocumentRevisionId
            ? repos.knowledge.findRevisionById(source.activeDocumentRevisionId)
            : Promise.resolve(null),
          repos.knowledge.getOrCreateDailyUsageCounter({
            usageDateIst: dateIst,
            usageMonthIst: monthIst,
            providerName: input.env.AI_EMBEDDING_PROVIDER,
            modelId: input.env.GEMINI_EMBEDDING_MODEL,
          }),
          repos.governance.getBudgetSettings(),
        ]);

      const pendingForSource = existingJobs.some(
        (j) =>
          j.sourceId === source.id &&
          (j.jobStatus === 'PENDING' || j.jobStatus === 'PROCESSING'),
      );
      if (pendingForSource) {
        return {
          scheduledJobCount: 0,
          estimatedOperations: 0,
          skippedReason: 'pending_job_already_exists',
        };
      }

      if (!activeRevision) {
        return {
          scheduledJobCount: 0,
          estimatedOperations: 0,
          skippedReason: 'no_active_document_revision',
        };
      }

      const chunks = await repos.knowledge.listChunksByRevision(activeRevision.id);
      const chunksNeedingEmbed = [];
      for (const ch of chunks) {
        const reusable = await repos.knowledge.findReusableEmbeddingByChecksum({
          chunkChecksum: ch.chunkChecksum,
          providerName: input.env.AI_EMBEDDING_PROVIDER,
          modelId: input.env.GEMINI_EMBEDDING_MODEL,
          configVersion: 'cfg-v1',
          dimensions: input.env.AI_EMBEDDING_DIMENSIONS,
        });
        if (!reusable) {
          chunksNeedingEmbed.push(ch);
        }
      }

      if (chunksNeedingEmbed.length === 0) {
        return {
          scheduledJobCount: 0,
          estimatedOperations: 0,
          skippedReason: 'unchanged_checksum_already_embedded',
        };
      }

      if (
        dailyUsage.requestCount + chunksNeedingEmbed.length >
        budgetSettings.dailyEmbeddingLimit
      ) {
        throw new DomainError({
          code: 'RATE_LIMIT_EXCEEDED',
          correlationId: input.correlationId,
          internalMessage: 'Daily embedding budget ceiling prevents queueing this re-index batch.',
        });
      }

      const enqueued = await repos.knowledge.enqueueEmbeddingJobs(
        chunksNeedingEmbed.map((ch) => ({
          idempotencyKey: `reindex:${source.id}:rev${activeRevision.sourceContentRevision}:${ch.chunkChecksum}`,
          sourceId: source.id,
          documentRevisionId: activeRevision.id,
          chunkId: ch.id,
          chunkChecksum: ch.chunkChecksum,
          indexVersion: source.activeIndexVersion,
          providerName: input.env.AI_EMBEDDING_PROVIDER,
          modelId: input.env.GEMINI_EMBEDDING_MODEL,
          configVersion: 'cfg-v1',
          dimensions: input.env.AI_EMBEDDING_DIMENSIONS,
          maxAttempts: 3,
        })),
      );

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'knowledge.reindex_scheduled',
        resourceType: 'knowledge_source',
        resourceId: source.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          sourceKey: source.sourceKey,
          scheduledJobCount: enqueued.length,
          indexVersion: source.activeIndexVersion,
        },
        outcome: 'success',
      });

      return {
        scheduledJobCount: enqueued.length,
        estimatedOperations: chunksNeedingEmbed.length,
        skippedReason: null,
      };
    },
  );
}

export async function retryEmbeddingJobForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly jobId: string;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<KnowledgeEmbeddingJobEntity> {
  requireStaffPermission(input.caller, 'knowledge.manage', input.correlationId);
  const now = input.now ?? new Date();

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const jobs = await repos.knowledge.listEmbeddingJobs({ limit: 200 });
      const target = jobs.find((j) => j.id === input.jobId);
      if (!target) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Embedding job not found.',
        });
      }

      if (
        target.jobStatus !== 'FAILED' &&
        target.jobStatus !== 'RETRY_SCHEDULED'
      ) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: `Cannot retry embedding job in status ${target.jobStatus}.`,
        });
      }

      if (target.attemptCount >= target.maxAttempts) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage: 'Embedding job has reached its maximum retry limit.',
        });
      }

      const source = await repos.knowledge.findSourceById(target.sourceId);
      if (!source || !source.knowledgeEligible || source.publicationStatus !== 'PUBLISHED') {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: 'Cannot retry embedding job for ineligible or withdrawn knowledge source.',
        });
      }

      const updated = await repos.knowledge.updateEmbeddingJobOutcome({
        jobId: target.id,
        workerId: target.leasedByWorkerId ?? 'admin-retry',
        jobStatus: 'PENDING',
        attemptCount: target.attemptCount,
        nextRetryAt: now,
        safeErrorCode: 'NONE',
        completedAt: null,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'knowledge.embedding_job_retried',
        resourceType: 'knowledge_embedding_job',
        resourceId: target.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          sourceId: target.sourceId,
          previousStatus: target.jobStatus,
          attemptCount: target.attemptCount,
        },
        outcome: 'success',
      });

      return updated ?? target;
    },
  );
}

export async function activateOrRollbackKnowledgeIndexForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly versionTag: string;
  readonly action: 'activate' | 'rollback';
  readonly confirmedOperation: boolean;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
}): Promise<KnowledgeIndexVersionEntity> {
  // Elevated authority check for index cutovers
  requireAllStaffPermissions(
    input.caller,
    ['knowledge.manage', 'settings.manage'],
    input.correlationId,
  );

  if (!input.confirmedOperation) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Explicit confirmation is required for index activation or rollback.',
    });
  }

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const all = await repos.knowledge.listIndexVersions();
      const target = all.find((v) => v.versionTag === input.versionTag);
      if (!target) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: `Index version ${input.versionTag} not found.`,
        });
      }

      if (target.dimensions !== input.env.AI_EMBEDDING_DIMENSIONS) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage: `Index dimension ${target.dimensions} mismatches active runtime ${input.env.AI_EMBEDDING_DIMENSIONS}.`,
        });
      }

      if (
        input.action === 'activate' &&
        (target.status !== 'READY' || target.embeddedChunks < target.totalChunks)
      ) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: 'Cannot activate an incomplete or unready index version.',
        });
      }

      const activated = await repos.knowledge.activateIndexVersion(input.versionTag);

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action:
          input.action === 'rollback'
            ? 'knowledge_index.rolled_back'
            : 'knowledge_index.activated',
        resourceType: 'knowledge_index_version',
        resourceId: activated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          versionTag: activated.versionTag,
          dimensions: activated.dimensions,
          embeddedChunks: activated.embeddedChunks,
          totalChunks: activated.totalChunks,
        },
        outcome: 'success',
      });

      return activated;
    },
  );
}
