import 'server-only';
import {
  APPOINTMENT_STATUS_DISPLAY,
  assertValidAppointmentTransition,
} from '@/domain/appointments/state-machine';
import type {
  ActorType,
  AdminAppointmentDTO,
  AppointmentLifecycleStatus,
} from '@/domain/appointments/types';
import { toAdminAppointmentDTO } from '@/domain/appointments/dto-mappers';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock, toHospitalIsoDate } from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { LocalizedText } from '@/types/i18n';

export interface StaffActorContext {
  readonly actorType: Extract<ActorType, 'reception_staff' | 'administrator'>;
  readonly actorId: string;
  readonly correlationId: string;
  readonly ipHash?: string | null;
  readonly clock?: Clock;
}

function assertStaffActor(context: StaffActorContext): void {
  if (!context.actorId || context.actorId.trim().length === 0) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: context.correlationId,
      internalMessage: 'Authorised staff actor identifier is required for appointment lifecycle mutation.',
    });
  }
}

export interface ConfirmAppointmentInput {
  readonly appointmentId: string;
  readonly expectedVersion: number;
  readonly assignedConsultantId: string;
  readonly allocationMode: 'exact_slot' | 'session_capacity';
  readonly slotDate: string;
  readonly sessionId: 'morning' | 'evening';
  readonly confirmedStartAt: Date;
  readonly confirmedEndAt: Date;
  readonly rescheduleAcceptedByPatient?: boolean;
  readonly documentedReceptionConfirmation?: boolean;
  readonly patientFacingMessage?: LocalizedText;
}

/**
 * Confirms an appointment inside a transaction with row-level consultant locking,
 * approved capacity checks, overlap prevention, schedule allocation creation,
 * status history, redacted audit log, and `AppointmentConfirmed` outbox event.
 */
