import 'server-only';
import { createHash } from 'node:crypto';
import type {
  CmsCareerOpeningEntity,
  CmsFaqEntity,
  CmsHealthArticleEntity,
  CmsLegalDocumentEntity,
  CmsPatientExperienceEntity,
  CmsRedirectEntity,
  CmsSeoMetadataEntity,
  ContentLifecycleStatus,
  HospitalAnnouncementEntity,
} from '@/domain/admin/cms-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock } from '@/lib/date-time/hospital-time';
import {
  sanitizeApprovedLinkUrl,
  stripDangerousHtml,
  validateSlugAndRedirectRule,
} from '@/lib/security/sanitize-rich-text';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';
import type {
  EmploymentType,
  FaqCategorySlug,
  HealthArticleTopicCategory,
  JobVacancyActiveStatus,
  LegalDocumentSection,
} from '@/types/public-pages';
import { enqueueKnowledgeSourceOutboxEvent } from './cms-knowledge-publication-service';
import { PUBLIC_CACHE_TAGS, revalidatePublicHospitalPages } from './public-content-invalidation-service';
import {
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from './staff-authorisation-service';

function cleanLocalized(pair: LocalizedText): LocalizedText {
  return {
    en: stripDangerousHtml(pair.en),
    te: stripDangerousHtml(pair.te),
  };
}

export async function listHealthArticlesForAdmin(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<CmsHealthArticleEntity>> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  return uow.getReadRepositories().cmsContent.listCmsHealthArticles();
}

export async function getHealthArticleForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly articleId: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<CmsHealthArticleEntity> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  const article = await uow
    .getReadRepositories()
    .cmsContent.findCmsHealthArticleById(input.articleId);
  if (!article) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: 'Health article not found.',
    });
  }
  return article;
}

export async function saveHealthArticleDraftByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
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
    readonly seoTitle?: LocalizedText | null;
    readonly seoDescription?: LocalizedText | null;
    readonly submitForClinicalReview?: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<CmsHealthArticleEntity> {
  if (input.articleId) {
    requireStaffPermission(input.caller, 'content.update', input.correlationId);
  } else {
    requireStaffPermission(input.caller, 'content.create', input.correlationId);
  }
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction({ correlationId: input.correlationId }, async (repos) => {
    const cleanSections = input.sections.map((sec) => ({
      id: sec.id,
      heading: cleanLocalized(sec.heading),
      paragraphs: sec.paragraphs.map((p) => cleanLocalized(p)),
    }));
    const saved = await repos.cmsContent.upsertCmsHealthArticle({
      articleId: input.articleId,
      expectedVersion: input.expectedVersion,
      slug: input.slug.trim().toLowerCase(),
      title: cleanLocalized(input.title),
      summary: cleanLocalized(input.summary),
      topicCategory: input.topicCategory,
      sections: cleanSections,
      relatedSpecialitySlugs: input.relatedSpecialitySlugs ?? [],
      relatedTreatmentSlugs: input.relatedTreatmentSlugs ?? [],
      featuredMediaAssetKey: input.featuredMediaAssetKey ?? null,
      authorDisplayName: input.authorDisplayName
        ? stripDangerousHtml(input.authorDisplayName)
        : null,
      authorRole: input.authorRole ? stripDangerousHtml(input.authorRole) : null,
      medicalReviewerStaffId: null,
      medicalReviewerPublicName: null,
      sourceReferences: (input.sourceReferences ?? []).map(stripDangerousHtml),
      clinicalReviewStatus: input.submitForClinicalReview ? 'pending_review' : 'draft',
      clinicalReviewedAt: null,
      reverificationDueAt: null,
      status: input.submitForClinicalReview ? 'PENDING_REVIEW' : 'DRAFT',
      scheduledPublishAt: null,
      publishedAt: null,
      seoTitle: input.seoTitle ? cleanLocalized(input.seoTitle) : null,
      seoDescription: input.seoDescription ? cleanLocalized(input.seoDescription) : null,
      estimatedReadingMinutes: input.estimatedReadingMinutes ?? 4,
    });

    await repos.cmsContent.appendRevision({
      entityType: 'health_article',
      entityId: saved.id,
      revisionNumber: saved.version,
      authorStaffId: input.caller.staff.id,
      changeSummary: 'Health article draft updated',
      snapshotPayload: { title: saved.title, summary: saved.summary, sections: saved.sections },
      reviewStatus: saved.clinicalReviewStatus,
      publicationStatus: saved.status,
    });

    await repos.auditEvents.append({
      actorType,
      actorId: input.caller.staff.id,
      action: 'cms.health_article_draft_saved',
      resourceType: 'health_article',
      resourceId: saved.id,
      correlationId: input.correlationId,
      sanitizedChangeMetadata: { slug: saved.slug, status: saved.status },
      outcome: 'success',
      ipHash: input.ipHash ?? null,
    });
    return saved;
  });
}

export async function clinicallyReviewHealthArticleByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly articleId: string;
    readonly expectedVersion: number;
    readonly decision: 'approve' | 'reject';
    readonly reviewerPublicName?: string | null;
    readonly reverificationDueAtIso?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<CmsHealthArticleEntity> {
  requireStaffPermission(input.caller, 'medical_content.review', input.correlationId);
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction({ correlationId: input.correlationId }, async (repos) => {
    const existing = await repos.cmsContent.findCmsHealthArticleById(input.articleId);
    if (!existing) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        correlationId: input.correlationId,
        internalMessage: 'Health article not found.',
      });
    }

    const updated = await repos.cmsContent.upsertCmsHealthArticle({
      articleId: existing.id,
      expectedVersion: input.expectedVersion,
      slug: existing.slug,
      title: existing.title,
      summary: existing.summary,
      topicCategory: existing.topicCategory,
      sections: existing.sections,
      relatedSpecialitySlugs: existing.relatedSpecialitySlugs,
      relatedTreatmentSlugs: existing.relatedTreatmentSlugs,
      featuredMediaAssetKey: existing.featuredMediaAssetKey,
      authorDisplayName: existing.authorDisplayName,
      authorRole: existing.authorRole,
      medicalReviewerStaffId: input.caller.staff.id,
      medicalReviewerPublicName:
        input.reviewerPublicName?.trim() || input.caller.staff.fullName,
      sourceReferences: existing.sourceReferences,
      clinicalReviewStatus: input.decision === 'approve' ? 'approved' : 'rejected',
      clinicalReviewedAt: now,
      reverificationDueAt: input.reverificationDueAtIso
        ? new Date(input.reverificationDueAtIso)
        : null,
      status: input.decision === 'approve' ? 'APPROVED' : 'CHANGES_REQUESTED',
      scheduledPublishAt: existing.scheduledPublishAt,
      publishedAt: existing.publishedAt,
      seoTitle: existing.seoTitle,
      seoDescription: existing.seoDescription,
      estimatedReadingMinutes: existing.estimatedReadingMinutes,
    });

    await repos.auditEvents.append({
      actorType,
      actorId: input.caller.staff.id,
      action: 'cms.health_article_clinical_reviewed',
      resourceType: 'health_article',
      resourceId: updated.id,
      correlationId: input.correlationId,
      sanitizedChangeMetadata: {
        decision: input.decision,
        clinicalReviewStatus: updated.clinicalReviewStatus,
      },
      outcome: 'success',
      ipHash: input.ipHash ?? null,
    });
    return updated;
  });
}

export async function publishOrUnpublishHealthArticleByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly articleId: string;
    readonly expectedVersion: number;
    readonly action: 'PUBLISH' | 'UNPUBLISH' | 'ARCHIVE';
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<CmsHealthArticleEntity> {
  if (input.action === 'ARCHIVE') {
    requireStaffPermission(input.caller, 'content.archive', input.correlationId);
  } else {
    requireStaffPermission(input.caller, 'content.publish', input.correlationId);
  }
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const updated = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const existing = await repos.cmsContent.findCmsHealthArticleById(input.articleId);
      if (!existing) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Health article not found.',
        });
      }
      if (input.action === 'PUBLISH') {
        if (
          existing.clinicalReviewStatus !== 'approved' ||
          !existing.medicalReviewerStaffId ||
          (existing.reverificationDueAt && existing.reverificationDueAt < now)
        ) {
          throw new DomainError({
            code: 'VALIDATION_ERROR',
            correlationId: input.correlationId,
            internalMessage:
              'Unreviewed or expired clinical health articles cannot be published publicly.',
          });
        }
      }

      const nextStatus: ContentLifecycleStatus =
        input.action === 'PUBLISH'
          ? 'PUBLISHED'
          : input.action === 'ARCHIVE'
            ? 'ARCHIVED'
            : 'UNPUBLISHED';

      const saved = await repos.cmsContent.upsertCmsHealthArticle({
        articleId: existing.id,
        expectedVersion: input.expectedVersion,
        slug: existing.slug,
        title: existing.title,
        summary: existing.summary,
        topicCategory: existing.topicCategory,
        sections: existing.sections,
        relatedSpecialitySlugs: existing.relatedSpecialitySlugs,
        relatedTreatmentSlugs: existing.relatedTreatmentSlugs,
        featuredMediaAssetKey: existing.featuredMediaAssetKey,
        authorDisplayName: existing.authorDisplayName,
        authorRole: existing.authorRole,
        medicalReviewerStaffId: existing.medicalReviewerStaffId,
        medicalReviewerPublicName: existing.medicalReviewerPublicName,
        sourceReferences: existing.sourceReferences,
        clinicalReviewStatus: existing.clinicalReviewStatus,
        clinicalReviewedAt: existing.clinicalReviewedAt,
        reverificationDueAt: existing.reverificationDueAt,
        status: nextStatus,
        scheduledPublishAt: null,
        publishedAt: input.action === 'PUBLISH' ? now : existing.publishedAt,
        seoTitle: existing.seoTitle,
        seoDescription: existing.seoDescription,
        estimatedReadingMinutes: existing.estimatedReadingMinutes,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: `cms.health_article_${input.action.toLowerCase()}`,
        resourceType: 'health_article',
        resourceId: saved.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { slug: saved.slug, status: saved.status },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await enqueueKnowledgeSourceOutboxEvent(repos, {
        sourceIdentifier: saved.id,
        contentType: 'health_article',
        contentRevision: saved.version,
        locale: 'en',
        publicUrl: `/health-library/${saved.slug}`,
        publicationStatus: saved.status,
        verificationStatus: 'verified',
        lastUpdatedAtIso: now.toISOString(),
        contentPayloadForChecksum: { title: saved.title, summary: saved.summary },
        knowledgeEligible: true,
        action:
          input.action === 'PUBLISH'
            ? 'published'
            : input.action === 'ARCHIVE'
              ? 'archived'
              : 'unpublished',
        correlationId: input.correlationId,
      });

      return saved;
    },
  );

  await revalidatePublicHospitalPages({ tags: [PUBLIC_CACHE_TAGS.cms] });
  return updated;
}

export async function listAnnouncementsForAdmin(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<HospitalAnnouncementEntity>> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  return uow.getReadRepositories().cmsContent.listCmsAnnouncements();
}

export async function saveAnnouncementByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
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
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<HospitalAnnouncementEntity> {
  requireStaffPermission(input.caller, 'content.update', input.correlationId);
  if (input.publish) {
    requireStaffPermission(input.caller, 'content.publish', input.correlationId);
  }
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const startsAt = new Date(input.startsAtIso);
  const expiresAt = input.expiresAtIso ? new Date(input.expiresAtIso) : null;
  if (Number.isNaN(startsAt.getTime()) || (expiresAt && expiresAt <= startsAt)) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Announcement start and expiry timestamps are invalid.',
    });
  }

  const saved = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const ann = await repos.cmsContent.upsertCmsAnnouncement({
        announcementId: input.announcementId,
        expectedVersion: input.expectedVersion,
        title: cleanLocalized(input.title),
        message: cleanLocalized(input.message),
        category: input.category,
        applicablePages: input.applicablePages,
        startsAt,
        expiresAt,
        priority: input.priority ?? 10,
        status: input.publish ? 'PUBLISHED' : 'DRAFT',
      });
      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'cms.announcement_saved',
        resourceType: 'hospital_announcement',
        resourceId: ann.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { category: ann.category, status: ann.status },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });
      return ann;
    },
  );
  await revalidatePublicHospitalPages({ tags: [PUBLIC_CACHE_TAGS.cms] });
  return saved;
}

