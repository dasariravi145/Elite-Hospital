import { DomainError } from '@/domain/errors';
import {
  type Clock,
  compareTime24,
  getHospitalWeekday,
  isPastHospitalDate,
  isValidIsoCalendarDate,
  isWithinHospitalBookingWindow,
  systemClock,
} from '@/lib/date-time/hospital-time';
import type {
  ConsultantLeaveRequestEntity,
  ConsultationCapacityRuleEntity,
} from '@/domain/admin/consultant-types';
import type {
  AppointmentEntity,
  AppointmentLifecycleStatus,
  AvailabilityEvaluationState,
  ConsultantEntity,
  ConsultantScheduleEntity,
  ConsultationSessionPreference,
  ConsultationTypeCode,
  HospitalClosureEntity,
  HospitalSettingsRecord,
  LegalDocumentVersionEntity,
  ScheduleExceptionEntity,
  SpecialityEntity,
} from './types';

export interface BookingValidationInput {
  readonly settings: HospitalSettingsRecord;
  readonly privacyVersion: LegalDocumentVersionEntity | null;
  readonly privacyAcknowledged: boolean;
  readonly speciality: SpecialityEntity | null;
  readonly consultant: ConsultantEntity | null;
  readonly requestedConsultantId?: string | null;
  readonly consultationType: ConsultationTypeCode;
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  readonly closures: ReadonlyArray<HospitalClosureEntity>;
  readonly schedules?: ReadonlyArray<ConsultantScheduleEntity>;
  readonly exceptions?: ReadonlyArray<ScheduleExceptionEntity>;
  readonly leaveRequests?: ReadonlyArray<ConsultantLeaveRequestEntity>;
  readonly capacityRules?: ReadonlyArray<ConsultationCapacityRuleEntity>;
  readonly activeAllocationCountForSession?: number;
  readonly clock?: Clock;
  readonly correlationId?: string;
}

export interface AvailabilityEvaluationResult {
  readonly state: AvailabilityEvaluationState;
  readonly canAcceptRequest: boolean;
  readonly matchingSchedule: ConsultantScheduleEntity | null;
  readonly effectiveCapacity: number | null;
  readonly reasonSummary: string;
}

function doesSessionMatch(
  sessionScope: 'morning' | 'evening' | 'all',
  preferredSession: ConsultationSessionPreference,
): boolean {
  if (sessionScope === 'all' || preferredSession === 'ANY_APPROVED_SESSION') {
    return true;
  }
  return (
    (sessionScope === 'morning' && preferredSession === 'MORNING') ||
    (sessionScope === 'evening' && preferredSession === 'EVENING')
  );
}

function isRuleEffectiveOnDate(
  rule: ConsultantScheduleEntity,
  isoDate: string,
): boolean {
  if (!rule.isActive || rule.approvalStatus !== 'approved') {
    return false;
  }
  if (isoDate < rule.effectiveStartDate) {
    return false;
  }
  if (rule.effectiveEndDate && isoDate > rule.effectiveEndDate) {
    return false;
  }
  return true;
}

export function doScheduleRulesOverlap(
  a: Pick<
    ConsultantScheduleEntity,
    | 'consultantId'
    | 'dayOfWeek'
    | 'startTime24'
    | 'endTime24'
    | 'effectiveStartDate'
    | 'effectiveEndDate'
    | 'isActive'
  >,
  b: Pick<
    ConsultantScheduleEntity,
    | 'consultantId'
    | 'dayOfWeek'
    | 'startTime24'
    | 'endTime24'
    | 'effectiveStartDate'
    | 'effectiveEndDate'
    | 'isActive'
  >,
): boolean {
  if (!a.isActive || !b.isActive) {
    return false;
  }
  if (a.consultantId !== b.consultantId || a.dayOfWeek !== b.dayOfWeek) {
    return false;
  }

  const datesOverlap =
    (!a.effectiveEndDate || b.effectiveStartDate <= a.effectiveEndDate) &&
    (!b.effectiveEndDate || a.effectiveStartDate <= b.effectiveEndDate);
  if (!datesOverlap) {
    return false;
  }

  return compareTime24(a.startTime24, b.endTime24) < 0 && compareTime24(b.startTime24, a.endTime24) < 0;
}

