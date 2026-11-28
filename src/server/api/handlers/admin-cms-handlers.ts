import 'server-only';
import { RATE_LIMIT_POLICIES } from '@/config/security';
import { DomainError } from '@/domain/errors';
import {
  assertSameOriginForBrowserMutation,
  createSuccessResponse,
  enforceEndpointRateLimit,
  executeApiHandler,
  readBoundedJsonBody,
  resolveHashedClientIp,
} from '@/server/api/pipeline';
import { type ApiRuntimeDependencies, withApiRuntime } from '@/server/api/runtime';
import {
  archiveMediaAssetByAdmin,
  getCmsOverviewDashboardMetrics,
  getContentPageWithRevisionsForAdmin,
  listCmsFacilitiesForAdmin,
  listCmsTreatmentsForAdmin,
  listContentPagesForAdmin,
  listExtendedMediaForAdmin,
  listGalleryAlbumsForAdmin,
  listHospitalFactsForAdmin,
  prepareAndSaveMediaAssetByAdmin,
  publishOrScheduleContentPageByAdmin,
  restoreContentRevisionByAdmin,
  reviewContentPageByAdmin,
  reviewOrPublishCmsTreatmentByAdmin,
  saveCmsFacilityByAdmin,
  saveCmsTreatmentByAdmin,
  saveContentPageDraftByAdmin,
  saveGalleryAlbumByAdmin,
  saveHospitalFactDraftByAdmin,
  verifyHospitalFactByAdmin,
} from '@/services/admin/cms-content-governance-service';
import {
  requireRecentStaffAuthentication,
  requireStaffPermission,
} from '@/services/admin/staff-authorisation-service';
import {
  publishCmsPageBodySchema,
  restoreCmsRevisionBodySchema,
  reviewCmsPageBodySchema,
  saveCmsFacilityBodySchema,
  saveCmsPageDraftBodySchema,
  saveCmsTreatmentBodySchema,
  saveGalleryAlbumBodySchema,
  saveHospitalFactBodySchema,
  saveMediaAssetBodySchema,
} from '@/validation/admin-cms';
import { authenticateAdminApiRequest } from './admin-auth-handlers';
import { ADMIN_NO_STORE_CACHE, parseAdminUuidParam } from './admin-consultant-governance-handlers';

