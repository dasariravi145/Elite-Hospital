import 'server-only';
import { getServerEnv } from '@/config/env';
import { OTP_SECURITY_POLICY, RATE_LIMIT_POLICIES } from '@/config/security';
import { DomainError } from '@/domain/errors';
import {
  PATIENT_SESSION_COOKIE_NAME,
  assertSameOriginForBrowserMutation,
  buildClearPatientSessionCookieHeader,
  buildPatientSessionSetCookieHeader,
  createSuccessResponse,
  enforceEndpointRateLimit,
  executeApiHandler,
  extractCookieValue,
  readBoundedJsonBody,
  requireScopedPatientSession,
  resolveHashedClientIp,
} from '@/server/api/pipeline';
import { type ApiRuntimeDependencies, withApiRuntime } from '@/server/api/runtime';
import { defaultTelemetryRecorder } from '@/server/logging/structured-logger';
import {
  createTurnstileAdapter,
  evaluateDeterministicAbuseSignals,
} from '@/server/security/abuse-protection';
import { createAppointmentRequest } from '@/services/appointments/create-appointment-request-service';
import {
  submitPatientCancellationRequest,
  submitPatientRescheduleRequest,
  respondToRescheduleProposal,
} from '@/services/appointments/patient-change-request-service';
import {
  confirmPatientVerificationChallenge,
  getVerifiedPatientAppointmentStatus,
  requestPatientVerificationChallenge,
  terminatePatientAccessSession,
} from '@/services/appointments/patient-verification-service';
import { createGeneralEnquiry } from '@/services/enquiries/enquiry-service';
import {
  appointmentStatusBodySchema,
  cancellationRequestBodySchema,
  createAppointmentApiBodySchema,
  createEnquiryApiBodySchema,
  idempotencyKeySchema,
  rescheduleRequestBodySchema,
  rescheduleResponseBodySchema,
  verificationConfirmBodySchema,
  verificationRequestBodySchema,
} from '@/validation/api-v1';

function resolveHeaderOrBodyIdempotencyKey(
  request: Request,
  bodyKey: string | undefined,
  correlationId: string,
): string {
  const headerVal = request.headers.get('idempotency-key')?.trim();
  const raw = headerVal || bodyKey;
  if (!raw) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId,
      internalMessage: 'Idempotency-Key header or request idempotencyKey is required.',
    });
  }
  const parsed = idempotencyKeySchema.safeParse(raw);
  if (!parsed.success) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId,
      internalMessage: 'Invalid Idempotency-Key format.',
    });
  }
  return parsed.data;
}

async function verifyTurnstileIfEnabled(
  challengeToken: string | undefined,
  correlationId: string,
): Promise<void> {
  const env = getServerEnv();
  const challengeAdapter = createTurnstileAdapter({
    enabled: env.ENABLE_TURNSTILE_CHALLENGE,
    secretKey: env.TURNSTILE_SECRET_KEY,
  });
  if (!challengeAdapter.enabled) {
    return;
  }
  const challengeOutcome = await challengeAdapter.verify({
    token: challengeToken,
  });
  if (!challengeOutcome.passed) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId,
      internalMessage: `Bot challenge verification failed (${challengeOutcome.reason}).`,
    });
  }
}

