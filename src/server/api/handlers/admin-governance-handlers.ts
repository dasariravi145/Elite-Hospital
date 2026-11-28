import 'server-only';
import type { NextResponse } from 'next/server';
import { getServerEnv } from '@/config/env';
import { RATE_LIMIT_POLICIES } from '@/config/security';
import type { FeedbackRatingCategory } from '@/domain/assistant/types';
import type {
  CommunicationChannelType,
  NotificationLifecycleStatus,
  ReminderJobStatus,
} from '@/domain/communications/types';
import type {
  ApprovedKnowledgeSourceType,
  EmbeddingJobStatus,
  KnowledgeIngestionStatus,
} from '@/domain/knowledge/types';
import {
  assertSameOriginForBrowserMutation,
  createSuccessResponse,
  enforceEndpointRateLimit,
  executeApiHandler,
  readBoundedJsonBody,
} from '@/server/api/pipeline';
import { type ApiRuntimeDependencies, withApiRuntime } from '@/server/api/runtime';
import {
  listCommunicationTemplatesForAdmin,
  listNotificationsForAdmin,
  retryFailedNotificationForAdmin,
} from '@/services/communications/communication-admin-service';
import { createCommunicationProviderRegistry } from '@/services/communications/communication-providers';
import {
  activateOrRollbackPromptForAdmin,
  getAiOperationsOverview,
  getAssistantSettingsForAdmin,
  getEvaluationDashboardForAdmin,
  listFeedbackForAdmin,
  listPromptVersionsForAdmin,
  prepareEvaluationContractForAdmin,
  reviewFeedbackAndCreateCmsTaskForAdmin,
  updateAssistantSettingsForAdmin,
  upsertReviewedPromptDraftForAdmin,
} from '@/services/governance/ai-operations-admin-service';
import {
  getAutomationOverviewForAdmin,
  getUnifiedFailureWorkspaceForAdmin,
  listOutboxEventsForAdminService,
  retryOutboxEventForAdmin,
} from '@/services/governance/automation-admin-service';
import {
  approveOrRetireTemplateForAdmin,
  getCommunicationsDashboardForAdmin,
  getNotificationDetailForAdmin,
  getProviderCapabilitiesSummaryForAdmin,
  getRemindersDashboardForAdmin,
  previewTemplateWithSyntheticData,
  recordProviderReadinessCheckContract,
  saveCommunicationTemplateDraftForAdmin,
  updateReminderPolicyForAdmin,
} from '@/services/governance/communications-dashboard-admin-service';
import {
  acknowledgeHealthAlertForAdmin,
  getFinOpsCostReportForAdmin,
  getSystemHealthOverviewForAdmin,
  updateCentralBudgetSettingsForAdmin,
} from '@/services/governance/finops-health-admin-service';
import {
  activateOrRollbackKnowledgeIndexForAdmin,
  getKnowledgeSourceDetailForAdmin,
  getKnowledgeSyncAndJobsOverview,
  listKnowledgeSourcesForAdmin,
  retryEmbeddingJobForAdmin,
  scheduleSafeSourceReindexForAdmin,
} from '@/services/governance/knowledge-admin-service';
import {
  adminNotificationRetrySchema,
} from '@/validation/communications-v1';
import {
  assistantSettingsUpdateSchema,
  centralBudgetUpdateSchema,
  communicationTemplateApproveSchema,
  communicationTemplateDraftSchema,
  embeddingJobRetrySchema,
  evaluationPrepareSchema,
  feedbackTriageSchema,
  healthAlertAckSchema,
  indexActivationSchema,
  knowledgeReindexSchema,
  outboxRetrySchema,
  promptActivateSchema,
  promptDraftUpsertSchema,
  providerCheckRequestSchema,
  reminderSettingsUpdateSchema,
} from '@/validation/governance-v1';
import {
  assertAdminSessionCookiePresent,
  authenticateAdminApiRequest,
} from './admin-auth-handlers';

const NO_STORE_CACHE = 'no-store, private, max-age=0';

function parseBoundedPagination(url: URL, defaultLimit = 20) {
  const rawLimit = Number(url.searchParams.get('limit') ?? defaultLimit);
  const rawOffset = Number(url.searchParams.get('offset') ?? 0);
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(Math.trunc(rawLimit), 50))
    : defaultLimit;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.trunc(rawOffset)) : 0;
  return { limit, offset };
}

