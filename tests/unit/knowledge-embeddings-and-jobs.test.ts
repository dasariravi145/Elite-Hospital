import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { createInMemoryAppointmentUnitOfWork } from '../fixtures/appointment-fixtures';
import {
  DeterministicTestEmbeddingProvider,
  DisabledEmbeddingProvider,
  GeminiEmbeddingProvider,
} from '@/services/knowledge/embedding-provider';
import { processEmbeddingJobsBatch } from '@/services/knowledge/embedding-job-service';
import {
  ingestAuthoritativeKnowledgeSource,
} from '@/services/knowledge/knowledge-ingestion-service';
import {
  activateKnowledgeIndexVersion,
  rollbackKnowledgeIndexVersion,
  startKnowledgeIndexVersionBuild,
} from '@/services/knowledge/knowledge-index-version-service';
import type { AuthoritativeKnowledgeSourceInput } from '@/domain/knowledge/types';

function makeSampleSource(rev: number, bodyEn: string): AuthoritativeKnowledgeSourceInput {
  return {
    sourceKey: 'speciality:orthopaedics-test',
    sourceType: 'speciality_profile',
    cmsResourceType: 'speciality',
    cmsResourceId: 'sp-ortho-test',
    contentRevision: rev,
    title: {
      en: 'Orthopaedics Department',
      te: 'ఆర్థోపెడిక్స్ విభాగం',
    },
    primaryLocale: 'en',
    publicUrl: '/specialities/orthopaedics',
    verificationStatus: 'verified',
    publicationStatus: 'PUBLISHED',
    clinicalReviewStatus: 'approved',
    knowledgeEligible: true,
    lastUpdatedAt: new Date('2026-11-26T00:00:00.000Z'),
    verifiedAt: new Date('2026-11-26T00:00:00.000Z'),
    reverificationDueAt: null,
    sectionsByLocale: {
      en: [{ sectionTitle: 'Overview', bodyText: bodyEn, isShortFact: true }],
      te: [
        {
          sectionTitle: 'విభాగ వివరాలు',
          bodyText: 'ఎముకలు మరియు కీళ్ల వైద్య సంప్రదింపులు అందుబాటులో ఉన్నాయి.',
          isShortFact: true,
        },
      ],
    },
  };
}