export async function handlePostAppointments(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/appointments',
      operationName: 'create_appointment_request',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsedBody = createAppointmentApiBodySchema.parse(rawBody);

      const abuse = evaluateDeterministicAbuseSignals({
        honeypotValue: parsedBody._hp,
      });
      if (!abuse.allowed) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId,
          internalMessage: `Abuse guard blocked submission (${abuse.reasonCode}).`,
        });
      }

      const env = getServerEnv();
      await verifyTurnstileIfEnabled(parsedBody.challengeToken, correlationId);

      const requestsEnabled = overrideDeps?.flagOverrides
        ? overrideDeps.flagOverrides.enableAppointmentRequests ?? true
        : overrideDeps
          ? true
          : env.ENABLE_APPOINTMENT_REQUESTS;
      if (!requestsEnabled) {
        throw new DomainError({
          code: 'APPOINTMENT_REQUESTS_DISABLED',
          correlationId,
          internalMessage: 'Appointment requests disabled by operational flag.',
        });
      }

      const idempotencyKey = resolveHeaderOrBodyIdempotencyKey(
        request,
        parsedBody.idempotencyKey,
        correlationId,
      );
      const ipHash = await resolveHashedClientIp(request);

      const created = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'create_appointment',
            policy: RATE_LIMIT_POLICIES.appointmentRequest,
            correlationId,
            extraSubjectKey: parsedBody.patientPhone,
          });

          const { _hp: _ignoredHp, challengeToken: _ignoredChallenge, ...servicePayload } =
            parsedBody;

          try {
            const dto = await createAppointmentRequest(
              {
                ...servicePayload,
                idempotencyKey,
              },
              uow,
              {
                correlationId,
                ipHash,
              },
            );
            defaultTelemetryRecorder.incrementMetric('appointmentRequestsSucceeded');
            return dto;
          } catch (err) {
            defaultTelemetryRecorder.incrementMetric('appointmentRequestsFailed');
            if (err instanceof DomainError && err.code === 'CONCURRENT_MODIFICATION') {
              defaultTelemetryRecorder.incrementMetric('duplicateRequestsPrevented');
            }
            throw err;
          }
        },
        { overrideDeps },
      );

      return createSuccessResponse(
        {
          appointment: created,
          acknowledgement:
            parsedBody.preferredLanguage === 'te'
              ? 'మీ అపాయింట్‌మెంట్ అభ్యర్థన అందింది. ఎలైట్ హాస్పిటల్ మీ అభ్యర్థనను సమీక్షించి సంప్రదింపు అందుబాటును నిర్ధారిస్తుంది.'
              : 'Your appointment request has been received. Elite Hospital will review your request and confirm consultation availability.',
        },
        {
          correlationId,
          status: 201,
          cacheControl: 'no-store, private, max-age=0',
        },
      );
    },
  );
}

export async function handlePostVerificationRequest(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/appointments/verification/request',
      operationName: 'request_patient_verification_otp',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsedBody = verificationRequestBodySchema.parse(rawBody);

      const abuse = evaluateDeterministicAbuseSignals({
        honeypotValue: parsedBody._hp,
      });
      if (!abuse.allowed) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId,
          internalMessage: `Abuse guard blocked verification request (${abuse.reasonCode}).`,
        });
      }

      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);
      defaultTelemetryRecorder.incrementMetric('verificationRequests');

      const result = await withApiRuntime(
        async ({ uow, rateLimiter, providers }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'verification_request',
            policy: RATE_LIMIT_POLICIES.verificationRequest,
            correlationId,
            extraSubjectKey: parsedBody.referenceCode,
          });

          return requestPatientVerificationChallenge(
            {
              referenceCode: parsedBody.referenceCode,
              channel: parsedBody.channel,
              locale: parsedBody.locale,
              verificationEnabled:
                overrideDeps?.flagOverrides?.enablePatientVerification ??
                (overrideDeps ? true : env.ENABLE_PATIENT_VERIFICATION),
              otpHmacSecret:
                overrideDeps?.flagOverrides?.otpHmacSecret ??
                env.OTP_HMAC_SECRET ??
                (overrideDeps ? 'override-test-hmac-secret-minimum-32-chars' : undefined),
              correlationId,
              ipHash,
            },
            { uow, providers },
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(result, {
        correlationId,
        status: 200,
        cacheControl: 'no-store, private, max-age=0',
      });
    },
  );
}

