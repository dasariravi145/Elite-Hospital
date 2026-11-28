import 'server-only';
import { getServerEnv } from '@/config/env';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { JOB_VACANCIES_REPOSITORY } from '@/content/careers';
import {
  HEALTH_CHECKUP_FAQS,
  PREVENTIVE_HEALTH_PRINCIPLES,
} from '@/content/health-checkups';
import { INSURANCE_ENQUIRY_TOPICS } from '@/content/insurance';
import {
  ADMISSION_ENQUIRY_POINTS,
  FIRST_VISIT_JOURNEY_STEPS,
  PATIENT_VISIT_CHECKLIST_ITEMS,
} from '@/content/patient-guide';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import type {
  AuthoritativeKnowledgeSourceInput,
  EmbeddingProvider,
  KnowledgeSafeErrorCode,
  NormalizedKnowledgeSection,
} from '@/domain/knowledge/types';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import {
  readPublicAnnouncementsFromUow,
  readPublicCareerOpeningsFromUow,
  readPublicCmsPageFromUow,
  readPublicFacilitiesFromUow,
  readPublicFaqsFromUow,
  readPublicHealthArticlesFromUow,
  readPublicHospitalFactsFromUow,
  readPublicLegalDocumentFromUow,
  readPublicTreatmentsFromUow,
} from '@/services/admin/public-cms-live-service';
import { processEmbeddingJobsBatch } from './embedding-job-service';
import { resolveConfiguredEmbeddingProvider } from './embedding-provider';
import { sharedKnowledgeQueryCache } from './knowledge-cache-service';
import {
  computeKnowledgeSha256Hex,
  normalizeKnowledgeSourceForLocale,
} from './knowledge-document-normalizer';
import { evaluateKnowledgeSourceEligibility } from './knowledge-eligibility-policy';
import { ensureActiveKnowledgeIndexVersion } from './knowledge-index-version-service';
import { buildSemanticKnowledgeChunks } from './semantic-chunking-service';

export interface IngestSourceOutcome {
  readonly sourceKey: string;
  readonly action: 'ingested' | 'skipped_unchanged' | 'excluded' | 'queued_for_embedding';
  readonly reasonCode: KnowledgeSafeErrorCode;
  readonly chunkCount: number;
  readonly reusedEmbeddingsCount: number;
  readonly enqueuedJobsCount: number;
}

