import 'server-only';
import type {
  CmsApprovalDecision,
  CmsContentPageEntity,
  CmsContentRevisionEntity,
  CmsOverviewDashboardMetricsDTO,
  CmsTreatmentEntity,
  ContentLifecycleStatus,
  ExtendedManagedMediaAssetEntity,
  GalleryAlbumEntity,
  GalleryAlbumItemEntity,
  HospitalFacilityEntity,
  HospitalFactEntity,
  StructuredContentBlock,
} from '@/domain/admin/cms-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock } from '@/lib/date-time/hospital-time';
import {
  sanitizeApprovedLinkUrl,
  type sanitizeRichTextParagraphs,
  stripDangerousHtml,
} from '@/lib/security/sanitize-rich-text';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';
import { enqueueKnowledgeSourceOutboxEvent } from './cms-knowledge-publication-service';
import {
  isCloudflareR2Configured,
  prepareR2MediaUploadContract,
} from './media-storage-adapter';
import { PUBLIC_CACHE_TAGS, revalidatePublicHospitalPages } from './public-content-invalidation-service';
import {
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from './staff-authorisation-service';

function sanitizeLocalized(pair: LocalizedText): LocalizedText {
  return {
    en: stripDangerousHtml(pair.en),
    te: stripDangerousHtml(pair.te),
  };
}

export function sanitizeContentBlocks(
  blocks: ReadonlyArray<StructuredContentBlock>,
  correlationId: string,
): ReadonlyArray<StructuredContentBlock> {
  return blocks.map((b, idx) => {
    let safeLink: string | null | undefined = b.linkHref;
    if (b.linkHref && b.linkHref.trim()) {
      const checked = sanitizeApprovedLinkUrl(b.linkHref, { allowExternal: true });
      if (!checked) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId,
          internalMessage: `Unsafe destination URL in block "${b.id}". Only internal paths or http(s) URLs are allowed.`,
        });
      }
      safeLink = checked;
    }
    return {
      ...b,
      order: idx,
      ...(b.title ? { title: sanitizeLocalized(b.title) } : {}),
      ...(b.body ? { body: sanitizeLocalized(b.body) } : {}),
      ...(b.linkLabel ? { linkLabel: sanitizeLocalized(b.linkLabel) } : {}),
      ...(b.items
        ? {
          items: b.items
            .map((item) => sanitizeLocalized(item))
            .filter((item) => item.en.length > 0 || item.te.length > 0),
        }
        : {}),
      ...(safeLink !== undefined ? { linkHref: safeLink } : {}),
    };
  });
}

export async function getCmsOverviewDashboardMetrics(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<CmsOverviewDashboardMetricsDTO> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  const cms = uow.getReadRepositories().cmsContent;
  const [
    pages,
    treatments,
    facilities,
    articles,
    media,
    facts,
    faqs,
    legalDocs,
  ] = await Promise.all([
    cms.listContentPages(),
    cms.listCmsTreatments(),
    cms.listCmsFacilities(),
    cms.listCmsHealthArticles(),
    cms.listExtendedMediaAssets({ includeArchived: false }),
    cms.listHospitalFacts(),
    cms.listCmsFaqs(),
    cms.listCmsLegalDocuments(),
  ]);

  const now = new Date();
  const isDue = (dt: Date | null) => Boolean(dt && dt <= now);

  const recentlyUpdated = [
    ...pages.map((p) => ({
      entityType: 'page',
      entityId: p.id,
      label: p.title.en,
      status: p.status,
      updatedAtIso: p.updatedAt.toISOString(),
    })),
    ...articles.map((a) => ({
      entityType: 'health_article',
      entityId: a.id,
      label: a.title.en,
      status: a.status,
      updatedAtIso: a.updatedAt.toISOString(),
    })),
    ...treatments.map((t) => ({
      entityType: 'treatment',
      entityId: t.id,
      label: t.name.en,
      status: t.status,
      updatedAtIso: t.updatedAt.toISOString(),
    })),
    ...facilities.map((f) => ({
      entityType: 'facility',
      entityId: f.id,
      label: f.name.en,
      status: f.status,
      updatedAtIso: f.updatedAt.toISOString(),
    })),
  ]
    .sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso))
    .slice(0, 10);

  return {
    publishedPages: pages.filter((p) => p.status === 'PUBLISHED').length,
    draftItems:
      pages.filter((p) => p.status === 'DRAFT').length +
      treatments.filter((t) => t.status === 'DRAFT').length +
      articles.filter((a) => a.status === 'DRAFT').length +
      facilities.filter((f) => f.status === 'DRAFT').length,
    awaitingEditorialReview:
      pages.filter((p) => p.status === 'PENDING_REVIEW').length +
      articles.filter((a) => a.status === 'PENDING_REVIEW').length,
    awaitingClinicalReview:
      pages.filter((p) => p.requiresClinicalReview && p.clinicalReviewStatus === 'pending').length +
      treatments.filter((t) => t.clinicalReviewStatus === 'pending').length +
      articles.filter((a) => a.clinicalReviewStatus === 'pending_review').length +
      faqs.filter((f) => f.clinicalReviewRequired && !f.clinicalReviewApproved).length,
    awaitingLegalReview: legalDocs.filter(
      (l) => l.legalReviewStatus === 'pending_review' || l.status === 'PENDING_REVIEW',
    ).length,
    scheduledPublications:
      pages.filter((p) => p.status === 'SCHEDULED').length +
      articles.filter((a) => a.status === 'SCHEDULED').length,
    publishedHealthArticles: articles.filter((a) => a.status === 'PUBLISHED').length,
    approvedMediaAssets: media.filter((m) => m.publicationEligible && m.consentApproved).length,
    pendingTranslationReviews: pages.filter((p) => p.translationStatus !== 'complete').length,
    reverificationDueCount:
      pages.filter((p) => isDue(p.reverificationDueAt)).length +
      facts.filter((f) => isDue(f.reverificationDueAt)).length +
      treatments.filter((t) => isDue(t.reverificationDueAt)).length +
      articles.filter((a) => isDue(a.reverificationDueAt)).length,
    storageProviderStatus: isCloudflareR2Configured()
      ? 'configured'
      : 'storage_unavailable',
    scheduledPublicationWorkerActive: false,
    recentlyUpdated,
  };
}