export async function handlePostVerificationConfirm(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/appointments/verification/confirm',
      operationName: 'confirm_patient_verification_otp',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsedBody = verificationConfirmBodySchema.parse(rawBody);

      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);

      const outcome = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'verification_confirm',
            policy: RATE_LIMIT_POLICIES.verificationConfirm,
            correlationId,
            extraSubjectKey: parsedBody.challengeId,
          });

          try {
            return await confirmPatientVerificationChallenge(
              {
                challengeId: parsedBody.challengeId,
                referenceCode: parsedBody.referenceCode,
                otpCode: parsedBody.otpCode,
                otpHmacSecret:
                  overrideDeps?.flagOverrides?.otpHmacSecret ??
                  env.OTP_HMAC_SECRET ??
                  (overrideDeps ? 'override-test-hmac-secret-minimum-32-chars' : undefined),
                verificationEnabled:
                  overrideDeps?.flagOverrides?.enablePatientVerification ??
                  (overrideDeps ? true : env.ENABLE_PATIENT_VERIFICATION),
                correlationId,
                ipHash,
              },
              uow,
            );
          } catch (err) {
            defaultTelemetryRecorder.incrementMetric('verificationFailures');
            throw err;
          }
        },
        { overrideDeps },
      );

      const response = createSuccessResponse(
        {
          verified: outcome.verified,
          referenceCode: outcome.referenceCode,
          sessionExpiresAtIso: outcome.sessionExpiresAtIso,
        },
        {
          correlationId,
          status: 200,
          cacheControl: 'no-store, private, max-age=0',
        },
      );

      response.headers.set(
        'Set-Cookie',
        buildPatientSessionSetCookieHeader(
          outcome.rawSessionToken,
          OTP_SECURITY_POLICY.patientSessionTtlSeconds,
          env.NODE_ENV === 'production',
        ),
      );
      return response;
    },
  );
}

export async function handlePostAppointmentStatus(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/appointments/status',
      operationName: 'get_verified_appointment_status',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsedBody = appointmentStatusBodySchema.parse(rawBody);
      const env = getServerEnv();

      const statusPayload = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'appointment_status',
            policy: RATE_LIMIT_POLICIES.appointmentStatusLookup,
            correlationId,
            extraSubjectKey: parsedBody.referenceCode,
          });

          const appointment = await uow
            .getReadRepositories()
            .appointments.findByReferenceCode(parsedBody.referenceCode);

          if (!appointment) {
            throw new DomainError({
              code: 'VERIFICATION_REQUIRED',
              correlationId,
              internalMessage: 'Reference lookup rejected without valid verified session.',
            });
          }

          await requireScopedPatientSession({
            request,
            uow,
            targetAppointmentId: appointment.id,
            requiredOperation: 'status:read',
            correlationId,
          });

          return getVerifiedPatientAppointmentStatus(
            {
              appointmentId: appointment.id,
              locale: parsedBody.locale,
              statusLookupEnabled:
                overrideDeps?.flagOverrides?.enablePatientStatusLookup ??
                (overrideDeps ? true : env.ENABLE_PATIENT_STATUS_LOOKUP),
              reschedulingEnabled:
                overrideDeps?.flagOverrides?.enableRescheduleRequests ??
                (overrideDeps ? true : env.ENABLE_RESCHEDULE_REQUESTS),
              immediateCancellationApproved:
                overrideDeps?.flagOverrides?.enableSelfServiceCancellation ??
                env.ENABLE_SELF_SERVICE_CANCELLATION,
              correlationId,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(statusPayload, {
        correlationId,
        status: 200,
        cacheControl: 'no-store, private, max-age=0',
      });
    },
  );
}

export async function handlePostCancellationRequest(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/appointments/cancellation-request',
      operationName: 'submit_cancellation_request',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsedBody = cancellationRequestBodySchema.parse(rawBody);
      const idempotencyKey = resolveHeaderOrBodyIdempotencyKey(
        request,
        parsedBody.idempotencyKey,
        correlationId,
      );
      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);

      const outcome = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'cancellation_request',
            policy: RATE_LIMIT_POLICIES.appointmentChangeRequest,
            correlationId,
            extraSubjectKey: parsedBody.referenceCode,
          });

          const appointment = await uow
            .getReadRepositories()
            .appointments.findByReferenceCode(parsedBody.referenceCode);
          if (!appointment) {
            throw new DomainError({
              code: 'VERIFICATION_REQUIRED',
              correlationId,
              internalMessage: 'Target appointment not resolvable for verified session.',
            });
          }

          await requireScopedPatientSession({
            request,
            uow,
            targetAppointmentId: appointment.id,
            requiredOperation: 'cancellation:request',
            correlationId,
          });

          return submitPatientCancellationRequest(
            {
              appointmentId: appointment.id,
              idempotencyKey,
              reasonCategory: parsedBody.reasonCategory,
              locale: parsedBody.locale,
              immediateUnconfirmedCancelApproved:
                overrideDeps?.flagOverrides?.enableSelfServiceCancellation ??
                env.ENABLE_SELF_SERVICE_CANCELLATION,
              immediateConfirmedCancelApproved: false,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(outcome, {
        correlationId,
        status: 200,
        cacheControl: 'no-store, private, max-age=0',
      });
    },
  );
}

