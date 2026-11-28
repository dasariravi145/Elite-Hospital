import 'server-only';
import { OTP_SECURITY_POLICY } from '@/config/security';
import {
  generateOpaqueAccessToken,
  hashOpaqueToken,
} from '@/domain/appointments/security';
import {
  isTerminalAppointmentStatus,
  PATIENT_STATUS_PRESENTATION,
} from '@/domain/appointments/state-machine';
import type {
  AppointmentAccessTokenPurpose,
  AppointmentLifecycleStatus,
  ConsultationSessionPreference,
  ConsultationTypeCode,
  VerificationChannel,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import {
  type Clock,
  systemClock,
  toHospitalIsoDate,
} from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { NotificationProviderRegistry } from '@/services/notifications/provider-abstraction';
import type { Locale } from '@/types/i18n';

const OTP_UPPER_BOUND = 1_000_000;
const UINT32_MAX_PLUS_ONE = 0x1_0000_0000;
const UNBIASED_CUTOFF =
  Math.floor(UINT32_MAX_PLUS_ONE / OTP_UPPER_BOUND) * OTP_UPPER_BOUND;

/**
 * Generates a cryptographically unbiased 6-digit OTP via CSPRNG rejection sampling.
 */
export function generateSecureSixDigitOtp(): string {
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    const sample = buf[0] ?? 0;
    if (sample < UNBIASED_CUTOFF) {
      return String(sample % OTP_UPPER_BOUND).padStart(OTP_SECURITY_POLICY.codeLength, '0');
    }
  }
}

/**
 * Computes a server-keyed HMAC-SHA256 digest binding the OTP strictly to its
 * appointment identifier and purpose without storing plaintext verification codes.
 */
export async function computeOtpHmacDigest(params: {
  readonly secret: string;
  readonly appointmentId: string;
  readonly purpose: AppointmentAccessTokenPurpose;
  readonly otpCode: string;
}): Promise<string> {
  if (!params.secret || params.secret.length < 32) {
    throw new DomainError({
      code: 'INTERNAL_ERROR',
      internalMessage: 'OTP_HMAC_SECRET is not provisioned with sufficient entropy.',
    });
  }

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(params.secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const canonical = `${params.appointmentId}:${params.purpose}:${params.otpCode}`;
  const sig = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(canonical),
  );

  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyOtpHmacDigestConstantTime(params: {
  readonly secret: string;
  readonly appointmentId: string;
  readonly purpose: AppointmentAccessTokenPurpose;
  readonly candidateOtpCode: string;
  readonly expectedDigestHex: string;
}): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/i.test(params.expectedDigestHex)) {
    return false;
  }

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(params.secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );

  const expectedBytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    expectedBytes[i] = Number.parseInt(
      params.expectedDigestHex.slice(i * 2, i * 2 + 2),
      16,
    );
  }

  const canonical = `${params.appointmentId}:${params.purpose}:${params.candidateOtpCode}`;
  return crypto.subtle.verify(
    'HMAC',
    key,
    expectedBytes as BufferSource,
    new TextEncoder().encode(canonical) as BufferSource,
  );
}

export function maskProtectedDestination(
  channel: VerificationChannel,
  rawDestination: string,
): string {
  if (channel === 'email') {
    const [local = '', domain = ''] = rawDestination.split('@');
    const prefix = local.slice(0, 2);
    return `${prefix}***@${domain}`;
  }
  const suffix = rawDestination.slice(-4);
  return `******${suffix}`;
}

export interface RequestVerificationOutcome {
  readonly accepted: true;
  readonly challengeId: string;
  readonly expiresInSeconds: number;
  readonly resendCooldownSeconds: number;
  readonly maxAttempts: number;
  readonly message: string;
}

/**
 * Initiates a patient OTP verification challenge with anti-enumeration safeguards,
 * fail-closed provider checks, resend cooldowns, and destination resolution strictly
 * from persisted patient contact records (never client-redirected destinations).
 */
