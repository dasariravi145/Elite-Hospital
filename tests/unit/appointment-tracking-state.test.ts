import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { AppointmentLifecycleStatus } from '@/domain/appointments/types';
import { ApiClientError } from '@/lib/api/client-contracts';
import { buildConfirmedAppointmentIcs } from '@/features/appointments/calendar-export';
import { mapAppointmentTrackingError } from '@/features/appointments/tracking-error-mapper';
import {
  appointmentTrackingReducer,
  consumeTransientReferenceHandoff,
  createInitialTrackingState,
  isValidAppointmentReferenceFormat,
  normalizeAppointmentReferenceInput,
  setTransientReferenceHandoff,
} from '@/features/appointments/tracking-state';
import { createAppointmentRequest } from '@/services/appointments/create-appointment-request-service';
import {
  handlePostAppointmentStatus,
  handlePostPatientSessionLogout,
  handlePostVerificationConfirm,
  handlePostVerificationRequest,
} from '@/server/api/handlers/appointment-handlers';
import type { ApiRuntimeDependencies } from '@/server/api/runtime';
import { InMemoryRateLimiter } from '@/server/security/rate-limit';
import {
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
  createTestNotificationProviders,
} from '../fixtures/appointment-fixtures';

vi.mock('server-only', () => ({}));

