import { describe, expect, it, vi } from 'vitest';
import { OTP_SECURITY_POLICY } from '@/config/security';
import {
  assertSameOriginForBrowserMutation,
  createErrorResponse,
  enforceEndpointRateLimit,
  extractCookieValue,
  readBoundedJsonBody,
} from '@/server/api/pipeline';
import {
  type StructuredApiLogEvent,
  type TelemetrySink,
  emitApiTelemetry,
} from '@/server/logging/structured-logger';
import { evaluateDeterministicAbuseSignals } from '@/server/security/abuse-protection';
import {
  extractTrustedClientIp,
} from '@/server/security/distributed-rate-limit';
import { InMemoryRateLimiter } from '@/server/security/rate-limit';
import {
  computeOtpHmacDigest,
  confirmPatientVerificationChallenge,
  generateSecureSixDigitOtp,
  maskProtectedDestination,
  requestPatientVerificationChallenge,
  verifyOtpHmacDigestConstantTime,
} from '@/services/appointments/patient-verification-service';
import { checkRestrictedSystemReadiness } from '@/server/health/readiness';
import { createAppointmentApiBodySchema, createEnquiryApiBodySchema } from '@/validation/api-v1';
import {
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
  createTestNotificationProviders,
} from '../fixtures/appointment-fixtures';
import { createFixedClock } from '@/lib/date-time/hospital-time';
import { createAppointmentRequest } from '@/services/appointments/create-appointment-request-service';

vi.mock('server-only', () => ({}));