export async function requestPatientVerificationChallenge(
  input: {
    readonly referenceCode: string;
    readonly channel: VerificationChannel;
    readonly locale: Locale;
    readonly verificationEnabled: boolean;
    readonly otpHmacSecret: string | undefined;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  deps: {
    readonly uow: UnitOfWorkManager;
    readonly providers: NotificationProviderRegistry;
  },
): Promise<RequestVerificationOutcome> {
  if (!input.verificationEnabled) {
    throw new DomainError({
      code: 'NOTIFICATION_PROVIDER_UNAVAILABLE',
      correlationId: input.correlationId,
      internalMessage: 'Patient verification workflow is disabled by operational feature flag.',
    });
  }

  const adapter = deps.providers.getVerificationAdapter(input.channel);
  if (
    !adapter ||
    !adapter.capability.isConfigured ||
    !adapter.capability.isApprovedForUse ||
    !adapter.sendVerificationOtp
  ) {
    throw new DomainError({
      code: 'NOTIFICATION_PROVIDER_UNAVAILABLE',
      correlationId: input.correlationId,
      internalMessage: `Verification provider unavailable for channel ${input.channel}.`,
    });
  }

  if (!input.otpHmacSecret || input.otpHmacSecret.length < 32) {
    throw new DomainError({
      code: 'NOTIFICATION_PROVIDER_UNAVAILABLE',
      correlationId: input.correlationId,
      internalMessage: 'Verification HMAC secret is not configured.',
    });
  }

  const now = (input.clock ?? systemClock).now();
  const genericMessage =
    input.locale === 'te'
      ? 'సరిపోయే అపాయింట్‌మెంట్ వివరాలు ఉండి, ఎంపిక చేసిన ఛానల్ అందుబాటులో ఉంటే ధృవీకరణ కోడ్ పంపబడుతుంది.'
      : 'If an eligible appointment matches this reference and the selected delivery channel is available, verification instructions have been sent.';

  const dispatchTarget = await deps.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const appointment = await repos.appointments.findByReferenceCode(
        input.referenceCode,
      );
      if (!appointment) {
        return null;
      }

      const patient = await repos.patients.findById(appointment.patientId);
      if (!patient || patient.anonymizedAt) {
        return null;
      }

      const resolvedDestination =
        input.channel === 'email' ? patient.email : patient.phoneE164;
      if (!resolvedDestination) {
        return null;
      }

      const latest = await repos.verificationChallenges.findLatestForAppointment(
        appointment.id,
        'status_lookup',
      );
      if (latest) {
        const secondsSinceLast =
          (now.getTime() - latest.createdAt.getTime()) / 1000;
        if (secondsSinceLast < OTP_SECURITY_POLICY.resendCooldownSeconds) {
          throw new DomainError({
            code: 'RATE_LIMIT_EXCEEDED',
            correlationId: input.correlationId,
            internalMessage: 'Verification resend cooldown interval active.',
          });
        }
      }

      await repos.verificationChallenges.revokePendingForAppointment(
        appointment.id,
        'status_lookup',
        now,
      );

      const otpCode = generateSecureSixDigitOtp();
      const codeDigest = await computeOtpHmacDigest({
        secret: input.otpHmacSecret!,
        appointmentId: appointment.id,
        purpose: 'status_lookup',
        otpCode,
      });

      const expiresAt = new Date(
        now.getTime() + OTP_SECURITY_POLICY.expirySeconds * 1000,
      );

      const challenge = await repos.verificationChallenges.create({
        appointmentId: appointment.id,
        purpose: 'status_lookup',
        channel: input.channel,
        protectedDestination: maskProtectedDestination(
          input.channel,
          resolvedDestination,
        ),
        codeDigest,
        maxAttempts: OTP_SECURITY_POLICY.maxVerificationAttempts,
        deliveryState: 'NOT_SENT',
        correlationId: input.correlationId,
        expiresAt,
      });

      await repos.auditEvents.append({
        actorType: 'patient',
        actorId: null,
        action: 'appointment_verification.challenge_created',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          challengeId: challenge.id,
          channel: input.channel,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return {
        challengeId: challenge.id,
        otpCode,
        destination: resolvedDestination,
        appointmentReference: appointment.referenceCode,
      };
    },
  );

  // Non-enumerating return when appointment/destination does not match (opaque decoy UUID)
  if (!dispatchTarget) {
    return {
      accepted: true,
      challengeId: crypto.randomUUID(),
      expiresInSeconds: OTP_SECURITY_POLICY.expirySeconds,
      resendCooldownSeconds: OTP_SECURITY_POLICY.resendCooldownSeconds,
      maxAttempts: OTP_SECURITY_POLICY.maxVerificationAttempts,
      message: genericMessage,
    };
  }

  const deliveryResult = await adapter.sendVerificationOtp({
    channel: input.channel,
    destination: dispatchTarget.destination,
    otpCode: dispatchTarget.otpCode,
    expiresMinutes: OTP_SECURITY_POLICY.expirySeconds / 60,
    locale: input.locale,
    appointmentReference: dispatchTarget.appointmentReference,
    correlationId: input.correlationId,
  });

  if (!deliveryResult.delivered) {
    throw new DomainError({
      code: 'NOTIFICATION_PROVIDER_UNAVAILABLE',
      correlationId: input.correlationId,
      internalMessage: `OTP delivery provider returned ${deliveryResult.deliveryState}.`,
    });
  }

  return {
    accepted: true,
    challengeId: dispatchTarget.challengeId,
    expiresInSeconds: OTP_SECURITY_POLICY.expirySeconds,
    resendCooldownSeconds: OTP_SECURITY_POLICY.resendCooldownSeconds,
    maxAttempts: OTP_SECURITY_POLICY.maxVerificationAttempts,
    message: genericMessage,
  };
}

export interface ConfirmVerificationOutcome {
  readonly verified: true;
  readonly referenceCode: string;
  readonly rawSessionToken: string;
  readonly sessionExpiresAtIso: string;
}

/**
 * Confirms a 6-digit OTP atomically, enforcing single-use consumption, attempt limits,
 * and appointment scoping, and mints an HTTP-only opaque patient session token.
 */
export async function confirmPatientVerificationChallenge(
  input: {
    readonly challengeId: string;
    readonly referenceCode: string;
    readonly otpCode: string;
    readonly otpHmacSecret: string | undefined;
    readonly verificationEnabled: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<ConfirmVerificationOutcome> {
  if (!input.verificationEnabled || !input.otpHmacSecret) {
    throw new DomainError({
      code: 'NOTIFICATION_PROVIDER_UNAVAILABLE',
      correlationId: input.correlationId,
      internalMessage: 'Patient verification confirmation disabled or unconfigured.',
    });
  }

  const now = (input.clock ?? systemClock).now();

  const txResult = await uow.inTransaction<
    | { readonly valid: true; readonly outcome: ConfirmVerificationOutcome }
    | { readonly valid: false }
  >(
    { correlationId: input.correlationId },
    async (repos) => {
      const challenge = await repos.verificationChallenges.findById(input.challengeId);
      if (!challenge) {
        throw new DomainError({
          code: 'VERIFICATION_REQUIRED',
          correlationId: input.correlationId,
          internalMessage: 'Verification challenge not found.',
        });
      }

      const appointment = await repos.appointments.findById(challenge.appointmentId);
      if (!appointment || appointment.referenceCode !== input.referenceCode) {
        throw new DomainError({
          code: 'ACCESS_DENIED',
          correlationId: input.correlationId,
          internalMessage: 'Challenge does not belong to supplied appointment reference.',
        });
      }

      if (
        challenge.challengeStatus !== 'PENDING' ||
        challenge.consumedAt !== null ||
        challenge.revokedAt !== null ||
        challenge.expiresAt <= now ||
        challenge.attemptCount >= challenge.maxAttempts
      ) {
        throw new DomainError({
          code: 'VERIFICATION_REQUIRED',
          correlationId: input.correlationId,
          internalMessage: `Challenge unavailable (${challenge.challengeStatus}).`,
        });
      }

      const validOtp = await verifyOtpHmacDigestConstantTime({
        secret: input.otpHmacSecret!,
        appointmentId: appointment.id,
        purpose: challenge.purpose,
        candidateOtpCode: input.otpCode,
        expectedDigestHex: challenge.codeDigest,
      });

      if (!validOtp) {
        await repos.verificationChallenges.incrementAttemptOrLock({
          challengeId: challenge.id,
          now,
        });

        await repos.auditEvents.append({
          actorType: 'patient',
          actorId: null,
          action: 'appointment_verification.attempt_failed',
          resourceType: 'appointment',
          resourceId: appointment.id,
          correlationId: input.correlationId,
          sanitizedChangeMetadata: {
            challengeId: challenge.id,
            attemptNumber: challenge.attemptCount + 1,
          },
          outcome: 'denied',
          ipHash: input.ipHash ?? null,
        });

        // Commit failed attempt increment / lockout before throwing to caller.
        return { valid: false };
      }

      const consumed = await repos.verificationChallenges.markVerifiedAndConsume({
        challengeId: challenge.id,
        now,
      });

      if (!consumed) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          correlationId: input.correlationId,
          internalMessage: 'Challenge was already consumed or locked concurrently.',
        });
      }

      const rawSessionToken = generateOpaqueAccessToken();
      const tokenHash = await hashOpaqueToken(rawSessionToken);
      const expiresAt = new Date(
        now.getTime() + OTP_SECURITY_POLICY.patientSessionTtlSeconds * 1000,
      );

      const session = await repos.patientAccessSessions.create({
        appointmentId: appointment.id,
        challengeId: challenge.id,
        tokenHash,
        permittedOperations: [
          'status:read',
          'cancellation:request',
          'reschedule:request',
          'reschedule:respond',
        ],
        expiresAt,
      });

      await repos.auditEvents.append({
        actorType: 'patient',
        actorId: null,
        action: 'appointment_verification.session_issued',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          challengeId: challenge.id,
          sessionId: session.id,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return {
        valid: true,
        outcome: {
          verified: true,
          referenceCode: appointment.referenceCode,
          rawSessionToken,
          sessionExpiresAtIso: expiresAt.toISOString(),
        },
      };
    },
  );

  if (!txResult.valid) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Verification code did not match.',
    });
  }

  return txResult.outcome;
}