describe('Prompt 13 Tracking State, Reference Normalization, ICS Export & Error Mapping', () => {
  it('normalizes pasted references, handles single-read in-memory handoff, and rejects bad formats', () => {
    const normalized = normalizeAppointmentReferenceInput('  eh-20261130-ab cd1234  ');
    expect(normalized).toBe('EH-20261130-ABCD1234');
    expect(isValidAppointmentReferenceFormat(normalized)).toBe(true);
    expect(isValidAppointmentReferenceFormat('INVALID-123')).toBe(false);

    // Transient volatile handoff cleans itself immediately upon read and rejects invalid strings
    setTransientReferenceHandoff(' eh-20261130-wxyz5678 ');
    expect(consumeTransientReferenceHandoff()).toBe('EH-20261130-WXYZ5678');
    expect(consumeTransientReferenceHandoff()).toBeNull();

    setTransientReferenceHandoff('not-valid-ref');
    expect(consumeTransientReferenceHandoff()).toBeNull();
  });

  it('scrubs OTP & private status state upon confirmation, expiry, and termination while preserving uncertain retry keys', () => {
    let state = createInitialTrackingState('EH-20261130-ABCD1234');
    expect(state.referenceCodeInput).toBe('EH-20261130-ABCD1234');

    state = appointmentTrackingReducer(state, {
      type: 'REQUEST_OTP_SUCCEEDED',
      challenge: {
        challengeId: '11111111-1111-4111-8111-111111111111',
        channel: 'sms',
        expiresAtEpochMs: Date.now() + 300_000,
        resendAllowedAtEpochMs: Date.now() + 60_000,
        maxAttempts: 5,
        genericNotice: 'Sent if eligible',
      },
    });
    expect(state.stage).toBe('otp_verify');

    // Supports messy paste with spaces/hyphens -> extracts 6 digits
    state = appointmentTrackingReducer(state, {
      type: 'SET_OTP_INPUT',
      value: ' 45-67 89 ',
    });
    expect(state.otpCodeInput).toBe('456789');

    const mockStatus = {
      referenceCode: 'EH-20261130-ABCD1234',
      status: 'CONFIRMED' as AppointmentLifecycleStatus,
      statusTranslationKey: 'statuses.confirmed',
      statusHeadline: 'Your appointment is confirmed.',
      specialitySlug: 'orthopaedics',
      specialityName: 'Orthopaedics',
      requestedConsultantDisplayName: null,
      confirmedConsultantDisplayName: 'Dr. Test',
      consultationType: 'in_person' as const,
      preferredDate: '2026-11-30',
      preferredSession: 'MORNING' as const,
      confirmedDateIso: '2026-11-30',
      confirmedStartAtIso: '2026-11-30T04:30:00.000Z',
      confirmedEndAtIso: '2026-11-30T04:45:00.000Z',
      statusHistory: [],
      pendingRescheduleProposal: null,
      pendingChangeRequests: [],
      changeRequests: [],
      managementEligibility: {
        canRequestCancellation: true,
        cancellationEffect: 'review_required' as const,
        canRequestReschedule: true,
        canRespondToRescheduleProposal: false,
      },
      nextStepGuidance: 'Confirmed',
    };

    state = appointmentTrackingReducer(state, {
      type: 'CONFIRM_OTP_SUCCEEDED',
      sessionExpiresAtIso: '2026-11-30T05:00:00.000Z',
      statusData: mockStatus,
    });
    expect(state.stage).toBe('authorised_dashboard');
    expect(state.otpCodeInput).toBe(''); // Verified OTP scrubbed immediately
    expect(state.challenge).toBeNull();

    // Preserve mutation idempotency key on uncertain error
    const cancelKey = state.cancellationMutation.idempotencyKey;
    state = appointmentTrackingReducer(state, { type: 'CANCELLATION_STARTED' });
    state = appointmentTrackingReducer(state, {
      type: 'CANCELLATION_FAILED',
      outcome: 'uncertain',
      message: 'Retry',
    });
    expect(state.cancellationMutation.idempotencyKey).toBe(cancelKey);

    // Session expiration clears private data & moves safely to expired stage
    const expiredState = appointmentTrackingReducer(state, { type: 'SESSION_EXPIRED' });
    expect(expiredState.stage).toBe('session_expired');
    expect(expiredState.appointmentStatus).toBeNull();
    expect(expiredState.sessionExpiresAtIso).toBeNull();

    // Explicit termination wipes even the entered reference & returns to entry
    const terminated = appointmentTrackingReducer(state, { type: 'SESSION_TERMINATED' });
    expect(terminated.stage).toBe('reference_entry');
    expect(terminated.referenceCodeInput).toBe('');
    expect(terminated.appointmentStatus).toBeNull();
  });

  it('generates privacy-minimized Asia/Kolkata .ics ONLY for genuinely confirmed appointments', () => {
    const unconfirmed = buildConfirmedAppointmentIcs({
      referenceCode: 'EH-20261130-ABCD1234',
      status: 'REQUESTED',
      confirmedStartAtIso: null,
      confirmedEndAtIso: null,
    });
    expect(unconfirmed.ok).toBe(false);

    const confirmed = buildConfirmedAppointmentIcs({
      referenceCode: 'EH-20261130-ABCD1234',
      status: 'CONFIRMED',
      confirmedStartAtIso: '2026-11-30T04:30:00.000Z', // 10:00 AM IST
      confirmedEndAtIso: '2026-11-30T04:45:00.000Z', // 10:15 AM IST
    });
    expect(confirmed.ok).toBe(true);
    if (confirmed.ok) {
      expect(confirmed.icsContent).toContain('TZID:Asia/Kolkata');
      expect(confirmed.icsContent).toContain('DTSTART;TZID=Asia/Kolkata:20261130T100000');
      expect(confirmed.icsContent).toContain('DTEND;TZID=Asia/Kolkata:20261130T101500');
      expect(confirmed.icsContent).toContain('SUMMARY:Hospital Appointment');
      expect(confirmed.icsContent).not.toContain('Orthopaedics');
    }
  });

  it('maps tracking API error codes safely without exposing backend secrets or internals', () => {
    const expired = mapAppointmentTrackingError(
      new ApiClientError({
        code: 'VERIFICATION_REQUIRED',
        message: 'Token digest mismatch inside pg table',
        httpStatus: 401,
      }),
      'en',
      'status',
    );
    expect(expired.kind).toBe('session_expired');
    expect(expired.message).not.toContain('digest');

    const unavailable = mapAppointmentTrackingError(
      new ApiClientError({
        code: 'NOTIFICATION_PROVIDER_UNAVAILABLE',
        message: 'MSG91 auth key missing',
        httpStatus: 503,
      }),
      'te',
      'request_otp',
    );
    expect(unavailable.kind).toBe('provider_unavailable');
    expect(unavailable.message).not.toContain('MSG91');
  });

  it('confirms zero persistent browser storage usage inside Prompt 13 tracking modules', () => {
    const folders = [
      path.resolve(process.cwd(), 'src/components/appointments/tracking'),
      path.resolve(process.cwd(), 'src/features/appointments'),
    ];
    for (const dir of folders) {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'));
      for (const f of files) {
        const content = fs.readFileSync(path.join(dir, f), 'utf8');
        expect(content).not.toMatch(/(?:window\.|globalThis\.)?(?:localStorage|sessionStorage)\s*(?:\.\w|\[)/);
        expect(content).not.toContain('OTP_HMAC_SECRET');
      }
    }
  });
});

function getNextWeekdayDateIso(): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + 2);
  while (date.getUTCDay() === 0) {
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return date.toISOString().slice(0, 10);
}