export async function ingestAuthoritativeKnowledgeSource(input: {
  readonly uow: UnitOfWorkManager;
  readonly source: AuthoritativeKnowledgeSourceInput;
  readonly provider?: EmbeddingProvider;
  readonly activeIndexVersion?: string;
  readonly forceReindex?: boolean;
  readonly now?: Date;
}): Promise<IngestSourceOutcome> {
  const now = input.now ?? new Date();
  const provider = resolveConfiguredEmbeddingProvider({ provider: input.provider });
  const env = getServerEnv();
  const indexVersion = input.activeIndexVersion ?? env.AI_ACTIVE_INDEX_VERSION;

  const eligibility = evaluateKnowledgeSourceEligibility(input.source, now);
  if (!eligibility.eligible) {
    await input.uow.inTransaction(
      { correlationId: `kb-exclude-${input.source.sourceKey}` },
      async (repos) => {
        const existing = await repos.knowledge.findSourceByKey(input.source.sourceKey);
        if (existing) {
          await repos.knowledge.markSourceExcludedOrWithdrawn({
            sourceKey: input.source.sourceKey,
            nextPublicationStatus: input.source.publicationStatus,
            nextVerificationStatus: input.source.verificationStatus,
            reasonCode: eligibility.reasonCode,
          });
        }
      },
    );
    sharedKnowledgeQueryCache.invalidateBySourceKey(input.source.sourceKey);
    return {
      sourceKey: input.source.sourceKey,
      action: 'excluded',
      reasonCode: eligibility.reasonCode,
      chunkCount: 0,
      reusedEmbeddingsCount: 0,
      enqueuedJobsCount: 0,
    };
  }

  const normalizedEn = await normalizeKnowledgeSourceForLocale(input.source, 'en');
  const normalizedTe = await normalizeKnowledgeSourceForLocale(input.source, 'te');
  const localeDocs = [normalizedEn, normalizedTe].filter(
    (doc): doc is NonNullable<typeof doc> => doc !== null,
  );

  if (localeDocs.length === 0) {
    return {
      sourceKey: input.source.sourceKey,
      action: 'excluded',
      reasonCode: 'NORMALISATION_ERROR',
      chunkCount: 0,
      reusedEmbeddingsCount: 0,
      enqueuedJobsCount: 0,
    };
  }

  const aggregateChecksum = await computeKnowledgeSha256Hex({
    sourceKey: input.source.sourceKey,
    contentRevision: input.source.contentRevision,
    verificationStatus: input.source.verificationStatus,
    publicationStatus: input.source.publicationStatus,
    publicUrl: input.source.publicUrl,
    docs: localeDocs.map((d) => ({ locale: d.locale, checksum: d.checksum })),
  });

  await ensureActiveKnowledgeIndexVersion({ uow: input.uow, provider });

  const modelCompatKey = `${provider.config.providerName}:${provider.config.modelId}:${provider.config.configVersion}:${provider.config.dimensions}`;

  const result = await input.uow.inTransaction(
    { correlationId: `kb-ingest-${input.source.sourceKey}` },
    async (repos) => {
      const existingSource = await repos.knowledge.findSourceByKey(input.source.sourceKey);
      if (
        !input.forceReindex &&
        existingSource &&
        existingSource.contentChecksum === aggregateChecksum &&
        existingSource.knowledgeEligible &&
        existingSource.ingestionStatus === 'INGESTED' &&
        existingSource.activeIndexVersion === indexVersion
      ) {
        return {
          sourceKey: input.source.sourceKey,
          action: 'skipped_unchanged' as const,
          reasonCode: 'NONE' as const,
          chunkCount: 0,
          reusedEmbeddingsCount: 0,
          enqueuedJobsCount: 0,
        };
      }

      const upsertedSource = await repos.knowledge.upsertSource({
        sourceKey: input.source.sourceKey,
        sourceType: input.source.sourceType,
        cmsResourceType: input.source.cmsResourceType,
        cmsResourceId: input.source.cmsResourceId,
        contentRevision: input.source.contentRevision,
        title: input.source.title,
        primaryLocale: input.source.primaryLocale,
        publicUrl: input.source.publicUrl,
        verificationStatus: input.source.verificationStatus,
        publicationStatus: input.source.publicationStatus,
        clinicalReviewStatus: input.source.clinicalReviewStatus,
        knowledgeEligible: true,
        contentChecksum: aggregateChecksum,
        ingestionStatus: 'PENDING',
        activeIndexVersion: indexVersion,
        embeddingModelId: provider.isAvailable() ? provider.config.modelId : null,
        embeddingConfigVersion: provider.isAvailable()
          ? provider.config.configVersion
          : null,
        lastSourceUpdatedAt: input.source.lastUpdatedAt,
        lastVerifiedAt: input.source.verifiedAt,
        reverificationDueAt: input.source.reverificationDueAt,
        lastErrorCode: 'NONE',
      });

      let totalChunks = 0;
      let totalReused = 0;
      let totalJobsEnqueued = 0;
      let lastActivatedRevisionId: string | null =
        upsertedSource.activeDocumentRevisionId ?? null;

      for (const docPayload of localeDocs) {
        const docEntry = await repos.knowledge.upsertDocumentEntry({
          sourceId: upsertedSource.id,
          canonicalSlug: `${input.source.sourceKey}:${docPayload.locale}`,
          sourceType: input.source.sourceType,
          locale: docPayload.locale,
        });

        const priorActiveRev = await repos.knowledge.findActiveRevisionForDocument(
          docEntry.id,
        );

        const drafts = await buildSemanticKnowledgeChunks({
          sections: docPayload.sections,
          locale: docPayload.locale,
          modelCompatibilityKey: modelCompatKey,
        });

        const providerAvailable = provider.isAvailable();
        const reusableMap = new Map<string, Awaited<ReturnType<typeof repos.knowledge.findReusableEmbeddingByChecksum>>>();

        if (providerAvailable) {
          for (const d of drafts) {
            const hit = await repos.knowledge.findReusableEmbeddingByChecksum({
              chunkChecksum: d.chunkChecksum,
              providerName: provider.config.providerName,
              modelId: provider.config.modelId,
              configVersion: provider.config.configVersion,
              dimensions: provider.config.dimensions,
            });
            reusableMap.set(d.chunkChecksum, hit);
          }
        }

        const missingJobsDrafts = providerAvailable
          ? drafts.filter((d) => !reusableMap.get(d.chunkChecksum))
          : [];

        // Preserve zero-downtime replacement when prior vectors exist and new embeddings are queued.
        const activateImmediately =
          !providerAvailable ||
          !priorActiveRev ||
          missingJobsDrafts.length === 0;

        const revision = await repos.knowledge.createDocumentRevisionAndActivate({
          documentId: docEntry.id,
          sourceId: upsertedSource.id,
          sourceContentRevision: input.source.contentRevision,
          title: docPayload.title,
          normalizedText: docPayload.combinedText,
          publicUrl: input.source.publicUrl,
          locale: docPayload.locale,
          contentChecksum: docPayload.checksum,
          metadataJson: {
            verificationStatus: input.source.verificationStatus,
            relatedSpecialitySlugs: input.source.relatedSpecialitySlugs ?? [],
            ...(input.source.metadata ?? {}),
          },
          verificationStatus: input.source.verificationStatus,
          publicationStatus: input.source.publicationStatus,
          clinicalReviewApproved:
            input.source.clinicalReviewStatus === 'approved' ||
            input.source.clinicalReviewStatus === 'not_required',
          effectiveFrom: input.source.effectiveFrom ?? null,
          expiresAt: input.source.reverificationDueAt,
          activateImmediately,
        });

        const insertedChunks = await repos.knowledge.insertChunks(
          drafts.map((d) => ({
            sourceId: upsertedSource.id,
            documentRevisionId: revision.id,
            chunkSequence: d.chunkSequence,
            sectionTitle: d.sectionTitle,
            sourceType: input.source.sourceType,
            locale: docPayload.locale,
            chunkText: d.chunkText,
            searchLexemes: d.searchLexemes,
            publicUrl: input.source.publicUrl,
            chunkChecksum: d.chunkChecksum,
            approxTokenCount: d.approxTokenCount,
            verifiedAt: input.source.verifiedAt,
            publishedAt: input.source.lastUpdatedAt,
            expiresAt: input.source.reverificationDueAt,
            indexVersion,
            isEligibleForRetrieval: activateImmediately,
          })),
        );

        totalChunks += insertedChunks.length;

        if (providerAvailable) {
          const jobsToEnqueue = [];
          for (const chunk of insertedChunks) {
            const reused = reusableMap.get(chunk.chunkChecksum);
            if (reused) {
              await repos.knowledge.upsertChunkEmbedding({
                chunkId: chunk.id,
                chunkChecksum: chunk.chunkChecksum,
                indexVersion,
                providerName: provider.config.providerName,
                modelId: provider.config.modelId,
                configVersion: provider.config.configVersion,
                dimensions: provider.config.dimensions,
                vectorValues: reused.vectorValues,
              });
              totalReused += 1;
            } else {
              jobsToEnqueue.push({
                idempotencyKey: `emb:${chunk.id}:${indexVersion}:${provider.config.modelId}:${provider.config.configVersion}:${provider.config.dimensions}`,
                sourceId: upsertedSource.id,
                documentRevisionId: revision.id,
                chunkId: chunk.id,
                chunkChecksum: chunk.chunkChecksum,
                indexVersion,
                providerName: provider.config.providerName,
                modelId: provider.config.modelId,
                configVersion: provider.config.configVersion,
                dimensions: provider.config.dimensions,
                maxAttempts: Math.max(1, provider.config.maxRetries + 1),
              });
            }
          }

          if (jobsToEnqueue.length > 0) {
            const queued = await repos.knowledge.enqueueEmbeddingJobs(jobsToEnqueue);
            totalJobsEnqueued += queued.length;
          }
        }

        if (activateImmediately) {
          lastActivatedRevisionId = revision.id;
        }
      }

      const readyWithoutJobs = totalJobsEnqueued === 0;
      await repos.knowledge.upsertSource({
        sourceKey: upsertedSource.sourceKey,
        sourceType: upsertedSource.sourceType,
        cmsResourceType: upsertedSource.cmsResourceType,
        cmsResourceId: upsertedSource.cmsResourceId,
        contentRevision: input.source.contentRevision,
        title: input.source.title,
        primaryLocale: input.source.primaryLocale,
        publicUrl: input.source.publicUrl,
        verificationStatus: input.source.verificationStatus,
        publicationStatus: input.source.publicationStatus,
        clinicalReviewStatus: input.source.clinicalReviewStatus,
        knowledgeEligible: true,
        contentChecksum: aggregateChecksum,
        ingestionStatus: readyWithoutJobs ? 'INGESTED' : 'PENDING',
        activeDocumentRevisionId: lastActivatedRevisionId,
        activeIndexVersion: indexVersion,
        embeddingModelId: provider.isAvailable() ? provider.config.modelId : null,
        embeddingConfigVersion: provider.isAvailable()
          ? provider.config.configVersion
          : null,
        lastSourceUpdatedAt: input.source.lastUpdatedAt,
        lastVerifiedAt: input.source.verifiedAt,
        reverificationDueAt: input.source.reverificationDueAt,
        lastIndexedAt: readyWithoutJobs ? now : upsertedSource.lastIndexedAt,
        lastErrorCode: 'NONE',
      });

      return {
        sourceKey: input.source.sourceKey,
        action: readyWithoutJobs
          ? ('ingested' as const)
          : ('queued_for_embedding' as const),
        reasonCode: 'NONE' as const,
        chunkCount: totalChunks,
        reusedEmbeddingsCount: totalReused,
        enqueuedJobsCount: totalJobsEnqueued,
      };
    });

  if (result.action === 'ingested' || result.action === 'queued_for_embedding') {
    sharedKnowledgeQueryCache.invalidateBySourceKey(input.source.sourceKey);
  }

  return result;
}

