import type {
  CmsApprovalDecision,
  CmsCareerOpeningEntity,
  CmsContentApprovalEntity,
  CmsContentPageEntity,
  CmsContentRevisionEntity,
  CmsFaqEntity,
  CmsHealthArticleEntity,
  CmsLegalDocumentEntity,
  CmsOverviewDashboardMetricsDTO,
  CmsPatientExperienceEntity,
  CmsRedirectEntity,
  CmsSeoMetadataEntity,
  CmsTreatmentEntity,
  ContentLifecycleStatus,
  ExtendedManagedMediaAssetEntity,
  GalleryAlbumEntity,
  GalleryAlbumItemEntity,
  HospitalAnnouncementEntity,
  HospitalFacilityEntity,
  HospitalFactEntity,
  KnowledgeSourceDocumentMetadata,
  StructuredContentBlock,
} from '@/domain/admin/cms-types';
import {
  ApiClientError,
  type ClientRequestOptions,
} from '@/lib/api/client-contracts';
import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';
import type {
  EmploymentType,
  FaqCategorySlug,
  HealthArticleTopicCategory,
  JobVacancyActiveStatus,
  LegalDocumentSection,
} from '@/types/public-pages';
import { adminFetch } from './admin-client-contracts';

export type AdminCmsResult<T> =
  | { readonly ok: true; readonly data: T; readonly correlationId?: string }
  | { readonly ok: false; readonly error: ApiClientError };

async function cmsFetchResult<T>(
  url: string,
  init: RequestInit,
  options?: ClientRequestOptions,
): Promise<AdminCmsResult<T>> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const res = await adminFetch<T>(url, { ...init, headers }, options);
    return {
      ok: true,
      data: res.data,
      correlationId: res.correlationId,
    };
  } catch (err) {
    const apiErr =
      err instanceof ApiClientError
        ? err
        : new ApiClientError({
            code: 'INTERNAL_ERROR',
            message: 'Unable to complete CMS request right now.',
            httpStatus: 0,
          });
    return { ok: false, error: apiErr };
  }
}

export async function fetchCmsOverview(options?: ClientRequestOptions) {
  return cmsFetchResult<CmsOverviewDashboardMetricsDTO>(
    '/api/v1/admin/cms/overview',
    { method: 'GET' },
    options,
  );
}

export async function fetchCmsPages(options?: ClientRequestOptions) {
  return cmsFetchResult<{ readonly items: ReadonlyArray<CmsContentPageEntity> }>(
    '/api/v1/admin/cms/pages',
    { method: 'GET' },
    options,
  );
}

export async function fetchCmsPageDetail(
  pageId: string,
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<{
    readonly page: CmsContentPageEntity;
    readonly revisions: ReadonlyArray<CmsContentRevisionEntity>;
    readonly approvals: ReadonlyArray<CmsContentApprovalEntity>;
  }>(`/api/v1/admin/cms/pages/${encodeURIComponent(pageId)}`, { method: 'GET' }, options);
}

