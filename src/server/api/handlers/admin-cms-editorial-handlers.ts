import 'server-only';
import { RATE_LIMIT_POLICIES } from '@/config/security';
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
  clinicallyReviewHealthArticleByAdmin,
  createLegalDocumentVersionByAdmin,
  createRedirectRuleByAdmin,
  getHealthArticleForAdmin,
  listAnnouncementsForAdmin,
  listCareerOpeningsForAdmin,
  listFaqsForAdmin,
  listHealthArticlesForAdmin,
  listLegalDocumentsForAdmin,
  listPatientExperiencesForAdmin,
  listSeoAndRedirectsForAdmin,
  publishOrUnpublishHealthArticleByAdmin,
  reviewOrPublishLegalDocumentByAdmin,
  saveAnnouncementByAdmin,
  saveCareerOpeningByAdmin,
  saveHealthArticleDraftByAdmin,
  saveOrReviewFaqByAdmin,
  savePatientExperienceByAdmin,
  saveSeoMetadataByAdmin,
} from '@/services/admin/cms-editorial-modules-service';
import { listEligiblePublicKnowledgeSourcesFromUow } from '@/services/admin/cms-knowledge-publication-service';
import {
  requireRecentStaffAuthentication,
  requireStaffPermission,
} from '@/services/admin/staff-authorisation-service';
import {
  createLegalDocumentBodySchema,
  reviewOrPublishHealthArticleBodySchema,
  reviewOrPublishLegalBodySchema,
  saveAnnouncementBodySchema,
  saveCareerOpeningBodySchema,
  saveFaqBodySchema,
  saveHealthArticleBodySchema,
  savePatientExperienceBodySchema,
  saveSeoOrRedirectBodySchema,
} from '@/validation/admin-cms';
import { authenticateAdminApiRequest } from './admin-auth-handlers';
import { ADMIN_NO_STORE_CACHE, parseAdminUuidParam } from './admin-consultant-governance-handlers';

