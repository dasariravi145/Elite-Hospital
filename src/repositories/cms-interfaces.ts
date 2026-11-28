import type {
  CmsApprovalDecision,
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
  ContentLifecycleStatus,
  ExtendedManagedMediaAssetEntity,
  GalleryAlbumEntity,
  GalleryAlbumItemEntity,
  HospitalAnnouncementEntity,
  HospitalFacilityEntity,
  HospitalFactEntity,
  StructuredContentBlock,
} from '@/domain/admin/cms-types';
import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';
import type {
  EmploymentType,
  FaqCategorySlug,
  HealthArticleTopicCategory,
  JobVacancyActiveStatus,
  LegalDocumentSection,
} from '@/types/public-pages';

export interface CmsContentRepository {
  listContentPages(): Promise<ReadonlyArray<CmsContentPageEntity>>;
  findContentPageById(id: string): Promise<CmsContentPageEntity | null>;
  findContentPageByKey(pageKey: string): Promise<CmsContentPageEntity | null>;
  upsertContentPageDraft(input: {
    readonly pageId?: string;
    readonly expectedVersion?: number;
    readonly pageKey: string;
    readonly slug: string;
    readonly title: LocalizedText;
    readonly summary: LocalizedText | null;
    readonly requiresClinicalReview: boolean;
    readonly translationStatus: 'complete' | 'missing_te' | 'pending_review';
    readonly draftBlocks: ReadonlyArray<StructuredContentBlock>;
    readonly draftPayload: Readonly<Record<string, unknown>>;
    readonly editedByStaffId: string;
    readonly knowledgeEligible: boolean;
    readonly nextStatus?: ContentLifecycleStatus;
  }): Promise<CmsContentPageEntity>;

  updateContentPageLifecycle(input: {
    readonly pageId: string;
    readonly expectedVersion: number;
    readonly status: ContentLifecycleStatus;
    readonly clinicalReviewStatus?: 'not_required' | 'pending' | 'approved' | 'rejected';
    readonly clinicalReviewedByStaffId?: string | null;
    readonly clinicalReviewedAt?: Date | null;
    readonly translationStatus?: 'complete' | 'missing_te' | 'pending_review';
    readonly publishedBlocks?: ReadonlyArray<StructuredContentBlock> | null;
    readonly publishedPayload?: Readonly<Record<string, unknown>> | null;
    readonly scheduledPublishAt?: Date | null;
    readonly publishedAt?: Date | null;
    readonly reverificationDueAt?: Date | null;
    readonly lastApprovedByStaffId?: string | null;
  }): Promise<CmsContentPageEntity>;

  appendRevision(input: {
    readonly entityType: string;
    readonly entityId: string;
    readonly revisionNumber: number;
    readonly authorStaffId: string | null;
    readonly changeSummary: string;
    readonly snapshotPayload: Readonly<Record<string, unknown>>;
    readonly reviewStatus: string;
    readonly publicationStatus: ContentLifecycleStatus;
  }): Promise<CmsContentRevisionEntity>;

  listRevisionsForEntity(
    entityType: string,
    entityId?: string,
  ): Promise<ReadonlyArray<CmsContentRevisionEntity>>;

  findRevisionById(revisionId: string): Promise<CmsContentRevisionEntity | null>;

  recordApprovalDecision(input: {
    readonly entityType: string;
    readonly entityId: string;
    readonly revisionNumber: number;
    readonly approvalKind: CmsContentApprovalEntity['approvalKind'];
    readonly reviewerStaffId: string;
    readonly decision: CmsApprovalDecision;
    readonly reviewNotes: string | null;
    readonly reverificationDueAt: Date | null;
  }): Promise<CmsContentApprovalEntity>;

  listApprovalsForEntity(
    entityType: string,
    entityId?: string,
  ): Promise<ReadonlyArray<CmsContentApprovalEntity>>;

  listHospitalFacts(): Promise<ReadonlyArray<HospitalFactEntity>>;
  findHospitalFactById(id: string): Promise<HospitalFactEntity | null>;
  upsertHospitalFact(input: {
    readonly factId?: string;
    readonly expectedVersion?: number;
    readonly factKey: string;
    readonly category: HospitalFactEntity['category'];
    readonly label: LocalizedText;
    readonly value: LocalizedText;
    readonly sourceReference: string;
    readonly isPubliclyVisible: boolean;
  }): Promise<HospitalFactEntity>;
  verifyHospitalFact(input: {
    readonly factId: string;
    readonly expectedVersion: number;
    readonly verificationStatus: VerificationStatus;
    readonly verifiedByStaffId: string;
    readonly verifiedAt: Date;
    readonly reverificationDueAt: Date | null;
    readonly isPubliclyVisible: boolean;
  }): Promise<HospitalFactEntity>;