/**
 * Deterministic single-hospital availability evaluator combining closures, date-specific
 * consultant exceptions (precedence over recurring schedules), recurring approved
 * schedule windows, and explicit capacity snapshots without fabricating slots.
 */
export function evaluateAvailabilityState(input: {
  readonly settings: HospitalSettingsRecord;
  readonly speciality: SpecialityEntity;
  readonly consultant: ConsultantEntity | null;
  readonly consultationType: ConsultationTypeCode;
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  readonly closures: ReadonlyArray<HospitalClosureEntity>;
  readonly schedules: ReadonlyArray<ConsultantScheduleEntity>;
  readonly exceptions: ReadonlyArray<ScheduleExceptionEntity>;
  readonly leaveRequests?: ReadonlyArray<ConsultantLeaveRequestEntity>;
  readonly capacityRules?: ReadonlyArray<ConsultationCapacityRuleEntity>;
  readonly activeAllocationCountForSession?: number;
  readonly clock?: Clock;
}): AvailabilityEvaluationResult {
  if (!input.settings.appointmentRequestsEnabled) {
    return {
      state: 'REQUESTS_DISABLED',
      canAcceptRequest: false,
      matchingSchedule: null,
      effectiveCapacity: null,
      reasonSummary: 'Online appointment requests are disabled in hospital settings.',
    };
  }

  const weekday = getHospitalWeekday(input.preferredDate);
  if (!weekday || weekday === 7) {
    return {
      state: 'OPD_CLOSED',
      canAcceptRequest: false,
      matchingSchedule: null,
      effectiveCapacity: null,
      reasonSummary: 'Sunday falls outside standard hospital Monday–Saturday OPD days.',
    };
  }

  // Precedence 1: Hospital-wide / speciality / session approved closure
  const matchingClosure = input.closures.find((closure) => {
    if (!closure.isActive || closure.approvalStatus !== 'approved') {
      return false;
    }
    if (closure.closureDate !== input.preferredDate) {
      return false;
    }
    if (closure.serviceScope === 'speciality_only' && closure.specialityId !== input.speciality.id) {
      return false;
    }
    if (
      closure.sessionId &&
      input.preferredSession !== 'ANY_APPROVED_SESSION' &&
      ((closure.sessionId === 'morning' && input.preferredSession !== 'MORNING') ||
        (closure.sessionId === 'evening' && input.preferredSession !== 'EVENING'))
    ) {
      return false;
    }
    return true;
  });

  if (matchingClosure) {
    return {
      state: 'OPD_CLOSED',
      canAcceptRequest: false,
      matchingSchedule: null,
      effectiveCapacity: null,
      reasonSummary: `Hospital OPD closure recorded on ${input.preferredDate}.`,
    };
  }

  // Without a selected consultant: request remains valid for general department reception review
  if (!input.consultant) {
    return {
      state: 'CONFIRMATION_REQUIRED',
      canAcceptRequest: true,
      matchingSchedule: null,
      effectiveCapacity: null,
      reasonSummary:
        'General speciality enquiry requires reception confirmation of an available consultant.',
    };
  }

  if (
    !input.consultant.isActive ||
    input.consultant.publicationStatus !== 'published' ||
    input.consultant.verificationStatus !== 'verified' ||
    !input.consultant.appointmentRequestEligible
  ) {
    return {
      state: 'CONSULTANT_NOT_ELIGIBLE',
      canAcceptRequest: false,
      matchingSchedule: null,
      effectiveCapacity: null,
      reasonSummary: 'Selected consultant is not published, verified, or eligible for requests.',
    };
  }

  if (
    input.consultationType === 'online' &&
    (!input.settings.onlineConsultationEnabled ||
      !input.consultant.onlineConsultationEligible)
  ) {
    return {
      state: 'CONSULTANT_NOT_ELIGIBLE',
      canAcceptRequest: false,
      matchingSchedule: null,
      effectiveCapacity: null,
      reasonSummary: 'Online consultation is not approved for hospital or consultant.',
    };
  }

  if (!input.consultant.consultationTypes.includes(input.consultationType)) {
    return {
      state: 'CONSULTANT_NOT_ELIGIBLE',
      canAcceptRequest: false,
      matchingSchedule: null,
      effectiveCapacity: null,
      reasonSummary: 'Requested consultation type is unsupported by consultant.',
    };
  }

  // Precedence 1.5: Approved consultant leave blocks recurring sessions cleanly
  const matchingApprovedLeave = (input.leaveRequests ?? []).find((leave) => {
    if (
      leave.consultantId !== input.consultant?.id ||
      leave.status !== 'APPROVED' ||
      input.preferredDate < leave.leaveStartDate ||
      input.preferredDate > leave.leaveEndDate
    ) {
      return false;
    }
    if (leave.isFullDay) {
      return true;
    }
    if (!leave.startTime24 || !leave.endTime24 || input.preferredSession === 'ANY_APPROVED_SESSION') {
      return false;
    }
    const sessRange =
      input.preferredSession === 'MORNING'
        ? { start: '09:30', end: '13:30' }
        : { start: '16:00', end: '19:30' };
    return (
      compareTime24(leave.startTime24, sessRange.end) < 0 &&
      compareTime24(sessRange.start, leave.endTime24) < 0
    );
  });

  if (matchingApprovedLeave) {
    return {
      state: 'CONSULTANT_UNAVAILABLE',
      canAcceptRequest: false,
      matchingSchedule: null,
      effectiveCapacity: null,
      reasonSummary: `Consultant has approved leave covering ${input.preferredDate}.`,
    };
  }

  // Precedence 2: Date-specific approved consultant exception overrides recurring schedules
  const matchingException = input.exceptions.find(
    (exc) =>
      exc.isActive &&
      exc.approvalStatus === 'approved' &&
      exc.consultantId === input.consultant?.id &&
      exc.exceptionDate === input.preferredDate &&
      doesSessionMatch(exc.sessionScope, input.preferredSession),
  );

  if (matchingException) {
    if (
      matchingException.exceptionType === 'unavailable' ||
      matchingException.exceptionType === 'leave' ||
      matchingException.exceptionType === 'temporary_closure'
    ) {
      return {
        state: 'CONSULTANT_UNAVAILABLE',
        canAcceptRequest: false,
        matchingSchedule: null,
        effectiveCapacity: null,
        reasonSummary: `Consultant unavailable due to ${matchingException.exceptionType} on ${input.preferredDate}.`,
      };
    }

    // modified_schedule or additional_approved_session
    const replacementCapacity = matchingException.replacementCapacity ?? null;
    if (
      replacementCapacity !== null &&
      (input.activeAllocationCountForSession ?? 0) >= replacementCapacity
    ) {
      return {
        state: 'APPROVED_SESSION_FULL',
        canAcceptRequest: false,
        matchingSchedule: null,
        effectiveCapacity: replacementCapacity,
        reasonSummary: 'Modified schedule session capacity has been reached.',
      };
    }

    return {
      state: 'CONFIRMATION_REQUIRED',
      canAcceptRequest: true,
      matchingSchedule: null,
      effectiveCapacity: replacementCapacity,
      reasonSummary: 'Date-specific schedule modification requires reception confirmation.',
    };
  }

  // Precedence 3: Approved effective recurring consultant schedules
  const approvedRules = input.schedules.filter(
    (rule) =>
      rule.consultantId === input.consultant?.id &&
      isRuleEffectiveOnDate(rule, input.preferredDate) &&
      rule.consultationType === input.consultationType,
  );

  if (approvedRules.length === 0) {
    return {
      state: 'SCHEDULE_UNKNOWN',
      canAcceptRequest: input.settings.bookingConfiguration.allowUnknownScheduleRequests,
      matchingSchedule: null,
      effectiveCapacity: null,
      reasonSummary:
        'Individual consultant recurring schedule is currently unknown and requires reception confirmation.',
    };
  }

  const matchingRule = approvedRules.find((rule) => {
    if (rule.dayOfWeek !== weekday) {
      return false;
    }
    if (input.preferredSession === 'ANY_APPROVED_SESSION') {
      return rule.appointmentRequestEligible;
    }
    const desiredSessionId = input.preferredSession === 'MORNING' ? 'morning' : 'evening';
    return rule.sessionId === desiredSessionId && rule.appointmentRequestEligible;
  });

  if (!matchingRule) {
    return {
      state: 'CONSULTANT_UNAVAILABLE',
      canAcceptRequest: false,
      matchingSchedule: null,
      effectiveCapacity: null,
      reasonSummary: `Consultant does not hold an eligible OPD session matching ${input.preferredSession} on ${input.preferredDate}.`,
    };
  }

  const sessionSpecificRule =
    input.preferredSession !== 'ANY_APPROVED_SESSION'
      ? (input.capacityRules ?? []).find((cr) => {
          const desiredSess =
            input.preferredSession === 'MORNING' ? 'morning' : 'evening';
          return (
            cr.isActive &&
            cr.approvalStatus === 'approved' &&
            cr.consultantId === input.consultant?.id &&
            cr.consultationType === input.consultationType &&
            cr.sessionId === desiredSess &&
            ((cr.specificDate && cr.specificDate === input.preferredDate) ||
              (!cr.specificDate &&
                input.preferredDate >= cr.effectiveStartDate &&
                (!cr.effectiveEndDate ||
                  input.preferredDate <= cr.effectiveEndDate)))
          );
        })
      : undefined;

  const effectiveCapacity =
    sessionSpecificRule?.maxConfirmedAppointments ??
    matchingRule.approvedCapacity;

  if (effectiveCapacity !== null) {
    const used = input.activeAllocationCountForSession ?? 0;
    if (used >= effectiveCapacity) {
      return {
        state: 'APPROVED_SESSION_FULL',
        canAcceptRequest: false,
        matchingSchedule: matchingRule,
        effectiveCapacity,
        reasonSummary: 'Approved session capacity reached.',
      };
    }
  }

  return {
    state: 'APPROVED_SESSION_AVAILABLE',
    canAcceptRequest: true,
    matchingSchedule: matchingRule,
    effectiveCapacity,
    reasonSummary: 'Approved recurring consultant session is open for request.',
  };
}