describe('API Request Pipeline, Headers, Origin & Rate-Limiting Security', () => {
  it('enforces JSON content-type, payload size limit (413), valid JSON syntax, and same-origin boundaries', async () => {
    const nonJsonReq = new Request('https://elitehospital.example/api/v1/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'hello',
    });
    await expect(
      readBoundedJsonBody(nonJsonReq, { correlationId: 'corr-ct' }),
    ).rejects.toThrowError(/Content-Type/i);

    const oversizedReq = new Request('https://elitehospital.example/api/v1/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ junk: 'a'.repeat(20_000) }),
    });
    await expect(
      readBoundedJsonBody(oversizedReq, { correlationId: 'corr-size' }),
    ).rejects.toThrowError(/exceeds cap/i);

    const badJsonReq = new Request('https://elitehospital.example/api/v1/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    });
    await expect(
      readBoundedJsonBody(badJsonReq, { correlationId: 'corr-json' }),
    ).rejects.toThrowError(/Malformed JSON/i);

    const crossOriginReq = new Request('https://elitehospital.example/api/v1/appointments', {
      method: 'POST',
      headers: {
        host: 'elitehospital.example',
        origin: 'https://evil-attacker.invalid',
      },
    });
    expect(() =>
      assertSameOriginForBrowserMutation(crossOriginReq, 'corr-csrf', true),
    ).toThrowError(/Cross-origin/i);
  });

  it('ignores untrusted X-Forwarded-For spoofing and enforces rate limits via compound keys', async () => {
    const spoofedHeaders = new Headers({
      'x-forwarded-for': '1.2.3.4',
    });
    expect(extractTrustedClientIp(spoofedHeaders, 'none')).toBeNull();
    expect(
      extractTrustedClientIp(
        new Headers({ 'cf-connecting-ip': '203.0.113.10' }),
        'cloudflare',
      ),
    ).toBe('203.0.113.10');

    const limiter = new InMemoryRateLimiter();
    const req = new Request('https://elitehospital.example/api/v1/enquiries', {
      method: 'POST',
    });

    for (let i = 0; i < 3; i += 1) {
      await enforceEndpointRateLimit({
        request: req,
        limiter,
        scope: 'test_scope',
        policy: { windowSeconds: 60, maxRequests: 3 },
        correlationId: 'corr-rl',
        extraSubjectKey: '+919848000001',
      });
    }

    await expect(
      enforceEndpointRateLimit({
        request: req,
        limiter,
        scope: 'test_scope',
        policy: { windowSeconds: 60, maxRequests: 3 },
        correlationId: 'corr-rl-over',
        extraSubjectKey: '+919848000001',
      }),
    ).rejects.toThrowError(/Rate limit exceeded/i);
  });

  it('supports Unicode names (Telugu/English), rejects Aadhaar/unsafe client fields, and enforces deterministic abuse checks', () => {
    const teluguValid = createAppointmentApiBodySchema.safeParse({
      patientFullName: 'లక్ష్మీ నారాయణ',
      patientPhone: '9848012345',
      specialitySlug: 'orthopaedics',
      preferredDate: '2026-11-30',
      preferredSession: 'MORNING',
      privacyAcknowledged: true,
      privacyPolicyVersionTag: 'v1.0-approved',
    });
    expect(teluguValid.success).toBe(true);

    // Rejects spoofed administrative/confirmed fields (`status`, `confirmedStartAt`)
    const tampered = createAppointmentApiBodySchema.safeParse({
      patientFullName: 'Test Patient',
      patientPhone: '9848012345',
      specialitySlug: 'orthopaedics',
      preferredDate: '2026-11-30',
      preferredSession: 'MORNING',
      status: 'CONFIRMED',
      privacyAcknowledged: true,
      privacyPolicyVersionTag: 'v1.0-approved',
    });
    expect(tampered.success).toBe(false);

    // Rejects medical symptoms & policy numbers in enquiries
    expect(
      createEnquiryApiBodySchema.safeParse({
        contactName: 'Ramesh',
        telephone: '9848012345',
        category: 'general_hospital_information',
        messageBody: 'Having chest pain and need prescription',
        privacyAcknowledged: true,
        privacyPolicyVersionTag: 'v1.0-approved',
      }).success,
    ).toBe(false);

    expect(
      evaluateDeterministicAbuseSignals({ honeypotValue: 'bot-filled-url' }).allowed,
    ).toBe(false);
    expect(
      evaluateDeterministicAbuseSignals({
        freeText: 'Visit https://spam1.invalid and https://spam2.invalid now',
      }).allowed,
    ).toBe(false);
  });

  it('never leaks raw SQL or PII in error payloads, structured logs, or readiness probes', async () => {
    const errRes = createErrorResponse(new Error('SELECT * FROM patients WHERE password=1'), {
      correlationId: 'corr-err',
      locale: 'en',
    });
    expect(errRes.status).toBe(500);
    expect(errRes.headers.get('Cache-Control')).toContain('no-store');
    expect(errRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    const bodyText = await errRes.text();
    expect(bodyText).not.toContain('SELECT');
    expect(bodyText).not.toContain('password');

    const logs: StructuredApiLogEvent[] = [];
    const sink: TelemetrySink = {
      writeLog: (entry) => logs.push(entry),
      incrementMetric: () => {},
    };
    emitApiTelemetry(sink, {
      correlationId: 'corr-log-1',
      operationName: 'create_appointment_request',
      routeId: '/api/v1/appointments',
      httpStatus: 201,
      durationMs: 42,
      outcome: 'success',
    });
    expect(logs[0]?.correlationId).toBe('corr-log-1');

    const readiness = await checkRestrictedSystemReadiness();
    expect(JSON.stringify(readiness)).not.toContain('postgres://');
  });
});