export async function confirmAppointmentRequest(
  input: ConfirmAppointmentInput,
  uow: UnitOfWorkManager,
  context: StaffActorContext,
): Promise<AdminAppointmentDTO> {
  assertStaffActor(context);
  const now = (context.clock ?? systemClock).now();

  if (input.confirmedEndAt <= input.confirmedStartAt) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: context.correlationId,
      internalMessage: 'Confirmed end time must strictly follow start time.',
    });
  }

  return uow.inTransaction(
    {
      correlationId: context.correlationId,
      isolationLevel: 'read committed',
    },
    async (repos) => {
      const appointment = await repos.appointments.findById(input.appointmentId);
      if (!appointment) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: context.correlationId,
          internalMessage: `Appointment ${input.appointmentId} not found.`,
        });
      }

      assertValidAppointmentTransition(appointment.status, 'CONFIRMED', {
        rescheduleAcceptedByPatient: input.rescheduleAcceptedByPatient,
        documentedReceptionConfirmation: input.documentedReceptionConfirmation,
        correlationId: context.correlationId,
      });

      const consultant = await repos.consultants.findById(input.assignedConsultantId);
      if (
        !consultant ||
        !consultant.isActive ||
        consultant.publicationStatus !== 'published' ||
        consultant.verificationStatus !== 'verified'
      ) {
        throw new DomainError({
          code: 'CONSULTANT_NOT_ELIGIBLE',
          correlationId: context.correlationId,
          internalMessage: `Assigned consultant ${input.assignedConsultantId} is not verified and active.`,
        });
      }

      // Row-level mutex lock serializes concurrent capacity/slot confirmations for this consultant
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

      if (input.allocationMode === 'exact_slot') {
        const hasOverlap = await repos.allocations.hasOverlappingActiveExactAllocation(
          consultant.id,
          input.confirmedStartAt,
          input.confirmedEndAt,
        );
        if (hasOverlap) {
          throw new DomainError({
            code: 'APPOINTMENT_CAPACITY_EXCEEDED',
            correlationId: context.correlationId,
            internalMessage: 'Overlapping exact-slot allocation exists for consultant.',
          });
        }
      }

      const approvedSchedules = await repos.consultantSchedules.findApprovedByConsultant(
        consultant.id,
      );
      const matchingSchedule = approvedSchedules.find(
        (rule) =>
          rule.sessionId === input.sessionId &&
          rule.consultationType === appointment.consultationType,
      );

      let capacityLimit: number | null = matchingSchedule?.approvedCapacity ?? null;
      const exceptions = await repos.scheduleExceptions.findApprovedForConsultantAndDate(
        consultant.id,
        input.slotDate,
      );
      const modifiedException = exceptions.find(
        (exc) =>
          exc.exceptionType === 'modified_schedule' ||
          exc.exceptionType === 'additional_approved_session',
      );
      if (modifiedException && modifiedException.replacementCapacity !== null) {
        capacityLimit = modifiedException.replacementCapacity;
      }

      if (capacityLimit !== null) {
        const currentCount = await repos.allocations.countActiveForConsultantSession(
          consultant.id,
          input.slotDate,
          input.sessionId,
        );
        if (currentCount >= capacityLimit) {
          throw new DomainError({
            code: 'APPOINTMENT_CAPACITY_EXCEEDED',
            correlationId: context.correlationId,
            internalMessage: `Consultant session capacity (${capacityLimit}) exhausted on ${input.slotDate}.`,
          });
        }
      }

      const allocation = await repos.allocations.createActiveAllocation({
        appointmentId: appointment.id,
        consultantId: consultant.id,
        allocationMode: input.allocationMode,
        slotDate: input.slotDate,
        sessionId: input.sessionId,
        confirmedStartAt: input.confirmedStartAt,
        confirmedEndAt: input.confirmedEndAt,
        capacityResourceRef: matchingSchedule?.id ?? null,
        approvedCapacitySnapshot: capacityLimit,
      });

      const message =
        input.patientFacingMessage ??
        APPOINTMENT_STATUS_DISPLAY.CONFIRMED.defaultPatientMessage;

      const updatedAppointment = await repos.appointments.updateWithOptimisticLock({
        appointmentId: appointment.id,
        expectedVersion: input.expectedVersion,
        patch: {
          status: 'CONFIRMED',
          assignedConsultantId: consultant.id,
          confirmedStartAt: input.confirmedStartAt,
          confirmedEndAt: input.confirmedEndAt,
          receptionVerifiedBy: context.actorId,
          patientFacingMessage: message,
          confirmedAt: now,
        },
      });

      await repos.statusHistory.append({
        appointmentId: appointment.id,
        previousStatus: appointment.status,
        newStatus: 'CONFIRMED',
        actorType: context.actorType,
        actorId: context.actorId,
        reasonCode: 'reception_confirmed',
        patientFacingMessage: message,
        correlationId: context.correlationId,
      });

      await repos.auditEvents.append({
        actorType: context.actorType,
        actorId: context.actorId,
        action: 'appointment.confirmed_and_allocated',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: context.correlationId,
        sanitizedChangeMetadata: {
          previousStatus: appointment.status,
          newStatus: 'CONFIRMED',
          allocationId: allocation.id,
          slotDate: input.slotDate,
          sessionId: input.sessionId,
        },
        outcome: 'success',
        ipHash: context.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `AppointmentConfirmed:${appointment.id}:v${updatedAppointment.version}`,
        eventType: 'AppointmentConfirmed',
        aggregateType: 'appointment',
        aggregateId: appointment.id,
        channel: 'whatsapp',
        payload: {
          appointmentId: appointment.id,
          referenceCode: appointment.referenceCode,
          confirmedStartAtIso: input.confirmedStartAt.toISOString(),
          preferredLanguage: appointment.preferredLanguage,
        },
        correlationId: context.correlationId,
      });

      const patient = await repos.patients.findById(updatedAppointment.patientId);
      if (!patient) {
        throw new DomainError({
          code: 'INTERNAL_ERROR',
          correlationId: context.correlationId,
          internalMessage: 'Patient linked to appointment could not be resolved.',
        });
      }

      return toAdminAppointmentDTO({ appointment: updatedAppointment, patient });
    },
  );
}

