import 'server-only';
import type { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerEnv } from '@/config/env';
import { RATE_LIMIT_POLICIES } from '@/config/security';
import { DomainError } from '@/domain/errors';
import {
  assertSameOriginForBrowserMutation,
  createSuccessResponse,
  enforceEndpointRateLimit,
  executeApiHandler,
  extractCookieValue,
  readBoundedJsonBody,
  resolveHashedClientIp,
} from '@/server/api/pipeline';
import { type ApiRuntimeDependencies, withApiRuntime } from '@/server/api/runtime';
import {
  STAFF_MFA_PENDING_COOKIE_NAME,
  STAFF_SESSION_COOKIE_NAME,
  buildClearMfaPendingCookieHeader,
  buildClearStaffSessionCookieHeader,
  buildMfaPendingSetCookieHeader,
  buildStaffSessionSetCookieHeader,
} from '@/server/auth/session';
import {
  type StaffLoginConfigOverrides,
  activateStaffMfaEnrolment,
  changeOwnStaffPassword,
  initiateStaffMfaEnrolment,
  loginStaffWithPassword,
  normalizeLoginIdentifier,
  regenerateStaffRecoveryCodes,
  terminateStaffSession,
  verifyStaffMfaStepUp,
} from '@/services/admin/staff-authentication-service';
import { resolveAuthenticatedStaffContext } from '@/services/admin/staff-authorisation-service';
import {
  completeStaffPasswordResetWithToken,
  executeInitialSuperAdminBootstrap,
  requestStaffPasswordRecovery,
} from '@/services/admin/staff-lifecycle-service';
import { localeSchema } from '@/validation/common';

const NO_STORE_CACHE = 'no-store, private, max-age=0';

const loginBodySchema = z.object({
  loginIdentifier: z.string().trim().min(3).max(160),
  password: z.string().min(1).max(128),
  locale: localeSchema.optional().default('en'),
});

const mfaVerifyBodySchema = z.object({
  code: z.string().trim().min(6).max(32),
});

const passwordChangeBodySchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10).max(128),
});

const passwordRecoveryBodySchema = z.object({
  loginIdentifier: z.string().trim().min(3).max(160),
});

const passwordResetBodySchema = z.object({
  token: z.string().trim().min(24).max(256),
  newPassword: z.string().min(10).max(128),
});

const bootstrapBodySchema = z.object({
  bootstrapToken: z.string().trim().min(32).max(256),
  fullName: z.string().trim().min(2).max(120),
  workEmail: z.string().trim().email().max(160),
  password: z.string().min(12).max(128),
});

const recoveryCodeRegenerateSchema = z.object({
  currentPassword: z.string().min(1).max(128),
});

function buildStaffConfigOverrides(
  deps?: ApiRuntimeDependencies,
): StaffLoginConfigOverrides | undefined {
  if (!deps?.flagOverrides) return undefined;
  return {
    mfaEncryptionSecret: deps.flagOverrides.staffMfaEncryptionKey,
    authSecret: deps.flagOverrides.authSecret,
    pbkdf2Iterations: deps.flagOverrides.pbkdf2Iterations,
  };
}

export function assertAdminSessionCookiePresent(params: {
  readonly request: Request;
  readonly correlationId: string;
  readonly allowPreMfaSession?: boolean;
}): string {
  const rawSession = extractCookieValue(params.request, STAFF_SESSION_COOKIE_NAME);
  const rawPending = extractCookieValue(
    params.request,
    STAFF_MFA_PENDING_COOKIE_NAME,
  );
  const candidateToken = rawSession || (params.allowPreMfaSession ? rawPending : null);

  if (!candidateToken) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: params.correlationId,
      patientMessageOverride: {
        en: 'Staff session authentication required.',
        te: 'సిబ్బంది సెషన్ ధృవీకరణ అవసరం.',
      },
      internalMessage: 'Missing staff session cookie.',
    });
  }

  return candidateToken;
}

export async function authenticateAdminApiRequest(params: {
  readonly request: Request;
  readonly uow: ApiRuntimeDependencies['uow'];
  readonly correlationId: string;
  readonly allowPreMfaSession?: boolean;
}) {
  const rawSession = extractCookieValue(params.request, STAFF_SESSION_COOKIE_NAME);
  const candidateToken = assertAdminSessionCookiePresent(params);

  const resolved = await resolveAuthenticatedStaffContext({
    rawSessionToken: candidateToken,
    uow: params.uow,
    correlationId: params.correlationId,
    allowPreMfaSession: params.allowPreMfaSession,
    touchSessionActivity: !params.allowPreMfaSession || Boolean(rawSession),
  });

  if (!resolved) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: params.correlationId,
      patientMessageOverride: {
        en: 'Your staff session has expired or been revoked. Please sign in again.',
        te: 'మీ సెషన్ గడువు ముగిసింది లేదా రద్దు చేయబడింది. దయచేసి మళ్లీ లాగిన్ చేయండి.',
      },
      internalMessage: 'Invalid, expired, inactive, or unverified staff session.',
    });
  }

  return resolved.context;
}