  listCmsTreatments(): Promise<ReadonlyArray<CmsTreatmentEntity>>;
  findCmsTreatmentById(id: string): Promise<CmsTreatmentEntity | null>;
  upsertCmsTreatment(input: {
    readonly treatmentId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly name: LocalizedText;
    readonly summary: LocalizedText;
    readonly consultationInfo: LocalizedText | null;
    readonly relatedSpecialitySlugs: ReadonlyArray<SpecialitySlug>;
    readonly relatedConsultantIds: ReadonlyArray<string>;
    readonly illustrativeMediaAssetKey: string | null;
    readonly faqs: CmsTreatmentEntity['faqs'];
    readonly seoTitle: LocalizedText | null;
    readonly seoDescription: LocalizedText | null;
    readonly status?: ContentLifecycleStatus;
  }): Promise<CmsTreatmentEntity>;
  reviewOrPublishCmsTreatment(input: {
    readonly treatmentId: string;
    readonly expectedVersion: number;
    readonly clinicalReviewStatus?: CmsTreatmentEntity['clinicalReviewStatus'];
    readonly reviewedByStaffId?: string | null;
    readonly lastReviewedAt?: Date | null;
    readonly reverificationDueAt?: Date | null;
    readonly status?: ContentLifecycleStatus;
  }): Promise<CmsTreatmentEntity>;

  listCmsFacilities(): Promise<ReadonlyArray<HospitalFacilityEntity>>;
  findCmsFacilityById(id: string): Promise<HospitalFacilityEntity | null>;
  upsertCmsFacility(input: {
    readonly facilityId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly category: HospitalFacilityEntity['category'];
    readonly name: LocalizedText;
    readonly description: LocalizedText;
    readonly mediaAssetKey: string | null;
    readonly displayOrder: number;
    readonly verificationStatus?: VerificationStatus;
    readonly verifiedByStaffId?: string | null;
    readonly status?: ContentLifecycleStatus;
  }): Promise<HospitalFacilityEntity>;

  listExtendedMediaAssets(params?: {
    readonly category?: string;
    readonly includeArchived?: boolean;
  }): Promise<ReadonlyArray<ExtendedManagedMediaAssetEntity>>;
  findExtendedMediaAssetById(
    assetId: string,
  ): Promise<ExtendedManagedMediaAssetEntity | null>;
  findMediaByChecksum(
    sha256Checksum: string,
  ): Promise<ExtendedManagedMediaAssetEntity | null>;
  upsertExtendedMediaAsset(input: {
    readonly assetId?: string;
    readonly expectedVersion?: number;
    readonly assetKey: string;
    readonly objectKey: string | null;
    readonly category: string;
    readonly mimeType: string;
    readonly byteSize: number;
    readonly width: number;
    readonly height: number;
    readonly altEn: string;
    readonly altTe: string;
    readonly captionEn: string | null;
    readonly captionTe: string | null;
    readonly provenance: string;
    readonly consentApproved: boolean;
    readonly publicationEligible: boolean;
    readonly isIdentifiablePatientPresent: boolean;
    readonly storageProviderStatus: 'storage_unavailable' | 'approved_registry' | 'uploaded';
    readonly sha256Checksum: string | null;
    readonly createdByStaffId: string;
    readonly archivedAt?: Date | null;
  }): Promise<ExtendedManagedMediaAssetEntity>;
  countMediaUsageReferences(assetKey: string): Promise<number>;

  listGalleryAlbums(): Promise<ReadonlyArray<GalleryAlbumEntity>>;
  findGalleryAlbumById(albumId: string): Promise<GalleryAlbumEntity | null>;
  upsertGalleryAlbum(input: {
    readonly albumId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly title: LocalizedText;
    readonly description: LocalizedText | null;
    readonly coverMediaAssetKey: string | null;
    readonly status: ContentLifecycleStatus;
    readonly displayOrder: number;
  }): Promise<GalleryAlbumEntity>;
  replaceGalleryAlbumItems(
    albumId: string,
    items: ReadonlyArray<Omit<GalleryAlbumItemEntity, 'id' | 'albumId'>>,
  ): Promise<ReadonlyArray<GalleryAlbumItemEntity>>;

  listCmsHealthArticles(): Promise<ReadonlyArray<CmsHealthArticleEntity>>;
  findCmsHealthArticleById(id: string): Promise<CmsHealthArticleEntity | null>;
  upsertCmsHealthArticle(input: {
    readonly articleId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly title: LocalizedText;
    readonly summary: LocalizedText;
    readonly topicCategory: HealthArticleTopicCategory;
    readonly sections: CmsHealthArticleEntity['sections'];
    readonly relatedSpecialitySlugs: ReadonlyArray<SpecialitySlug>;
    readonly relatedTreatmentSlugs: ReadonlyArray<string>;
    readonly featuredMediaAssetKey: string | null;
    readonly authorDisplayName: string | null;
    readonly authorRole: string | null;
    readonly medicalReviewerStaffId: string | null;
    readonly medicalReviewerPublicName: string | null;
    readonly sourceReferences: ReadonlyArray<string>;
    readonly clinicalReviewStatus: CmsHealthArticleEntity['clinicalReviewStatus'];
    readonly clinicalReviewedAt: Date | null;
    readonly reverificationDueAt: Date | null;
    readonly status: ContentLifecycleStatus;
    readonly scheduledPublishAt: Date | null;
    readonly publishedAt: Date | null;
    readonly seoTitle: LocalizedText | null;
    readonly seoDescription: LocalizedText | null;
    readonly estimatedReadingMinutes: number;
  }): Promise<CmsHealthArticleEntity>;

