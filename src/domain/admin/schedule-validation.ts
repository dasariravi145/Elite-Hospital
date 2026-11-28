import {
  doScheduleRulesOverlap,
} from '@/domain/appointments/business-rules';
import type {
  AppointmentEntity,
  AppointmentAllocationEntity,
  ConsultantScheduleEntity,
  ScheduleExceptionEntity,
} from '@/domain/appointments/types';
import type { ConsultantLeaveRequestEntity } from '@/domain/admin/consultant-types';
import {
  compareTime24,
  getHospitalWeekday,
  isValidIsoCalendarDate,
  isValidTime24,
  toHospitalIsoDate,
} from '@/lib/date-time/hospital-time';
import { formatIstTime24 } from '@/domain/appointments/reception-rules';

export function validateScheduleRuleInput(input: {
  readonly dayOfWeek: number;
  readonly startTime24: string;
  readonly endTime24: string;
  readonly effectiveStartDate: string;
  readonly effectiveEndDate: string | null;
  readonly slotDurationMinutes: number;
  readonly approvedCapacity: number | null;
}): { readonly valid: boolean; readonly message?: string } {
  if (input.dayOfWeek < 1 || input.dayOfWeek > 6) {
    return {
      valid: false,
      message: 'Hospital recurring OPD schedules operate Monday (1) to Saturday (6).',
    };
  }
  if (!isValidTime24(input.startTime24) || !isValidTime24(input.endTime24)) {
    return { valid: false, message: 'Invalid 24-hour HH:mm session timing.' };
  }
  if (compareTime24(input.startTime24, input.endTime24) >= 0) {
    return { valid: false, message: 'Session end time must follow start time.' };
  }
  if (!isValidIsoCalendarDate(input.effectiveStartDate)) {
    return { valid: false, message: 'Invalid effective start date.' };
  }
  if (input.effectiveEndDate) {
    if (!isValidIsoCalendarDate(input.effectiveEndDate)) {
      return { valid: false, message: 'Invalid effective end date.' };
    }
    if (input.effectiveEndDate < input.effectiveStartDate) {
      return {
        valid: false,
        message: 'Effective end date cannot precede start date.',
      };
    }
  }
  if (input.slotDurationMinutes <= 0 || input.slotDurationMinutes > 180) {
    return {
      valid: false,
      message: 'Consultation interval duration must be between 1 and 180 minutes.',
    };
  }
  if (input.approvedCapacity !== null && input.approvedCapacity <= 0) {
    return {
      valid: false,
      message: 'Approved session capacity must be a positive integer or omitted.',
    };
  }
  return { valid: true };
}

export function findOverlappingConsultantSchedule(
  candidate: Pick<
    ConsultantScheduleEntity,
    | 'consultantId'
    | 'dayOfWeek'
    | 'startTime24'
    | 'endTime24'
    | 'effectiveStartDate'
    | 'effectiveEndDate'
    | 'isActive'
  > & { readonly excludeRuleId?: string },
  existingRules: ReadonlyArray<ConsultantScheduleEntity>,
): ConsultantScheduleEntity | null {
  return (
    existingRules.find(
      (rule) =>
        rule.id !== candidate.excludeRuleId &&
        doScheduleRulesOverlap(candidate, rule),
    ) ?? null
  );
}

/**
 * Evaluates which approved leaves, recurring schedules, and confirmed appointments
 * collide with a candidate leave period in Asia/Kolkata IST.
 */