export async function withdrawKnowledgeSourceByKey(input: {
  readonly uow: UnitOfWorkManager;
  readonly sourceKey: string;
  readonly reasonCode?: KnowledgeSafeErrorCode;
  readonly actorStaffId?: string | null;
  readonly correlationId: string;
}): Promise<boolean> {
  const withdrawn = await input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const updated = await repos.knowledge.markSourceExcludedOrWithdrawn({
        sourceKey: input.sourceKey,
        nextPublicationStatus: 'UNPUBLISHED',
        reasonCode: input.reasonCode ?? 'SOURCE_INELIGIBLE',
      });
      if (!updated) return false;

      await repos.auditEvents.append({
        actorType: input.actorStaffId ? 'administrator' : 'system',
        actorId: input.actorStaffId ?? null,
        action: 'knowledge.source.withdrawn',
        resourceType: 'knowledge_source',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          sourceKey: input.sourceKey,
          reasonCode: input.reasonCode ?? 'SOURCE_INELIGIBLE',
        },
        outcome: 'success',
      });
      return true;
    });

  if (withdrawn) {
    sharedKnowledgeQueryCache.invalidateBySourceKey(input.sourceKey);
  }
  return withdrawn;
}

/**
 * Extracts strictly approved, publicly eligible Elite Hospital knowledge documents from
 * CMS live repositories, consultant/speciality tables, and verified baseline registry rules.
 * Intentionally excludes draft legal documents, pending checkups, unconfirmed insurers,
 * patient experience testimonials, and any operational/patient records.
 */
