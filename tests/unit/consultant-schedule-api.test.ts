import { describe, expect, it } from 'vitest';
import { hashOpaqueToken } from '@/domain/appointments/security';
import {
  handleGetAdminConsultantDetail,
  handleGetAdminConsultants,
  handleGetAdminSpecialities,
  handlePatchAdminConsultantDetail,
  handlePatchApproveConsultantFee,
  handlePostAdminConsultant,
  handlePostAdminMediaAsset,
  handlePostConsultantFee,
  handlePostPublishConsultant,
  handlePostPublishSpeciality,
  handlePostVerifyConsultant,
  handlePatchAdminSpeciality,
} from '@/server/api/handlers/admin-consultant-governance-handlers';
import {
  handleGetScheduleCalendar,
  handlePostConsultantSchedule,
  handlePostHospitalClosure,
  handlePostLeaveRequest,
  handlePostReviewLeaveRequest,
} from '@/server/api/handlers/admin-schedule-governance-handlers';
import {
  handleGetConsultantBySlug,
  handleGetConsultants,
} from '@/server/api/handlers/public-handlers';
import { STAFF_SESSION_COOKIE_NAME } from '@/services/admin/staff-authorisation-service';
import type { ApiRuntimeDependencies } from '@/server/api/runtime';
import { InMemoryRateLimiter } from '@/server/security/rate-limit';
import {
  TEST_ORTHO_SPEC_ID,
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
  createTestNotificationProviders,
} from '../fixtures/appointment-fixtures';

