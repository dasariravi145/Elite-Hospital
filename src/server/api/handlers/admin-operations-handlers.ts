import 'server-only';
import type { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerEnv } from '@/config/env';
import { RATE_LIMIT_POLICIES } from '@/config/security';
import { STAFF_ACCOUNT_STATUSES } from '@/domain/admin/types';
import { normalizeIndianPhone } from '@/lib/formatting';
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
  buildClearStaffSessionCookieHeader,
  buildMfaPendingSetCookieHeader,
  buildStaffSessionSetCookieHeader,
} from '@/server/auth/session';
import {
  executeAuthorisedAdminSearch,
  getAdminDashboardSummary,
  getHospitalSettingsFoundation,
  listRolesAndPermissionsMatrix,
  queryAuditLogsForAdmin,
  updateHospitalSettingsFoundation,
} from '@/services/admin/admin-operations-service';
import {
  listActiveSessionsForStaff,
  revokeMfaForTargetStaff,
  revokeStaffSessionsAction,
} from '@/services/admin/staff-authentication-service';
import {
  acceptStaffInvitation,
  assignStaffRolesForAccount,
  getStaffAccountDetailForAdmin,
  inviteStaffMember,
  issueInternalPasswordResetForStaff,
  listStaffDirectoryForAdmin,
  transitionStaffAccountStatus,
  updateOwnStaffProfile,
} from '@/services/admin/staff-lifecycle-service';
import { isoDateSchema, localeSchema } from '@/validation/common';
import { authenticateAdminApiRequest } from './admin-auth-handlers';

const NO_STORE_CACHE = 'no-store, private, max-age=0';

const inviteStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  workEmail: z.string().trim().email().max(160),
  workPhone: z.string().trim().max(24).optional().nullable(),
  roleCode: z.string().trim().min(2).max(64),
  linkedConsultantId: z.string().uuid().optional().nullable(),
  preferredLocale: localeSchema.optional().default('en'),
});

const acceptInviteSchema = z.object({
  token: z.string().trim().min(24).max(256),
  password: z.string().min(10).max(128),
});

const patchStaffAccountSchema = z.object({
  action: z.enum(['transition_status']),
  nextStatus: z.enum(STAFF_ACCOUNT_STATUSES),
  expectedVersion: z.number().int().min(1),
});

const assignRolesSchema = z.object({
  roleCodes: z.array(z.string().trim().min(2).max(64)).min(1).max(6),
  expectedVersion: z.number().int().min(1),
  linkedConsultantId: z.string().uuid().optional().nullable(),
});

const revokeSessionSchema = z.object({
  scope: z.enum(['single_session', 'other_own_sessions', 'all_for_staff']),
  sessionId: z.string().uuid().optional(),
  targetStaffId: z.string().uuid().optional(),
});

const updateOwnProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  workPhone: z.string().trim().max(24).optional().nullable(),
  preferredLocale: localeSchema,
});

const updateSettingsSchema = z.object({
  expectedVersion: z.number().int().min(1),
  appointmentRequestsEnabled: z.boolean().optional(),
  onlineConsultationEnabled: z.boolean().optional(),
  bookingWindowDays: z.number().int().min(1).max(180).optional(),
  generalOpeningInfo: z
    .object({ en: z.string().trim().min(2).max(240), te: z.string().trim().min(2).max(300) })
    .optional(),
  generalOpdInfo: z
    .object({ en: z.string().trim().min(2).max(300), te: z.string().trim().min(2).max(360) })
    .optional(),
});

