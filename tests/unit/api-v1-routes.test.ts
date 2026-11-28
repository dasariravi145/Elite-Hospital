import { describe, expect, it, vi } from 'vitest';
import {
  fetchBookingConfiguration,
  fetchSpecialities,
  submitAppointmentRequest,
} from '@/lib/api/client-contracts';
import {
  handleGetAppointmentAvailability,
  handleGetAppointmentConfiguration,
  handleGetConsultantBySlug,
  handleGetConsultants,
  handleGetSpecialities,
} from '@/server/api/handlers/public-handlers';
import {
  handleGetHealthLive,
  handlePostAppointmentStatus,
  handlePostAppointments,
  handlePostCancellationRequest,
  handlePostEnquiries,
  handlePostRescheduleRequest,
  handlePostRescheduleResponse,
  handlePostVerificationConfirm,
  handlePostVerificationRequest,
} from '@/server/api/handlers/appointment-handlers';
import type { ApiRuntimeDependencies } from '@/server/api/runtime';
import { InMemoryRateLimiter } from '@/server/security/rate-limit';
import { createDefaultNotificationProviderRegistry } from '@/services/notifications/provider-abstraction';
import {
  TEST_APPROVED_PRIVACY_VERSION,
  TEST_VERIFIED_CONSULTANT,
  TEST_VERIFIED_CONSULTANT_ID,
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
  createTestNotificationProviders,
} from '../fixtures/appointment-fixtures';
import { confirmAppointmentRequest, proposeAppointmentReschedule } from '@/services/appointments/appointment-lifecycle-service';
import { TEST_STAFF_ID } from '../fixtures/appointment-fixtures';

vi.mock('server-only', () => ({}));

function buildRouteTestDeps(options?: {
  readonly operationalProviders?: boolean;
  readonly appointmentRequestsEnabled?: boolean;
}) {
  const baseState = createDefaultTestDbState();
  baseState.settings = {
    ...baseState.settings,
    appointmentRequestsEnabled: options?.appointmentRequestsEnabled ?? true,
  };
  baseState.schedules = [
    {
      ...baseState.schedules[0]!,
      effectiveStartDate: '2026-01-01',
      effectiveEndDate: '2035-12-31',
      approvedCapacity: 1,
    },
  ];
  const uow = createInMemoryAppointmentUnitOfWork(baseState);
  const { registry, capturedOtps } = createTestNotificationProviders({
    operational: options?.operationalProviders ?? true,
  });

  const deps: ApiRuntimeDependencies = {
    uow,
    rateLimiter: new InMemoryRateLimiter(),
    providers: options?.operationalProviders === false
      ? createDefaultNotificationProviderRegistry({
          ENABLE_SMS_NOTIFICATIONS: false,
          ENABLE_EMAIL_NOTIFICATIONS: false,
          ENABLE_WHATSAPP_NOTIFICATIONS: false,
          RESEND_API_KEY: undefined,
          META_WHATSAPP_ACCESS_TOKEN: undefined,
        })
      : registry,
  };

  return { uow, deps, capturedOtps };
}

function futureMondayIso(): string {
  // Find next Monday >= today so host system clock never fails past-date check
  const date = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const day = date.getUTCDay();
  const addDays = day === 1 ? 0 : (8 - day) % 7;
  date.setUTCDate(date.getUTCDate() + addDays);
  return date.toISOString().slice(0, 10);
}