export async function handlePostAdminLogin(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/auth/login', operationName: 'admin_login' },
    async ({ correlationId }): Promise<NextResponse> => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = loginBodySchema.parse(rawBody);
      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);

      const outcome = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_auth_login',
            policy: RATE_LIMIT_POLICIES.adminAuthAttempt,
            correlationId,
            extraSubjectKey: normalizeLoginIdentifier(parsed.loginIdentifier),
          });

          return loginStaffWithPassword(
            {
              loginIdentifier: parsed.loginIdentifier,
              password: parsed.password,
              locale: parsed.locale,
              correlationId,
              ipHash,
              configOverrides: buildStaffConfigOverrides(overrideDeps),
            },
            uow,
          );
        },
        { overrideDeps },
      );

      const isProd = env.NODE_ENV === 'production';

      if (outcome.outcome === 'authenticated') {
        const res = createSuccessResponse(
          {
            status: 'authenticated' as const,
            expiresAtIso: outcome.expiresAtIso,
          },
          { correlationId, status: 200, cacheControl: NO_STORE_CACHE },
        );
        res.headers.append(
          'Set-Cookie',
          buildStaffSessionSetCookieHeader(
            outcome.rawSessionToken,
            env.STAFF_SESSION_ABSOLUTE_HOURS * 60 * 60,
            isProd,
          ),
        );
        res.headers.append('Set-Cookie', buildClearMfaPendingCookieHeader(isProd));
        return res;
      }

      const res = createSuccessResponse(
        {
          status: outcome.outcome,
          pendingExpiresAtIso: outcome.pendingExpiresAtIso,
        },
        { correlationId, status: 200, cacheControl: NO_STORE_CACHE },
      );
      res.headers.append(
        'Set-Cookie',
        buildMfaPendingSetCookieHeader(outcome.rawPendingToken, isProd),
      );
      res.headers.append('Set-Cookie', buildClearStaffSessionCookieHeader(isProd));
      return res;
    },
  );
}

export async function handlePostAdminMfaVerify(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
  mode: 'totp' | 'recovery_code' = 'totp',
) {
  return executeApiHandler(
    request,
    {
      routeId:
        mode === 'recovery_code'
          ? '/api/v1/admin/auth/mfa/recovery'
          : '/api/v1/admin/auth/mfa/verify',
      operationName:
        mode === 'recovery_code' ? 'admin_mfa_recovery_verify' : 'admin_mfa_verify',
    },
    async ({ correlationId }): Promise<NextResponse> => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = mfaVerifyBodySchema.parse(rawBody);
      const pendingToken = extractCookieValue(request, STAFF_MFA_PENDING_COOKIE_NAME);
      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);

      if (!pendingToken) {
        throw new DomainError({
          code: 'VERIFICATION_REQUIRED',
          correlationId,
          internalMessage: 'MFA pending challenge cookie missing.',
        });
      }

      const result = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: mode === 'recovery_code' ? 'admin_mfa_recovery' : 'admin_mfa_verify',
            policy: RATE_LIMIT_POLICIES.adminMfaVerify,
            correlationId,
          });

          return verifyStaffMfaStepUp(
            {
              rawPendingToken: pendingToken,
              mode,
              code: parsed.code,
              correlationId,
              ipHash,
              configOverrides: buildStaffConfigOverrides(overrideDeps),
            },
            uow,
          );
        },
        { overrideDeps },
      );

      const isProd = env.NODE_ENV === 'production';
      const res = createSuccessResponse(
        {
          verified: true as const,
          expiresAtIso: result.expiresAtIso,
          ...(typeof result.remainingRecoveryCodes === 'number'
            ? { remainingRecoveryCodes: result.remainingRecoveryCodes }
            : {}),
        },
        { correlationId, status: 200, cacheControl: NO_STORE_CACHE },
      );
      res.headers.append(
        'Set-Cookie',
        buildStaffSessionSetCookieHeader(
          result.rawSessionToken,
          env.STAFF_SESSION_ABSOLUTE_HOURS * 60 * 60,
          isProd,
        ),
      );
      res.headers.append('Set-Cookie', buildClearMfaPendingCookieHeader(isProd));
      return res;
    },
  );
}