describe('OTP Security, HMAC Digest, Attempt Lockout & Anti-Enumeration', () => {
  const secret = 'test-otp-hmac-secret-minimum-32-characters-long';
  const clock = createFixedClock('2026-11-29T06:00:00.000Z');

  it('generates unbiased 6-digit OTPs, masks destinations, verifies HMAC timing-safely, and locks after max attempts', async () => {
    const otp = generateSecureSixDigitOtp();
    expect(otp).toMatch(/^\d{6}$/);
    expect(maskProtectedDestination('sms', '+919848012345')).toBe('******2345');
    expect(maskProtectedDestination('email', 'lakshmi.devi@example.com')).toBe(
      'la***@example.com',
    );

    const digest = await computeOtpHmacDigest({
      secret,
      appointmentId: 'appt-uuid-1',
      purpose: 'status_lookup',
      otpCode: otp,
    });
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(digest).not.toContain(otp);

    expect(
      await verifyOtpHmacDigestConstantTime({
        secret,
        appointmentId: 'appt-uuid-1',
        purpose: 'status_lookup',
        candidateOtpCode: otp,
        expectedDigestHex: digest,
      }),
    ).toBe(true);
    expect(
      await verifyOtpHmacDigestConstantTime({
        secret,
        appointmentId: 'appt-uuid-2', // cross-appointment binding check
        purpose: 'status_lookup',
        candidateOtpCode: otp,
        expectedDigestHex: digest,
      }),
    ).toBe(false);

    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const { registry, capturedOtps } = createTestNotificationProviders({
      operational: true,
    });

    const created = await createAppointmentRequest(
      {
        idempotencyKey: 'otp-sec-req-0000-0000-000000000001',
        patientFullName: 'Sita Ramaiah',
        patientPhone: '9848077777',
        specialitySlug: 'orthopaedics',
        requestedConsultantId: null,
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        privacyAcknowledged: true,
        privacyPolicyVersionTag: 'v1.0-approved',
      },
      uow,
      { correlationId: 'corr-otp-init', clock },
    );

    // Non-existent reference returns indistinguishable generic response (anti-enumeration)
    const missingOutcome = await requestPatientVerificationChallenge(
      {
        referenceCode: 'EH-20261130-NOTFOUND',
        channel: 'sms',
        locale: 'en',
        verificationEnabled: true,
        otpHmacSecret: secret,
        correlationId: 'corr-enum',
        clock,
      },
      { uow, providers: registry },
    );
    expect(missingOutcome.accepted).toBe(true);
    expect(capturedOtps).toHaveLength(0);

    // Valid reference emits OTP internally to provider without leaking OTP in response
    const validOutcome = await requestPatientVerificationChallenge(
      {
        referenceCode: created.referenceCode,
        channel: 'sms',
        locale: 'en',
        verificationEnabled: true,
        otpHmacSecret: secret,
        correlationId: 'corr-otp-send',
        clock,
      },
      { uow, providers: registry },
    );
    expect(validOutcome.message).toBe(missingOutcome.message);
    expect(capturedOtps).toHaveLength(1);

    const challenge = uow.state.verificationChallenges[0]!;
    expect(challenge.codeDigest).not.toContain(capturedOtps[0]!.otpCode);

    // Enforces resend cooldown (60s)
    await expect(
      requestPatientVerificationChallenge(
        {
          referenceCode: created.referenceCode,
          channel: 'sms',
          locale: 'en',
          verificationEnabled: true,
          otpHmacSecret: secret,
          correlationId: 'corr-cooldown',
          clock,
        },
        { uow, providers: registry },
      ),
    ).rejects.toThrowError(/cooldown/i);

    // Locks challenge cleanly after 5 wrong OTP guesses
    for (let i = 0; i < OTP_SECURITY_POLICY.maxVerificationAttempts; i += 1) {
      await expect(
        confirmPatientVerificationChallenge(
          {
            challengeId: challenge.id,
            referenceCode: created.referenceCode,
            otpCode: '000000' === capturedOtps[0]!.otpCode ? '999999' : '000000',
            otpHmacSecret: secret,
            verificationEnabled: true,
            correlationId: `corr-fail-${i}`,
            clock,
          },
          uow,
        ),
      ).rejects.toThrow();
    }

    expect(uow.state.verificationChallenges[0]?.challengeStatus).toBe('LOCKED');

    // Even correct OTP is now rejected once locked
    await expect(
      confirmPatientVerificationChallenge(
        {
          challengeId: challenge.id,
          referenceCode: created.referenceCode,
          otpCode: capturedOtps[0]!.otpCode,
          otpHmacSecret: secret,
          verificationEnabled: true,
          correlationId: 'corr-locked-reject',
          clock,
        },
        uow,
      ),
    ).rejects.toThrow();

    expect(
      extractCookieValue(
        new Request('https://elitehospital.example', {
          headers: { cookie: 'other=1; eh_patient_session=token123456' },
        }),
        'eh_patient_session',
      ),
    ).toBe('token123456');
  });
});