export async function listFaqsForAdmin(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<CmsFaqEntity>> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  return uow.getReadRepositories().cmsContent.listCmsFaqs();
}

export async function saveOrReviewFaqByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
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
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<CmsFaqEntity> {
  requireStaffPermission(input.caller, 'content.update', input.correlationId);
  if (input.approveClinically) {
    requireStaffPermission(input.caller, 'medical_content.review', input.correlationId);
  }
  if (input.publish) {
    requireStaffPermission(input.caller, 'content.publish', input.correlationId);
  }

  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const saved = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const existing = input.faqId
        ? await repos.cmsContent.findCmsFaqById(input.faqId)
        : null;
      const clinicalApproved = input.approveClinically
        ? true
        : existing?.clinicalReviewApproved ?? false;

      if (input.publish && input.clinicalReviewRequired && !clinicalApproved) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage:
            'Medical FAQ answers require clinical review sign-off before public publication.',
        });
      }

      const faq = await repos.cmsContent.upsertCmsFaq({
        faqId: input.faqId,
        expectedVersion: input.expectedVersion,
        categorySlug: input.categorySlug,
        relatedPagePath:
          sanitizeApprovedLinkUrl(input.relatedPagePath, { allowExternal: false }) ?? '/faq',
        question: cleanLocalized(input.question),
        answer: cleanLocalized(input.answer),
        displayOrder: input.displayOrder ?? 100,
        clinicalReviewRequired: input.clinicalReviewRequired,
        clinicalReviewApproved: clinicalApproved,
        reviewedByStaffId: input.approveClinically
          ? input.caller.staff.id
          : (existing?.reviewedByStaffId ?? null),
        lastReviewedAt: input.approveClinically ? now : (existing?.lastReviewedAt ?? null),
        knowledgeEligible: input.knowledgeEligible ?? true,
        status: input.publish ? 'PUBLISHED' : 'DRAFT',
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'cms.faq_saved',
        resourceType: 'cms_faq',
        resourceId: faq.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          categorySlug: faq.categorySlug,
          status: faq.status,
          clinicalReviewApproved: faq.clinicalReviewApproved,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      if (faq.knowledgeEligible) {
        await enqueueKnowledgeSourceOutboxEvent(repos, {
          sourceIdentifier: faq.id,
          contentType: `faq:${faq.categorySlug}`,
          contentRevision: faq.version,
          locale: 'en',
          publicUrl: faq.relatedPagePath,
          publicationStatus: faq.status,
          verificationStatus: faq.clinicalReviewApproved ? 'verified' : 'provisional',
          lastUpdatedAtIso: now.toISOString(),
          contentPayloadForChecksum: { question: faq.question, answer: faq.answer },
          knowledgeEligible: faq.knowledgeEligible,
          action: faq.status === 'PUBLISHED' ? 'published' : 'unpublished',
          correlationId: input.correlationId,
        });
      }

      return faq;
    },
  );

  await revalidatePublicHospitalPages({ tags: [PUBLIC_CACHE_TAGS.cms] });
  return saved;
}

export async function listPatientExperiencesForAdmin(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<CmsPatientExperienceEntity>> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  return uow.getReadRepositories().cmsContent.listCmsPatientExperiences();
}