/**
 * Transitions an appointment to `RESCHEDULE_PROPOSED` without overwriting the patient's
 * original preferredDate or preferredSession, releasing any previously held allocation.
 */
export async function proposeAppointmentReschedule(
  input: {
    readonly appointmentId: string;
    readonly expectedVersion: number;
    readonly patientFacingMessage: LocalizedText;
    readonly reasonCode: string;
  },
  uow: UnitOfWorkManager,
  context: StaffActorContext,
): Promise<AdminAppointmentDTO> {
  assertStaffActor(context);
  const now = (context.clock ?? systemClock).now();

  return uow.inTransaction(
    { correlationId: context.correlationId },
    async (repos) => {
      const appointment = await repos.appointments.findById(input.appointmentId);
      if (!appointment) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: context.correlationId,
          internalMessage: `Appointment ${input.appointmentId} not found.`,
        });
      }

      assertValidAppointmentTransition(appointment.status, 'RESCHEDULE_PROPOSED', {
        correlationId: context.correlationId,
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

      const updated = await repos.appointments.updateWithOptimisticLock({
        appointmentId: appointment.id,
        expectedVersion: input.expectedVersion,
        patch: {
          status: 'RESCHEDULE_PROPOSED',
          confirmedStartAt: null,
          confirmedEndAt: null,
          receptionVerifiedBy: context.actorId,
          patientFacingMessage: input.patientFacingMessage,
        },
      });

      await repos.statusHistory.append({
        appointmentId: appointment.id,
        previousStatus: appointment.status,
        newStatus: 'RESCHEDULE_PROPOSED',
        actorType: context.actorType,
        actorId: context.actorId,
        reasonCode: input.reasonCode,
        patientFacingMessage: input.patientFacingMessage,
        correlationId: context.correlationId,
      });

      await repos.auditEvents.append({
        actorType: context.actorType,
        actorId: context.actorId,
        action: 'appointment.reschedule_proposed',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: context.correlationId,
        sanitizedChangeMetadata: {
          previousStatus: appointment.status,
          newStatus: 'RESCHEDULE_PROPOSED',
          releasedAllocation: Boolean(activeAllocation),
        },
        outcome: 'success',
        ipHash: context.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `AppointmentRescheduleProposed:${appointment.id}:v${updated.version}`,
        eventType: 'AppointmentRescheduleProposed',
        aggregateType: 'appointment',
        aggregateId: appointment.id,
        channel: 'whatsapp',
        payload: {
          appointmentId: appointment.id,
          referenceCode: appointment.referenceCode,
          preferredLanguage: appointment.preferredLanguage,
        },
        correlationId: context.correlationId,
      });

      const patient = await repos.patients.findById(updated.patientId);
      if (!patient) {
        throw new DomainError({
          code: 'INTERNAL_ERROR',
          correlationId: context.correlationId,
          internalMessage: 'Linked patient record missing.',
        });
      }
      return toAdminAppointmentDTO({ appointment: updated, patient });
    },
  );
}

/**
 * Transitions non-confirming statuses (`CANCELLED`, `DECLINED`, `CHECKED_IN`,
 * `COMPLETED`, `NO_SHOW`, `EXPIRED`, `UNDER_REVIEW`), releasing allocations and
 * revoking access tokens atomically on terminal closure.
 */
