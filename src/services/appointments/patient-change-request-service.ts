import 'server-only';
import {
  evaluateAvailabilityState,
} from '@/domain/appointments/business-rules';
import {
  APPOINTMENT_STATUS_DISPLAY,
  assertValidAppointmentTransition,
  isTerminalAppointmentStatus,
} from '@/domain/appointments/state-machine';
import type {
  AppointmentLifecycleStatus,
  ConsultationSessionPreference,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import {
  type Clock,
  isPastHospitalDate,
  isValidIsoCalendarDate,
  isWithinHospitalBookingWindow,
  systemClock,
} from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { Locale } from '@/types/i18n';

export interface CancellationRequestOutcome {
  readonly resolution: 'CANCELLED_IMMEDIATELY' | 'REVIEW_REQUIRED';
  readonly referenceCode: string;
  readonly appointmentStatus: AppointmentLifecycleStatus;
  readonly changeRequestId: string | null;
  readonly message: string;
}

/**
 * Processes patient cancellation requests securely.
 * Distinguishes immediate self-service cancellation (only when explicitly approved by
 * hospital policy for eligible unconfirmed stages) from persisted cancellation requests
 * awaiting reception confirmation (without falsely marking CONFIRMED bookings cancelled).
 */
export async function submitPatientCancellationRequest(
  input: {
    readonly appointmentId: string;
    readonly idempotencyKey?: string;
    readonly reasonCategory: string;
    readonly locale: Locale;
    readonly immediateUnconfirmedCancelApproved: boolean;
    readonly immediateConfirmedCancelApproved: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<CancellationRequestOutcome> {
  const now = (input.clock ?? systemClock).now();

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const appointment = await repos.appointments.findById(input.appointmentId);
      if (!appointment) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: `Appointment ${input.appointmentId} not found.`,
        });
      }

      if (isTerminalAppointmentStatus(appointment.status)) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: `Cannot submit cancellation request in terminal status ${appointment.status}.`,
        });
      }

      if (input.idempotencyKey) {
        const existingByKey = await repos.changeRequests.findByIdempotencyKey(
          appointment.id,
          input.idempotencyKey,
        );
        if (existingByKey) {
          return {
            resolution:
              appointment.status === 'CANCELLED'
                ? 'CANCELLED_IMMEDIATELY'
                : 'REVIEW_REQUIRED',
            referenceCode: appointment.referenceCode,
            appointmentStatus: appointment.status,
            changeRequestId: existingByKey.id,
            message:
              input.locale === 'te'
                ? 'మీ రద్దు అభ్యర్థన ఇప్పటికే నమోదు చేయబడింది.'
                : 'Your cancellation request is already recorded.',
          };
        }
      }

      const isConfirmedStage =
        appointment.status === 'CONFIRMED' || appointment.status === 'CHECKED_IN';
      const canCancelImmediately = isConfirmedStage
        ? input.immediateConfirmedCancelApproved && appointment.status === 'CONFIRMED'
        : input.immediateUnconfirmedCancelApproved;

      if (canCancelImmediately) {
        assertValidAppointmentTransition(appointment.status, 'CANCELLED', {
          correlationId: input.correlationId,
        });

        const activeAllocation = await repos.allocations.findActiveByAppointmentId(
          appointment.id,
        );
        if (activeAllocation) {
          await repos.allocations.releaseActiveAllocation(
            appointment.id,
            now,
            activeAllocation.version,
          );
        }

        const cancelMsg = APPOINTMENT_STATUS_DISPLAY.CANCELLED.defaultPatientMessage;
        const updated = await repos.appointments.updateWithOptimisticLock({
          appointmentId: appointment.id,
          expectedVersion: appointment.version,
          patch: {
            status: 'CANCELLED',
            cancelledAt: now,
            patientFacingMessage: cancelMsg,
          },
        });

        await repos.statusHistory.append({
          appointmentId: appointment.id,
          previousStatus: appointment.status,
          newStatus: 'CANCELLED',
          actorType: 'patient',
          actorId: null,
          reasonCode: `patient_self_cancel:${input.reasonCategory}`,
          patientFacingMessage: cancelMsg,
          correlationId: input.correlationId,
        });

        await repos.patientAccessSessions.revokeActiveForAppointment(
          appointment.id,
          now,
        );
        await repos.accessTokens.revokeActiveForAppointment(appointment.id, now);

        await repos.auditEvents.append({
          actorType: 'patient',
          actorId: null,
          action: 'appointment.cancelled_self_service',
          resourceType: 'appointment',
          resourceId: appointment.id,
          correlationId: input.correlationId,
          sanitizedChangeMetadata: {
            previousStatus: appointment.status,
            newStatus: 'CANCELLED',
            releasedAllocation: Boolean(activeAllocation),
          },
          outcome: 'success',
          ipHash: input.ipHash ?? null,
        });

        await repos.outbox.enqueue({
          idempotencyKey: `AppointmentCancelled:${appointment.id}:v${updated.version}`,
          eventType: 'AppointmentCancelled',
          aggregateType: 'appointment',
          aggregateId: appointment.id,
          channel: 'internal_desk',
          payload: {
            appointmentId: appointment.id,
            referenceCode: appointment.referenceCode,
            preferredLanguage: appointment.preferredLanguage,
          },
          correlationId: input.correlationId,
        });

        return {
          resolution: 'CANCELLED_IMMEDIATELY',
          referenceCode: appointment.referenceCode,
          appointmentStatus: 'CANCELLED',
          changeRequestId: null,
          message:
            input.locale === 'te'
              ? 'మీ అపాయింట్‌మెంట్ రద్దు చేయబడింది.'
              : 'Your appointment request has been cancelled.',
        };
      }

      // Default hospital-safe path: record pending change request WITHOUT falsely setting status CANCELLED
      const existingPending =
        await repos.changeRequests.findPendingByAppointmentAndType(
          appointment.id,
          'CANCELLATION_REQUEST',
        );
      if (existingPending) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          correlationId: input.correlationId,
          internalMessage: 'A pending cancellation request already exists for this appointment.',
        });
      }

      const changeRequest = await repos.changeRequests.create({
        appointmentId: appointment.id,
        requestType: 'CANCELLATION_REQUEST',
        requestedAlternativeDate: null,
        requestedAlternativeSession: null,
        idempotencyKey: input.idempotencyKey ?? null,
      });

      await repos.auditEvents.append({
        actorType: 'patient',
        actorId: null,
        action: 'appointment.cancellation_requested',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          changeRequestId: changeRequest.id,
          currentStatus: appointment.status,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `AppointmentCancellationRequested:${changeRequest.id}`,
        eventType: 'AppointmentCancellationRequested',
        aggregateType: 'appointment',
        aggregateId: appointment.id,
        channel: 'internal_desk',
        payload: {
          appointmentId: appointment.id,
          referenceCode: appointment.referenceCode,
          changeRequestId: changeRequest.id,
        },
        correlationId: input.correlationId,
      });

      return {
        resolution: 'REVIEW_REQUIRED',
        referenceCode: appointment.referenceCode,
        appointmentStatus: appointment.status,
        changeRequestId: changeRequest.id,
        message:
          input.locale === 'te'
            ? 'మీ రద్దు అభ్యర్థన నమోదు చేయబడింది. ఆసుపత్రి రిసెప్షన్ దీనిని సమీక్షిస్తుంది.'
            : 'Your cancellation request has been submitted for hospital reception review.',
      };
    },
  );
}

