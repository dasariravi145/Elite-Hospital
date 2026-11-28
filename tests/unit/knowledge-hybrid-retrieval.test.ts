import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { createInMemoryAppointmentUnitOfWork } from '../fixtures/appointment-fixtures';
import {
  DeterministicTestEmbeddingProvider,
  DisabledEmbeddingProvider,
} from '@/services/knowledge/embedding-provider';
import { retrieveHospitalKnowledge } from '@/services/knowledge/hybrid-retrieval-service';
import { sharedKnowledgeQueryCache } from '@/services/knowledge/knowledge-cache-service';
import {
  ingestAllApprovedHospitalKnowledge,
  ingestAuthoritativeKnowledgeSource,
  withdrawKnowledgeSourceByKey,
} from '@/services/knowledge/knowledge-ingestion-service';

describe('Knowledge hybrid retrieval, deterministic lookup, conflicts, and cache', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sharedKnowledgeQueryCache.clear();
  });

  it('serves deterministic hospital facts and multilingual EN/TE queries with zero embedding calls', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();
    const disabledProvider = new DisabledEmbeddingProvider();

    await ingestAllApprovedHospitalKnowledge({
      uow,
      provider: disabledProvider,
    });

    const addressEn = await retrieveHospitalKnowledge({
      uow,
      provider: disabledProvider,
      request: {
        query: 'Where is Elite Hospital located in Tirupati?',
        correlationId: 'ret-1',
      },
    });
    expect(addressEn.outcome).toBe('EXACT_ANSWER_AVAILABLE');
    expect(addressEn.retrievalMethod).toBe('deterministic_fact');
    expect(addressEn.deterministicAnswer?.text.en).toContain("Reddy and Reddy's Colony");
    expect(addressEn.citations[0]?.publicUrl).toBe('/contact');

    const timingsTe = await retrieveHospitalKnowledge({
      uow,
      provider: disabledProvider,
      request: {
        query: 'ఓపీ సమయాలు ఏమిటి',
        correlationId: 'ret-2',
      },
    });
    expect(timingsTe.outcome).toBe('EXACT_ANSWER_AVAILABLE');
    expect(timingsTe.detectedLanguage).toBe('te');
    expect(timingsTe.deterministicAnswer?.verificationStatus).toBe('provisional');
    expect(timingsTe.deterministicAnswer?.caveat?.te).toContain('077998 10077');

    // Second identical query hits bounded TTL cache cleanly
    const cachedHit = await retrieveHospitalKnowledge({
      uow,
      provider: disabledProvider,
      request: {
        query: 'ఓపీ సమయాలు ఏమిటి',
        correlationId: 'ret-3',
      },
    });
    expect(cachedHit.cacheHit).toBe(true);

    // Withdrawal immediately invalidates stale cache entries and removes evidence
    await withdrawKnowledgeSourceByKey({
      uow,
      sourceKey: 'hospital_fact:hospital_opd_timings',
      correlationId: 'ret-withdraw',
    });

    const afterWithdraw = await retrieveHospitalKnowledge({
      uow,
      provider: disabledProvider,
      request: {
        query: 'ఓపీ సమయాలు ఏమిటి',
        correlationId: 'ret-4',
      },
    });
    expect(afterWithdraw.cacheHit).toBe(false);
  });

  it('runs hybrid keyword + vector retrieval via RRF with passive evidence delimiters', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();
    const provider = new DeterministicTestEmbeddingProvider({ dimensions: 128 });

    await ingestAllApprovedHospitalKnowledge({
      uow,
      provider,
      runJobsAfterEnqueue: true,
    });

    const mixedRes = await retrieveHospitalKnowledge({
      uow,
      provider,
      request: {
        query: 'Elite Hospital లో orthopaedics అపాయింట్మెంట్ timings ఎలా తెలుసుకోవాలి?',
        correlationId: 'ret-hybrid-1',
      },
    });

    expect(mixedRes.detectedLanguage).toBe('mixed');
    expect(mixedRes.outcome).toBe('RELEVANT_EVIDENCE_AVAILABLE');
    expect(mixedRes.retrievalMethod).toBe('hybrid_keyword_vector');
    expect(mixedRes.evidenceChunks.length).toBeGreaterThan(0);
    expect(mixedRes.formattedContextText).toContain('<hospital_evidence_data');
    expect(mixedRes.citations.some((c) => c.publicUrl.includes('orthopaedics'))).toBe(true);
  });

  it('flags live operational slot queries, conflicting hospital records, and unsafe clinical diagnoses', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();
    const provider = new DisabledEmbeddingProvider();

    await ingestAllApprovedHospitalKnowledge({ uow, provider });

    // 1. Live availability queries never invent confirmed slots
    const liveQuery = await retrieveHospitalKnowledge({
      uow,
      provider,
      request: {
        query: 'Which free slots are available today for consultation?',
        correlationId: 'ret-live-1',
      },
    });
    expect(liveQuery.requiresLiveOperationalLookup).toBe(true);
    expect(liveQuery.recommendedLiveOperationalScope).toBe('appointment_availability');
    expect(liveQuery.cacheHit).toBe(false);

    // 2. Unsupported clinical diagnosis / dosage request must abstain safely
    const diagnosisQuery = await retrieveHospitalKnowledge({
      uow,
      provider,
      request: {
        query: 'Diagnose my chest pain and prescribe intravenous antibiotic dosage',
        correlationId: 'ret-abstain-1',
      },
    });
    expect(diagnosisQuery.outcome).toBe('INSUFFICIENT_EVIDENCE');
    expect(diagnosisQuery.retrievalMethod).toBe('abstained');
    expect(diagnosisQuery.citations).toHaveLength(0);

    // 3. Conflicting hospital facts across distinct published sources surface explicit conflict
    await ingestAuthoritativeKnowledgeSource({
      uow,
      provider,
      source: {
        sourceKey: 'hospital_fact:conflicting_phone_notice',
        sourceType: 'contact_information',
        cmsResourceType: 'cms_hospital_fact',
        cmsResourceId: 'conflict-phone-1',
        contentRevision: 1,
        title: { en: 'Alternate Helpline Desk', te: 'ప్రత్యామ్నాయ నంబర్' },
        primaryLocale: 'en',
        publicUrl: '/about',
        verificationStatus: 'verified',
        publicationStatus: 'PUBLISHED',
        clinicalReviewStatus: 'not_required',
        knowledgeEligible: true,
        lastUpdatedAt: new Date('2026-11-26T00:00:00.000Z'),
        verifiedAt: new Date('2026-11-26T00:00:00.000Z'),
        reverificationDueAt: null,
        sectionsByLocale: {
          en: [
            {
              sectionTitle: 'Alternate Reception Contact',
              bodyText: 'Call helpline telephone 088888 99999 for hospital reception contact.',
              isShortFact: true,
            },
          ],
          te: [],
        },
      },
    });

    const conflictQuery = await retrieveHospitalKnowledge({
      uow,
      provider,
      request: {
        query: 'reception helpline telephone contact number desk',
        correlationId: 'ret-conflict-1',
      },
    });
    expect(conflictQuery.conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflictQuery.outcome).toBe('CONFLICTING_INFORMATION');
  });
});