export async function transitionAppointmentStatus(
  input: {
    readonly appointmentId: string;
    readonly expectedVersion: number;
    readonly nextStatus: Exclude<
      AppointmentLifecycleStatus,
      'REQUESTED' | 'CONFIRMED' | 'RESCHEDULE_PROPOSED'
    >;
    readonly actorType: ActorType;
    readonly actorId: string | null;
    readonly reasonCode: string;
    readonly patientFacingMessage?: LocalizedText;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AdminAppointmentDTO> {
  if (
    (input.actorType === 'reception_staff' || input.actorType === 'administrator') &&
    (!input.actorId || input.actorId.trim().length === 0)
  ) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Staff identifier required for reception/admin lifecycle action.',
    });
  }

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

      assertValidAppointmentTransition(appointment.status, input.nextStatus, {
        correlationId: input.correlationId,
      });

      const shouldReleaseAllocation =
        input.nextStatus === 'CANCELLED' ||
        input.nextStatus === 'DECLINED' ||
        input.nextStatus === 'NO_SHOW' ||
        input.nextStatus === 'EXPIRED';

      let releasedAllocationId: string | null = null;
      if (shouldReleaseAllocation) {
        const activeAllocation = await repos.allocations.findActiveByAppointmentId(
          appointment.id,
        );
        if (activeAllocation) {
          const released = await repos.allocations.releaseActiveAllocation(
            appointment.id,
            now,
            activeAllocation.version,
          );
          releasedAllocationId = released?.id ?? null;
        }
        await repos.accessTokens.revokeActiveForAppointment(appointment.id, now);
      }

      const patientMessage =
        input.patientFacingMessage ??
        APPOINTMENT_STATUS_DISPLAY[input.nextStatus].defaultPatientMessage;

      const updated = await repos.appointments.updateWithOptimisticLock({
        appointmentId: appointment.id,
        expectedVersion: input.expectedVersion,
        patch: {
          status: input.nextStatus,
          receptionVerifiedBy:
            input.actorType === 'reception_staff' || input.actorType === 'administrator'
              ? input.actorId
              : appointment.receptionVerifiedBy,
          patientFacingMessage: patientMessage,
          cancelledAt: input.nextStatus === 'CANCELLED' ? now : appointment.cancelledAt,
          completedAt: input.nextStatus === 'COMPLETED' ? now : appointment.completedAt,
        },
      });

      await repos.statusHistory.append({
        appointmentId: appointment.id,
        previousStatus: appointment.status,
        newStatus: input.nextStatus,
        actorType: input.actorType,
        actorId: input.actorId,
        reasonCode: input.reasonCode,
        patientFacingMessage: patientMessage,
        correlationId: input.correlationId,
      });

      await repos.auditEvents.append({
        actorType: input.actorType,
        actorId: input.actorId,
        action: `appointment.transition.${input.nextStatus.toLowerCase()}`,
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          previousStatus: appointment.status,
          newStatus: input.nextStatus,
          releasedAllocationId,
          reasonCode: input.reasonCode,
          istDate: toHospitalIsoDate(now),
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      if (input.nextStatus === 'CANCELLED' || input.nextStatus === 'COMPLETED') {
        await repos.outbox.enqueue({
          idempotencyKey: `Appointment${input.nextStatus === 'CANCELLED' ? 'Cancelled' : 'Completed'}:${appointment.id}:v${updated.version}`,
          eventType:
            input.nextStatus === 'CANCELLED'
              ? 'AppointmentCancelled'
              : 'AppointmentCompleted',
          aggregateType: 'appointment',
          aggregateId: appointment.id,
          channel: 'whatsapp',
          payload: {
            appointmentId: appointment.id,
            referenceCode: appointment.referenceCode,
            preferredLanguage: appointment.preferredLanguage,
          },
          correlationId: input.correlationId,
        });
      }

      const patient = await repos.patients.findById(updated.patientId);
      if (!patient) {
        throw new DomainError({
          code: 'INTERNAL_ERROR',
          correlationId: input.correlationId,
          internalMessage: 'Linked patient record missing.',
        });
      }

      return toAdminAppointmentDTO({ appointment: updated, patient });
    },
  );
}