export async function listContentPagesForAdmin(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<CmsContentPageEntity>> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  return uow.getReadRepositories().cmsContent.listContentPages();
}

export async function getContentPageWithRevisionsForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly pageId: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
) {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  const cms = uow.getReadRepositories().cmsContent;
  const page = await cms.findContentPageById(input.pageId);
  if (!page) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: `Content page ${input.pageId} not found.`,
    });
  }
  const [revisions, approvals] = await Promise.all([
    cms.listRevisionsForEntity('cms_page', page.id),
    cms.listApprovalsForEntity('cms_page', page.id),
  ]);
  return { page, revisions, approvals };
}

export async function saveContentPageDraftByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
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
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly page: CmsContentPageEntity;
  readonly revision: CmsContentRevisionEntity;
}> {
  if (input.pageId) {
    requireStaffPermission(input.caller, 'content.update', input.correlationId);
  } else {
    requireStaffPermission(input.caller, 'content.create', input.correlationId);
  }

  const cleanTitle = sanitizeLocalized(input.title);
  if (!cleanTitle.en.trim()) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'English page title is required.',
    });
  }

  const cleanSummary = input.summary ? sanitizeLocalized(input.summary) : null;
  const cleanBlocks = sanitizeContentBlocks(input.draftBlocks, input.correlationId);
  const translationComplete = Boolean(
    cleanTitle.te.trim() &&
    cleanBlocks.every(
      (b) => (!b.title || b.title.te.trim().length > 0) && (!b.body || b.body.te.trim().length > 0),
    ),
  );
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction({ correlationId: input.correlationId }, async (repos) => {
    const saved = await repos.cmsContent.upsertContentPageDraft({
      pageId: input.pageId,
      expectedVersion: input.expectedVersion,
      pageKey: input.pageKey.trim().toLowerCase(),
      slug: input.slug.trim(),
      title: cleanTitle,
      summary: cleanSummary,
      requiresClinicalReview: Boolean(input.requiresClinicalReview),
      translationStatus: translationComplete ? 'complete' : 'missing_te',
      draftBlocks: cleanBlocks,
      draftPayload: input.draftPayload ?? {},
      editedByStaffId: input.caller.staff.id,
      knowledgeEligible: input.knowledgeEligible ?? true,
      nextStatus: input.submitForReview ? 'PENDING_REVIEW' : undefined,
    });

    const revision = await repos.cmsContent.appendRevision({
      entityType: 'cms_page',
      entityId: saved.id,
      revisionNumber: saved.currentRevisionNumber,
      authorStaffId: input.caller.staff.id,
      changeSummary: stripDangerousHtml(input.changeSummary || 'Draft revision saved'),
      snapshotPayload: {
        title: saved.title,
        summary: saved.summary,
        blocks: saved.draftBlocks,
        payload: saved.draftPayload,
      },
      reviewStatus: saved.clinicalReviewStatus,
      publicationStatus: input.submitForReview ? 'PENDING_REVIEW' : 'DRAFT',
    });

    await repos.auditEvents.append({
      actorType,
      actorId: input.caller.staff.id,
      action: input.submitForReview ? 'cms.page_submitted_for_review' : 'cms.page_draft_saved',
      resourceType: 'cms_page',
      resourceId: saved.id,
      correlationId: input.correlationId,
      sanitizedChangeMetadata: {
        pageKey: saved.pageKey,
        revisionNumber: revision.revisionNumber,
        status: saved.status,
      },
      outcome: 'success',
      ipHash: input.ipHash ?? null,
    });

    return { page: saved, revision };
  });
}