export async function handlePostRescheduleRequest(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/appointments/reschedule-request',
      operationName: 'submit_reschedule_request',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsedBody = rescheduleRequestBodySchema.parse(rawBody);
      const idempotencyKey = resolveHeaderOrBodyIdempotencyKey(
        request,
        parsedBody.idempotencyKey,
        correlationId,
      );
      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);

      const outcome = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'reschedule_request',
            policy: RATE_LIMIT_POLICIES.appointmentChangeRequest,
            correlationId,
            extraSubjectKey: parsedBody.referenceCode,
          });

          const appointment = await uow
            .getReadRepositories()
            .appointments.findByReferenceCode(parsedBody.referenceCode);
          if (!appointment) {
            throw new DomainError({
              code: 'VERIFICATION_REQUIRED',
              correlationId,
              internalMessage: 'Target appointment missing for reschedule request.',
            });
          }

          await requireScopedPatientSession({
            request,
            uow,
            targetAppointmentId: appointment.id,
            requiredOperation: 'reschedule:request',
            correlationId,
          });

          return submitPatientRescheduleRequest(
            {
              appointmentId: appointment.id,
              preferredAlternativeDate: parsedBody.preferredAlternativeDate,
              preferredAlternativeSession: parsedBody.preferredAlternativeSession,
              idempotencyKey,
              locale: parsedBody.locale,
              reschedulingEnabled:
                overrideDeps?.flagOverrides?.enableRescheduleRequests ??
                (overrideDeps ? true : env.ENABLE_RESCHEDULE_REQUESTS),
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(outcome, {
        correlationId,
        status: 200,
        cacheControl: 'no-store, private, max-age=0',
      });
    },
  );
}

export async function handlePostRescheduleResponse(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/appointments/reschedule-response',
      operationName: 'respond_to_reschedule_proposal',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsedBody = rescheduleResponseBodySchema.parse(rawBody);
      const idempotencyKey = resolveHeaderOrBodyIdempotencyKey(
        request,
        parsedBody.idempotencyKey,
        correlationId,
      );
      const env = getServerEnv();
      const ipHash = await resolveHashedClientIp(request);

      const outcome = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'reschedule_response',
            policy: RATE_LIMIT_POLICIES.appointmentChangeRequest,
            correlationId,
            extraSubjectKey: parsedBody.referenceCode,
          });

          const appointment = await uow
            .getReadRepositories()
            .appointments.findByReferenceCode(parsedBody.referenceCode);
          if (!appointment) {
            throw new DomainError({
              code: 'VERIFICATION_REQUIRED',
              correlationId,
              internalMessage: 'Target appointment missing for reschedule response.',
            });
          }

          await requireScopedPatientSession({
            request,
            uow,
            targetAppointmentId: appointment.id,
            requiredOperation: 'reschedule:respond',
            correlationId,
          });

          return respondToRescheduleProposal(
            {
              appointmentId: appointment.id,
              proposalId: parsedBody.proposalId,
              decision: parsedBody.decision,
              expectedAppointmentVersion: parsedBody.expectedAppointmentVersion,
              idempotencyKey,
              locale: parsedBody.locale,
              reschedulingEnabled:
                overrideDeps?.flagOverrides?.enableRescheduleRequests ??
                (overrideDeps ? true : env.ENABLE_RESCHEDULE_REQUESTS),
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(outcome, {
        correlationId,
        status: 200,
        cacheControl: 'no-store, private, max-age=0',
      });
    },
  );
}