export async function handleGetAdminAiOverview(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: 'api.v1.admin.ai.overview', operationName: 'admin.ai.overview' },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const url = new URL(request.url);
          const data = await getAiOperationsOverview({
            caller: auth,
            dateFromIst: url.searchParams.get('dateFrom') ?? undefined,
            dateToIst: url.searchParams.get('dateTo') ?? undefined,
            env: getServerEnv(),
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(data, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminAiSettings(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: 'api.v1.admin.ai.settings', operationName: 'admin.ai.settings.get' },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const data = await getAssistantSettingsForAdmin({
            caller: auth,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(data, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePutAdminAiSettings(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: 'api.v1.admin.ai.settings', operationName: 'admin.ai.settings.update' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = assistantSettingsUpdateSchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'admin:ai_settings_update',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            extraSubjectKey: auth.staff.id,
            correlationId,
          });
          const updated = await updateAssistantSettingsForAdmin({
            caller: auth,
            expectedVersion: body.expectedVersion,
            patch: {
              displayNameEn: body.displayNameEn,
              displayNameTe: body.displayNameTe,
              welcomeMessageEn: body.welcomeMessageEn,
              welcomeMessageTe: body.welcomeMessageTe,
              fallbackMessageEn: body.fallbackMessageEn,
              fallbackMessageTe: body.fallbackMessageTe,
              assistantEnabled: body.assistantEnabled,
              deterministicOnlyMode: body.deterministicOnlyMode,
              externalGenerationEnabled: body.externalGenerationEnabled,
              feedbackEnabled: body.feedbackEnabled,
              preferredDefaultLocale: body.preferredDefaultLocale,
              maxTurnsPerSession: body.maxTurnsPerSession,
              maxContextTokens: body.maxContextTokens,
              maxOutputTokens: body.maxOutputTokens,
              requestTimeoutMs: body.requestTimeoutMs,
            },
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(updated, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminAiKnowledge(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: 'api.v1.admin.ai.knowledge', operationName: 'admin.ai.knowledge.list' },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const url = new URL(request.url);
          const pagination = parseBoundedPagination(url, 20);
          const eligibleRaw = url.searchParams.get('eligible');
          const res = await listKnowledgeSourcesForAdmin({
            caller: auth,
            search: url.searchParams.get('search') ?? undefined,
            sourceType:
              (url.searchParams.get('sourceType') as ApprovedKnowledgeSourceType) ||
              undefined,
            ingestionStatus:
              (url.searchParams.get('status') as KnowledgeIngestionStatus) ||
              undefined,
            eligibleOnly:
              eligibleRaw === 'true'
                ? true
                : eligibleRaw === 'false'
                  ? false
                  : undefined,
            pagination,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(res, {
            correlationId,
            pagination: {
              limit: pagination.limit,
              offset: pagination.offset,
              count: res.totalCount,
            },
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminAiKnowledgeDetail(
  request: Request,
  sourceId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.ai.knowledge.detail',
      operationName: 'admin.ai.knowledge.detail',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const data = await getKnowledgeSourceDetailForAdmin({
            caller: auth,
            sourceId,
            env: getServerEnv(),
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(data, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostAdminAiKnowledgeReindex(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.ai.knowledge.reindex',
      operationName: 'admin.ai.knowledge.reindex',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = knowledgeReindexSchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'admin:knowledge_reindex',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            extraSubjectKey: auth.staff.id,
            correlationId,
          });
          const res = await scheduleSafeSourceReindexForAdmin({
            caller: auth,
            sourceId: body.sourceId,
            confirmedOperation: body.confirmedOperation,
            env: getServerEnv(),
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(res, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminAiIngestion(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: 'api.v1.admin.ai.ingestion', operationName: 'admin.ai.ingestion.list' },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const url = new URL(request.url);
          const pagination = parseBoundedPagination(url, 25);
          const data = await getKnowledgeSyncAndJobsOverview({
            caller: auth,
            jobStatus:
              (url.searchParams.get('status') as EmbeddingJobStatus) || undefined,
            pagination,
            env: getServerEnv(),
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(data, {
            correlationId,
            pagination: {
              limit: pagination.limit,
              offset: pagination.offset,
              count: data.totalJobs,
            },
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostAdminAiIngestionMutation(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: 'api.v1.admin.ai.ingestion', operationName: 'admin.ai.ingestion.action' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const raw = await readBoundedJsonBody<Record<string, unknown>>(request, {
        correlationId,
      });
      const actionInput =
        'jobId' in raw
          ? ({ kind: 'job', parsed: embeddingJobRetrySchema.parse(raw) } as const)
          : ({ kind: 'index', parsed: indexActivationSchema.parse(raw) } as const);
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'admin:ingestion_action',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            extraSubjectKey: auth.staff.id,
            correlationId,
          });
          if (actionInput.kind === 'job') {
            const res = await retryEmbeddingJobForAdmin({
              caller: auth,
              jobId: actionInput.parsed.jobId,
              uow: deps.uow,
              correlationId,
            });
            return createSuccessResponse(res, {
              correlationId,
              cacheControl: NO_STORE_CACHE,
            });
          }
          const res = await activateOrRollbackKnowledgeIndexForAdmin({
            caller: auth,
            versionTag: actionInput.parsed.versionTag,
            action: actionInput.parsed.action,
            confirmedOperation: actionInput.parsed.confirmedOperation,
            env: getServerEnv(),
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(res, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminAiPrompts(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: 'api.v1.admin.ai.prompts', operationName: 'admin.ai.prompts.list' },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const data = await listPromptVersionsForAdmin({
            caller: auth,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(data, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostAdminAiPromptDraft(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: 'api.v1.admin.ai.prompts', operationName: 'admin.ai.prompts.draft' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = promptDraftUpsertSchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const saved = await upsertReviewedPromptDraftForAdmin({
            caller: auth,
            versionTag: body.versionTag,
            instructionBody: body.instructionBody,
            evaluationReference: body.evaluationReference ?? null,
            targetStatus: body.targetStatus,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(saved, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePatchAdminAiPromptActivate(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: 'api.v1.admin.ai.prompts', operationName: 'admin.ai.prompts.activate' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = promptActivateSchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const res = await activateOrRollbackPromptForAdmin({
            caller: auth,
            versionTag: body.versionTag,
            action: body.action,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(res, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminAiEvaluation(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: 'api.v1.admin.ai.evaluation', operationName: 'admin.ai.evaluation.get' },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const data = await getEvaluationDashboardForAdmin({
            caller: auth,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(data, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostAdminAiEvaluationPrepare(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.ai.evaluation',
      operationName: 'admin.ai.evaluation.prepare',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = evaluationPrepareSchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const run = await prepareEvaluationContractForAdmin({
            caller: auth,
            suiteName: body.suiteName,
            scopeCategory: body.scopeCategory,
            maxCases: body.maxCases,
            env: getServerEnv(),
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(run, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminAiFeedback(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: 'api.v1.admin.ai.feedback', operationName: 'admin.ai.feedback.list' },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const url = new URL(request.url);
          const reviewStatusRaw = url.searchParams.get('reviewStatus');
          const res = await listFeedbackForAdmin({
            caller: auth,
            ratingCategory:
              (url.searchParams.get('category') as FeedbackRatingCategory) ||
              undefined,
            reviewStatus:
              reviewStatusRaw === 'pending' || reviewStatusRaw === 'reviewed'
                ? reviewStatusRaw
                : undefined,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(res, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostAdminAiFeedbackReview(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: 'api.v1.admin.ai.feedback', operationName: 'admin.ai.feedback.review' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = feedbackTriageSchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const task = await reviewFeedbackAndCreateCmsTaskForAdmin({
            caller: auth,
            feedbackId: body.feedbackId,
            resolutionCategory: body.resolutionCategory,
            taskStatus: body.taskStatus,
            affectedSourceId: body.affectedSourceId ?? null,
            cmsCorrectionNote: body.cmsCorrectionNote ?? null,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(task, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminAutomationOverview(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.automation.overview',
      operationName: 'admin.automation.overview',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const data = await getAutomationOverviewForAdmin({
            caller: auth,
            env: getServerEnv(),
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(data, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminAutomationEvents(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.automation.events',
      operationName: 'admin.automation.events.list',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const url = new URL(request.url);
          const pagination = parseBoundedPagination(url, 25);
          const res = await listOutboxEventsForAdminService({
            caller: auth,
            deliveryStatus:
              (url.searchParams.get('status') as
                | 'PENDING'
                | 'PROCESSING'
                | 'SENT'
                | 'FAILED'
                | 'DEAD_LETTER') || undefined,
            eventType: url.searchParams.get('eventType') ?? undefined,
            pagination,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(res, {
            correlationId,
            pagination: {
              limit: pagination.limit,
              offset: pagination.offset,
              count: res.totalCount,
            },
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostAdminAutomationEventRetry(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.automation.events',
      operationName: 'admin.automation.events.retry',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = outboxRetrySchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'admin:automation_retry',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            extraSubjectKey: auth.staff.id,
            correlationId,
          });
          const env = getServerEnv();
          const outcome = await retryOutboxEventForAdmin({
            caller: auth,
            outboxId: body.outboxId,
            env,
            uow: deps.uow,
            providers: createCommunicationProviderRegistry(env),
            correlationId,
          });
          return createSuccessResponse(outcome, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminAutomationFailures(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.automation.failures',
      operationName: 'admin.automation.failures',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const items = await getUnifiedFailureWorkspaceForAdmin({
            caller: auth,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(
            { items },
            { correlationId, cacheControl: NO_STORE_CACHE },
          );
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminCommunicationsOverview(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.communications.overview',
      operationName: 'admin.communications.overview',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const env = getServerEnv();
          const data = await getCommunicationsDashboardForAdmin({
            caller: auth,
            env,
            uow: deps.uow,
            providers: createCommunicationProviderRegistry(env),
            correlationId,
          });
          return createSuccessResponse(data, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminCommunicationsHistory(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.communications.history',
      operationName: 'admin.communications.history',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const url = new URL(request.url);
          const pagination = parseBoundedPagination(url, 25);
          const res = await listNotificationsForAdmin({
            caller: auth,
            uow: deps.uow,
            status:
              (url.searchParams.get('status') as NotificationLifecycleStatus) ||
              undefined,
            channel:
              (url.searchParams.get('channel') as CommunicationChannelType) ||
              undefined,
            pagination,
            correlationId,
          });
          return createSuccessResponse(res, {
            correlationId,
            pagination: {
              limit: pagination.limit,
              offset: pagination.offset,
              count: res.totalCount,
            },
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostAdminCommunicationRetry(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.communications.retry',
      operationName: 'admin.communications.retry',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = adminNotificationRetrySchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'admin:comm_retry',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            extraSubjectKey: auth.staff.id,
            correlationId,
          });
          const env = getServerEnv();
          const outcome = await retryFailedNotificationForAdmin({
            caller: auth,
            notificationRecordId: body.notificationRecordId,
            env,
            uow: deps.uow,
            providers: createCommunicationProviderRegistry(env),
            correlationId,
          });
          return createSuccessResponse(outcome, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminCommunicationDetail(
  request: Request,
  notificationId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.communications.detail',
      operationName: 'admin.communications.detail',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const data = await getNotificationDetailForAdmin({
            caller: auth,
            notificationId,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(data, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminCommunicationTemplates(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.communications.templates',
      operationName: 'admin.communications.templates.list',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const url = new URL(request.url);
          const previewId = url.searchParams.get('previewId');
          if (previewId) {
            const preview = await previewTemplateWithSyntheticData({
              caller: auth,
              templateId: previewId,
              uow: deps.uow,
              correlationId,
            });
            return createSuccessResponse(
              { preview },
              { correlationId, cacheControl: NO_STORE_CACHE },
            );
          }

          const templates = await listCommunicationTemplatesForAdmin({
            caller: auth,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(
            { templates },
            { correlationId, cacheControl: NO_STORE_CACHE },
          );
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostAdminCommunicationTemplateDraft(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.communications.templates',
      operationName: 'admin.communications.templates.draft',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = communicationTemplateDraftSchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const saved = await saveCommunicationTemplateDraftForAdmin({
            caller: auth,
            templateKey: body.templateKey,
            purpose: body.purpose,
            channel: body.channel,
            locale: body.locale,
            version: body.version,
            externalTemplateName: body.externalTemplateName ?? null,
            dltTemplateId: body.dltTemplateId ?? null,
            subjectTemplate: body.subjectTemplate ?? null,
            bodyTemplate: body.bodyTemplate,
            allowedVariables: body.allowedVariables,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(saved, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePatchAdminCommunicationTemplateApprove(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.communications.templates',
      operationName: 'admin.communications.templates.approve',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = communicationTemplateApproveSchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const updated = await approveOrRetireTemplateForAdmin({
            caller: auth,
            templateId: body.templateId,
            approvalStatus: body.approvalStatus,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(updated, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminCommunicationReminders(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.communications.reminders',
      operationName: 'admin.communications.reminders.get',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const url = new URL(request.url);
          const pagination = parseBoundedPagination(url, 25);
          const data = await getRemindersDashboardForAdmin({
            caller: auth,
            status: (url.searchParams.get('status') as ReminderJobStatus) || undefined,
            pagination,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(data, {
            correlationId,
            pagination: {
              limit: pagination.limit,
              offset: pagination.offset,
              count: data.totalJobs,
            },
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePutAdminCommunicationReminders(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.communications.reminders',
      operationName: 'admin.communications.reminders.update',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = reminderSettingsUpdateSchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const updated = await updateReminderPolicyForAdmin({
            caller: auth,
            expectedVersion: body.expectedVersion,
            reminderEnabled: body.reminderEnabled,
            reminderLeadHours: body.reminderLeadHours,
            secondReminderEnabled: body.secondReminderEnabled,
            secondReminderLeadHours: body.secondReminderLeadHours,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(updated, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminProvidersStatus(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.communications.providers',
      operationName: 'admin.communications.providers.get',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const env = getServerEnv();
          const providers = await getProviderCapabilitiesSummaryForAdmin({
            caller: auth,
            env,
            uow: deps.uow,
            providers: createCommunicationProviderRegistry(env),
            correlationId,
          });
          return createSuccessResponse(
            { providers },
            { correlationId, cacheControl: NO_STORE_CACHE },
          );
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostAdminProviderReadinessCheck(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.communications.providers',
      operationName: 'admin.communications.providers.check',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = providerCheckRequestSchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'admin:provider_check',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            extraSubjectKey: auth.staff.id,
            correlationId,
          });
          const env = getServerEnv();
          const checked = await recordProviderReadinessCheckContract({
            caller: auth,
            providerKey: body.providerKey,
            env,
            uow: deps.uow,
            providers: createCommunicationProviderRegistry(env),
            correlationId,
          });
          return createSuccessResponse(checked, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminOperationsCosts(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.operations.costs',
      operationName: 'admin.operations.costs.get',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const data = await getFinOpsCostReportForAdmin({
            caller: auth,
            env: getServerEnv(),
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(data, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePutAdminOperationsBudgets(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.operations.budgets',
      operationName: 'admin.operations.budgets.update',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = centralBudgetUpdateSchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'admin:budget_update',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            extraSubjectKey: auth.staff.id,
            correlationId,
          });
          const updated = await updateCentralBudgetSettingsForAdmin({
            caller: auth,
            expectedVersion: body.expectedVersion,
            patch: {
              dailyAiRequestLimit: body.dailyAiRequestLimit,
              dailyEmbeddingLimit: body.dailyEmbeddingLimit,
              monthlyAiCostLimitInr: body.monthlyAiCostLimitInr,
              dailyCommunicationLimit: body.dailyCommunicationLimit,
              monthlyCommunicationCostLimitInr:
                body.monthlyCommunicationCostLimitInr,
              whatsappDailyLimit: body.whatsappDailyLimit,
              smsDailyLimit: body.smsDailyLimit,
              emailDailyLimit: body.emailDailyLimit,
              maxConcurrentRequests: body.maxConcurrentRequests,
              communicationMaxRetries: body.communicationMaxRetries,
              warningThreshold70Pct: body.warningThreshold70Pct,
              warningThreshold90Pct: body.warningThreshold90Pct,
              warningThreshold100Pct: body.warningThreshold100Pct,
            },
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(updated, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handleGetAdminOperationsHealth(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.operations.health',
      operationName: 'admin.operations.health.get',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const env = getServerEnv();
          const data = await getSystemHealthOverviewForAdmin({
            caller: auth,
            env,
            uow: deps.uow,
            providers: createCommunicationProviderRegistry(env),
            correlationId,
          });
          return createSuccessResponse(data, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostAdminOperationsHealthAck(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.admin.operations.health',
      operationName: 'admin.operations.health.acknowledge',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const body = healthAlertAckSchema.parse(
        await readBoundedJsonBody(request, { correlationId }),
      );
      return withApiRuntime<NextResponse>(
        async (deps) => {
          const auth = await authenticateAdminApiRequest({
            request,
            uow: deps.uow,
            correlationId,
          });
          const updated = await acknowledgeHealthAlertForAdmin({
            caller: auth,
            alertId: body.alertId,
            uow: deps.uow,
            correlationId,
          });
          return createSuccessResponse(updated, {
            correlationId,
            cacheControl: NO_STORE_CACHE,
          });
        },
        { overrideDeps },
      );
    },
  );
}