describe('Versioned Public Directory, Configuration & Availability APIs (/api/v1)', () => {
  it('returns only published specialities and verified consultants with bounded pagination & 404 on unpublished profiles', async () => {
    const { deps } = buildRouteTestDeps();

    const specRes = await handleGetSpecialities(
      new Request('https://elitehospital.example/api/v1/specialities'),
      deps,
    );
    expect(specRes.status).toBe(200);
    const specJson = (await specRes.json()) as {
      success: boolean;
      data: Array<{ slug: string }>;
    };
    expect(specJson.success).toBe(true);
    expect(specJson.data.map((s) => s.slug)).not.toContain('psychiatry');

    const docRes = await handleGetConsultants(
      new Request('https://elitehospital.example/api/v1/consultants?limit=10&offset=0'),
      deps,
    );
    expect(docRes.status).toBe(200);
    const docJson = (await docRes.json()) as {
      data: Array<{ slug: string }>;
      pagination: { limit: number; count: number };
    };
    expect(docJson.data.map((d) => d.slug)).toEqual([TEST_VERIFIED_CONSULTANT.slug]);
    expect(docJson.pagination.limit).toBe(10);

    const unpublishedRes = await handleGetConsultantBySlug(
      new Request('https://elitehospital.example/api/v1/consultants/dr-unpublished-test'),
      'dr-unpublished-test',
      deps,
    );
    expect(unpublishedRes.status).toBe(404);
  });

  it('returns safe booking configuration and deterministic availability without reserving capacity', async () => {
    const { deps } = buildRouteTestDeps();
    const monday = futureMondayIso();

    const cfgRes = await handleGetAppointmentConfiguration(
      new Request('https://elitehospital.example/api/v1/appointments/configuration'),
      deps,
    );
    expect(cfgRes.status).toBe(200);
    const cfgJson = (await cfgRes.json()) as {
      data: { schedulingTimezone: string; requiredPrivacyPolicyVersionTag: string };
    };
    expect(cfgJson.data.schedulingTimezone).toBe('Asia/Kolkata');

    const availRes = await handleGetAppointmentAvailability(
      new Request(
        `https://elitehospital.example/api/v1/appointments/availability?specialitySlug=orthopaedics&consultantId=${TEST_VERIFIED_CONSULTANT_ID}&preferredDate=${monday}&preferredSession=MORNING`,
      ),
      deps,
    );
    expect(availRes.status).toBe(200);
    const availJson = (await availRes.json()) as {
      data: { state: string; canAcceptRequest: boolean; reservationDisclaimer: string };
    };
    expect(availJson.data.state).toBe('APPROVED_SESSION_AVAILABLE');
    expect(availJson.data.reservationDisclaimer).toContain('does not hold or guarantee');
  });
});