export function assessLeaveImpactAgainstOperations(input: {
  readonly leaveStartDate: string;
  readonly leaveEndDate: string;
  readonly isFullDay: boolean;
  readonly startTime24: string | null;
  readonly endTime24: string | null;
  readonly existingLeaves: ReadonlyArray<ConsultantLeaveRequestEntity>;
  readonly schedules: ReadonlyArray<ConsultantScheduleEntity>;
  readonly confirmedAllocations: ReadonlyArray<AppointmentAllocationEntity>;
  readonly excludeLeaveId?: string;
}): {
  readonly overlappingApprovedLeaves: ReadonlyArray<ConsultantLeaveRequestEntity>;
  readonly affectedScheduleRules: ReadonlyArray<ConsultantScheduleEntity>;
  readonly affectedAllocations: ReadonlyArray<AppointmentAllocationEntity>;
} {
  const overlappingApprovedLeaves = input.existingLeaves.filter((l) => {
    if (l.id === input.excludeLeaveId || l.status !== 'APPROVED') return false;
    return (
      l.leaveStartDate <= input.leaveEndDate &&
      input.leaveStartDate <= l.leaveEndDate
    );
  });

  const affectedAllocations = input.confirmedAllocations.filter((alloc) => {
    if (alloc.allocationStatus !== 'ACTIVE') return false;
    if (
      alloc.slotDate < input.leaveStartDate ||
      alloc.slotDate > input.leaveEndDate
    ) {
      return false;
    }
    if (input.isFullDay || !input.startTime24 || !input.endTime24) {
      return true;
    }
    const allocStart = formatIstTime24(alloc.confirmedStartAt);
    const allocEnd = formatIstTime24(alloc.confirmedEndAt);
    return (
      compareTime24(allocStart, input.endTime24) < 0 &&
      compareTime24(input.startTime24, allocEnd) < 0
    );
  });

  const affectedScheduleRules = input.schedules.filter((rule) => {
    if (!rule.isActive || rule.approvalStatus !== 'approved') return false;
    if (
      rule.effectiveEndDate &&
      rule.effectiveEndDate < input.leaveStartDate
    ) {
      return false;
    }
    if (rule.effectiveStartDate > input.leaveEndDate) return false;
    // Check weekdays covered inside [leaveStartDate..leaveEndDate] (bounded scan)
    let cursor = input.leaveStartDate;
    let safety = 0;
    while (cursor <= input.leaveEndDate && safety < 90) {
      if (getHospitalWeekday(cursor) === rule.dayOfWeek) {
        if (
          input.isFullDay ||
          !input.startTime24 ||
          !input.endTime24 ||
          (compareTime24(rule.startTime24, input.endTime24) < 0 &&
            compareTime24(input.startTime24, rule.endTime24) < 0)
        ) {
          return true;
        }
      }
      const nextDate = new Date(`${cursor}T00:00:00Z`);
      nextDate.setUTCDate(nextDate.getUTCDate() + 1);
      cursor = nextDate.toISOString().slice(0, 10);
      safety += 1;
    }
    return false;
  });

  return {
    overlappingApprovedLeaves,
    affectedScheduleRules,
    affectedAllocations,
  };
}

export function doesExceptionConflictWithExisting(
  candidate: {
    readonly consultantId: string | null;
    readonly exceptionDate: string;
    readonly sessionScope: 'morning' | 'evening' | 'all';
    readonly exceptionType: ScheduleExceptionEntity['exceptionType'];
  },
  existing: ReadonlyArray<ScheduleExceptionEntity>,
): boolean {
  return existing.some((ex) => {
    if (!ex.isActive || ex.approvalStatus === 'rejected') return false;
    if (ex.exceptionDate !== candidate.exceptionDate) return false;
    if (ex.consultantId !== candidate.consultantId) return false;
    return (
      ex.sessionScope === 'all' ||
      candidate.sessionScope === 'all' ||
      ex.sessionScope === candidate.sessionScope
    );
  });
}

export function collectFutureAffectedAppointments(
  allocations: ReadonlyArray<AppointmentAllocationEntity>,
  appointments: ReadonlyArray<AppointmentEntity>,
  fromDateIst: string = toHospitalIsoDate(new Date()),
): ReadonlyArray<{
  readonly appointment: AppointmentEntity;
  readonly allocation: AppointmentAllocationEntity;
}> {
  const apptById = new Map(appointments.map((a) => [a.id, a]));
  const items: Array<{
    appointment: AppointmentEntity;
    allocation: AppointmentAllocationEntity;
  }> = [];

  for (const alloc of allocations) {
    if (alloc.allocationStatus !== 'ACTIVE' || alloc.slotDate < fromDateIst) {
      continue;
    }
    const appt = apptById.get(alloc.appointmentId);
    if (appt && (appt.status === 'CONFIRMED' || appt.status === 'CHECKED_IN')) {
      items.push({ appointment: appt, allocation: alloc });
    }
  }
  return items;
}