export async function handlePostAdminMfaEnrol(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/auth/mfa/enrol', operationName: 'admin_mfa_enrol' },
    async ({ correlationId }): Promise<NextResponse> => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const result = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_mfa_enrol',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });

          const context = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
            allowPreMfaSession: true,
          });

          return initiateStaffMfaEnrolment(
            {
              staffId: context.staff.id,
              accountWorkEmail: context.staff.workEmail,
              correlationId,
              configOverrides: buildStaffConfigOverrides(overrideDeps),
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(result, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminMfaActivate(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/auth/mfa/activate',
      operationName: 'admin_mfa_activate',
    },
    async ({ correlationId }): Promise<NextResponse> => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = mfaVerifyBodySchema.parse(rawBody);
      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);

      const result = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_mfa_activate',
            policy: RATE_LIMIT_POLICIES.adminMfaVerify,
            correlationId,
          });

          const context = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
            allowPreMfaSession: true,
          });

          return activateStaffMfaEnrolment(
            {
              staffId: context.staff.id,
              totpCode: parsed.code,
              currentSessionIdToPromote: context.sessionId,
              correlationId,
              ipHash,
              configOverrides: buildStaffConfigOverrides(overrideDeps),
            },
            uow,
          );
        },
        { overrideDeps },
      );

      const isProd = env.NODE_ENV === 'production';
      const res = createSuccessResponse(
        {
          activated: result.activated,
          recoveryCodes: result.recoveryCodes,
          expiresAtIso: result.expiresAtIso,
        },
        { correlationId, status: 200, cacheControl: NO_STORE_CACHE },
      );
      res.headers.append(
        'Set-Cookie',
        buildStaffSessionSetCookieHeader(
          result.rawSessionToken,
          env.STAFF_SESSION_ABSOLUTE_HOURS * 60 * 60,
          isProd,
        ),
      );
      res.headers.append('Set-Cookie', buildClearMfaPendingCookieHeader(isProd));
      return res;
    },
  );
}

export async function handlePostAdminMfaRecoveryCodes(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/auth/mfa/recovery-codes',
      operationName: 'admin_mfa_recovery_codes_regenerate',
    },
    async ({ correlationId }): Promise<NextResponse> => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = recoveryCodeRegenerateSchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const outcome = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_mfa_recovery_regen',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const context = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });

          return regenerateStaffRecoveryCodes(
            {
              context,
              currentPassword: parsed.currentPassword,
              correlationId,
              ipHash,
              configOverrides: buildStaffConfigOverrides(overrideDeps),
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(outcome, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminLogout(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/auth/logout', operationName: 'admin_logout' },
    async ({ correlationId }): Promise<NextResponse> => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const env = getServerEnv();
      const rawSession = extractCookieValue(request, STAFF_SESSION_COOKIE_NAME);
      const rawPending = extractCookieValue(request, STAFF_MFA_PENDING_COOKIE_NAME);
      const ipHash = await resolveHashedClientIp(request);

      if (rawSession || rawPending) {
        try {
          await withApiRuntime(
            async ({ uow }) => {
              if (rawSession) {
                const resolved = await resolveAuthenticatedStaffContext({
                  rawSessionToken: rawSession,
                  uow,
                  correlationId,
                  allowPreMfaSession: true,
                  touchSessionActivity: false,
                });
                await terminateStaffSession(
                  {
                    rawToken: rawSession,
                    staffId: resolved?.context.staff.id,
                    correlationId,
                    ipHash,
                  },
                  uow,
                );
              }
              if (rawPending) {
                await terminateStaffSession(
                  { rawToken: rawPending, correlationId, ipHash },
                  uow,
                );
              }
            },
            { overrideDeps },
          );
        } catch {
          // Always clear client cookies even if backend token lookup fails cleanly
        }
      }

      const isProd = env.NODE_ENV === 'production';
      const res = createSuccessResponse(
        { terminated: true as const },
        { correlationId, status: 200, cacheControl: NO_STORE_CACHE },
      );
      res.headers.append('Set-Cookie', buildClearStaffSessionCookieHeader(isProd));
      res.headers.append('Set-Cookie', buildClearMfaPendingCookieHeader(isProd));
      return res;
    },
  );
}

export async function handleGetAdminSession(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    { routeId: '/api/v1/admin/auth/session', operationName: 'admin_get_session' },
    async ({ correlationId }): Promise<NextResponse> => {
      assertAdminSessionCookiePresent({ request, correlationId });
      const context = await withApiRuntime(
        async ({ uow }) =>
          authenticateAdminApiRequest({ request, uow, correlationId }),
        { overrideDeps },
      );

      return createSuccessResponse(context, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminPasswordChange(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/auth/password/change',
      operationName: 'admin_password_change',
    },
    async ({ correlationId }): Promise<NextResponse> => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = passwordChangeBodySchema.parse(rawBody);
      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);

      const outcome = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_password_change',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const context = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return changeOwnStaffPassword(
            {
              context,
              currentPassword: parsed.currentPassword,
              newPassword: parsed.newPassword,
              correlationId,
              ipHash,
              configOverrides: buildStaffConfigOverrides(overrideDeps),
            },
            uow,
          );
        },
        { overrideDeps },
      );

      const isProd = env.NODE_ENV === 'production';
      const res = createSuccessResponse(
        {
          passwordUpdated: true as const,
          expiresAtIso: outcome.expiresAtIso,
          revokedOtherSessionsCount: outcome.revokedOtherSessionsCount,
        },
        { correlationId, status: 200, cacheControl: NO_STORE_CACHE },
      );
      res.headers.set(
        'Set-Cookie',
        buildStaffSessionSetCookieHeader(
          outcome.rawRotatedSessionToken,
          env.STAFF_SESSION_ABSOLUTE_HOURS * 60 * 60,
          isProd,
        ),
      );
      return res;
    },
  );
}