export async function handleGetAdminDashboardSummary(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/dashboard/summary',
      operationName: 'admin_dashboard_summary',
    },
    async ({ correlationId }) => {
      const summary = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return getAdminDashboardSummary({ caller, correlationId }, uow);
        },
        { overrideDeps },
      );

      return createSuccessResponse(summary, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminStaffDirectory(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/staff', operationName: 'admin_list_staff' },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const search = url.searchParams.get('search') ?? undefined;
      const statusParam = url.searchParams.get('status') ?? undefined;
      const roleCode = url.searchParams.get('role') ?? undefined;
      const limit = Number(url.searchParams.get('limit') ?? '20');
      const offset = Number(url.searchParams.get('offset') ?? '0');

      const parsedStatus = statusParam
        ? z.enum(STAFF_ACCOUNT_STATUSES).parse(statusParam)
        : undefined;

      const directory = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listStaffDirectoryForAdmin(
            {
              caller,
              search,
              status: parsedStatus,
              roleCode,
              limit: Number.isNaN(limit) ? 20 : limit,
              offset: Number.isNaN(offset) ? 0 : offset,
              correlationId,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(directory, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminStaffInvitation(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/staff/invitations',
      operationName: 'admin_invite_staff',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = inviteStaffSchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);
      const normalizedPhone = parsed.workPhone
        ? normalizeIndianPhone(parsed.workPhone)
        : null;

      const result = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_staff_invite',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return inviteStaffMember(
            {
              caller,
              fullName: parsed.fullName,
              workEmail: parsed.workEmail,
              workPhoneE164: normalizedPhone,
              roleCode: parsed.roleCode,
              linkedConsultantId: parsed.linkedConsultantId ?? null,
              preferredLocale: parsed.preferredLocale,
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
        status: 201,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminStaffInvitationAccept(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler<unknown>(
    request,
    {
      routeId: '/api/v1/admin/staff/invitations/accept',
      operationName: 'admin_accept_staff_invitation',
    },
    async ({ correlationId }): Promise<NextResponse<unknown>> => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = acceptInviteSchema.parse(rawBody);
      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);

      const outcome = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_invitation_accept',
            policy: RATE_LIMIT_POLICIES.adminInvitationAccept,
            correlationId,
          });
          return acceptStaffInvitation(
            {
              rawInvitationToken: parsed.token,
              password: parsed.password,
              correlationId,
              ipHash,
              configOverrides: overrideDeps?.flagOverrides
                ? {
                    mfaEncryptionSecret: overrideDeps.flagOverrides.staffMfaEncryptionKey,
                    authSecret: overrideDeps.flagOverrides.authSecret,
                    pbkdf2Iterations: overrideDeps.flagOverrides.pbkdf2Iterations,
                  }
                : undefined,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      const isProd = env.NODE_ENV === 'production';

      if (outcome.outcome === 'mfa_enrolment_required') {
        const res = createSuccessResponse(
          {
            outcome: outcome.outcome,
            pendingExpiresAtIso: outcome.pendingExpiresAtIso,
          },
          { correlationId, status: 200, cacheControl: NO_STORE_CACHE },
        );
        res.headers.set(
          'Set-Cookie',
          buildMfaPendingSetCookieHeader(outcome.rawPendingToken, isProd),
        );
        return res;
      }

      const res = createSuccessResponse(
        {
          outcome: outcome.outcome,
          expiresAtIso: outcome.expiresAtIso,
        },
        { correlationId, status: 200, cacheControl: NO_STORE_CACHE },
      );
      res.headers.set(
        'Set-Cookie',
        buildStaffSessionSetCookieHeader(
          outcome.rawSessionToken,
          env.STAFF_SESSION_ABSOLUTE_HOURS * 60 * 60,
          isProd,
        ),
      );
      return res;
    },
  );
}

export async function handleGetAdminStaffDetail(
  request: Request,
  staffId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/staff/[id]',
      operationName: 'admin_get_staff_detail',
    },
    async ({ correlationId }) => {
      const validId = z.string().uuid().parse(staffId);
      const detail = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return getStaffAccountDetailForAdmin(
            { caller, targetStaffId: validId, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(detail, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchAdminStaffAccount(
  request: Request,
  staffId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/staff/[id]',
      operationName: 'admin_update_staff_account',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = z.string().uuid().parse(staffId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = patchStaffAccountSchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_staff_transition',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return transitionStaffAccountStatus(
            {
              caller,
              targetStaffId: validId,
              nextStatus: parsed.nextStatus,
              expectedVersion: parsed.expectedVersion,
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
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminStaffRoles(
  request: Request,
  staffId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/staff/[id]/roles',
      operationName: 'admin_assign_staff_roles',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = z.string().uuid().parse(staffId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = assignRolesSchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_staff_roles',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return assignStaffRolesForAccount(
            {
              caller,
              targetStaffId: validId,
              roleCodes: parsed.roleCodes,
              expectedVersion: parsed.expectedVersion,
              linkedConsultantId: parsed.linkedConsultantId,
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
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminStaffResetToken(
  request: Request,
  staffId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/staff/[id]/recovery-token',
      operationName: 'admin_issue_internal_password_reset',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = z.string().uuid().parse(staffId);
      const ipHash = await resolveHashedClientIp(request);

      const result = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_internal_pw_reset',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return issueInternalPasswordResetForStaff(
            {
              caller,
              targetStaffId: validId,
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
        status: 201,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminStaffMfaRevoke(
  request: Request,
  staffId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/staff/[id]/mfa-revoke',
      operationName: 'admin_revoke_staff_mfa',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = z.string().uuid().parse(staffId);
      const ipHash = await resolveHashedClientIp(request);

      await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_staff_mfa_revoke',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return revokeMfaForTargetStaff(
            {
              actor: caller,
              targetStaffId: validId,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(
        { mfaRevoked: true as const },
        { correlationId, status: 200, cacheControl: NO_STORE_CACHE },
      );
    },
  );
}

export async function handleGetAdminRoles(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/roles', operationName: 'admin_list_roles' },
    async ({ correlationId }) => {
      const data = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listRolesAndPermissionsMatrix({ caller, correlationId }, uow);
        },
        { overrideDeps },
      );

      return createSuccessResponse(data, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminSessions(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/sessions', operationName: 'admin_list_sessions' },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const requestedStaffId = url.searchParams.get('staffId') ?? undefined;
      const validStaffId = requestedStaffId
        ? z.string().uuid().parse(requestedStaffId)
        : undefined;

      const sessions = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listActiveSessionsForStaff(
            {
              caller,
              targetStaffId: validStaffId ?? caller.staff.id,
              correlationId,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(
        { items: sessions },
        { correlationId, status: 200, cacheControl: NO_STORE_CACHE },
      );
    },
  );
}

export async function handlePostAdminSessionsRevoke(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/sessions/revoke',
      operationName: 'admin_revoke_sessions',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = revokeSessionSchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const env = getServerEnv();
      let currentSessionRevoked = false;

      const resData = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_sessions_revoke',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          if (
            parsed.scope === 'single_session' &&
            parsed.sessionId === caller.sessionId
          ) {
            currentSessionRevoked = true;
          }
          return revokeStaffSessionsAction(
            {
              caller,
              scope: parsed.scope,
              sessionId: parsed.sessionId,
              targetStaffId: parsed.targetStaffId,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      const response = createSuccessResponse(resData, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
      if (currentSessionRevoked) {
        response.headers.set(
          'Set-Cookie',
          buildClearStaffSessionCookieHeader(env.NODE_ENV === 'production'),
        );
      }
      return response;
    },
  );
}

export async function handleGetAdminAuditLogs(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/audit-logs', operationName: 'admin_query_audit_logs' },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const actorId = url.searchParams.get('actorId')
        ? z.string().uuid().parse(url.searchParams.get('actorId'))
        : undefined;
      const action = url.searchParams.get('action') ?? undefined;
      const resourceType = url.searchParams.get('resourceType') ?? undefined;
      const outcomeParam = url.searchParams.get('outcome');
      const outcome = outcomeParam
        ? z.enum(['success', 'denied', 'error']).parse(outcomeParam)
        : undefined;
      const correlationIdFilter = url.searchParams.get('correlationId') ?? undefined;
      const dateFromIso = url.searchParams.get('dateFrom')
        ? isoDateSchema.parse(url.searchParams.get('dateFrom'))
        : undefined;
      const dateToIso = url.searchParams.get('dateTo')
        ? isoDateSchema.parse(url.searchParams.get('dateTo'))
        : undefined;
      const limit = Number(url.searchParams.get('limit') ?? '25');
      const offset = Number(url.searchParams.get('offset') ?? '0');

      const data = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return queryAuditLogsForAdmin(
            {
              caller,
              actorId,
              action,
              resourceType,
              outcome,
              correlationIdFilter,
              dateFromIso,
              dateToIso,
              limit: Number.isNaN(limit) ? 25 : limit,
              offset: Number.isNaN(offset) ? 0 : offset,
              correlationId,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(data, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchAdminOwnProfile(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/profile', operationName: 'admin_update_own_profile' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = updateOwnProfileSchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);
      const normalizedPhone = parsed.workPhone
        ? normalizeIndianPhone(parsed.workPhone)
        : null;

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_profile_update',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return updateOwnStaffProfile(
            {
              caller,
              fullName: parsed.fullName,
              workPhoneE164: normalizedPhone,
              preferredLocale: parsed.preferredLocale,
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
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminSettings(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/settings', operationName: 'admin_get_settings' },
    async ({ correlationId }) => {
      const settings = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return getHospitalSettingsFoundation({ caller, correlationId }, uow);
        },
        { overrideDeps },
      );

      return createSuccessResponse(settings, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchAdminSettings(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/settings', operationName: 'admin_update_settings' },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = updateSettingsSchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_settings_update',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return updateHospitalSettingsFoundation(
            {
              caller,
              expectedVersion: parsed.expectedVersion,
              appointmentRequestsEnabled: parsed.appointmentRequestsEnabled,
              onlineConsultationEnabled: parsed.onlineConsultationEnabled,
              bookingWindowDays: parsed.bookingWindowDays,
              generalOpeningInfo: parsed.generalOpeningInfo,
              generalOpdInfo: parsed.generalOpdInfo,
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
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminSearch(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/search', operationName: 'admin_authorised_search' },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const q = (url.searchParams.get('q') ?? '').slice(0, 64);

      const results = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return executeAuthorisedAdminSearch(
            { caller, query: q, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(results, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}