export async function savePatientExperienceByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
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
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<CmsPatientExperienceEntity> {
  requireStaffPermission(input.caller, 'content.update', input.correlationId);
  if (input.status === 'PUBLISHED') {
    requireStaffPermission(input.caller, 'content.publish', input.correlationId);
    if (!input.consentApproved || input.verificationStatus !== 'verified') {
      throw new DomainError({
        code: 'VALIDATION_ERROR',
        correlationId: input.correlationId,
        internalMessage:
          'Patient experiences cannot be published without verified permission and source verification.',
      });
    }
  }

  const saved = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const rec = await repos.cmsContent.upsertCmsPatientExperience({
        experienceId: input.experienceId,
        expectedVersion: input.expectedVersion,
        displayNameOrInitials: stripDangerousHtml(input.displayNameOrInitials),
        excerpt: cleanLocalized(input.excerpt),
        sourceLabel: stripDangerousHtml(input.sourceLabel),
        originalReviewDateIso: input.originalReviewDateIso ?? null,
        consentApproved: input.consentApproved,
        isSnapshotMetricOnly: input.isSnapshotMetricOnly,
        verificationStatus: input.verificationStatus,
        displayOrder: input.displayOrder ?? 100,
        status: input.status,
      });
      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'cms.patient_experience_saved',
        resourceType: 'patient_experience',
        resourceId: rec.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          consentApproved: rec.consentApproved,
          status: rec.status,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });
      return rec;
    },
  );
  await revalidatePublicHospitalPages({ tags: [PUBLIC_CACHE_TAGS.cms] });
  return saved;
}

export async function listCareerOpeningsForAdmin(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<CmsCareerOpeningEntity>> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  return uow.getReadRepositories().cmsContent.listCmsCareerOpenings();
}

export async function saveCareerOpeningByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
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
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<CmsCareerOpeningEntity> {
  requireStaffPermission(input.caller, 'content.update', input.correlationId);
  if (input.status === 'PUBLISHED') {
    requireStaffPermission(input.caller, 'content.publish', input.correlationId);
  }
  const saved = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const rec = await repos.cmsContent.upsertCmsCareerOpening({
        careerId: input.careerId,
        expectedVersion: input.expectedVersion,
        slug: input.slug.trim().toLowerCase(),
        title: cleanLocalized(input.title),
        department: cleanLocalized(input.department),
        employmentType: input.employmentType,
        location: cleanLocalized(input.location),
        description: cleanLocalized(input.description),
        qualificationRequirements: input.qualificationRequirements.map(cleanLocalized),
        experienceRequirements: input.experienceRequirements
          ? cleanLocalized(input.experienceRequirements)
          : null,
        applicationInstructions: cleanLocalized(input.applicationInstructions),
        opensAtIso: input.opensAtIso ?? null,
        closesAtIso: input.closesAtIso ?? null,
        vacancyStatus: input.vacancyStatus,
        status: input.status,
      });
      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'cms.career_opening_saved',
        resourceType: 'career_opening',
        resourceId: rec.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { slug: rec.slug, vacancyStatus: rec.vacancyStatus, status: rec.status },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });
      return rec;
    },
  );
  await revalidatePublicHospitalPages({ tags: [PUBLIC_CACHE_TAGS.cms] });
  return saved;
}

export async function listLegalDocumentsForAdmin(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<CmsLegalDocumentEntity>> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  return uow.getReadRepositories().cmsContent.listCmsLegalDocuments();
}