export async function saveCmsPageDraft(
  payload: {
    readonly pageId?: string;
    readonly expectedVersion?: number;
    readonly pageKey: string;
    readonly slug: string;
    readonly title: LocalizedText;
    readonly summary?: LocalizedText | null;
    readonly requiresClinicalReview?: boolean;
    readonly draftBlocks: ReadonlyArray<StructuredContentBlock>;
    readonly draftPayload?: Readonly<Record<string, unknown>>;
    readonly changeSummary: string;
    readonly knowledgeEligible?: boolean;
    readonly submitForReview?: boolean;
  },
  options?: ClientRequestOptions,
) {
  const url = payload.pageId
    ? `/api/v1/admin/cms/pages/${encodeURIComponent(payload.pageId)}`
    : '/api/v1/admin/cms/pages';
  return cmsFetchResult<{
    readonly page: CmsContentPageEntity;
    readonly revision: CmsContentRevisionEntity;
  }>(
    url,
    { method: payload.pageId ? 'PATCH' : 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function reviewCmsPage(
  pageId: string,
  payload: {
    readonly expectedVersion: number;
    readonly approvalKind: 'editorial' | 'clinical' | 'translation';
    readonly decision: CmsApprovalDecision;
    readonly reviewNotes?: string | null;
    readonly reverificationDueAtIso?: string | null;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<CmsContentPageEntity>(
    `/api/v1/admin/cms/pages/${encodeURIComponent(pageId)}/review`,
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function publishOrScheduleCmsPage(
  pageId: string,
  payload: {
    readonly expectedVersion: number;
    readonly action: 'PUBLISH' | 'SCHEDULE' | 'UNPUBLISH' | 'ARCHIVE';
    readonly scheduledPublishAtIso?: string | null;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<CmsContentPageEntity>(
    `/api/v1/admin/cms/pages/${encodeURIComponent(pageId)}/publish`,
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function restoreCmsPageRevision(
  pageId: string,
  payload: {
    readonly expectedVersion: number;
    readonly revisionId: string;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<{
    readonly page: CmsContentPageEntity;
    readonly revision: CmsContentRevisionEntity;
  }>(
    `/api/v1/admin/cms/pages/${encodeURIComponent(pageId)}/restore`,
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function fetchCmsFacts(options?: ClientRequestOptions) {
  return cmsFetchResult<{ readonly items: ReadonlyArray<HospitalFactEntity> }>(
    '/api/v1/admin/cms/facts',
    { method: 'GET' },
    options,
  );
}

export async function mutateCmsFact(
  payload:
    | {
        readonly mode: 'save';
        readonly factId?: string;
        readonly expectedVersion?: number;
        readonly factKey: string;
        readonly category: HospitalFactEntity['category'];
        readonly label: LocalizedText;
        readonly value: LocalizedText;
        readonly sourceReference: string;
        readonly isPubliclyVisible: boolean;
      }
    | {
        readonly mode: 'verify';
        readonly factId: string;
        readonly expectedVersion: number;
        readonly verificationStatus: VerificationStatus;
        readonly reverificationDueAtIso?: string | null;
        readonly isPubliclyVisible: boolean;
      },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<HospitalFactEntity>(
    '/api/v1/admin/cms/facts',
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function fetchCmsTreatments(options?: ClientRequestOptions) {
  return cmsFetchResult<{ readonly items: ReadonlyArray<CmsTreatmentEntity> }>(
    '/api/v1/admin/cms/treatments',
    { method: 'GET' },
    options,
  );
}

export async function mutateCmsTreatment(
  payload:
    | {
        readonly mode: 'save';
        readonly treatmentId?: string;
        readonly expectedVersion?: number;
        readonly slug: string;
        readonly name: LocalizedText;
        readonly summary: LocalizedText;
        readonly consultationInfo?: LocalizedText | null;
        readonly relatedSpecialitySlugs?: ReadonlyArray<SpecialitySlug>;
        readonly relatedConsultantIds?: ReadonlyArray<string>;
        readonly illustrativeMediaAssetKey?: string | null;
        readonly seoTitle?: LocalizedText | null;
        readonly seoDescription?: LocalizedText | null;
      }
    | {
        readonly mode: 'lifecycle';
        readonly treatmentId: string;
        readonly expectedVersion: number;
        readonly action: 'CLINICAL_APPROVE' | 'CLINICAL_REJECT' | 'PUBLISH' | 'UNPUBLISH';
        readonly reverificationDueAtIso?: string | null;
      },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<CmsTreatmentEntity>(
    '/api/v1/admin/cms/treatments',
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function fetchCmsFacilities(options?: ClientRequestOptions) {
  return cmsFetchResult<{ readonly items: ReadonlyArray<HospitalFacilityEntity> }>(
    '/api/v1/admin/cms/facilities',
    { method: 'GET' },
    options,
  );
}

export async function saveCmsFacility(
  payload: {
    readonly facilityId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly category: HospitalFacilityEntity['category'];
    readonly name: LocalizedText;
    readonly description: LocalizedText;
    readonly mediaAssetKey?: string | null;
    readonly displayOrder?: number;
    readonly publish?: boolean;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<HospitalFacilityEntity>(
    '/api/v1/admin/cms/facilities',
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function fetchCmsMediaAssets(options?: ClientRequestOptions) {
  return cmsFetchResult<{ readonly items: ReadonlyArray<ExtendedManagedMediaAssetEntity> }>(
    '/api/v1/admin/cms/media',
    { method: 'GET' },
    options,
  );
}

export async function registerCmsMediaAsset(
  payload: {
    readonly assetId?: string;
    readonly expectedVersion?: number;
    readonly assetKey: string;
    readonly category: string;
    readonly mimeType: string;
    readonly byteSize: number;
    readonly width: number;
    readonly height: number;
    readonly altEn: string;
    readonly altTe: string;
    readonly captionEn?: string | null;
    readonly captionTe?: string | null;
    readonly provenance: string;
    readonly consentApproved: boolean;
    readonly publicationEligible: boolean;
    readonly isIdentifiablePatientPresent: boolean;
    readonly sha256Checksum?: string | null;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<{
    readonly asset: ExtendedManagedMediaAssetEntity;
    readonly uploadContract: {
      readonly storageConfigured: boolean;
      readonly storageProviderStatus: 'configured' | 'storage_unavailable';
      readonly safeObjectKey: string;
      readonly publicUrlPreview: string | null;
      readonly statusMessage: string;
    };
  }>('/api/v1/admin/cms/media', { method: 'POST', body: JSON.stringify(payload) }, options);
}

export async function archiveCmsMediaAsset(
  assetId: string,
  expectedVersion: number,
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<ExtendedManagedMediaAssetEntity>(
    `/api/v1/admin/cms/media/${encodeURIComponent(assetId)}`,
    { method: 'DELETE', body: JSON.stringify({ expectedVersion }) },
    options,
  );
}

export async function fetchCmsGalleryAlbums(options?: ClientRequestOptions) {
  return cmsFetchResult<{ readonly items: ReadonlyArray<GalleryAlbumEntity> }>(
    '/api/v1/admin/cms/gallery',
    { method: 'GET' },
    options,
  );
}

export async function saveCmsGalleryAlbum(
  payload: {
    readonly albumId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly title: LocalizedText;
    readonly description?: LocalizedText | null;
    readonly coverMediaAssetKey?: string | null;
    readonly status: ContentLifecycleStatus;
    readonly displayOrder?: number;
    readonly items?: ReadonlyArray<Omit<GalleryAlbumItemEntity, 'id' | 'albumId'>>;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<GalleryAlbumEntity>(
    '/api/v1/admin/cms/gallery',
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function fetchCmsHealthArticles(options?: ClientRequestOptions) {
  return cmsFetchResult<{ readonly items: ReadonlyArray<CmsHealthArticleEntity> }>(
    '/api/v1/admin/cms/health-library',
    { method: 'GET' },
    options,
  );
}

export async function saveCmsHealthArticle(
  payload: {
    readonly articleId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly title: LocalizedText;
    readonly summary: LocalizedText;
    readonly topicCategory: HealthArticleTopicCategory;
    readonly sections: CmsHealthArticleEntity['sections'];
    readonly relatedSpecialitySlugs?: ReadonlyArray<SpecialitySlug>;
    readonly relatedTreatmentSlugs?: ReadonlyArray<string>;
    readonly featuredMediaAssetKey?: string | null;
    readonly authorDisplayName?: string | null;
    readonly authorRole?: string | null;
    readonly sourceReferences?: ReadonlyArray<string>;
    readonly estimatedReadingMinutes?: number;
    readonly submitForClinicalReview?: boolean;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<CmsHealthArticleEntity>(
    '/api/v1/admin/cms/health-library',
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function actOnCmsHealthArticle(
  articleId: string,
  payload:
    | {
        readonly mode: 'clinical_review';
        readonly expectedVersion: number;
        readonly decision: 'approve' | 'reject';
        readonly reviewerPublicName?: string | null;
        readonly reverificationDueAtIso?: string | null;
      }
    | {
        readonly mode: 'lifecycle';
        readonly expectedVersion: number;
        readonly action: 'PUBLISH' | 'UNPUBLISH' | 'ARCHIVE';
      },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<CmsHealthArticleEntity>(
    `/api/v1/admin/cms/health-library/${encodeURIComponent(articleId)}`,
    { method: 'PATCH', body: JSON.stringify(payload) },
    options,
  );
}

export async function fetchCmsAnnouncements(options?: ClientRequestOptions) {
  return cmsFetchResult<{ readonly items: ReadonlyArray<HospitalAnnouncementEntity> }>(
    '/api/v1/admin/cms/announcements',
    { method: 'GET' },
    options,
  );
}

export async function saveCmsAnnouncement(
  payload: {
    readonly announcementId?: string;
    readonly expectedVersion?: number;
    readonly title: LocalizedText;
    readonly message: LocalizedText;
    readonly category: HospitalAnnouncementEntity['category'];
    readonly applicablePages: ReadonlyArray<string>;
    readonly startsAtIso: string;
    readonly expiresAtIso?: string | null;
    readonly priority?: number;
    readonly publish?: boolean;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<HospitalAnnouncementEntity>(
    '/api/v1/admin/cms/announcements',
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function fetchCmsFaqs(options?: ClientRequestOptions) {
  return cmsFetchResult<{ readonly items: ReadonlyArray<CmsFaqEntity> }>(
    '/api/v1/admin/cms/faqs',
    { method: 'GET' },
    options,
  );
}

export async function saveCmsFaq(
  payload: {
    readonly faqId?: string;
    readonly expectedVersion?: number;
    readonly categorySlug: FaqCategorySlug;
    readonly relatedPagePath: string;
    readonly question: LocalizedText;
    readonly answer: LocalizedText;
    readonly displayOrder?: number;
    readonly clinicalReviewRequired: boolean;
    readonly knowledgeEligible?: boolean;
    readonly approveClinically?: boolean;
    readonly publish?: boolean;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<CmsFaqEntity>(
    '/api/v1/admin/cms/faqs',
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function fetchCmsPatientExperiences(options?: ClientRequestOptions) {
  return cmsFetchResult<{ readonly items: ReadonlyArray<CmsPatientExperienceEntity> }>(
    '/api/v1/admin/cms/reviews',
    { method: 'GET' },
    options,
  );
}

export async function saveCmsPatientExperience(
  payload: {
    readonly experienceId?: string;
    readonly expectedVersion?: number;
    readonly displayNameOrInitials: string;
    readonly excerpt: LocalizedText;
    readonly sourceLabel: string;
    readonly originalReviewDateIso?: string | null;
    readonly consentApproved: boolean;
    readonly isSnapshotMetricOnly: boolean;
    readonly verificationStatus: VerificationStatus;
    readonly displayOrder?: number;
    readonly status: ContentLifecycleStatus;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<CmsPatientExperienceEntity>(
    '/api/v1/admin/cms/reviews',
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function fetchCmsCareerOpenings(options?: ClientRequestOptions) {
  return cmsFetchResult<{ readonly items: ReadonlyArray<CmsCareerOpeningEntity> }>(
    '/api/v1/admin/cms/careers',
    { method: 'GET' },
    options,
  );
}

export async function saveCmsCareerOpening(
  payload: {
    readonly careerId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly title: LocalizedText;
    readonly department: LocalizedText;
    readonly employmentType: EmploymentType;
    readonly location: LocalizedText;
    readonly description: LocalizedText;
    readonly qualificationRequirements: ReadonlyArray<LocalizedText>;
    readonly experienceRequirements?: LocalizedText | null;
    readonly applicationInstructions: LocalizedText;
    readonly opensAtIso?: string | null;
    readonly closesAtIso?: string | null;
    readonly vacancyStatus: JobVacancyActiveStatus;
    readonly status: ContentLifecycleStatus;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<CmsCareerOpeningEntity>(
    '/api/v1/admin/cms/careers',
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function fetchCmsLegalDocuments(options?: ClientRequestOptions) {
  return cmsFetchResult<{ readonly items: ReadonlyArray<CmsLegalDocumentEntity> }>(
    '/api/v1/admin/cms/legal',
    { method: 'GET' },
    options,
  );
}

export async function createCmsLegalVersion(
  payload: {
    readonly documentType: CmsLegalDocumentEntity['documentType'];
    readonly versionTag: string;
    readonly title: LocalizedText;
    readonly subtitle: LocalizedText;
    readonly sections: ReadonlyArray<LegalDocumentSection>;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<CmsLegalDocumentEntity>(
    '/api/v1/admin/cms/legal',
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}

export async function actOnCmsLegalVersion(
  payload: {
    readonly legalId: string;
    readonly expectedVersion: number;
    readonly action: 'SUBMIT' | 'LEGAL_APPROVE' | 'LEGAL_REJECT' | 'PUBLISH' | 'UNPUBLISH';
    readonly effectiveAtIso?: string | null;
  },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<CmsLegalDocumentEntity>(
    '/api/v1/admin/cms/legal',
    { method: 'PATCH', body: JSON.stringify(payload) },
    options,
  );
}

export async function fetchCmsSeoAndRedirects(options?: ClientRequestOptions) {
  return cmsFetchResult<{
    readonly seoRecords: ReadonlyArray<CmsSeoMetadataEntity>;
    readonly redirects: ReadonlyArray<CmsRedirectEntity>;
    readonly knowledgeSources: ReadonlyArray<KnowledgeSourceDocumentMetadata>;
  }>('/api/v1/admin/cms/seo', { method: 'GET' }, options);
}

export async function saveCmsSeoOrRedirect(
  payload:
    | {
        readonly mode: 'seo';
        readonly seoId?: string;
        readonly expectedVersion?: number;
        readonly routePath: string;
        readonly pageTitle: LocalizedText;
        readonly metaDescription: LocalizedText;
        readonly canonicalUrl?: string | null;
        readonly indexable: boolean;
        readonly includeInSitemap: boolean;
        readonly status: ContentLifecycleStatus;
      }
    | {
        readonly mode: 'redirect';
        readonly sourcePath: string;
        readonly destinationPath: string;
        readonly statusCode: 301 | 302;
      },
  options?: ClientRequestOptions,
) {
  return cmsFetchResult<CmsSeoMetadataEntity | CmsRedirectEntity>(
    '/api/v1/admin/cms/seo',
    { method: 'POST', body: JSON.stringify(payload) },
    options,
  );
}
