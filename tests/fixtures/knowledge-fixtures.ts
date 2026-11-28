import { DomainError } from '@/domain/errors';
import type {
  KnowledgeChunkEntity,
  KnowledgeDocumentEntity,
  KnowledgeDocumentRevisionEntity,
  KnowledgeEmbeddingJobEntity,
  KnowledgeEmbeddingRecordEntity,
  KnowledgeEvaluationCaseEntity,
  KnowledgeIndexVersionEntity,
  KnowledgeRetrievalMetricEntity,
  KnowledgeSourceEntity,
  KnowledgeUsageCounterEntity,
} from '@/domain/knowledge/types';
import type {
  KnowledgeRepository,
  ScoredChunkCandidate,
} from '@/repositories/knowledge-interfaces';

export interface InMemoryKnowledgeDbState {
  sources: KnowledgeSourceEntity[];
  documents: KnowledgeDocumentEntity[];
  revisions: KnowledgeDocumentRevisionEntity[];
  chunks: KnowledgeChunkEntity[];
  embeddings: KnowledgeEmbeddingRecordEntity[];
  jobs: KnowledgeEmbeddingJobEntity[];
  indexVersions: KnowledgeIndexVersionEntity[];
  usageCounters: KnowledgeUsageCounterEntity[];
  retrievalMetrics: KnowledgeRetrievalMetricEntity[];
  evaluationCases: KnowledgeEvaluationCaseEntity[];
}

export function createDefaultInMemoryKnowledgeState(): InMemoryKnowledgeDbState {
  const now = new Date('2026-11-26T00:00:00.000Z');
  return {
    sources: [],
    documents: [],
    revisions: [],
    chunks: [],
    embeddings: [],
    jobs: [],
    indexVersions: [
      {
        id: 'eeeeeee1-0000-4000-8000-000000000001',
        versionTag: 'kb-idx-v1',
        providerName: 'disabled',
        modelId: 'gemini-embedding-001',
        configVersion: 'cfg-v1',
        dimensions: 768,
        status: 'ACTIVE',
        isActive: true,
        totalChunks: 0,
        embeddedChunks: 0,
        activatedAt: now,
        rolledBackFromTag: null,
        createdAt: now,
      },
    ],
    usageCounters: [],
    retrievalMetrics: [],
    evaluationCases: [],
  };
}