describe('Prompt 13 Anti-Enumeration Challenge Flow & Server-Side Session Termination', () => {
  it('returns indistinguishable challenge shapes and permanently revokes only the active session on logout', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const { registry, capturedOtps } = createTestNotificationProviders({ operational: true });
    const deps: ApiRuntimeDependencies = {
      uow,
      providers: registry,
      rateLimiter: new InMemoryRateLimiter(),
    };

    const preferredDate = getNextWeekdayDateIso();

    const appt1 = await createAppointmentRequest(
      {
        idempotencyKey: 'trk-create-1-00000000000001',
        patientFullName: 'Lakshmi Devi',
        patientPhone: '9848011122',
        specialitySlug: 'orthopaedics',
        requestedConsultantId: null,
        preferredDate,
        preferredSession: 'MORNING',
        privacyAcknowledged: true,
        privacyPolicyVersionTag: 'v1.0-approved',
      },
      uow,
      { correlationId: 'corr-trk-c1' },
    );

    // Non-existent reference yields HTTP 200 with decoy challengeId UUID & identical message
    const missingReqRes = await handlePostVerificationRequest(
      new Request('https://elitehospital.example/api/v1/appointments/verification/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceCode: 'EH-20261130-DOESNOTEX',
          channel: 'sms',
        }),
      }),
      deps,
    );
    expect(missingReqRes.status).toBe(200);
    const missingBody = (await missingReqRes.json()) as {
      data: { challengeId: string; message: string };
    };
    expect(missingBody.data.challengeId).toMatch(/^[0-9a-f-]{36}$/i);

    // Real reference yields real challengeId + OTP delivery
    const validReqRes = await handlePostVerificationRequest(
      new Request('https://elitehospital.example/api/v1/appointments/verification/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceCode: appt1.referenceCode,
          channel: 'sms',
        }),
      }),
      deps,
    );
    expect(validReqRes.status).toBe(200);
    const validBody = (await validReqRes.json()) as {
      data: { challengeId: string; message: string };
    };
    expect(validBody.data.message).toBe(missingBody.data.message);
    expect(capturedOtps).toHaveLength(1);

    // Confirm OTP to acquire scoped cookie
    const confirmRes = await handlePostVerificationConfirm(
      new Request('https://elitehospital.example/api/v1/appointments/verification/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: validBody.data.challengeId,
          referenceCode: appt1.referenceCode,
          otpCode: capturedOtps[0]!.otpCode,
        }),
      }),
      deps,
    );
    expect(confirmRes.status).toBe(200);
    const cookiePair = (confirmRes.headers.get('Set-Cookie') ?? '').split(';')[0]!;

    // Authorized status returns sanitized timeline & server eligibility
    const statusRes = await handlePostAppointmentStatus(
      new Request('https://elitehospital.example/api/v1/appointments/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
        body: JSON.stringify({ referenceCode: appt1.referenceCode }),
      }),
      deps,
    );
    expect(statusRes.status).toBe(200);
    const statusJson = (await statusRes.json()) as {
      data: {
        statusHistory: Array<{ status: string }>;
        managementEligibility: { canRequestCancellation: boolean };
      };
    };
    expect(statusJson.data.statusHistory.length).toBeGreaterThanOrEqual(1);
    expect(statusJson.data.managementEligibility.canRequestCancellation).toBe(true);

    // End Secure Session revokes the DB session row & clears cookie
    const logoutRes = await handlePostPatientSessionLogout(
      new Request('https://elitehospital.example/api/v1/appointments/session/logout', {
        method: 'POST',
        headers: { Cookie: cookiePair },
      }),
      deps,
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get('Set-Cookie')).toContain('Max-Age=0');
    expect(uow.state.patientAccessSessions[0]?.revokedAt).not.toBeNull();

    // Replay of old cookie MUST be rejected with 401 VERIFICATION_REQUIRED
    const replayRes = await handlePostAppointmentStatus(
      new Request('https://elitehospital.example/api/v1/appointments/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
        body: JSON.stringify({ referenceCode: appt1.referenceCode }),
      }),
      deps,
    );
    expect(replayRes.status).toBe(401);
  });
});
