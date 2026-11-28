import type {
  CmsCareerOpeningEntity,
  CmsContentApprovalEntity,
  CmsContentPageEntity,
  CmsContentRevisionEntity,
  CmsFaqEntity,
  CmsHealthArticleEntity,
  CmsLegalDocumentEntity,
  CmsPatientExperienceEntity,
  CmsRedirectEntity,
  CmsSeoMetadataEntity,
  CmsTreatmentEntity,
  ExtendedManagedMediaAssetEntity,
  GalleryAlbumEntity,
  HospitalAnnouncementEntity,
  HospitalFacilityEntity,
  HospitalFactEntity,
} from '@/domain/admin/cms-types';
import type { ManagedMediaAssetEntity } from '@/domain/admin/consultant-types';
import type {
  LegalDocumentVersionEntity,
  PrivacyAcknowledgementEntity,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import type { CmsContentRepository } from '@/repositories/cms-interfaces';

export interface InMemoryCmsDbState {
  pages: CmsContentPageEntity[];
  revisions: CmsContentRevisionEntity[];
  approvals: CmsContentApprovalEntity[];
  facts: HospitalFactEntity[];
  treatments: CmsTreatmentEntity[];
  facilities: HospitalFacilityEntity[];
  albums: GalleryAlbumEntity[];
  articles: CmsHealthArticleEntity[];
  announcements: HospitalAnnouncementEntity[];
  faqs: CmsFaqEntity[];
  experiences: CmsPatientExperienceEntity[];
  careers: CmsCareerOpeningEntity[];
  legalDocuments: CmsLegalDocumentEntity[];
  seoMetadata: CmsSeoMetadataEntity[];
  redirects: CmsRedirectEntity[];
}

export function createDefaultInMemoryCmsDbState(): InMemoryCmsDbState {
  const now = new Date('2026-11-25T00:00:00.000Z');
  return {
    pages: [],
    revisions: [],
    approvals: [],
    facts: [
      {
        id: 'f1000000-0000-4000-8000-000000000001',
        factKey: 'hospital_total_beds',
        category: 'capacity',
        label: { en: 'Total Hospital Beds', te: 'మొత్తం పడకలు' },
        value: { en: '100 beds (provisional)', te: '100 పడకలు (తాత్కాలిక సమాచారం)' },
        sourceReference: 'Supplied directory brief',
        verificationStatus: 'provisional',
        verifiedByStaffId: null,
        verifiedAt: null,
        reverificationDueAt: null,
        isPubliclyVisible: true,
        updatedAt: now,
        version: 1,
      },
      {
        id: 'f1000000-0000-4000-8000-000000000002',
        factKey: 'hospital_icu_beds',
        category: 'capacity',
        label: { en: 'ICU Beds', te: 'ఐసియు పడకలు' },
        value: { en: '10 ICU beds (provisional)', te: '10 ఐసియు పడకలు (తాత్కాలిక సమాచారం)' },
        sourceReference: 'Supplied directory brief',
        verificationStatus: 'provisional',
        verifiedByStaffId: null,
        verifiedAt: null,
        reverificationDueAt: null,
        isPubliclyVisible: true,
        updatedAt: now,
        version: 1,
      },
    ],
    treatments: [],
    facilities: [],
    albums: [],
    articles: [],
    announcements: [],
    faqs: [],
    experiences: [],
    careers: [],
    legalDocuments: [],
    seoMetadata: [],
    redirects: [],
  };
}

export interface InMemoryCmsParentState {
  legalVersions: LegalDocumentVersionEntity[];
  privacyAcknowledgements: PrivacyAcknowledgementEntity[];
  consultantGovernance?: {
    managedMediaAssets: ManagedMediaAssetEntity[];
  };
  cmsContent?: InMemoryCmsDbState;
}

export function buildInMemoryCmsContentRepository(
  s: InMemoryCmsParentState,
  nextUuid: () => string,
): CmsContentRepository {
  if (!s.cmsContent) {
    s.cmsContent = createDefaultInMemoryCmsDbState();
  }
  const cms = s.cmsContent;
  const mediaList = (): ExtendedManagedMediaAssetEntity[] =>
    (s.consultantGovernance?.managedMediaAssets ?? []) as ExtendedManagedMediaAssetEntity[];

  const countMediaRefs = (assetKey: string): number =>
    cms.albums.reduce(
      (acc, al) => acc + al.items.filter((i) => i.mediaAssetKey === assetKey).length,
      0,
    ) +
    cms.facilities.filter((f) => f.mediaAssetKey === assetKey).length +
    cms.articles.filter((a) => a.featuredMediaAssetKey === assetKey).length +
    cms.treatments.filter((t) => t.illustrativeMediaAssetKey === assetKey).length;

  return {
    async listContentPages() {
      return [...cms.pages];
    },
    async findContentPageById(id) {
      return cms.pages.find((p) => p.id === id) ?? null;
    },
    async findContentPageByKey(pageKey) {
      return cms.pages.find((p) => p.pageKey === pageKey) ?? null;
    },
    async upsertContentPageDraft(input) {
      const now = new Date();
      if (input.pageId) {
        const idx = cms.pages.findIndex((p) => p.id === input.pageId);
        const existing = idx >= 0 ? cms.pages[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating content page.',
          });
        }
        const updated: CmsContentPageEntity = {
          ...existing,
          slug: input.slug,
          title: input.title,
          summary: input.summary,
          requiresClinicalReview: input.requiresClinicalReview,
          clinicalReviewStatus: input.requiresClinicalReview ? 'pending' : 'not_required',
          translationStatus: input.translationStatus,
          draftBlocks: [...input.draftBlocks],
          draftPayload: { ...input.draftPayload },
          lastEditedByStaffId: input.editedByStaffId,
          currentRevisionNumber: existing.currentRevisionNumber + 1,
          knowledgeEligible: input.knowledgeEligible,
          status: input.nextStatus ?? (existing.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT'),
          updatedAt: now,
          version: existing.version + 1,
        };
        cms.pages[idx] = updated;
        return updated;
      }
      const created: CmsContentPageEntity = {
        id: nextUuid(),
        pageKey: input.pageKey,
        slug: input.slug,
        title: input.title,
        summary: input.summary,
        status: input.nextStatus ?? 'DRAFT',
        requiresClinicalReview: input.requiresClinicalReview,
        clinicalReviewStatus: input.requiresClinicalReview ? 'pending' : 'not_required',
        clinicalReviewedByStaffId: null,
        clinicalReviewedAt: null,
        translationStatus: input.translationStatus,
        draftBlocks: [...input.draftBlocks],
        publishedBlocks: null,
        draftPayload: { ...input.draftPayload },
        publishedPayload: null,
        scheduledPublishAt: null,
        publishedAt: null,
        reverificationDueAt: null,
        lastEditedByStaffId: input.editedByStaffId,
        lastApprovedByStaffId: null,
        currentRevisionNumber: 1,
        knowledgeEligible: input.knowledgeEligible,
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      cms.pages.push(created);
      return created;
    },

    async updateContentPageLifecycle(input) {
      const idx = cms.pages.findIndex((p) => p.id === input.pageId);
      const existing = idx >= 0 ? cms.pages[idx] : undefined;
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating content page lifecycle.',
        });
      }
      const updated: CmsContentPageEntity = {
        ...existing,
        status: input.status,
        ...(input.clinicalReviewStatus !== undefined
          ? { clinicalReviewStatus: input.clinicalReviewStatus }
          : {}),
        ...(input.clinicalReviewedByStaffId !== undefined
          ? { clinicalReviewedByStaffId: input.clinicalReviewedByStaffId }
          : {}),
        ...(input.clinicalReviewedAt !== undefined
          ? { clinicalReviewedAt: input.clinicalReviewedAt }
          : {}),
        ...(input.translationStatus !== undefined
          ? { translationStatus: input.translationStatus }
          : {}),
        ...(input.publishedBlocks !== undefined
          ? {
              publishedBlocks: input.publishedBlocks ? [...input.publishedBlocks] : null,
            }
          : {}),
        ...(input.publishedPayload !== undefined
          ? {
              publishedPayload: input.publishedPayload ? { ...input.publishedPayload } : null,
            }
          : {}),
        ...(input.scheduledPublishAt !== undefined
          ? { scheduledPublishAt: input.scheduledPublishAt }
          : {}),
        ...(input.publishedAt !== undefined ? { publishedAt: input.publishedAt } : {}),
        ...(input.reverificationDueAt !== undefined
          ? { reverificationDueAt: input.reverificationDueAt }
          : {}),
        ...(input.lastApprovedByStaffId !== undefined
          ? { lastApprovedByStaffId: input.lastApprovedByStaffId }
          : {}),
        updatedAt: new Date(),
        version: existing.version + 1,
      };
      cms.pages[idx] = updated;
      return updated;
    },

    async appendRevision(input) {
      const created: CmsContentRevisionEntity = {
        id: nextUuid(),
        entityType: input.entityType,
        entityId: input.entityId,
        revisionNumber: input.revisionNumber,
        authorStaffId: input.authorStaffId,
        changeSummary: input.changeSummary,
        snapshotPayload: { ...input.snapshotPayload },
        reviewStatus: input.reviewStatus,
        publicationStatus: input.publicationStatus,
        createdAt: new Date(),
      };
      cms.revisions.push(created);
      return created;
    },

    async listRevisionsForEntity(entityType, entityId) {
      return cms.revisions
        .filter((r) => r.entityType === entityType && (!entityId || r.entityId === entityId))
        .sort((a, b) => b.revisionNumber - a.revisionNumber);
    },

    async findRevisionById(revisionId) {
      return cms.revisions.find((r) => r.id === revisionId) ?? null;
    },

    async recordApprovalDecision(input) {
      const created: CmsContentApprovalEntity = {
        id: nextUuid(),
        entityType: input.entityType,
        entityId: input.entityId,
        revisionNumber: input.revisionNumber,
        approvalKind: input.approvalKind,
        reviewerStaffId: input.reviewerStaffId,
        decision: input.decision,
        reviewNotes: input.reviewNotes,
        reverificationDueAt: input.reverificationDueAt,
        createdAt: new Date(),
      };
      cms.approvals.push(created);
      return created;
    },

    async listApprovalsForEntity(entityType, entityId) {
      return cms.approvals
        .filter((a) => a.entityType === entityType && (!entityId || a.entityId === entityId))
        .slice()
        .reverse();
    },

    async listHospitalFacts() {
      return [...cms.facts];
    },
    async findHospitalFactById(id) {
      return cms.facts.find((f) => f.id === id) ?? null;
    },
    async upsertHospitalFact(input) {
      const now = new Date();
      if (input.factId) {
        const idx = cms.facts.findIndex((f) => f.id === input.factId);
        const existing = idx >= 0 ? cms.facts[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating hospital fact.',
          });
        }
        const updated: HospitalFactEntity = {
          ...existing,
          category: input.category,
          label: input.label,
          value: input.value,
          sourceReference: input.sourceReference,
          verificationStatus: 'pending_review',
          isPubliclyVisible: input.isPubliclyVisible,
          updatedAt: now,
          version: existing.version + 1,
        };
        cms.facts[idx] = updated;
        return updated;
      }
      const created: HospitalFactEntity = {
        id: nextUuid(),
        factKey: input.factKey,
        category: input.category,
        label: input.label,
        value: input.value,
        sourceReference: input.sourceReference,
        verificationStatus: 'provisional',
        verifiedByStaffId: null,
        verifiedAt: null,
        reverificationDueAt: null,
        isPubliclyVisible: input.isPubliclyVisible,
        updatedAt: now,
        version: 1,
      };
      cms.facts.push(created);
      return created;
    },

    async verifyHospitalFact(input) {
      const idx = cms.facts.findIndex((f) => f.id === input.factId);
      const existing = idx >= 0 ? cms.facts[idx] : undefined;
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure verifying hospital fact.',
        });
      }
      const updated: HospitalFactEntity = {
        ...existing,
        verificationStatus: input.verificationStatus,
        verifiedByStaffId: input.verifiedByStaffId,
        verifiedAt: input.verifiedAt,
        reverificationDueAt: input.reverificationDueAt,
        isPubliclyVisible: input.isPubliclyVisible,
        updatedAt: new Date(),
        version: existing.version + 1,
      };
      cms.facts[idx] = updated;
      return updated;
    },

    async listCmsTreatments() {
      return [...cms.treatments];
    },
    async findCmsTreatmentById(id) {
      return cms.treatments.find((t) => t.id === id) ?? null;
    },
    async upsertCmsTreatment(input) {
      const now = new Date();
      if (input.treatmentId) {
        const idx = cms.treatments.findIndex((t) => t.id === input.treatmentId);
        const existing = idx >= 0 ? cms.treatments[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating treatment.',
          });
        }
        const updated: CmsTreatmentEntity = {
          ...existing,
          slug: input.slug,
          name: input.name,
          summary: input.summary,
          consultationInfo: input.consultationInfo,
          relatedSpecialitySlugs: [...input.relatedSpecialitySlugs],
          relatedConsultantIds: [...input.relatedConsultantIds],
          illustrativeMediaAssetKey: input.illustrativeMediaAssetKey,
          faqs: [...input.faqs],
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription,
          clinicalReviewStatus: 'pending',
          ...(input.status ? { status: input.status } : {}),
          updatedAt: now,
          version: existing.version + 1,
        };
        cms.treatments[idx] = updated;
        return updated;
      }
      const created: CmsTreatmentEntity = {
        id: nextUuid(),
        slug: input.slug,
        name: input.name,
        summary: input.summary,
        consultationInfo: input.consultationInfo,
        relatedSpecialitySlugs: [...input.relatedSpecialitySlugs],
        relatedConsultantIds: [...input.relatedConsultantIds],
        illustrativeMediaAssetKey: input.illustrativeMediaAssetKey,
        faqs: [...input.faqs],
        clinicalReviewStatus: 'pending',
        reviewedByStaffId: null,
        lastReviewedAt: null,
        reverificationDueAt: null,
        status: input.status ?? 'DRAFT',
        seoTitle: input.seoTitle,
        seoDescription: input.seoDescription,
        updatedAt: now,
        version: 1,
      };
      cms.treatments.push(created);
      return created;
    },

    async reviewOrPublishCmsTreatment(input) {
      const idx = cms.treatments.findIndex((t) => t.id === input.treatmentId);
      const existing = idx >= 0 ? cms.treatments[idx] : undefined;
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating treatment lifecycle.',
        });
      }
      const updated: CmsTreatmentEntity = {
        ...existing,
        ...(input.clinicalReviewStatus !== undefined
          ? { clinicalReviewStatus: input.clinicalReviewStatus }
          : {}),
        ...(input.reviewedByStaffId !== undefined
          ? { reviewedByStaffId: input.reviewedByStaffId }
          : {}),
        ...(input.lastReviewedAt !== undefined
          ? { lastReviewedAt: input.lastReviewedAt }
          : {}),
        ...(input.reverificationDueAt !== undefined
          ? { reverificationDueAt: input.reverificationDueAt }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        updatedAt: new Date(),
        version: existing.version + 1,
      };
      cms.treatments[idx] = updated;
      return updated;
    },

    async listCmsFacilities() {
      return [...cms.facilities];
    },
    async findCmsFacilityById(id) {
      return cms.facilities.find((f) => f.id === id) ?? null;
    },
    async upsertCmsFacility(input) {
      const now = new Date();
      if (input.facilityId) {
        const idx = cms.facilities.findIndex((f) => f.id === input.facilityId);
        const existing = idx >= 0 ? cms.facilities[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating facility.',
          });
        }
        const updated: HospitalFacilityEntity = {
          ...existing,
          slug: input.slug,
          category: input.category,
          name: input.name,
          description: input.description,
          mediaAssetKey: input.mediaAssetKey,
          displayOrder: input.displayOrder,
          ...(input.verificationStatus !== undefined
            ? { verificationStatus: input.verificationStatus }
            : {}),
          ...(input.verifiedByStaffId !== undefined
            ? { verifiedByStaffId: input.verifiedByStaffId }
            : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          updatedAt: now,
          version: existing.version + 1,
        };
        cms.facilities[idx] = updated;
        return updated;
      }
      const created: HospitalFacilityEntity = {
        id: nextUuid(),
        slug: input.slug,
        category: input.category,
        name: input.name,
        description: input.description,
        mediaAssetKey: input.mediaAssetKey,
        displayOrder: input.displayOrder,
        verificationStatus: input.verificationStatus ?? 'provisional',
        verifiedByStaffId: input.verifiedByStaffId ?? null,
        status: input.status ?? 'DRAFT',
        updatedAt: now,
        version: 1,
      };
      cms.facilities.push(created);
      return created;
    },

    async listExtendedMediaAssets(params) {
      return mediaList()
        .filter((m) => {
          if (params?.category && m.category !== params.category) return false;
          if (!params?.includeArchived && m.archivedAt) return false;
          return true;
        })
        .map((m) => ({ ...m, usageCount: countMediaRefs(m.assetKey) }));
    },

    async findExtendedMediaAssetById(assetId) {
      const found = mediaList().find((m) => m.id === assetId);
      return found ? { ...found, usageCount: countMediaRefs(found.assetKey) } : null;
    },

    async findMediaByChecksum(sha256Checksum) {
      return mediaList().find((m) => m.sha256Checksum === sha256Checksum) ?? null;
    },

    async upsertExtendedMediaAsset(input) {
      if (!s.consultantGovernance) {
        s.consultantGovernance = { managedMediaAssets: [] };
      }
      const arr = s.consultantGovernance.managedMediaAssets as ExtendedManagedMediaAssetEntity[];
      const now = new Date();
      if (input.assetId) {
        const idx = arr.findIndex((m) => m.id === input.assetId);
        const existing = idx >= 0 ? arr[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating media asset.',
          });
        }
        const updated: ExtendedManagedMediaAssetEntity = {
          ...existing,
          objectKey: input.objectKey,
          category: input.category,
          mimeType: input.mimeType,
          byteSize: input.byteSize,
          width: input.width,
          height: input.height,
          altEn: input.altEn,
          altTe: input.altTe,
          captionEn: input.captionEn,
          captionTe: input.captionTe,
          provenance: input.provenance,
          consentApproved: input.consentApproved,
          publicationEligible: input.publicationEligible,
          isIdentifiablePatientPresent: input.isIdentifiablePatientPresent,
          storageProviderStatus: input.storageProviderStatus,
          sha256Checksum: input.sha256Checksum,
          ...(input.archivedAt !== undefined ? { archivedAt: input.archivedAt } : {}),
          updatedAt: now,
          version: existing.version + 1,
        };
        arr[idx] = updated;
        return { ...updated, usageCount: countMediaRefs(updated.assetKey) };
      }
      const created: ExtendedManagedMediaAssetEntity = {
        id: nextUuid(),
        assetKey: input.assetKey,
        objectKey: input.objectKey,
        category: input.category,
        mimeType: input.mimeType,
        byteSize: input.byteSize,
        width: input.width,
        height: input.height,
        altEn: input.altEn,
        altTe: input.altTe,
        captionEn: input.captionEn,
        captionTe: input.captionTe,
        provenance: input.provenance,
        consentApproved: input.consentApproved,
        publicationEligible: input.publicationEligible,
        isIdentifiablePatientPresent: input.isIdentifiablePatientPresent,
        storageProviderStatus: input.storageProviderStatus,
        sha256Checksum: input.sha256Checksum,
        archivedAt: null,
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      arr.push(created);
      return { ...created, usageCount: 0 };
    },

    async countMediaUsageReferences(assetKey) {
      return countMediaRefs(assetKey);
    },

    async listGalleryAlbums() {
      return [...cms.albums];
    },
    async findGalleryAlbumById(albumId) {
      return cms.albums.find((a) => a.id === albumId) ?? null;
    },
    async upsertGalleryAlbum(input) {
      const now = new Date();
      if (input.albumId) {
        const idx = cms.albums.findIndex((a) => a.id === input.albumId);
        const existing = idx >= 0 ? cms.albums[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating gallery album.',
          });
        }
        const updated: GalleryAlbumEntity = {
          ...existing,
          slug: input.slug,
          title: input.title,
          description: input.description,
          coverMediaAssetKey: input.coverMediaAssetKey,
          status: input.status,
          displayOrder: input.displayOrder,
          updatedAt: now,
          version: existing.version + 1,
        };
        cms.albums[idx] = updated;
        return updated;
      }
      const created: GalleryAlbumEntity = {
        id: nextUuid(),
        slug: input.slug,
        title: input.title,
        description: input.description,
        coverMediaAssetKey: input.coverMediaAssetKey,
        status: input.status,
        displayOrder: input.displayOrder,
        items: [],
        updatedAt: now,
        version: 1,
      };
      cms.albums.push(created);
      return created;
    },

    async replaceGalleryAlbumItems(albumId, items) {
      const idx = cms.albums.findIndex((a) => a.id === albumId);
      if (idx === -1) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Gallery album not found.',
        });
      }
      const mapped = items.map((it, order) => ({
        id: nextUuid(),
        albumId,
        mediaAssetKey: it.mediaAssetKey,
        caption: it.caption,
        altText: it.altText,
        displayOrder: it.displayOrder ?? order,
      }));
      cms.albums[idx] = { ...cms.albums[idx]!, items: mapped };
      return mapped;
    },

    async listCmsHealthArticles() {
      return [...cms.articles];
    },
    async findCmsHealthArticleById(id) {
      return cms.articles.find((a) => a.id === id) ?? null;
    },
    async upsertCmsHealthArticle(input) {
      const now = new Date();
      if (input.articleId) {
        const idx = cms.articles.findIndex((a) => a.id === input.articleId);
        const existing = idx >= 0 ? cms.articles[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating health article.',
          });
        }
        const updated: CmsHealthArticleEntity = {
          ...existing,
          ...input,
          id: existing.id,
          updatedAt: now,
          version: existing.version + 1,
        };
        cms.articles[idx] = updated;
        return updated;
      }
      const created: CmsHealthArticleEntity = {
        ...input,
        id: nextUuid(),
        updatedAt: now,
        version: 1,
      };
      cms.articles.push(created);
      return created;
    },

    async listCmsAnnouncements() {
      return [...cms.announcements];
    },
    async findCmsAnnouncementById(id) {
      return cms.announcements.find((a) => a.id === id) ?? null;
    },
    async upsertCmsAnnouncement(input) {
      const now = new Date();
      if (input.announcementId) {
        const idx = cms.announcements.findIndex((a) => a.id === input.announcementId);
        const existing = idx >= 0 ? cms.announcements[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating announcement.',
          });
        }
        const updated: HospitalAnnouncementEntity = {
          ...existing,
          ...input,
          id: existing.id,
          updatedAt: now,
          version: existing.version + 1,
        };
        cms.announcements[idx] = updated;
        return updated;
      }
      const created: HospitalAnnouncementEntity = {
        ...input,
        id: nextUuid(),
        updatedAt: now,
        version: 1,
      };
      cms.announcements.push(created);
      return created;
    },

    async listCmsFaqs() {
      return [...cms.faqs];
    },
    async findCmsFaqById(id) {
      return cms.faqs.find((f) => f.id === id) ?? null;
    },
    async upsertCmsFaq(input) {
      const now = new Date();
      if (input.faqId) {
        const idx = cms.faqs.findIndex((f) => f.id === input.faqId);
        const existing = idx >= 0 ? cms.faqs[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating FAQ.',
          });
        }
        const updated: CmsFaqEntity = {
          ...existing,
          ...input,
          id: existing.id,
          updatedAt: now,
          version: existing.version + 1,
        };
        cms.faqs[idx] = updated;
        return updated;
      }
      const created: CmsFaqEntity = {
        ...input,
        id: nextUuid(),
        updatedAt: now,
        version: 1,
      };
      cms.faqs.push(created);
      return created;
    },

    async listCmsPatientExperiences() {
      return [...cms.experiences];
    },
    async findCmsPatientExperienceById(id) {
      return cms.experiences.find((e) => e.id === id) ?? null;
    },
    async upsertCmsPatientExperience(input) {
      const now = new Date();
      if (input.experienceId) {
        const idx = cms.experiences.findIndex((e) => e.id === input.experienceId);
        const existing = idx >= 0 ? cms.experiences[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating experience.',
          });
        }
        const updated: CmsPatientExperienceEntity = {
          ...existing,
          ...input,
          id: existing.id,
          updatedAt: now,
          version: existing.version + 1,
        };
        cms.experiences[idx] = updated;
        return updated;
      }
      const created: CmsPatientExperienceEntity = {
        ...input,
        id: nextUuid(),
        updatedAt: now,
        version: 1,
      };
      cms.experiences.push(created);
      return created;
    },

    async listCmsCareerOpenings() {
      return [...cms.careers];
    },
    async findCmsCareerOpeningById(id) {
      return cms.careers.find((c) => c.id === id) ?? null;
    },
    async upsertCmsCareerOpening(input) {
      const now = new Date();
      if (input.careerId) {
        const idx = cms.careers.findIndex((c) => c.id === input.careerId);
        const existing = idx >= 0 ? cms.careers[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating career opening.',
          });
        }
        const updated: CmsCareerOpeningEntity = {
          ...existing,
          ...input,
          id: existing.id,
          updatedAt: now,
          version: existing.version + 1,
        };
        cms.careers[idx] = updated;
        return updated;
      }
      const created: CmsCareerOpeningEntity = {
        ...input,
        id: nextUuid(),
        updatedAt: now,
        version: 1,
      };
      cms.careers.push(created);
      return created;
    },

    async listCmsLegalDocuments() {
      return cms.legalDocuments.map((d) => ({
        ...d,
        acknowledgedPatientCount: s.privacyAcknowledgements.filter(
          (ack) => ack.legalDocumentVersionId === d.legalDocumentVersionId,
        ).length,
      }));
    },
    async findCmsLegalDocumentById(id) {
      return (await this.listCmsLegalDocuments()).find((d) => d.id === id) ?? null;
    },
    async createCmsLegalDocumentVersion(input) {
      const now = new Date();
      const legalVer: LegalDocumentVersionEntity = {
        id: nextUuid(),
        documentType:
          (input.documentType === 'terms-and-conditions' ||
          input.documentType === 'accessibility'
            ? input.documentType
            : 'privacy-policy') as LegalDocumentVersionEntity['documentType'],
        versionTag: input.versionTag,
        approvalStatus: 'draft',
        contentChecksum: input.contentChecksum,
        effectiveAt: null,
        approvedAt: null,
        createdAt: now,
      };
      s.legalVersions.push(legalVer);
      const created: CmsLegalDocumentEntity = {
        id: nextUuid(),
        legalDocumentVersionId: legalVer.id,
        documentType: input.documentType,
        versionTag: input.versionTag,
        title: input.title,
        subtitle: input.subtitle,
        sections: [...input.sections],
        legalReviewStatus: 'draft',
        reviewedByStaffId: null,
        approvedByStaffId: null,
        effectiveAt: null,
        status: 'DRAFT',
        acknowledgedPatientCount: 0,
        updatedAt: now,
        version: 1,
      };
      cms.legalDocuments.push(created);
      return created;
    },

    async updateCmsLegalDocument(input) {
      const idx = cms.legalDocuments.findIndex((d) => d.id === input.legalId);
      const existing = idx >= 0 ? cms.legalDocuments[idx] : undefined;
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating legal document.',
        });
      }
      const updated: CmsLegalDocumentEntity = {
        ...existing,
        ...(input.title ? { title: input.title } : {}),
        ...(input.subtitle ? { subtitle: input.subtitle } : {}),
        ...(input.sections ? { sections: [...input.sections] } : {}),
        legalReviewStatus: input.legalReviewStatus,
        reviewedByStaffId: input.reviewedByStaffId,
        approvedByStaffId: input.approvedByStaffId,
        effectiveAt: input.effectiveAt,
        status: input.status,
        updatedAt: new Date(),
        version: existing.version + 1,
      };
      cms.legalDocuments[idx] = updated;
      const vIdx = s.legalVersions.findIndex(
        (v) => v.id === existing.legalDocumentVersionId,
      );
      if (vIdx >= 0) {
        s.legalVersions[vIdx] = {
          ...s.legalVersions[vIdx]!,
          approvalStatus:
            input.status === 'PUBLISHED' && input.legalReviewStatus === 'approved'
              ? 'approved'
              : input.legalReviewStatus === 'rejected'
                ? 'rejected'
                : input.legalReviewStatus === 'pending_review'
                  ? 'pending_review'
                  : 'draft',
          effectiveAt: input.effectiveAt,
          approvedAt: input.status === 'PUBLISHED' ? new Date() : null,
        };
      }
      return (await this.findCmsLegalDocumentById(updated.id))!;
    },

    async listCmsSeoMetadata() {
      return [...cms.seoMetadata];
    },
    async upsertCmsSeoMetadata(input) {
      const now = new Date();
      if (input.seoId) {
        const idx = cms.seoMetadata.findIndex((sItem) => sItem.id === input.seoId);
        const existing = idx >= 0 ? cms.seoMetadata[idx] : undefined;
        if (!existing || existing.version !== input.expectedVersion) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            internalMessage: 'Optimistic lock failure updating SEO record.',
          });
        }
        const updated: CmsSeoMetadataEntity = {
          ...existing,
          ...input,
          id: existing.id,
          updatedAt: now,
          version: existing.version + 1,
        };
        cms.seoMetadata[idx] = updated;
        return updated;
      }
      const created: CmsSeoMetadataEntity = {
        ...input,
        id: nextUuid(),
        updatedAt: now,
        version: 1,
      };
      cms.seoMetadata.push(created);
      return created;
    },

    async listCmsRedirects() {
      return [...cms.redirects];
    },
    async createCmsRedirect(input) {
      const created: CmsRedirectEntity = {
        id: nextUuid(),
        ...input,
        isActive: true,
        createdAt: new Date(),
      };
      cms.redirects.push(created);
      return created;
    },
    async toggleCmsRedirect(redirectId, isActive) {
      const idx = cms.redirects.findIndex((r) => r.id === redirectId);
      if (idx === -1) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Redirect rule not found.',
        });
      }
      const updated = { ...cms.redirects[idx]!, isActive };
      cms.redirects[idx] = updated;
      return updated;
    },
  };
}
