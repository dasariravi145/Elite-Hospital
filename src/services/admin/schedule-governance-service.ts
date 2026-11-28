import 'server-only';
import type {
  ConsolidatedScheduleCalendarDTO,
  ConsultantLeaveReasonCategory,
  ConsultantLeaveRequestEntity,
  ConsultantLeaveStatus,
  ConsultantSchedulingMode,
  ConsultationCapacityRuleEntity,
  ScheduleConflictTaskEntity,
} from '@/domain/admin/consultant-types';
import {
  assessLeaveImpactAgainstOperations,
  collectFutureAffectedAppointments,
  doesExceptionConflictWithExisting,
  findOverlappingConsultantSchedule,
  validateScheduleRuleInput,
} from '@/domain/admin/schedule-validation';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type {
  AppointmentEntity,
  ConsultantScheduleEntity,
  ConsultationTypeCode,
  HospitalClosureEntity,
  HospitalSettingsRecord,
  ScheduleExceptionEntity,
  ScheduleExceptionType,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import {
  type Clock,
  compareTime24,
  getHospitalWeekday,
  isValidIsoCalendarDate,
  isValidTime24,
  systemClock,
  toHospitalIsoDate,
} from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { LocalizedText } from '@/types/i18n';
import { revalidatePublicHospitalPages } from './public-content-invalidation-service';
import {
  cancelOrDeclineAppointmentByReception,
  proposeRescheduleByReception,
} from './reception-appointments-service';
import {
  hasStaffPermission,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from './staff-authorisation-service';

export async function listConsultantSchedulesAndRulesForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly schedules: ReadonlyArray<ConsultantScheduleEntity>;
  readonly capacityRules: ReadonlyArray<ConsultationCapacityRuleEntity>;
  readonly exceptions: ReadonlyArray<ScheduleExceptionEntity>;
}> {
  if (hasStaffPermission(input.caller, 'schedules.read')) {
    // Authorised globally
  } else if (
    hasStaffPermission(input.caller, 'schedules.request_leave') &&
    input.caller.staff.linkedConsultantId === input.consultantId
  ) {
    // Authorised for own schedule
  } else {
    requireStaffPermission(input.caller, 'schedules.read', input.correlationId);
  }

  const repos = uow.getReadRepositories().consultantGovernance;
  const [schedules, capacityRules, exceptions] = await Promise.all([
    repos.listSchedulesByConsultant(input.consultantId),
    repos.listCapacityRules({ consultantId: input.consultantId }),
    repos.listScheduleExceptions({ consultantId: input.consultantId }),
  ]);
  return { schedules, capacityRules, exceptions };
}

export async function createConsultantScheduleRuleByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6;
    readonly sessionId: 'morning' | 'evening';
    readonly consultationType: ConsultationTypeCode;
    readonly startTime24: string;
    readonly endTime24: string;
    readonly effectiveStartDate: string;
    readonly effectiveEndDate?: string | null;
    readonly slotDurationMinutes: number;
    readonly approvedCapacity?: number | null;
    readonly appointmentRequestEligible?: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<ConsultantScheduleEntity> {
  requireStaffPermission(input.caller, 'schedules.manage', input.correlationId);
  const validation = validateScheduleRuleInput({
    dayOfWeek: input.dayOfWeek,
    startTime24: input.startTime24,
    endTime24: input.endTime24,
    effectiveStartDate: input.effectiveStartDate,
    effectiveEndDate: input.effectiveEndDate ?? null,
    slotDurationMinutes: input.slotDurationMinutes,
    approvedCapacity: input.approvedCapacity ?? null,
  });
  if (!validation.valid) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: validation.message ?? 'Invalid schedule rule input.',
    });
  }

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const created = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const existing =
        await repos.consultantGovernance.listSchedulesByConsultant(
          input.consultantId,
        );
      const overlap = findOverlappingConsultantSchedule(
        {
          consultantId: input.consultantId,
          dayOfWeek: input.dayOfWeek,
          startTime24: input.startTime24,
          endTime24: input.endTime24,
          effectiveStartDate: input.effectiveStartDate,
          effectiveEndDate: input.effectiveEndDate ?? null,
          isActive: true,
        },
        existing,
      );
      if (overlap) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          correlationId: input.correlationId,
          internalMessage: `Schedule rule overlaps with existing active weekday ${overlap.dayOfWeek} (${overlap.startTime24}-${overlap.endTime24}).`,
        });
      }

      const rule = await repos.consultantGovernance.createScheduleRule({
        consultantId: input.consultantId,
        dayOfWeek: input.dayOfWeek,
        sessionId: input.sessionId,
        consultationType: input.consultationType,
        startTime24: input.startTime24,
        endTime24: input.endTime24,
        effectiveStartDate: input.effectiveStartDate,
        effectiveEndDate: input.effectiveEndDate ?? null,
        slotDurationMinutes: input.slotDurationMinutes,
        approvedCapacity: input.approvedCapacity ?? null,
        appointmentRequestEligible: input.appointmentRequestEligible ?? true,
        approvalStatus: 'approved',
        isActive: true,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'schedule.rule_created',
        resourceType: 'consultant_schedule',
        resourceId: rule.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          consultantId: input.consultantId,
          dayOfWeek: rule.dayOfWeek,
          sessionId: rule.sessionId,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `ApprovedOPDInformationUpdated:schedule:${rule.id}:v${rule.version}`,
        eventType: 'ApprovedOPDInformationUpdated',
        aggregateType: 'consultant',
        aggregateId: input.consultantId,
        channel: 'internal_desk',
        payload: {
          resourceType: 'opd_schedule',
          resourceId: rule.id,
          action: 'rule_created',
          publishedAtIso: new Date().toISOString(),
        },
        correlationId: input.correlationId,
      });

      return rule;
    },
  );

  await revalidatePublicHospitalPages();
  return created;
}

export async function updateConsultantScheduleRuleByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly ruleId: string;
    readonly expectedVersion: number;
    readonly startTime24?: string;
    readonly endTime24?: string;
    readonly effectiveStartDate?: string;
    readonly effectiveEndDate?: string | null;
    readonly slotDurationMinutes?: number;
    readonly approvedCapacity?: number | null;
    readonly appointmentRequestEligible?: boolean;
    readonly isActive?: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly rule: ConsultantScheduleEntity;
  readonly conflictTask: ScheduleConflictTaskEntity | null;
}> {
  requireStaffPermission(input.caller, 'schedules.manage', input.correlationId);
  const now = (input.clock ?? systemClock).now();
  const todayIst = toHospitalIsoDate(now);
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const outcome = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const existing = await repos.consultantGovernance.findScheduleRuleById(
        input.ruleId,
      );
      if (!existing) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: `Schedule rule ${input.ruleId} not found.`,
        });
      }

      const nextStart = input.startTime24 ?? existing.startTime24;
      const nextEnd = input.endTime24 ?? existing.endTime24;
      const nextEffStart = input.effectiveStartDate ?? existing.effectiveStartDate;
      const nextEffEnd =
        input.effectiveEndDate !== undefined
          ? input.effectiveEndDate
          : existing.effectiveEndDate;
      const nextSlot = input.slotDurationMinutes ?? existing.slotDurationMinutes;
      const nextCap =
        input.approvedCapacity !== undefined
          ? input.approvedCapacity
          : existing.approvedCapacity;
      const nextActive = input.isActive ?? existing.isActive;

      const validation = validateScheduleRuleInput({
        dayOfWeek: existing.dayOfWeek,
        startTime24: nextStart,
        endTime24: nextEnd,
        effectiveStartDate: nextEffStart,
        effectiveEndDate: nextEffEnd,
        slotDurationMinutes: nextSlot,
        approvedCapacity: nextCap,
      });
      if (!validation.valid) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage: validation.message ?? 'Invalid schedule update.',
        });
      }

      if (nextActive) {
        const allRules =
          await repos.consultantGovernance.listSchedulesByConsultant(
            existing.consultantId,
          );
        const overlap = findOverlappingConsultantSchedule(
          {
            excludeRuleId: existing.id,
            consultantId: existing.consultantId,
            dayOfWeek: existing.dayOfWeek,
            startTime24: nextStart,
            endTime24: nextEnd,
            effectiveStartDate: nextEffStart,
            effectiveEndDate: nextEffEnd,
            isActive: true,
          },
          allRules,
        );
        if (overlap) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            correlationId: input.correlationId,
            internalMessage: 'Updated schedule overlaps with another active schedule.',
          });
        }
      }

      const allocations =
        await repos.consultantGovernance.listActiveAllocationsForConsultant(
          existing.consultantId,
          todayIst,
        );
      const matchingAllocations = allocations.filter(
        (al) =>
          al.sessionId === existing.sessionId &&
          getHospitalWeekday(al.slotDate) === existing.dayOfWeek,
      );

      let conflictTask: ScheduleConflictTaskEntity | null = null;
      if (matchingAllocations.length > 0 && (!nextActive || nextCap !== existing.approvedCapacity)) {
        conflictTask = await repos.consultantGovernance.createConflictTask({
          conflictType: 'SCHEDULE_CHANGE_AFFECTING_ALLOCATIONS',
          consultantId: existing.consultantId,
          specialityId: null,
          conflictDate: matchingAllocations[0]!.slotDate,
          affectedAppointmentIds: matchingAllocations.map((a) => a.appointmentId),
          sourceEntityType: 'consultant_schedule',
          sourceEntityId: existing.id,
        });
      }

      const updated =
        await repos.consultantGovernance.updateScheduleRuleWithOptimisticLock({
          ruleId: existing.id,
          expectedVersion: input.expectedVersion,
          startTime24: input.startTime24,
          endTime24: input.endTime24,
          effectiveStartDate: input.effectiveStartDate,
          effectiveEndDate: input.effectiveEndDate,
          slotDurationMinutes: input.slotDurationMinutes,
          approvedCapacity: input.approvedCapacity,
          appointmentRequestEligible: input.appointmentRequestEligible,
          isActive: input.isActive,
        });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'schedule.rule_updated',
        resourceType: 'consultant_schedule',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          consultantId: updated.consultantId,
          isActive: updated.isActive,
          conflictTaskId: conflictTask?.id ?? null,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return { rule: updated, conflictTask };
    },
  );

  await revalidatePublicHospitalPages();
  return outcome;
}

export async function duplicateConsultantScheduleRuleByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly sourceRuleId: string;
    readonly targetDays: ReadonlyArray<1 | 2 | 3 | 4 | 5 | 6>;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<ConsultantScheduleEntity>> {
  requireStaffPermission(input.caller, 'schedules.manage', input.correlationId);
  const reads = uow.getReadRepositories().consultantGovernance;
  const source = await reads.findScheduleRuleById(input.sourceRuleId);
  if (!source) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: `Source schedule rule ${input.sourceRuleId} not found.`,
    });
  }

  const created: ConsultantScheduleEntity[] = [];
  for (const day of input.targetDays) {
    const rule = await createConsultantScheduleRuleByAdmin(
      {
        caller: input.caller,
        consultantId: source.consultantId,
        dayOfWeek: day,
        sessionId: source.sessionId,
        consultationType: source.consultationType,
        startTime24: source.startTime24,
        endTime24: source.endTime24,
        effectiveStartDate: source.effectiveStartDate,
        effectiveEndDate: source.effectiveEndDate,
        slotDurationMinutes: source.slotDurationMinutes,
        approvedCapacity: source.approvedCapacity,
        appointmentRequestEligible: source.appointmentRequestEligible,
        correlationId: input.correlationId,
        ipHash: input.ipHash,
      },
      uow,
    );
    created.push(rule);
  }
  return created;
}

export async function upsertCapacityRuleByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly ruleId?: string;
    readonly expectedVersion?: number;
    readonly consultantId: string;
    readonly consultationType: ConsultationTypeCode;
    readonly sessionId: 'morning' | 'evening';
    readonly specificDate?: string | null;
    readonly schedulingMode: ConsultantSchedulingMode;
    readonly maxConfirmedAppointments: number;
    readonly slotDurationMinutes?: number | null;
    readonly effectiveStartDate: string;
    readonly effectiveEndDate?: string | null;
    readonly isActive?: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<ConsultationCapacityRuleEntity> {
  requireStaffPermission(input.caller, 'schedules.manage', input.correlationId);
  if (!Number.isInteger(input.maxConfirmedAppointments) || input.maxConfirmedAppointments <= 0) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Capacity maximum must be a positive integer.',
    });
  }
  if (
    input.schedulingMode === 'exact_slot' &&
    (!input.slotDurationMinutes || input.slotDurationMinutes <= 0)
  ) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Exact slot scheduling mode requires positive slotDurationMinutes.',
    });
  }

  const now = (input.clock ?? systemClock).now();
  const todayIst = toHospitalIsoDate(now);
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const saved = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const allocations =
        await repos.consultantGovernance.listActiveAllocationsForConsultant(
          input.consultantId,
          todayIst,
        );
      const countByDate = new Map<string, number>();
      for (const al of allocations) {
        if (
          al.sessionId === input.sessionId &&
          (!input.specificDate || al.slotDate === input.specificDate)
        ) {
          countByDate.set(al.slotDate, (countByDate.get(al.slotDate) ?? 0) + 1);
        }
      }
      for (const [slotDate, count] of countByDate.entries()) {
        if (count > input.maxConfirmedAppointments) {
          await repos.consultantGovernance.createConflictTask({
            conflictType: 'CAPACITY_REDUCTION_BELOW_ALLOCATIONS',
            consultantId: input.consultantId,
            specialityId: null,
            conflictDate: slotDate,
            affectedAppointmentIds: allocations
              .filter((a) => a.slotDate === slotDate && a.sessionId === input.sessionId)
              .map((a) => a.appointmentId),
            sourceEntityType: 'consultation_capacity_rule',
            sourceEntityId: input.ruleId ?? null,
          });
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            correlationId: input.correlationId,
            internalMessage: `Cannot lower capacity below ${count} confirmed bookings already allocated on ${slotDate}; resolve conflicts first.`,
          });
        }
      }

      const rule = await repos.consultantGovernance.upsertCapacityRule({
        ruleId: input.ruleId,
        expectedVersion: input.expectedVersion,
        consultantId: input.consultantId,
        consultationType: input.consultationType,
        sessionId: input.sessionId,
        specificDate: input.specificDate ?? null,
        schedulingMode: input.schedulingMode,
        maxConfirmedAppointments: input.maxConfirmedAppointments,
        slotDurationMinutes: input.slotDurationMinutes ?? null,
        effectiveStartDate: input.effectiveStartDate,
        effectiveEndDate: input.effectiveEndDate ?? null,
        approvalStatus: 'approved',
        isActive: input.isActive ?? true,
        createdByStaffId: input.caller.staff.id,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'schedule.capacity_rule_saved',
        resourceType: 'consultation_capacity_rule',
        resourceId: rule.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          consultantId: rule.consultantId,
          sessionId: rule.sessionId,
          maxConfirmedAppointments: rule.maxConfirmedAppointments,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return rule;
    },
  );

  await revalidatePublicHospitalPages();
  return saved;
}

export async function updateHospitalOpdSettingsByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly expectedVersion: number;
    readonly appointmentRequestsEnabled?: boolean;
    readonly onlineConsultationEnabled?: boolean;
    readonly bookingWindowDays?: number;
    readonly generalOpeningInfo?: LocalizedText;
    readonly generalOpdInfo?: LocalizedText;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<HospitalSettingsRecord> {
  requireStaffPermission(input.caller, 'schedules.manage', input.correlationId);
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const updated = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const settings = await repos.adminQueries.updateHospitalSettings({
        hospitalKey: 'elite-hospital-tirupati',
        expectedVersion: input.expectedVersion,
        appointmentRequestsEnabled: input.appointmentRequestsEnabled,
        onlineConsultationEnabled: input.onlineConsultationEnabled,
        bookingWindowDays: input.bookingWindowDays,
        generalOpeningInfo: input.generalOpeningInfo,
        generalOpdInfo: input.generalOpdInfo,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'opd.general_settings_updated',
        resourceType: 'hospital_settings',
        resourceId: settings.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          bookingWindowDays: settings.bookingWindowDays,
          appointmentRequestsEnabled: settings.appointmentRequestsEnabled,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `ApprovedOPDInformationUpdated:settings:${settings.version}`,
        eventType: 'ApprovedOPDInformationUpdated',
        aggregateType: 'hospital_settings',
        aggregateId: settings.id,
        channel: 'internal_desk',
        payload: {
          resourceType: 'opd_schedule',
          resourceId: settings.id,
          action: 'hospital_opd_updated',
          approvedPublicSummary: {
            generalOpeningInfo: settings.generalOpeningInfo,
            generalOpdInfo: settings.generalOpdInfo,
          },
          publishedAtIso: new Date().toISOString(),
        },
        correlationId: input.correlationId,
      });

      return settings;
    },
  );
  await revalidatePublicHospitalPages();
  return updated;
}

export async function listLeaveRequestsForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId?: string;
    readonly status?: ConsultantLeaveStatus;
    readonly dateFromIso?: string;
    readonly dateToIso?: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<ConsultantLeaveRequestEntity>> {
  let scopedConsultantId = input.consultantId;
  if (hasStaffPermission(input.caller, 'schedules.read')) {
    // Authorised across all consultants
  } else if (hasStaffPermission(input.caller, 'schedules.request_leave')) {
    if (!input.caller.staff.linkedConsultantId) {
      throw new DomainError({
        code: 'ACCESS_DENIED',
        correlationId: input.correlationId,
        internalMessage: 'Self-service leave listing requires a linked consultant profile.',
      });
    }
    if (
      input.consultantId &&
      input.consultantId !== input.caller.staff.linkedConsultantId
    ) {
      throw new DomainError({
        code: 'ACCESS_DENIED',
        correlationId: input.correlationId,
        internalMessage: 'Consultants cannot list another consultant leave requests.',
      });
    }
    scopedConsultantId = input.caller.staff.linkedConsultantId;
  } else {
    requireStaffPermission(input.caller, 'schedules.read', input.correlationId);
  }

  return uow.getReadRepositories().consultantGovernance.listLeaveRequests({
    consultantId: scopedConsultantId,
    status: input.status,
    dateFromIso: input.dateFromIso,
    dateToIso: input.dateToIso,
  });
}

export async function submitConsultantLeaveRequest(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string;
    readonly leaveStartDate: string;
    readonly leaveEndDate: string;
    readonly isFullDay: boolean;
    readonly startTime24?: string | null;
    readonly endTime24?: string | null;
    readonly reasonCategory: ConsultantLeaveReasonCategory;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<ConsultantLeaveRequestEntity> {
  if (hasStaffPermission(input.caller, 'schedules.manage')) {
    // Admin may file leave on behalf of a consultant
  } else if (hasStaffPermission(input.caller, 'schedules.request_leave')) {
    if (
      !input.caller.staff.linkedConsultantId ||
      input.caller.staff.linkedConsultantId !== input.consultantId
    ) {
      throw new DomainError({
        code: 'ACCESS_DENIED',
        correlationId: input.correlationId,
        internalMessage: 'Consultants can only submit leave requests for their own profile.',
      });
    }
  } else {
    requireStaffPermission(input.caller, 'schedules.request_leave', input.correlationId);
  }

  if (
    !isValidIsoCalendarDate(input.leaveStartDate) ||
    !isValidIsoCalendarDate(input.leaveEndDate) ||
    input.leaveEndDate < input.leaveStartDate
  ) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Leave start and end dates are invalid.',
    });
  }

  if (!input.isFullDay) {
    if (
      !input.startTime24 ||
      !input.endTime24 ||
      !isValidTime24(input.startTime24) ||
      !isValidTime24(input.endTime24) ||
      compareTime24(input.startTime24, input.endTime24) >= 0
    ) {
      throw new DomainError({
        code: 'VALIDATION_ERROR',
        correlationId: input.correlationId,
        internalMessage: 'Partial-day leave requires a valid start and end window.',
      });
    }
  }

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const leave = await repos.consultantGovernance.createLeaveRequest({
        consultantId: input.consultantId,
        submittedByStaffId: input.caller.staff.id,
        leaveStartDate: input.leaveStartDate,
        leaveEndDate: input.leaveEndDate,
        isFullDay: input.isFullDay,
        startTime24: input.isFullDay ? null : (input.startTime24 ?? null),
        endTime24: input.isFullDay ? null : (input.endTime24 ?? null),
        reasonCategory: input.reasonCategory,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'schedule.leave_requested',
        resourceType: 'consultant_leave_request',
        resourceId: leave.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          consultantId: leave.consultantId,
          leaveStartDate: leave.leaveStartDate,
          leaveEndDate: leave.leaveEndDate,
          reasonCategory: leave.reasonCategory,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return leave;
    },
  );
}

