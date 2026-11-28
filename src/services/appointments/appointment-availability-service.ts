import 'server-only';
import {
  type AvailabilityEvaluationResult,
  evaluateAvailabilityState,
} from '@/domain/appointments/business-rules';
import type {
  ConsultationSessionPreference,
  ConsultationTypeCode,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock } from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { SpecialitySlug } from '@/types/hospital';

export interface EvaluateAvailabilityQuery {
  readonly specialitySlug: SpecialitySlug;
  readonly consultantId?: string | null;
  readonly consultationType?: ConsultationTypeCode;
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  readonly hospitalKey?: string;
  readonly clock?: Clock;
  readonly correlationId?: string;
}

/**
 * Deterministic read-side consultation availability evaluation querying hospital settings,
 * approved closures, verified consultant schedules/exceptions, and active session allocations.
 */
export async function evaluateAppointmentAvailability(
  query: EvaluateAvailabilityQuery,
  uow: UnitOfWorkManager,
): Promise<AvailabilityEvaluationResult> {
  const repos = uow.getReadRepositories();
  const settings = await repos.hospitalSettings.getByHospitalKey(
    query.hospitalKey ?? 'elite-hospital-tirupati',
  );

  if (!settings) {
    throw new DomainError({
      code: 'APPOINTMENT_REQUESTS_DISABLED',
      correlationId: query.correlationId,
      internalMessage: 'Hospital settings could not be loaded for availability check.',
    });
  }

  const speciality = await repos.specialities.findBySlug(query.specialitySlug);
  if (!speciality) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: query.correlationId,
      internalMessage: `Speciality "${query.specialitySlug}" does not exist.`,
    });
  }

  const consultant = query.consultantId
    ? await repos.consultants.findById(query.consultantId)
    : null;

  if (query.consultantId && !consultant) {
    return {
      state: 'CONSULTANT_NOT_ELIGIBLE',
      canAcceptRequest: false,
      matchingSchedule: null,
      effectiveCapacity: null,
      reasonSummary: 'Selected consultant profile could not be found.',
    };
  }

  const closures = await repos.hospitalClosures.findApprovedForDate(query.preferredDate);

  const [schedules, exceptions, leaveRequests, capacityRules, activeAllocationCount] = consultant
    ? await Promise.all([
      repos.consultantSchedules.findApprovedByConsultant(consultant.id),
      repos.scheduleExceptions.findApprovedForConsultantAndDate(
        consultant.id,
        query.preferredDate,
      ),
      repos.consultantGovernance.listLeaveRequests({
        consultantId: consultant.id,
        status: 'APPROVED',
        dateFromIso: query.preferredDate,
        dateToIso: query.preferredDate,
      }),
      repos.consultantGovernance.listCapacityRules({
        consultantId: consultant.id,
      }),
      query.preferredSession === 'ANY_APPROVED_SESSION'
        ? Promise.resolve(0)
        : repos.allocations.countActiveForConsultantSession(
          consultant.id,
          query.preferredDate,
          query.preferredSession === 'MORNING' ? 'morning' : 'evening',
        ),
    ])
    : [[], [], [], [], 0];

  return evaluateAvailabilityState({
    settings,
    speciality,
    consultant,
    consultationType: query.consultationType ?? 'in_person',
    preferredDate: query.preferredDate,
    preferredSession: query.preferredSession,
    closures,
    schedules,
    exceptions,
    leaveRequests,
    capacityRules,
    activeAllocationCountForSession: activeAllocationCount,
    clock: query.clock ?? systemClock,
  });
}