export async function createLegalDocumentVersionByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly documentType: CmsLegalDocumentEntity['documentType'];
    readonly versionTag: string;
    readonly title: LocalizedText;
    readonly subtitle: LocalizedText;
    readonly sections: ReadonlyArray<LegalDocumentSection>;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<CmsLegalDocumentEntity> {
  requireStaffPermission(input.caller, 'content.create', input.correlationId);
  const cleanTitle = cleanLocalized(input.title);
  const cleanSubtitle = cleanLocalized(input.subtitle);
  const cleanSections = input.sections.map((s) => ({
    id: s.id,
    heading: cleanLocalized(s.heading),
    paragraphs: s.paragraphs.map(cleanLocalized),
    ...(s.bullets ? { bullets: s.bullets.map(cleanLocalized) } : {}),
  }));
  const contentChecksum = createHash('sha256')
    .update(JSON.stringify({ cleanTitle, cleanSubtitle, cleanSections }))
    .digest('hex');

  return uow.inTransaction({ correlationId: input.correlationId }, async (repos) => {
    const created = await repos.cmsContent.createCmsLegalDocumentVersion({
      documentType: input.documentType,
      versionTag: stripDangerousHtml(input.versionTag),
      contentChecksum,
      title: cleanTitle,
      subtitle: cleanSubtitle,
      sections: cleanSections,
    });
    await repos.auditEvents.append({
      actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
      actorId: input.caller.staff.id,
      action: 'cms.legal_version_created',
      resourceType: 'legal_document',
      resourceId: created.id,
      correlationId: input.correlationId,
      sanitizedChangeMetadata: {
        documentType: created.documentType,
        versionTag: created.versionTag,
      },
      outcome: 'success',
      ipHash: input.ipHash ?? null,
    });
    return created;
  });
}

export async function reviewOrPublishLegalDocumentByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly legalId: string;
    readonly expectedVersion: number;
    readonly action: 'SUBMIT' | 'LEGAL_APPROVE' | 'LEGAL_REJECT' | 'PUBLISH' | 'UNPUBLISH';
    readonly effectiveAtIso?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<CmsLegalDocumentEntity> {
  if (input.action === 'SUBMIT') {
    requireStaffPermission(input.caller, 'content.update', input.correlationId);
  } else if (input.action === 'LEGAL_APPROVE' || input.action === 'LEGAL_REJECT') {
    requireStaffPermission(input.caller, 'legal_content.review', input.correlationId);
  } else {
    requireStaffPermission(input.caller, 'legal_content.publish', input.correlationId);
  }
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const updated = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const existing = await repos.cmsContent.findCmsLegalDocumentById(input.legalId);
      if (!existing) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Legal document version not found.',
        });
      }
      if (input.action === 'PUBLISH' && existing.legalReviewStatus !== 'approved') {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage:
            'Authorised legal review approval is required before publishing any legal document.',
        });
      }

      const nextDoc = await repos.cmsContent.updateCmsLegalDocument({
        legalId: existing.id,
        expectedVersion: input.expectedVersion,
        legalReviewStatus:
          input.action === 'SUBMIT'
            ? 'pending_review'
            : input.action === 'LEGAL_APPROVE'
              ? 'approved'
              : input.action === 'LEGAL_REJECT'
                ? 'rejected'
                : existing.legalReviewStatus,
        reviewedByStaffId:
          input.action === 'LEGAL_APPROVE' || input.action === 'LEGAL_REJECT'
            ? input.caller.staff.id
            : existing.reviewedByStaffId,
        approvedByStaffId:
          input.action === 'PUBLISH' ? input.caller.staff.id : existing.approvedByStaffId,
        effectiveAt: input.effectiveAtIso
          ? new Date(input.effectiveAtIso)
          : input.action === 'PUBLISH'
            ? (existing.effectiveAt ?? now)
            : existing.effectiveAt,
        status:
          input.action === 'SUBMIT'
            ? 'PENDING_REVIEW'
            : input.action === 'LEGAL_APPROVE'
              ? 'APPROVED'
              : input.action === 'LEGAL_REJECT'
                ? 'CHANGES_REQUESTED'
                : input.action === 'PUBLISH'
                  ? 'PUBLISHED'
                  : 'UNPUBLISHED',
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: `cms.legal_${input.action.toLowerCase()}`,
        resourceType: 'legal_document',
        resourceId: nextDoc.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          documentType: nextDoc.documentType,
          versionTag: nextDoc.versionTag,
          legalReviewStatus: nextDoc.legalReviewStatus,
          status: nextDoc.status,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return nextDoc;
    },
  );

  await revalidatePublicHospitalPages({ tags: [PUBLIC_CACHE_TAGS.cms] });
  return updated;
}