  listCmsAnnouncements(): Promise<ReadonlyArray<HospitalAnnouncementEntity>>;
  findCmsAnnouncementById(id: string): Promise<HospitalAnnouncementEntity | null>;
  upsertCmsAnnouncement(input: {
    readonly announcementId?: string;
    readonly expectedVersion?: number;
    readonly title: LocalizedText;
    readonly message: LocalizedText;
    readonly category: HospitalAnnouncementEntity['category'];
    readonly applicablePages: ReadonlyArray<string>;
    readonly startsAt: Date;
    readonly expiresAt: Date | null;
    readonly priority: number;
    readonly status: ContentLifecycleStatus;
  }): Promise<HospitalAnnouncementEntity>;

  listCmsFaqs(): Promise<ReadonlyArray<CmsFaqEntity>>;
  findCmsFaqById(id: string): Promise<CmsFaqEntity | null>;
  upsertCmsFaq(input: {
    readonly faqId?: string;
    readonly expectedVersion?: number;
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
  }): Promise<CmsFaqEntity>;

  listCmsPatientExperiences(): Promise<ReadonlyArray<CmsPatientExperienceEntity>>;
  findCmsPatientExperienceById(id: string): Promise<CmsPatientExperienceEntity | null>;
  upsertCmsPatientExperience(input: {
    readonly experienceId?: string;
    readonly expectedVersion?: number;
    readonly displayNameOrInitials: string;
    readonly excerpt: LocalizedText;
    readonly sourceLabel: string;
    readonly originalReviewDateIso: string | null;
    readonly consentApproved: boolean;
    readonly isSnapshotMetricOnly: boolean;
    readonly verificationStatus: VerificationStatus;
    readonly displayOrder: number;
    readonly status: ContentLifecycleStatus;
  }): Promise<CmsPatientExperienceEntity>;

  listCmsCareerOpenings(): Promise<ReadonlyArray<CmsCareerOpeningEntity>>;
  findCmsCareerOpeningById(id: string): Promise<CmsCareerOpeningEntity | null>;
  upsertCmsCareerOpening(input: {
    readonly careerId?: string;
    readonly expectedVersion?: number;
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
  }): Promise<CmsCareerOpeningEntity>;

  listCmsLegalDocuments(): Promise<ReadonlyArray<CmsLegalDocumentEntity>>;
  findCmsLegalDocumentById(id: string): Promise<CmsLegalDocumentEntity | null>;
  createCmsLegalDocumentVersion(input: {
    readonly documentType: CmsLegalDocumentEntity['documentType'];
    readonly versionTag: string;
    readonly contentChecksum: string;
    readonly title: LocalizedText;
    readonly subtitle: LocalizedText;
    readonly sections: ReadonlyArray<LegalDocumentSection>;
  }): Promise<CmsLegalDocumentEntity>;
  updateCmsLegalDocument(input: {
    readonly legalId: string;
    readonly expectedVersion: number;
    readonly title?: LocalizedText;
    readonly subtitle?: LocalizedText;
    readonly sections?: ReadonlyArray<LegalDocumentSection>;
    readonly legalReviewStatus: CmsLegalDocumentEntity['legalReviewStatus'];
    readonly reviewedByStaffId: string | null;
    readonly approvedByStaffId: string | null;
    readonly effectiveAt: Date | null;
    readonly status: ContentLifecycleStatus;
  }): Promise<CmsLegalDocumentEntity>;

  listCmsSeoMetadata(): Promise<ReadonlyArray<CmsSeoMetadataEntity>>;
  upsertCmsSeoMetadata(input: {
    readonly seoId?: string;
    readonly expectedVersion?: number;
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
  }): Promise<CmsSeoMetadataEntity>;

  listCmsRedirects(): Promise<ReadonlyArray<CmsRedirectEntity>>;
  createCmsRedirect(input: {
    readonly sourcePath: string;
    readonly destinationPath: string;
    readonly statusCode: 301 | 302;
    readonly createdByStaffId: string;
  }): Promise<CmsRedirectEntity>;
  toggleCmsRedirect(redirectId: string, isActive: boolean): Promise<CmsRedirectEntity>;
}