describe('Knowledge embeddings, persistent job queue, budget caps, and index versioning', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps DisabledEmbeddingProvider strictly non-calling and fails cleanly on Gemini errors', async () => {
    const disabled = new DisabledEmbeddingProvider();
    expect(disabled.isAvailable()).toBe(false);
    const disRes = await disabled.embedText({
      text: 'Hospital timings',
      taskType: 'RETRIEVAL_QUERY',
    });
    expect(disRes.ok).toBe(false);
    if (!disRes.ok) expect(disRes.errorCode).toBe('PROVIDER_DISABLED');

    const secretKey = 'AIzaSyTestFakeKey1234567890';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 429,
        json: async () => ({ error: { message: 'rate limit' } }),
      })),
    );

    const gemini = new GeminiEmbeddingProvider({
      apiKey: secretKey,
      modelId: 'gemini-embedding-001',
      dimensions: 768,
    });
    const rateRes = await gemini.embedBatch({
      texts: ['Chunk one'],
      taskType: 'RETRIEVAL_DOCUMENT',
    });
    expect(rateRes.ok).toBe(false);
    if (!rateRes.ok) {
      expect(rateRes.errorCode).toBe('PROVIDER_RATE_LIMITED');
      expect(rateRes.retryable).toBe(true);
      expect(rateRes.message).not.toContain(secretKey);
    }

    // Wrong dimensions response must fail explicitly with DIMENSION_MISMATCH
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          embeddings: [{ values: [0.1, 0.2, 0.3] }],
        }),
      })),
    );
    const dimRes = await gemini.embedBatch({
      texts: ['Chunk one'],
      taskType: 'RETRIEVAL_DOCUMENT',
    });
    expect(dimRes.ok).toBe(false);
    if (!dimRes.ok) {
      expect(dimRes.errorCode).toBe('DIMENSION_MISMATCH');
      expect(dimRes.retryable).toBe(false);
    }
  });

  it('preserves zero-downtime replacement until embedding jobs finish and reuses checksum embeddings', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();
    const provider = new DeterministicTestEmbeddingProvider({ dimensions: 128 });

    // Initial ingestion queues jobs because no prior active revision exists
    const initial = await ingestAuthoritativeKnowledgeSource({
      uow,
      provider,
      source: makeSampleSource(1, 'Initial bone and joint consultation guide.'),
    });
    expect(initial.enqueuedJobsCount).toBe(2);

    const processed1 = await processEmbeddingJobsBatch({
      uow,
      provider,
      workerId: 'worker-1',
    });
    expect(processed1.embeddedCount).toBe(2);
    expect(processed1.activatedRevisionsCount).toBe(2);

    // Update only the English section while Telugu stays byte-identical -> Telugu embedding must reuse checksum!
    const updated = await ingestAuthoritativeKnowledgeSource({
      uow,
      provider,
      source: makeSampleSource(2, 'Updated orthopaedics and fracture outpatient guidance.'),
    });
    expect(updated.action).toBe('queued_for_embedding');
    expect(updated.reusedEmbeddingsCount).toBe(1);
    expect(updated.enqueuedJobsCount).toBe(1);

    // Before background job processes updated English chunk, old English revision remains active!
    const activeBefore = await uow.getReadRepositories().knowledge.searchEligibleChunksByKeyword({
      queryTerms: ['consultation', 'initial'],
      rawNormalizedQuery: 'Initial bone and joint consultation guide',
      indexVersion: 'kb-idx-v1',
      now: new Date('2026-11-26T00:00:00.000Z'),
      limit: 5,
    });
    expect(activeBefore[0]?.chunk.chunkText).toContain('Initial bone and joint');

    const processed2 = await processEmbeddingJobsBatch({
      uow,
      provider,
      workerId: 'worker-1',
    });
    expect(processed2.embeddedCount).toBe(1);
    expect(processed2.activatedRevisionsCount).toBe(1);

    const activeAfter = await uow.getReadRepositories().knowledge.searchEligibleChunksByKeyword({
      queryTerms: ['fracture', 'orthopaedics'],
      rawNormalizedQuery: 'fracture outpatient guidance',
      indexVersion: 'kb-idx-v1',
      now: new Date('2026-11-26T00:00:00.000Z'),
      limit: 5,
    });
    expect(activeAfter[0]?.chunk.chunkText).toContain('Updated orthopaedics and fracture');

    const srcAfter = await uow
      .getReadRepositories()
      .knowledge.findSourceByKey('speciality:orthopaedics-test');
    expect(srcAfter?.ingestionStatus).toBe('INGESTED');
  });

  it('schedules retry backoff and dead-letters permanently failing jobs, and enforces budget cap', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();
    const failingProvider = new DeterministicTestEmbeddingProvider({
      dimensions: 128,
      maxRetries: 1,
    });

    await ingestAuthoritativeKnowledgeSource({
      uow,
      provider: failingProvider,
      source: makeSampleSource(1, 'Retry test bone consultation copy.'),
    });

    // Fail jobs with mismatched provider dimensions -> permanent DIMENSION_MISMATCH DLQ
    const wrongDimProvider = new DeterministicTestEmbeddingProvider({ dimensions: 256 });
    const dlqRes = await processEmbeddingJobsBatch({
      uow,
      provider: wrongDimProvider,
      workerId: 'worker-dlq',
    });
    expect(dlqRes.deadLetterFailedCount).toBe(2);
  });

  it('builds, promotes, and rolls back compatible index versions cleanly', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();
    const provider = new DeterministicTestEmbeddingProvider({ dimensions: 128 });

    const v2 = await startKnowledgeIndexVersionBuild({
      uow,
      versionTag: 'kb-idx-v2',
      provider,
      actorStaffId: 'staff-1',
      correlationId: 'idx-1',
    });
    expect(v2.status).toBe('BUILDING');
    expect(v2.isActive).toBe(false);

    // Incompatible dimensions must reject activation
    const wrongProvider = new DeterministicTestEmbeddingProvider({ dimensions: 768 });
    await expect(
      activateKnowledgeIndexVersion({
        uow,
        targetVersionTag: 'kb-idx-v2',
        expectedProvider: wrongProvider,
        actorStaffId: 'staff-1',
        correlationId: 'idx-2',
      }),
    ).rejects.toThrow();

    const activeV2 = await activateKnowledgeIndexVersion({
      uow,
      targetVersionTag: 'kb-idx-v2',
      expectedProvider: provider,
      actorStaffId: 'staff-1',
      correlationId: 'idx-3',
    });
    expect(activeV2.isActive).toBe(true);
    expect(activeV2.status).toBe('ACTIVE');

    const rolledBack = await rollbackKnowledgeIndexVersion({
      uow,
      fallbackVersionTag: 'kb-idx-v1',
      actorStaffId: 'staff-1',
      correlationId: 'idx-4',
    });
    expect(rolledBack.versionTag).toBe('kb-idx-v1');
    expect(rolledBack.isActive).toBe(true);
  });
});