function cosineSimilarity(a: ReadonlyArray<number>, b: ReadonlyArray<number>): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!;
    const y = b[i]!;
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function buildInMemoryKnowledgeRepository(
  parentState: { knowledge?: InMemoryKnowledgeDbState },
  nextUuid: () => string,
): KnowledgeRepository {
  if (!parentState.knowledge) {
    parentState.knowledge = createDefaultInMemoryKnowledgeState();
  }
  const kb = parentState.knowledge;

  return {
    async listSources(filter) {
      return kb.sources.filter((s) => {
        if (filter?.onlyEligible && !s.knowledgeEligible) return false;
        if (filter?.sourceType && s.sourceType !== filter.sourceType) return false;
        if (filter?.ingestionStatus && s.ingestionStatus !== filter.ingestionStatus) {
          return false;
        }
        return true;
      });
    },
    async findSourceById(sourceId) {
      return kb.sources.find((s) => s.id === sourceId) ?? null;
    },
    async findSourceByKey(sourceKey) {
      return kb.sources.find((s) => s.sourceKey === sourceKey) ?? null;
    },
    async upsertSource(input) {
      const now = new Date();
      const idx = kb.sources.findIndex((s) => s.sourceKey === input.sourceKey);
      if (idx >= 0) {
        const existing = kb.sources[idx]!;
        const updated: KnowledgeSourceEntity = {
          ...existing,
          sourceType: input.sourceType,
          cmsResourceType: input.cmsResourceType,
          cmsResourceId: input.cmsResourceId,
          contentRevision: input.contentRevision,
          title: input.title,
          primaryLocale: input.primaryLocale,
          publicUrl: input.publicUrl,
          verificationStatus: input.verificationStatus,
          publicationStatus: input.publicationStatus,
          clinicalReviewStatus: input.clinicalReviewStatus,
          knowledgeEligible: input.knowledgeEligible,
          contentChecksum: input.contentChecksum,
          ingestionStatus: input.ingestionStatus,
          activeDocumentRevisionId:
            input.activeDocumentRevisionId !== undefined
              ? input.activeDocumentRevisionId
              : existing.activeDocumentRevisionId,
          activeIndexVersion: input.activeIndexVersion,
          embeddingModelId:
            input.embeddingModelId !== undefined
              ? input.embeddingModelId
              : existing.embeddingModelId,
          embeddingConfigVersion:
            input.embeddingConfigVersion !== undefined
              ? input.embeddingConfigVersion
              : existing.embeddingConfigVersion,
          lastSourceUpdatedAt: input.lastSourceUpdatedAt,
          lastVerifiedAt: input.lastVerifiedAt,
          reverificationDueAt: input.reverificationDueAt,
          lastIndexedAt:
            input.lastIndexedAt !== undefined
              ? input.lastIndexedAt
              : existing.lastIndexedAt,
          lastErrorCode:
            input.lastErrorCode !== undefined
              ? input.lastErrorCode
              : existing.lastErrorCode,
          updatedAt: now,
          version: existing.version + 1,
        };
        kb.sources[idx] = updated;
        return updated;
      }
      const created: KnowledgeSourceEntity = {
        id: nextUuid(),
        sourceKey: input.sourceKey,
        sourceType: input.sourceType,
        cmsResourceType: input.cmsResourceType,
        cmsResourceId: input.cmsResourceId,
        contentRevision: input.contentRevision,
        title: input.title,
        primaryLocale: input.primaryLocale,
        publicUrl: input.publicUrl,
        verificationStatus: input.verificationStatus,
        publicationStatus: input.publicationStatus,
        clinicalReviewStatus: input.clinicalReviewStatus,
        knowledgeEligible: input.knowledgeEligible,
        contentChecksum: input.contentChecksum,
        ingestionStatus: input.ingestionStatus,
        activeDocumentRevisionId: input.activeDocumentRevisionId ?? null,
        activeIndexVersion: input.activeIndexVersion,
        embeddingModelId: input.embeddingModelId ?? null,
        embeddingConfigVersion: input.embeddingConfigVersion ?? null,
        lastSourceUpdatedAt: input.lastSourceUpdatedAt,
        lastVerifiedAt: input.lastVerifiedAt,
        reverificationDueAt: input.reverificationDueAt,
        lastIndexedAt: input.lastIndexedAt ?? null,
        lastErrorCode: input.lastErrorCode ?? 'NONE',
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      kb.sources.push(created);
      return created;
    },

    async markSourceExcludedOrWithdrawn(input) {
      const idx = kb.sources.findIndex((s) => s.sourceKey === input.sourceKey);
      if (idx === -1) return null;
      const existing = kb.sources[idx]!;
      const now = new Date();
      kb.chunks = kb.chunks.map((c) =>
        c.sourceId === existing.id ? { ...c, isEligibleForRetrieval: false } : c,
      );
      kb.revisions = kb.revisions.map((r) =>
        r.sourceId === existing.id && r.isActiveForRetrieval
          ? { ...r, isActiveForRetrieval: false, supersededAt: now }
          : r,
      );
      const updated: KnowledgeSourceEntity = {
        ...existing,
        publicationStatus: input.nextPublicationStatus ?? existing.publicationStatus,
        verificationStatus: input.nextVerificationStatus ?? existing.verificationStatus,
        knowledgeEligible: false,
        ingestionStatus: 'EXCLUDED',
        lastErrorCode: input.reasonCode,
        updatedAt: now,
        version: existing.version + 1,
      };
      kb.sources[idx] = updated;
      return updated;
    },

    async upsertDocumentEntry(input) {
      const found = kb.documents.find(
        (d) => d.sourceId === input.sourceId && d.locale === input.locale,
      );
      if (found) return found;
      const now = new Date();
      const created: KnowledgeDocumentEntity = {
        id: nextUuid(),
        sourceId: input.sourceId,
        canonicalSlug: input.canonicalSlug,
        sourceType: input.sourceType,
        locale: input.locale,
        activeRevisionId: null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      kb.documents.push(created);
      return created;
    },

    async findActiveRevisionForDocument(documentId) {
      const list = kb.revisions
        .filter((r) => r.documentId === documentId && r.isActiveForRetrieval)
        .sort((a, b) => b.revisionNumber - a.revisionNumber);
      return list[0] ?? null;
    },

    async findRevisionById(revisionId) {
      return kb.revisions.find((r) => r.id === revisionId) ?? null;
    },

    async createDocumentRevisionAndActivate(input) {
      const now = new Date();
      const maxRev = kb.revisions
        .filter((r) => r.documentId === input.documentId)
        .reduce((acc, r) => Math.max(acc, r.revisionNumber), 0);

      if (input.activateImmediately) {
        kb.revisions = kb.revisions.map((r) =>
          r.documentId === input.documentId && r.isActiveForRetrieval
            ? { ...r, isActiveForRetrieval: false, supersededAt: now }
            : r,
        );
      }

      const created: KnowledgeDocumentRevisionEntity = {
        id: nextUuid(),
        documentId: input.documentId,
        sourceId: input.sourceId,
        revisionNumber: maxRev + 1,
        sourceContentRevision: input.sourceContentRevision,
        title: input.title,
        normalizedText: input.normalizedText,
        publicUrl: input.publicUrl,
        locale: input.locale,
        contentChecksum: input.contentChecksum,
        metadataJson: input.metadataJson,
        verificationStatus: input.verificationStatus,
        publicationStatus: input.publicationStatus,
        clinicalReviewApproved: input.clinicalReviewApproved,
        effectiveFrom: input.effectiveFrom,
        expiresAt: input.expiresAt,
        isActiveForRetrieval: input.activateImmediately,
        supersededAt: null,
        createdAt: now,
      };
      kb.revisions.push(created);

      if (input.activateImmediately) {
        kb.documents = kb.documents.map((d) =>
          d.id === input.documentId
            ? { ...d, activeRevisionId: created.id, updatedAt: now }
            : d,
        );
      }
      return created;
    },

    async activateRevisionAndDeactivatePrior(input) {
      const now = new Date();
      const doc = kb.documents.find((d) => d.id === input.documentId);
      kb.revisions = kb.revisions.map((r) =>
        r.documentId === input.documentId
          ? {
              ...r,
              isActiveForRetrieval: r.id === input.revisionId,
              supersededAt: r.id === input.revisionId ? null : now,
            }
          : r,
      );
      if (doc) {
        const sameLocaleRevIds = new Set(
          kb.revisions
            .filter((r) => r.documentId === input.documentId)
            .map((r) => r.id),
        );
        kb.chunks = kb.chunks.map((c) => {
          if (c.documentRevisionId === input.revisionId) {
            return { ...c, isEligibleForRetrieval: true };
          }
          if (sameLocaleRevIds.has(c.documentRevisionId)) {
            return { ...c, isEligibleForRetrieval: false };
          }
          return c;
        });
        kb.documents = kb.documents.map((d) =>
          d.id === input.documentId
            ? { ...d, activeRevisionId: input.revisionId, updatedAt: now }
            : d,
        );
      }
    },

    async insertChunks(chunks) {
      const now = new Date();
      const created = chunks.map<KnowledgeChunkEntity>((c) => ({
        ...c,
        id: nextUuid(),
        createdAt: now,
      }));
      kb.chunks.push(...created);
      return created;
    },

    async listChunksByRevision(documentRevisionId) {
      return kb.chunks
        .filter((c) => c.documentRevisionId === documentRevisionId)
        .sort((a, b) => a.chunkSequence - b.chunkSequence);
    },

    async setChunksEligibilityForSource(sourceId, isEligible) {
      let count = 0;
      kb.chunks = kb.chunks.map((c) => {
        if (c.sourceId === sourceId) {
          count += 1;
          return { ...c, isEligibleForRetrieval: isEligible };
        }
        return c;
      });
      return count;
    },

    async findReusableEmbeddingByChecksum(input) {
      return (
        kb.embeddings.find(
          (e) =>
            e.chunkChecksum === input.chunkChecksum &&
            e.providerName === input.providerName &&
            e.modelId === input.modelId &&
            e.configVersion === input.configVersion &&
            e.dimensions === input.dimensions,
        ) ?? null
      );
    },

    async upsertChunkEmbedding(input) {
      const now = new Date();
      const idx = kb.embeddings.findIndex(
        (e) =>
          e.chunkId === input.chunkId &&
          e.indexVersion === input.indexVersion &&
          e.modelId === input.modelId &&
          e.configVersion === input.configVersion,
      );
      if (idx >= 0) {
        const updated: KnowledgeEmbeddingRecordEntity = {
          ...kb.embeddings[idx]!,
          chunkChecksum: input.chunkChecksum,
          dimensions: input.dimensions,
          vectorValues: [...input.vectorValues],
        };
        kb.embeddings[idx] = updated;
        return updated;
      }
      const created: KnowledgeEmbeddingRecordEntity = {
        id: nextUuid(),
        chunkId: input.chunkId,
        chunkChecksum: input.chunkChecksum,
        indexVersion: input.indexVersion,
        providerName: input.providerName,
        modelId: input.modelId,
        configVersion: input.configVersion,
        dimensions: input.dimensions,
        vectorValues: [...input.vectorValues],
        createdAt: now,
      };
      kb.embeddings.push(created);
      return created;
    },

    async enqueueEmbeddingJobs(jobs) {
      const now = new Date();
      const result: KnowledgeEmbeddingJobEntity[] = [];
      for (const j of jobs) {
        const existing = kb.jobs.find((e) => e.idempotencyKey === j.idempotencyKey);
        if (existing) {
          result.push(existing);
          continue;
        }
        const created: KnowledgeEmbeddingJobEntity = {
          id: nextUuid(),
          ...j,
          jobStatus: 'PENDING',
          attemptCount: 0,
          leasedByWorkerId: null,
          leaseExpiresAt: null,
          nextRetryAt: null,
          safeErrorCode: 'NONE',
          completedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        kb.jobs.push(created);
        result.push(created);
      }
      return result;
    },

    async listEmbeddingJobs(filter) {
      return kb.jobs
        .filter((j) => !filter?.jobStatus || j.jobStatus === filter.jobStatus)
        .slice(0, filter?.limit ?? 50);
    },

    async claimPendingEmbeddingJobs(input) {
      const leaseExpiry = new Date(input.now.getTime() + input.leaseDurationMs);
      const claimed: KnowledgeEmbeddingJobEntity[] = [];
      for (let i = 0; i < kb.jobs.length && claimed.length < input.limit; i++) {
        const job = kb.jobs[i]!;
        if (input.indexVersion && job.indexVersion !== input.indexVersion) continue;
        const readyPending =
          (job.jobStatus === 'PENDING' || job.jobStatus === 'RETRY_SCHEDULED') &&
          (!job.nextRetryAt || job.nextRetryAt <= input.now);
        const staleLease =
          job.jobStatus === 'PROCESSING' &&
          job.leaseExpiresAt !== null &&
          job.leaseExpiresAt <= input.now;
        if (!readyPending && !staleLease) continue;

        const updated: KnowledgeEmbeddingJobEntity = {
          ...job,
          jobStatus: 'PROCESSING',
          leasedByWorkerId: input.workerId,
          leaseExpiresAt: leaseExpiry,
          updatedAt: input.now,
        };
        kb.jobs[i] = updated;
        claimed.push(updated);
      }
      return claimed;
    },

    async updateEmbeddingJobOutcome(input) {
      const idx = kb.jobs.findIndex(
        (j) =>
          j.id === input.jobId &&
          (j.leasedByWorkerId === input.workerId ||
            (input.workerId === 'admin-retry' &&
              input.jobStatus === 'PENDING' &&
              j.leasedByWorkerId === null &&
              (j.jobStatus === 'FAILED' || j.jobStatus === 'RETRY_SCHEDULED'))),
      );
      if (idx === -1) return null;
      const updated: KnowledgeEmbeddingJobEntity = {
        ...kb.jobs[idx]!,
        jobStatus: input.jobStatus,
        attemptCount: input.attemptCount,
        leasedByWorkerId: null,
        leaseExpiresAt: null,
        nextRetryAt: input.nextRetryAt,
        safeErrorCode: input.safeErrorCode,
        completedAt: input.completedAt,
        updatedAt: new Date(),
      };
      kb.jobs[idx] = updated;
      return updated;
    },

    async listIndexVersions() {
      return [...kb.indexVersions];
    },
    async getActiveIndexVersion() {
      return kb.indexVersions.find((v) => v.isActive) ?? null;
    },
    async upsertIndexVersion(input) {
      const idx = kb.indexVersions.findIndex((v) => v.versionTag === input.versionTag);
      const now = new Date();
      if (idx >= 0) {
        const updated: KnowledgeIndexVersionEntity = {
          ...kb.indexVersions[idx]!,
          status: input.status,
          totalChunks: input.totalChunks,
          embeddedChunks: input.embeddedChunks,
          rolledBackFromTag: input.rolledBackFromTag ?? null,
        };
        kb.indexVersions[idx] = updated;
        return updated;
      }
      const created: KnowledgeIndexVersionEntity = {
        id: nextUuid(),
        ...input,
        rolledBackFromTag: input.rolledBackFromTag ?? null,
        activatedAt: input.isActive ? now : null,
        createdAt: now,
      };
      kb.indexVersions.push(created);
      return created;
    },

    async activateIndexVersion(versionTag) {
      const idx = kb.indexVersions.findIndex((v) => v.versionTag === versionTag);
      if (idx === -1) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: `Index version "${versionTag}" not found.`,
        });
      }
      kb.indexVersions = kb.indexVersions.map((v) =>
        v.versionTag === versionTag
          ? { ...v, isActive: true, status: 'ACTIVE', activatedAt: new Date() }
          : v.isActive
            ? { ...v, isActive: false, status: 'RETIRED' }
            : v,
      );
      return kb.indexVersions[idx]!;
    },

    async getOrCreateDailyUsageCounter(input) {
      const found = kb.usageCounters.find(
        (c) =>
          c.usageDateIst === input.usageDateIst &&
          c.providerName === input.providerName &&
          c.modelId === input.modelId,
      );
      if (found) return found;
      const created: KnowledgeUsageCounterEntity = {
        id: nextUuid(),
        usageDateIst: input.usageDateIst,
        usageMonthIst: input.usageMonthIst,
        providerName: input.providerName,
        modelId: input.modelId,
        requestCount: 0,
        embeddedCharacterCount: 0,
        estimatedTokenCount: 0,
        estimatedCostInr: 0,
        budgetExhaustedCount: 0,
        updatedAt: new Date(),
      };
      kb.usageCounters.push(created);
      return created;
    },

    async getMonthlyUsageSummary(input) {
      return kb.usageCounters
        .filter(
          (c) =>
            c.usageMonthIst === input.usageMonthIst &&
            c.providerName === input.providerName &&
            c.modelId === input.modelId,
        )
        .reduce(
          (acc, c) => ({
            requestCount: acc.requestCount + c.requestCount,
            embeddedCharacterCount:
              acc.embeddedCharacterCount + c.embeddedCharacterCount,
            estimatedTokenCount: acc.estimatedTokenCount + c.estimatedTokenCount,
            estimatedCostInr: acc.estimatedCostInr + c.estimatedCostInr,
            budgetExhaustedCount:
              acc.budgetExhaustedCount + c.budgetExhaustedCount,
          }),
          {
            requestCount: 0,
            embeddedCharacterCount: 0,
            estimatedTokenCount: 0,
            estimatedCostInr: 0,
            budgetExhaustedCount: 0,
          },
        );
    },

    async incrementUsageCounter(input) {
      const curr = await this.getOrCreateDailyUsageCounter(input);
      const updated: KnowledgeUsageCounterEntity = {
        ...curr,
        requestCount: curr.requestCount + input.addRequests,
        embeddedCharacterCount: curr.embeddedCharacterCount + input.addChars,
        estimatedTokenCount: curr.estimatedTokenCount + input.addTokens,
        estimatedCostInr: curr.estimatedCostInr + input.addCostInr,
        budgetExhaustedCount:
          curr.budgetExhaustedCount + (input.addBudgetExhausted ?? 0),
        updatedAt: new Date(),
      };
      kb.usageCounters = kb.usageCounters.map((c) =>
        c.id === curr.id ? updated : c,
      );
      return updated;
    },

    async recordRetrievalMetric(input) {
      const rec: KnowledgeRetrievalMetricEntity = {
        id: nextUuid(),
        ...input,
        recordedAt: new Date(),
      };
      kb.retrievalMetrics.push(rec);
      return rec;
    },

    async listRetrievalMetrics(limit = 100) {
      return [...kb.retrievalMetrics].reverse().slice(0, limit);
    },

    async upsertEvaluationCase(input) {
      const idx = kb.evaluationCases.findIndex((c) => c.caseKey === input.caseKey);
      const now = new Date();
      if (idx >= 0) {
        const updated: KnowledgeEvaluationCaseEntity = {
          ...kb.evaluationCases[idx]!,
          ...input,
        };
        kb.evaluationCases[idx] = updated;
        return updated;
      }
      const created: KnowledgeEvaluationCaseEntity = {
        id: nextUuid(),
        ...input,
        createdAt: now,
      };
      kb.evaluationCases.push(created);
      return created;
    },

    async listEvaluationCases() {
      return [...kb.evaluationCases];
    },

    async searchEligibleChunksByKeyword(input) {
      const results: ScoredChunkCandidate[] = [];
      const terms = input.queryTerms.map((t) => t.toLowerCase()).filter((t) => t.length >= 2);
      for (const chunk of kb.chunks) {
        if (!chunk.isEligibleForRetrieval || chunk.indexVersion !== input.indexVersion) {
          continue;
        }
        if (
          input.allowedSourceTypes &&
          input.allowedSourceTypes.length > 0 &&
          !input.allowedSourceTypes.includes(chunk.sourceType)
        ) {
          continue;
        }
        const source = kb.sources.find((s) => s.id === chunk.sourceId);
        const rev = kb.revisions.find((r) => r.id === chunk.documentRevisionId);
        if (!source || !rev) continue;
        if (
          !source.knowledgeEligible ||
          source.publicationStatus !== 'PUBLISHED' ||
          !rev.isActiveForRetrieval ||
          rev.publicationStatus !== 'PUBLISHED'
        ) {
          continue;
        }
        if (source.reverificationDueAt && source.reverificationDueAt <= input.now) continue;
        if (rev.expiresAt && rev.expiresAt <= input.now) continue;
        if (rev.effectiveFrom && rev.effectiveFrom > input.now) continue;

        const haystack =
          `${chunk.sectionTitle} ${chunk.chunkText} ${chunk.searchLexemes}`.toLowerCase();
        let hits = 0;
        for (const t of terms) {
          if (haystack.includes(t)) hits += 1;
        }
        if (input.rawNormalizedQuery && haystack.includes(input.rawNormalizedQuery.toLowerCase())) {
          hits += 2;
        }
        if (hits > 0) {
          const score = hits / Math.max(1, terms.length);
          results.push({ chunk, source, revision: rev, score });
        }
      }
      return results.sort((a, b) => b.score - a.score).slice(0, input.limit);
    },

    async searchEligibleChunksByVector(input) {
      const results: ScoredChunkCandidate[] = [];
      for (const emb of kb.embeddings) {
        if (
          emb.indexVersion !== input.indexVersion ||
          emb.modelId !== input.modelId ||
          emb.configVersion !== input.configVersion ||
          emb.dimensions !== input.dimensions
        ) {
          continue;
        }
        const chunk = kb.chunks.find((c) => c.id === emb.chunkId);
        if (!chunk || !chunk.isEligibleForRetrieval || chunk.indexVersion !== input.indexVersion) {
          continue;
        }
        if (
          input.allowedSourceTypes &&
          input.allowedSourceTypes.length > 0 &&
          !input.allowedSourceTypes.includes(chunk.sourceType)
        ) {
          continue;
        }
        const source = kb.sources.find((s) => s.id === chunk.sourceId);
        const rev = kb.revisions.find((r) => r.id === chunk.documentRevisionId);
        if (!source || !rev) continue;
        if (
          !source.knowledgeEligible ||
          source.publicationStatus !== 'PUBLISHED' ||
          !rev.isActiveForRetrieval ||
          rev.publicationStatus !== 'PUBLISHED'
        ) {
          continue;
        }
        if (source.reverificationDueAt && source.reverificationDueAt <= input.now) continue;
        if (rev.expiresAt && rev.expiresAt <= input.now) continue;
        if (rev.effectiveFrom && rev.effectiveFrom > input.now) continue;

        const sim = cosineSimilarity(input.queryVector, emb.vectorValues);
        results.push({ chunk, source, revision: rev, score: Math.max(0, sim) });
      }
      return results.sort((a, b) => b.score - a.score).slice(0, input.limit);
    },
  };
}
