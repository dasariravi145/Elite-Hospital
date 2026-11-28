import { describe, expect, it, vi } from 'vitest';
import {
  handleGetAdminAppointmentDetail,
  handleGetAdminAppointmentReports,
  handleGetAdminAppointments,
  handleGetAdminAppointmentsCalendar,
  handlePostAdminAppointment,
  handlePostAdminAppointmentConfirm,
  handlePostAdminAppointmentNote,
} from '@/server/api/handlers/admin-reception-appointments-handlers';
import {
  handleGetAdminEnquiries,
  handleGetAdminEnquiryDetail,
  handlePatchAdminEnquiry,
  handlePostAdminEnquiryResponse,
} from '@/server/api/handlers/admin-reception-enquiries-handlers';
import { hashOpaqueToken } from '@/domain/appointments/security';
import type { ApiRuntimeDependencies } from '@/server/api/runtime';
import { InMemoryRateLimiter } from '@/server/security/rate-limit';
import { createDefaultNotificationProviderRegistry } from '@/services/notifications/provider-abstraction';
import { createGeneralEnquiry } from '@/services/enquiries/enquiry-service';
import {
  TEST_VERIFIED_CONSULTANT_ID,
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

vi.mock('server-only', () => ({}));

async function seedStaffWithCookie(params: {
  readonly uow: ReturnType<typeof createInMemoryAppointmentUnitOfWork>;
  readonly staffId: string;
  readonly roleCode: 'RECEPTIONIST' | 'HOSPITAL_ADMIN' | 'AUDITOR' | 'CONSULTANT';
  readonly linkedConsultantId?: string | null;
  readonly rawToken: string;
}) {
  const { uow } = params;
  const now = new Date();
  const future = new Date(now.getTime() + 8 * 3600_000);
  const role = uow.state.admin.roles.find((r) => r.code === params.roleCode)!;

  uow.state.admin.staffAccounts.push({
    id: params.staffId,
    fullName: `${params.roleCode} User`,
    normalizedLoginIdentifier: `${params.roleCode.toLowerCase()}@elitehospital.example`,
    workEmail: `${params.roleCode.toLowerCase()}@elitehospital.example`,
    workPhoneE164: '+917799810077',
    accountStatus: 'ACTIVE',
    mfaRequired: role.mfaRequired,
    mfaEnrolled: role.mfaRequired,
    linkedConsultantId: params.linkedConsultantId ?? null,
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
    id: `sr-${params.staffId}`,
    staffId: params.staffId,
    roleId: role.id,
    roleCode: role.code,
    assignedByStaffId: null,
    assignedAt: now,
    revokedAt: null,
  });

  const tokenHash = await hashOpaqueToken(params.rawToken);
  uow.state.admin.staffSessions.push({
    id: `sess-${params.staffId}`,
    staffId: params.staffId,
    tokenHash,
    assuranceLevel: role.mfaRequired ? 'AAL2' : 'AAL1',
    mfaVerified: role.mfaRequired,
    mfaVerifiedAt: role.mfaRequired ? now : null,
    createdAt: now,
    lastActivityAt: now,
    lastAuthenticatedAt: now,
    idleExpiresAt: future,
    absoluteExpiresAt: future,
    revokedAt: null,
    revokedReason: null,
    createdByIpHash: 'test-ip',
  });

  return `eh_staff_session=${params.rawToken}`;
}

function buildApiDeps() {
  const state = createDefaultTestDbState();
  state.schedules = [
    ...state.schedules,
    {
      id: 'cccccccc-5555-4555-8555-555555555555',
      consultantId: TEST_VERIFIED_CONSULTANT_ID,
      dayOfWeek: 4,
      sessionId: 'morning',
      consultationType: 'in_person',
      startTime24: '09:30',
      endTime24: '13:30',
      effectiveStartDate: '2026-01-01',
      effectiveEndDate: null,
      slotDurationMinutes: 15,
      approvedCapacity: 8,
      appointmentRequestEligible: true,
      approvalStatus: 'approved',
      isActive: true,
      version: 1,
    },
  ];
  const uow = createInMemoryAppointmentUnitOfWork(state);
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
      staffMfaEncryptionKey: 'test-mfa-encryption-key-min-32chars!',
      authSecret: 'test-auth-secret-minimum-32-chars!',
      pbkdf2Iterations: 15_000,
    },
  };
  return { uow, deps };
}