export async function reviewContentPageByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly pageId: string;
    readonly expectedVersion: number;
    readonly approvalKind: 'editorial' | 'clinical' | 'translation';
    readonly decision: CmsApprovalDecision;
    readonly reviewNotes?: string | null;
    readonly reverificationDueAtIso?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<CmsContentPageEntity> {
  if (input.approvalKind === 'clinical') {
    requireStaffPermission(input.caller, 'medical_content.review', input.correlationId);
  } else {
    requireStaffPermission(input.caller, 'content.review', input.correlationId);
  }

  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction({ correlationId: input.correlationId }, async (repos) => {
    const page = await repos.cmsContent.findContentPageById(input.pageId);
    if (!page) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        correlationId: input.correlationId,
        internalMessage: `Content page ${input.pageId} not found.`,
      });
    }

    // Separate independent review from author editing where independent clinical/editorial sign-off applies
    if (
      page.lastEditedByStaffId === input.caller.staff.id &&
      input.approvalKind === 'clinical' &&
      input.decision === 'APPROVE'
    ) {
      throw new DomainError({
        code: 'ACCESS_DENIED',
        correlationId: input.correlationId,
        internalMessage: 'Authors cannot clinically approve their own edited content revision.',
      });
    }

    const dueAt = input.reverificationDueAtIso
      ? new Date(input.reverificationDueAtIso)
      : null;

    await repos.cmsContent.recordApprovalDecision({
      entityType: 'cms_page',
      entityId: page.id,
      revisionNumber: page.currentRevisionNumber,
      approvalKind: input.approvalKind,
      reviewerStaffId: input.caller.staff.id,
      decision: input.decision,
      reviewNotes: input.reviewNotes ? stripDangerousHtml(input.reviewNotes) : null,
      reverificationDueAt: dueAt,
    });

    const nextStatus: ContentLifecycleStatus =
      input.decision === 'CHANGES_REQUESTED'
        ? 'CHANGES_REQUESTED'
        : input.decision === 'REJECT'
          ? 'DRAFT'
          : page.status === 'PUBLISHED'
            ? 'PUBLISHED'
            : 'APPROVED';

    const updated = await repos.cmsContent.updateContentPageLifecycle({
      pageId: page.id,
      expectedVersion: input.expectedVersion,
      status: nextStatus,
      ...(input.approvalKind === 'clinical'
        ? {
          clinicalReviewStatus:
            input.decision === 'APPROVE' ? 'approved' : 'rejected',
          clinicalReviewedByStaffId: input.caller.staff.id,
          clinicalReviewedAt: now,
          reverificationDueAt: dueAt,
        }
        : {}),
      ...(input.approvalKind === 'translation'
        ? {
          translationStatus:
            input.decision === 'APPROVE' ? 'complete' : 'pending_review',
        }
        : {}),
      lastApprovedByStaffId:
        input.decision === 'APPROVE' ? input.caller.staff.id : page.lastApprovedByStaffId,
    });

    await repos.auditEvents.append({
      actorType,
      actorId: input.caller.staff.id,
      action: `cms.page_${input.approvalKind}_review`,
      resourceType: 'cms_page',
      resourceId: page.id,
      correlationId: input.correlationId,
      sanitizedChangeMetadata: {
        decision: input.decision,
        revisionNumber: page.currentRevisionNumber,
      },
      outcome: 'success',
      ipHash: input.ipHash ?? null,
    });

    return updated;
  });
}

export async function publishOrScheduleContentPageByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly pageId: string;
    readonly expectedVersion: number;
    readonly action: 'PUBLISH' | 'SCHEDULE' | 'UNPUBLISH' | 'ARCHIVE';
    readonly scheduledPublishAtIso?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<CmsContentPageEntity> {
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
      const page = await repos.cmsContent.findContentPageById(input.pageId);
      if (!page) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: `Content page ${input.pageId} not found.`,
        });
      }

      if (input.action === 'PUBLISH' || input.action === 'SCHEDULE') {
        if (page.requiresClinicalReview && page.clinicalReviewStatus !== 'approved') {
          throw new DomainError({
            code: 'VALIDATION_ERROR',
            correlationId: input.correlationId,
            internalMessage:
              'Clinical review approval is required before publishing clinical content.',
          });
        }
        if (page.reverificationDueAt && page.reverificationDueAt < now) {
          throw new DomainError({
            code: 'VALIDATION_ERROR',
            correlationId: input.correlationId,
            internalMessage:
              'Clinical approval expired; fresh medical verification is required before publication.',
          });
        }
      }

      if (input.action === 'SCHEDULE') {
        const targetTime = input.scheduledPublishAtIso
          ? new Date(input.scheduledPublishAtIso)
          : null;
        if (!targetTime || Number.isNaN(targetTime.getTime()) || targetTime <= now) {
          throw new DomainError({
            code: 'VALIDATION_ERROR',
            correlationId: input.correlationId,
            internalMessage: 'Scheduled publication time must be a valid future ISO timestamp.',
          });
        }
        const scheduled = await repos.cmsContent.updateContentPageLifecycle({
          pageId: page.id,
          expectedVersion: input.expectedVersion,
          status: 'SCHEDULED',
          scheduledPublishAt: targetTime,
        });
        await repos.auditEvents.append({
          actorType,
          actorId: input.caller.staff.id,
          action: 'cms.page_scheduled',
          resourceType: 'cms_page',
          resourceId: scheduled.id,
          correlationId: input.correlationId,
          sanitizedChangeMetadata: {
            scheduledPublishAtIso: targetTime.toISOString(),
          },
          outcome: 'success',
          ipHash: input.ipHash ?? null,
        });
        return scheduled;
      }

      const isPublishing = input.action === 'PUBLISH';
      const nextStatus: ContentLifecycleStatus =
        isPublishing
          ? 'PUBLISHED'
          : input.action === 'ARCHIVE'
            ? 'ARCHIVED'
            : 'UNPUBLISHED';

      const saved = await repos.cmsContent.updateContentPageLifecycle({
        pageId: page.id,
        expectedVersion: input.expectedVersion,
        status: nextStatus,
        ...(isPublishing
          ? {
            publishedBlocks: page.draftBlocks,
            publishedPayload: page.draftPayload,
            publishedAt: now,
            scheduledPublishAt: null,
          }
          : {}),
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: `cms.page_${input.action.toLowerCase()}`,
        resourceType: 'cms_page',
        resourceId: saved.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          pageKey: saved.pageKey,
          revisionNumber: saved.currentRevisionNumber,
          status: saved.status,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      if (saved.knowledgeEligible) {
        await enqueueKnowledgeSourceOutboxEvent(repos, {
          sourceIdentifier: saved.id,
          contentType: `cms_page:${saved.pageKey}`,
          contentRevision: saved.currentRevisionNumber,
          locale: 'en',
          publicUrl: saved.slug.startsWith('/') ? saved.slug : `/${saved.slug}`,
          publicationStatus: saved.status,
          verificationStatus: saved.requiresClinicalReview ? 'verified' : 'provisional',
          lastUpdatedAtIso: now.toISOString(),
          contentPayloadForChecksum: saved.publishedBlocks ?? saved.draftBlocks,
          knowledgeEligible: saved.knowledgeEligible,
          action: isPublishing
            ? page.publishedAt
              ? 'updated'
              : 'published'
            : input.action === 'ARCHIVE'
              ? 'archived'
              : 'unpublished',
          correlationId: input.correlationId,
        });
      }

      return saved;
    },
  );

  await revalidatePublicHospitalPages({ tags: [PUBLIC_CACHE_TAGS.cms] });
  return updated;
}

export async function restoreContentRevisionByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly pageId: string;
    readonly expectedVersion: number;
    readonly revisionId: string;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly page: CmsContentPageEntity;
  readonly revision: CmsContentRevisionEntity;
}> {
  requireStaffPermission(input.caller, 'content.update', input.correlationId);
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction({ correlationId: input.correlationId }, async (repos) => {
    const [page, targetRev] = await Promise.all([
      repos.cmsContent.findContentPageById(input.pageId),
      repos.cmsContent.findRevisionById(input.revisionId),
    ]);
    if (!page || !targetRev || targetRev.entityId !== page.id) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        correlationId: input.correlationId,
        internalMessage: 'Target content page or revision not found.',
      });
    }

    const snap = targetRev.snapshotPayload as {
      readonly title?: LocalizedText;
      readonly summary?: LocalizedText | null;
      readonly blocks?: ReadonlyArray<StructuredContentBlock>;
      readonly payload?: Readonly<Record<string, unknown>>;
    };

    // Section 10: Restoring ALWAYS creates a fresh DRAFT revision and requires fresh review; never publishes directly!
    const restored = await repos.cmsContent.upsertContentPageDraft({
      pageId: page.id,
      expectedVersion: input.expectedVersion,
      pageKey: page.pageKey,
      slug: page.slug,
      title: snap.title ?? page.title,
      summary: snap.summary ?? page.summary,
      requiresClinicalReview: page.requiresClinicalReview,
      translationStatus: page.translationStatus,
      draftBlocks: snap.blocks ?? page.draftBlocks,
      draftPayload: snap.payload ?? page.draftPayload,
      editedByStaffId: input.caller.staff.id,
      knowledgeEligible: page.knowledgeEligible,
      nextStatus: 'DRAFT',
    });

    const newRevision = await repos.cmsContent.appendRevision({
      entityType: 'cms_page',
      entityId: restored.id,
      revisionNumber: restored.currentRevisionNumber,
      authorStaffId: input.caller.staff.id,
      changeSummary: `Restored revision #${targetRev.revisionNumber} into draft`,
      snapshotPayload: targetRev.snapshotPayload,
      reviewStatus: restored.clinicalReviewStatus,
      publicationStatus: 'DRAFT',
    });

    await repos.auditEvents.append({
      actorType,
      actorId: input.caller.staff.id,
      action: 'cms.revision_restored_to_draft',
      resourceType: 'cms_page',
      resourceId: restored.id,
      correlationId: input.correlationId,
      sanitizedChangeMetadata: {
        restoredFromRevision: targetRev.revisionNumber,
        newRevisionNumber: newRevision.revisionNumber,
      },
      outcome: 'success',
      ipHash: input.ipHash ?? null,
    });

    return { page: restored, revision: newRevision };
  });
}