/**
 * Validates all structural & policy booking preconditions before creating an appointment request.
 */
export function validateBookingEligibilityRules(
  input: BookingValidationInput,
): AvailabilityEvaluationResult {
  const clock = input.clock ?? systemClock;
  const { correlationId } = input;

  if (!input.settings.appointmentRequestsEnabled) {
    throw new DomainError({
      code: 'APPOINTMENT_REQUESTS_DISABLED',
      correlationId,
      internalMessage: 'Hospital appointment requests are disabled.',
    });
  }

  if (!input.privacyAcknowledged) {
    throw new DomainError({
      code: 'PRIVACY_REQUIREMENTS_NOT_MET',
      correlationId,
      internalMessage: 'Patient did not acknowledge the privacy policy.',
    });
  }

  if (
    input.settings.bookingConfiguration.requireApprovedPrivacyVersion &&
    (!input.privacyVersion ||
      input.privacyVersion.documentType !== 'privacy-policy' ||
      input.privacyVersion.approvalStatus !== 'approved')
  ) {
    throw new DomainError({
      code: 'PRIVACY_REQUIREMENTS_NOT_MET',
      correlationId,
      internalMessage: 'An approved production Privacy Policy version is required before collecting appointment requests.',
    });
  }

  if (
    !input.speciality ||
    !input.speciality.isActive ||
    !input.speciality.appointmentRequestEligible
  ) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId,
      internalMessage: 'Requested medical speciality is missing, inactive, or ineligible.',
    });
  }

  if (input.requestedConsultantId) {
    if (
      !input.consultant ||
      !input.consultant.isActive ||
      input.consultant.publicationStatus !== 'published' ||
      input.consultant.verificationStatus !== 'verified' ||
      !input.consultant.appointmentRequestEligible
    ) {
      throw new DomainError({
        code: 'CONSULTANT_NOT_ELIGIBLE',
        correlationId,
        internalMessage: 'Requested consultant is missing, unpublished, unverified, or ineligible.',
      });
    }

    const belongsToSpeciality =
      input.consultant.primarySpecialityId === input.speciality.id ||
      input.consultant.additionalSpecialityIds.includes(input.speciality.id);
    if (!belongsToSpeciality) {
      throw new DomainError({
        code: 'CONSULTANT_NOT_ELIGIBLE',
        correlationId,
        internalMessage: 'Requested consultant is not linked to the requested speciality.',
      });
    }
  }

  if (
    input.consultationType === 'online' &&
    (!input.settings.onlineConsultationEnabled ||
      (input.consultant && !input.consultant.onlineConsultationEligible))
  ) {
    throw new DomainError({
      code: 'CONSULTANT_NOT_ELIGIBLE',
      correlationId,
      internalMessage: 'Online consultation is disabled for hospital settings or selected consultant.',
    });
  }

  if (!isValidIsoCalendarDate(input.preferredDate)) {
    throw new DomainError({
      code: 'INVALID_APPOINTMENT_DATE',
      correlationId,
      internalMessage: `Invalid ISO appointment date: ${input.preferredDate}`,
    });
  }

  if (isPastHospitalDate(input.preferredDate, clock)) {
    throw new DomainError({
      code: 'INVALID_APPOINTMENT_DATE',
      correlationId,
      internalMessage: `Appointment date ${input.preferredDate} is in the past in Asia/Kolkata.`,
    });
  }

  if (
    !isWithinHospitalBookingWindow(
      input.preferredDate,
      input.settings.bookingWindowDays,
      clock,
    )
  ) {
    throw new DomainError({
      code: 'INVALID_APPOINTMENT_DATE',
      correlationId,
      internalMessage: `Appointment date ${input.preferredDate} exceeds booking window of ${input.settings.bookingWindowDays} days.`,
    });
  }

  const availability = evaluateAvailabilityState({
    settings: input.settings,
    speciality: input.speciality,
    consultant: input.consultant,
    consultationType: input.consultationType,
    preferredDate: input.preferredDate,
    preferredSession: input.preferredSession,
    closures: input.closures,
    schedules: input.schedules ?? [],
    exceptions: input.exceptions ?? [],
    leaveRequests: input.leaveRequests ?? [],
    capacityRules: input.capacityRules ?? [],
    activeAllocationCountForSession: input.activeAllocationCountForSession,
    clock,
  });

  if (!availability.canAcceptRequest) {
    if (availability.state === 'OPD_CLOSED') {
      throw new DomainError({
        code: 'INVALID_APPOINTMENT_DATE',
        correlationId,
        internalMessage: availability.reasonSummary,
      });
    }
    if (availability.state === 'APPROVED_SESSION_FULL') {
      throw new DomainError({
        code: 'APPOINTMENT_CAPACITY_EXCEEDED',
        correlationId,
        internalMessage: availability.reasonSummary,
      });
    }
    if (availability.state === 'CONSULTANT_NOT_ELIGIBLE') {
      throw new DomainError({
        code: 'CONSULTANT_NOT_ELIGIBLE',
        correlationId,
        internalMessage: availability.reasonSummary,
      });
    }
    throw new DomainError({
      code: 'SCHEDULE_UNAVAILABLE',
      correlationId,
      internalMessage: availability.reasonSummary,
    });
  }

  return availability;
}