export async function handleGetAdminCmsHealthArticles(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/health-library', operationName: 'admin_cms_list_articles' },
    async ({ correlationId }) => {
      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return listHealthArticlesForAdmin({ caller, correlationId }, uow);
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

export async function handlePostAdminCmsHealthArticle(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/health-library', operationName: 'admin_cms_save_article' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = saveHealthArticleBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const saved = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_article_save',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          return saveHealthArticleDraftByAdmin({ caller, ...body, correlationId, ipHash }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(saved, {
        correlationId,
        status: body.articleId ? 200 : 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsHealthArticleDetail(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/cms/health-library/[id]',
      operationName: 'admin_cms_get_article',
    },
    async ({ correlationId }) => {
      const articleId = parseAdminUuidParam(rawId, correlationId);
      const article = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return getHealthArticleForAdmin({ caller, articleId, correlationId }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(article, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchAdminCmsHealthArticleLifecycle(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/cms/health-library/[id]',
      operationName: 'admin_cms_article_lifecycle',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const articleId = parseAdminUuidParam(rawId, correlationId);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = reviewOrPublishHealthArticleBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_article_lifecycle',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          requireRecentStaffAuthentication(caller, { correlationId });
          if (body.mode === 'clinical_review') {
            return clinicallyReviewHealthArticleByAdmin(
              {
                caller,
                articleId,
                expectedVersion: body.expectedVersion,
                decision: body.decision,
                reviewerPublicName: body.reviewerPublicName,
                reverificationDueAtIso: body.reverificationDueAtIso,
                correlationId,
                ipHash,
              },
              uow,
            );
          }
          return publishOrUnpublishHealthArticleByAdmin(
            {
              caller,
              articleId,
              expectedVersion: body.expectedVersion,
              action: body.action,
              correlationId,
              ipHash,
            },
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

export async function handleGetAdminCmsAnnouncements(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/announcements', operationName: 'admin_cms_list_announcements' },
    async ({ correlationId }) => {
      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return listAnnouncementsForAdmin({ caller, correlationId }, uow);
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

export async function handlePostAdminCmsAnnouncement(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/announcements', operationName: 'admin_cms_save_announcement' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = saveAnnouncementBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const saved = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_announcement_save',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          return saveAnnouncementByAdmin({ caller, ...body, correlationId, ipHash }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(saved, {
        correlationId,
        status: body.announcementId ? 200 : 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsFaqs(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/faqs', operationName: 'admin_cms_list_faqs' },
    async ({ correlationId }) => {
      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return listFaqsForAdmin({ caller, correlationId }, uow);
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

export async function handlePostAdminCmsFaq(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/faqs', operationName: 'admin_cms_save_faq' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = saveFaqBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const saved = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_faq_save',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          return saveOrReviewFaqByAdmin({ caller, ...body, correlationId, ipHash }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(saved, {
        correlationId,
        status: body.faqId ? 200 : 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsReviews(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/reviews', operationName: 'admin_cms_list_reviews' },
    async ({ correlationId }) => {
      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return listPatientExperiencesForAdmin({ caller, correlationId }, uow);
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

export async function handlePostAdminCmsReview(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/reviews', operationName: 'admin_cms_save_review' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = savePatientExperienceBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const saved = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_review_save',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          return savePatientExperienceByAdmin({ caller, ...body, correlationId, ipHash }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(saved, {
        correlationId,
        status: body.experienceId ? 200 : 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsCareers(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/careers', operationName: 'admin_cms_list_careers' },
    async ({ correlationId }) => {
      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return listCareerOpeningsForAdmin({ caller, correlationId }, uow);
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

export async function handlePostAdminCmsCareer(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/careers', operationName: 'admin_cms_save_career' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = saveCareerOpeningBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const saved = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_career_save',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          return saveCareerOpeningByAdmin({ caller, ...body, correlationId, ipHash }, uow);
        },
        { overrideDeps },
      );
      return createSuccessResponse(saved, {
        correlationId,
        status: body.careerId ? 200 : 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminCmsLegal(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/legal', operationName: 'admin_cms_list_legal' },
    async ({ correlationId }) => {
      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          return listLegalDocumentsForAdmin({ caller, correlationId }, uow);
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

export async function handlePostAdminCmsLegal(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/legal', operationName: 'admin_cms_create_legal_version' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = createLegalDocumentBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const created = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_legal_create',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          return createLegalDocumentVersionByAdmin(
            { caller, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );
      return createSuccessResponse(created, {
        correlationId,
        status: 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchAdminCmsLegal(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/legal', operationName: 'admin_cms_legal_lifecycle' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = reviewOrPublishLegalBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_legal_lifecycle',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          if (body.action === 'LEGAL_APPROVE' || body.action === 'PUBLISH') {
            requireRecentStaffAuthentication(caller, { correlationId });
          }
          return reviewOrPublishLegalDocumentByAdmin(
            { caller, ...body, correlationId, ipHash },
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

export async function handleGetAdminCmsSeo(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/seo', operationName: 'admin_cms_list_seo' },
    async ({ correlationId }) => {
      const data = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          const [seoAndRedirects, knowledgeSources] = await Promise.all([
            listSeoAndRedirectsForAdmin({ caller, correlationId }, uow),
            (() => {
              requireStaffPermission(caller, 'content.read', correlationId);
              return listEligiblePublicKnowledgeSourcesFromUow(uow);
            })(),
          ]);
          return { ...seoAndRedirects, knowledgeSources };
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

export async function handlePostAdminCmsSeo(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/cms/seo', operationName: 'admin_cms_mutate_seo' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const raw = await readBoundedJsonBody(request, { correlationId });
      const body = saveSeoOrRedirectBodySchema.parse(raw);
      const ipHash = await resolveHashedClientIp(request);

      const saved = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          const caller = await authenticateAdminApiRequest({ request, uow, correlationId });
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_cms_seo_save',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
            extraSubjectKey: caller.staff.id,
          });
          if (body.mode === 'redirect') {
            return createRedirectRuleByAdmin(
              {
                caller,
                sourcePath: body.sourcePath,
                destinationPath: body.destinationPath,
                statusCode: body.statusCode,
                correlationId,
                ipHash,
              },
              uow,
            );
          }
          return saveSeoMetadataByAdmin(
            {
              caller,
              seoId: body.seoId,
              expectedVersion: body.expectedVersion,
              routePath: body.routePath,
              pageTitle: body.pageTitle,
              metaDescription: body.metaDescription,
              canonicalUrl: body.canonicalUrl,
              ogTitle: body.ogTitle,
              ogDescription: body.ogDescription,
              ogImageAssetKey: body.ogImageAssetKey,
              indexable: body.indexable,
              includeInSitemap: body.includeInSitemap,
              status: body.status,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );
      return createSuccessResponse(saved, {
        correlationId,
        status: 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}