export async function listHospitalFactsForAdmin(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<HospitalFactEntity>> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  return uow.getReadRepositories().cmsContent.listHospitalFacts();
}

export async function saveHospitalFactDraftByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly factId?: string;
    readonly expectedVersion?: number;
    readonly factKey: string;
    readonly category: HospitalFactEntity['category'];
    readonly label: LocalizedText;
    readonly value: LocalizedText;
    readonly sourceReference: string;
    readonly isPubliclyVisible: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<HospitalFactEntity> {
  requireStaffPermission(input.caller, 'content.update', input.correlationId);
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  return uow.inTransaction({ correlationId: input.correlationId }, async (repos) => {
    const fact = await repos.cmsContent.upsertHospitalFact({
      factId: input.factId,
      expectedVersion: input.expectedVersion,
      factKey: input.factKey.trim(),
      category: input.category,
      label: sanitizeLocalized(input.label),
      value: sanitizeLocalized(input.value),
      sourceReference: stripDangerousHtml(input.sourceReference),
      isPubliclyVisible: input.isPubliclyVisible,
    });
    await repos.auditEvents.append({
      actorType,
      actorId: input.caller.staff.id,
      action: 'cms.hospital_fact_updated',
      resourceType: 'hospital_fact',
      resourceId: fact.id,
      correlationId: input.correlationId,
      sanitizedChangeMetadata: {
        factKey: fact.factKey,
        verificationStatus: fact.verificationStatus,
      },
      outcome: 'success',
      ipHash: input.ipHash ?? null,
    });
    return fact;
  });
}

export async function verifyHospitalFactByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly factId: string;
    readonly expectedVersion: number;
    readonly verificationStatus: VerificationStatus;
    readonly reverificationDueAtIso?: string | null;
    readonly isPubliclyVisible: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<HospitalFactEntity> {
  requireStaffPermission(input.caller, 'facts.verify', input.correlationId);
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const verified = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const fact = await repos.cmsContent.verifyHospitalFact({
        factId: input.factId,
        expectedVersion: input.expectedVersion,
        verificationStatus: input.verificationStatus,
        verifiedByStaffId: input.caller.staff.id,
        verifiedAt: now,
        reverificationDueAt: input.reverificationDueAtIso
          ? new Date(input.reverificationDueAtIso)
          : null,
        isPubliclyVisible: input.isPubliclyVisible,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'cms.hospital_fact_verified',
        resourceType: 'hospital_fact',
        resourceId: fact.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          factKey: fact.factKey,
          verificationStatus: fact.verificationStatus,
          isPubliclyVisible: fact.isPubliclyVisible,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      if (fact.verificationStatus === 'verified' && fact.isPubliclyVisible) {
        await enqueueKnowledgeSourceOutboxEvent(repos, {
          sourceIdentifier: fact.id,
          contentType: `hospital_fact:${fact.factKey}`,
          contentRevision: fact.version,
          locale: 'en',
          publicUrl: '/about',
          publicationStatus: 'PUBLISHED',
          verificationStatus: 'verified',
          lastUpdatedAtIso: now.toISOString(),
          contentPayloadForChecksum: fact.value,
          knowledgeEligible: true,
          action: 'updated',
          correlationId: input.correlationId,
        });
      }

      return fact;
    },
  );

  await revalidatePublicHospitalPages({ tags: [PUBLIC_CACHE_TAGS.cms] });
  return verified;
}

export async function listCmsTreatmentsForAdmin(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<CmsTreatmentEntity>> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  return uow.getReadRepositories().cmsContent.listCmsTreatments();
}