export async function listSeoAndRedirectsForAdmin(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<{
  readonly seoRecords: ReadonlyArray<CmsSeoMetadataEntity>;
  readonly redirects: ReadonlyArray<CmsRedirectEntity>;
}> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  const cms = uow.getReadRepositories().cmsContent;
  const [seoRecords, redirects] = await Promise.all([
    cms.listCmsSeoMetadata(),
    cms.listCmsRedirects(),
  ]);
  return { seoRecords, redirects };
}

export async function saveSeoMetadataByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly seoId?: string;
    readonly expectedVersion?: number;
    readonly routePath: string;
    readonly pageTitle: LocalizedText;
    readonly metaDescription: LocalizedText;
    readonly canonicalUrl?: string | null;
    readonly ogTitle?: LocalizedText | null;
    readonly ogDescription?: LocalizedText | null;
    readonly ogImageAssetKey?: string | null;
    readonly indexable: boolean;
    readonly includeInSitemap: boolean;
    readonly status: ContentLifecycleStatus;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<CmsSeoMetadataEntity> {
  requireStaffPermission(input.caller, 'seo.manage', input.correlationId);
  if (input.status === 'PUBLISHED') {
    requireStaffPermission(input.caller, 'content.publish', input.correlationId);
  }
  const safePath = sanitizeApprovedLinkUrl(input.routePath, { allowExternal: false });
  if (!safePath || safePath.startsWith('/admin') || safePath.startsWith('/api')) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'SEO records only permit valid public site-relative paths.',
    });
  }

  const saved = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const seo = await repos.cmsContent.upsertCmsSeoMetadata({
        seoId: input.seoId,
        expectedVersion: input.expectedVersion,
        routePath: safePath,
        pageTitle: cleanLocalized(input.pageTitle),
        metaDescription: cleanLocalized(input.metaDescription),
        canonicalUrl: input.canonicalUrl
          ? sanitizeApprovedLinkUrl(input.canonicalUrl, { allowExternal: true })
          : null,
        ogTitle: input.ogTitle ? cleanLocalized(input.ogTitle) : null,
        ogDescription: input.ogDescription ? cleanLocalized(input.ogDescription) : null,
        ogImageAssetKey: input.ogImageAssetKey ?? null,
        indexable: input.indexable,
        includeInSitemap: input.includeInSitemap && input.indexable,
        structuredDataConfig: null,
        status: input.status,
      });
      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'cms.seo_metadata_saved',
        resourceType: 'seo_metadata',
        resourceId: seo.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          routePath: seo.routePath,
          indexable: seo.indexable,
          status: seo.status,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });
      return seo;
    },
  );

  await revalidatePublicHospitalPages({ tags: [PUBLIC_CACHE_TAGS.cms] });
  return saved;
}

export async function createRedirectRuleByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly sourcePath: string;
    readonly destinationPath: string;
    readonly statusCode: 301 | 302;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<CmsRedirectEntity> {
  requireStaffPermission(input.caller, 'seo.manage', input.correlationId);
  return uow.inTransaction({ correlationId: input.correlationId }, async (repos) => {
    const existing = await repos.cmsContent.listCmsRedirects();
    const check = validateSlugAndRedirectRule({
      sourcePath: input.sourcePath,
      destinationPath: input.destinationPath,
      existingRedirects: existing,
    });
    if (!check.valid) {
      throw new DomainError({
        code: 'VALIDATION_ERROR',
        correlationId: input.correlationId,
        internalMessage: check.reason ?? 'Invalid redirect rule.',
      });
    }
    const created = await repos.cmsContent.createCmsRedirect({
      sourcePath: input.sourcePath.trim(),
      destinationPath: input.destinationPath.trim(),
      statusCode: input.statusCode,
      createdByStaffId: input.caller.staff.id,
    });
    await repos.auditEvents.append({
      actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
      actorId: input.caller.staff.id,
      action: 'cms.redirect_created',
      resourceType: 'cms_redirect',
      resourceId: created.id,
      correlationId: input.correlationId,
      sanitizedChangeMetadata: {
        sourcePath: created.sourcePath,
        destinationPath: created.destinationPath,
      },
      outcome: 'success',
      ipHash: input.ipHash ?? null,
    });
    return created;
  });
}
