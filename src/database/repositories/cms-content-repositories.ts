import 'server-only';
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import {
  cmsCareerOpenings,
  cmsContentApprovals,
  cmsContentPages,
  cmsContentRevisions,
  cmsFaqs,
  cmsGalleryAlbumItems,
  cmsGalleryAlbums,
  cmsHealthArticles,
  cmsHospitalAnnouncements,
  cmsHospitalFacilities,
  cmsHospitalFacts,
  cmsLegalDocuments,
  cmsPatientExperiences,
  cmsRedirects,
  cmsSeoMetadata,
  cmsTreatments,
  legalDocumentVersions,
  managedMediaAssets,
  privacyAcknowledgements,
} from '@/database/schema';
import type { DrizzleQueryRunner } from './hospital-content-repositories';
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
import { DomainError } from '@/domain/errors';
import type { CmsContentRepository } from '@/repositories/cms-interfaces';
import type { VerificationStatus } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';
import type {
  EmploymentType,
  FaqCategorySlug,
  HealthArticleTopicCategory,
  JobVacancyActiveStatus,
  LegalDocumentSection,
} from '@/types/public-pages';

function mapPageRow(
  row: typeof cmsContentPages.$inferSelect,
): CmsContentPageEntity {
  return {
    id: row.id,
    pageKey: row.pageKey,
    slug: row.slug,
    title: { en: row.titleEn, te: row.titleTe },
    summary:
      row.summaryEn && row.summaryTe
        ? { en: row.summaryEn, te: row.summaryTe }
        : null,
    status: row.status,
    requiresClinicalReview: row.requiresClinicalReview,
    clinicalReviewStatus:
      row.clinicalReviewStatus as CmsContentPageEntity['clinicalReviewStatus'],
    clinicalReviewedByStaffId: row.clinicalReviewedByStaffId,
    clinicalReviewedAt: row.clinicalReviewedAt,
    translationStatus:
      row.translationStatus as CmsContentPageEntity['translationStatus'],
    draftBlocks: (row.draftBlocksJson ?? []) as StructuredContentBlock[],
    publishedBlocks: row.publishedBlocksJson
      ? (row.publishedBlocksJson as StructuredContentBlock[])
      : null,
    draftPayload: row.draftPayloadJson ?? {},
    publishedPayload: row.publishedPayloadJson ?? null,
    scheduledPublishAt: row.scheduledPublishAt,
    publishedAt: row.publishedAt,
    reverificationDueAt: row.reverificationDueAt,
    lastEditedByStaffId: row.lastEditedByStaffId,
    lastApprovedByStaffId: row.lastApprovedByStaffId,
    currentRevisionNumber: row.currentRevisionNumber,
    knowledgeEligible: row.knowledgeEligible,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    version: row.version,
  };
}

function mapMediaRow(
  row: typeof managedMediaAssets.$inferSelect,
  usageCount?: number,
): ExtendedManagedMediaAssetEntity {
  return {
    id: row.id,
    assetKey: row.assetKey,
    objectKey: row.objectKey,
    category: row.category,
    mimeType: row.mimeType,
    byteSize: row.byteSize,
    width: row.width,
    height: row.height,
    altEn: row.altEn,
    altTe: row.altTe,
    captionEn: row.captionEn,
    captionTe: row.captionTe,
    provenance: row.provenance,
    consentApproved: row.consentApproved,
    publicationEligible: row.publicationEligible,
    isIdentifiablePatientPresent: row.isIdentifiablePatientPresent,
    storageProviderStatus:
      (row.storageProviderStatus as ExtendedManagedMediaAssetEntity['storageProviderStatus']) ??
      'storage_unavailable',
    sha256Checksum: row.sha256Checksum,
    archivedAt: row.archivedAt,
    usageCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    version: row.version,
  };
}