export async function saveCmsTreatmentByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly treatmentId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly name: LocalizedText;
    readonly summary: LocalizedText;
    readonly consultationInfo?: LocalizedText | null;
    readonly relatedSpecialitySlugs?: ReadonlyArray<SpecialitySlug>;
    readonly relatedConsultantIds?: ReadonlyArray<string>;
    readonly illustrativeMediaAssetKey?: string | null;
    readonly faqs?: CmsTreatmentEntity['faqs'];
    readonly seoTitle?: LocalizedText | null;
    readonly seoDescription?: LocalizedText | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<CmsTreatmentEntity> {
  requireStaffPermission(input.caller, 'content.update', input.correlationId);
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  return uow.inTransaction({ correlationId: input.correlationId }, async (repos) => {
    const saved = await repos.cmsContent.upsertCmsTreatment({
      treatmentId: input.treatmentId,
      expectedVersion: input.expectedVersion,
      slug: input.slug.trim().toLowerCase(),
      name: sanitizeLocalized(input.name),
      summary: sanitizeLocalized(input.summary),
      consultationInfo: input.consultationInfo
        ? sanitizeLocalized(input.consultationInfo)
        : null,
      relatedSpecialitySlugs: input.relatedSpecialitySlugs ?? [],
      relatedConsultantIds: input.relatedConsultantIds ?? [],
      illustrativeMediaAssetKey: input.illustrativeMediaAssetKey ?? null,
      faqs: (input.faqs ?? []).map((f) => ({
        id: f.id,
        question: sanitizeLocalized(f.question),
        answer: sanitizeLocalized(f.answer),
      })),
      seoTitle: input.seoTitle ? sanitizeLocalized(input.seoTitle) : null,
      seoDescription: input.seoDescription
        ? sanitizeLocalized(input.seoDescription)
        : null,
      status: 'PENDING_REVIEW',
    });

    await repos.auditEvents.append({
      actorType,
      actorId: input.caller.staff.id,
      action: 'cms.treatment_saved',
      resourceType: 'cms_treatment',
      resourceId: saved.id,
      correlationId: input.correlationId,
      sanitizedChangeMetadata: { slug: saved.slug, clinicalReviewStatus: saved.clinicalReviewStatus },
      outcome: 'success',
      ipHash: input.ipHash ?? null,
    });
    return saved;
  });
}

export async function reviewOrPublishCmsTreatmentByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly treatmentId: string;
    readonly expectedVersion: number;
    readonly action: 'CLINICAL_APPROVE' | 'CLINICAL_REJECT' | 'PUBLISH' | 'UNPUBLISH';
    readonly reverificationDueAtIso?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<CmsTreatmentEntity> {
  if (input.action === 'CLINICAL_APPROVE' || input.action === 'CLINICAL_REJECT') {
    requireStaffPermission(input.caller, 'medical_content.review', input.correlationId);
  } else {
    requireStaffPermission(input.caller, 'content.publish', input.correlationId);
  }
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const updated = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const current = await repos.cmsContent.findCmsTreatmentById(input.treatmentId);
      if (!current) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Treatment record not found.',
        });
      }
      if (input.action === 'PUBLISH' && current.clinicalReviewStatus !== 'approved') {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage:
            'Authorised clinical review sign-off is required before publishing treatment content.',
        });
      }

      const next = await repos.cmsContent.reviewOrPublishCmsTreatment({
        treatmentId: current.id,
        expectedVersion: input.expectedVersion,
        ...(input.action === 'CLINICAL_APPROVE'
          ? {
            clinicalReviewStatus: 'approved',
            reviewedByStaffId: input.caller.staff.id,
            lastReviewedAt: now,
            reverificationDueAt: input.reverificationDueAtIso
              ? new Date(input.reverificationDueAtIso)
              : null,
            status: 'APPROVED',
          }
          : input.action === 'CLINICAL_REJECT'
            ? {
              clinicalReviewStatus: 'rejected',
              reviewedByStaffId: input.caller.staff.id,
              lastReviewedAt: now,
              status: 'CHANGES_REQUESTED',
            }
            : {
              status: input.action === 'PUBLISH' ? 'PUBLISHED' : 'UNPUBLISHED',
            }),
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: `cms.treatment_${input.action.toLowerCase()}`,
        resourceType: 'cms_treatment',
        resourceId: next.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { slug: next.slug, status: next.status },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      if (input.action === 'PUBLISH' || input.action === 'UNPUBLISH') {
        await enqueueKnowledgeSourceOutboxEvent(repos, {
          sourceIdentifier: next.id,
          contentType: 'treatment',
          contentRevision: next.version,
          locale: 'en',
          publicUrl: `/treatments/${next.slug}`,
          publicationStatus: next.status,
          verificationStatus:
            next.clinicalReviewStatus === 'approved' ? 'verified' : 'provisional',
          lastUpdatedAtIso: now.toISOString(),
          contentPayloadForChecksum: { name: next.name, summary: next.summary },
          knowledgeEligible: true,
          action: input.action === 'PUBLISH' ? 'published' : 'unpublished',
          correlationId: input.correlationId,
        });
      }
      return next;
    },
  );

  await revalidatePublicHospitalPages({ tags: [PUBLIC_CACHE_TAGS.cms] });
  return updated;
}

export async function listCmsFacilitiesForAdmin(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<HospitalFacilityEntity>> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  return uow.getReadRepositories().cmsContent.listCmsFacilities();
}