export async function assessLeaveImpactForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly leaveId: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly leave: ConsultantLeaveRequestEntity;
  readonly overlappingLeaveCount: number;
  readonly affectedScheduleCount: number;
  readonly affectedConfirmedAppointments: ReadonlyArray<AppointmentEntity>;
  readonly affectedPendingProposalCount: number;
}> {
  requireStaffPermission(input.caller, 'schedules.read', input.correlationId);
  const repos = uow.getReadRepositories();
  const leave = await repos.consultantGovernance.findLeaveRequestById(input.leaveId);
  if (!leave) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: `Leave request ${input.leaveId} not found.`,
    });
  }

  const [existingLeaves, schedules, confirmedAllocations, calWindow] =
    await Promise.all([
      repos.consultantGovernance.listLeaveRequests({
        consultantId: leave.consultantId,
      }),
      repos.consultantGovernance.listSchedulesByConsultant(leave.consultantId),
      repos.consultantGovernance.listActiveAllocationsForConsultant(
        leave.consultantId,
        leave.leaveStartDate,
        leave.leaveEndDate,
      ),
      repos.receptionOps.listCalendarWindowData({
        dateFromIso: leave.leaveStartDate,
        dateToIso: leave.leaveEndDate,
        consultantId: leave.consultantId,
      }),
    ]);

  const impact = assessLeaveImpactAgainstOperations({
    leaveStartDate: leave.leaveStartDate,
    leaveEndDate: leave.leaveEndDate,
    isFullDay: leave.isFullDay,
    startTime24: leave.startTime24,
    endTime24: leave.endTime24,
    existingLeaves,
    schedules,
    confirmedAllocations,
    excludeLeaveId: leave.id,
  });

  const affectedIds = new Set(impact.affectedAllocations.map((a) => a.appointmentId));
  const affectedConfirmedAppointments = calWindow.appointments.filter((a) =>
    affectedIds.has(a.id),
  );
  const affectedPendingProposalCount = calWindow.appointments.filter(
    (a) =>
      a.status === 'RESCHEDULE_PROPOSED' &&
      a.assignedConsultantId === leave.consultantId &&
      a.preferredDate >= leave.leaveStartDate &&
      a.preferredDate <= leave.leaveEndDate,
  ).length;

  return {
    leave,
    overlappingLeaveCount: impact.overlappingApprovedLeaves.length,
    affectedScheduleCount: impact.affectedScheduleRules.length,
    affectedConfirmedAppointments,
    affectedPendingProposalCount,
  };
}

