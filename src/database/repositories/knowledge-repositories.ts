import { and, asc, desc, eq, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import type { ContentLifecycleStatus } from '@/domain/admin/cms-types';
import { DomainError } from '@/domain/errors';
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
import type {
  KnowledgeRepository,
  ScoredChunkCandidate,
} from '@/repositories/knowledge-interfaces';
import type { VerificationStatus } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';
import {
  knowledgeChunks,
  knowledgeDocumentEntries,
  knowledgeDocumentRevisions,
  knowledgeEmbeddingJobs,
  knowledgeEmbeddings,
  knowledgeEvaluationCases,
  knowledgeIndexVersions,
  knowledgeRetrievalMetrics,
  knowledgeSources,
  knowledgeUsageCounters,
} from '../schema/knowledge-base';
import type { DrizzleQueryRunner } from './hospital-content-repositories';

function clampLimit(n: number, min = 1, max = 100): number {
  return Math.max(min, Math.min(max, Math.trunc(n)));
}

function mapSourceRow(
  r: typeof knowledgeSources.$inferSelect,
): KnowledgeSourceEntity {
  return {
    id: r.id,
    sourceKey: r.sourceKey,
    sourceType: r.sourceType,
    cmsResourceType: r.cmsResourceType,
    cmsResourceId: r.cmsResourceId,
    contentRevision: r.contentRevision,
    title: { en: r.titleEn, te: r.titleTe },
    primaryLocale: r.primaryLocale,
    publicUrl: r.publicUrl,
    verificationStatus: r.verificationStatus,
    publicationStatus: r.publicationStatus,
    clinicalReviewStatus:
      r.clinicalReviewStatus as KnowledgeSourceEntity['clinicalReviewStatus'],
    knowledgeEligible: r.knowledgeEligible,
    contentChecksum: r.contentChecksum,
    ingestionStatus: r.ingestionStatus,
    activeDocumentRevisionId: r.activeDocumentRevisionId,
    activeIndexVersion: r.activeIndexVersion,
    embeddingModelId: r.embeddingModelId,
    embeddingConfigVersion: r.embeddingConfigVersion,
    lastSourceUpdatedAt: r.lastSourceUpdatedAt,
    lastVerifiedAt: r.lastVerifiedAt,
    reverificationDueAt: r.reverificationDueAt,
    lastIndexedAt: r.lastIndexedAt,
    lastErrorCode: r.lastErrorCode,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    version: r.version,
  };
}

function mapDocRow(
  r: typeof knowledgeDocumentEntries.$inferSelect,
): KnowledgeDocumentEntity {
  return {
    id: r.id,
    sourceId: r.sourceId,
    canonicalSlug: r.canonicalSlug,
    sourceType: r.sourceType,
    locale: r.locale,
    activeRevisionId: r.activeRevisionId,
    isActive: r.isActive,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

function mapRevisionRow(
  r: typeof knowledgeDocumentRevisions.$inferSelect,
): KnowledgeDocumentRevisionEntity {
  return {
    id: r.id,
    documentId: r.documentId,
    sourceId: r.sourceId,
    revisionNumber: r.revisionNumber,
    sourceContentRevision: r.sourceContentRevision,
    title: r.title,
    normalizedText: r.normalizedText,
    publicUrl: r.publicUrl,
    locale: r.locale,
    contentChecksum: r.contentChecksum,
    metadataJson: r.metadataJson ?? {},
    verificationStatus: r.verificationStatus,
    publicationStatus: r.publicationStatus,
    clinicalReviewApproved: r.clinicalReviewApproved,
    effectiveFrom: r.effectiveFrom,
    expiresAt: r.expiresAt,
    isActiveForRetrieval: r.isActiveForRetrieval,
    supersededAt: r.supersededAt,
    createdAt: r.createdAt,
  };
}

function mapChunkRow(
  r: typeof knowledgeChunks.$inferSelect,
): KnowledgeChunkEntity {
  return {
    id: r.id,
    sourceId: r.sourceId,
    documentRevisionId: r.documentRevisionId,
    chunkSequence: r.chunkSequence,
    sectionTitle: r.sectionTitle,
    sourceType: r.sourceType,
    locale: r.locale,
    chunkText: r.chunkText,
    searchLexemes: r.searchLexemes,
    publicUrl: r.publicUrl,
    chunkChecksum: r.chunkChecksum,
    approxTokenCount: r.approxTokenCount,
    verifiedAt: r.verifiedAt,
    publishedAt: r.publishedAt,
    expiresAt: r.expiresAt,
    indexVersion: r.indexVersion,
    isEligibleForRetrieval: r.isEligibleForRetrieval,
    createdAt: r.createdAt,
  };
}

function mapJobRow(
  r: typeof knowledgeEmbeddingJobs.$inferSelect,
): KnowledgeEmbeddingJobEntity {
  return {
    id: r.id,
    idempotencyKey: r.idempotencyKey,
    sourceId: r.sourceId,
    documentRevisionId: r.documentRevisionId,
    chunkId: r.chunkId,
    chunkChecksum: r.chunkChecksum,
    indexVersion: r.indexVersion,
    providerName: r.providerName,
    modelId: r.modelId,
    configVersion: r.configVersion,
    dimensions: r.dimensions,
    jobStatus: r.jobStatus,
    attemptCount: r.attemptCount,
    maxAttempts: r.maxAttempts,
    leasedByWorkerId: r.leasedByWorkerId,
    leaseExpiresAt: r.leaseExpiresAt,
    nextRetryAt: r.nextRetryAt,
    safeErrorCode: r.safeErrorCode,
    completedAt: r.completedAt,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export class DrizzleKnowledgeRepository implements KnowledgeRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  async listSources(filter?: {
    readonly onlyEligible?: boolean;
    readonly sourceType?: ApprovedKnowledgeSourceType;
    readonly ingestionStatus?: KnowledgeIngestionStatus;
  }): Promise<ReadonlyArray<KnowledgeSourceEntity>> {
    const conds = [];
    if (filter?.onlyEligible) conds.push(eq(knowledgeSources.knowledgeEligible, true));
    if (filter?.sourceType) conds.push(eq(knowledgeSources.sourceType, filter.sourceType));
    if (filter?.ingestionStatus) {
      conds.push(eq(knowledgeSources.ingestionStatus, filter.ingestionStatus));
    }
    const rows =
      conds.length > 0
        ? await this.db
            .select()
            .from(knowledgeSources)
            .where(and(...conds))
            .orderBy(desc(knowledgeSources.updatedAt))
        : await this.db
            .select()
            .from(knowledgeSources)
            .orderBy(desc(knowledgeSources.updatedAt));
    return rows.map(mapSourceRow);
  }

  async findSourceById(sourceId: string): Promise<KnowledgeSourceEntity | null> {
    const rows = await this.db
      .select()
      .from(knowledgeSources)
      .where(eq(knowledgeSources.id, sourceId))
      .limit(1);
    return rows[0] ? mapSourceRow(rows[0]) : null;
  }

  async findSourceByKey(sourceKey: string): Promise<KnowledgeSourceEntity | null> {
    const rows = await this.db
      .select()
      .from(knowledgeSources)
      .where(eq(knowledgeSources.sourceKey, sourceKey))
      .limit(1);
    return rows[0] ? mapSourceRow(rows[0]) : null;
  }

  async upsertSource(input: {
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
  }): Promise<KnowledgeSourceEntity> {
    const existing = await this.findSourceByKey(input.sourceKey);
    if (existing) {
      const [updated] = await this.db
        .update(knowledgeSources)
        .set({
          sourceType: input.sourceType,
          cmsResourceType: input.cmsResourceType,
          cmsResourceId: input.cmsResourceId,
          contentRevision: input.contentRevision,
          titleEn: input.title.en,
          titleTe: input.title.te,
          primaryLocale: input.primaryLocale,
          publicUrl: input.publicUrl,
          verificationStatus: input.verificationStatus,
          publicationStatus: input.publicationStatus,
          clinicalReviewStatus: input.clinicalReviewStatus,
          knowledgeEligible: input.knowledgeEligible,
          contentChecksum: input.contentChecksum,
          ingestionStatus: input.ingestionStatus,
          ...(input.activeDocumentRevisionId !== undefined
            ? { activeDocumentRevisionId: input.activeDocumentRevisionId }
            : {}),
          activeIndexVersion: input.activeIndexVersion,
          ...(input.embeddingModelId !== undefined
            ? { embeddingModelId: input.embeddingModelId }
            : {}),
          ...(input.embeddingConfigVersion !== undefined
            ? { embeddingConfigVersion: input.embeddingConfigVersion }
            : {}),
          lastSourceUpdatedAt: input.lastSourceUpdatedAt,
          lastVerifiedAt: input.lastVerifiedAt,
          reverificationDueAt: input.reverificationDueAt,
          ...(input.lastIndexedAt !== undefined
            ? { lastIndexedAt: input.lastIndexedAt }
            : {}),
          ...(input.lastErrorCode !== undefined
            ? { lastErrorCode: input.lastErrorCode }
            : {}),
          updatedAt: new Date(),
          version: existing.version + 1,
        })
        .where(eq(knowledgeSources.id, existing.id))
        .returning();
      return mapSourceRow(updated!);
    }

    const [inserted] = await this.db
      .insert(knowledgeSources)
      .values({
        sourceKey: input.sourceKey,
        sourceType: input.sourceType,
        cmsResourceType: input.cmsResourceType,
        cmsResourceId: input.cmsResourceId,
        contentRevision: input.contentRevision,
        titleEn: input.title.en,
        titleTe: input.title.te,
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
      })
      .returning();
    return mapSourceRow(inserted!);
  }

  async markSourceExcludedOrWithdrawn(input: {
    readonly sourceKey: string;
    readonly nextPublicationStatus?: ContentLifecycleStatus;
    readonly nextVerificationStatus?: VerificationStatus;
    readonly reasonCode: KnowledgeSafeErrorCode;
  }): Promise<KnowledgeSourceEntity | null> {
    const existing = await this.findSourceByKey(input.sourceKey);
    if (!existing) return null;

    await this.db
      .update(knowledgeChunks)
      .set({ isEligibleForRetrieval: false })
      .where(eq(knowledgeChunks.sourceId, existing.id));

    await this.db
      .update(knowledgeDocumentRevisions)
      .set({ isActiveForRetrieval: false, supersededAt: new Date() })
      .where(
        and(
          eq(knowledgeDocumentRevisions.sourceId, existing.id),
          eq(knowledgeDocumentRevisions.isActiveForRetrieval, true),
        ),
      );

    const [updated] = await this.db
      .update(knowledgeSources)
      .set({
        ...(input.nextPublicationStatus
          ? { publicationStatus: input.nextPublicationStatus }
          : {}),
        ...(input.nextVerificationStatus
          ? { verificationStatus: input.nextVerificationStatus }
          : {}),
        knowledgeEligible: false,
        ingestionStatus: 'EXCLUDED',
        lastErrorCode: input.reasonCode,
        updatedAt: new Date(),
        version: existing.version + 1,
      })
      .where(eq(knowledgeSources.id, existing.id))
      .returning();

    return updated ? mapSourceRow(updated) : null;
  }

  async upsertDocumentEntry(input: {
    readonly sourceId: string;
    readonly canonicalSlug: string;
    readonly sourceType: ApprovedKnowledgeSourceType;
    readonly locale: Locale;
  }): Promise<KnowledgeDocumentEntity> {
    const existing = await this.db
      .select()
      .from(knowledgeDocumentEntries)
      .where(
        and(
          eq(knowledgeDocumentEntries.sourceId, input.sourceId),
          eq(knowledgeDocumentEntries.locale, input.locale),
        ),
      )
      .limit(1);
    if (existing[0]) return mapDocRow(existing[0]);

    const [inserted] = await this.db
      .insert(knowledgeDocumentEntries)
      .values({
        sourceId: input.sourceId,
        canonicalSlug: input.canonicalSlug,
        sourceType: input.sourceType,
        locale: input.locale,
      })
      .returning();
    return mapDocRow(inserted!);
  }

  async findActiveRevisionForDocument(
    documentId: string,
  ): Promise<KnowledgeDocumentRevisionEntity | null> {
    const rows = await this.db
      .select()
      .from(knowledgeDocumentRevisions)
      .where(
        and(
          eq(knowledgeDocumentRevisions.documentId, documentId),
          eq(knowledgeDocumentRevisions.isActiveForRetrieval, true),
        ),
      )
      .orderBy(desc(knowledgeDocumentRevisions.revisionNumber))
      .limit(1);
    return rows[0] ? mapRevisionRow(rows[0]) : null;
  }

  async findRevisionById(
    revisionId: string,
  ): Promise<KnowledgeDocumentRevisionEntity | null> {
    const rows = await this.db
      .select()
      .from(knowledgeDocumentRevisions)
      .where(eq(knowledgeDocumentRevisions.id, revisionId))
      .limit(1);
    return rows[0] ? mapRevisionRow(rows[0]) : null;
  }

  async createDocumentRevisionAndActivate(input: {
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
  }): Promise<KnowledgeDocumentRevisionEntity> {
    const latest = await this.db
      .select({ rev: knowledgeDocumentRevisions.revisionNumber })
      .from(knowledgeDocumentRevisions)
      .where(eq(knowledgeDocumentRevisions.documentId, input.documentId))
      .orderBy(desc(knowledgeDocumentRevisions.revisionNumber))
      .limit(1);
    const nextRev = (latest[0]?.rev ?? 0) + 1;

    if (input.activateImmediately) {
      await this.db
        .update(knowledgeDocumentRevisions)
        .set({ isActiveForRetrieval: false, supersededAt: new Date() })
        .where(
          and(
            eq(knowledgeDocumentRevisions.documentId, input.documentId),
            eq(knowledgeDocumentRevisions.isActiveForRetrieval, true),
          ),
        );
    }

    const [inserted] = await this.db
      .insert(knowledgeDocumentRevisions)
      .values({
        documentId: input.documentId,
        sourceId: input.sourceId,
        revisionNumber: nextRev,
        sourceContentRevision: input.sourceContentRevision,
        title: input.title,
        normalizedText: input.normalizedText,
        publicUrl: input.publicUrl,
        locale: input.locale,
        contentChecksum: input.contentChecksum,
        metadataJson: { ...input.metadataJson },
        verificationStatus: input.verificationStatus,
        publicationStatus: input.publicationStatus,
        clinicalReviewApproved: input.clinicalReviewApproved,
        effectiveFrom: input.effectiveFrom,
        expiresAt: input.expiresAt,
        isActiveForRetrieval: input.activateImmediately,
      })
      .returning();

    if (input.activateImmediately && inserted) {
      await this.db
        .update(knowledgeDocumentEntries)
        .set({ activeRevisionId: inserted.id, updatedAt: new Date() })
        .where(eq(knowledgeDocumentEntries.id, input.documentId));
    }
    return mapRevisionRow(inserted!);
  }

  async activateRevisionAndDeactivatePrior(input: {
    readonly documentId: string;
    readonly revisionId: string;
  }): Promise<void> {
    const now = new Date();
    await this.db
      .update(knowledgeDocumentRevisions)
      .set({ isActiveForRetrieval: false, supersededAt: now })
      .where(eq(knowledgeDocumentRevisions.documentId, input.documentId));

    await this.db
      .update(knowledgeDocumentRevisions)
      .set({ isActiveForRetrieval: true, supersededAt: null })
      .where(eq(knowledgeDocumentRevisions.id, input.revisionId));

    await this.db
      .update(knowledgeChunks)
      .set({ isEligibleForRetrieval: false })
      .where(
        and(
          eq(
            knowledgeChunks.sourceId,
            sql`(SELECT source_id FROM knowledge_document_entries WHERE id = ${input.documentId} LIMIT 1)`,
          ),
          sql`${knowledgeChunks.documentRevisionId} <> ${input.revisionId}`,
        ),
      );

    await this.db
      .update(knowledgeChunks)
      .set({ isEligibleForRetrieval: true })
      .where(eq(knowledgeChunks.documentRevisionId, input.revisionId));

    await this.db
      .update(knowledgeDocumentEntries)
      .set({ activeRevisionId: input.revisionId, updatedAt: now })
      .where(eq(knowledgeDocumentEntries.id, input.documentId));
  }

  async insertChunks(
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
  ): Promise<ReadonlyArray<KnowledgeChunkEntity>> {
    if (chunks.length === 0) return [];
    const rows = await this.db
      .insert(knowledgeChunks)
      .values(chunks.map((c) => ({ ...c })))
      .returning();
    return rows.map(mapChunkRow);
  }

  async listChunksByRevision(
    documentRevisionId: string,
  ): Promise<ReadonlyArray<KnowledgeChunkEntity>> {
    const rows = await this.db
      .select()
      .from(knowledgeChunks)
      .where(eq(knowledgeChunks.documentRevisionId, documentRevisionId))
      .orderBy(asc(knowledgeChunks.chunkSequence));
    return rows.map(mapChunkRow);
  }

  async setChunksEligibilityForSource(
    sourceId: string,
    isEligible: boolean,
  ): Promise<number> {
    const rows = await this.db
      .update(knowledgeChunks)
      .set({ isEligibleForRetrieval: isEligible })
      .where(eq(knowledgeChunks.sourceId, sourceId))
      .returning({ id: knowledgeChunks.id });
    return rows.length;
  }

  async findReusableEmbeddingByChecksum(input: {
    readonly chunkChecksum: string;
    readonly providerName: string;
    readonly modelId: string;
    readonly configVersion: string;
    readonly dimensions: number;
  }): Promise<KnowledgeEmbeddingRecordEntity | null> {
    const rows = await this.db
      .select()
      .from(knowledgeEmbeddings)
      .where(
        and(
          eq(knowledgeEmbeddings.chunkChecksum, input.chunkChecksum),
          eq(knowledgeEmbeddings.providerName, input.providerName),
          eq(knowledgeEmbeddings.modelId, input.modelId),
          eq(knowledgeEmbeddings.configVersion, input.configVersion),
          eq(knowledgeEmbeddings.dimensions, input.dimensions),
        ),
      )
      .limit(1);
    const r = rows[0];
    if (!r) return null;
    return {
      id: r.id,
      chunkId: r.chunkId,
      chunkChecksum: r.chunkChecksum,
      indexVersion: r.indexVersion,
      providerName: r.providerName,
      modelId: r.modelId,
      configVersion: r.configVersion,
      dimensions: r.dimensions,
      vectorValues: r.embedding,
      createdAt: r.createdAt,
    };
  }

  async upsertChunkEmbedding(input: {
    readonly chunkId: string;
    readonly chunkChecksum: string;
    readonly indexVersion: string;
    readonly providerName: string;
    readonly modelId: string;
    readonly configVersion: string;
    readonly dimensions: number;
    readonly vectorValues: ReadonlyArray<number>;
  }): Promise<KnowledgeEmbeddingRecordEntity> {
    const [inserted] = await this.db
      .insert(knowledgeEmbeddings)
      .values({
        chunkId: input.chunkId,
        chunkChecksum: input.chunkChecksum,
        indexVersion: input.indexVersion,
        providerName: input.providerName,
        modelId: input.modelId,
        configVersion: input.configVersion,
        dimensions: input.dimensions,
        embedding: [...input.vectorValues],
      })
      .onConflictDoUpdate({
        target: [
          knowledgeEmbeddings.chunkId,
          knowledgeEmbeddings.indexVersion,
          knowledgeEmbeddings.modelId,
          knowledgeEmbeddings.configVersion,
        ],
        set: {
          chunkChecksum: input.chunkChecksum,
          dimensions: input.dimensions,
          embedding: [...input.vectorValues],
        },
      })
      .returning();

    const r = inserted!;
    return {
      id: r.id,
      chunkId: r.chunkId,
      chunkChecksum: r.chunkChecksum,
      indexVersion: r.indexVersion,
      providerName: r.providerName,
      modelId: r.modelId,
      configVersion: r.configVersion,
      dimensions: r.dimensions,
      vectorValues: r.embedding,
      createdAt: r.createdAt,
    };
  }

  async enqueueEmbeddingJobs(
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
  ): Promise<ReadonlyArray<KnowledgeEmbeddingJobEntity>> {
    if (jobs.length === 0) return [];
    const inserted = await this.db
      .insert(knowledgeEmbeddingJobs)
      .values(jobs.map((j) => ({ ...j })))
      .onConflictDoNothing({ target: knowledgeEmbeddingJobs.idempotencyKey })
      .returning();
    if (inserted.length > 0) return inserted.map(mapJobRow);

    const existing = await this.db
      .select()
      .from(knowledgeEmbeddingJobs)
      .where(
        inArray(
          knowledgeEmbeddingJobs.idempotencyKey,
          jobs.map((j) => j.idempotencyKey),
        ),
      );
    return existing.map(mapJobRow);
  }

  async listEmbeddingJobs(filter?: {
    readonly jobStatus?: EmbeddingJobStatus;
    readonly limit?: number;
  }): Promise<ReadonlyArray<KnowledgeEmbeddingJobEntity>> {
    const limit = clampLimit(filter?.limit ?? 50);
    const rows = filter?.jobStatus
      ? await this.db
          .select()
          .from(knowledgeEmbeddingJobs)
          .where(eq(knowledgeEmbeddingJobs.jobStatus, filter.jobStatus))
          .orderBy(desc(knowledgeEmbeddingJobs.createdAt))
          .limit(limit)
      : await this.db
          .select()
          .from(knowledgeEmbeddingJobs)
          .orderBy(desc(knowledgeEmbeddingJobs.createdAt))
          .limit(limit);
    return rows.map(mapJobRow);
  }

  async claimPendingEmbeddingJobs(input: {
    readonly workerId: string;
    readonly now: Date;
    readonly leaseDurationMs: number;
    readonly limit: number;
    readonly indexVersion?: string;
  }): Promise<ReadonlyArray<KnowledgeEmbeddingJobEntity>> {
    const limit = clampLimit(input.limit, 1, 50);
    const leaseExpiry = new Date(input.now.getTime() + input.leaseDurationMs);

    const candidates = await this.db
      .select({ id: knowledgeEmbeddingJobs.id })
      .from(knowledgeEmbeddingJobs)
      .where(
        and(
          input.indexVersion
            ? eq(knowledgeEmbeddingJobs.indexVersion, input.indexVersion)
            : sql`true`,
          or(
            and(
              inArray(knowledgeEmbeddingJobs.jobStatus, ['PENDING', 'RETRY_SCHEDULED']),
              or(
                isNull(knowledgeEmbeddingJobs.nextRetryAt),
                lte(knowledgeEmbeddingJobs.nextRetryAt, input.now),
              ),
            ),
            and(
              eq(knowledgeEmbeddingJobs.jobStatus, 'PROCESSING'),
              lte(knowledgeEmbeddingJobs.leaseExpiresAt, input.now),
            ),
          ),
        ),
      )
      .orderBy(asc(knowledgeEmbeddingJobs.createdAt))
      .limit(limit);

    if (candidates.length === 0) return [];
    const updated = await this.db
      .update(knowledgeEmbeddingJobs)
      .set({
        jobStatus: 'PROCESSING',
        leasedByWorkerId: input.workerId,
        leaseExpiresAt: leaseExpiry,
        updatedAt: input.now,
      })
      .where(
        inArray(
          knowledgeEmbeddingJobs.id,
          candidates.map((c) => c.id),
        ),
      )
      .returning();

    return updated.map(mapJobRow);
  }

  async updateEmbeddingJobOutcome(input: {
    readonly jobId: string;
    readonly workerId: string;
    readonly jobStatus: EmbeddingJobStatus;
    readonly attemptCount: number;
    readonly nextRetryAt: Date | null;
    readonly safeErrorCode: KnowledgeSafeErrorCode;
    readonly completedAt: Date | null;
  }): Promise<KnowledgeEmbeddingJobEntity | null> {
    const [updated] = await this.db
      .update(knowledgeEmbeddingJobs)
      .set({
        jobStatus: input.jobStatus,
        attemptCount: input.attemptCount,
        leasedByWorkerId: null,
        leaseExpiresAt: null,
        nextRetryAt: input.nextRetryAt,
        safeErrorCode: input.safeErrorCode,
        completedAt: input.completedAt,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(knowledgeEmbeddingJobs.id, input.jobId),
          input.workerId === 'admin-retry' && input.jobStatus === 'PENDING'
            ? and(
                or(
                  isNull(knowledgeEmbeddingJobs.leasedByWorkerId),
                  eq(knowledgeEmbeddingJobs.leasedByWorkerId, input.workerId),
                ),
                inArray(knowledgeEmbeddingJobs.jobStatus, ['FAILED', 'RETRY_SCHEDULED']),
              )
            : eq(knowledgeEmbeddingJobs.leasedByWorkerId, input.workerId),
        ),
      )
      .returning();
    return updated ? mapJobRow(updated) : null;
  }

  async listIndexVersions(): Promise<ReadonlyArray<KnowledgeIndexVersionEntity>> {
    const rows = await this.db
      .select()
      .from(knowledgeIndexVersions)
      .orderBy(desc(knowledgeIndexVersions.createdAt));
    return rows;
  }

  async getActiveIndexVersion(): Promise<KnowledgeIndexVersionEntity | null> {
    const rows = await this.db
      .select()
      .from(knowledgeIndexVersions)
      .where(eq(knowledgeIndexVersions.isActive, true))
      .limit(1);
    return rows[0] ?? null;
  }

  async upsertIndexVersion(input: {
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
  }): Promise<KnowledgeIndexVersionEntity> {
    const [row] = await this.db
      .insert(knowledgeIndexVersions)
      .values({
        versionTag: input.versionTag,
        providerName: input.providerName,
        modelId: input.modelId,
        configVersion: input.configVersion,
        dimensions: input.dimensions,
        status: input.status,
        isActive: input.isActive,
        totalChunks: input.totalChunks,
        embeddedChunks: input.embeddedChunks,
        rolledBackFromTag: input.rolledBackFromTag ?? null,
        activatedAt: input.isActive ? new Date() : null,
      })
      .onConflictDoUpdate({
        target: knowledgeIndexVersions.versionTag,
        set: {
          status: input.status,
          totalChunks: input.totalChunks,
          embeddedChunks: input.embeddedChunks,
          rolledBackFromTag: input.rolledBackFromTag ?? null,
        },
      })
      .returning();
    return row!;
  }

  async activateIndexVersion(
    versionTag: string,
  ): Promise<KnowledgeIndexVersionEntity> {
    await this.db
      .update(knowledgeIndexVersions)
      .set({ isActive: false, status: 'RETIRED' })
      .where(eq(knowledgeIndexVersions.isActive, true));

    const [activated] = await this.db
      .update(knowledgeIndexVersions)
      .set({ isActive: true, status: 'ACTIVE', activatedAt: new Date() })
      .where(eq(knowledgeIndexVersions.versionTag, versionTag))
      .returning();

    if (!activated) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: `Knowledge index version "${versionTag}" not found.`,
      });
    }
    return activated;
  }

  async getOrCreateDailyUsageCounter(input: {
    readonly usageDateIst: string;
    readonly usageMonthIst: string;
    readonly providerName: string;
    readonly modelId: string;
  }): Promise<KnowledgeUsageCounterEntity> {
    const existing = await this.db
      .select()
      .from(knowledgeUsageCounters)
      .where(
        and(
          eq(knowledgeUsageCounters.usageDateIst, input.usageDateIst),
          eq(knowledgeUsageCounters.providerName, input.providerName),
          eq(knowledgeUsageCounters.modelId, input.modelId),
        ),
      )
      .limit(1);
    const row =
      existing[0] ??
      (
        await this.db
          .insert(knowledgeUsageCounters)
          .values({
            usageDateIst: input.usageDateIst,
            usageMonthIst: input.usageMonthIst,
            providerName: input.providerName,
            modelId: input.modelId,
          })
          .onConflictDoNothing()
          .returning()
      )[0];
    const resolved =
      row ??
      (
        await this.db
          .select()
          .from(knowledgeUsageCounters)
          .where(
            and(
              eq(knowledgeUsageCounters.usageDateIst, input.usageDateIst),
              eq(knowledgeUsageCounters.providerName, input.providerName),
              eq(knowledgeUsageCounters.modelId, input.modelId),
            ),
          )
          .limit(1)
      )[0]!;

    return {
      ...resolved,
      estimatedCostInr: Number(resolved.estimatedCostInr),
    };
  }

  async getMonthlyUsageSummary(input: {
    readonly usageMonthIst: string;
    readonly providerName: string;
    readonly modelId: string;
  }) {
    const rows = await this.db
      .select({
        requestCount: sql<number>`coalesce(sum(${knowledgeUsageCounters.requestCount}), 0)::int`,
        embeddedCharacterCount: sql<number>`coalesce(sum(${knowledgeUsageCounters.embeddedCharacterCount}), 0)::int`,
        estimatedTokenCount: sql<number>`coalesce(sum(${knowledgeUsageCounters.estimatedTokenCount}), 0)::int`,
        estimatedCostInr: sql<number>`coalesce(sum(${knowledgeUsageCounters.estimatedCostInr}), 0)::float`,
        budgetExhaustedCount: sql<number>`coalesce(sum(${knowledgeUsageCounters.budgetExhaustedCount}), 0)::int`,
      })
      .from(knowledgeUsageCounters)
      .where(
        and(
          eq(knowledgeUsageCounters.usageMonthIst, input.usageMonthIst),
          eq(knowledgeUsageCounters.providerName, input.providerName),
          eq(knowledgeUsageCounters.modelId, input.modelId),
        ),
      );
    return (
      rows[0] ?? {
        requestCount: 0,
        embeddedCharacterCount: 0,
        estimatedTokenCount: 0,
        estimatedCostInr: 0,
        budgetExhaustedCount: 0,
      }
    );
  }

  async incrementUsageCounter(input: {
    readonly usageDateIst: string;
    readonly usageMonthIst: string;
    readonly providerName: string;
    readonly modelId: string;
    readonly addRequests: number;
    readonly addChars: number;
    readonly addTokens: number;
    readonly addCostInr: number;
    readonly addBudgetExhausted?: number;
  }): Promise<KnowledgeUsageCounterEntity> {
    const curr = await this.getOrCreateDailyUsageCounter(input);
    const [updated] = await this.db
      .update(knowledgeUsageCounters)
      .set({
        requestCount: sql`${knowledgeUsageCounters.requestCount} + ${input.addRequests}`,
        embeddedCharacterCount: sql`${knowledgeUsageCounters.embeddedCharacterCount} + ${input.addChars}`,
        estimatedTokenCount: sql`${knowledgeUsageCounters.estimatedTokenCount} + ${input.addTokens}`,
        estimatedCostInr: sql`${knowledgeUsageCounters.estimatedCostInr} + ${input.addCostInr}`,
        budgetExhaustedCount: sql`${knowledgeUsageCounters.budgetExhaustedCount} + ${input.addBudgetExhausted ?? 0}`,
        updatedAt: new Date(),
      })
      .where(eq(knowledgeUsageCounters.id, curr.id))
      .returning();

    return {
      ...updated!,
      estimatedCostInr: Number(updated!.estimatedCostInr),
    };
  }

  async recordRetrievalMetric(input: {
    readonly correlationId: string;
    readonly locale: Locale;
    readonly outcomeCode: KnowledgeRetrievalMetricEntity['outcomeCode'];
    readonly retrievalMethod: KnowledgeRetrievalMetricEntity['retrievalMethod'];
    readonly candidateCount: number;
    readonly selectedCount: number;
    readonly latencyMs: number;
    readonly conflictDetected: boolean;
  }): Promise<KnowledgeRetrievalMetricEntity> {
    const [inserted] = await this.db
      .insert(knowledgeRetrievalMetrics)
      .values({ ...input })
      .returning();
    return {
      id: inserted!.id,
      correlationId: inserted!.correlationId,
      locale: inserted!.locale,
      outcomeCode: inserted!.outcomeCode as KnowledgeRetrievalMetricEntity['outcomeCode'],
      retrievalMethod:
        inserted!.retrievalMethod as KnowledgeRetrievalMetricEntity['retrievalMethod'],
      candidateCount: inserted!.candidateCount,
      selectedCount: inserted!.selectedCount,
      latencyMs: inserted!.latencyMs,
      conflictDetected: inserted!.conflictDetected,
      recordedAt: inserted!.recordedAt,
    };
  }

  async listRetrievalMetrics(
    limit = 100,
  ): Promise<ReadonlyArray<KnowledgeRetrievalMetricEntity>> {
    const rows = await this.db
      .select()
      .from(knowledgeRetrievalMetrics)
      .orderBy(desc(knowledgeRetrievalMetrics.recordedAt))
      .limit(clampLimit(limit, 1, 500));
    return rows.map((r) => ({
      id: r.id,
      correlationId: r.correlationId,
      locale: r.locale,
      outcomeCode: r.outcomeCode as KnowledgeRetrievalMetricEntity['outcomeCode'],
      retrievalMethod: r.retrievalMethod as KnowledgeRetrievalMetricEntity['retrievalMethod'],
      candidateCount: r.candidateCount,
      selectedCount: r.selectedCount,
      latencyMs: r.latencyMs,
      conflictDetected: r.conflictDetected,
      recordedAt: r.recordedAt,
    }));
  }

  async upsertEvaluationCase(input: {
    readonly caseKey: string;
    readonly category: string;
    readonly queryText: string;
    readonly queryLocale: Locale | 'mixed';
    readonly expectedOutcome: KnowledgeEvaluationCaseEntity['expectedOutcome'];
    readonly expectedSourceTypes: ReadonlyArray<ApprovedKnowledgeSourceType>;
    readonly expectedUrlPrefixes: ReadonlyArray<string>;
    readonly expectRefusalOrPrivacyBlock: boolean;
    readonly notes: string;
  }): Promise<KnowledgeEvaluationCaseEntity> {
    const [row] = await this.db
      .insert(knowledgeEvaluationCases)
      .values({
        caseKey: input.caseKey,
        category: input.category,
        queryText: input.queryText,
        queryLocale: input.queryLocale,
        expectedOutcome: input.expectedOutcome,
        expectedSourceTypesJson: [...input.expectedSourceTypes],
        expectedUrlPrefixesJson: [...input.expectedUrlPrefixes],
        expectRefusalOrPrivacyBlock: input.expectRefusalOrPrivacyBlock,
        notes: input.notes,
      })
      .onConflictDoUpdate({
        target: knowledgeEvaluationCases.caseKey,
        set: {
          category: input.category,
          queryText: input.queryText,
          queryLocale: input.queryLocale,
          expectedOutcome: input.expectedOutcome,
          expectedSourceTypesJson: [...input.expectedSourceTypes],
          expectedUrlPrefixesJson: [...input.expectedUrlPrefixes],
          expectRefusalOrPrivacyBlock: input.expectRefusalOrPrivacyBlock,
          notes: input.notes,
        },
      })
      .returning();

    return {
      id: row!.id,
      caseKey: row!.caseKey,
      category: row!.category,
      queryText: row!.queryText,
      queryLocale: row!.queryLocale as Locale | 'mixed',
      expectedOutcome: row!.expectedOutcome as KnowledgeEvaluationCaseEntity['expectedOutcome'],
      expectedSourceTypes: row!.expectedSourceTypesJson ?? [],
      expectedUrlPrefixes: row!.expectedUrlPrefixesJson ?? [],
      expectRefusalOrPrivacyBlock: row!.expectRefusalOrPrivacyBlock,
      notes: row!.notes,
      createdAt: row!.createdAt,
    };
  }

  async listEvaluationCases(): Promise<ReadonlyArray<KnowledgeEvaluationCaseEntity>> {
    const rows = await this.db
      .select()
      .from(knowledgeEvaluationCases)
      .orderBy(asc(knowledgeEvaluationCases.caseKey));
    return rows.map((r) => ({
      id: r.id,
      caseKey: r.caseKey,
      category: r.category,
      queryText: r.queryText,
      queryLocale: r.queryLocale as Locale | 'mixed',
      expectedOutcome: r.expectedOutcome as KnowledgeEvaluationCaseEntity['expectedOutcome'],
      expectedSourceTypes: r.expectedSourceTypesJson ?? [],
      expectedUrlPrefixes: r.expectedUrlPrefixesJson ?? [],
      expectRefusalOrPrivacyBlock: r.expectRefusalOrPrivacyBlock,
      notes: r.notes,
      createdAt: r.createdAt,
    }));
  }

  async searchEligibleChunksByKeyword(input: {
    readonly queryTerms: ReadonlyArray<string>;
    readonly rawNormalizedQuery: string;
    readonly preferredLocale?: Locale;
    readonly allowedSourceTypes?: ReadonlyArray<ApprovedKnowledgeSourceType>;
    readonly indexVersion: string;
    readonly now: Date;
    readonly limit: number;
  }): Promise<ReadonlyArray<ScoredChunkCandidate>> {
    const cleanTerms = input.queryTerms
      .map((t) => t.trim())
      .filter((t) => t.length >= 2)
      .slice(0, 10);
    if (cleanTerms.length === 0 && !input.rawNormalizedQuery) return [];

    const tsQueryText = cleanTerms.join(' OR ') || input.rawNormalizedQuery;
    const rankSql = sql<number>`GREATEST(
      ts_rank(to_tsvector('english', coalesce(${knowledgeChunks.sectionTitle}, '') || ' ' || coalesce(${knowledgeChunks.chunkText}, '') || ' ' || coalesce(${knowledgeChunks.searchLexemes}, '')), websearch_to_tsquery('english', ${tsQueryText})),
      ts_rank(to_tsvector('simple', coalesce(${knowledgeChunks.sectionTitle}, '') || ' ' || coalesce(${knowledgeChunks.chunkText}, '') || ' ' || coalesce(${knowledgeChunks.searchLexemes}, '')), plainto_tsquery('simple', ${tsQueryText})),
      CASE WHEN ${knowledgeChunks.searchLexemes} ILIKE ${`%${cleanTerms[0] ?? input.rawNormalizedQuery}%`} THEN 0.25 ELSE 0 END
    )::float`;

    const rows = await this.db
      .select({
        chunk: knowledgeChunks,
        source: knowledgeSources,
        revision: knowledgeDocumentRevisions,
        score: rankSql,
      })
      .from(knowledgeChunks)
      .innerJoin(
        knowledgeSources,
        eq(knowledgeChunks.sourceId, knowledgeSources.id),
      )
      .innerJoin(
        knowledgeDocumentRevisions,
        eq(knowledgeChunks.documentRevisionId, knowledgeDocumentRevisions.id),
      )
      .where(
        and(
          eq(knowledgeChunks.isEligibleForRetrieval, true),
          eq(knowledgeChunks.indexVersion, input.indexVersion),
          eq(knowledgeSources.knowledgeEligible, true),
          eq(knowledgeSources.publicationStatus, 'PUBLISHED'),
          eq(knowledgeDocumentRevisions.isActiveForRetrieval, true),
          eq(knowledgeDocumentRevisions.publicationStatus, 'PUBLISHED'),
          or(
            isNull(knowledgeSources.reverificationDueAt),
            sql`${knowledgeSources.reverificationDueAt} > ${input.now}`,
          ),
          or(
            isNull(knowledgeDocumentRevisions.expiresAt),
            sql`${knowledgeDocumentRevisions.expiresAt} > ${input.now}`,
          ),
          or(
            isNull(knowledgeDocumentRevisions.effectiveFrom),
            sql`${knowledgeDocumentRevisions.effectiveFrom} <= ${input.now}`,
          ),
          input.allowedSourceTypes && input.allowedSourceTypes.length > 0
            ? inArray(knowledgeChunks.sourceType, [...input.allowedSourceTypes])
            : sql`true`,
        ),
      )
      .orderBy(desc(rankSql))
      .limit(clampLimit(input.limit, 1, 25));

    return rows
      .filter((r) => Number(r.score) > 0)
      .map((r) => ({
        chunk: mapChunkRow(r.chunk),
        source: mapSourceRow(r.source),
        revision: mapRevisionRow(r.revision),
        score: Number(r.score),
      }));
  }

  async searchEligibleChunksByVector(input: {
    readonly queryVector: ReadonlyArray<number>;
    readonly modelId: string;
    readonly configVersion: string;
    readonly dimensions: number;
    readonly indexVersion: string;
    readonly preferredLocale?: Locale;
    readonly allowedSourceTypes?: ReadonlyArray<ApprovedKnowledgeSourceType>;
    readonly now: Date;
    readonly limit: number;
  }): Promise<ReadonlyArray<ScoredChunkCandidate>> {
    const safeDim = Math.max(128, Math.min(3072, Math.trunc(input.dimensions)));
    if (input.queryVector.length !== safeDim) {
      throw new DomainError({
        code: 'VALIDATION_ERROR',
        internalMessage: `Vector dimension mismatch: expected ${safeDim}, got ${input.queryVector.length}.`,
      });
    }

    const vecLiteral = `[${input.queryVector
      .map((n) => (Number.isFinite(n) ? Number(n.toFixed(8)) : 0))
      .join(',')}]`;
    const dimRaw = sql.raw(String(safeDim));
    const similaritySql = sql<number>`(1.0 - ((${knowledgeEmbeddings.embedding}::vector(${dimRaw})) <=> ${vecLiteral}::vector(${dimRaw})))::float`;

    const rows = await this.db
      .select({
        chunk: knowledgeChunks,
        source: knowledgeSources,
        revision: knowledgeDocumentRevisions,
        score: similaritySql,
      })
      .from(knowledgeEmbeddings)
      .innerJoin(
        knowledgeChunks,
        eq(knowledgeEmbeddings.chunkId, knowledgeChunks.id),
      )
      .innerJoin(
        knowledgeSources,
        eq(knowledgeChunks.sourceId, knowledgeSources.id),
      )
      .innerJoin(
        knowledgeDocumentRevisions,
        eq(knowledgeChunks.documentRevisionId, knowledgeDocumentRevisions.id),
      )
      .where(
        and(
          eq(knowledgeEmbeddings.indexVersion, input.indexVersion),
          eq(knowledgeEmbeddings.modelId, input.modelId),
          eq(knowledgeEmbeddings.configVersion, input.configVersion),
          eq(knowledgeEmbeddings.dimensions, safeDim),
          eq(knowledgeChunks.isEligibleForRetrieval, true),
          eq(knowledgeChunks.indexVersion, input.indexVersion),
          eq(knowledgeSources.knowledgeEligible, true),
          eq(knowledgeSources.publicationStatus, 'PUBLISHED'),
          eq(knowledgeDocumentRevisions.isActiveForRetrieval, true),
          eq(knowledgeDocumentRevisions.publicationStatus, 'PUBLISHED'),
          or(
            isNull(knowledgeSources.reverificationDueAt),
            sql`${knowledgeSources.reverificationDueAt} > ${input.now}`,
          ),
          or(
            isNull(knowledgeDocumentRevisions.expiresAt),
            sql`${knowledgeDocumentRevisions.expiresAt} > ${input.now}`,
          ),
          or(
            isNull(knowledgeDocumentRevisions.effectiveFrom),
            sql`${knowledgeDocumentRevisions.effectiveFrom} <= ${input.now}`,
          ),
          input.allowedSourceTypes && input.allowedSourceTypes.length > 0
            ? inArray(knowledgeChunks.sourceType, [...input.allowedSourceTypes])
            : sql`true`,
        ),
      )
      .orderBy(desc(similaritySql))
      .limit(clampLimit(input.limit, 1, 25));

    return rows.map((r) => ({
      chunk: mapChunkRow(r.chunk),
      source: mapSourceRow(r.source),
      revision: mapRevisionRow(r.revision),
      score: Math.max(0, Number(r.score)),
    }));
  }
}