export interface PatientAppointmentStatusResponseDTO {
  readonly referenceCode: string;
  readonly status: AppointmentLifecycleStatus;
  readonly statusTranslationKey: string;
  readonly statusHeadline: string;
  readonly specialitySlug: string;
  readonly specialityName: string;
  readonly requestedConsultantDisplayName: string | null;
  readonly confirmedConsultantDisplayName: string | null;
  readonly consultationType: ConsultationTypeCode;
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  readonly confirmedDateIso: string | null;
  readonly confirmedStartAtIso: string | null;
  readonly confirmedEndAtIso: string | null;
  readonly statusHistory: ReadonlyArray<{
    readonly status: AppointmentLifecycleStatus;
    readonly occurredAtIso: string;
    readonly message: string;
  }>;
  readonly pendingRescheduleProposal: {
    readonly proposalId: string;
    readonly proposedConsultantDisplayName: string | null;
    readonly proposedDate: string;
    readonly proposedSession: 'morning' | 'evening';
    readonly proposedStartAtIso: string;
    readonly proposedEndAtIso: string;
    readonly expiresAtIso: string;
    readonly expectedAppointmentVersion: number;
  } | null;
  readonly pendingChangeRequests: ReadonlyArray<{
    readonly requestId: string;
    readonly requestType: 'CANCELLATION_REQUEST' | 'RESCHEDULE_REQUEST';
    readonly status: string;
    readonly requestedAlternativeDate: string | null;
    readonly requestedAlternativeSession: ConsultationSessionPreference | null;
    readonly createdAtIso: string;
  }>;
  readonly changeRequests: ReadonlyArray<{
    readonly requestId: string;
    readonly requestType: 'CANCELLATION_REQUEST' | 'RESCHEDULE_REQUEST';
    readonly status: string;
    readonly requestedAlternativeDate: string | null;
    readonly requestedAlternativeSession: ConsultationSessionPreference | null;
    readonly createdAtIso: string;
  }>;
  readonly managementEligibility: {
    readonly canRequestCancellation: boolean;
    readonly cancellationEffect: 'immediate' | 'review_required' | 'unavailable';
    readonly canRequestReschedule: boolean;
    readonly canRespondToRescheduleProposal: boolean;
  };
  readonly nextStepGuidance: string;
}

