import { describe, expect, it } from 'vitest';
import { hashOpaqueToken } from '@/domain/appointments/security';
import { ADMIN_PERMISSION_DEFINITIONS, type AdminPermissionCode } from '@/domain/admin/rbac';
import {
  handleGetAdminCmsFacts,
  handleGetAdminCmsOverview,
  handlePostAdminCmsFact,
  handlePostAdminCmsMedia,
  handlePostAdminCmsPage,
  handlePostAdminCmsPagePublish,
} from '@/server/api/handlers/admin-cms-handlers';
import {
  handlePatchAdminCmsLegal,
  handlePostAdminCmsLegal,
} from '@/server/api/handlers/admin-cms-editorial-handlers';
import { handleGetAppointmentConfiguration } from '@/server/api/handlers/public-handlers';
import { STAFF_SESSION_COOKIE_NAME } from '@/server/auth/session';
import type { ApiRuntimeDependencies } from '@/server/api/runtime';
import { InMemoryRateLimiter } from '@/server/security/rate-limit';
import { NotificationProviderRegistry } from '@/services/notifications/provider-abstraction';
import { createInMemoryAppointmentUnitOfWork } from '../fixtures/appointment-fixtures';

async function setupCmsApiContext(
  roleCode: 'CONTENT_MANAGER' | 'LEGAL_REVIEWER' | 'HOSPITAL_ADMIN',
  permissions: ReadonlyArray<AdminPermissionCode>,
) {
  const { uow, state } = createInMemoryAppointmentUnitOfWork();
  const staffId = `99999999-9999-4999-8999-${roleCode === 'HOSPITAL_ADMIN' ? '000000000001' : roleCode === 'LEGAL_REVIEWER' ? '000000000002' : '000000000003'}`;
  const rawToken = `staff-session-token-${roleCode}-${Date.now()}`;
  const tokenHash = await hashOpaqueToken(rawToken);
  const now = new Date();

  state.admin.staffAccounts.push({
    id: staffId,
    fullName: `Test ${roleCode}`,
    normalizedLoginIdentifier: `${roleCode.toLowerCase()}@elitehospital.example`,
    workEmail: `${roleCode.toLowerCase()}@elitehospital.example`,
    workPhoneE164: '+917799810077',
    accountStatus: 'ACTIVE',
    mfaRequired: true,
    mfaEnrolled: true,
    linkedConsultantId: null,
    preferredLocale: 'en',
    lastLoginAt: now,
    passwordChangedAt: now,
    invitedAt: now,
    activatedAt: now,
    suspendedAt: null,
    disabledAt: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
    version: 1,
  });

  state.admin.staffRoles.push({
    id: `role-assign-${staffId}`,
    staffId,
    roleId: `role-${roleCode}`,
    roleCode,
    assignedByStaffId: null,
    assignedAt: now,
    revokedAt: null,
  });
  state.admin.roles.push({
    id: `role-${roleCode}`,
    code: roleCode,
    nameEn: roleCode,
    nameTe: roleCode,
    descriptionEn: roleCode,
    descriptionTe: roleCode,
    isSystemRole: true,
    isApprovedForUse: true,
    mfaRequired: true,
    createdAt: now,
    updatedAt: now,
    version: 1,
  });
  for (const perm of permissions) {
    if (!state.admin.permissions.some((p) => p.code === perm)) {
      const def = ADMIN_PERMISSION_DEFINITIONS.find((d) => d.code === perm);
      state.admin.permissions.push({
        id: `perm-${perm}`,
        code: perm,
        moduleGroup: def?.group ?? 'website_content_management',
        descriptionEn: perm,
        descriptionTe: perm,
        requiresClinicalAuthority: Boolean(def?.requiresClinicalAuthority),
        requiresLegalAuthority: Boolean(def?.requiresLegalAuthority),
        createdAt: now,
      });
    }
    state.admin.rolePermissions.push({
      roleId: `role-${roleCode}`,
      permissionCode: perm,
    });
  }

  state.admin.staffSessions.push({
    id: `sess-${staffId}`,
    staffId,
    tokenHash,
    assuranceLevel: 'AAL2',
    mfaVerified: true,
    mfaVerifiedAt: now,
    createdAt: now,
    lastActivityAt: now,
    lastAuthenticatedAt: now,
    idleExpiresAt: new Date(now.getTime() + 1800_000),
    absoluteExpiresAt: new Date(now.getTime() + 28800_000),
    revokedAt: null,
    revokedReason: null,
    createdByIpHash: null,
  });

  const deps: ApiRuntimeDependencies = {
    uow,
    rateLimiter: new InMemoryRateLimiter(),
    providers: new NotificationProviderRegistry([]),
  };

  return { rawToken, deps, state };
}

