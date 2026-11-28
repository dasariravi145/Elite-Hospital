import 'server-only';
import {
  hasBlockingDuplicateRequest,
  validateBookingEligibilityRules,
} from '@/domain/appointments/business-rules';
import { toPublicAppointmentDTO } from '@/domain/appointments/dto-mappers';
import { generateAppointmentReference } from '@/domain/appointments/reference-generator';
import { computeIdempotencyRequestFingerprint } from '@/domain/appointments/security';
import { APPOINTMENT_STATUS_DISPLAY } from '@/domain/appointments/state-machine';
import type {
  PatientContactEntity,
  PublicAppointmentDTO,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock, toHospitalIsoDate } from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import {
  type AppointmentBookingServiceInput,
  appointmentBookingServiceInputSchema,
} from '@/validation/appointment';

export interface CreateAppointmentRequestContext {
  readonly correlationId: string;
  readonly hospitalKey?: string;
  readonly ipHash?: string | null;
  readonly clock?: Clock;
  readonly randomBytesFn?: (size: number) => Uint8Array;
  readonly staffActor?: {
    readonly actorType: 'reception_staff' | 'administrator';
    readonly staffId: string;
  };
  readonly allowWhenPublicRequestsPaused?: boolean;
}

function normalizeNameForComparison(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

function selectMatchingPatientRecord(
  candidates: ReadonlyArray<PatientContactEntity>,
  input: AppointmentBookingServiceInput,
): PatientContactEntity | null {
  const normalizedTarget = normalizeNameForComparison(input.patientFullName);
  const normalizedEmail = (input.patientEmail ?? '').trim().toLowerCase();

  return (
    candidates.find((patient) => {
      if (patient.anonymizedAt) {
        return false;
      }
      if (normalizeNameForComparison(patient.fullName) !== normalizedTarget) {
        return false;
      }
      if (normalizedEmail && (patient.email ?? '').toLowerCase() !== normalizedEmail) {
        return false;
      }
      if (patient.isRepresentedPatient !== input.isRepresentedPatient) {
        return false;
      }
      return true;
    }) ?? null
  );
}

/**
 * Coordinates transactional appointment request creation across all 15 domain steps:
 * validation -> booking rules -> idempotency -> family-safe patient resolution ->
 * CSPRNG EH reference -> appointment persistence -> privacy record -> status history ->
 * audit log -> outbox enqueue -> atomic commit before DTO return.
 */
export async function createAppointmentRequest(
  rawInput: unknown,
  uow: UnitOfWorkManager,
  context: CreateAppointmentRequestContext,
): Promise<PublicAppointmentDTO> {
  const parsed = appointmentBookingServiceInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: context.correlationId,
      internalMessage: `Appointment request validation failed: ${parsed.error.issues[0]?.message ?? 'invalid payload'}`,
    });
  }

  const input = parsed.data;
  const clock = context.clock ?? systemClock;
  const hospitalKey = context.hospitalKey ?? 'elite-hospital-tirupati';
  const emailOrNull = input.patientEmail ? input.patientEmail : null;

  const fingerprint = await computeIdempotencyRequestFingerprint({
    specialitySlug: input.specialitySlug,
    requestedConsultantId: input.requestedConsultantId ?? null,
    consultationType: input.consultationType,
    preferredDate: input.preferredDate,
    preferredSession: input.preferredSession,
    patientFullName: normalizeNameForComparison(input.patientFullName),
    patientPhone: input.patientPhone,
    representativeName: input.representativeName
      ? normalizeNameForComparison(input.representativeName)
      : null,
  });

  return uow.inTransaction(
    {
      correlationId: context.correlationId,
      isolationLevel: 'read committed',
      isIdempotent: true,
    },
    async (repos) => {
      // 1–5. Hospital config, approved privacy policy, speciality, optional consultant, closures & schedules
      const settings = await repos.hospitalSettings.getByHospitalKey(hospitalKey);
      if (!settings) {
        throw new DomainError({
          code: 'APPOINTMENT_REQUESTS_DISABLED',
          correlationId: context.correlationId,
          internalMessage: `Hospital settings missing for key "${hospitalKey}".`,
        });
      }

      const [privacyVersion, speciality, consultant, closures] = await Promise.all([
        repos.legalVersions.findByTypeAndVersion(
          'privacy-policy',
          input.privacyPolicyVersionTag,
        ),
        repos.specialities.findBySlug(input.specialitySlug),
        input.requestedConsultantId
          ? repos.consultants.findById(input.requestedConsultantId)
          : Promise.resolve(null),
        repos.hospitalClosures.findApprovedForDate(input.preferredDate),
      ]);

      const [schedules, exceptions, activeSessionCount] = consultant
        ? await Promise.all([
            repos.consultantSchedules.findApprovedByConsultant(consultant.id),
            repos.scheduleExceptions.findApprovedForConsultantAndDate(
              consultant.id,
              input.preferredDate,
            ),
            input.preferredSession === 'ANY_APPROVED_SESSION'
              ? Promise.resolve(0)
              : repos.allocations.countActiveForConsultantSession(
                  consultant.id,
                  input.preferredDate,
                  input.preferredSession === 'MORNING' ? 'morning' : 'evening',
                ),
          ])
        : [[], [], 0];

      validateBookingEligibilityRules({
        settings:
          context.allowWhenPublicRequestsPaused && context.staffActor
            ? { ...settings, appointmentRequestsEnabled: true }
            : settings,
        privacyVersion,
        privacyAcknowledged: input.privacyAcknowledged,
        speciality,
        consultant,
        requestedConsultantId: input.requestedConsultantId ?? null,
        consultationType: input.consultationType,
        preferredDate: input.preferredDate,
        preferredSession: input.preferredSession,
        closures,
        schedules,
        exceptions,
        activeAllocationCountForSession: activeSessionCount,
        clock,
        correlationId: context.correlationId,
      });

      if (!speciality || !privacyVersion) {
        throw new DomainError({
          code: 'INTERNAL_ERROR',
          correlationId: context.correlationId,
          internalMessage: 'Validated domain prerequisites missing.',
        });
      }

      // 6. Acquire scoped idempotency record
      const now = clock.now();
      const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const acquisition = await repos.idempotency.tryAcquire({
        operationScope: 'create_appointment_request',
        idempotencyKey: input.idempotencyKey,
        requestFingerprint: fingerprint,
        expiresAt,
      });

      if (!acquisition.acquired && acquisition.existing) {
        if (acquisition.existing.requestFingerprint !== fingerprint) {
          throw new DomainError({
            code: 'IDEMPOTENCY_CONFLICT',
            correlationId: context.correlationId,
            internalMessage: 'Idempotency key reused with a different appointment payload.',
          });
        }

        if (
          acquisition.existing.processingStatus === 'COMPLETED' &&
          acquisition.existing.appointmentId
        ) {
          const existingAppointment = await repos.appointments.findById(
            acquisition.existing.appointmentId,
          );
          if (existingAppointment) {
            return toPublicAppointmentDTO({
              appointment: existingAppointment,
              speciality,
              consultant,
              locale: input.preferredLanguage,
            });
          }
        }

        if (acquisition.existing.processingStatus === 'IN_PROGRESS') {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            correlationId: context.correlationId,
            internalMessage: 'Appointment submission is already being processed for this idempotency key.',
          });
        }
      }

      // 7. Resolve or create minimal patient contact record WITHOUT auto-merging family members
      const phoneCandidates = await repos.patients.findByPhoneE164(input.patientPhone);
      const matchedPatient = selectMatchingPatientRecord(phoneCandidates, input);

      let patient: PatientContactEntity;
      if (matchedPatient) {
        const existingAppointments = await repos.appointments.listByPatientId(
          matchedPatient.id,
          { limit: 25, offset: 0 },
        );
        if (
          hasBlockingDuplicateRequest({
            existingPatientAppointments: existingAppointments,
            patientId: matchedPatient.id,
            specialityId: speciality.id,
            requestedConsultantId: consultant?.id ?? null,
            preferredDate: input.preferredDate,
            preferredSession: input.preferredSession,
            duplicateCooldownMinutes: settings.bookingConfiguration.duplicateCooldownMinutes,
            clock,
          })
        ) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            correlationId: context.correlationId,
            internalMessage: 'Duplicate active appointment request detected for the same patient within cooldown.',
          });
        }
        patient = matchedPatient;
      } else {
        patient = await repos.patients.create({
          fullName: input.patientFullName,
          phoneE164: input.patientPhone,
          phoneLast4: input.patientPhone.slice(-4),
          email: emailOrNull,
          preferredLanguage: input.preferredLanguage,
          isRepresentedPatient: input.isRepresentedPatient,
          representativeName: input.representativeName ?? null,
          representativeRelationship: input.representativeRelationship ?? null,
        });
      }

      // 8–10. Privacy acknowledgement, communication preferences, and opaque appointment reference
      const acknowledgement = await repos.privacyAcknowledgements.record({
        patientId: patient.id,
        enquiryReferenceId: null,
        legalDocumentVersionId: privacyVersion.id,
        processingPurpose: 'appointment_request',
        acknowledgementType: 'notice_acknowledgement',
        consentState: 'ACKNOWLEDGED',
        language: input.preferredLanguage,
      });

      await repos.communicationPreferences.upsertForPatient({
        patientId: patient.id,
        allowPhoneCalls: input.communicationPreferences.allowPhoneCalls,
        allowSms: input.communicationPreferences.allowSms,
        allowEmail: input.communicationPreferences.allowEmail,
        allowWhatsappTransactional:
          input.communicationPreferences.allowWhatsappTransactional,
        allowMarketingCommunications:
          input.communicationPreferences.allowMarketingCommunications,
        preferredLanguage: input.preferredLanguage,
        consentVersion: privacyVersion.versionTag,
      });

      const localToday = toHospitalIsoDate(now);
      let referenceCode = generateAppointmentReference(
        localToday,
        context.randomBytesFn,
      );
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const collision = await repos.appointments.findByReferenceCode(referenceCode);
        if (!collision) {
          break;
        }
        referenceCode = generateAppointmentReference(localToday, context.randomBytesFn);
        if (attempt === 4) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            correlationId: context.correlationId,
            internalMessage: 'Bounded appointment reference collision limit exceeded.',
          });
        }
      }

      const defaultMsg = APPOINTMENT_STATUS_DISPLAY.REQUESTED.defaultPatientMessage;
      const createdAppointment = await repos.appointments.create({
        referenceCode,
        patientId: patient.id,
        specialityId: speciality.id,
        requestedConsultantId: consultant?.id ?? null,
        assignedConsultantId: null, // Never auto-assigned or auto-confirmed at request time
        consultationType: input.consultationType,
        requestSource: input.requestSource,
        preferredDate: input.preferredDate,
        preferredSession: input.preferredSession,
        status: 'REQUESTED',
        privacyAcknowledgementId: acknowledgement.id,
        patientFacingMessage: defaultMsg,
        preferredLanguage: input.preferredLanguage,
        createdAt: now,
      });

      const actorType = context.staffActor?.actorType ?? 'patient';
      const actorId = context.staffActor?.staffId ?? null;

      // 11–13. Immutable status history, redacted audit log, and transactional outbox event
      await repos.statusHistory.append({
        appointmentId: createdAppointment.id,
        previousStatus: null,
        newStatus: 'REQUESTED',
        actorType,
        actorId,
        reasonCode: context.staffActor
          ? 'reception_assisted_request_submitted'
          : 'initial_request_submitted',
        patientFacingMessage: defaultMsg,
        correlationId: context.correlationId,
      });

      await repos.auditEvents.append({
        actorType,
        actorId,
        action: context.staffActor
          ? 'appointment.assisted_requested'
          : 'appointment.requested',
        resourceType: 'appointment',
        resourceId: createdAppointment.id,
        correlationId: context.correlationId,
        sanitizedChangeMetadata: {
          referenceCode: createdAppointment.referenceCode,
          specialitySlug: speciality.slug,
          requestSource: createdAppointment.requestSource,
          preferredDate: createdAppointment.preferredDate,
          preferredSession: createdAppointment.preferredSession,
          hasConsultantPreference: Boolean(consultant),
        },
        outcome: 'success',
        ipHash: context.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `AppointmentRequested:${createdAppointment.id}:v1`,
        eventType: 'AppointmentRequested',
        aggregateType: 'appointment',
        aggregateId: createdAppointment.id,
        channel: 'internal_desk',
        payload: {
          appointmentId: createdAppointment.id,
          referenceCode: createdAppointment.referenceCode,
          specialitySlug: speciality.slug,
          preferredDate: createdAppointment.preferredDate,
          preferredSession: createdAppointment.preferredSession,
          preferredLanguage: input.preferredLanguage,
        },
        correlationId: context.correlationId,
      });

      if (acquisition.existing) {
        await repos.idempotency.markCompleted(
          acquisition.existing.id,
          createdAppointment.id,
        );
      }

      // 14–15. Commits cleanly when transaction callback resolves
      return toPublicAppointmentDTO({
        appointment: createdAppointment,
        speciality,
        consultant,
        locale: input.preferredLanguage,
      });
    },
  );
}