export class DrizzleCmsContentRepository implements CmsContentRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  async listContentPages() {
    const rows = await this.db
      .select()
      .from(cmsContentPages)
      .orderBy(asc(cmsContentPages.pageKey));
    return rows.map(mapPageRow);
  }

  async findContentPageById(id: string) {
    const rows = await this.db
      .select()
      .from(cmsContentPages)
      .where(eq(cmsContentPages.id, id))
      .limit(1);
    return rows[0] ? mapPageRow(rows[0]) : null;
  }

  async findContentPageByKey(pageKey: string) {
    const rows = await this.db
      .select()
      .from(cmsContentPages)
      .where(eq(cmsContentPages.pageKey, pageKey))
      .limit(1);
    return rows[0] ? mapPageRow(rows[0]) : null;
  }

  async upsertContentPageDraft(input: {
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
  }) {
    const now = new Date();
    if (input.pageId) {
      const existing = await this.findContentPageById(input.pageId);
      if (!existing || existing.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating content page.',
        });
      }
      const nextRevision = existing.currentRevisionNumber + 1;
      const [updated] = await this.db
        .update(cmsContentPages)
        .set({
          slug: input.slug,
          titleEn: input.title.en,
          titleTe: input.title.te,
          summaryEn: input.summary?.en ?? null,
          summaryTe: input.summary?.te ?? null,
          requiresClinicalReview: input.requiresClinicalReview,
          clinicalReviewStatus: input.requiresClinicalReview
            ? 'pending'
            : 'not_required',
          translationStatus: input.translationStatus,
          draftBlocksJson: [...input.draftBlocks],
          draftPayloadJson: { ...input.draftPayload },
          lastEditedByStaffId: input.editedByStaffId,
          currentRevisionNumber: nextRevision,
          knowledgeEligible: input.knowledgeEligible,
          status: input.nextStatus ?? (existing.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT'),
          updatedAt: now,
          version: existing.version + 1,
        })
        .where(
          and(
            eq(cmsContentPages.id, input.pageId),
            eq(cmsContentPages.version, input.expectedVersion!),
          ),
        )
        .returning();
      if (!updated) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Concurrent modification saving page draft.',
        });
      }
      return mapPageRow(updated);
    }

    const [inserted] = await this.db
      .insert(cmsContentPages)
      .values({
        pageKey: input.pageKey,
        slug: input.slug,
        titleEn: input.title.en,
        titleTe: input.title.te,
        summaryEn: input.summary?.en ?? null,
        summaryTe: input.summary?.te ?? null,
        status: input.nextStatus ?? 'DRAFT',
        requiresClinicalReview: input.requiresClinicalReview,
        clinicalReviewStatus: input.requiresClinicalReview
          ? 'pending'
          : 'not_required',
        translationStatus: input.translationStatus,
        draftBlocksJson: [...input.draftBlocks],
        draftPayloadJson: { ...input.draftPayload },
        lastEditedByStaffId: input.editedByStaffId,
        currentRevisionNumber: 1,
        knowledgeEligible: input.knowledgeEligible,
      })
      .returning();

    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed inserting CMS content page.',
      });
    }
    return mapPageRow(inserted);
  }

  async updateContentPageLifecycle(input: {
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
  }) {
    const [updated] = await this.db
      .update(cmsContentPages)
      .set({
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
              publishedBlocksJson: input.publishedBlocks
                ? [...input.publishedBlocks]
                : null,
            }
          : {}),
        ...(input.publishedPayload !== undefined
          ? {
              publishedPayloadJson: input.publishedPayload
                ? { ...input.publishedPayload }
                : null,
            }
          : {}),
        ...(input.scheduledPublishAt !== undefined
          ? { scheduledPublishAt: input.scheduledPublishAt }
          : {}),
        ...(input.publishedAt !== undefined
          ? { publishedAt: input.publishedAt }
          : {}),
        ...(input.reverificationDueAt !== undefined
          ? { reverificationDueAt: input.reverificationDueAt }
          : {}),
        ...(input.lastApprovedByStaffId !== undefined
          ? { lastApprovedByStaffId: input.lastApprovedByStaffId }
          : {}),
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(cmsContentPages.id, input.pageId),
          eq(cmsContentPages.version, input.expectedVersion),
        ),
      )
      .returning();

    if (!updated) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Optimistic lock failure updating CMS page lifecycle.',
      });
    }
    return mapPageRow(updated);
  }

  async appendRevision(input: {
    readonly entityType: string;
    readonly entityId: string;
    readonly revisionNumber: number;
    readonly authorStaffId: string | null;
    readonly changeSummary: string;
    readonly snapshotPayload: Readonly<Record<string, unknown>>;
    readonly reviewStatus: string;
    readonly publicationStatus: ContentLifecycleStatus;
  }): Promise<CmsContentRevisionEntity> {
    const [inserted] = await this.db
      .insert(cmsContentRevisions)
      .values({
        entityType: input.entityType,
        entityId: input.entityId,
        revisionNumber: input.revisionNumber,
        authorStaffId: input.authorStaffId,
        changeSummary: input.changeSummary,
        snapshotPayloadJson: { ...input.snapshotPayload },
        reviewStatus: input.reviewStatus,
        publicationStatus: input.publicationStatus,
      })
      .returning();
    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed appending immutable content revision.',
      });
    }
    return {
      id: inserted.id,
      entityType: inserted.entityType,
      entityId: inserted.entityId,
      revisionNumber: inserted.revisionNumber,
      authorStaffId: inserted.authorStaffId,
      changeSummary: inserted.changeSummary,
      snapshotPayload: inserted.snapshotPayloadJson,
      reviewStatus: inserted.reviewStatus,
      publicationStatus: inserted.publicationStatus,
      createdAt: inserted.createdAt,
    };
  }

  async listRevisionsForEntity(entityType: string, entityId?: string) {
    const conds = [eq(cmsContentRevisions.entityType, entityType)];
    if (entityId) conds.push(eq(cmsContentRevisions.entityId, entityId));
    const rows = await this.db
      .select()
      .from(cmsContentRevisions)
      .where(and(...conds))
      .orderBy(desc(cmsContentRevisions.revisionNumber))
      .limit(100);
    return rows.map((r) => ({
      id: r.id,
      entityType: r.entityType,
      entityId: r.entityId,
      revisionNumber: r.revisionNumber,
      authorStaffId: r.authorStaffId,
      changeSummary: r.changeSummary,
      snapshotPayload: r.snapshotPayloadJson,
      reviewStatus: r.reviewStatus,
      publicationStatus: r.publicationStatus,
      createdAt: r.createdAt,
    }));
  }

  async findRevisionById(revisionId: string) {
    const rows = await this.db
      .select()
      .from(cmsContentRevisions)
      .where(eq(cmsContentRevisions.id, revisionId))
      .limit(1);
    const r = rows[0];
    if (!r) return null;
    return {
      id: r.id,
      entityType: r.entityType,
      entityId: r.entityId,
      revisionNumber: r.revisionNumber,
      authorStaffId: r.authorStaffId,
      changeSummary: r.changeSummary,
      snapshotPayload: r.snapshotPayloadJson,
      reviewStatus: r.reviewStatus,
      publicationStatus: r.publicationStatus,
      createdAt: r.createdAt,
    };
  }

  async recordApprovalDecision(input: {
    readonly entityType: string;
    readonly entityId: string;
    readonly revisionNumber: number;
    readonly approvalKind: CmsContentApprovalEntity['approvalKind'];
    readonly reviewerStaffId: string;
    readonly decision: CmsApprovalDecision;
    readonly reviewNotes: string | null;
    readonly reverificationDueAt: Date | null;
  }): Promise<CmsContentApprovalEntity> {
    const [inserted] = await this.db
      .insert(cmsContentApprovals)
      .values(input)
      .returning();
    if (!inserted) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed recording approval decision.',
      });
    }
    return {
      id: inserted.id,
      entityType: inserted.entityType,
      entityId: inserted.entityId,
      revisionNumber: inserted.revisionNumber,
      approvalKind: inserted.approvalKind as CmsContentApprovalEntity['approvalKind'],
      reviewerStaffId: inserted.reviewerStaffId,
      decision: inserted.decision,
      reviewNotes: inserted.reviewNotes,
      reverificationDueAt: inserted.reverificationDueAt,
      createdAt: inserted.createdAt,
    };
  }

  async listApprovalsForEntity(entityType: string, entityId?: string) {
    const conds = [eq(cmsContentApprovals.entityType, entityType)];
    if (entityId) conds.push(eq(cmsContentApprovals.entityId, entityId));
    const rows = await this.db
      .select()
      .from(cmsContentApprovals)
      .where(and(...conds))
      .orderBy(desc(cmsContentApprovals.createdAt))
      .limit(100);
    return rows.map((r) => ({
      id: r.id,
      entityType: r.entityType,
      entityId: r.entityId,
      revisionNumber: r.revisionNumber,
      approvalKind: r.approvalKind as CmsContentApprovalEntity['approvalKind'],
      reviewerStaffId: r.reviewerStaffId,
      decision: r.decision,
      reviewNotes: r.reviewNotes,
      reverificationDueAt: r.reverificationDueAt,
      createdAt: r.createdAt,
    }));
  }

  async listHospitalFacts(): Promise<ReadonlyArray<HospitalFactEntity>> {
    const rows = await this.db
      .select()
      .from(cmsHospitalFacts)
      .orderBy(asc(cmsHospitalFacts.category), asc(cmsHospitalFacts.factKey));
    return rows.map((r) => ({
      id: r.id,
      factKey: r.factKey,
      category: r.category as HospitalFactEntity['category'],
      label: { en: r.labelEn, te: r.labelTe },
      value: { en: r.valueEn, te: r.valueTe },
      sourceReference: r.sourceReference,
      verificationStatus: r.verificationStatus,
      verifiedByStaffId: r.verifiedByStaffId,
      verifiedAt: r.verifiedAt,
      reverificationDueAt: r.reverificationDueAt,
      isPubliclyVisible: r.isPubliclyVisible,
      updatedAt: r.updatedAt,
      version: r.version,
    }));
  }

  async findHospitalFactById(id: string) {
    const all = await this.listHospitalFacts();
    return all.find((f) => f.id === id) ?? null;
  }

  async upsertHospitalFact(input: {
    readonly factId?: string;
    readonly expectedVersion?: number;
    readonly factKey: string;
    readonly category: HospitalFactEntity['category'];
    readonly label: LocalizedText;
    readonly value: LocalizedText;
    readonly sourceReference: string;
    readonly isPubliclyVisible: boolean;
  }) {
    if (input.factId) {
      const [updated] = await this.db
        .update(cmsHospitalFacts)
        .set({
          category: input.category,
          labelEn: input.label.en,
          labelTe: input.label.te,
          valueEn: input.value.en,
          valueTe: input.value.te,
          sourceReference: input.sourceReference,
          verificationStatus: 'pending_review',
          isPubliclyVisible: input.isPubliclyVisible,
          updatedAt: new Date(),
          version: (input.expectedVersion ?? 1) + 1,
        })
        .where(
          and(
            eq(cmsHospitalFacts.id, input.factId),
            eq(cmsHospitalFacts.version, input.expectedVersion ?? 1),
          ),
        )
        .returning();
      if (!updated) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating hospital fact.',
        });
      }
      return (await this.findHospitalFactById(updated.id))!;
    }
    const [inserted] = await this.db
      .insert(cmsHospitalFacts)
      .values({
        factKey: input.factKey,
        category: input.category,
        labelEn: input.label.en,
        labelTe: input.label.te,
        valueEn: input.value.en,
        valueTe: input.value.te,
        sourceReference: input.sourceReference,
        verificationStatus: 'provisional',
        isPubliclyVisible: input.isPubliclyVisible,
      })
      .returning();
    return (await this.findHospitalFactById(inserted!.id))!;
  }

  async verifyHospitalFact(input: {
    readonly factId: string;
    readonly expectedVersion: number;
    readonly verificationStatus: VerificationStatus;
    readonly verifiedByStaffId: string;
    readonly verifiedAt: Date;
    readonly reverificationDueAt: Date | null;
    readonly isPubliclyVisible: boolean;
  }) {
    const [updated] = await this.db
      .update(cmsHospitalFacts)
      .set({
        verificationStatus: input.verificationStatus,
        verifiedByStaffId: input.verifiedByStaffId,
        verifiedAt: input.verifiedAt,
        reverificationDueAt: input.reverificationDueAt,
        isPubliclyVisible: input.isPubliclyVisible,
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(cmsHospitalFacts.id, input.factId),
          eq(cmsHospitalFacts.version, input.expectedVersion),
        ),
      )
      .returning();
    if (!updated) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Optimistic lock failure verifying hospital fact.',
      });
    }
    return (await this.findHospitalFactById(updated.id))!;
  }

  async listCmsTreatments(): Promise<ReadonlyArray<CmsTreatmentEntity>> {
    const rows = await this.db
      .select()
      .from(cmsTreatments)
      .orderBy(asc(cmsTreatments.slug));
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: { en: r.nameEn, te: r.nameTe },
      summary: { en: r.summaryEn, te: r.summaryTe },
      consultationInfo:
        r.consultationInfoEn && r.consultationInfoTe
          ? { en: r.consultationInfoEn, te: r.consultationInfoTe }
          : null,
      relatedSpecialitySlugs: r.relatedSpecialitySlugsJson ?? [],
      relatedConsultantIds: r.relatedConsultantIdsJson ?? [],
      illustrativeMediaAssetKey: r.illustrativeMediaAssetKey,
      faqs: r.faqsJson ?? [],
      clinicalReviewStatus:
        r.clinicalReviewStatus as CmsTreatmentEntity['clinicalReviewStatus'],
      reviewedByStaffId: r.reviewedByStaffId,
      lastReviewedAt: r.lastReviewedAt,
      reverificationDueAt: r.reverificationDueAt,
      status: r.status,
      seoTitle:
        r.seoTitleEn && r.seoTitleTe
          ? { en: r.seoTitleEn, te: r.seoTitleTe }
          : null,
      seoDescription:
        r.seoDescriptionEn && r.seoDescriptionTe
          ? { en: r.seoDescriptionEn, te: r.seoDescriptionTe }
          : null,
      updatedAt: r.updatedAt,
      version: r.version,
    }));
  }

  async findCmsTreatmentById(id: string) {
    const all = await this.listCmsTreatments();
    return all.find((t) => t.id === id) ?? null;
  }

  async upsertCmsTreatment(input: {
    readonly treatmentId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly name: LocalizedText;
    readonly summary: LocalizedText;
    readonly consultationInfo: LocalizedText | null;
    readonly relatedSpecialitySlugs: CmsTreatmentEntity['relatedSpecialitySlugs'];
    readonly relatedConsultantIds: ReadonlyArray<string>;
    readonly illustrativeMediaAssetKey: string | null;
    readonly faqs: CmsTreatmentEntity['faqs'];
    readonly seoTitle: LocalizedText | null;
    readonly seoDescription: LocalizedText | null;
    readonly status?: ContentLifecycleStatus;
  }) {
    if (input.treatmentId) {
      const [updated] = await this.db
        .update(cmsTreatments)
        .set({
          slug: input.slug,
          nameEn: input.name.en,
          nameTe: input.name.te,
          summaryEn: input.summary.en,
          summaryTe: input.summary.te,
          consultationInfoEn: input.consultationInfo?.en ?? null,
          consultationInfoTe: input.consultationInfo?.te ?? null,
          relatedSpecialitySlugsJson: [...input.relatedSpecialitySlugs],
          relatedConsultantIdsJson: [...input.relatedConsultantIds],
          illustrativeMediaAssetKey: input.illustrativeMediaAssetKey,
          faqsJson: [...input.faqs],
          seoTitleEn: input.seoTitle?.en ?? null,
          seoTitleTe: input.seoTitle?.te ?? null,
          seoDescriptionEn: input.seoDescription?.en ?? null,
          seoDescriptionTe: input.seoDescription?.te ?? null,
          clinicalReviewStatus: 'pending',
          ...(input.status ? { status: input.status } : {}),
          updatedAt: new Date(),
          version: (input.expectedVersion ?? 1) + 1,
        })
        .where(
          and(
            eq(cmsTreatments.id, input.treatmentId),
            eq(cmsTreatments.version, input.expectedVersion ?? 1),
          ),
        )
        .returning();
      if (!updated) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating treatment.',
        });
      }
      return (await this.findCmsTreatmentById(updated.id))!;
    }
    const [inserted] = await this.db
      .insert(cmsTreatments)
      .values({
        slug: input.slug,
        nameEn: input.name.en,
        nameTe: input.name.te,
        summaryEn: input.summary.en,
        summaryTe: input.summary.te,
        consultationInfoEn: input.consultationInfo?.en ?? null,
        consultationInfoTe: input.consultationInfo?.te ?? null,
        relatedSpecialitySlugsJson: [...input.relatedSpecialitySlugs],
        relatedConsultantIdsJson: [...input.relatedConsultantIds],
        illustrativeMediaAssetKey: input.illustrativeMediaAssetKey,
        faqsJson: [...input.faqs],
        seoTitleEn: input.seoTitle?.en ?? null,
        seoTitleTe: input.seoTitle?.te ?? null,
        seoDescriptionEn: input.seoDescription?.en ?? null,
        seoDescriptionTe: input.seoDescription?.te ?? null,
        status: input.status ?? 'DRAFT',
      })
      .returning();
    return (await this.findCmsTreatmentById(inserted!.id))!;
  }

  async reviewOrPublishCmsTreatment(input: {
    readonly treatmentId: string;
    readonly expectedVersion: number;
    readonly clinicalReviewStatus?: CmsTreatmentEntity['clinicalReviewStatus'];
    readonly reviewedByStaffId?: string | null;
    readonly lastReviewedAt?: Date | null;
    readonly reverificationDueAt?: Date | null;
    readonly status?: ContentLifecycleStatus;
  }) {
    const [updated] = await this.db
      .update(cmsTreatments)
      .set({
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
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(cmsTreatments.id, input.treatmentId),
          eq(cmsTreatments.version, input.expectedVersion),
        ),
      )
      .returning();
    if (!updated) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Optimistic lock failure updating treatment status.',
      });
    }
    return (await this.findCmsTreatmentById(updated.id))!;
  }

  async listCmsFacilities(): Promise<ReadonlyArray<HospitalFacilityEntity>> {
    const rows = await this.db
      .select()
      .from(cmsHospitalFacilities)
      .orderBy(asc(cmsHospitalFacilities.displayOrder));
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      category: r.category as HospitalFacilityEntity['category'],
      name: { en: r.nameEn, te: r.nameTe },
      description: { en: r.descriptionEn, te: r.descriptionTe },
      mediaAssetKey: r.mediaAssetKey,
      displayOrder: r.displayOrder,
      verificationStatus: r.verificationStatus,
      verifiedByStaffId: r.verifiedByStaffId,
      status: r.status,
      updatedAt: r.updatedAt,
      version: r.version,
    }));
  }

  async findCmsFacilityById(id: string) {
    const all = await this.listCmsFacilities();
    return all.find((f) => f.id === id) ?? null;
  }

  async upsertCmsFacility(input: {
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
  }) {
    if (input.facilityId) {
      const [updated] = await this.db
        .update(cmsHospitalFacilities)
        .set({
          slug: input.slug,
          category: input.category,
          nameEn: input.name.en,
          nameTe: input.name.te,
          descriptionEn: input.description.en,
          descriptionTe: input.description.te,
          mediaAssetKey: input.mediaAssetKey,
          displayOrder: input.displayOrder,
          ...(input.verificationStatus !== undefined
            ? { verificationStatus: input.verificationStatus }
            : {}),
          ...(input.verifiedByStaffId !== undefined
            ? { verifiedByStaffId: input.verifiedByStaffId }
            : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          updatedAt: new Date(),
          version: (input.expectedVersion ?? 1) + 1,
        })
        .where(
          and(
            eq(cmsHospitalFacilities.id, input.facilityId),
            eq(cmsHospitalFacilities.version, input.expectedVersion ?? 1),
          ),
        )
        .returning();
      if (!updated) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating facility.',
        });
      }
      return (await this.findCmsFacilityById(updated.id))!;
    }
    const [inserted] = await this.db
      .insert(cmsHospitalFacilities)
      .values({
        slug: input.slug,
        category: input.category,
        nameEn: input.name.en,
        nameTe: input.name.te,
        descriptionEn: input.description.en,
        descriptionTe: input.description.te,
        mediaAssetKey: input.mediaAssetKey,
        displayOrder: input.displayOrder,
        verificationStatus: input.verificationStatus ?? 'provisional',
        verifiedByStaffId: input.verifiedByStaffId ?? null,
        status: input.status ?? 'DRAFT',
      })
      .returning();
    return (await this.findCmsFacilityById(inserted!.id))!;
  }

  async listExtendedMediaAssets(params?: {
    readonly category?: string;
    readonly includeArchived?: boolean;
  }) {
    const conds = [];
    if (params?.category) conds.push(eq(managedMediaAssets.category, params.category));
    if (!params?.includeArchived) conds.push(isNull(managedMediaAssets.archivedAt));
    const rows =
      conds.length > 0
        ? await this.db
            .select()
            .from(managedMediaAssets)
            .where(and(...conds))
            .orderBy(desc(managedMediaAssets.createdAt))
        : await this.db
            .select()
            .from(managedMediaAssets)
            .orderBy(desc(managedMediaAssets.createdAt));

    return Promise.all(
      rows.map(async (r) =>
        mapMediaRow(r, await this.countMediaUsageReferences(r.assetKey)),
      ),
    );
  }

  async findExtendedMediaAssetById(assetId: string) {
    const rows = await this.db
      .select()
      .from(managedMediaAssets)
      .where(eq(managedMediaAssets.id, assetId))
      .limit(1);
    const r = rows[0];
    if (!r) return null;
    return mapMediaRow(r, await this.countMediaUsageReferences(r.assetKey));
  }

  async findMediaByChecksum(sha256Checksum: string) {
    const rows = await this.db
      .select()
      .from(managedMediaAssets)
      .where(eq(managedMediaAssets.sha256Checksum, sha256Checksum))
      .limit(1);
    return rows[0] ? mapMediaRow(rows[0]) : null;
  }

  async upsertExtendedMediaAsset(input: {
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
  }) {
    if (input.assetId) {
      const [updated] = await this.db
        .update(managedMediaAssets)
        .set({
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
          updatedAt: new Date(),
          version: (input.expectedVersion ?? 1) + 1,
        })
        .where(
          and(
            eq(managedMediaAssets.id, input.assetId),
            eq(managedMediaAssets.version, input.expectedVersion ?? 1),
          ),
        )
        .returning();
      if (!updated) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating media asset.',
        });
      }
      return mapMediaRow(updated, await this.countMediaUsageReferences(updated.assetKey));
    }

    const [inserted] = await this.db
      .insert(managedMediaAssets)
      .values({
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
        createdByStaffId: input.createdByStaffId,
      })
      .returning();
    return mapMediaRow(inserted!, 0);
  }

  async countMediaUsageReferences(assetKey: string): Promise<number> {
    const [galleryRefs, facilityRefs, articleRefs, treatmentRefs] = await Promise.all([
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(cmsGalleryAlbumItems)
        .where(eq(cmsGalleryAlbumItems.mediaAssetKey, assetKey)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(cmsHospitalFacilities)
        .where(eq(cmsHospitalFacilities.mediaAssetKey, assetKey)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(cmsHealthArticles)
        .where(eq(cmsHealthArticles.featuredMediaAssetKey, assetKey)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(cmsTreatments)
        .where(eq(cmsTreatments.illustrativeMediaAssetKey, assetKey)),
    ]);
    return (
      (galleryRefs[0]?.count ?? 0) +
      (facilityRefs[0]?.count ?? 0) +
      (articleRefs[0]?.count ?? 0) +
      (treatmentRefs[0]?.count ?? 0)
    );
  }

  async listGalleryAlbums(): Promise<ReadonlyArray<GalleryAlbumEntity>> {
    const [albums, items] = await Promise.all([
      this.db.select().from(cmsGalleryAlbums).orderBy(asc(cmsGalleryAlbums.displayOrder)),
      this.db.select().from(cmsGalleryAlbumItems).orderBy(asc(cmsGalleryAlbumItems.displayOrder)),
    ]);
    return albums.map((a) => ({
      id: a.id,
      slug: a.slug,
      title: { en: a.titleEn, te: a.titleTe },
      description:
        a.descriptionEn && a.descriptionTe
          ? { en: a.descriptionEn, te: a.descriptionTe }
          : null,
      coverMediaAssetKey: a.coverMediaAssetKey,
      status: a.status,
      displayOrder: a.displayOrder,
      items: items
        .filter((it) => it.albumId === a.id)
        .map((it) => ({
          id: it.id,
          albumId: it.albumId,
          mediaAssetKey: it.mediaAssetKey,
          caption:
            it.captionEn && it.captionTe
              ? { en: it.captionEn, te: it.captionTe }
              : null,
          altText: { en: it.altEn, te: it.altTe },
          displayOrder: it.displayOrder,
        })),
      updatedAt: a.updatedAt,
      version: a.version,
    }));
  }

  async findGalleryAlbumById(albumId: string) {
    const all = await this.listGalleryAlbums();
    return all.find((a) => a.id === albumId) ?? null;
  }

  async upsertGalleryAlbum(input: {
    readonly albumId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly title: LocalizedText;
    readonly description: LocalizedText | null;
    readonly coverMediaAssetKey: string | null;
    readonly status: ContentLifecycleStatus;
    readonly displayOrder: number;
  }) {
    if (input.albumId) {
      const [updated] = await this.db
        .update(cmsGalleryAlbums)
        .set({
          slug: input.slug,
          titleEn: input.title.en,
          titleTe: input.title.te,
          descriptionEn: input.description?.en ?? null,
          descriptionTe: input.description?.te ?? null,
          coverMediaAssetKey: input.coverMediaAssetKey,
          status: input.status,
          displayOrder: input.displayOrder,
          updatedAt: new Date(),
          version: (input.expectedVersion ?? 1) + 1,
        })
        .where(
          and(
            eq(cmsGalleryAlbums.id, input.albumId),
            eq(cmsGalleryAlbums.version, input.expectedVersion ?? 1),
          ),
        )
        .returning();
      if (!updated) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating gallery album.',
        });
      }
      return (await this.findGalleryAlbumById(updated.id))!;
    }
    const [inserted] = await this.db
      .insert(cmsGalleryAlbums)
      .values({
        slug: input.slug,
        titleEn: input.title.en,
        titleTe: input.title.te,
        descriptionEn: input.description?.en ?? null,
        descriptionTe: input.description?.te ?? null,
        coverMediaAssetKey: input.coverMediaAssetKey,
        status: input.status,
        displayOrder: input.displayOrder,
      })
      .returning();
    return (await this.findGalleryAlbumById(inserted!.id))!;
  }

  async replaceGalleryAlbumItems(
    albumId: string,
    items: ReadonlyArray<Omit<GalleryAlbumItemEntity, 'id' | 'albumId'>>,
  ) {
    await this.db
      .delete(cmsGalleryAlbumItems)
      .where(eq(cmsGalleryAlbumItems.albumId, albumId));
    if (items.length === 0) return [];
    const inserted = await this.db
      .insert(cmsGalleryAlbumItems)
      .values(
        items.map((it, idx) => ({
          albumId,
          mediaAssetKey: it.mediaAssetKey,
          captionEn: it.caption?.en ?? null,
          captionTe: it.caption?.te ?? null,
          altEn: it.altText.en,
          altTe: it.altText.te,
          displayOrder: it.displayOrder ?? idx,
        })),
      )
      .returning();
    return inserted.map((r) => ({
      id: r.id,
      albumId: r.albumId,
      mediaAssetKey: r.mediaAssetKey,
      caption:
        r.captionEn && r.captionTe ? { en: r.captionEn, te: r.captionTe } : null,
      altText: { en: r.altEn, te: r.altTe },
      displayOrder: r.displayOrder,
    }));
  }

  async listCmsHealthArticles(): Promise<ReadonlyArray<CmsHealthArticleEntity>> {
    const rows = await this.db
      .select()
      .from(cmsHealthArticles)
      .orderBy(desc(cmsHealthArticles.updatedAt));
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: { en: r.titleEn, te: r.titleTe },
      summary: { en: r.summaryEn, te: r.summaryTe },
      topicCategory: r.topicCategory as HealthArticleTopicCategory,
      sections: r.sectionsJson ?? [],
      relatedSpecialitySlugs: r.relatedSpecialitySlugsJson ?? [],
      relatedTreatmentSlugs: r.relatedTreatmentSlugsJson ?? [],
      featuredMediaAssetKey: r.featuredMediaAssetKey,
      authorDisplayName: r.authorDisplayName,
      authorRole: r.authorRole,
      medicalReviewerStaffId: r.medicalReviewerStaffId,
      medicalReviewerPublicName: r.medicalReviewerPublicName,
      sourceReferences: r.sourceReferencesJson ?? [],
      clinicalReviewStatus:
        r.clinicalReviewStatus as CmsHealthArticleEntity['clinicalReviewStatus'],
      clinicalReviewedAt: r.clinicalReviewedAt,
      reverificationDueAt: r.reverificationDueAt,
      status: r.status,
      scheduledPublishAt: r.scheduledPublishAt,
      publishedAt: r.publishedAt,
      seoTitle:
        r.seoTitleEn && r.seoTitleTe
          ? { en: r.seoTitleEn, te: r.seoTitleTe }
          : null,
      seoDescription:
        r.seoDescriptionEn && r.seoDescriptionTe
          ? { en: r.seoDescriptionEn, te: r.seoDescriptionTe }
          : null,
      estimatedReadingMinutes: r.estimatedReadingMinutes,
      updatedAt: r.updatedAt,
      version: r.version,
    }));
  }

  async findCmsHealthArticleById(id: string) {
    const all = await this.listCmsHealthArticles();
    return all.find((a) => a.id === id) ?? null;
  }

  async upsertCmsHealthArticle(input: {
    readonly articleId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly title: LocalizedText;
    readonly summary: LocalizedText;
    readonly topicCategory: HealthArticleTopicCategory;
    readonly sections: CmsHealthArticleEntity['sections'];
    readonly relatedSpecialitySlugs: CmsHealthArticleEntity['relatedSpecialitySlugs'];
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
  }) {
    if (input.articleId) {
      const [updated] = await this.db
        .update(cmsHealthArticles)
        .set({
          slug: input.slug,
          titleEn: input.title.en,
          titleTe: input.title.te,
          summaryEn: input.summary.en,
          summaryTe: input.summary.te,
          topicCategory: input.topicCategory,
          sectionsJson: input.sections.map((s) => ({
            id: s.id,
            heading: s.heading,
            paragraphs: [...s.paragraphs],
          })),
          relatedSpecialitySlugsJson: [...input.relatedSpecialitySlugs],
          relatedTreatmentSlugsJson: [...input.relatedTreatmentSlugs],
          featuredMediaAssetKey: input.featuredMediaAssetKey,
          authorDisplayName: input.authorDisplayName,
          authorRole: input.authorRole,
          medicalReviewerStaffId: input.medicalReviewerStaffId,
          medicalReviewerPublicName: input.medicalReviewerPublicName,
          sourceReferencesJson: [...input.sourceReferences],
          clinicalReviewStatus: input.clinicalReviewStatus,
          clinicalReviewedAt: input.clinicalReviewedAt,
          reverificationDueAt: input.reverificationDueAt,
          status: input.status,
          scheduledPublishAt: input.scheduledPublishAt,
          publishedAt: input.publishedAt,
          seoTitleEn: input.seoTitle?.en ?? null,
          seoTitleTe: input.seoTitle?.te ?? null,
          seoDescriptionEn: input.seoDescription?.en ?? null,
          seoDescriptionTe: input.seoDescription?.te ?? null,
          estimatedReadingMinutes: input.estimatedReadingMinutes,
          updatedAt: new Date(),
          version: (input.expectedVersion ?? 1) + 1,
        })
        .where(
          and(
            eq(cmsHealthArticles.id, input.articleId),
            eq(cmsHealthArticles.version, input.expectedVersion ?? 1),
          ),
        )
        .returning();
      if (!updated) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating health article.',
        });
      }
      return (await this.findCmsHealthArticleById(updated.id))!;
    }
    const [inserted] = await this.db
      .insert(cmsHealthArticles)
      .values({
        slug: input.slug,
        titleEn: input.title.en,
        titleTe: input.title.te,
        summaryEn: input.summary.en,
        summaryTe: input.summary.te,
        topicCategory: input.topicCategory,
        sectionsJson: input.sections.map((s) => ({
          id: s.id,
          heading: s.heading,
          paragraphs: [...s.paragraphs],
        })),
        relatedSpecialitySlugsJson: [...input.relatedSpecialitySlugs],
        relatedTreatmentSlugsJson: [...input.relatedTreatmentSlugs],
        featuredMediaAssetKey: input.featuredMediaAssetKey,
        authorDisplayName: input.authorDisplayName,
        authorRole: input.authorRole,
        medicalReviewerStaffId: input.medicalReviewerStaffId,
        medicalReviewerPublicName: input.medicalReviewerPublicName,
        sourceReferencesJson: [...input.sourceReferences],
        clinicalReviewStatus: input.clinicalReviewStatus,
        clinicalReviewedAt: input.clinicalReviewedAt,
        reverificationDueAt: input.reverificationDueAt,
        status: input.status,
        scheduledPublishAt: input.scheduledPublishAt,
        publishedAt: input.publishedAt,
        seoTitleEn: input.seoTitle?.en ?? null,
        seoTitleTe: input.seoTitle?.te ?? null,
        seoDescriptionEn: input.seoDescription?.en ?? null,
        seoDescriptionTe: input.seoDescription?.te ?? null,
        estimatedReadingMinutes: input.estimatedReadingMinutes,
      })
      .returning();
    return (await this.findCmsHealthArticleById(inserted!.id))!;
  }

  async listCmsAnnouncements(): Promise<ReadonlyArray<HospitalAnnouncementEntity>> {
    const rows = await this.db
      .select()
      .from(cmsHospitalAnnouncements)
      .orderBy(desc(cmsHospitalAnnouncements.priority), desc(cmsHospitalAnnouncements.startsAt));
    return rows.map((r) => ({
      id: r.id,
      title: { en: r.titleEn, te: r.titleTe },
      message: { en: r.messageEn, te: r.messageTe },
      category: r.category as HospitalAnnouncementEntity['category'],
      applicablePages: r.applicablePagesJson ?? [],
      startsAt: r.startsAt,
      expiresAt: r.expiresAt,
      priority: r.priority,
      status: r.status,
      updatedAt: r.updatedAt,
      version: r.version,
    }));
  }

  async findCmsAnnouncementById(id: string) {
    const all = await this.listCmsAnnouncements();
    return all.find((a) => a.id === id) ?? null;
  }

  async upsertCmsAnnouncement(input: {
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
  }) {
    if (input.announcementId) {
      const [updated] = await this.db
        .update(cmsHospitalAnnouncements)
        .set({
          titleEn: input.title.en,
          titleTe: input.title.te,
          messageEn: input.message.en,
          messageTe: input.message.te,
          category: input.category,
          applicablePagesJson: [...input.applicablePages],
          startsAt: input.startsAt,
          expiresAt: input.expiresAt,
          priority: input.priority,
          status: input.status,
          updatedAt: new Date(),
          version: (input.expectedVersion ?? 1) + 1,
        })
        .where(
          and(
            eq(cmsHospitalAnnouncements.id, input.announcementId),
            eq(cmsHospitalAnnouncements.version, input.expectedVersion ?? 1),
          ),
        )
        .returning();
      if (!updated) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating announcement.',
        });
      }
      return (await this.findCmsAnnouncementById(updated.id))!;
    }
    const [inserted] = await this.db
      .insert(cmsHospitalAnnouncements)
      .values({
        titleEn: input.title.en,
        titleTe: input.title.te,
        messageEn: input.message.en,
        messageTe: input.message.te,
        category: input.category,
        applicablePagesJson: [...input.applicablePages],
        startsAt: input.startsAt,
        expiresAt: input.expiresAt,
        priority: input.priority,
        status: input.status,
      })
      .returning();
    return (await this.findCmsAnnouncementById(inserted!.id))!;
  }

  async listCmsFaqs(): Promise<ReadonlyArray<CmsFaqEntity>> {
    const rows = await this.db
      .select()
      .from(cmsFaqs)
      .orderBy(asc(cmsFaqs.displayOrder));
    return rows.map((r) => ({
      id: r.id,
      categorySlug: r.categorySlug as FaqCategorySlug,
      relatedPagePath: r.relatedPagePath,
      question: { en: r.questionEn, te: r.questionTe },
      answer: { en: r.answerEn, te: r.answerTe },
      displayOrder: r.displayOrder,
      clinicalReviewRequired: r.clinicalReviewRequired,
      clinicalReviewApproved: r.clinicalReviewApproved,
      reviewedByStaffId: r.reviewedByStaffId,
      lastReviewedAt: r.lastReviewedAt,
      knowledgeEligible: r.knowledgeEligible,
      status: r.status,
      updatedAt: r.updatedAt,
      version: r.version,
    }));
  }

  async findCmsFaqById(id: string) {
    const all = await this.listCmsFaqs();
    return all.find((f) => f.id === id) ?? null;
  }

  async upsertCmsFaq(input: {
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
  }) {
    if (input.faqId) {
      const [updated] = await this.db
        .update(cmsFaqs)
        .set({
          categorySlug: input.categorySlug,
          relatedPagePath: input.relatedPagePath,
          questionEn: input.question.en,
          questionTe: input.question.te,
          answerEn: input.answer.en,
          answerTe: input.answer.te,
          displayOrder: input.displayOrder,
          clinicalReviewRequired: input.clinicalReviewRequired,
          clinicalReviewApproved: input.clinicalReviewApproved,
          reviewedByStaffId: input.reviewedByStaffId,
          lastReviewedAt: input.lastReviewedAt,
          knowledgeEligible: input.knowledgeEligible,
          status: input.status,
          updatedAt: new Date(),
          version: (input.expectedVersion ?? 1) + 1,
        })
        .where(
          and(
            eq(cmsFaqs.id, input.faqId),
            eq(cmsFaqs.version, input.expectedVersion ?? 1),
          ),
        )
        .returning();
      if (!updated) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating FAQ.',
        });
      }
      return (await this.findCmsFaqById(updated.id))!;
    }
    const [inserted] = await this.db
      .insert(cmsFaqs)
      .values({
        categorySlug: input.categorySlug,
        relatedPagePath: input.relatedPagePath,
        questionEn: input.question.en,
        questionTe: input.question.te,
        answerEn: input.answer.en,
        answerTe: input.answer.te,
        displayOrder: input.displayOrder,
        clinicalReviewRequired: input.clinicalReviewRequired,
        clinicalReviewApproved: input.clinicalReviewApproved,
        reviewedByStaffId: input.reviewedByStaffId,
        lastReviewedAt: input.lastReviewedAt,
        knowledgeEligible: input.knowledgeEligible,
        status: input.status,
      })
      .returning();
    return (await this.findCmsFaqById(inserted!.id))!;
  }

  async listCmsPatientExperiences(): Promise<ReadonlyArray<CmsPatientExperienceEntity>> {
    const rows = await this.db
      .select()
      .from(cmsPatientExperiences)
      .orderBy(asc(cmsPatientExperiences.displayOrder));
    return rows.map((r) => ({
      id: r.id,
      displayNameOrInitials: r.displayNameOrInitials,
      excerpt: { en: r.excerptEn, te: r.excerptTe },
      sourceLabel: r.sourceLabel,
      originalReviewDateIso: r.originalReviewDateIso,
      consentApproved: r.consentApproved,
      isSnapshotMetricOnly: r.isSnapshotMetricOnly,
      verificationStatus: r.verificationStatus,
      displayOrder: r.displayOrder,
      status: r.status,
      updatedAt: r.updatedAt,
      version: r.version,
    }));
  }

  async findCmsPatientExperienceById(id: string) {
    const all = await this.listCmsPatientExperiences();
    return all.find((item) => item.id === id) ?? null;
  }

  async upsertCmsPatientExperience(input: {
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
  }) {
    if (input.experienceId) {
      const [updated] = await this.db
        .update(cmsPatientExperiences)
        .set({
          displayNameOrInitials: input.displayNameOrInitials,
          excerptEn: input.excerpt.en,
          excerptTe: input.excerpt.te,
          sourceLabel: input.sourceLabel,
          originalReviewDateIso: input.originalReviewDateIso,
          consentApproved: input.consentApproved,
          isSnapshotMetricOnly: input.isSnapshotMetricOnly,
          verificationStatus: input.verificationStatus,
          displayOrder: input.displayOrder,
          status: input.status,
          updatedAt: new Date(),
          version: (input.expectedVersion ?? 1) + 1,
        })
        .where(
          and(
            eq(cmsPatientExperiences.id, input.experienceId),
            eq(cmsPatientExperiences.version, input.expectedVersion ?? 1),
          ),
        )
        .returning();
      if (!updated) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating patient experience.',
        });
      }
      return (await this.findCmsPatientExperienceById(updated.id))!;
    }
    const [inserted] = await this.db
      .insert(cmsPatientExperiences)
      .values({
        displayNameOrInitials: input.displayNameOrInitials,
        excerptEn: input.excerpt.en,
        excerptTe: input.excerpt.te,
        sourceLabel: input.sourceLabel,
        originalReviewDateIso: input.originalReviewDateIso,
        consentApproved: input.consentApproved,
        isSnapshotMetricOnly: input.isSnapshotMetricOnly,
        verificationStatus: input.verificationStatus,
        displayOrder: input.displayOrder,
        status: input.status,
      })
      .returning();
    return (await this.findCmsPatientExperienceById(inserted!.id))!;
  }

  async listCmsCareerOpenings(): Promise<ReadonlyArray<CmsCareerOpeningEntity>> {
    const rows = await this.db
      .select()
      .from(cmsCareerOpenings)
      .orderBy(desc(cmsCareerOpenings.updatedAt));
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: { en: r.titleEn, te: r.titleTe },
      department: { en: r.departmentEn, te: r.departmentTe },
      employmentType: r.employmentType as EmploymentType,
      location: { en: r.locationEn, te: r.locationTe },
      description: { en: r.descriptionEn, te: r.descriptionTe },
      qualificationRequirements: r.qualificationRequirementsJson ?? [],
      experienceRequirements:
        r.experienceRequirementsEn && r.experienceRequirementsTe
          ? { en: r.experienceRequirementsEn, te: r.experienceRequirementsTe }
          : null,
      applicationInstructions: {
        en: r.applicationInstructionsEn,
        te: r.applicationInstructionsTe,
      },
      opensAtIso: r.opensAtIso,
      closesAtIso: r.closesAtIso,
      vacancyStatus: r.vacancyStatus as JobVacancyActiveStatus,
      status: r.status,
      updatedAt: r.updatedAt,
      version: r.version,
    }));
  }

  async findCmsCareerOpeningById(id: string) {
    const all = await this.listCmsCareerOpenings();
    return all.find((c) => c.id === id) ?? null;
  }

  async upsertCmsCareerOpening(input: {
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
  }) {
    if (input.careerId) {
      const [updated] = await this.db
        .update(cmsCareerOpenings)
        .set({
          slug: input.slug,
          titleEn: input.title.en,
          titleTe: input.title.te,
          departmentEn: input.department.en,
          departmentTe: input.department.te,
          employmentType: input.employmentType,
          locationEn: input.location.en,
          locationTe: input.location.te,
          descriptionEn: input.description.en,
          descriptionTe: input.description.te,
          qualificationRequirementsJson: [...input.qualificationRequirements],
          experienceRequirementsEn: input.experienceRequirements?.en ?? null,
          experienceRequirementsTe: input.experienceRequirements?.te ?? null,
          applicationInstructionsEn: input.applicationInstructions.en,
          applicationInstructionsTe: input.applicationInstructions.te,
          opensAtIso: input.opensAtIso,
          closesAtIso: input.closesAtIso,
          vacancyStatus: input.vacancyStatus,
          status: input.status,
          updatedAt: new Date(),
          version: (input.expectedVersion ?? 1) + 1,
        })
        .where(
          and(
            eq(cmsCareerOpenings.id, input.careerId),
            eq(cmsCareerOpenings.version, input.expectedVersion ?? 1),
          ),
        )
        .returning();
      if (!updated) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating career opening.',
        });
      }
      return (await this.findCmsCareerOpeningById(updated.id))!;
    }
    const [inserted] = await this.db
      .insert(cmsCareerOpenings)
      .values({
        slug: input.slug,
        titleEn: input.title.en,
        titleTe: input.title.te,
        departmentEn: input.department.en,
        departmentTe: input.department.te,
        employmentType: input.employmentType,
        locationEn: input.location.en,
        locationTe: input.location.te,
        descriptionEn: input.description.en,
        descriptionTe: input.description.te,
        qualificationRequirementsJson: [...input.qualificationRequirements],
        experienceRequirementsEn: input.experienceRequirements?.en ?? null,
        experienceRequirementsTe: input.experienceRequirements?.te ?? null,
        applicationInstructionsEn: input.applicationInstructions.en,
        applicationInstructionsTe: input.applicationInstructions.te,
        opensAtIso: input.opensAtIso,
        closesAtIso: input.closesAtIso,
        vacancyStatus: input.vacancyStatus,
        status: input.status,
      })
      .returning();
    return (await this.findCmsCareerOpeningById(inserted!.id))!;
  }

  async listCmsLegalDocuments(): Promise<ReadonlyArray<CmsLegalDocumentEntity>> {
    const [rows, ackCounts] = await Promise.all([
      this.db.select().from(cmsLegalDocuments).orderBy(desc(cmsLegalDocuments.updatedAt)),
      this.db
        .select({
          legalDocumentVersionId: privacyAcknowledgements.legalDocumentVersionId,
          count: sql<number>`count(*)::int`,
        })
        .from(privacyAcknowledgements)
        .groupBy(privacyAcknowledgements.legalDocumentVersionId),
    ]);
    const ackMap = new Map(ackCounts.map((a) => [a.legalDocumentVersionId, a.count]));
    return rows.map((r) => ({
      id: r.id,
      legalDocumentVersionId: r.legalDocumentVersionId,
      documentType: r.documentType as CmsLegalDocumentEntity['documentType'],
      versionTag: r.versionTag,
      title: { en: r.titleEn, te: r.titleTe },
      subtitle: { en: r.subtitleEn, te: r.subtitleTe },
      sections: r.sectionsJson ?? [],
      legalReviewStatus:
        r.legalReviewStatus as CmsLegalDocumentEntity['legalReviewStatus'],
      reviewedByStaffId: r.reviewedByStaffId,
      approvedByStaffId: r.approvedByStaffId,
      effectiveAt: r.effectiveAt,
      status: r.status,
      acknowledgedPatientCount: ackMap.get(r.legalDocumentVersionId) ?? 0,
      updatedAt: r.updatedAt,
      version: r.version,
    }));
  }

  async findCmsLegalDocumentById(id: string) {
    const all = await this.listCmsLegalDocuments();
    return all.find((d) => d.id === id) ?? null;
  }

  async createCmsLegalDocumentVersion(input: {
    readonly documentType: CmsLegalDocumentEntity['documentType'];
    readonly versionTag: string;
    readonly contentChecksum: string;
    readonly title: LocalizedText;
    readonly subtitle: LocalizedText;
    readonly sections: ReadonlyArray<LegalDocumentSection>;
  }) {
    const [versionRow] = await this.db
      .insert(legalDocumentVersions)
      .values({
        documentType:
          input.documentType as typeof legalDocumentVersions.$inferInsert.documentType,
        versionTag: input.versionTag,
        approvalStatus: 'draft',
        contentChecksum: input.contentChecksum,
      })
      .returning();

    if (!versionRow) {
      throw new DomainError({
        code: 'INTERNAL_ERROR',
        internalMessage: 'Failed creating immutable legal document version row.',
      });
    }

    const [inserted] = await this.db
      .insert(cmsLegalDocuments)
      .values({
        legalDocumentVersionId: versionRow.id,
        documentType: input.documentType,
        versionTag: input.versionTag,
        titleEn: input.title.en,
        titleTe: input.title.te,
        subtitleEn: input.subtitle.en,
        subtitleTe: input.subtitle.te,
        sectionsJson: [...input.sections],
        legalReviewStatus: 'draft',
        status: 'DRAFT',
      })
      .returning();

    return (await this.findCmsLegalDocumentById(inserted!.id))!;
  }

  async updateCmsLegalDocument(input: {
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
  }) {
    const [updated] = await this.db
      .update(cmsLegalDocuments)
      .set({
        ...(input.title ? { titleEn: input.title.en, titleTe: input.title.te } : {}),
        ...(input.subtitle
          ? { subtitleEn: input.subtitle.en, subtitleTe: input.subtitle.te }
          : {}),
        ...(input.sections ? { sectionsJson: [...input.sections] } : {}),
        legalReviewStatus: input.legalReviewStatus,
        reviewedByStaffId: input.reviewedByStaffId,
        approvedByStaffId: input.approvedByStaffId,
        effectiveAt: input.effectiveAt,
        status: input.status,
        updatedAt: new Date(),
        version: input.expectedVersion + 1,
      })
      .where(
        and(
          eq(cmsLegalDocuments.id, input.legalId),
          eq(cmsLegalDocuments.version, input.expectedVersion),
        ),
      )
      .returning();

    if (!updated) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Optimistic lock failure updating legal document.',
      });
    }

    await this.db
      .update(legalDocumentVersions)
      .set({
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
      })
      .where(eq(legalDocumentVersions.id, updated.legalDocumentVersionId));

    return (await this.findCmsLegalDocumentById(updated.id))!;
  }

  async listCmsSeoMetadata(): Promise<ReadonlyArray<CmsSeoMetadataEntity>> {
    const rows = await this.db
      .select()
      .from(cmsSeoMetadata)
      .orderBy(asc(cmsSeoMetadata.routePath));
    return rows.map((r) => ({
      id: r.id,
      routePath: r.routePath,
      pageTitle: { en: r.pageTitleEn, te: r.pageTitleTe },
      metaDescription: { en: r.metaDescriptionEn, te: r.metaDescriptionTe },
      canonicalUrl: r.canonicalUrl,
      ogTitle:
        r.ogTitleEn && r.ogTitleTe
          ? { en: r.ogTitleEn, te: r.ogTitleTe }
          : null,
      ogDescription:
        r.ogDescriptionEn && r.ogDescriptionTe
          ? { en: r.ogDescriptionEn, te: r.ogDescriptionTe }
          : null,
      ogImageAssetKey: r.ogImageAssetKey,
      indexable: r.indexable,
      includeInSitemap: r.includeInSitemap,
      structuredDataConfig: r.structuredDataConfigJson ?? null,
      status: r.status,
      updatedAt: r.updatedAt,
      version: r.version,
    }));
  }

  async upsertCmsSeoMetadata(input: {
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
  }) {
    if (input.seoId) {
      const [updated] = await this.db
        .update(cmsSeoMetadata)
        .set({
          routePath: input.routePath,
          pageTitleEn: input.pageTitle.en,
          pageTitleTe: input.pageTitle.te,
          metaDescriptionEn: input.metaDescription.en,
          metaDescriptionTe: input.metaDescription.te,
          canonicalUrl: input.canonicalUrl,
          ogTitleEn: input.ogTitle?.en ?? null,
          ogTitleTe: input.ogTitle?.te ?? null,
          ogDescriptionEn: input.ogDescription?.en ?? null,
          ogDescriptionTe: input.ogDescription?.te ?? null,
          ogImageAssetKey: input.ogImageAssetKey,
          indexable: input.indexable,
          includeInSitemap: input.includeInSitemap,
          structuredDataConfigJson: input.structuredDataConfig
            ? { ...input.structuredDataConfig }
            : null,
          status: input.status,
          updatedAt: new Date(),
          version: (input.expectedVersion ?? 1) + 1,
        })
        .where(
          and(
            eq(cmsSeoMetadata.id, input.seoId),
            eq(cmsSeoMetadata.version, input.expectedVersion ?? 1),
          ),
        )
        .returning();
      if (!updated) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Optimistic lock failure updating SEO metadata.',
        });
      }
      return (await this.listCmsSeoMetadata()).find((s) => s.id === updated.id)!;
    }
    const [inserted] = await this.db
      .insert(cmsSeoMetadata)
      .values({
        routePath: input.routePath,
        pageTitleEn: input.pageTitle.en,
        pageTitleTe: input.pageTitle.te,
        metaDescriptionEn: input.metaDescription.en,
        metaDescriptionTe: input.metaDescription.te,
        canonicalUrl: input.canonicalUrl,
        ogTitleEn: input.ogTitle?.en ?? null,
        ogTitleTe: input.ogTitle?.te ?? null,
        ogDescriptionEn: input.ogDescription?.en ?? null,
        ogDescriptionTe: input.ogDescription?.te ?? null,
        ogImageAssetKey: input.ogImageAssetKey,
        indexable: input.indexable,
        includeInSitemap: input.includeInSitemap,
        structuredDataConfigJson: input.structuredDataConfig
          ? { ...input.structuredDataConfig }
          : null,
        status: input.status,
      })
      .returning();
    return (await this.listCmsSeoMetadata()).find((s) => s.id === inserted!.id)!;
  }

  async listCmsRedirects(): Promise<ReadonlyArray<CmsRedirectEntity>> {
    const rows = await this.db
      .select()
      .from(cmsRedirects)
      .orderBy(desc(cmsRedirects.createdAt));
    return rows.map((r) => ({
      id: r.id,
      sourcePath: r.sourcePath,
      destinationPath: r.destinationPath,
      statusCode: r.statusCode === 302 ? 302 : 301,
      isActive: r.isActive,
      createdByStaffId: r.createdByStaffId,
      createdAt: r.createdAt,
    }));
  }

  async createCmsRedirect(input: {
    readonly sourcePath: string;
    readonly destinationPath: string;
    readonly statusCode: 301 | 302;
    readonly createdByStaffId: string;
  }) {
    const [inserted] = await this.db
      .insert(cmsRedirects)
      .values(input)
      .returning();
    return {
      id: inserted!.id,
      sourcePath: inserted!.sourcePath,
      destinationPath: inserted!.destinationPath,
      statusCode: inserted!.statusCode === 302 ? (302 as const) : (301 as const),
      isActive: inserted!.isActive,
      createdByStaffId: inserted!.createdByStaffId,
      createdAt: inserted!.createdAt,
    };
  }

  async toggleCmsRedirect(redirectId: string, isActive: boolean) {
    const [updated] = await this.db
      .update(cmsRedirects)
      .set({ isActive })
      .where(eq(cmsRedirects.id, redirectId))
      .returning();
    if (!updated) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Redirect rule not found.',
      });
    }
    return {
      id: updated.id,
      sourcePath: updated.sourcePath,
      destinationPath: updated.destinationPath,
      statusCode: updated.statusCode === 302 ? (302 as const) : (301 as const),
      isActive: updated.isActive,
      createdByStaffId: updated.createdByStaffId,
      createdAt: updated.createdAt,
    };
  }
}