export async function extractApprovedHospitalSourcesFromUow(input: {
  readonly uow: UnitOfWorkManager;
  readonly now?: Date;
}): Promise<ReadonlyArray<AuthoritativeKnowledgeSourceInput>> {
  const now = input.now ?? new Date();
  const sources: AuthoritativeKnowledgeSourceInput[] = [];

  const [
    dbFacts,
    announcements,
    facilities,
    treatments,
    faqs,
    articles,
    careers,
    privacyLegal,
    termsLegal,
    accessibilityLegal,
    cmsAbout,
    cmsPatientGuide,
    cmsInsurance,
    cmsCheckups,
    cmsContact,
    dbSpecialities,
    dbConsultants,
  ] = await Promise.all([
    readPublicHospitalFactsFromUow(input.uow),
    readPublicAnnouncementsFromUow(input.uow, undefined, now),
    readPublicFacilitiesFromUow(input.uow),
    readPublicTreatmentsFromUow(input.uow, now),
    readPublicFaqsFromUow(input.uow),
    readPublicHealthArticlesFromUow(input.uow, now),
    readPublicCareerOpeningsFromUow(input.uow),
    readPublicLegalDocumentFromUow(input.uow, 'privacy-policy'),
    readPublicLegalDocumentFromUow(input.uow, 'terms-and-conditions'),
    readPublicLegalDocumentFromUow(input.uow, 'accessibility'),
    readPublicCmsPageFromUow(input.uow, 'about'),
    readPublicCmsPageFromUow(input.uow, 'patient-guide'),
    readPublicCmsPageFromUow(input.uow, 'insurance'),
    readPublicCmsPageFromUow(input.uow, 'health-checkups'),
    readPublicCmsPageFromUow(input.uow, 'contact'),
    input.uow.getReadRepositories().specialities.listPublicActive(),
    input.uow.getReadRepositories().consultants.listPublished({ limit: 100, offset: 0 }),
  ]);

  // 1. Authoritative CMS Hospital Facts
  const factByKey = new Map(dbFacts.map((f) => [f.factKey, f]));
  for (const fact of dbFacts) {
    if (!fact.isPubliclyVisible || fact.verificationStatus === 'pending_review') continue;
    const sourceType: AuthoritativeKnowledgeSourceInput['sourceType'] =
      fact.category === 'contact'
        ? 'contact_information'
        : fact.category === 'opd_timings'
          ? 'opd_schedule_policy'
          : 'hospital_fact';

    sources.push({
      sourceKey: `hospital_fact:${fact.factKey}`,
      sourceType,
      cmsResourceType: 'cms_hospital_fact',
      cmsResourceId: fact.id,
      contentRevision: fact.version,
      title: fact.label,
      primaryLocale: 'en',
      publicUrl: fact.category === 'contact' ? '/contact' : '/about',
      verificationStatus: fact.verificationStatus,
      publicationStatus: 'PUBLISHED',
      clinicalReviewStatus: 'not_required',
      knowledgeEligible: true,
      lastUpdatedAt: fact.updatedAt,
      verifiedAt: fact.verifiedAt,
      reverificationDueAt: fact.reverificationDueAt,
      sectionsByLocale: {
        en: [
          {
            sectionTitle: fact.label.en,
            bodyText: `${fact.value.en}${fact.verificationStatus === 'provisional' ? ' (Note: provisional operational figure awaiting independent verification.)' : ''}`,
            isShortFact: true,
          },
        ],
        te: [
          {
            sectionTitle: fact.label.te,
            bodyText: `${fact.value.te}${fact.verificationStatus === 'provisional' ? ' (గమనిక: ఇది ప్రాథమిక సమాచారం; నిర్ధారణ కోసం ఆసుపత్రి రిసెప్షన్‌ను సంప్రదించండి.)' : ''}`,
            isShortFact: true,
          },
        ],
      },
      metadata: {
        factCategory: fact.category,
        factKey: fact.factKey,
        sourceReference: fact.sourceReference,
      },
    });
  }

  // Baseline core facts when not overridden in cms_hospital_facts
  const baselineFacts: Array<{
    readonly factKey: string;
    readonly sourceType: AuthoritativeKnowledgeSourceInput['sourceType'];
    readonly url: string;
    readonly titleEn: string;
    readonly titleTe: string;
    readonly bodyEn: string;
    readonly bodyTe: string;
    readonly verificationStatus: AuthoritativeKnowledgeSourceInput['verificationStatus'];
  }> = [
      {
        factKey: 'hospital_address',
        sourceType: 'contact_information',
        url: '/contact',
        titleEn: 'Elite Hospital Location and Address in Tirupati',
        titleTe: 'తిరుపతిలో ఎలైట్ హాస్పిటల్ చిరునామా',
        bodyEn: `Elite Hospital is located at ${HOSPITAL_CONFIG.address.formatted.en} You can contact hospital reception on ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
        bodyTe: `ఎలైట్ హాస్పిటల్ ${HOSPITAL_CONFIG.address.formatted.te} వద్ద ఉంది. సంప్రదింపు ఫోన్ నంబర్: ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
        verificationStatus: HOSPITAL_CONFIG.address.verification.verificationStatus,
      },
      {
        factKey: 'hospital_telephone_and_emergency_notice',
        sourceType: 'contact_information',
        url: '/contact',
        titleEn: 'Elite Hospital Telephone Number and Emergency Boundary',
        titleTe: 'ఎలైట్ హాస్పిటల్ ఫోన్ నంబర్ మరియు అత్యవసర సూచన',
        bodyEn: `Hospital telephone number: ${HOSPITAL_CONFIG.contact.primaryDisplay} (${HOSPITAL_CONFIG.contact.internationalDisplay}). 24-hour dedicated emergency department services are not confirmed on the website; for life-threatening emergencies in India call ${HOSPITAL_CONFIG.contact.nationalEmergencyNumber}.`,
        bodyTe: `ఆసుపత్రి ఫోన్ నంబర్: ${HOSPITAL_CONFIG.contact.primaryDisplay} (${HOSPITAL_CONFIG.contact.internationalDisplay}). 24 గంటల ప్రత్యేక ఎమర్జెన్సీ విభాగం వెబ్‌సైట్‌లో ధృవీకరించబడలేదు; ప్రాణాపాయ అత్యవసర పరిస్థితులలో వెంటనే ${HOSPITAL_CONFIG.contact.nationalEmergencyNumber} కు కాల్ చేయండి.`,
        verificationStatus: HOSPITAL_CONFIG.contact.verification.verificationStatus,
      },
      {
        factKey: 'hospital_opd_timings',
        sourceType: 'opd_schedule_policy',
        url: '/contact',
        titleEn: 'Outpatient Department (OPD) General Timings',
        titleTe: 'ఓపీడీ (OPD) సాధారణ సమయాలు',
        bodyEn: `General OPD hours (provisional supplied schedule): ${HOSPITAL_CONFIG.opdSchedule.operatingDays.en}, ${HOSPITAL_CONFIG.opdSchedule.sessions.map((s) => `${s.label.en}: ${s.displayRange.en}`).join('; ')}. Please call ${HOSPITAL_CONFIG.contact.primaryDisplay} before travel to confirm specific consultant timings.`,
        bodyTe: `సాధారణ ఓపీడీ సమయాలు (ప్రాథమిక సమాచారం): ${HOSPITAL_CONFIG.opdSchedule.operatingDays.te}, ${HOSPITAL_CONFIG.opdSchedule.sessions.map((s) => `${s.label.te}: ${s.displayRange.te}`).join('; ')}. దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేసి నిర్ధారించుకోండి.`,
        verificationStatus: HOSPITAL_CONFIG.opdSchedule.verification.verificationStatus,
      },
      {
        factKey: 'hospital_capacity_and_facilities_summary',
        sourceType: 'hospital_fact',
        url: '/facilities',
        titleEn: 'Hospital Bed Capacity and Listed Infrastructure',
        titleTe: 'పడకల సామర్థ్యం మరియు ప్రధాన వసతులు',
        bodyEn: `Supplied infrastructure summary (provisional pending management verification): ${HOSPITAL_CONFIG.capacity.totalHospitalBeds.value} hospital beds, ${HOSPITAL_CONFIG.capacity.icuBeds.value} ICU beds, X-Ray imaging facility, and pharmacy support are listed for Elite Hospital, Tirupati. Call ${HOSPITAL_CONFIG.contact.primaryDisplay} to confirm availability prior to admission.`,
        bodyTe: `ఆసుపత్రి వసతుల సారాంశం (ప్రాథమిక సమాచారం): ఎలైట్ హాస్పిటల్, తిరుపతిలో ${HOSPITAL_CONFIG.capacity.totalHospitalBeds.value} పడకలు, ${HOSPITAL_CONFIG.capacity.icuBeds.value} ఐసీయూ (ICU) పడకలు, ఎక్స్-రే (X-Ray) మరియు ఫార్మసీ వసతులు జాబితా చేయబడ్డాయి.`,
        verificationStatus: HOSPITAL_CONFIG.capacity.icuBeds.verification.verificationStatus,
      },
    ];

  for (const bf of baselineFacts) {
    if (factByKey.has(bf.factKey)) continue;
    sources.push({
      sourceKey: `hospital_fact:${bf.factKey}`,
      sourceType: bf.sourceType,
      cmsResourceType: 'hospital_config_baseline',
      cmsResourceId: bf.factKey,
      contentRevision: 1,
      title: { en: bf.titleEn, te: bf.titleTe },
      primaryLocale: 'en',
      publicUrl: bf.url,
      verificationStatus: bf.verificationStatus,
      publicationStatus: 'PUBLISHED',
      clinicalReviewStatus: 'not_required',
      knowledgeEligible: true,
      lastUpdatedAt: now,
      verifiedAt: null,
      reverificationDueAt: null,
      sectionsByLocale: {
        en: [{ sectionTitle: bf.titleEn, bodyText: bf.bodyEn, isShortFact: true }],
        te: [{ sectionTitle: bf.titleTe, bodyText: bf.bodyTe, isShortFact: true }],
      },
      metadata: {
        factKey: bf.factKey,
        baselineConfig: true,
      },
    });
  }

  // 2. Online Appointment Request & Confirmation Policy
  sources.push({
    sourceKey: 'appointment_policy:online_request_workflow',
    sourceType: 'appointment_request_policy',
    cmsResourceType: 'hospital_policy',
    cmsResourceId: 'online_appointment_request_workflow',
    contentRevision: 1,
    title: {
      en: 'Appointment Request, Confirmation and Tracking Process',
      te: 'అపాయింట్‌మెంట్ అభ్యర్థన మరియు నిర్ధారణ ప్రక్రియ',
    },
    primaryLocale: 'en',
    publicUrl: '/appointments',
    verificationStatus: 'verified',
    publicationStatus: 'PUBLISHED',
    clinicalReviewStatus: 'not_required',
    knowledgeEligible: true,
    lastUpdatedAt: now,
    verifiedAt: now,
    reverificationDueAt: null,
    sectionsByLocale: {
      en: [
        {
          sectionTitle: 'How Online Appointment Requests Work',
          bodyText: `Patients may submit an outpatient consultation request online via /appointments or by calling ${HOSPITAL_CONFIG.contact.primaryDisplay}. Online submission creates a consultation request (with an EH reference code) that is confirmed by Elite Hospital reception rather than granting instant self-confirmed slots. Live appointment status tracking, rescheduling, and cancellation requests are handled at /appointments/track.`,
          isShortFact: true,
        },
      ],
      te: [
        {
          sectionTitle: 'ఆన్‌లైన్ అపాయింట్‌మెంట్ విధానం',
          bodyText: `రోగులు /appointments ద్వారా లేదా ${HOSPITAL_CONFIG.contact.primaryDisplay} నంబర్‌కు కాల్ చేసి ఓపీడీ సంప్రదింపు కోసం అభ్యర్థించవచ్చు. ఆన్‌లైన్ అభ్యర్థన తర్వాత ఆసుపత్రి రిసెప్షన్ నిర్ధారణతో అపాయింట్‌మెంట్ ఖరారవుతుంది. స్థితిగతుల కోసం /appointments/track ఉపయోగించండి.`,
          isShortFact: true,
        },
      ],
    },
  });

  // 3. Specialities
  if (dbSpecialities.length > 0) {
    for (const sp of dbSpecialities) {
      sources.push({
        sourceKey: `speciality:${sp.slug}`,
        sourceType: 'speciality_profile',
        cmsResourceType: 'speciality',
        cmsResourceId: sp.id,
        contentRevision: 1,
        title: sp.name,
        primaryLocale: 'en',
        publicUrl: `/specialities/${sp.slug}`,
        verificationStatus: sp.verificationStatus,
        publicationStatus: sp.publicationStatus === 'published' ? 'PUBLISHED' : 'DRAFT',
        clinicalReviewStatus: 'not_required',
        knowledgeEligible: sp.isActive && sp.publicationStatus === 'published',
        lastUpdatedAt: now,
        verifiedAt: sp.verificationStatus === 'verified' ? now : null,
        reverificationDueAt: null,
        relatedSpecialitySlugs: [sp.slug],
        sectionsByLocale: {
          en: [
            {
              sectionTitle: sp.name.en,
              bodyText: `${sp.summary.en} Department page: /specialities/${sp.slug}.`,
              isShortFact: true,
            },
          ],
          te: [
            {
              sectionTitle: sp.name.te,
              bodyText: `${sp.summary.te} విభాగం పేజీ: /specialities/${sp.slug}.`,
              isShortFact: true,
            },
          ],
        },
      });
    }
  } else {
    for (const sp of SPECIALITIES_REGISTRY) {
      sources.push({
        sourceKey: `speciality:${sp.slug}`,
        sourceType: 'speciality_profile',
        cmsResourceType: 'speciality_registry',
        cmsResourceId: sp.slug,
        contentRevision: 1,
        title: sp.name,
        primaryLocale: 'en',
        publicUrl: `/specialities/${sp.slug}`,
        verificationStatus: sp.verification.verificationStatus,
        publicationStatus: 'PUBLISHED',
        clinicalReviewStatus: 'not_required',
        knowledgeEligible: true,
        lastUpdatedAt: now,
        verifiedAt: null,
        reverificationDueAt: null,
        relatedSpecialitySlugs: [sp.slug],
        sectionsByLocale: {
          en: [
            {
              sectionTitle: sp.name.en,
              bodyText: `${sp.summary.en} Speciality page: /specialities/${sp.slug}.`,
              isShortFact: true,
            },
          ],
          te: [
            {
              sectionTitle: sp.name.te,
              bodyText: `${sp.summary.te} విభాగం పేజీ: /specialities/${sp.slug}.`,
              isShortFact: true,
            },
          ],
        },
      });
    }
  }

  // 4. Published Consultants (verified public roster fields only — never claim live free slots)
  for (const doc of dbConsultants) {
    if (!doc.isActive || doc.publicationStatus !== 'published') continue;
    const schedules = await input.uow
      .getReadRepositories()
      .consultantSchedules.findApprovedByConsultant(doc.id);

    const displayName = doc.approvedTitle
      ? `${doc.approvedTitle} ${doc.fullName}`
      : doc.fullName;
    const feeNoticeEn =
      doc.feeApproved && doc.consultationFeeMinorUnits !== null
        ? ` Approved consultation fee: INR ${Math.round(doc.consultationFeeMinorUnits / 100)}.`
        : '';
    const scheduleNoticeEn =
      schedules.length > 0
        ? ` Approved regular sessions: ${schedules.length} configured OPD session(s); confirm specific date availability via /appointments or reception on ${HOSPITAL_CONFIG.contact.primaryDisplay}.`
        : ` Confirm specific consultation timings via /appointments or ${HOSPITAL_CONFIG.contact.primaryDisplay}.`;

    sources.push({
      sourceKey: `consultant:${doc.slug}`,
      sourceType: 'consultant_profile',
      cmsResourceType: 'consultant',
      cmsResourceId: doc.id,
      contentRevision: doc.version,
      title: {
        en: displayName,
        te: displayName,
      },
      primaryLocale: 'en',
      publicUrl: `/doctors/${doc.slug}`,
      verificationStatus: doc.verificationStatus,
      publicationStatus: 'PUBLISHED',
      clinicalReviewStatus: 'not_required',
      knowledgeEligible: doc.verificationStatus !== 'pending_review',
      lastUpdatedAt: now,
      verifiedAt: doc.verificationStatus === 'verified' ? now : null,
      reverificationDueAt: null,
      sectionsByLocale: {
        en: [
          {
            sectionTitle: displayName,
            bodyText: `${displayName}${doc.designation?.en ? ` — ${doc.designation.en}` : ''}. Qualifications: ${doc.qualifications}.${feeNoticeEn}${scheduleNoticeEn}`,
            isShortFact: true,
          },
        ],
        te: [
          {
            sectionTitle: displayName,
            bodyText: `${displayName}${doc.designation?.te ? ` — ${doc.designation.te}` : ''}. విద్యార్హతలు: ${doc.qualifications}. నిర్దిష్ట ఓపీడీ సమయాల కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} లేదా /appointments చూడండి.`,
            isShortFact: true,
          },
        ],
      },
    });
  }

  // 5. Hospital Facilities
  for (const fac of facilities) {
    if (fac.verificationStatus === 'pending_review') continue;
    sources.push({
      sourceKey: `facility:${fac.slug}`,
      sourceType: 'hospital_facility',
      cmsResourceType: 'cms_hospital_facility',
      cmsResourceId: fac.id,
      contentRevision: fac.version,
      title: fac.name,
      primaryLocale: 'en',
      publicUrl: '/facilities',
      verificationStatus: fac.verificationStatus,
      publicationStatus: fac.status,
      clinicalReviewStatus: 'not_required',
      knowledgeEligible: true,
      lastUpdatedAt: fac.updatedAt,
      verifiedAt: fac.verificationStatus === 'verified' ? fac.updatedAt : null,
      reverificationDueAt: null,
      sectionsByLocale: {
        en: [{ sectionTitle: fac.name.en, bodyText: fac.description.en, isShortFact: true }],
        te: [{ sectionTitle: fac.name.te, bodyText: fac.description.te, isShortFact: true }],
      },
    });
  }

  // 6. Announcements (time-bounded notices)
  for (const ann of announcements) {
    sources.push({
      sourceKey: `announcement:${ann.id}`,
      sourceType: 'hospital_announcement',
      cmsResourceType: 'cms_announcement',
      cmsResourceId: ann.id,
      contentRevision: ann.version,
      title: ann.title,
      primaryLocale: 'en',
      publicUrl: '/',
      verificationStatus: 'verified',
      publicationStatus: ann.status,
      clinicalReviewStatus: 'not_required',
      knowledgeEligible: true,
      lastUpdatedAt: ann.updatedAt,
      verifiedAt: ann.updatedAt,
      reverificationDueAt: ann.expiresAt,
      effectiveFrom: ann.startsAt,
      sectionsByLocale: {
        en: [{ sectionTitle: ann.title.en, bodyText: ann.message.en, isShortFact: true }],
        te: [{ sectionTitle: ann.title.te, bodyText: ann.message.te, isShortFact: true }],
      },
    });
  }

  // 7. Approved Treatments & Procedures
  for (const tr of treatments) {
    const sectionsEn: NormalizedKnowledgeSection[] = [
      { sectionTitle: tr.name.en, bodyText: tr.shortDescription.en },
      ...tr.assessmentAndConsultation.map((p) => ({
        sectionTitle: `${tr.name.en} — Assessment and Consultation`,
        bodyText: p.en,
      })),
      ...tr.faqs.map((f) => ({
        sectionTitle: f.question.en,
        bodyText: f.answer.en,
        isFaqPair: true,
      })),
    ];
    const sectionsTe: NormalizedKnowledgeSection[] = [
      { sectionTitle: tr.name.te, bodyText: tr.shortDescription.te },
      ...tr.assessmentAndConsultation.map((p) => ({
        sectionTitle: `${tr.name.te} — సంప్రదింపు వివరాలు`,
        bodyText: p.te,
      })),
      ...tr.faqs.map((f) => ({
        sectionTitle: f.question.te,
        bodyText: f.answer.te,
        isFaqPair: true,
      })),
    ];
    sources.push({
      sourceKey: `treatment:${tr.slug}`,
      sourceType: 'treatment_guide',
      cmsResourceType: 'treatment',
      cmsResourceId: tr.id,
      contentRevision: 1,
      title: tr.name,
      primaryLocale: 'en',
      publicUrl: `/treatments/${tr.slug}`,
      verificationStatus: tr.isClinicallyReviewed ? 'verified' : 'provisional',
      publicationStatus: 'PUBLISHED',
      clinicalReviewStatus: tr.isClinicallyReviewed ? 'approved' : 'not_required',
      knowledgeEligible: true,
      lastUpdatedAt: now,
      verifiedAt: tr.lastReviewedAt ? new Date(tr.lastReviewedAt) : null,
      reverificationDueAt: null,
      relatedSpecialitySlugs: tr.relatedSpecialitySlugs,
      sectionsByLocale: { en: sectionsEn, te: sectionsTe },
    });
  }

  // 8. Published FAQs
  for (const faq of faqs) {
    if (
      faq.publicationStatus !== 'published' ||
      faq.verificationStatus === 'pending_review' ||
      (faq.clinicalReviewRequired && !faq.clinicalReviewApproved)
    ) {
      continue;
    }
    sources.push({
      sourceKey: `faq:${faq.id}`,
      sourceType: 'faq_entry',
      cmsResourceType: 'cms_faq',
      cmsResourceId: faq.id,
      contentRevision: 1,
      title: faq.question,
      primaryLocale: 'en',
      publicUrl: faq.relatedPagePath || '/faqs',
      verificationStatus: faq.verificationStatus,
      publicationStatus: 'PUBLISHED',
      clinicalReviewStatus:
        faq.clinicalReviewRequired && !faq.clinicalReviewApproved
          ? 'pending'
          : faq.clinicalReviewApproved
            ? 'approved'
            : 'not_required',
      knowledgeEligible: faq.publicationStatus === 'published',
      lastUpdatedAt: now,
      verifiedAt: faq.lastReviewedAt ? new Date(faq.lastReviewedAt) : null,
      reverificationDueAt: null,
      sectionsByLocale: {
        en: [{ sectionTitle: faq.question.en, bodyText: faq.answer.en, isFaqPair: true }],
        te: [{ sectionTitle: faq.question.te, bodyText: faq.answer.te, isFaqPair: true }],
      },
      metadata: {
        faqCategory: faq.category,
        questionEn: faq.question.en,
        questionTe: faq.question.te,
      },
    });
  }

  // 9. Approved Health Education Library Articles
  for (const art of articles) {
    sources.push({
      sourceKey: `health_article:${art.slug}`,
      sourceType: 'health_education_article',
      cmsResourceType: 'cms_health_article',
      cmsResourceId: art.id,
      contentRevision: 1,
      title: art.title,
      primaryLocale: 'en',
      publicUrl: `/health-library/${art.slug}`,
      verificationStatus: art.medicalReviewerPublicName ? 'verified' : 'provisional',
      publicationStatus: 'PUBLISHED',
      clinicalReviewStatus: 'approved',
      knowledgeEligible: true,
      lastUpdatedAt: now,
      verifiedAt: art.lastMedicallyReviewedAt
        ? new Date(art.lastMedicallyReviewedAt)
        : null,
      reverificationDueAt: null,
      relatedSpecialitySlugs: art.relatedSpecialitySlugs,
      sectionsByLocale: {
        en: [
          { sectionTitle: art.title.en, bodyText: art.shortDescription.en },
          ...art.sections.map((s) => ({
            sectionTitle: s.heading.en,
            bodyText: s.paragraphs.map((p) => p.en).join(' '),
          })),
        ],
        te: [
          { sectionTitle: art.title.te, bodyText: art.shortDescription.te },
          ...art.sections.map((s) => ({
            sectionTitle: s.heading.te,
            bodyText: s.paragraphs.map((p) => p.te).join(' '),
          })),
        ],
      },
    });
  }

  // 10. Patient Guide, Insurance & Preventive Health Guidance
  sources.push({
    sourceKey: 'guide:patient_first_visit',
    sourceType: 'patient_guide',
    cmsResourceType: 'patient_guide_registry',
    cmsResourceId: 'first_visit_and_admission',
    contentRevision: 1,
    title: {
      en: 'Patient Guide, First Visit Steps and Admission Enquiries',
      te: 'రోగుల మార్గదర్శి, మొదటి సందర్శన మరియు అడ్మిషన్ వివరాల విధానం',
    },
    primaryLocale: 'en',
    publicUrl: '/patient-guide',
    verificationStatus: 'verified',
    publicationStatus: 'PUBLISHED',
    clinicalReviewStatus: 'not_required',
    knowledgeEligible: true,
    lastUpdatedAt: now,
    verifiedAt: now,
    reverificationDueAt: null,
    sectionsByLocale: {
      en: [
        ...FIRST_VISIT_JOURNEY_STEPS.map((s) => ({
          sectionTitle: `${s.stepNumber}: ${s.title.en}`,
          bodyText: s.detail.en,
        })),
        {
          sectionTitle: 'What to Bring for Consultation',
          bodyText: PATIENT_VISIT_CHECKLIST_ITEMS.map((i) => i.en).join('; '),
        },
        {
          sectionTitle: 'Admission Enquiry Guidance',
          bodyText: ADMISSION_ENQUIRY_POINTS.map((i) => i.en).join('; '),
        },
      ],
      te: [
        ...FIRST_VISIT_JOURNEY_STEPS.map((s) => ({
          sectionTitle: `${s.stepNumber}: ${s.title.te}`,
          bodyText: s.detail.te,
        })),
        {
          sectionTitle: 'సంప్రదింపుకు తీసుకురావలసినవి',
          bodyText: PATIENT_VISIT_CHECKLIST_ITEMS.map((i) => i.te).join('; '),
        },
        {
          sectionTitle: 'అడ్మిషన్ విచారణ సూచనలు',
          bodyText: ADMISSION_ENQUIRY_POINTS.map((i) => i.te).join('; '),
        },
      ],
    },
  });

  sources.push({
    sourceKey: 'guide:insurance_and_billing',
    sourceType: 'insurance_guidance',
    cmsResourceType: 'insurance_registry',
    cmsResourceId: 'insurance_enquiry_topics',
    contentRevision: 1,
    title: {
      en: 'Health Insurance, Cashless and Billing Enquiries',
      te: 'ఆరోగ్య బీమా, క్యాష్‌లెస్ మరియు బిల్లింగ్ వివరాలు',
    },
    primaryLocale: 'en',
    publicUrl: '/insurance',
    verificationStatus: 'verified',
    publicationStatus: 'PUBLISHED',
    clinicalReviewStatus: 'not_required',
    knowledgeEligible: true,
    lastUpdatedAt: now,
    verifiedAt: now,
    reverificationDueAt: null,
    sectionsByLocale: {
      en: INSURANCE_ENQUIRY_TOPICS.map((t) => ({
        sectionTitle: t.title.en,
        bodyText: t.description.en,
        isShortFact: true,
      })),
      te: INSURANCE_ENQUIRY_TOPICS.map((t) => ({
        sectionTitle: t.title.te,
        bodyText: t.description.te,
        isShortFact: true,
      })),
    },
  });

  sources.push({
    sourceKey: 'guide:preventive_health_checkups',
    sourceType: 'health_checkup_guidance',
    cmsResourceType: 'health_checkups_registry',
    cmsResourceId: 'preventive_checkups',
    contentRevision: 1,
    title: {
      en: 'Preventive Health Checkups Guidance',
      te: 'ఆరోగ్య పరీక్షల మార్గదర్శి',
    },
    primaryLocale: 'en',
    publicUrl: '/health-checkups',
    verificationStatus: 'verified',
    publicationStatus: 'PUBLISHED',
    clinicalReviewStatus: 'not_required',
    knowledgeEligible: true,
    lastUpdatedAt: now,
    verifiedAt: now,
    reverificationDueAt: null,
    sectionsByLocale: {
      en: [
        ...PREVENTIVE_HEALTH_PRINCIPLES.map((p) => ({
          sectionTitle: p.title.en,
          bodyText: p.detail.en,
          isShortFact: true,
        })),
        ...HEALTH_CHECKUP_FAQS.map((f) => ({
          sectionTitle: f.question.en,
          bodyText: f.answer.en,
          isFaqPair: true,
        })),
      ],
      te: [
        ...PREVENTIVE_HEALTH_PRINCIPLES.map((p) => ({
          sectionTitle: p.title.te,
          bodyText: p.detail.te,
          isShortFact: true,
        })),
        ...HEALTH_CHECKUP_FAQS.map((f) => ({
          sectionTitle: f.question.te,
          bodyText: f.answer.te,
          isFaqPair: true,
        })),
      ],
    },
  });

  // 11. Approved Legal Documents (strictly skip drafts pending legal review)
  for (const legalDoc of [privacyLegal, termsLegal, accessibilityLegal]) {
    if (
      legalDoc.draftStatus !== 'final' ||
      legalDoc.legalReviewStatus !== 'approved'
    ) {
      continue;
    }
    sources.push({
      sourceKey: `legal:${legalDoc.documentType}`,
      sourceType: 'consultation_policy',
      cmsResourceType: 'cms_legal_document',
      cmsResourceId: legalDoc.id,
      contentRevision: 1,
      title: legalDoc.title,
      primaryLocale: 'en',
      publicUrl:
        legalDoc.documentType === 'privacy-policy'
          ? '/privacy-policy'
          : legalDoc.documentType === 'terms-and-conditions'
            ? '/terms-and-conditions'
            : '/accessibility',
      verificationStatus: 'verified',
      publicationStatus: 'PUBLISHED',
      clinicalReviewStatus: 'approved',
      knowledgeEligible: true,
      lastUpdatedAt: now,
      verifiedAt: legalDoc.publishedAt ? new Date(legalDoc.publishedAt) : now,
      reverificationDueAt: null,
      sectionsByLocale: {
        en: legalDoc.sections.map((s) => ({
          sectionTitle: s.heading.en,
          bodyText: s.paragraphs.map((p) => p.en).join(' '),
        })),
        te: legalDoc.sections.map((s) => ({
          sectionTitle: s.heading.te,
          bodyText: s.paragraphs.map((p) => p.te).join(' '),
        })),
      },
    });
  }

  // 12. Published Career Vacancies (when active)
  const careerList =
    careers.length > 0
      ? careers
      : JOB_VACANCIES_REPOSITORY.filter(
        (item) =>
          item.publicationStatus === 'published' && item.vacancyStatus === 'open',
      );
  for (const job of careerList) {
    sources.push({
      sourceKey: `career:${job.slug}`,
      sourceType: 'hospital_introduction',
      cmsResourceType: 'cms_career_opening',
      cmsResourceId: job.id,
      contentRevision: 1,
      title: job.title,
      primaryLocale: 'en',
      publicUrl: '/careers',
      verificationStatus: 'verified',
      publicationStatus: 'PUBLISHED',
      clinicalReviewStatus: 'not_required',
      knowledgeEligible: true,
      lastUpdatedAt: now,
      verifiedAt: now,
      reverificationDueAt: null,
      sectionsByLocale: {
        en: [
          {
            sectionTitle: `${job.title.en} (${job.department.en})`,
            bodyText: `${job.description.en} Location: ${job.location.en}. How to apply: ${job.applicationInstructions.en}`,
          },
        ],
        te: [
          {
            sectionTitle: `${job.title.te} (${job.department.te})`,
            bodyText: `${job.description.te} స్థలం: ${job.location.te}. దరఖాస్తు విధానం: ${job.applicationInstructions.te}`,
          },
        ],
      },
    });
  }

  // 13. Published CMS Pages (About, Facilities, Patient Guide, Insurance, Health Checkups, Contact)
  const cmsPages = [
    cmsAbout,
    cmsPatientGuide,
    cmsInsurance,
    cmsCheckups,
    cmsContact,
  ].filter((p): p is NonNullable<typeof p> => p !== null);

  for (const page of cmsPages) {
    const sectionsEn: NormalizedKnowledgeSection[] = [];
    const sectionsTe: NormalizedKnowledgeSection[] = [];
    for (const block of page.blocks) {
      if (!block.isVisible) continue;
      const bodyEn = block.body?.en ?? (block.items?.map((i) => i.en).join('; ') || '');
      const bodyTe = block.body?.te ?? (block.items?.map((i) => i.te).join('; ') || '');
      if (bodyEn) {
        sectionsEn.push({
          sectionTitle: block.title?.en ?? page.title.en,
          bodyText: bodyEn,
        });
      }
      if (bodyTe) {
        sectionsTe.push({
          sectionTitle: block.title?.te ?? page.title.te,
          bodyText: bodyTe,
        });
      }
    }
    if (sectionsEn.length === 0 && sectionsTe.length === 0) continue;
    sources.push({
      sourceKey: `cms_page:${page.pageKey}`,
      sourceType:
        page.pageKey === 'about' ? 'hospital_introduction' : 'consultation_policy',
      cmsResourceType: 'cms_content_page',
      cmsResourceId: page.pageKey,
      contentRevision: 1,
      title: page.title,
      primaryLocale: 'en',
      publicUrl: `/${page.slug.replace(/^\/+/, '')}`,
      verificationStatus: 'verified',
      publicationStatus: 'PUBLISHED',
      clinicalReviewStatus: 'approved',
      knowledgeEligible: true,
      lastUpdatedAt: page.publishedAtIso ? new Date(page.publishedAtIso) : now,
      verifiedAt: page.publishedAtIso ? new Date(page.publishedAtIso) : null,
      reverificationDueAt: null,
      sectionsByLocale: { en: sectionsEn, te: sectionsTe },
    });
  }

  return sources;
}