export async function handleGetAdminCmsOverview(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/overview', operationName: 'admin_cms_overview' },
    async ({ correlationId }) => {
      const data = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return getCmsOverviewDashboardMetrics({ caller, correlationId }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(data, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsPages(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/pages', operationName: 'admin_cms_list_pages' },
    async ({ correlationId }) => {
      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return listContentPagesForAdmin({ caller, correlationId }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(
        { items },
        { correlationId, status: 200, cacheControl: ADMIN_NO_STORE_CACHE },
      );
    },
  );
}

export async function handlePostAdminCmsPage(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/pages', operationName: 'admin_cms_save_page' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = saveCmsPageDraftBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const saved = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_page_save',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          return saveContentPageDraftByAdmin({ caller, ...body, correlationId, ipHash }, uow);
        },
        { overrideDeps },
      );

      return createSuccessResponse(saved, {
        correlationId,
        status: body.pageId ? 200 : 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsPageDetail(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/pages/[id]', operationName: 'admin_cms_get_page' },
    async ({ correlationId }) => {
      const pageId = parseAdminUuidParam(rawId, correlationId);
      const detail = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return getContentPageWithRevisionsForAdmin({ caller, pageId, correlationId }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(detail, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchAdminCmsPage(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/pages/[id]', operationName: 'admin_cms_patch_page' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const pageId = parseAdminUuidParam(rawId, correlationId);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = saveCmsPageDraftBodySchema.parse({
        ...(typeof raw === 'object' && raw !== null ? raw : {}),
        pageId,
      });
      const ipHash = await resolveHashedClientIp(request);

      const saved = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_page_save',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          return saveContentPageDraftByAdmin({ caller, ...body, pageId, correlationId, ipHash }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(saved, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminCmsPageReview(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/pages/[id]/review', operationName: 'admin_cms_review_page' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const pageId = parseAdminUuidParam(rawId, correlationId);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = reviewCmsPageBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_review',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          if (body.approvalKind === 'clinical') {
            requireRecentStaffAuthentication(caller, { correlationId });
          }
          return reviewContentPageByAdmin(
            { caller, pageId, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(updated, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminCmsPagePublish(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/pages/[id]/publish', operationName: 'admin_cms_publish_page' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const pageId = parseAdminUuidParam(rawId, correlationId);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = publishCmsPageBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_publish',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          requireRecentStaffAuthentication(caller, { correlationId });
          return publishOrScheduleContentPageByAdmin(
            { caller, pageId, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(updated, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminCmsPageRestore(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/pages/[id]/restore', operationName: 'admin_cms_restore_revision' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const pageId = parseAdminUuidParam(rawId, correlationId);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = restoreCmsRevisionBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const restored = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_restore',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          requireRecentStaffAuthentication(caller, { correlationId });
          return restoreContentRevisionByAdmin(
            { caller, pageId, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(restored, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsRevisions(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/revisions', operationName: 'admin_cms_list_revisions' },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const entityType = url.searchParams.get('entityType') ?? 'cms_page';
      const entityId = url.searchParams.get('entityId') ?? undefined;
      if (entityId) parseAdminUuidParam(entityId, correlationId);

      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          requireStaffPermission(caller, 'content.read', correlationId);
          return uow.getReadRepositories().cmsContent.listRevisionsForEntity(entityType, entityId);
        },
        { overrideDeps },
      );
      return createSuccessResponse(
        { items },
        { correlationId, status: 200, cacheControl: ADMIN_NO_STORE_CACHE },
      );
    },
  );
}

export async function handleGetAdminCmsFacts(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/facts', operationName: 'admin_cms_list_facts' },
    async ({ correlationId }) => {
      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return listHospitalFactsForAdmin({ caller, correlationId }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(
        { items },
        { correlationId, status: 200, cacheControl: ADMIN_NO_STORE_CACHE },
      );
    },
  );
}

export async function handlePostAdminCmsFact(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/facts', operationName: 'admin_cms_mutate_fact' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = saveHospitalFactBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const fact = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_fact_mutate',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          if (body.mode === 'verify') {
            requireRecentStaffAuthentication(caller, { correlationId });
            return verifyHospitalFactByAdmin(
              {
                caller,
                factId: body.factId,
                expectedVersion: body.expectedVersion,
                verificationStatus: body.verificationStatus,
                reverificationDueAtIso: body.reverificationDueAtIso,
                isPubliclyVisible: body.isPubliclyVisible,
                correlationId,
                ipHash,
              },
              uow,
            );
          }
          return saveHospitalFactDraftByAdmin(
            {
              caller,
              factId: body.factId,
              expectedVersion: body.expectedVersion,
              factKey: body.factKey,
              category: body.category,
              label: body.label,
              value: body.value,
              sourceReference: body.sourceReference,
              isPubliclyVisible: body.isPubliclyVisible,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(fact, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsTreatments(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/treatments', operationName: 'admin_cms_list_treatments' },
    async ({ correlationId }) => {
      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return listCmsTreatmentsForAdmin({ caller, correlationId }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(
        { items },
        { correlationId, status: 200, cacheControl: ADMIN_NO_STORE_CACHE },
      );
    },
  );
}

export async function handlePostAdminCmsTreatment(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/treatments', operationName: 'admin_cms_mutate_treatment' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = saveCmsTreatmentBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const result = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_treatment_mutate',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          if (body.mode === 'lifecycle') {
            requireRecentStaffAuthentication(caller, { correlationId });
            return reviewOrPublishCmsTreatmentByAdmin(
              {
                caller,
                treatmentId: body.treatmentId,
                expectedVersion: body.expectedVersion,
                action: body.action,
                reverificationDueAtIso: body.reverificationDueAtIso,
                correlationId,
                ipHash,
              },
              uow,
            );
          }
          return saveCmsTreatmentByAdmin(
            {
              caller,
              treatmentId: body.treatmentId,
              expectedVersion: body.expectedVersion,
              slug: body.slug,
              name: body.name,
              summary: body.summary,
              consultationInfo: body.consultationInfo,
              relatedSpecialitySlugs: body.relatedSpecialitySlugs,
              relatedConsultantIds: body.relatedConsultantIds,
              illustrativeMediaAssetKey: body.illustrativeMediaAssetKey,
              faqs: body.faqs,
              seoTitle: body.seoTitle,
              seoDescription: body.seoDescription,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(result, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsFacilities(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/facilities', operationName: 'admin_cms_list_facilities' },
    async ({ correlationId }) => {
      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return listCmsFacilitiesForAdmin({ caller, correlationId }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(
        { items },
        { correlationId, status: 200, cacheControl: ADMIN_NO_STORE_CACHE },
      );
    },
  );
}

export async function handlePostAdminCmsFacility(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/facilities', operationName: 'admin_cms_save_facility' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = saveCmsFacilityBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const saved = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_facility_save',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          return saveCmsFacilityByAdmin({ caller, ...body, correlationId, ipHash }, uow);
        },
        { overrideDeps },
      );

      return createSuccessResponse(saved, {
        correlationId,
        status: body.facilityId ? 200 : 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsMedia(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/media', operationName: 'admin_cms_list_media' },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const category = url.searchParams.get('category') || undefined;
      const includeArchived = url.searchParams.get('includeArchived') === 'true';

      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return listExtendedMediaForAdmin(
            { caller, category, includeArchived, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );
      return createSuccessResponse(
        { items },
        { correlationId, status: 200, cacheControl: ADMIN_NO_STORE_CACHE },
      );
    },
  );
}

export async function handlePostAdminCmsMedia(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/media', operationName: 'admin_cms_register_media' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = saveMediaAssetBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const result = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_media_save',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          return prepareAndSaveMediaAssetByAdmin(
            { caller, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(result, {
        correlationId,
        status: body.assetId ? 200 : 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsMediaDetail(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/media/[id]', operationName: 'admin_cms_get_media' },
    async ({ correlationId }) => {
      const assetId = parseAdminUuidParam(rawId, correlationId);
      const asset = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          requireStaffPermission(caller, 'content.read', correlationId);
          const found = await uow
            .getReadRepositories()
            .cmsContent.findExtendedMediaAssetById(assetId);
          if (!found) {
            throw new DomainError({
              code: 'RESOURCE_NOT_FOUND',
              correlationId,
              internalMessage: 'Media asset not found.',
            });
          }
          return found;
        },
        { overrideDeps },
      );
      return createSuccessResponse(asset, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleDeleteOrArchiveAdminCmsMedia(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/media/[id]', operationName: 'admin_cms_archive_media' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const assetId = parseAdminUuidParam(rawId, correlationId);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const version =
        typeof raw === 'object' &&
        raw !== null &&
        typeof (raw as { expectedVersion?: unknown }).expectedVersion === 'number'
          ? (raw as { expectedVersion: number }).expectedVersion
          : 1;
      const ipHash = await resolveHashedClientIp(request);

      const archived = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_media_archive',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          requireRecentStaffAuthentication(caller, { correlationId });
          return archiveMediaAssetByAdmin(
            { caller, assetId, expectedVersion: version, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(archived, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsGallery(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/gallery', operationName: 'admin_cms_list_gallery' },
    async ({ correlationId }) => {
      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return listGalleryAlbumsForAdmin({ caller, correlationId }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(
        { items },
        { correlationId, status: 200, cacheControl: ADMIN_NO_STORE_CACHE },
      );
    },
  );
}

export async function handlePostAdminCmsGallery(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/gallery', operationName: 'admin_cms_save_gallery' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = saveGalleryAlbumBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const album = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_gallery_save',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          return saveGalleryAlbumByAdmin(
            {
              caller,
              ...body,
              items: body.items?.map((item) => ({
                mediaAssetKey: item.mediaAssetKey,
                caption: item.caption ?? null,
                altText: item.altText,
                displayOrder: item.displayOrder,
              })),
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(album, {
        correlationId,
        status: body.albumId ? 200 : 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}
