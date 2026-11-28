import { describe, expect, it, vi } from 'vitest';
import {
  handleGetAdminSession,
  handlePostAdminBootstrap,
  handlePostAdminLogin,
  handlePostAdminLogout,
  handlePostAdminMfaActivate,
  handlePostAdminMfaEnrol,
  handlePostAdminPasswordChange,
} from '@/server/api/handlers/admin-auth-handlers';
import {
  handleGetAdminAuditLogs,
  handleGetAdminDashboardSummary,
  handleGetAdminSearch,
  handleGetAdminSettings,
  handleGetAdminStaffDirectory,
  handlePostAdminStaffInvitation,
  handlePostAdminStaffInvitationAccept,
} from '@/server/api/handlers/admin-operations-handlers';
import type { ApiRuntimeDependencies } from '@/server/api/runtime';
import { InMemoryRateLimiter } from '@/server/security/rate-limit';
import { createDefaultNotificationProviderRegistry } from '@/services/notifications/provider-abstraction';
import {
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

vi.mock('server-only', () => ({}));

function buildAdminApiTestDeps() {
  const base = createDefaultTestDbState();
  const uow = createInMemoryAppointmentUnitOfWork(base);
  const deps: ApiRuntimeDependencies = {
    uow,
    rateLimiter: new InMemoryRateLimiter(),
    providers: createDefaultNotificationProviderRegistry({
      ENABLE_SMS_NOTIFICATIONS: false,
      ENABLE_EMAIL_NOTIFICATIONS: false,
      ENABLE_WHATSAPP_NOTIFICATIONS: false,
      RESEND_API_KEY: undefined,
      META_WHATSAPP_ACCESS_TOKEN: undefined,
    }),
    flagOverrides: {
      staffMfaEncryptionKey: 'api-route-mfa-encryption-key-min32chars!',
      authSecret: 'api-route-auth-secret-minimum-32-chars!',
      pbkdf2Iterations: 15_000,
      enableInitialAdminBootstrap: true,
      expectedBootstrapToken: 'api-route-bootstrap-token-min-32-chars!',
    },
  };
  return { uow, deps };
}

describe('Protected Admin API Route Contracts (/api/v1/admin/*)', () => {
  it('enforces auth gates, CSRF protection, private no-store caching, MFA bootstrap flow, and role-scoped dashboard/search', async () => {
    const { uow, deps } = buildAdminApiTestDeps();

    // 1. Unauthenticated /session and /dashboard/summary MUST return 401
    const unauthSession = await handleGetAdminSession(
      new Request('https://elitehospital.example/api/v1/admin/auth/session'),
      deps,
    );
    expect(unauthSession.status).toBe(401);
    expect(unauthSession.headers.get('Cache-Control')).toContain('no-store');

    const unauthDash = await handleGetAdminDashboardSummary(
      new Request('https://elitehospital.example/api/v1/admin/dashboard/summary'),
      deps,
    );
    expect(unauthDash.status).toBe(401);

    // 2. Cross-origin CSRF attack rejected (403)
    const csrfAttempt = await handlePostAdminLogin(
      new Request('https://elitehospital.example/api/v1/admin/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://malicious.example',
          Host: 'elitehospital.example',
        },
        body: JSON.stringify({
          loginIdentifier: 'admin@elitehospital.example',
          password: 'Password123456',
        }),
      }),
      deps,
    );
    expect(csrfAttempt.status).toBe(403);

    // 3. Initial SUPER_ADMIN bootstrap -> sets pending MFA cookie, NOT full eh_staff_session
    const bootRes = await handlePostAdminBootstrap(
      new Request('https://elitehospital.example/api/v1/admin/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bootstrapToken: 'api-route-bootstrap-token-min-32-chars!',
          fullName: 'Bootstrap Medical Superintendent',
          workEmail: 'super@elitehospital.example',
          password: 'Tirupati-MedSupt-Pass-9812!',
        }),
      }),
      deps,
    );
    expect(bootRes.status).toBe(201);
    const bootSetCookie = bootRes.headers.get('Set-Cookie') ?? '';
    expect(bootSetCookie).toContain('eh_staff_mfa_pending=');
    expect(bootSetCookie).not.toContain('eh_staff_session=');
    const pendingCookiePair = bootSetCookie.split(';')[0]!;

    // 4. Enrol + activate MFA -> mints eh_staff_session (AAL2)
    const enrolRes = await handlePostAdminMfaEnrol(
      new Request('https://elitehospital.example/api/v1/admin/auth/mfa/enrol', {
        method: 'POST',
        headers: { Cookie: pendingCookiePair },
      }),
      deps,
    );
    expect(enrolRes.status).toBe(200);
    const enrolJson = (await enrolRes.json()) as {
      data: { manualEntryKey: string };
    };

    const { decodeBase32, generateHotpCode } = await import('@/domain/admin/totp');
    const step = Math.floor(Date.now() / 1000 / 30);
    const code = await generateHotpCode(decodeBase32(enrolJson.data.manualEntryKey)!, step);

    const activateRes = await handlePostAdminMfaActivate(
      new Request('https://elitehospital.example/api/v1/admin/auth/mfa/activate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: pendingCookiePair,
        },
        body: JSON.stringify({ code }),
      }),
      deps,
    );
    expect(activateRes.status).toBe(200);
    const activateCookieHeader = activateRes.headers.get('Set-Cookie') ?? '';
    expect(activateCookieHeader).toContain('eh_staff_session=');
    const adminCookiePair = activateCookieHeader
      .split(',')
      .find((c) => c.trim().startsWith('eh_staff_session='))!
      .trim()
      .split(';')[0]!;

    // 5. Verified SUPER_ADMIN accesses dashboard, staff directory, audit logs, and settings
    const dashRes = await handleGetAdminDashboardSummary(
      new Request('https://elitehospital.example/api/v1/admin/dashboard/summary', {
        headers: { Cookie: adminCookiePair },
      }),
      deps,
    );
    expect(dashRes.status).toBe(200);
    const dashJson = (await dashRes.json()) as {
      data: { schedulingTimezone: string; metrics: { awaitingReviewAppointments: { state: string } } };
    };
    expect(dashJson.data.schedulingTimezone).toBe('Asia/Kolkata');
    expect(dashJson.data.metrics.awaitingReviewAppointments.state).toBe('available');

    // Invite RECEPTIONIST -> RECEPTIONIST lacks staff.read / audit.read / settings.read -> HTTP 403
    const invRes = await handlePostAdminStaffInvitation(
      new Request('https://elitehospital.example/api/v1/admin/staff/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookiePair },
        body: JSON.stringify({
          fullName: 'Front Desk Staff',
          workEmail: 'desk@elitehospital.example',
          roleCode: 'RECEPTIONIST',
        }),
      }),
      deps,
    );
    expect(invRes.status).toBe(201);
    const invJson = (await invRes.json()) as {
      data: { manualOnboardingPathWithFragment: string };
    };
    const invToken = invJson.data.manualOnboardingPathWithFragment.split('#token=')[1]!;

    const accRes = await handlePostAdminStaffInvitationAccept(
      new Request('https://elitehospital.example/api/v1/admin/staff/invitations/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: invToken,
          password: 'Tirupati-Reception-9871!',
        }),
      }),
      deps,
    );
    expect(accRes.status).toBe(200);
    const deskCookie = (accRes.headers.get('Set-Cookie') ?? '').split(';')[0]!;

    const forbiddenStaffList = await handleGetAdminStaffDirectory(
      new Request('https://elitehospital.example/api/v1/admin/staff', {
        headers: { Cookie: deskCookie },
      }),
      deps,
    );
    expect(forbiddenStaffList.status).toBe(403);

    const forbiddenAudits = await handleGetAdminAuditLogs(
      new Request('https://elitehospital.example/api/v1/admin/audit-logs', {
        headers: { Cookie: deskCookie },
      }),
      deps,
    );
    expect(forbiddenAudits.status).toBe(403);

    const forbiddenSettings = await handleGetAdminSettings(
      new Request('https://elitehospital.example/api/v1/admin/settings', {
        headers: { Cookie: deskCookie },
      }),
      deps,
    );
    expect(forbiddenSettings.status).toBe(403);

    // Scoped search returns empty authorized results without leaking staff accounts to RECEPTIONIST
    const searchRes = await handleGetAdminSearch(
      new Request('https://elitehospital.example/api/v1/admin/search?q=Front', {
        headers: { Cookie: deskCookie },
      }),
      deps,
    );
    expect(searchRes.status).toBe(200);
    const searchJson = (await searchRes.json()) as {
      data: { staff: unknown[] };
    };
    expect(searchJson.data.staff).toHaveLength(0);

    // Logout terminates staff session immediately
    const logoutRes = await handlePostAdminLogout(
      new Request('https://elitehospital.example/api/v1/admin/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookiePair },
        body: JSON.stringify({}),
      }),
      deps,
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get('Set-Cookie')).toContain('Max-Age=0');

    const postLogoutSession = await handleGetAdminSession(
      new Request('https://elitehospital.example/api/v1/admin/auth/session', {
        headers: { Cookie: adminCookiePair },
      }),
      deps,
    );
    expect(postLogoutSession.status).toBe(401);

    expect(uow.state.auditEvents.length).toBeGreaterThan(0);
    expect(handlePostAdminPasswordChange).toBeDefined();
  });
});