export async function handlePostAdminPasswordRecovery(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/auth/password/recovery',
      operationName: 'admin_password_recovery_request',
    },
    async ({ correlationId }): Promise<NextResponse> => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = passwordRecoveryBodySchema.parse(rawBody);
      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);

      const result = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_password_recovery',
            policy: RATE_LIMIT_POLICIES.adminPasswordRecovery,
            correlationId,
            extraSubjectKey: normalizeLoginIdentifier(parsed.loginIdentifier),
          });
          return requestStaffPasswordRecovery(
            {
              loginIdentifier: parsed.loginIdentifier,
              emailDeliveryConfigured: Boolean(
                env.ENABLE_EMAIL_NOTIFICATIONS && env.RESEND_API_KEY,
              ),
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
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminPasswordReset(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/auth/password/reset',
      operationName: 'admin_password_reset_complete',
    },
    async ({ correlationId }): Promise<NextResponse> => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = passwordResetBodySchema.parse(rawBody);
      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);

      const result = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_password_reset',
            policy: RATE_LIMIT_POLICIES.adminPasswordReset,
            correlationId,
          });
          return completeStaffPasswordResetWithToken(
            {
              rawResetToken: parsed.token,
              newPassword: parsed.newPassword,
              correlationId,
              ipHash,
              configOverrides: buildStaffConfigOverrides(overrideDeps),
            },
            uow,
          );
        },
        { overrideDeps },
      );

      const res = createSuccessResponse(result, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
      res.headers.set(
        'Set-Cookie',
        buildClearStaffSessionCookieHeader(env.NODE_ENV === 'production'),
      );
      return res;
    },
  );
}

export async function handlePostAdminBootstrap(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/auth/bootstrap',
      operationName: 'admin_initial_super_admin_bootstrap',
    },
    async ({ correlationId }): Promise<NextResponse> => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = bootstrapBodySchema.parse(rawBody);
      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);

      const outcome = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_bootstrap',
            policy: RATE_LIMIT_POLICIES.adminBootstrap,
            correlationId,
          });

          return executeInitialSuperAdminBootstrap(
            {
              bootstrapToken: parsed.bootstrapToken,
              fullName: parsed.fullName,
              workEmail: parsed.workEmail,
              password: parsed.password,
              correlationId,
              ipHash,
              configOverrides: {
                ...buildStaffConfigOverrides(overrideDeps),
                enableInitialAdminBootstrap:
                  overrideDeps?.flagOverrides?.enableInitialAdminBootstrap,
                expectedBootstrapToken:
                  overrideDeps?.flagOverrides?.expectedBootstrapToken,
              },
            },
            uow,
          );
        },
        { overrideDeps },
      );

      const res = createSuccessResponse(
        {
          bootstrapped: true as const,
          staffId: outcome.staffId,
          workEmail: outcome.workEmail,
          mfaEnrolmentRequired: true as const,
          pendingExpiresAtIso: outcome.pendingExpiresAtIso,
        },
        { correlationId, status: 201, cacheControl: NO_STORE_CACHE },
      );
      res.headers.set(
        'Set-Cookie',
        buildMfaPendingSetCookieHeader(
          outcome.rawPendingMfaEnrolmentToken,
          env.NODE_ENV === 'production',
        ),
      );
      return res;
    },
  );
}