export async function saveCmsFacilityByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly facilityId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly category: HospitalFacilityEntity['category'];
    readonly name: LocalizedText;
    readonly description: LocalizedText;
    readonly mediaAssetKey?: string | null;
    readonly displayOrder?: number;
    readonly publish?: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<HospitalFacilityEntity> {
  requireStaffPermission(input.caller, 'content.update', input.correlationId);
  if (input.publish) {
    requireStaffPermission(input.caller, 'content.publish', input.correlationId);
  }
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const saved = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      if (input.mediaAssetKey) {
        const assets = await repos.cmsContent.listExtendedMediaAssets({ includeArchived: false });
        const asset = assets.find((a) => a.assetKey === input.mediaAssetKey);
        if (asset && (!asset.consentApproved || !asset.publicationEligible)) {
          throw new DomainError({
            code: 'VALIDATION_ERROR',
            correlationId: input.correlationId,
            internalMessage: 'Facility photo asset lacks publication consent/approval.',
          });
        }
      }

      const fac = await repos.cmsContent.upsertCmsFacility({
        facilityId: input.facilityId,
        expectedVersion: input.expectedVersion,
        slug: input.slug.trim().toLowerCase(),
        category: input.category,
        name: sanitizeLocalized(input.name),
        description: sanitizeLocalized(input.description),
        mediaAssetKey: input.mediaAssetKey ?? null,
        displayOrder: input.displayOrder ?? 100,
        status: input.publish ? 'PUBLISHED' : 'DRAFT',
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'cms.facility_saved',
        resourceType: 'cms_facility',
        resourceId: fac.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: { slug: fac.slug, status: fac.status },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });
      return fac;
    },
  );

  await revalidatePublicHospitalPages({ tags: [PUBLIC_CACHE_TAGS.cms] });
  return saved;
}

export async function listExtendedMediaForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly category?: string;
    readonly includeArchived?: boolean;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<ExtendedManagedMediaAssetEntity>> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  return uow.getReadRepositories().cmsContent.listExtendedMediaAssets({
    category: input.category,
    includeArchived: input.includeArchived,
  });
}

export async function prepareAndSaveMediaAssetByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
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
    readonly headerBytesBase64?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
) {
  requireStaffPermission(input.caller, 'media.manage', input.correlationId);

  if (input.isIdentifiablePatientPresent && !input.consentApproved) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage:
        'Images showing identifiable patients cannot be registered for public publication without documented patient consent.',
    });
  }

  let prep;
  try {
    prep = prepareR2MediaUploadContract({
      assetKey: input.assetKey,
      category: input.category,
      mimeType: input.mimeType,
      byteSize: input.byteSize,
      width: input.width,
      height: input.height,
      isPrivateDocument: input.isIdentifiablePatientPresent && !input.consentApproved,
      sha256Checksum: input.sha256Checksum ?? undefined,
      headerBytesBase64: input.headerBytesBase64,
    });
  } catch (err) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage:
        err instanceof Error ? err.message : 'Media validation failed.',
    });
  }

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const persisted = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      if (!input.assetId && input.sha256Checksum) {
        const dup = await repos.cmsContent.findMediaByChecksum(input.sha256Checksum);
        if (dup) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            correlationId: input.correlationId,
            internalMessage: `Duplicate media checksum detected matching existing asset "${dup.assetKey}".`,
          });
        }
      }

      const saved = await repos.cmsContent.upsertExtendedMediaAsset({
        assetId: input.assetId,
        expectedVersion: input.expectedVersion,
        assetKey: input.assetKey.trim(),
        objectKey: prep.storageConfigured ? prep.safeObjectKey : null,
        category: input.category.trim(),
        mimeType: input.mimeType.toLowerCase(),
        byteSize: input.byteSize,
        width: input.width,
        height: input.height,
        altEn: stripDangerousHtml(input.altEn),
        altTe: stripDangerousHtml(input.altTe),
        captionEn: input.captionEn ? stripDangerousHtml(input.captionEn) : null,
        captionTe: input.captionTe ? stripDangerousHtml(input.captionTe) : null,
        provenance: stripDangerousHtml(input.provenance),
        consentApproved: input.consentApproved,
        publicationEligible:
          input.publicationEligible &&
          input.consentApproved &&
          (!input.isIdentifiablePatientPresent || input.consentApproved),
        isIdentifiablePatientPresent: input.isIdentifiablePatientPresent,
        storageProviderStatus: prep.storageConfigured
          ? 'uploaded'
          : 'storage_unavailable',
        sha256Checksum: input.sha256Checksum ?? null,
        createdByStaffId: input.caller.staff.id,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: input.assetId ? 'cms.media_updated' : 'cms.media_registered',
        resourceType: 'media_asset',
        resourceId: saved.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          assetKey: saved.assetKey,
          storageProviderStatus: saved.storageProviderStatus,
          publicationEligible: saved.publicationEligible,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return saved;
    },
  );

  return { asset: persisted, uploadContract: prep };
}