const ACTIVE_REQUEST_STATUSES: ReadonlySet<AppointmentLifecycleStatus> = new Set([
  'REQUESTED',
  'UNDER_REVIEW',
  'RESCHEDULE_PROPOSED',
  'CONFIRMED',
  'CHECKED_IN',
]);

export interface DuplicateRequestCheckInput {
  readonly existingPatientAppointments: ReadonlyArray<AppointmentEntity>;
  readonly patientId: string;
  readonly specialityId: string;
  readonly requestedConsultantId: string | null;
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  readonly duplicateCooldownMinutes: number;
  readonly clock?: Clock;
}

/**
 * Evaluates duplicate appointment request risk strictly for the SAME patient entity
 * so family members sharing a household telephone number are NEVER blocked.
 */
export function hasBlockingDuplicateRequest(input: DuplicateRequestCheckInput): boolean {
  const nowMs = (input.clock ?? systemClock).now().getTime();
  const cooldownMs = Math.max(0, input.duplicateCooldownMinutes) * 60 * 1000;

  return input.existingPatientAppointments.some((existing) => {
    if (existing.patientId !== input.patientId) {
      return false;
    }
    if (!ACTIVE_REQUEST_STATUSES.has(existing.status)) {
      return false;
    }
    const sameTarget =
      existing.specialityId === input.specialityId &&
      existing.preferredDate === input.preferredDate &&
      existing.preferredSession === input.preferredSession &&
      existing.requestedConsultantId === input.requestedConsultantId;

    if (!sameTarget) {
      return false;
    }

    if (cooldownMs === 0) {
      return true;
    }

    return nowMs - existing.createdAt.getTime() <= cooldownMs;
  });
}