export interface BatchHospitalIngestionSummary {
  readonly totalExtractedSources: number;
  readonly ingestedCount: number;
  readonly skippedUnchangedCount: number;
  readonly excludedCount: number;
  readonly queuedForEmbeddingCount: number;
  readonly jobsEnqueued: number;
  readonly reusedEmbeddingsCount: number;
  readonly jobsProcessedCount: number;
  readonly activatedRevisionsCount: number;
}

export async function ingestAllApprovedHospitalKnowledge(input: {
  readonly uow: UnitOfWorkManager;
  readonly provider?: EmbeddingProvider;
  readonly forceReindex?: boolean;
  readonly runJobsAfterEnqueue?: boolean;
  readonly workerId?: string;
  readonly now?: Date;
}): Promise<BatchHospitalIngestionSummary> {
  const now = input.now ?? new Date();
  const provider = resolveConfiguredEmbeddingProvider({ provider: input.provider });
  const env = getServerEnv();
  const extracted = await extractApprovedHospitalSourcesFromUow({ uow: input.uow, now });

  let ingestedCount = 0;
  let skippedUnchangedCount = 0;
  let excludedCount = 0;
  let queuedForEmbeddingCount = 0;
  let jobsEnqueued = 0;
  let reusedEmbeddingsCount = 0;

  for (const src of extracted) {
    const res = await ingestAuthoritativeKnowledgeSource({
      uow: input.uow,
      source: src,
      provider,
      activeIndexVersion: env.AI_ACTIVE_INDEX_VERSION,
      forceReindex: input.forceReindex,
      now,
    });
    if (res.action === 'ingested') ingestedCount += 1;
    else if (res.action === 'skipped_unchanged') skippedUnchangedCount += 1;
    else if (res.action === 'excluded') excludedCount += 1;
    else if (res.action === 'queued_for_embedding') queuedForEmbeddingCount += 1;
    jobsEnqueued += res.enqueuedJobsCount;
    reusedEmbeddingsCount += res.reusedEmbeddingsCount;
  }

  let jobsProcessedCount = 0;
  let activatedRevisionsCount = 0;
  if (input.runJobsAfterEnqueue && jobsEnqueued > 0 && provider.isAvailable()) {
    const jobRes = await processEmbeddingJobsBatch({
      uow: input.uow,
      provider,
      workerId: input.workerId ?? 'knowledge-ingestion-sync',
      limit: Math.min(100, Math.max(20, jobsEnqueued)),
      now,
    });
    jobsProcessedCount = jobRes.embeddedCount + jobRes.reusedFromCacheCount;
    activatedRevisionsCount = jobRes.activatedRevisionsCount;
  }

  return {
    totalExtractedSources: extracted.length,
    ingestedCount,
    skippedUnchangedCount,
    excludedCount,
    queuedForEmbeddingCount,
    jobsEnqueued,
    reusedEmbeddingsCount,
    jobsProcessedCount,
    activatedRevisionsCount,
  };
}