export async function reviewConsultantLeaveRequest(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly leaveId: string;
    readonly expectedVersion: number;
    readonly decision: 'approve' | 'decline' | 'withdraw' | 'cancel';
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly leave: ConsultantLeaveRequestEntity;
  readonly conflictTasksCreated: ReadonlyArray<ScheduleConflictTaskEntity>;
}> {
  const reads = uow.getReadRepositories();
  const leaveBefore = await reads.consultantGovernance.findLeaveRequestById(input.leaveId);
  if (!leaveBefore) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: `Leave request ${input.leaveId} not found.`,
    });
  }

  if (input.decision === 'withdraw') {
    const canManage = hasStaffPermission(input.caller, 'schedules.review_leave');
    const isSelf =
      hasStaffPermission(input.caller, 'schedules.request_leave') &&
      input.caller.staff.linkedConsultantId === leaveBefore.consultantId;
    if (!canManage && !isSelf) {
      throw new DomainError({
        code: 'ACCESS_DENIED',
        correlationId: input.correlationId,
        internalMessage: 'Not authorised to withdraw this leave request.',
      });
    }
  } else {
    requireStaffPermission(input.caller, 'schedules.review_leave', input.correlationId);
    if (
      input.caller.staff.linkedConsultantId &&
      input.caller.staff.linkedConsultantId === leaveBefore.consultantId &&
      input.decision === 'approve'
    ) {
      throw new DomainError({
        code: 'ACCESS_DENIED',
        correlationId: input.correlationId,
        internalMessage: 'Consultants cannot approve their own leave requests.',
      });
    }
  }

  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const nextStatus: ConsultantLeaveStatus =
    input.decision === 'approve'
      ? 'APPROVED'
      : input.decision === 'decline'
        ? 'DECLINED'
        : input.decision === 'withdraw'
          ? 'WITHDRAWN'
          : 'CANCELLED';

  const result = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const [existingLeaves, schedules, confirmedAllocations, calWindow] =
        await Promise.all([
          repos.consultantGovernance.listLeaveRequests({
            consultantId: leaveBefore.consultantId,
          }),
          repos.consultantGovernance.listSchedulesByConsultant(leaveBefore.consultantId),
          repos.consultantGovernance.listActiveAllocationsForConsultant(
            leaveBefore.consultantId,
            leaveBefore.leaveStartDate,
            leaveBefore.leaveEndDate,
          ),
          repos.receptionOps.listCalendarWindowData({
            dateFromIso: leaveBefore.leaveStartDate,
            dateToIso: leaveBefore.leaveEndDate,
            consultantId: leaveBefore.consultantId,
          }),
        ]);

      const impact = assessLeaveImpactAgainstOperations({
        leaveStartDate: leaveBefore.leaveStartDate,
        leaveEndDate: leaveBefore.leaveEndDate,
        isFullDay: leaveBefore.isFullDay,
        startTime24: leaveBefore.startTime24,
        endTime24: leaveBefore.endTime24,
        existingLeaves,
        schedules,
        confirmedAllocations,
        excludeLeaveId: leaveBefore.id,
      });

      const affectedPendingProposalCount = calWindow.appointments.filter(
        (a) =>
          a.status === 'RESCHEDULE_PROPOSED' &&
          a.assignedConsultantId === leaveBefore.consultantId &&
          a.preferredDate >= leaveBefore.leaveStartDate &&
          a.preferredDate <= leaveBefore.leaveEndDate,
      ).length;

      const updatedLeave =
        await repos.consultantGovernance.updateLeaveRequestDecision({
          leaveId: leaveBefore.id,
          expectedVersion: input.expectedVersion,
          nextStatus,
          reviewedByStaffId: input.caller.staff.id,
          reviewedAt: now,
          operationalImpactSummary: {
            overlappingLeaveCount: impact.overlappingApprovedLeaves.length,
            affectedScheduleCount: impact.affectedScheduleRules.length,
            affectedConfirmedAppointmentCount: impact.affectedAllocations.length,
            affectedPendingProposalCount,
          },
        });

      const conflictTasksCreated: ScheduleConflictTaskEntity[] = [];
      if (nextStatus === 'APPROVED' && impact.affectedAllocations.length > 0) {
        // Section 28/32: Group affected confirmed appointments by date into conflict tasks — NEVER cancel silently.
        const byDate = new Map<string, string[]>();
        for (const alloc of impact.affectedAllocations) {
          const list = byDate.get(alloc.slotDate) ?? [];
          list.push(alloc.appointmentId);
          byDate.set(alloc.slotDate, list);
        }
        for (const [dateIso, appointmentIds] of byDate.entries()) {
          const task = await repos.consultantGovernance.createConflictTask({
            conflictType: 'LEAVE_AFFECTING_APPOINTMENTS',
            consultantId: leaveBefore.consultantId,
            specialityId: null,
            conflictDate: dateIso,
            affectedAppointmentIds: appointmentIds,
            sourceEntityType: 'consultant_leave_request',
            sourceEntityId: updatedLeave.id,
          });
          conflictTasksCreated.push(task);
        }
      }

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: `schedule.leave_${nextStatus.toLowerCase()}`,
        resourceType: 'consultant_leave_request',
        resourceId: updatedLeave.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          consultantId: updatedLeave.consultantId,
          nextStatus,
          affectedConfirmedCount: impact.affectedAllocations.length,
          conflictTasksCreated: conflictTasksCreated.length,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      if (nextStatus === 'APPROVED') {
        await repos.outbox.enqueue({
          idempotencyKey: `ConsultantLeaveApproved:${updatedLeave.id}:v${updatedLeave.version}`,
          eventType: 'ConsultantLeaveApproved',
          aggregateType: 'consultant',
          aggregateId: updatedLeave.consultantId,
          channel: 'internal_desk',
          payload: {
            resourceType: 'opd_schedule',
            resourceId: updatedLeave.consultantId,
            action: 'leave_approved',
            approvedPublicSummary: {
              leaveStartDate: updatedLeave.leaveStartDate,
              leaveEndDate: updatedLeave.leaveEndDate,
              isFullDay: updatedLeave.isFullDay,
            },
            publishedAtIso: now.toISOString(),
          },
          correlationId: input.correlationId,
        });
      }

      return { leave: updatedLeave, conflictTasksCreated };
    },
  );

  if (nextStatus === 'APPROVED' || nextStatus === 'CANCELLED') {
    await revalidatePublicHospitalPages();
  }
  return result;
}

export async function listScheduleExceptionsForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId?: string;
    readonly dateFromIso?: string;
    readonly dateToIso?: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<ScheduleExceptionEntity>> {
  requireStaffPermission(input.caller, 'schedules.read', input.correlationId);
  return uow.getReadRepositories().consultantGovernance.listScheduleExceptions({
    consultantId: input.consultantId,
    dateFromIso: input.dateFromIso,
    dateToIso: input.dateToIso,
  });
}