export async function archiveMediaAssetByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly assetId: string;
    readonly expectedVersion: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<ExtendedManagedMediaAssetEntity> {
  requireStaffPermission(input.caller, 'media.manage', input.correlationId);
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction({ correlationId: input.correlationId }, async (repos) => {
    const asset = await repos.cmsContent.findExtendedMediaAssetById(input.assetId);
    if (!asset) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        correlationId: input.correlationId,
        internalMessage: 'Media asset not found.',
      });
    }
    const refs = await repos.cmsContent.countMediaUsageReferences(asset.assetKey);
    if (refs > 0) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        correlationId: input.correlationId,
        internalMessage: `Media asset "${asset.assetKey}" is actively referenced by ${refs} published/draft item(s); replace references before archival.`,
      });
    }

    const archived = await repos.cmsContent.upsertExtendedMediaAsset({
      assetId: asset.id,
      expectedVersion: input.expectedVersion,
      assetKey: asset.assetKey,
      objectKey: asset.objectKey,
      category: asset.category,
      mimeType: asset.mimeType,
      byteSize: asset.byteSize,
      width: asset.width,
      height: asset.height,
      altEn: asset.altEn,
      altTe: asset.altTe,
      captionEn: asset.captionEn ?? null,
      captionTe: asset.captionTe ?? null,
      provenance: asset.provenance,
      consentApproved: asset.consentApproved,
      publicationEligible: false,
      isIdentifiablePatientPresent: Boolean(asset.isIdentifiablePatientPresent),
      storageProviderStatus: asset.storageProviderStatus,
      sha256Checksum: asset.sha256Checksum ?? null,
      createdByStaffId: input.caller.staff.id,
      archivedAt: now,
    });

    await repos.auditEvents.append({
      actorType,
      actorId: input.caller.staff.id,
      action: 'cms.media_archived',
      resourceType: 'media_asset',
      resourceId: archived.id,
      correlationId: input.correlationId,
      sanitizedChangeMetadata: { assetKey: archived.assetKey },
      outcome: 'success',
      ipHash: input.ipHash ?? null,
    });
    return archived;
  });
}

export async function listGalleryAlbumsForAdmin(
  input: { readonly caller: AuthenticatedStaffContext; readonly correlationId: string },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<GalleryAlbumEntity>> {
  requireStaffPermission(input.caller, 'content.read', input.correlationId);
  return uow.getReadRepositories().cmsContent.listGalleryAlbums();
}

export async function saveGalleryAlbumByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly albumId?: string;
    readonly expectedVersion?: number;
    readonly slug: string;
    readonly title: LocalizedText;
    readonly description?: LocalizedText | null;
    readonly coverMediaAssetKey?: string | null;
    readonly status: ContentLifecycleStatus;
    readonly displayOrder?: number;
    readonly items?: ReadonlyArray<Omit<GalleryAlbumItemEntity, 'id' | 'albumId'>>;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<GalleryAlbumEntity> {
  requireStaffPermission(input.caller, 'content.update', input.correlationId);
  if (input.status === 'PUBLISHED') {
    requireStaffPermission(input.caller, 'content.publish', input.correlationId);
  }
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const saved = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      if (input.status === 'PUBLISHED' && input.items) {
        const assets = await repos.cmsContent.listExtendedMediaAssets({ includeArchived: false });
        const assetMap = new Map(assets.map((a) => [a.assetKey, a]));
        for (const it of input.items) {
          const found = assetMap.get(it.mediaAssetKey);
          if (!found || !found.consentApproved || !found.publicationEligible) {
            throw new DomainError({
              code: 'VALIDATION_ERROR',
              correlationId: input.correlationId,
              internalMessage: `Gallery item "${it.mediaAssetKey}" is missing publication eligibility or consent approval.`,
            });
          }
        }
      }

      const album = await repos.cmsContent.upsertGalleryAlbum({
        albumId: input.albumId,
        expectedVersion: input.expectedVersion,
        slug: input.slug.trim().toLowerCase(),
        title: sanitizeLocalized(input.title),
        description: input.description ? sanitizeLocalized(input.description) : null,
        coverMediaAssetKey: input.coverMediaAssetKey ?? null,
        status: input.status,
        displayOrder: input.displayOrder ?? 100,
      });

      if (input.items) {
        await repos.cmsContent.replaceGalleryAlbumItems(
          album.id,
          input.items.map((it, idx) => ({
            mediaAssetKey: it.mediaAssetKey,
            caption: it.caption ? sanitizeLocalized(it.caption) : null,
            altText: sanitizeLocalized(it.altText),
            displayOrder: idx,
          })),
        );
      }

      const hydrated = await repos.cmsContent.findGalleryAlbumById(album.id);

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'cms.gallery_album_saved',
        resourceType: 'gallery_album',
        resourceId: album.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          slug: album.slug,
          status: album.status,
          itemCount: hydrated?.items.length ?? 0,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return hydrated!;
    },
  );

  await revalidatePublicHospitalPages({ tags: [PUBLIC_CACHE_TAGS.cms] });
  return saved;
}

export type CmsServiceSanitizationCompat = typeof sanitizeRichTextParagraphs;