export async function handlePostEnquiries(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/enquiries',
      operationName: 'submit_general_enquiry',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsedBody = createEnquiryApiBodySchema.parse(rawBody);

      const abuse = evaluateDeterministicAbuseSignals({
        honeypotValue: parsedBody._hp,
        freeText: parsedBody.messageBody,
      });
      if (!abuse.allowed) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId,
          internalMessage: `Abuse guard blocked enquiry (${abuse.reasonCode}).`,
        });
      }

      const env = getServerEnv();
      await verifyTurnstileIfEnabled(parsedBody.challengeToken, correlationId);
      const enquiriesEnabled =
        overrideDeps?.flagOverrides?.enableGeneralEnquiries ??
        (overrideDeps ? true : env.ENABLE_GENERAL_ENQUIRIES);
      if (!enquiriesEnabled) {
        throw new DomainError({
          code: 'APPOINTMENT_REQUESTS_DISABLED',
          correlationId,
          internalMessage: 'General enquiry submission disabled by operational configuration.',
        });
      }

      const idempotencyKey = resolveHeaderOrBodyIdempotencyKey(
        request,
        parsedBody.idempotencyKey,
        correlationId,
      );
      const ipHash = await resolveHashedClientIp(request);

      const receipt = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'general_enquiry',
            policy: RATE_LIMIT_POLICIES.generalEnquiry,
            correlationId,
            extraSubjectKey: parsedBody.telephone,
          });

          try {
            const { _hp: _ignoredHp, challengeToken: _ignoredToken, ...payload } =
              parsedBody;
            const created = await createGeneralEnquiry(payload, uow, {
              correlationId,
              idempotencyKey,
              ipHash,
            });
            defaultTelemetryRecorder.incrementMetric('enquiriesSucceeded');
            return created;
          } catch (err) {
            defaultTelemetryRecorder.incrementMetric('enquiriesFailed');
            throw err;
          }
        },
        { overrideDeps },
      );

      return createSuccessResponse(
        {
          enquiry: receipt,
          acknowledgement:
            parsedBody.preferredLanguage === 'te'
              ? 'మీ సాధారణ విచారణ అందింది. ఆసుపత్రి సిబ్బంది దీనిని సమీక్షిస్తారు; తక్షణ సహాయానికి 077998 10077 కు కాల్ చేయండి.'
              : 'Your non-medical enquiry has been received for reception review. This service is not for medical emergencies; dial 112 in urgent situations.',
        },
        {
          correlationId,
          status: 201,
          cacheControl: 'no-store, private, max-age=0',
        },
      );
    },
  );
}

export async function handlePostPatientSessionLogout(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/appointments/session/logout',
      operationName: 'terminate_patient_access_session',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const env = getServerEnv();
      const rawSessionToken = extractCookieValue(
        request,
        PATIENT_SESSION_COOKIE_NAME,
      );
      const ipHash = await resolveHashedClientIp(request);

      if (rawSessionToken && (overrideDeps || env.DATABASE_URL)) {
        await withApiRuntime(
          async ({ uow }) =>
            terminatePatientAccessSession(
              {
                rawSessionToken,
                correlationId,
                ipHash,
              },
              uow,
            ),
          { overrideDeps },
        );
      }

      const response = createSuccessResponse(
        { terminated: true },
        {
          correlationId,
          status: 200,
          cacheControl: 'no-store, private, max-age=0',
        },
      );
      response.headers.set(
        'Set-Cookie',
        buildClearPatientSessionCookieHeader(env.NODE_ENV === 'production'),
      );
      return response;
    },
  );
}

export async function handleGetHealthLive(request: Request) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/health/live',
      operationName: 'health_liveness_probe',
    },
    async ({ correlationId }) => {
      return createSuccessResponse(
        {
          status: 'ok',
          service: 'elite-hospital-api',
          timestampIso: new Date().toISOString(),
        },
        {
          correlationId,
          status: 200,
          cacheControl: 'no-store, private, max-age=0',
        },
      );
    },
  );
}
