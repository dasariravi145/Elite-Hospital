import type { ManagedMediaAssetEntity } from '@/domain/admin/consultant-types';
import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';
import type {
  EmploymentType,
  FaqCategorySlug,
  HealthArticleTopicCategory,
  JobVacancyActiveStatus,
  LegalDocumentSection,
  LegalDocumentType,
} from '@/types/public-pages';

export const CONTENT_LIFECYCLE_STATUSES = [
  'DRAFT',
  'PENDING_REVIEW',
  'CHANGES_REQUESTED',
  'APPROVED',
  'SCHEDULED',
  'PUBLISHED',
  'UNPUBLISHED',
  'ARCHIVED',
] as const;

export type ContentLifecycleStatus = (typeof CONTENT_LIFECYCLE_STATUSES)[number];

export const CMS_APPROVAL_DECISIONS = [
  'APPROVE',
  'REJECT',
  'CHANGES_REQUESTED',
] as const;

export type CmsApprovalDecision = (typeof CMS_APPROVAL_DECISIONS)[number];

export const CMS_BLOCK_TYPES = [
  'heading',
  'paragraph',
  'rich_text',
  'image',
  'image_gallery',
  'info_card',
  'feature_list',
  'hospital_stats',
  'faq_reference',
  'consultation_cta',
  'contact_section',
  'notice',
  'related_content',
] as const;

export type CmsBlockType = (typeof CMS_BLOCK_TYPES)[number];

export interface StructuredContentBlock {
  readonly id: string;
  readonly type: CmsBlockType;
  readonly order: number;
  readonly isVisible: boolean;
  readonly title?: LocalizedText;
  readonly body?: LocalizedText;
  readonly items?: ReadonlyArray<LocalizedText>;
  readonly mediaAssetKey?: string | null;
  readonly galleryAlbumId?: string | null;
  readonly linkHref?: string | null;
  readonly linkLabel?: LocalizedText;
  readonly faqCategory?: FaqCategorySlug;
  readonly noticeTone?: 'info' | 'clinical_caution' | 'operational';
}

export const CMS_PAGE_KEYS = [
  'homepage',
  'about',
  'treatments',
  'facilities',
  'patient-guide',
  'insurance',
  'health-checkups',
  'contact',
  'navigation',
] as const;

export type CmsPageKey = (typeof CMS_PAGE_KEYS)[number];