export async function createScheduleExceptionByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly consultantId: string | null;
    readonly exceptionDate: string;
    readonly exceptionType: ScheduleExceptionType;
    readonly sessionScope: 'morning' | 'evening' | 'all';
    readonly overrideStartTime24?: string | null;
    readonly overrideEndTime24?: string | null;
    readonly replacementCapacity?: number | null;
    readonly internalReason?: string | null;
    readonly publicNote?: LocalizedText | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly exception: ScheduleExceptionEntity;
  readonly conflictTask: ScheduleConflictTaskEntity | null;
}> {
  requireStaffPermission(input.caller, 'schedules.manage', input.correlationId);
  if (!isValidIsoCalendarDate(input.exceptionDate)) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Invalid exceptionDate.',
    });
  }

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const outcome = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const existing =
        await repos.consultantGovernance.listScheduleExceptions({
          consultantId: input.consultantId ?? undefined,
          dateFromIso: input.exceptionDate,
          dateToIso: input.exceptionDate,
        });
      if (
        doesExceptionConflictWithExisting(
          {
            consultantId: input.consultantId,
            exceptionDate: input.exceptionDate,
            sessionScope: input.sessionScope,
            exceptionType: input.exceptionType,
          },
          existing,
        )
      ) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          correlationId: input.correlationId,
          internalMessage:
            'An active schedule exception already covers this consultant/date/session.',
        });
      }

      const exception = await repos.consultantGovernance.createScheduleException({
        consultantId: input.consultantId,
        exceptionDate: input.exceptionDate,
        exceptionType: input.exceptionType,
        sessionScope: input.sessionScope,
        overrideStartTime24: input.overrideStartTime24 ?? null,
        overrideEndTime24: input.overrideEndTime24 ?? null,
        replacementCapacity: input.replacementCapacity ?? null,
        internalReason: input.internalReason?.trim() || null,
        publicNote: input.publicNote ?? null,
        approvalStatus: 'approved',
      });

      let conflictTask: ScheduleConflictTaskEntity | null = null;
      if (
        input.consultantId &&
        (input.exceptionType === 'leave' ||
          input.exceptionType === 'unavailable' ||
          input.exceptionType === 'temporary_closure')
      ) {
        const allocations =
          await repos.consultantGovernance.listActiveAllocationsForConsultant(
            input.consultantId,
            input.exceptionDate,
            input.exceptionDate,
          );
        const matched = allocations.filter(
          (al) =>
            input.sessionScope === 'all' || al.sessionId === input.sessionScope,
        );
        if (matched.length > 0) {
          conflictTask = await repos.consultantGovernance.createConflictTask({
            conflictType: 'CONFLICTING_EXCEPTIONS',
            consultantId: input.consultantId,
            specialityId: null,
            conflictDate: input.exceptionDate,
            affectedAppointmentIds: matched.map((a) => a.appointmentId),
            sourceEntityType: 'schedule_exception',
            sourceEntityId: exception.id,
          });
        }
      }

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'schedule.exception_created',
        resourceType: 'schedule_exception',
        resourceId: exception.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          consultantId: exception.consultantId,
          exceptionDate: exception.exceptionDate,
          exceptionType: exception.exceptionType,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return { exception, conflictTask };
    },
  );

  await revalidatePublicHospitalPages();
  return outcome;
}

export async function listHospitalClosuresForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly dateFromIso?: string;
    readonly dateToIso?: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<HospitalClosureEntity>> {
  requireStaffPermission(input.caller, 'schedules.read', input.correlationId);
  return uow.getReadRepositories().consultantGovernance.listHospitalClosures({
    dateFromIso: input.dateFromIso,
    dateToIso: input.dateToIso,
  });
}

export async function createHospitalClosureByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly closureDate: string;
    readonly serviceScope: HospitalClosureEntity['serviceScope'];
    readonly specialityId?: string | null;
    readonly sessionId?: 'morning' | 'evening' | null;
    readonly publicInfo?: LocalizedText | null;
    readonly internalReason?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly closure: HospitalClosureEntity;
  readonly conflictTask: ScheduleConflictTaskEntity | null;
}> {
  requireStaffPermission(input.caller, 'schedules.manage', input.correlationId);
  if (!isValidIsoCalendarDate(input.closureDate)) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Invalid closureDate.',
    });
  }

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const outcome = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const closure = await repos.consultantGovernance.createHospitalClosure({
        closureDate: input.closureDate,
        serviceScope: input.serviceScope,
        specialityId: input.specialityId ?? null,
        sessionId: input.sessionId ?? null,
        publicInfo: input.publicInfo ?? null,
        internalReason: input.internalReason?.trim() || null,
        approvalStatus: 'approved',
      });

      const cal = await repos.receptionOps.listCalendarWindowData({
        dateFromIso: input.closureDate,
        dateToIso: input.closureDate,
        specialityId: input.specialityId ?? undefined,
      });
      const affected = collectFutureAffectedAppointments(
        cal.activeAllocations.filter(
          (al) => !input.sessionId || al.sessionId === input.sessionId,
        ),
        cal.appointments,
        input.closureDate,
      );

      let conflictTask: ScheduleConflictTaskEntity | null = null;
      if (affected.length > 0) {
        conflictTask = await repos.consultantGovernance.createConflictTask({
          conflictType: 'SCHEDULE_CHANGE_AFFECTING_ALLOCATIONS',
          consultantId: null,
          specialityId: input.specialityId ?? null,
          conflictDate: input.closureDate,
          affectedAppointmentIds: affected.map((item) => item.appointment.id),
          sourceEntityType: 'hospital_closure',
          sourceEntityId: closure.id,
        });
      }

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'schedule.hospital_closure_created',
        resourceType: 'hospital_closure',
        resourceId: closure.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          closureDate: closure.closureDate,
          serviceScope: closure.serviceScope,
          affectedAppointments: affected.length,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `ApprovedOPDInformationUpdated:closure:${closure.id}`,
        eventType: 'ApprovedOPDInformationUpdated',
        aggregateType: 'hospital_closure',
        aggregateId: closure.id,
        channel: 'internal_desk',
        payload: {
          resourceType: 'opd_schedule',
          resourceId: closure.id,
          action: 'closure_created',
          approvedPublicSummary: {
            closureDate: closure.closureDate,
            serviceScope: closure.serviceScope,
            publicInfo: closure.publicInfo,
          },
          publishedAtIso: new Date().toISOString(),
        },
        correlationId: input.correlationId,
      });

      return { closure, conflictTask };
    },
  );

  await revalidatePublicHospitalPages();
  return outcome;
}

