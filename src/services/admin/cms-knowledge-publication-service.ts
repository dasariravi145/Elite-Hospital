import 'server-only';
import type {
  ContentLifecycleStatus,
  KnowledgeSourceDocumentMetadata,
} from '@/domain/admin/cms-types';
import type { Locale } from '@/types/i18n';
import type { VerificationStatus } from '@/types/hospital';
import type { RepositoryRegistry, UnitOfWorkManager } from '@/repositories/interfaces';

export async function computeKnowledgeContentChecksum(
  payload: unknown,
): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export type KnowledgePublicationAction = 'published' | 'updated' | 'unpublished' | 'archived';

export async function enqueueKnowledgeSourceOutboxEvent(
  repos: RepositoryRegistry,
  input: {
    readonly sourceIdentifier: string;
    readonly contentType: string;
    readonly contentRevision: number;
    readonly locale: Locale;
    readonly publicUrl: string;
    readonly publicationStatus: ContentLifecycleStatus;
    readonly verificationStatus: VerificationStatus;
    readonly lastUpdatedAtIso: string;
    readonly contentPayloadForChecksum: unknown;
    readonly knowledgeEligible: boolean;
    readonly action: KnowledgePublicationAction;
    readonly correlationId: string;
  },
): Promise<void> {
  // Never emit private, unverified, or unpublished content into knowledge ingestion payloads
  const eventType =
    input.action === 'published'
      ? 'KnowledgeSourcePublished'
      : input.action === 'updated'
        ? 'KnowledgeSourceUpdated'
        : input.action === 'archived'
          ? 'KnowledgeSourceArchived'
          : 'KnowledgeSourceUnpublished';

  const contentChecksum = await computeKnowledgeContentChecksum(
    input.contentPayloadForChecksum,
  );
  const metadata: KnowledgeSourceDocumentMetadata = {
    sourceIdentifier: input.sourceIdentifier,
    contentType: input.contentType,
    contentRevision: input.contentRevision,
    locale: input.locale,
    publicUrl: input.publicUrl,
    publicationStatus: input.publicationStatus,
    verificationStatus: input.verificationStatus,
    lastUpdatedAtIso: input.lastUpdatedAtIso,
    contentChecksum,
    knowledgeEligible:
      input.knowledgeEligible &&
      input.publicationStatus === 'PUBLISHED' &&
      input.verificationStatus === 'verified',
  };

  await repos.outbox.enqueue({
    idempotencyKey: `${eventType}:${input.sourceIdentifier}:rev${input.contentRevision}:${contentChecksum.slice(0, 12)}`,
    eventType,
    aggregateType: 'cms_knowledge_source',
    aggregateId: input.sourceIdentifier,
    channel: 'internal_desk',
    payload: { ...metadata },
    correlationId: input.correlationId,
  });
}

export async function listEligiblePublicKnowledgeSourcesFromUow(
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<KnowledgeSourceDocumentMetadata>> {
  const cms = uow.getReadRepositories().cmsContent;
  const [pages, facts, treatments, faqs] = await Promise.all([
    cms.listContentPages(),
    cms.listHospitalFacts(),
    cms.listCmsTreatments(),
    cms.listCmsFaqs(),
  ]);

  const docs: KnowledgeSourceDocumentMetadata[] = [];

  for (const p of pages) {
    if (
      p.status === 'PUBLISHED' &&
      p.knowledgeEligible &&
      (!p.requiresClinicalReview || p.clinicalReviewStatus === 'approved')
    ) {
      const checksum = await computeKnowledgeContentChecksum(
        p.publishedBlocks ?? p.publishedPayload ?? {},
      );
      docs.push({
        sourceIdentifier: p.id,
        contentType: `cms_page:${p.pageKey}`,
        contentRevision: p.currentRevisionNumber,
        locale: 'en',
        publicUrl: p.slug.startsWith('/') ? p.slug : `/${p.slug}`,
        publicationStatus: 'PUBLISHED',
        verificationStatus: p.requiresClinicalReview ? 'verified' : 'provisional',
        lastUpdatedAtIso: p.updatedAt.toISOString(),
        contentChecksum: checksum,
        knowledgeEligible: true,
      });
    }
  }

  for (const f of facts) {
    if (f.verificationStatus === 'verified' && f.isPubliclyVisible) {
      docs.push({
        sourceIdentifier: f.id,
        contentType: `hospital_fact:${f.factKey}`,
        contentRevision: f.version,
        locale: 'en',
        publicUrl: '/about',
        publicationStatus: 'PUBLISHED',
        verificationStatus: 'verified',
        lastUpdatedAtIso: f.updatedAt.toISOString(),
        contentChecksum: await computeKnowledgeContentChecksum(f.value),
        knowledgeEligible: true,
      });
    }
  }

  for (const t of treatments) {
    if (t.status === 'PUBLISHED' && t.clinicalReviewStatus === 'approved') {
      docs.push({
        sourceIdentifier: t.id,
        contentType: 'treatment',
        contentRevision: t.version,
        locale: 'en',
        publicUrl: `/treatments/${t.slug}`,
        publicationStatus: 'PUBLISHED',
        verificationStatus: 'verified',
        lastUpdatedAtIso: t.updatedAt.toISOString(),
        contentChecksum: await computeKnowledgeContentChecksum({
          name: t.name,
          summary: t.summary,
          consultationInfo: t.consultationInfo,
        }),
        knowledgeEligible: true,
      });
    }
  }

  for (const q of faqs) {
    if (
      q.status === 'PUBLISHED' &&
      q.knowledgeEligible &&
      (!q.clinicalReviewRequired || q.clinicalReviewApproved)
    ) {
      docs.push({
        sourceIdentifier: q.id,
        contentType: `faq:${q.categorySlug}`,
        contentRevision: q.version,
        locale: 'en',
        publicUrl: q.relatedPagePath || '/faq',
        publicationStatus: 'PUBLISHED',
        verificationStatus: q.clinicalReviewApproved ? 'verified' : 'provisional',
        lastUpdatedAtIso: q.updatedAt.toISOString(),
        contentChecksum: await computeKnowledgeContentChecksum({
          question: q.question,
          answer: q.answer,
        }),
        knowledgeEligible: true,
      });
    }
  }

  return docs;
}