describe('Admin CMS API Handlers: Auth, CSRF, RBAC, No-Store Headers & Public Sync', () => {
  it('blocks unauthenticated requests, rejects cross-origin CSRF mutations, enforces RBAC & emits Cache-Control no-store', async () => {
    const { rawToken, deps } = await setupCmsApiContext('CONTENT_MANAGER', [
      'content.read',
      'content.create',
      'content.update',
      'media.manage',
    ]);

    // 1. Unauthenticated returns 401/VERIFICATION_REQUIRED
    const unauthRes = await handleGetAdminCmsOverview(
      new Request('https://elitehospital.test/api/v1/admin/cms/overview', {
        method: 'GET',
      }),
      deps,
    );
    expect(unauthRes.status).toBe(401);

    // 2. Cross-origin CSRF blocked on mutation
    const csrfRes = await handlePostAdminCmsPage(
      new Request('https://elitehospital.test/api/v1/admin/cms/pages', {
        method: 'POST',
        headers: {
          cookie: `${STAFF_SESSION_COOKIE_NAME}=${rawToken}`,
          origin: 'https://evil-attacker.test',
          'content-type': 'application/json',
        },
        body: JSON.stringify({}),
      }),
      deps,
    );
    expect(csrfRes.status).toBe(403);

    // 3. Valid GET returns 200 with no-store private header
    const okOverview = await handleGetAdminCmsOverview(
      new Request('https://elitehospital.test/api/v1/admin/cms/overview', {
        method: 'GET',
        headers: {
          cookie: `${STAFF_SESSION_COOKIE_NAME}=${rawToken}`,
        },
      }),
      deps,
    );
    expect(okOverview.status).toBe(200);
    expect(okOverview.headers.get('cache-control')).toBe('no-store, private, max-age=0');

    // 4. Content Manager creates a draft page, then is forbidden from publishing (lacks content.publish)
    const draftRes = await handlePostAdminCmsPage(
      new Request('https://elitehospital.test/api/v1/admin/cms/pages', {
        method: 'POST',
        headers: {
          cookie: `${STAFF_SESSION_COOKIE_NAME}=${rawToken}`,
          origin: 'https://elitehospital.test',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          pageKey: 'patient-guide',
          slug: '/patient-guide',
          title: { en: 'Guide Draft', te: 'మార్గదర్శి' },
          draftBlocks: [
            {
              id: 'b1',
              type: 'paragraph',
              order: 0,
              isVisible: true,
              body: { en: 'Bring earlier prescriptions.', te: 'పాత మందుల చీటీలు తీసుకురండి.' },
            },
          ],
          changeSummary: 'Created guide draft',
        }),
      }),
      deps,
    );
    expect(draftRes.status).toBe(201);
    const draftJson = (await draftRes.json()) as {
      data: { page: { id: string; version: number } };
    };

    const forbiddenPublish = await handlePostAdminCmsPagePublish(
      new Request(
        `https://elitehospital.test/api/v1/admin/cms/pages/${draftJson.data.page.id}/publish`,
        {
          method: 'POST',
          headers: {
            cookie: `${STAFF_SESSION_COOKIE_NAME}=${rawToken}`,
            origin: 'https://elitehospital.test',
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            expectedVersion: draftJson.data.page.version,
            action: 'PUBLISH',
          }),
        },
      ),
      draftJson.data.page.id,
      deps,
    );
    expect(forbiddenPublish.status).toBe(403);

    // 5. SVG upload rejected cleanly via media API
    const svgReject = await handlePostAdminCmsMedia(
      new Request('https://elitehospital.test/api/v1/admin/cms/media', {
        method: 'POST',
        headers: {
          cookie: `${STAFF_SESSION_COOKIE_NAME}=${rawToken}`,
          origin: 'https://elitehospital.test',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          assetKey: 'bad-svg',
          category: 'brand_asset',
          mimeType: 'image/svg+xml',
          byteSize: 2000,
          width: 400,
          height: 400,
          altEn: 'Logo',
          altTe: '',
          provenance: 'Internal',
          consentApproved: true,
          publicationEligible: true,
          isIdentifiablePatientPresent: false,
        }),
      }),
      deps,
    );
    expect(svgReject.status).toBe(400);
  });

  it('publishes approved legal Privacy Policy version via CMS API and propagates live into /api/v1/appointments/configuration', async () => {
    const adminCtx = await setupCmsApiContext('HOSPITAL_ADMIN', [
      'content.read',
      'content.create',
      'content.update',
      'facts.verify',
      'legal_content.review',
      'legal_content.publish',
    ]);

    const createLegal = await handlePostAdminCmsLegal(
      new Request('https://elitehospital.test/api/v1/admin/cms/legal', {
        method: 'POST',
        headers: {
          cookie: `${STAFF_SESSION_COOKIE_NAME}=${adminCtx.rawToken}`,
          origin: 'https://elitehospital.test',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          documentType: 'privacy-policy',
          versionTag: 'v3.0-tirupati-approved',
          title: { en: 'Privacy Policy v3', te: 'గోప్యతా విధానం v3' },
          subtitle: { en: 'Approved DPDP-aligned notice', te: 'ఆమోదిత నోటీసు' },
          sections: [
            {
              id: 'dpdp',
              heading: { en: 'Data Purpose', te: 'డేటా ఉద్దేశ్యం' },
              paragraphs: [{ en: 'Used strictly for hospital reception scheduling.', te: 'ఆసుపత్రి షెడ్యూల్ కోసం మాత్రమే.' }],
            },
          ],
        }),
      }),
      adminCtx.deps,
    );
    expect(createLegal.status).toBe(201);
    const createdJson = (await createLegal.json()) as {
      data: { id: string; version: number };
    };

    const approveLegal = await handlePatchAdminCmsLegal(
      new Request('https://elitehospital.test/api/v1/admin/cms/legal', {
        method: 'PATCH',
        headers: {
          cookie: `${STAFF_SESSION_COOKIE_NAME}=${adminCtx.rawToken}`,
          origin: 'https://elitehospital.test',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          legalId: createdJson.data.id,
          expectedVersion: createdJson.data.version,
          action: 'LEGAL_APPROVE',
        }),
      }),
      adminCtx.deps,
    );
    expect(approveLegal.status).toBe(200);
    const approvedJson = (await approveLegal.json()) as {
      data: { id: string; version: number };
    };

    const publishLegal = await handlePatchAdminCmsLegal(
      new Request('https://elitehospital.test/api/v1/admin/cms/legal', {
        method: 'PATCH',
        headers: {
          cookie: `${STAFF_SESSION_COOKIE_NAME}=${adminCtx.rawToken}`,
          origin: 'https://elitehospital.test',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          legalId: approvedJson.data.id,
          expectedVersion: approvedJson.data.version,
          action: 'PUBLISH',
        }),
      }),
      adminCtx.deps,
    );
    expect(publishLegal.status).toBe(200);

    const cfgRes = await handleGetAppointmentConfiguration(
      new Request('https://elitehospital.test/api/v1/appointments/configuration'),
      adminCtx.deps,
    );
    const cfgJson = (await cfgRes.json()) as {
      data: { requiredPrivacyPolicyVersionTag: string };
    };
    expect(cfgJson.data.requiredPrivacyPolicyVersionTag).toBe('v3.0-tirupati-approved');

    // Verify facts API save & read
    const saveFactRes = await handlePostAdminCmsFact(
      new Request('https://elitehospital.test/api/v1/admin/cms/facts', {
        method: 'POST',
        headers: {
          cookie: `${STAFF_SESSION_COOKIE_NAME}=${adminCtx.rawToken}`,
          origin: 'https://elitehospital.test',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          mode: 'save',
          factKey: 'pharmacy_available',
          category: 'facilities',
          label: { en: 'In-House Pharmacy', te: 'ఫార్మసీ' },
          value: { en: 'Hospital Pharmacy Counter', te: 'ఆసుపత్రి ఫార్మసీ' },
          sourceReference: 'Hospital Operations Checklist',
          isPubliclyVisible: true,
        }),
      }),
      adminCtx.deps,
    );
    expect(saveFactRes.status).toBe(200);

    const factsListRes = await handleGetAdminCmsFacts(
      new Request('https://elitehospital.test/api/v1/admin/cms/facts', {
        headers: { cookie: `${STAFF_SESSION_COOKIE_NAME}=${adminCtx.rawToken}` },
      }),
      adminCtx.deps,
    );
    expect(factsListRes.status).toBe(200);
  });
});