export interface RescheduleRequestOutcome {
  readonly changeRequestId: string;
  readonly referenceCode: string;
  readonly appointmentStatus: AppointmentLifecycleStatus;
  readonly requestedAlternativeDate: string;
  readonly requestedAlternativeSession: ConsultationSessionPreference;
  readonly message: string;
}

/**
 * Records a patient rescheduling request for hospital review while keeping the
 * existing confirmed appointment and schedule allocations completely intact.
 */
export async function submitPatientRescheduleRequest(
  input: {
    readonly appointmentId: string;
    readonly preferredAlternativeDate: string;
    readonly preferredAlternativeSession: ConsultationSessionPreference;
    readonly idempotencyKey?: string;
    readonly locale: Locale;
    readonly reschedulingEnabled: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<RescheduleRequestOutcome> {
  if (!input.reschedulingEnabled) {
    throw new DomainError({
      code: 'APPOINTMENT_REQUESTS_DISABLED',
      correlationId: input.correlationId,
      internalMessage: 'Patient rescheduling requests are disabled by operational configuration.',
    });
  }

  const clock = input.clock ?? systemClock;
  if (
    !isValidIsoCalendarDate(input.preferredAlternativeDate) ||
    isPastHospitalDate(input.preferredAlternativeDate, clock)
  ) {
    throw new DomainError({
      code: 'INVALID_APPOINTMENT_DATE',
      correlationId: input.correlationId,
      internalMessage: 'Invalid or past alternative rescheduling date.',
    });
  }

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const [settings, appointment, closures] = await Promise.all([
        repos.hospitalSettings.getByHospitalKey('elite-hospital-tirupati'),
        repos.appointments.findById(input.appointmentId),
        repos.hospitalClosures.findApprovedForDate(input.preferredAlternativeDate),
      ]);

      if (!settings) {
        throw new DomainError({
          code: 'APPOINTMENT_REQUESTS_DISABLED',
          correlationId: input.correlationId,
          internalMessage: 'Hospital settings unavailable.',
        });
      }

      if (!appointment) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Appointment not found for rescheduling request.',
        });
      }

      if (
        isTerminalAppointmentStatus(appointment.status) ||
        appointment.status === 'CHECKED_IN'
      ) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: `Rescheduling is not permitted in appointment status ${appointment.status}.`,
        });
      }

      if (
        !isWithinHospitalBookingWindow(
          input.preferredAlternativeDate,
          settings.bookingWindowDays,
          clock,
        )
      ) {
        throw new DomainError({
          code: 'INVALID_APPOINTMENT_DATE',
          correlationId: input.correlationId,
          internalMessage: 'Requested alternative date exceeds hospital booking window.',
        });
      }

      const speciality = await repos.specialities.findById(appointment.specialityId);
      if (!speciality) {
        throw new DomainError({
          code: 'INTERNAL_ERROR',
          correlationId: input.correlationId,
          internalMessage: 'Linked speciality missing.',
        });
      }

      const targetConsultantId =
        appointment.assignedConsultantId ?? appointment.requestedConsultantId;
      const consultant = targetConsultantId
        ? await repos.consultants.findById(targetConsultantId)
        : null;

      const [schedules, exceptions] = consultant
        ? await Promise.all([
            repos.consultantSchedules.findApprovedByConsultant(consultant.id),
            repos.scheduleExceptions.findApprovedForConsultantAndDate(
              consultant.id,
              input.preferredAlternativeDate,
            ),
          ])
        : [[], []];

      const availability = evaluateAvailabilityState({
        settings,
        speciality,
        consultant,
        consultationType: appointment.consultationType,
        preferredDate: input.preferredAlternativeDate,
        preferredSession: input.preferredAlternativeSession,
        closures,
        schedules,
        exceptions,
        clock,
      });

      if (!availability.canAcceptRequest) {
        throw new DomainError({
          code:
            availability.state === 'OPD_CLOSED'
              ? 'INVALID_APPOINTMENT_DATE'
              : 'SCHEDULE_UNAVAILABLE',
          correlationId: input.correlationId,
          internalMessage: availability.reasonSummary,
        });
      }

      if (input.idempotencyKey) {
        const existingByKey = await repos.changeRequests.findByIdempotencyKey(
          appointment.id,
          input.idempotencyKey,
        );
        if (existingByKey) {
          return {
            changeRequestId: existingByKey.id,
            referenceCode: appointment.referenceCode,
            appointmentStatus: appointment.status,
            requestedAlternativeDate: input.preferredAlternativeDate,
            requestedAlternativeSession: input.preferredAlternativeSession,
            message:
              input.locale === 'te'
                ? 'మీ సమయ మార్పు అభ్యర్థన ఇప్పటికే నమోదు చేయబడింది.'
                : 'Your rescheduling request is already submitted for reception review.',
          };
        }
      }

      const existingPending =
        await repos.changeRequests.findPendingByAppointmentAndType(
          appointment.id,
          'RESCHEDULE_REQUEST',
        );
      if (existingPending) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          correlationId: input.correlationId,
          internalMessage: 'Pending reschedule request already exists for this appointment.',
        });
      }

      // Existing appointment & schedule allocation remain untouched until reception approves
      const created = await repos.changeRequests.create({
        appointmentId: appointment.id,
        requestType: 'RESCHEDULE_REQUEST',
        requestedAlternativeDate: input.preferredAlternativeDate,
        requestedAlternativeSession: input.preferredAlternativeSession,
        idempotencyKey: input.idempotencyKey ?? null,
      });

      await repos.auditEvents.append({
        actorType: 'patient',
        actorId: null,
        action: 'appointment.reschedule_requested',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          changeRequestId: created.id,
          requestedAlternativeDate: input.preferredAlternativeDate,
          requestedAlternativeSession: input.preferredAlternativeSession,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `AppointmentRescheduleRequested:${created.id}`,
        eventType: 'AppointmentRescheduleRequested',
        aggregateType: 'appointment',
        aggregateId: appointment.id,
        channel: 'internal_desk',
        payload: {
          appointmentId: appointment.id,
          referenceCode: appointment.referenceCode,
          changeRequestId: created.id,
          requestedAlternativeDate: input.preferredAlternativeDate,
        },
        correlationId: input.correlationId,
      });

      return {
        changeRequestId: created.id,
        referenceCode: appointment.referenceCode,
        appointmentStatus: appointment.status,
        requestedAlternativeDate: input.preferredAlternativeDate,
        requestedAlternativeSession: input.preferredAlternativeSession,
        message:
          input.locale === 'te'
            ? 'మీ ప్రత్యామ్నాయ తేదీ అభ్యర్థన అందింది. ఆసుపత్రి రిసెప్షన్ లభ్యతను నిర్ధారిస్తుంది.'
            : 'Your rescheduling request has been submitted. Reception will review and confirm availability.',
      };
    },
  );
}