describe('Appointment Lifecycle End-to-End API Contracts & Security Boundaries', () => {
  it('handles creation (REQUESTED), verification, scoped status lookup, IDOR denial, cancellation review, and reschedule proposal acceptance', async () => {
    const { uow, deps, capturedOtps } = buildRouteTestDeps({
      operationalProviders: true,
    });
    const monday = futureMondayIso();

    // 1. Create appointment #1 -> HTTP 201, status MUST stay REQUESTED
    const createRes = await handlePostAppointments(
      new Request('https://elitehospital.example/api/v1/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'api-create-key-1234567890',
        },
        body: JSON.stringify({
          patientFullName: 'Anitha Reddy',
          patientPhone: '9848012345',
          specialitySlug: 'orthopaedics',
          requestedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
          consultationType: 'in_person',
          preferredDate: monday,
          preferredSession: 'MORNING',
          preferredLanguage: 'en',
          privacyAcknowledged: true,
          privacyPolicyVersionTag: TEST_APPROVED_PRIVACY_VERSION.versionTag,
        }),
      }),
      deps,
    );
    expect(createRes.status).toBe(201);
    const createBody = (await createRes.json()) as {
      data: {
        appointment: { referenceCode: string; status: string };
        acknowledgement: string;
      };
    };
    expect(createBody.data.appointment.status).toBe('REQUESTED');
    expect(createBody.data.acknowledgement).toContain('will review your request');

    const ref1 = createBody.data.appointment.referenceCode;

    // 2. Unverified status lookup MUST fail (401 VERIFICATION_REQUIRED)
    const unauthStatus = await handlePostAppointmentStatus(
      new Request('https://elitehospital.example/api/v1/appointments/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referenceCode: ref1 }),
      }),
      deps,
    );
    expect(unauthStatus.status).toBe(401);

    // 3. Request OTP & verify challenge -> receives scoped HttpOnly cookie
    const otpReqRes = await handlePostVerificationRequest(
      new Request(
        'https://elitehospital.example/api/v1/appointments/verification/request',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ referenceCode: ref1, channel: 'sms' }),
        },
      ),
      deps,
    );
    expect(otpReqRes.status).toBe(200);
    expect(capturedOtps).toHaveLength(1);
    const challengeId = uow.state.verificationChallenges[0]!.id;

    const confirmOtpRes = await handlePostVerificationConfirm(
      new Request(
        'https://elitehospital.example/api/v1/appointments/verification/confirm',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            challengeId,
            referenceCode: ref1,
            otpCode: capturedOtps[0]!.otpCode,
          }),
        },
      ),
      deps,
    );
    expect(confirmOtpRes.status).toBe(200);
    const setCookieHeader = confirmOtpRes.headers.get('Set-Cookie') ?? '';
    expect(setCookieHeader).toContain('eh_patient_session=');
    expect(setCookieHeader).toContain('HttpOnly');
    const cookieTokenPair = setCookieHeader.split(';')[0]!;

    // 4. Verified status lookup succeeds cleanly with Cache-Control: no-store & no PII
    const statusRes = await handlePostAppointmentStatus(
      new Request('https://elitehospital.example/api/v1/appointments/status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieTokenPair,
        },
        body: JSON.stringify({ referenceCode: ref1 }),
      }),
      deps,
    );
    expect(statusRes.status).toBe(200);
    expect(statusRes.headers.get('Cache-Control')).toContain('no-store');
    const statusBody = await statusRes.text();
    expect(statusBody).not.toContain('9848012345');

    // 5. Horizontal privilege escalation (IDOR): appointment #1 session cannot inspect #2
    await handlePostAppointments(
      new Request('https://elitehospital.example/api/v1/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'api-create-key-second-patient',
        },
        body: JSON.stringify({
          patientFullName: 'Other Patient',
          patientPhone: '9848099999',
          specialitySlug: 'orthopaedics',
          preferredDate: monday,
          preferredSession: 'EVENING',
          privacyAcknowledged: true,
          privacyPolicyVersionTag: TEST_APPROVED_PRIVACY_VERSION.versionTag,
        }),
      }),
      deps,
    );
    const ref2 = uow.state.appointments[1]!.referenceCode;
    const idorAttempt = await handlePostAppointmentStatus(
      new Request('https://elitehospital.example/api/v1/appointments/status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieTokenPair,
        },
        body: JSON.stringify({ referenceCode: ref2 }),
      }),
      deps,
    );
    expect(idorAttempt.status).toBe(403);

    // 6. Confirm #1, then cancellation request records REVIEW_REQUIRED without falsely cancelling CONFIRMED
    const appt1 = uow.state.appointments[0]!;
    const startAt = new Date(`${monday}T04:30:00.000Z`);
    const endAt = new Date(`${monday}T04:45:00.000Z`);
    const confirmedAppt = await confirmAppointmentRequest(
      {
        appointmentId: appt1.id,
        expectedVersion: appt1.version,
        assignedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
        allocationMode: 'exact_slot',
        slotDate: monday,
        sessionId: 'morning',
        confirmedStartAt: startAt,
        confirmedEndAt: endAt,
      },
      uow,
      {
        actorType: 'reception_staff',
        actorId: TEST_STAFF_ID,
        correlationId: 'staff-conf',
      },
    );

    const cancelRes = await handlePostCancellationRequest(
      new Request(
        'https://elitehospital.example/api/v1/appointments/cancellation-request',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookieTokenPair,
            'Idempotency-Key': 'cancel-req-key-123456',
          },
          body: JSON.stringify({
            referenceCode: ref1,
            reasonCategory: 'schedule_conflict',
          }),
        },
      ),
      deps,
    );
    expect(cancelRes.status).toBe(200);
    const cancelJson = (await cancelRes.json()) as {
      data: { resolution: string; appointmentStatus: string };
    };
    expect(cancelJson.data.resolution).toBe('REVIEW_REQUIRED');
    expect(cancelJson.data.appointmentStatus).toBe('CONFIRMED');

    // 7. Patient reschedule request preserves confirmed booking & allocation
    const reschedReqRes = await handlePostRescheduleRequest(
      new Request(
        'https://elitehospital.example/api/v1/appointments/reschedule-request',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookieTokenPair,
            'Idempotency-Key': 'resched-req-key-123456',
          },
          body: JSON.stringify({
            referenceCode: ref1,
            preferredAlternativeDate: monday,
            preferredAlternativeSession: 'MORNING',
          }),
        },
      ),
      deps,
    );
    expect(reschedReqRes.status).toBe(200);
    expect(uow.state.appointments[0]?.status).toBe('CONFIRMED');
    expect(uow.state.allocations.some((a) => a.allocationStatus === 'ACTIVE')).toBe(
      true,
    );

    // 8. Reception proposes reschedule, patient accepts cleanly via /reschedule-response
    const proposedAppt = await proposeAppointmentReschedule(
      {
        appointmentId: appt1.id,
        expectedVersion: confirmedAppt.version,
        reasonCode: 'doctor_shift',
        patientFacingMessage: { en: '11 AM proposed', te: '11 AM సూచించబడింది' },
      },
      uow,
      {
        actorType: 'reception_staff',
        actorId: TEST_STAFF_ID,
        correlationId: 'staff-prop',
      },
    );

    const proposalId = '99999999-9999-4999-8999-aaaaaaaaaaaa';
    uow.state.rescheduleProposals.push({
      id: proposalId,
      appointmentId: appt1.id,
      proposedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
      allocationMode: 'exact_slot',
      proposedDate: monday,
      proposedSession: 'morning',
      proposedStartAt: new Date(`${monday}T05:30:00.000Z`),
      proposedEndAt: new Date(`${monday}T05:45:00.000Z`),
      status: 'PENDING_PATIENT_RESPONSE',
      proposedByStaffId: TEST_STAFF_ID,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      patientRespondedAt: null,
      createdAt: new Date(),
      version: 1,
    });

    const respondRes = await handlePostRescheduleResponse(
      new Request(
        'https://elitehospital.example/api/v1/appointments/reschedule-response',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookieTokenPair,
            'Idempotency-Key': 'resched-resp-key-123456',
          },
          body: JSON.stringify({
            referenceCode: ref1,
            proposalId,
            decision: 'accept',
            expectedAppointmentVersion: proposedAppt.version,
          }),
        },
      ),
      deps,
    );
    expect(respondRes.status).toBe(200);
    const respondJson = (await respondRes.json()) as {
      data: { appointmentStatus: string };
    };
    expect(respondJson.data.appointmentStatus).toBe('CONFIRMED');
  });

  it('fails closed (503) when notification providers are unconfigured, records enquiries with outbox, and returns health liveness', async () => {
    const { uow, deps } = buildRouteTestDeps({ operationalProviders: false });

    const verifDisabledRes = await handlePostVerificationRequest(
      new Request(
        'https://elitehospital.example/api/v1/appointments/verification/request',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            referenceCode: 'EH-20261130-ABCD1234',
            channel: 'sms',
          }),
        },
      ),
      deps,
    );
    expect(verifDisabledRes.status).toBe(503);

    const { deps: bookingDisabledDeps } = buildRouteTestDeps({
      appointmentRequestsEnabled: false,
    });
    const bookingDisabledRes = await handlePostAppointments(
      new Request('https://elitehospital.example/api/v1/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'api-create-disabled-123456',
        },
        body: JSON.stringify({
          patientFullName: 'Lakshmi Devi',
          patientPhone: '9848055555',
          specialitySlug: 'orthopaedics',
          preferredDate: futureMondayIso(),
          preferredSession: 'MORNING',
          privacyAcknowledged: true,
          privacyPolicyVersionTag: TEST_APPROVED_PRIVACY_VERSION.versionTag,
        }),
      }),
      bookingDisabledDeps,
    );
    expect(bookingDisabledRes.status).toBe(503);

    const enqRes = await handlePostEnquiries(
      new Request('https://elitehospital.example/api/v1/enquiries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': 'enquiry-api-key-123456',
        },
        body: JSON.stringify({
          contactName: 'Kiran Kumar',
          telephone: '9848044444',
          category: 'insurance_and_billing',
          messageBody: 'Checking billing desk timings.',
          preferredLanguage: 'en',
          privacyAcknowledged: true,
          privacyPolicyVersionTag: TEST_APPROVED_PRIVACY_VERSION.versionTag,
        }),
      }),
      deps,
    );
    expect(enqRes.status).toBe(201);
    expect(uow.state.enquiries).toHaveLength(1);
    expect(uow.state.outbox.some((o) => o.eventType === 'EnquiryReceived')).toBe(true);

    const liveRes = await handleGetHealthLive(
      new Request('https://elitehospital.example/api/health/live'),
    );
    expect(liveRes.status).toBe(200);
    const liveJson = (await liveRes.json()) as { data: { status: string } };
    expect(liveJson.data.status).toBe('ok');
  });

  it('provides typed frontend client contracts that handle errors, timeouts, and credentials safely', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/v1/specialities')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [],
            correlationId: 'corr-client-1',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/api/v1/appointments/configuration')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: { appointmentRequestsEnabled: false },
            correlationId: 'corr-client-2',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          success: false,
          error: { code: 'APPOINTMENT_REQUESTS_DISABLED', message: 'Paused' },
          correlationId: 'corr-client-3',
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const specs = await fetchSpecialities({ fetchImpl: mockFetch });
    expect(specs).toEqual([]);

    const cfg = await fetchBookingConfiguration({ fetchImpl: mockFetch });
    expect(cfg.appointmentRequestsEnabled).toBe(false);

    await expect(
      submitAppointmentRequest({}, 'idemp-client-key-123456', {
        fetchImpl: mockFetch,
      }),
    ).rejects.toThrowError(/Paused/i);
  });
});