describe('Prompt 15 Protected API Routes & Enquiries Operations', () => {
  it('enforces auth, CSRF, RBAC, masked directory contacts, and consultant ownership via /api/v1/admin/*', async () => {
    const { uow, deps } = buildApiDeps();
    const recCookie = await seedStaffWithCookie({
      uow,
      staffId: '11111111-aaaa-4aaa-8aaa-000000000001',
      roleCode: 'RECEPTIONIST',
      rawToken: 'reception-valid-session-token-123456',
    });
    const consCookie = await seedStaffWithCookie({
      uow,
      staffId: '22222222-bbbb-4bbb-8bbb-000000000002',
      roleCode: 'CONSULTANT',
      linkedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
      rawToken: 'consultant-valid-session-token-123456',
    });
    const adminCookie = await seedStaffWithCookie({
      uow,
      staffId: '33333333-cccc-4ccc-8ccc-000000000003',
      roleCode: 'HOSPITAL_ADMIN',
      rawToken: 'hospital-admin-valid-session-token-123',
    });

    // Unauthenticated rejected (401) with private no-store cache
    const unauth = await handleGetAdminAppointments(
      new Request('https://elitehospital.example/api/v1/admin/appointments'),
      deps,
    );
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get('Cache-Control')).toContain('no-store');

    // Cross-origin POST rejected (403 CSRF)
    const csrfBad = await handlePostAdminAppointment(
      new Request('https://elitehospital.example/api/v1/admin/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: recCookie,
          Origin: 'https://evil.example',
          Host: 'elitehospital.example',
        },
        body: JSON.stringify({}),
      }),
      deps,
    );
    expect(csrfBad.status).toBe(403);

    // Determine valid future Monday-Saturday IST date relative to system clock
    const d = new Date();
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    const futureIstDate = d.toISOString().slice(0, 10);

    // Assisted RECEPTION creation returns 201
    const createRes = await handlePostAdminAppointment(
      new Request('https://elitehospital.example/api/v1/admin/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: recCookie,
          Origin: 'https://elitehospital.example',
          Host: 'elitehospital.example',
        },
        body: JSON.stringify({
          idempotencyKey: 'api-assisted-creation-key-01',
          patientFullName: 'Narayana Swamy',
          patientPhone: '9848022334',
          isRepresentedPatient: false,
          specialitySlug: 'orthopaedics',
          requestedConsultantId: null,
          consultationType: 'in_person',
          requestSource: 'RECEPTION',
          preferredDate: futureIstDate,
          preferredSession: 'MORNING',
          preferredLanguage: 'en',
          privacyAcknowledged: true,
          privacyPolicyVersionTag: 'v1.0-approved',
        }),
      }),
      deps,
    );
    expect(createRes.status).toBe(201);
    const createdAppt = uow.state.appointments[0]!;

    // Directory exposes masked phone only
    const listRes = await handleGetAdminAppointments(
      new Request('https://elitehospital.example/api/v1/admin/appointments', {
        headers: { Cookie: recCookie },
      }),
      deps,
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      data: { items: Array<{ patientSummary: { maskedPhone: string } }> };
    };
    expect(listJson.data.items[0]!.patientSummary.maskedPhone).not.toContain('98480');

    // Consultant denied detail read on unassigned appointment
    const consDenied = await handleGetAdminAppointmentDetail(
      new Request(
        `https://elitehospital.example/api/v1/admin/appointments/${createdAppt.id}`,
        { headers: { Cookie: consCookie } },
      ),
      createdAppt.id,
      deps,
    );
    expect(consDenied.status).toBe(403);

    // Hospital admin denied reports? Wait: HOSPITAL_ADMIN HAS reports.read (200), RECEPTIONIST denied (403)!
    const recRepDenied = await handleGetAdminAppointmentReports(
      new Request('https://elitehospital.example/api/v1/admin/reports/appointments', {
        headers: { Cookie: recCookie },
      }),
      deps,
    );
    expect(recRepDenied.status).toBe(403);

    const adminRepOk = await handleGetAdminAppointmentReports(
      new Request('https://elitehospital.example/api/v1/admin/reports/appointments', {
        headers: { Cookie: adminCookie },
      }),
      deps,
    );
    expect(adminRepOk.status).toBe(200);

    // Note addition validated strictly
    const noteRes = await handlePostAdminAppointmentNote(
      new Request(
        `https://elitehospital.example/api/v1/admin/appointments/${createdAppt.id}/notes`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: recCookie,
          },
          body: JSON.stringify({
            noteCategory: 'reception_contact_attempt',
            noteText: 'Reached caller regarding OPD desk timings.',
          }),
        },
      ),
      createdAppt.id,
      deps,
    );
    expect(noteRes.status).toBe(201);

    const calRes = await handleGetAdminAppointmentsCalendar(
      new Request(
        `https://elitehospital.example/api/v1/admin/appointments/calendar?dateIso=${futureIstDate}&viewMode=day`,
        { headers: { Cookie: recCookie } },
      ),
      deps,
    );
    expect(calRes.status).toBe(200);
    expect(handlePostAdminAppointmentConfirm).toBeDefined();
  });

  it('supports enquiry triage, staff assignment, honest response logging (RECORDED vs QUEUED) & closing via API', async () => {
    const { uow, deps } = buildApiDeps();
    const recId = '11111111-aaaa-4aaa-8aaa-000000000011';
    const adminId = '33333333-cccc-4ccc-8ccc-000000000033';
    const recCookie = await seedStaffWithCookie({
      uow,
      staffId: recId,
      roleCode: 'RECEPTIONIST',
      rawToken: 'rec-enquiry-token-1234567890',
    });
    const adminCookie = await seedStaffWithCookie({
      uow,
      staffId: adminId,
      roleCode: 'HOSPITAL_ADMIN',
      rawToken: 'adm-enquiry-token-1234567890',
    });

    await createGeneralEnquiry(
      {
        contactName: 'Kiran Kumar',
        telephone: '9885511223',
        category: 'admission_information',
        messageBody: 'Please advise visiting hours for admission desk.',
        preferredLanguage: 'en',
        privacyAcknowledged: true,
        privacyPolicyVersionTag: 'v1.0-approved',
      },
      uow,
      { correlationId: 'corr-enq-seed', idempotencyKey: 'enq-seed-idemp-key-01' },
    );

    const enquiry = uow.state.enquiries[0]!;

    // Reception directory returns masked phone cleanly
    const listRes = await handleGetAdminEnquiries(
      new Request('https://elitehospital.example/api/v1/admin/enquiries', {
        headers: { Cookie: recCookie },
      }),
      deps,
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      data: { items: Array<{ maskedPhone: string }> };
    };
    expect(listJson.data.items[0]!.maskedPhone).toContain('1223');
    expect(listJson.data.items[0]!.maskedPhone).not.toBe('+919885511223');

    // Receptionist does not hold enquiries.assign (403); Hospital Admin assigns (200)
    const recAssignDenied = await handlePatchAdminEnquiry(
      new Request(
        `https://elitehospital.example/api/v1/admin/enquiries/${enquiry.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: recCookie },
          body: JSON.stringify({
            action: 'assign',
            expectedVersion: enquiry.version,
            assigneeStaffId: recId,
          }),
        },
      ),
      enquiry.id,
      deps,
    );
    expect(recAssignDenied.status).toBe(403);

    const adminAssignOk = await handlePatchAdminEnquiry(
      new Request(
        `https://elitehospital.example/api/v1/admin/enquiries/${enquiry.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
          body: JSON.stringify({
            action: 'assign',
            expectedVersion: enquiry.version,
            assigneeStaffId: recId,
          }),
        },
      ),
      enquiry.id,
      deps,
    );
    expect(adminAssignOk.status).toBe(200);

    const detailAfterAssign = await handleGetAdminEnquiryDetail(
      new Request(
        `https://elitehospital.example/api/v1/admin/enquiries/${enquiry.id}`,
        { headers: { Cookie: recCookie } },
      ),
      enquiry.id,
      deps,
    );
    expect(detailAfterAssign.status).toBe(200);
    const detJson = (await detailAfterAssign.json()) as {
      data: { enquiry: { version: number; status: string } };
    };
    expect(detJson.data.enquiry.status).toBe('UNDER_REVIEW');

    // Record response (queued outbox explicitly uses deliveryStatus 'QUEUED', NOT falsely 'DELIVERED')
    const respRes = await handlePostAdminEnquiryResponse(
      new Request(
        `https://elitehospital.example/api/v1/admin/enquiries/${enquiry.id}/responses`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Cookie: recCookie },
          body: JSON.stringify({
            expectedVersion: detJson.data.enquiry.version,
            responseChannel: 'sms',
            responseSummary: 'Confirmed admission desk hours 9:30 AM–7:00 PM IST.',
            markResponded: true,
            queueOutboxReply: true,
          }),
        },
      ),
      enquiry.id,
      deps,
    );
    expect(respRes.status).toBe(201);
    const respJson = (await respRes.json()) as {
      data: {
        enquiry: {
          version: number;
          status: string;
          responses: Array<{ deliveryStatus: string }>;
        };
      };
    };
    expect(respJson.data.enquiry.status).toBe('RESPONDED');
    expect(respJson.data.enquiry.responses[0]!.deliveryStatus).toBe('QUEUED');

    // Close enquiry cleanly
    const closeRes = await handlePatchAdminEnquiry(
      new Request(
        `https://elitehospital.example/api/v1/admin/enquiries/${enquiry.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: recCookie },
          body: JSON.stringify({
            action: 'transition_status',
            expectedVersion: respJson.data.enquiry.version,
            nextStatus: 'CLOSED',
          }),
        },
      ),
      enquiry.id,
      deps,
    );
    expect(closeRes.status).toBe(200);
  });
});