export interface RescheduleResponseOutcome {
  readonly proposalId: string;
  readonly decision: 'accept' | 'decline';
  readonly appointmentStatus: AppointmentLifecycleStatus;
  readonly referenceCode: string;
  readonly message: string;
}

/**
 * Resolves a patient's response to a hospital-proposed reschedule.
 * Acceptance validates proposal freshness & capacity under row locking inside a single
 * atomic transaction before confirming and allocating the proposed slot.
 */
export async function respondToRescheduleProposal(
  input: {
    readonly appointmentId: string;
    readonly proposalId: string;
    readonly decision: 'accept' | 'decline';
    readonly expectedAppointmentVersion: number;
    readonly idempotencyKey?: string;
    readonly locale: Locale;
    readonly reschedulingEnabled: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<RescheduleResponseOutcome> {
  if (!input.reschedulingEnabled) {
    throw new DomainError({
      code: 'APPOINTMENT_REQUESTS_DISABLED',
      correlationId: input.correlationId,
      internalMessage: 'Rescheduling response workflow is disabled.',
    });
  }

  const now = (input.clock ?? systemClock).now();

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const [appointment, proposal] = await Promise.all([
        repos.appointments.findById(input.appointmentId),
        repos.rescheduleProposals.findById(input.proposalId),
      ]);

      if (!appointment || !proposal || proposal.appointmentId !== appointment.id) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Matching appointment or reschedule proposal not found.',
        });
      }

      if (appointment.status !== 'RESCHEDULE_PROPOSED') {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: `Appointment status is ${appointment.status}; proposal response not permitted.`,
        });
      }

      if (appointment.version !== input.expectedAppointmentVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          correlationId: input.correlationId,
          internalMessage: 'Stale appointment version for reschedule proposal response.',
        });
      }

      if (proposal.status !== 'PENDING_PATIENT_RESPONSE' || proposal.expiresAt <= now) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          correlationId: input.correlationId,
          internalMessage: `Reschedule proposal is stale or expired (${proposal.status}).`,
        });
      }

      if (input.decision === 'decline') {
        await repos.rescheduleProposals.updateDecisionWithOptimisticLock({
          proposalId: proposal.id,
          expectedVersion: proposal.version,
          nextStatus: 'DECLINED',
          patientRespondedAt: now,
        });

        assertValidAppointmentTransition('RESCHEDULE_PROPOSED', 'UNDER_REVIEW', {
          correlationId: input.correlationId,
        });

        const underReviewMsg =
          APPOINTMENT_STATUS_DISPLAY.UNDER_REVIEW.defaultPatientMessage;
        const updatedAppt = await repos.appointments.updateWithOptimisticLock({
          appointmentId: appointment.id,
          expectedVersion: input.expectedAppointmentVersion,
          patch: {
            status: 'UNDER_REVIEW',
            patientFacingMessage: underReviewMsg,
          },
        });

        await repos.statusHistory.append({
          appointmentId: appointment.id,
          previousStatus: 'RESCHEDULE_PROPOSED',
          newStatus: 'UNDER_REVIEW',
          actorType: 'patient',
          actorId: null,
          reasonCode: 'patient_declined_reschedule_proposal',
          patientFacingMessage: underReviewMsg,
          correlationId: input.correlationId,
        });

        await repos.auditEvents.append({
          actorType: 'patient',
          actorId: null,
          action: 'appointment.reschedule_proposal_declined',
          resourceType: 'appointment',
          resourceId: appointment.id,
          correlationId: input.correlationId,
          sanitizedChangeMetadata: { proposalId: proposal.id },
          outcome: 'success',
          ipHash: input.ipHash ?? null,
        });

        await repos.outbox.enqueue({
          idempotencyKey: `AppointmentRescheduleDeclined:${proposal.id}:v${updatedAppt.version}`,
          eventType: 'AppointmentRescheduleDeclined',
          aggregateType: 'appointment',
          aggregateId: appointment.id,
          channel: 'internal_desk',
          payload: {
            appointmentId: appointment.id,
            referenceCode: appointment.referenceCode,
            proposalId: proposal.id,
          },
          correlationId: input.correlationId,
        });

        return {
          proposalId: proposal.id,
          decision: 'decline',
          appointmentStatus: 'UNDER_REVIEW',
          referenceCode: appointment.referenceCode,
          message:
            input.locale === 'te'
              ? 'సూచించిన సమయాన్ని మీరు తిరస్కరించారు. రిసెప్షన్ మీ అభ్యర్థనను మళ్లీ పరిశీలిస్తుంది.'
              : 'You declined the proposed timing. Hospital reception will review your request.',
        };
      }

      // Patient ACCEPTED proposal: validate capacity & allocate atomically
      assertValidAppointmentTransition('RESCHEDULE_PROPOSED', 'CONFIRMED', {
        rescheduleAcceptedByPatient: true,
        correlationId: input.correlationId,
      });

      const consultant = await repos.consultants.findById(
        proposal.proposedConsultantId,
      );
      if (
        !consultant ||
        !consultant.isActive ||
        consultant.publicationStatus !== 'published' ||
        consultant.verificationStatus !== 'verified'
      ) {
        throw new DomainError({
          code: 'CONSULTANT_NOT_ELIGIBLE',
          correlationId: input.correlationId,
          internalMessage: 'Proposed consultant is no longer verified and active.',
        });
      }

      await repos.consultants.lockConsultantForAllocation(consultant.id);

      const priorAllocation = await repos.allocations.findActiveByAppointmentId(
        appointment.id,
      );
      if (priorAllocation) {
        await repos.allocations.releaseActiveAllocation(
          appointment.id,
          now,
          priorAllocation.version,
        );
      }

      if (proposal.allocationMode === 'exact_slot') {
        const overlap = await repos.allocations.hasOverlappingActiveExactAllocation(
          consultant.id,
          proposal.proposedStartAt,
          proposal.proposedEndAt,
        );
        if (overlap) {
          throw new DomainError({
            code: 'APPOINTMENT_CAPACITY_EXCEEDED',
            correlationId: input.correlationId,
            internalMessage: 'Proposed exact slot is no longer available.',
          });
        }
      }

      const schedules = await repos.consultantSchedules.findApprovedByConsultant(
        consultant.id,
      );
      const matchingSchedule = schedules.find(
        (s) =>
          s.sessionId === proposal.proposedSession &&
          s.consultationType === appointment.consultationType,
      );
      if (matchingSchedule && matchingSchedule.approvedCapacity !== null) {
        const count = await repos.allocations.countActiveForConsultantSession(
          consultant.id,
          proposal.proposedDate,
          proposal.proposedSession,
        );
        if (count >= matchingSchedule.approvedCapacity) {
          throw new DomainError({
            code: 'APPOINTMENT_CAPACITY_EXCEEDED',
            correlationId: input.correlationId,
            internalMessage: 'Session capacity exhausted before proposal acceptance.',
          });
        }
      }

      await repos.allocations.createActiveAllocation({
        appointmentId: appointment.id,
        consultantId: consultant.id,
        allocationMode: proposal.allocationMode,
        slotDate: proposal.proposedDate,
        sessionId: proposal.proposedSession,
        confirmedStartAt: proposal.proposedStartAt,
        confirmedEndAt: proposal.proposedEndAt,
        capacityResourceRef: matchingSchedule?.id ?? null,
        approvedCapacitySnapshot: matchingSchedule?.approvedCapacity ?? null,
      });

      await repos.rescheduleProposals.updateDecisionWithOptimisticLock({
        proposalId: proposal.id,
        expectedVersion: proposal.version,
        nextStatus: 'ACCEPTED',
        patientRespondedAt: now,
      });

      const confirmedMsg = APPOINTMENT_STATUS_DISPLAY.CONFIRMED.defaultPatientMessage;
      const updated = await repos.appointments.updateWithOptimisticLock({
        appointmentId: appointment.id,
        expectedVersion: input.expectedAppointmentVersion,
        patch: {
          status: 'CONFIRMED',
          assignedConsultantId: consultant.id,
          confirmedStartAt: proposal.proposedStartAt,
          confirmedEndAt: proposal.proposedEndAt,
          confirmedAt: now,
          patientFacingMessage: confirmedMsg,
        },
      });

      await repos.statusHistory.append({
        appointmentId: appointment.id,
        previousStatus: 'RESCHEDULE_PROPOSED',
        newStatus: 'CONFIRMED',
        actorType: 'patient',
        actorId: null,
        reasonCode: 'patient_accepted_reschedule_proposal',
        patientFacingMessage: confirmedMsg,
        correlationId: input.correlationId,
      });

      await repos.auditEvents.append({
        actorType: 'patient',
        actorId: null,
        action: 'appointment.reschedule_proposal_accepted',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          proposalId: proposal.id,
          proposedDate: proposal.proposedDate,
          proposedSession: proposal.proposedSession,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `AppointmentRescheduleAccepted:${proposal.id}:v${updated.version}`,
        eventType: 'AppointmentRescheduleAccepted',
        aggregateType: 'appointment',
        aggregateId: appointment.id,
        channel: 'internal_desk',
        payload: {
          appointmentId: appointment.id,
          referenceCode: appointment.referenceCode,
          proposalId: proposal.id,
          confirmedStartAtIso: proposal.proposedStartAt.toISOString(),
        },
        correlationId: input.correlationId,
      });

      return {
        proposalId: proposal.id,
        decision: 'accept',
        appointmentStatus: 'CONFIRMED',
        referenceCode: appointment.referenceCode,
        message:
          input.locale === 'te'
            ? 'సూచించిన కొత్త సమయం మీ అంగీకారంతో నిర్ధారించబడింది.'
            : 'Your rescheduled consultation timing has been confirmed.',
      };
    },
  );
}