export interface CmsContentPageEntity {
  readonly id: string;
  readonly pageKey: string;
  readonly slug: string;
  readonly title: LocalizedText;
  readonly summary: LocalizedText | null;
  readonly status: ContentLifecycleStatus;
  readonly requiresClinicalReview: boolean;
  readonly clinicalReviewStatus: 'not_required' | 'pending' | 'approved' | 'rejected';
  readonly clinicalReviewedByStaffId: string | null;
  readonly clinicalReviewedAt: Date | null;
  readonly translationStatus: 'complete' | 'missing_te' | 'pending_review';
  readonly draftBlocks: ReadonlyArray<StructuredContentBlock>;
  readonly publishedBlocks: ReadonlyArray<StructuredContentBlock> | null;
  readonly draftPayload: Readonly<Record<string, unknown>>;
  readonly publishedPayload: Readonly<Record<string, unknown>> | null;
  readonly scheduledPublishAt: Date | null;
  readonly publishedAt: Date | null;
  readonly reverificationDueAt: Date | null;
  readonly lastEditedByStaffId: string | null;
  readonly lastApprovedByStaffId: string | null;
  readonly currentRevisionNumber: number;
  readonly knowledgeEligible: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface CmsContentRevisionEntity {
  readonly id: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly revisionNumber: number;
  readonly authorStaffId: string | null;
  readonly changeSummary: string;
  readonly snapshotPayload: Readonly<Record<string, unknown>>;
  readonly reviewStatus: string;
  readonly publicationStatus: ContentLifecycleStatus;
  readonly createdAt: Date;
}

export interface CmsContentApprovalEntity {
  readonly id: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly revisionNumber: number;
  readonly approvalKind:
    | 'editorial'
    | 'clinical'
    | 'legal'
    | 'translation'
    | 'hospital_fact'
    | 'media_permission';
  readonly reviewerStaffId: string;
  readonly decision: CmsApprovalDecision;
  readonly reviewNotes: string | null;
  readonly reverificationDueAt: Date | null;
  readonly createdAt: Date;
}

export interface HospitalFactEntity {
  readonly id: string;
  readonly factKey: string;
  readonly category:
    | 'identity'
    | 'address'
    | 'contact'
    | 'capacity'
    | 'facilities'
    | 'opd_timings'
    | 'emergency_boundary';
  readonly label: LocalizedText;
  readonly value: LocalizedText;
  readonly sourceReference: string;
  readonly verificationStatus: VerificationStatus;
  readonly verifiedByStaffId: string | null;
  readonly verifiedAt: Date | null;
  readonly reverificationDueAt: Date | null;
  readonly isPubliclyVisible: boolean;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface CmsTreatmentEntity {
  readonly id: string;
  readonly slug: string;
  readonly name: LocalizedText;
  readonly summary: LocalizedText;
  readonly consultationInfo: LocalizedText | null;
  readonly relatedSpecialitySlugs: ReadonlyArray<SpecialitySlug>;
  readonly relatedConsultantIds: ReadonlyArray<string>;
  readonly illustrativeMediaAssetKey: string | null;
  readonly faqs: ReadonlyArray<{
    readonly id: string;
    readonly question: LocalizedText;
    readonly answer: LocalizedText;
  }>;
  readonly clinicalReviewStatus: 'pending' | 'approved' | 'rejected';
  readonly reviewedByStaffId: string | null;
  readonly lastReviewedAt: Date | null;
  readonly reverificationDueAt: Date | null;
  readonly status: ContentLifecycleStatus;
  readonly seoTitle: LocalizedText | null;
  readonly seoDescription: LocalizedText | null;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface HospitalFacilityEntity {
  readonly id: string;
  readonly slug: string;
  readonly category:
    | 'wards'
    | 'waiting_area'
    | 'reception_entrance'
    | 'icu'
    | 'diagnostics_xray'
    | 'pharmacy'
    | 'other_verified';
  readonly name: LocalizedText;
  readonly description: LocalizedText;
  readonly mediaAssetKey: string | null;
  readonly displayOrder: number;
  readonly verificationStatus: VerificationStatus;
  readonly verifiedByStaffId: string | null;
  readonly status: ContentLifecycleStatus;
  readonly updatedAt: Date;
  readonly version: number;
}

export const CMS_MEDIA_CATEGORIES = [
  'hospital_exterior',
  'hospital_interior',
  'reception',
  'waiting_area',
  'wards',
  'verified_facilities',
  'consultant_portrait',
  'health_article_illustration',
  'brand_asset',
  'approved_general_illustration',
] as const;

export type CmsMediaCategory = (typeof CMS_MEDIA_CATEGORIES)[number];

export interface ExtendedManagedMediaAssetEntity extends ManagedMediaAssetEntity {
  readonly sha256Checksum?: string | null;
  readonly captionEn?: string | null;
  readonly captionTe?: string | null;
  readonly archivedAt?: Date | null;
  readonly isIdentifiablePatientPresent?: boolean;
  readonly usageCount?: number;
}

export interface GalleryAlbumEntity {
  readonly id: string;
  readonly slug: string;
  readonly title: LocalizedText;
  readonly description: LocalizedText | null;
  readonly coverMediaAssetKey: string | null;
  readonly status: ContentLifecycleStatus;
  readonly displayOrder: number;
  readonly items: ReadonlyArray<GalleryAlbumItemEntity>;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface GalleryAlbumItemEntity {
  readonly id: string;
  readonly albumId: string;
  readonly mediaAssetKey: string;
  readonly caption: LocalizedText | null;
  readonly altText: LocalizedText;
  readonly displayOrder: number;
}

export interface CmsHealthArticleEntity {
  readonly id: string;
  readonly slug: string;
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly topicCategory: HealthArticleTopicCategory;
  readonly sections: ReadonlyArray<{
    readonly id: string;
    readonly heading: LocalizedText;
    readonly paragraphs: ReadonlyArray<LocalizedText>;
  }>;
  readonly relatedSpecialitySlugs: ReadonlyArray<SpecialitySlug>;
  readonly relatedTreatmentSlugs: ReadonlyArray<string>;
  readonly featuredMediaAssetKey: string | null;
  readonly authorDisplayName: string | null;
  readonly authorRole: string | null;
  readonly medicalReviewerStaffId: string | null;
  readonly medicalReviewerPublicName: string | null;
  readonly sourceReferences: ReadonlyArray<string>;
  readonly clinicalReviewStatus: 'draft' | 'pending_review' | 'approved' | 'rejected';
  readonly clinicalReviewedAt: Date | null;
  readonly reverificationDueAt: Date | null;
  readonly status: ContentLifecycleStatus;
  readonly scheduledPublishAt: Date | null;
  readonly publishedAt: Date | null;
  readonly seoTitle: LocalizedText | null;
  readonly seoDescription: LocalizedText | null;
  readonly estimatedReadingMinutes: number;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface HospitalAnnouncementEntity {
  readonly id: string;
  readonly title: LocalizedText;
  readonly message: LocalizedText;
  readonly category:
    | 'opd_schedule_update'
    | 'holiday_notice'
    | 'consultant_notice'
    | 'hospital_event'
    | 'health_camp'
    | 'operational_change'
    | 'general_notice';
  readonly applicablePages: ReadonlyArray<string>;
  readonly startsAt: Date;
  readonly expiresAt: Date | null;
  readonly priority: number;
  readonly status: ContentLifecycleStatus;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface CmsFaqEntity {
  readonly id: string;
  readonly categorySlug: FaqCategorySlug;
  readonly relatedPagePath: string;
  readonly question: LocalizedText;
  readonly answer: LocalizedText;
  readonly displayOrder: number;
  readonly clinicalReviewRequired: boolean;
  readonly clinicalReviewApproved: boolean;
  readonly reviewedByStaffId: string | null;
  readonly lastReviewedAt: Date | null;
  readonly knowledgeEligible: boolean;
  readonly status: ContentLifecycleStatus;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface CmsPatientExperienceEntity {
  readonly id: string;
  readonly displayNameOrInitials: string;
  readonly excerpt: LocalizedText;
  readonly sourceLabel: string;
  readonly originalReviewDateIso: string | null;
  readonly consentApproved: boolean;
  readonly isSnapshotMetricOnly: boolean;
  readonly verificationStatus: VerificationStatus;
  readonly displayOrder: number;
  readonly status: ContentLifecycleStatus;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface CmsCareerOpeningEntity {
  readonly id: string;
  readonly slug: string;
  readonly title: LocalizedText;
  readonly department: LocalizedText;
  readonly employmentType: EmploymentType;
  readonly location: LocalizedText;
  readonly description: LocalizedText;
  readonly qualificationRequirements: ReadonlyArray<LocalizedText>;
  readonly experienceRequirements: LocalizedText | null;
  readonly applicationInstructions: LocalizedText;
  readonly opensAtIso: string | null;
  readonly closesAtIso: string | null;
  readonly vacancyStatus: JobVacancyActiveStatus;
  readonly status: ContentLifecycleStatus;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface CmsLegalDocumentEntity {
  readonly id: string;
  readonly legalDocumentVersionId: string;
  readonly documentType:
    | LegalDocumentType
    | 'appointment-request-terms'
    | 'communication-preferences'
    | 'cookie-information'
    | 'medical-disclaimer';
  readonly versionTag: string;
  readonly title: LocalizedText;
  readonly subtitle: LocalizedText;
  readonly sections: ReadonlyArray<LegalDocumentSection>;
  readonly legalReviewStatus: 'draft' | 'pending_review' | 'approved' | 'rejected';
  readonly reviewedByStaffId: string | null;
  readonly approvedByStaffId: string | null;
  readonly effectiveAt: Date | null;
  readonly status: ContentLifecycleStatus;
  readonly acknowledgedPatientCount: number;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface CmsSeoMetadataEntity {
  readonly id: string;
  readonly routePath: string;
  readonly pageTitle: LocalizedText;
  readonly metaDescription: LocalizedText;
  readonly canonicalUrl: string | null;
  readonly ogTitle: LocalizedText | null;
  readonly ogDescription: LocalizedText | null;
  readonly ogImageAssetKey: string | null;
  readonly indexable: boolean;
  readonly includeInSitemap: boolean;
  readonly structuredDataConfig: Readonly<Record<string, unknown>> | null;
  readonly status: ContentLifecycleStatus;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface CmsRedirectEntity {
  readonly id: string;
  readonly sourcePath: string;
  readonly destinationPath: string;
  readonly statusCode: 301 | 302;
  readonly isActive: boolean;
  readonly createdByStaffId: string | null;
  readonly createdAt: Date;
}

export interface CmsOverviewDashboardMetricsDTO {
  readonly publishedPages: number;
  readonly draftItems: number;
  readonly awaitingEditorialReview: number;
  readonly awaitingClinicalReview: number;
  readonly awaitingLegalReview: number;
  readonly scheduledPublications: number;
  readonly publishedHealthArticles: number;
  readonly approvedMediaAssets: number;
  readonly pendingTranslationReviews: number;
  readonly reverificationDueCount: number;
  readonly storageProviderStatus: 'configured' | 'storage_unavailable';
  readonly scheduledPublicationWorkerActive: boolean;
  readonly recentlyUpdated: ReadonlyArray<{
    readonly entityType: string;
    readonly entityId: string;
    readonly label: string;
    readonly status: string;
    readonly updatedAtIso: string;
  }>;
}

export interface KnowledgeSourceDocumentMetadata {
  readonly sourceIdentifier: string;
  readonly contentType: string;
  readonly contentRevision: number;
  readonly locale: Locale;
  readonly publicUrl: string;
  readonly publicationStatus: ContentLifecycleStatus;
  readonly verificationStatus: VerificationStatus;
  readonly lastUpdatedAtIso: string;
  readonly contentChecksum: string;
  readonly knowledgeEligible: boolean;
}