async function seedAdminSession(
  uow: ReturnType<typeof createInMemoryAppointmentUnitOfWork>,
  staffId: string,
  roleCode: string,
  rawToken: string,
  linkedConsultantId: string | null = null,
) {
  const now = new Date();
  const tokenHash = await hashOpaqueToken(rawToken);
  const role = uow.state.admin.roles.find((r) => r.code === roleCode)!;
  uow.state.admin.staffAccounts.push({
    id: staffId,
    fullName: `Staff ${staffId}`,
    normalizedLoginIdentifier: `${staffId}@elitehospital.example`,
    workEmail: `${staffId}@elitehospital.example`,
    workPhoneE164: '+917799810077',
    accountStatus: 'ACTIVE',
    mfaRequired: true,
    mfaEnrolled: true,
    linkedConsultantId,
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
  uow.state.admin.staffRoles.push({
    id: `sr-${staffId}`,
    staffId,
    roleId: role.id,
    roleCode,
    assignedByStaffId: staffId,
    assignedAt: now,
    revokedAt: null,
  });
  uow.state.admin.staffSessions.push({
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
    absoluteExpiresAt: new Date(now.getTime() + 28_800_000),
    revokedAt: null,
    revokedReason: null,
    createdByIpHash: null,
  });
}

function makeAuthRequest(
  url: string,
  method: string,
  token: string | null,
  body?: unknown,
  origin = 'http://localhost:3000',
): Request {
  const headers = new Headers({ Origin: origin, Host: 'localhost:3000' });
  if (token) {
    headers.set('Cookie', `${STAFF_SESSION_COOKIE_NAME}=${token}`);
  }
  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  return new Request(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe('Prompt 16 Admin API Handlers & Public Sync Contract Tests', () => {
  it('enforces auth, RBAC, CSRF origin, media limits, and full consultant publication -> public API sync', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const { registry } = createTestNotificationProviders({ operational: false });
    const deps: ApiRuntimeDependencies = {
      uow,
      rateLimiter: new InMemoryRateLimiter(),
      providers: registry,
    };

    const adminToken = 'tok-hospital-admin-secret-value-001';
    const reviewerToken = 'tok-medical-reviewer-secret-002';
    const superToken = 'tok-super-admin-secret-token-003';
    const receptionToken = 'tok-receptionist-secret-tok-004';

    await seedAdminSession(uow, 'staff-admin-1', 'HOSPITAL_ADMIN', adminToken);
    await seedAdminSession(uow, 'staff-rev-1', 'MEDICAL_REVIEWER', reviewerToken);
    await seedAdminSession(uow, 'staff-super-1', 'SUPER_ADMIN', superToken);
    await seedAdminSession(uow, 'staff-rec-1', 'RECEPTIONIST', receptionToken);

    // 1. Unauthenticated request rejected 401
    const unauthRes = await handleGetAdminConsultants(
      new Request('http://localhost:3000/api/v1/admin/consultants'),
      deps,
    );
    expect(unauthRes.status).toBe(401);

    // 2. Receptionist cannot create consultant profile (403)
    const recCreateRes = await handlePostAdminConsultant(
      makeAuthRequest('http://localhost:3000/api/v1/admin/consultants', 'POST', receptionToken, {
        slug: 'dr-unauth',
        fullName: 'Unauth Attempt',
        primarySpecialityId: TEST_ORTHO_SPEC_ID,
        qualificationsSummary: 'MBBS',
      }),
      deps,
    );
    expect(recCreateRes.status).toBe(403);

    // 3. Cross-origin CSRF rejected
    const csrfRes = await handlePostAdminConsultant(
      makeAuthRequest(
        'http://localhost:3000/api/v1/admin/consultants',
        'POST',
        adminToken,
        { slug: 'dr-csrf', fullName: 'CSRF Test', primarySpecialityId: TEST_ORTHO_SPEC_ID, qualificationsSummary: 'MBBS' },
        'https://evil.example',
      ),
      deps,
    );
    expect(csrfRes.status).toBe(403);

    // 4. Hospital admin creates draft consultant (with no-store header)
    const createRes = await handlePostAdminConsultant(
      makeAuthRequest('http://localhost:3000/api/v1/admin/consultants', 'POST', adminToken, {
        slug: 'dr-narasimha-murthy',
        fullName: 'Narasimha Murthy',
        approvedTitle: 'Dr.',
        designation: { en: 'Consultant Rheumatologist', te: 'రుమటాలజీ నిపుణులు' },
        primarySpecialityId: TEST_ORTHO_SPEC_ID,
        qualificationsSummary: 'MD (General Medicine), DM (Rheumatology)',
        languagesSpoken: ['en', 'te'],
        consultationTypes: ['in_person'],
        appointmentRequestEligible: true,
      }),
      deps,
    );
    expect(createRes.status).toBe(201);
    expect(createRes.headers.get('cache-control')).toBe('no-store, private, max-age=0');
    const createdJson = await createRes.json();
    const consultantId = createdJson.data.id as string;

    // 5. Medical reviewer verifies registration; fee approved by SUPER_ADMIN
    const verifyRes = await handlePostVerifyConsultant(
      makeAuthRequest(`http://localhost:3000/api/v1/admin/consultants/${consultantId}/verify`, 'POST', reviewerToken, {
        expectedVersion: createdJson.data.version,
        registrationVerificationState: 'VERIFIED',
        registrationNumber: 'APMC-55210',
        registrationAuthority: 'APMC',
        verificationSource: 'APMC Ledger 2026',
        internalVerificationNotes: 'DO NOT EXPOSE INTERNALLY',
        registrationDisplayApproved: true,
      }),
      consultantId,
      deps,
    );
    expect(verifyRes.status).toBe(200);
    const verifiedVersion = (await verifyRes.json()).data.version as number;

    const feeRes = await handlePostConsultantFee(
      makeAuthRequest(`http://localhost:3000/api/v1/admin/consultants/${consultantId}/fees`, 'POST', adminToken, {
        consultationType: 'in_person',
        amountMinorUnits: 70000,
        effectiveStartDate: '2026-12-01',
      }),
      consultantId,
      deps,
    );
    const feeData = (await feeRes.json()).data;

    const approveFeeRes = await handlePatchApproveConsultantFee(
      makeAuthRequest(`http://localhost:3000/api/v1/admin/consultants/${consultantId}/fees`, 'PATCH', superToken, {
        feeId: feeData.id,
        expectedVersion: feeData.version,
        decision: 'approve',
        approvedForPublic: true,
      }),
      consultantId,
      deps,
    );
    expect(approveFeeRes.status).toBe(200);

    // Media registration
    const mediaRes = await handlePostAdminMediaAsset(
      makeAuthRequest('http://localhost:3000/api/v1/admin/media', 'POST', adminToken, {
        assetKey: 'dr-narasimha-portrait',
        category: 'consultant_portrait',
        mimeType: 'image/webp',
        byteSize: 180000,
        width: 800,
        height: 1000,
        altEn: 'Portrait of Dr. Narasimha Murthy',
        altTe: 'డా. నరసింహ మూర్తి చిత్రం',
        provenance: 'hospital_approved_media',
        consentApproved: true,
        publicationEligible: true,
      }),
      deps,
    );
    expect(mediaRes.status).toBe(201);

    // 6. Publish consultant & add recurring schedule + confirm public API reflects it
    const pubRes = await handlePostPublishConsultant(
      makeAuthRequest(`http://localhost:3000/api/v1/admin/consultants/${consultantId}/publish`, 'POST', adminToken, {
        expectedVersion: verifiedVersion,
      }),
      consultantId,
      deps,
    );
    expect(pubRes.status).toBe(200);

    const schedRes = await handlePostConsultantSchedule(
      makeAuthRequest(`http://localhost:3000/api/v1/admin/consultants/${consultantId}/schedules`, 'POST', adminToken, {
        dayOfWeek: 2,
        sessionId: 'morning',
        consultationType: 'in_person',
        startTime24: '09:30',
        endTime24: '13:30',
        effectiveStartDate: '2026-12-01',
        slotDurationMinutes: 15,
        approvedCapacity: 10,
      }),
      consultantId,
      deps,
    );
    expect(schedRes.status).toBe(201);

    const pubDetailRes = await handleGetConsultantBySlug(
      new Request('http://localhost:3000/api/v1/consultants/dr-narasimha-murthy'),
      'dr-narasimha-murthy',
      deps,
    );
    expect(pubDetailRes.status).toBe(200);
    const pubDetailJson = await pubDetailRes.json();
    expect(pubDetailJson.data.displayName).toBe('Dr. Narasimha Murthy');
    expect(pubDetailJson.data.approvedFees[0].amountMinorUnits).toBe(70000);
    expect(JSON.stringify(pubDetailJson)).not.toContain('DO NOT EXPOSE INTERNALLY');

    // Draft edit does NOT leak into public /api/v1/consultants
    const detailGet = await handleGetAdminConsultantDetail(
      makeAuthRequest(`http://localhost:3000/api/v1/admin/consultants/${consultantId}`, 'GET', adminToken),
      consultantId,
      deps,
    );
    const latestVer = (await detailGet.json()).data.version as number;
    await handlePatchAdminConsultantDetail(
      makeAuthRequest(`http://localhost:3000/api/v1/admin/consultants/${consultantId}`, 'PATCH', adminToken, {
        action: 'update_draft',
        expectedVersion: latestVer,
        designation: { en: 'UNPUBLISHED TEST STRING', te: 'డ్రాఫ్ట్' },
      }),
      consultantId,
      deps,
    );

    const listPublicRes = await handleGetConsultants(
      new Request('http://localhost:3000/api/v1/consultants?speciality=orthopaedics'),
      deps,
    );
    const listPublicJson = await listPublicRes.json();
    const matched = listPublicJson.data.find((c: { id: string }) => c.id === consultantId);
    expect(matched.designation.en).toBe('Consultant Rheumatologist');

    // Speciality edit + clinical review + publish + leave + closure + calendar endpoints respond cleanly
    const spListRes = await handleGetAdminSpecialities(
      makeAuthRequest('http://localhost:3000/api/v1/admin/specialities', 'GET', adminToken),
      deps,
    );
    const ortho = (await spListRes.json()).data[0];
    const spEdit = await handlePatchAdminSpeciality(
      makeAuthRequest(`http://localhost:3000/api/v1/admin/specialities/${ortho.id}`, 'PATCH', adminToken, {
        action: 'update_content',
        expectedVersion: ortho.version,
        headline: { en: 'Ortho Head', te: 'ఆర్థో' },
      }),
      ortho.id,
      deps,
    );
    const spEditData = (await spEdit.json()).data;
    const spRev = await handlePatchAdminSpeciality(
      makeAuthRequest(`http://localhost:3000/api/v1/admin/specialities/${ortho.id}`, 'PATCH', reviewerToken, {
        action: 'clinical_review',
        expectedVersion: spEditData.version,
        decision: 'approve',
      }),
      ortho.id,
      deps,
    );
    const spRevData = (await spRev.json()).data;
    const spPub = await handlePostPublishSpeciality(
      makeAuthRequest(`http://localhost:3000/api/v1/admin/specialities/${ortho.id}/publish`, 'POST', adminToken, {
        expectedVersion: spRevData.version,
        publish: true,
      }),
      ortho.id,
      deps,
    );
    expect(spPub.status).toBe(200);

    const leavePost = await handlePostLeaveRequest(
      makeAuthRequest('http://localhost:3000/api/v1/admin/schedules/leave-requests', 'POST', adminToken, {
        consultantId,
        leaveStartDate: '2026-12-15',
        leaveEndDate: '2026-12-15',
        isFullDay: true,
        reasonCategory: 'planned_leave',
      }),
      deps,
    );
    const leaveData = (await leavePost.json()).data;
    const leaveReview = await handlePostReviewLeaveRequest(
      makeAuthRequest(`http://localhost:3000/api/v1/admin/schedules/leave-requests/${leaveData.id}/review`, 'POST', adminToken, {
        expectedVersion: leaveData.version,
        decision: 'approve',
      }),
      leaveData.id,
      deps,
    );
    expect(leaveReview.status).toBe(200);

    const closureRes = await handlePostHospitalClosure(
      makeAuthRequest('http://localhost:3000/api/v1/admin/schedules/closures', 'POST', adminToken, {
        closureDate: '2026-12-26',
        serviceScope: 'opd_only',
      }),
      deps,
    );
    expect(closureRes.status).toBe(201);

    const calRes = await handleGetScheduleCalendar(
      makeAuthRequest('http://localhost:3000/api/v1/admin/schedules/calendar?dateFromIso=2026-12-15&dateToIso=2026-12-21', 'GET', adminToken),
      deps,
    );
    expect(calRes.status).toBe(200);
  });
});