/**
 * Returns strict non-sensitive appointment status scoped cleanly to a verified
 * patient access session. Conceals internal notes, staff identities, and audit metadata.
 */
export async function getVerifiedPatientAppointmentStatus(
  input: {
    readonly appointmentId: string;
    readonly locale: Locale;
    readonly statusLookupEnabled: boolean;
    readonly reschedulingEnabled?: boolean;
    readonly immediateCancellationApproved?: boolean;
    readonly clock?: Clock;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<PatientAppointmentStatusResponseDTO> {
  if (!input.statusLookupEnabled) {
    throw new DomainError({
      code: 'NOTIFICATION_PROVIDER_UNAVAILABLE',
      correlationId: input.correlationId,
      internalMessage: 'Patient appointment status lookup is disabled by operational feature flag.',
    });
  }

  const now = (input.clock ?? systemClock).now();
  const repos = uow.getReadRepositories();
  const appointment = await repos.appointments.findById(input.appointmentId);
  if (!appointment) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: 'Appointment record not found for verified session.',
    });
  }

  const [
    speciality,
    reqConsultant,
    assignedConsultant,
    pendingProposal,
    changeRequestsRaw,
    statusHistoryRaw,
  ] = await Promise.all([
    repos.specialities.findById(appointment.specialityId),
    appointment.requestedConsultantId
      ? repos.consultants.findById(appointment.requestedConsultantId)
      : Promise.resolve(null),
    appointment.assignedConsultantId
      ? repos.consultants.findById(appointment.assignedConsultantId)
      : Promise.resolve(null),
    repos.rescheduleProposals.findLatestPendingByAppointment(appointment.id),
    repos.changeRequests.listByAppointmentId(appointment.id),
    repos.statusHistory.listByAppointmentId(appointment.id),
  ]);

  if (!speciality) {
    throw new DomainError({
      code: 'INTERNAL_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Speciality missing for appointment status projection.',
    });
  }

  const activeProposal =
    pendingProposal && pendingProposal.expiresAt > now ? pendingProposal : null;
  const proposedConsultant = activeProposal
    ? await repos.consultants.findById(activeProposal.proposedConsultantId)
    : null;

  const formatPublicConsultantName = (
    c: typeof reqConsultant,
  ): string | null => {
    if (
      !c ||
      c.publicationStatus !== 'published' ||
      c.verificationStatus !== 'verified'
    ) {
      return null;
    }
    return c.approvedTitle ? `${c.approvedTitle} ${c.fullName}` : c.fullName;
  };

  const presentation = PATIENT_STATUS_PRESENTATION[appointment.status];
  const sanitizedChangeRequests = changeRequestsRaw.map((r) => ({
    requestId: r.id,
    requestType: r.requestType,
    status: r.status,
    requestedAlternativeDate: r.requestedAlternativeDate,
    requestedAlternativeSession: r.requestedAlternativeSession,
    createdAtIso: r.createdAt.toISOString(),
  }));
  const pendingChangeRequests = sanitizedChangeRequests.filter(
    (r) => r.status === 'PENDING',
  );

  const isTerminalOrCheckedIn =
    isTerminalAppointmentStatus(appointment.status) || appointment.status === 'CHECKED_IN';
  const hasPendingCancellation = pendingChangeRequests.some(
    (r) => r.requestType === 'CANCELLATION_REQUEST',
  );
  const hasPendingReschedule = pendingChangeRequests.some(
    (r) => r.requestType === 'RESCHEDULE_REQUEST',
  );

  const cancellationEffect: 'immediate' | 'review_required' | 'unavailable' =
    isTerminalOrCheckedIn
      ? 'unavailable'
      : appointment.status !== 'CONFIRMED' &&
          Boolean(input.immediateCancellationApproved)
        ? 'immediate'
        : 'review_required';

  return {
    referenceCode: appointment.referenceCode,
    status: appointment.status,
    statusTranslationKey: presentation.translationKey,
    statusHeadline: presentation.headline[input.locale],
    specialitySlug: speciality.slug,
    specialityName: speciality.name[input.locale],
    requestedConsultantDisplayName: formatPublicConsultantName(reqConsultant),
    confirmedConsultantDisplayName: formatPublicConsultantName(assignedConsultant),
    consultationType: appointment.consultationType,
    preferredDate: appointment.preferredDate,
    preferredSession: appointment.preferredSession,
    confirmedDateIso: appointment.confirmedStartAt
      ? toHospitalIsoDate(appointment.confirmedStartAt)
      : null,
    confirmedStartAtIso: appointment.confirmedStartAt
      ? appointment.confirmedStartAt.toISOString()
      : null,
    confirmedEndAtIso: appointment.confirmedEndAt
      ? appointment.confirmedEndAt.toISOString()
      : null,
    statusHistory: statusHistoryRaw.map((entry) => ({
      status: entry.newStatus,
      occurredAtIso: entry.createdAt.toISOString(),
      message:
        entry.patientFacingMessage?.[input.locale] ??
        PATIENT_STATUS_PRESENTATION[entry.newStatus].headline[input.locale],
    })),
    pendingRescheduleProposal: activeProposal
      ? {
          proposalId: activeProposal.id,
          proposedConsultantDisplayName:
            formatPublicConsultantName(proposedConsultant),
          proposedDate: activeProposal.proposedDate,
          proposedSession: activeProposal.proposedSession,
          proposedStartAtIso: activeProposal.proposedStartAt.toISOString(),
          proposedEndAtIso: activeProposal.proposedEndAt.toISOString(),
          expiresAtIso: activeProposal.expiresAt.toISOString(),
          expectedAppointmentVersion: appointment.version,
        }
      : null,
    pendingChangeRequests,
    changeRequests: sanitizedChangeRequests,
    managementEligibility: {
      canRequestCancellation: !isTerminalOrCheckedIn && !hasPendingCancellation,
      cancellationEffect,
      canRequestReschedule:
        Boolean(input.reschedulingEnabled) &&
        !isTerminalOrCheckedIn &&
        !hasPendingReschedule,
      canRespondToRescheduleProposal:
        Boolean(input.reschedulingEnabled) &&
        appointment.status === 'RESCHEDULE_PROPOSED' &&
        activeProposal !== null,
    },
    nextStepGuidance:
      appointment.patientFacingMessage?.[input.locale] ??
      presentation.headline[input.locale],
  };
}

/**
 * Revokes ONLY the active patient access session matching the presented session token,
 * leaving any unrelated sessions untouched.
 */
export async function terminatePatientAccessSession(
  input: {
    readonly rawSessionToken: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<{ readonly terminated: true }> {
  if (!input.rawSessionToken || input.rawSessionToken.length < 24) {
    return { terminated: true };
  }

  const tokenHash = await hashOpaqueToken(input.rawSessionToken);
  const now = (input.clock ?? systemClock).now();

  await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const existing = await repos.patientAccessSessions.findValidByTokenHash(
        tokenHash,
        now,
      );
      const revoked = await repos.patientAccessSessions.revokeByTokenHash(
        tokenHash,
        now,
      );
      if (revoked && existing) {
        await repos.auditEvents.append({
          actorType: 'patient',
          actorId: null,
          action: 'appointment_verification.session_terminated',
          resourceType: 'appointment',
          resourceId: existing.appointmentId,
          correlationId: input.correlationId,
          sanitizedChangeMetadata: { sessionId: existing.id },
          outcome: 'success',
          ipHash: input.ipHash ?? null,
        });
      }
    },
  );

  return { terminated: true };
}