export async function toggleHospitalClosureByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly closureId: string;
    readonly isActive: boolean;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<HospitalClosureEntity> {
  requireStaffPermission(input.caller, 'schedules.manage', input.correlationId);
  const updated = await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) =>
      repos.consultantGovernance.updateHospitalClosureStatus({
        closureId: input.closureId,
        isActive: input.isActive,
        approvalStatus: 'approved',
      }),
  );
  await revalidatePublicHospitalPages();
  return updated;
}

export async function getConsolidatedScheduleCalendarForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly dateFromIso: string;
    readonly dateToIso: string;
    readonly consultantId?: string;
    readonly specialityId?: string;
    readonly consultationType?: ConsultationTypeCode;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<ConsolidatedScheduleCalendarDTO> {
  let consultantFilter = input.consultantId;
  if (hasStaffPermission(input.caller, 'schedules.read')) {
    // Authorised hospital-wide view
  } else if (hasStaffPermission(input.caller, 'schedules.request_leave')) {
    if (!input.caller.staff.linkedConsultantId) {
      throw new DomainError({
        code: 'ACCESS_DENIED',
        correlationId: input.correlationId,
        internalMessage: 'Scoped schedule view requires a linked consultant.',
      });
    }
    consultantFilter = input.caller.staff.linkedConsultantId;
  } else {
    requireStaffPermission(input.caller, 'schedules.read', input.correlationId);
  }

  return uow
    .getReadRepositories()
    .consultantGovernance.getConsolidatedScheduleCalendar({
      dateFromIso: input.dateFromIso,
      dateToIso: input.dateToIso,
      consultantId: consultantFilter,
      specialityId: input.specialityId,
      consultationType: input.consultationType,
    });
}

export async function listScheduleConflictTasksForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly resolutionStatus?: 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
    readonly consultantId?: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<ScheduleConflictTaskEntity>> {
  requireStaffPermission(input.caller, 'schedules.read', input.correlationId);
  return uow.getReadRepositories().consultantGovernance.listConflictTasks({
    resolutionStatus: input.resolutionStatus,
    consultantId: input.consultantId,
  });
}

export async function resolveScheduleConflictTaskByAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly conflictId: string;
    readonly expectedVersion: number;
    readonly nextResolutionStatus: 'IN_REVIEW' | 'RESOLVED';
    readonly appointmentAction?: {
      readonly appointmentId: string;
      readonly expectedAppointmentVersion: number;
      readonly actionType: 'propose_reschedule' | 'cancel';
      readonly proposedConsultantId?: string;
      readonly proposedDate?: string;
      readonly proposedSession?: 'morning' | 'evening';
      readonly reasonCode?: string;
    };
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<ScheduleConflictTaskEntity> {
  requireStaffPermission(input.caller, 'schedules.manage', input.correlationId);

  if (input.appointmentAction) {
    if (input.appointmentAction.actionType === 'propose_reschedule') {
      if (
        !input.appointmentAction.proposedConsultantId ||
        !input.appointmentAction.proposedDate ||
        !input.appointmentAction.proposedSession
      ) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage:
            'Reschedule resolution requires proposedConsultantId, proposedDate, and proposedSession.',
        });
      }
      await proposeRescheduleByReception(
        {
          caller: input.caller,
          appointmentId: input.appointmentAction.appointmentId,
          expectedAppointmentVersion:
            input.appointmentAction.expectedAppointmentVersion,
          proposedConsultantId: input.appointmentAction.proposedConsultantId,
          proposedDate: input.appointmentAction.proposedDate,
          proposedSession: input.appointmentAction.proposedSession,
          allocationMode: 'session_capacity',
          reasonCode:
            input.appointmentAction.reasonCode ?? 'schedule_conflict_reschedule',
          correlationId: input.correlationId,
          ipHash: input.ipHash,
          clock: input.clock,
        },
        uow,
      );
    } else {
      await cancelOrDeclineAppointmentByReception(
        {
          caller: input.caller,
          appointmentId: input.appointmentAction.appointmentId,
          expectedVersion: input.appointmentAction.expectedAppointmentVersion,
          nextStatus: 'CANCELLED',
          reasonCode:
            input.appointmentAction.reasonCode ?? 'schedule_conflict_cancelled',
          correlationId: input.correlationId,
          ipHash: input.ipHash,
          clock: input.clock,
        },
        uow,
      );
    }
  }

  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const resolved =
        await repos.consultantGovernance.updateConflictTaskResolution({
          conflictId: input.conflictId,
          expectedVersion: input.expectedVersion,
          resolutionStatus: input.nextResolutionStatus,
          resolvedByStaffId:
            input.nextResolutionStatus === 'RESOLVED' ? input.caller.staff.id : null,
          resolvedAt: input.nextResolutionStatus === 'RESOLVED' ? now : null,
        });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'schedule.conflict_updated',
        resourceType: 'schedule_conflict_task',
        resourceId: resolved.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          resolutionStatus: resolved.resolutionStatus,
          appointmentActionTaken: Boolean(input.appointmentAction),
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return resolved;
    },
  );
}