export async function processKnowledgeOutboxEvent(input: {
  readonly uow: UnitOfWorkManager;
  readonly eventType: string;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly provider?: EmbeddingProvider;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<{
  readonly handled: boolean;
  readonly action: string;
}> {
  const sourceIdentifier =
    (typeof input.payload.sourceKey === 'string' && input.payload.sourceKey) ||
    (typeof input.payload.sourceIdentifier === 'string' &&
      input.payload.sourceIdentifier) ||
    '';

  if (
    input.eventType === 'KnowledgeSourceUnpublished' ||
    input.eventType === 'KnowledgeSourceArchived'
  ) {
    if (!sourceIdentifier) {
      return { handled: false, action: 'missing_source_identifier' };
    }
    const withdrew = await withdrawKnowledgeSourceByKey({
      uow: input.uow,
      sourceKey: sourceIdentifier,
      reasonCode: 'SOURCE_INELIGIBLE',
      correlationId: input.correlationId,
    });
    return { handled: true, action: withdrew ? 'withdrawn' : 'not_found' };
  }

  if (
    input.eventType === 'KnowledgeSourcePublished' ||
    input.eventType === 'KnowledgeSourceUpdated'
  ) {
    const approved = await extractApprovedHospitalSourcesFromUow({
      uow: input.uow,
      now: input.now,
    });

    const target = sourceIdentifier
      ? approved.find(
        (s) =>
          s.sourceKey === sourceIdentifier ||
          s.cmsResourceId === sourceIdentifier ||
          s.publicUrl === input.payload.publicUrl,
      )
      : undefined;

    if (target) {
      const outcome = await ingestAuthoritativeKnowledgeSource({
        uow: input.uow,
        source: target,
        provider: input.provider,
        now: input.now,
      });
      return { handled: true, action: outcome.action };
    }

    // If a known source is no longer approved/published, withdraw it deterministically.
    if (sourceIdentifier) {
      await withdrawKnowledgeSourceByKey({
        uow: input.uow,
        sourceKey: sourceIdentifier,
        reasonCode: 'SOURCE_INELIGIBLE',
        correlationId: input.correlationId,
      });
    }
    return { handled: true, action: 'synced_or_withdrawn' };
  }

  return { handled: false, action: 'ignored_event_type' };
}
