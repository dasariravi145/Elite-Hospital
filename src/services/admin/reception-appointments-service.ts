import 'server-only';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import {
  evaluateAvailabilityState,
  validateBookingEligibilityRules,
} from '@/domain/appointments/business-rules';
import {
  buildConfirmedIstSlotRange,
  buildConsultantDisplayLabel,
  evaluateReceptionCheckInEligibility,
  formatIstTime24,
  resolveApprovedSessionWindowTimes,
} from '@/domain/appointments/reception-rules';
import {
  sanitizeOperationalNoteText,
  toAdminAppointmentDetailDTO,
  toAdminAppointmentListItemDTO,
} from '@/domain/appointments/reception-dto-mappers';
import {
  APPOINTMENT_STATUS_DISPLAY,
  assertValidAppointmentTransition,
} from '@/domain/appointments/state-machine';
import {
  RECEPTION_ASSISTED_REQUEST_SOURCES,
  type AdminAppointmentDTO,
  type AdminAppointmentDetailDTO,
  type AdminAppointmentListItemDTO,
  type AdminCalendarEventDTO,
  type AdminCalendarScheduleSummaryDTO,
  type AppointmentEntity,
  type AppointmentLifecycleStatus,
  type AppointmentOperationalNoteCategory,
  type AppointmentOperationalReportDTO,
  type AppointmentQueueEntryEntity,
  type AppointmentQueueStatus,
  type AppointmentRequestSource,
  type ConsultantEntity,
  type ConsultationSessionPreference,
  type ConsultationTypeCode,
  type PatientChangeRequestStatus,
  type PatientChangeRequestType,
  type PublicAppointmentDTO,
  type ReceptionAssistedRequestSource,
  type RescheduleProposalEntity,
  type SpecialityEntity,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import {
  addCalendarDaysIso,
  type Clock,
  compareTime24,
  getHospitalWeekday,
  isValidIsoCalendarDate,
  isValidTime24,
  systemClock,
  toHospitalIsoDate,
} from '@/lib/date-time/hospital-time';
import { maskPhoneNumber } from '@/lib/formatting';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import {
  confirmAppointmentRequest,
  transitionAppointmentStatus,
} from '@/services/appointments/appointment-lifecycle-service';
import { createAppointmentRequest } from '@/services/appointments/create-appointment-request-service';
import type { LocalizedText } from '@/types/i18n';
import { containsAadhaarNumber } from '@/validation/common';
import {
  hasStaffPermission,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from './staff-authorisation-service';

const RECEPTION_NOTE_BLOCKED_CLINICAL_RE =
  /\b(chest pain|shortness of breath|difficulty breathing|prescription|diagnosis|symptom|dosage|mg tablet|medical report|uhid|insurance policy|pan card|aadhaar)\b/i;

export interface AppointmentDirectoryReadScope {
  readonly mode: 'full' | 'consultant_scoped';
  readonly assignedConsultantIdFilter?: string;
}

export function resolveAppointmentReadScope(
  caller: AuthenticatedStaffContext,
  correlationId: string,
): AppointmentDirectoryReadScope {
  if (hasStaffPermission(caller, 'appointments.read')) {
    return { mode: 'full' };
  }
  if (hasStaffPermission(caller, 'appointments.read_assigned')) {
    if (!caller.staff.linkedConsultantId) {
      throw new DomainError({
        code: 'ACCESS_DENIED',
        correlationId,
        internalMessage:
          'Consultant-scoped appointment access requires a linked consultant identifier.',
      });
    }
    return {
      mode: 'consultant_scoped',
      assignedConsultantIdFilter: caller.staff.linkedConsultantId,
    };
  }
  throw new DomainError({
    code: 'ACCESS_DENIED',
    correlationId,
    internalMessage: 'Caller lacks appointment read permissions.',
  });
}

function assertAppointmentAccessScope(
  caller: AuthenticatedStaffContext,
  appointment: AppointmentEntity,
  correlationId: string,
): AppointmentDirectoryReadScope {
  const scope = resolveAppointmentReadScope(caller, correlationId);
  if (
    scope.mode === 'consultant_scoped' &&
    appointment.assignedConsultantId !== scope.assignedConsultantIdFilter
  ) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId,
      internalMessage:
        'Consultants may only inspect appointments assigned directly to their own consultant identifier.',
    });
  }
  return scope;
}

function canAuthorOrViewOperationalNotes(
  caller: AuthenticatedStaffContext,
): boolean {
  return (
    hasStaffPermission(caller, 'appointments.read') ||
    hasStaffPermission(caller, 'appointments.review') ||
    hasStaffPermission(caller, 'appointments.confirm') ||
    hasStaffPermission(caller, 'appointments.reschedule') ||
    hasStaffPermission(caller, 'appointments.cancel') ||
    hasStaffPermission(caller, 'appointments.check_in')
  );
}

export async function listAdminAppointmentsDirectory(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly correlationId: string;
    readonly search?: string;
    readonly status?: AppointmentLifecycleStatus;
    readonly statuses?: ReadonlyArray<AppointmentLifecycleStatus>;
    readonly requestSource?: AppointmentRequestSource;
    readonly specialityId?: string;
    readonly consultantId?: string;
    readonly preferredDate?: string;
    readonly dateFromIst?: string;
    readonly dateToIst?: string;
    readonly session?: ConsultationSessionPreference;
    readonly onlyPendingChangeRequests?: boolean;
    readonly onlyUnassigned?: boolean;
    readonly limit: number;
    readonly offset: number;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly items: ReadonlyArray<AdminAppointmentListItemDTO>;
  readonly totalCount: number;
  readonly specialities: ReadonlyArray<{
    readonly id: string;
    readonly slug: string;
    readonly name: LocalizedText;
  }>;
  readonly consultants: ReadonlyArray<{
    readonly id: string;
    readonly displayName: string;
    readonly primarySpecialityId: string;
    readonly additionalSpecialityIds: ReadonlyArray<string>;
  }>;
  readonly scopeMode: AppointmentDirectoryReadScope['mode'];
}> {
  const scope = resolveAppointmentReadScope(input.caller, input.correlationId);
  const repos = uow.getReadRepositories();

  const [result, specialities, consultants] = await Promise.all([
    repos.receptionOps.listAppointmentsDirectory({
      search: input.search,
      status: input.status,
      statuses: input.statuses,
      requestSource: input.requestSource,
      specialityId: input.specialityId,
      consultantId:
        scope.mode === 'consultant_scoped'
          ? scope.assignedConsultantIdFilter
          : input.consultantId,
      assignedConsultantIdFilter: scope.assignedConsultantIdFilter,
      preferredDate: input.preferredDate,
      dateFromIst: input.dateFromIst,
      dateToIst: input.dateToIst,
      session: input.session,
      onlyPendingChangeRequests: input.onlyPendingChangeRequests,
      onlyUnassigned: input.onlyUnassigned,
      pagination: { limit: input.limit, offset: input.offset },
    }),
    repos.receptionOps.listOperationalSpecialities(),
    repos.receptionOps.listOperationalConsultants(),
  ]);

  return {
    items: result.items.map((row) =>
      toAdminAppointmentListItemDTO({
        appointment: row.appointment,
        patient: row.patient,
        speciality: row.speciality,
        consultant: row.consultant,
        pendingChangeRequestCount: row.pendingChangeRequestCount,
        pendingRescheduleProposalCount: row.pendingRescheduleProposalCount,
        queueEntry: row.queueEntry,
      }),
    ),
    totalCount: result.totalCount,
    specialities: specialities.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
    })),
    consultants: consultants
      .filter((c) =>
        scope.mode === 'consultant_scoped'
          ? c.id === scope.assignedConsultantIdFilter
          : true,
      )
      .map((c) => ({
        id: c.id,
        displayName: buildConsultantDisplayLabel(c) ?? c.fullName,
        primarySpecialityId: c.primarySpecialityId,
        additionalSpecialityIds: c.additionalSpecialityIds,
      })),
    scopeMode: scope.mode,
  };
}

export async function getAdminAppointmentDetail(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<AdminAppointmentDetailDTO> {
  const repos = uow.getReadRepositories();
  const dossier = await repos.receptionOps.findAppointmentDossier(
    input.appointmentId,
  );
  if (!dossier) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: `Appointment ${input.appointmentId} not found.`,
    });
  }

  const scope = assertAppointmentAccessScope(
    input.caller,
    dossier.appointment,
    input.correlationId,
  );

  const includeNotes = canAuthorOrViewOperationalNotes(input.caller);

  return toAdminAppointmentDetailDTO({
    appointment: dossier.appointment,
    patient: dossier.patient,
    speciality: dossier.speciality,
    consultant: dossier.consultant,
    allocations: dossier.allocations,
    statusHistory: dossier.statusHistory,
    changeRequests: dossier.changeRequests,
    rescheduleProposals: dossier.rescheduleProposals,
    operationalNotes: includeNotes ? dossier.operationalNotes : [],
    queueEntry: dossier.queueEntry,
    includeFullContactDetails:
      scope.mode === 'full' || scope.mode === 'consultant_scoped',
  });
}

export async function createReceptionAssistedAppointment(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly payload: {
      readonly idempotencyKey: string;
      readonly patientFullName: string;
      readonly patientPhone: string;
      readonly patientEmail?: string;
      readonly isRepresentedPatient: boolean;
      readonly representativeName?: string;
      readonly representativeRelationship?:
      | 'parent'
      | 'guardian'
      | 'family_carer'
      | 'authorised_representative';
      readonly specialitySlug: string;
      readonly requestedConsultantId?: string | null;
      readonly consultationType: ConsultationTypeCode;
      readonly requestSource: ReceptionAssistedRequestSource;
      readonly preferredDate: string;
      readonly preferredSession: ConsultationSessionPreference;
      readonly preferredLanguage: 'en' | 'te';
      readonly privacyAcknowledged: true;
      readonly privacyPolicyVersionTag: string;
      readonly communicationPreferences?: {
        readonly allowPhoneCalls: boolean;
        readonly allowSms: boolean;
        readonly allowEmail: boolean;
        readonly allowWhatsappTransactional: boolean;
        readonly allowMarketingCommunications: boolean;
      };
    };
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<PublicAppointmentDTO> {
  requireStaffPermission(input.caller, 'appointments.create', input.correlationId);

  if (
    !RECEPTION_ASSISTED_REQUEST_SOURCES.includes(input.payload.requestSource)
  ) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: `Unsupported reception booking source: ${String(input.payload.requestSource)}.`,
    });
  }

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  if (actorType !== 'reception_staff' && actorType !== 'administrator') {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Reception or administrator authority required.',
    });
  }

  return createAppointmentRequest(input.payload, uow, {
    correlationId: input.correlationId,
    ipHash: input.ipHash,
    clock: input.clock,
    staffActor: {
      actorType,
      staffId: input.caller.staff.id,
    },
    allowWhenPublicRequestsPaused: true,
  });
}

export async function moveAppointmentToUnderReview(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly expectedVersion: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<AdminAppointmentDTO> {
  requireStaffPermission(input.caller, 'appointments.review', input.correlationId);

  return transitionAppointmentStatus(
    {
      appointmentId: input.appointmentId,
      expectedVersion: input.expectedVersion,
      nextStatus: 'UNDER_REVIEW',
      actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
      actorId: input.caller.staff.id,
      reasonCode: 'reception_moved_to_review',
      patientFacingMessage:
        APPOINTMENT_STATUS_DISPLAY.UNDER_REVIEW.defaultPatientMessage,
      correlationId: input.correlationId,
      ipHash: input.ipHash,
    },
    uow,
  );
}

export async function assignAppointmentConsultant(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly consultantId: string;
    readonly expectedVersion: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<AppointmentEntity> {
  if (
    !hasStaffPermission(input.caller, 'appointments.confirm') &&
    !hasStaffPermission(input.caller, 'appointments.review')
  ) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Consultant assignment permission required.',
    });
  }

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const [appointment, consultant] = await Promise.all([
        repos.appointments.findById(input.appointmentId),
        repos.consultants.findById(input.consultantId),
      ]);

      if (!appointment || !consultant) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Appointment or consultant record not found.',
        });
      }

      if (
        !consultant.isActive ||
        consultant.verificationStatus !== 'verified' ||
        !consultant.appointmentRequestEligible
      ) {
        throw new DomainError({
          code: 'CONSULTANT_NOT_ELIGIBLE',
          correlationId: input.correlationId,
          internalMessage:
            'Only active, verified, appointment-eligible consultants can be assigned.',
        });
      }

      const belongsToSpeciality =
        consultant.primarySpecialityId === appointment.specialityId ||
        consultant.additionalSpecialityIds.includes(appointment.specialityId);
      if (!belongsToSpeciality) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage:
            'Selected consultant does not belong to the requested appointment speciality.',
        });
      }

      if (
        appointment.status !== 'REQUESTED' &&
        appointment.status !== 'UNDER_REVIEW' &&
        appointment.status !== 'RESCHEDULE_PROPOSED'
      ) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: `Cannot reassign consultant on ${appointment.status} booking without confirmed reschedule.`,
        });
      }

      const nextStatus: AppointmentLifecycleStatus =
        appointment.status === 'REQUESTED' ? 'UNDER_REVIEW' : appointment.status;

      const updated = await repos.appointments.updateWithOptimisticLock({
        appointmentId: appointment.id,
        expectedVersion: input.expectedVersion,
        patch: {
          status: nextStatus,
          assignedConsultantId: consultant.id,
          receptionVerifiedBy: input.caller.staff.id,
        },
      });

      await repos.statusHistory.append({
        appointmentId: appointment.id,
        previousStatus: appointment.status,
        newStatus: nextStatus,
        actorType,
        actorId: input.caller.staff.id,
        reasonCode: 'reception_consultant_assigned',
        patientFacingMessage: appointment.patientFacingMessage,
        correlationId: input.correlationId,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'appointment.consultant_assigned',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          consultantId: consultant.id,
          previousStatus: appointment.status,
          newStatus: updated.status,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `AppointmentConsultantAssigned:${updated.id}:v${updated.version}`,
        eventType: 'AppointmentConsultantAssigned',
        aggregateType: 'appointment',
        aggregateId: updated.id,
        channel: 'internal_desk',
        payload: {
          appointmentId: updated.id,
          referenceCode: updated.referenceCode,
          consultantId: consultant.id,
        },
        correlationId: input.correlationId,
      });

      return updated;
    },
  );
}

export async function confirmAppointmentByReception(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly expectedVersion: number;
    readonly consultantId: string;
    readonly confirmedDate: string;
    readonly sessionId: 'morning' | 'evening';
    readonly allocationMode: 'exact_slot' | 'session_capacity';
    readonly startTime24?: string;
    readonly endTime24?: string;
    readonly documentedReceptionConfirmation?: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly appointment: AdminAppointmentDTO;
  readonly allocationId: string;
}> {
  requireStaffPermission(input.caller, 'appointments.confirm', input.correlationId);

  if (!isValidIsoCalendarDate(input.confirmedDate)) {
    throw new DomainError({
      code: 'INVALID_APPOINTMENT_DATE',
      correlationId: input.correlationId,
      internalMessage: `Invalid confirmation date: ${input.confirmedDate}`,
    });
  }

  const defaultWindow = resolveApprovedSessionWindowTimes(input.sessionId);
  const startTime24 = input.startTime24 ?? defaultWindow.startTime24;
  const endTime24 = input.endTime24 ?? defaultWindow.endTime24;

  if (
    !isValidTime24(startTime24) ||
    !isValidTime24(endTime24) ||
    compareTime24(startTime24, endTime24) >= 0
  ) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Invalid consultation start/end time window.',
    });
  }

  const { startAt, endAt } = buildConfirmedIstSlotRange({
    dateIso: input.confirmedDate,
    startTime24,
    endTime24,
  });

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const reads = uow.getReadRepositories();
  const dossierBefore = await reads.receptionOps.findAppointmentDossier(
    input.appointmentId,
  );
  if (!dossierBefore) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: `Appointment ${input.appointmentId} not found.`,
    });
  }

  const isRescheduleProposed =
    dossierBefore.appointment.status === 'RESCHEDULE_PROPOSED';

  const confirmed = await confirmAppointmentRequest(
    {
      appointmentId: input.appointmentId,
      expectedVersion: input.expectedVersion,
      assignedConsultantId: input.consultantId,
      slotDate: input.confirmedDate,
      sessionId: input.sessionId,
      allocationMode: input.allocationMode,
      confirmedStartAt: startAt,
      confirmedEndAt: endAt,
      rescheduleAcceptedByPatient: isRescheduleProposed
        ? Boolean(input.documentedReceptionConfirmation)
        : false,
    },
    uow,
    {
      actorType,
      actorId: input.caller.staff.id,
      correlationId: input.correlationId,
      ipHash: input.ipHash,
      clock: input.clock,
    },
  );

  // Mark any matching pending reschedule proposal ACCEPTED if reception finalized a proposed slot
  if (isRescheduleProposed && dossierBefore.rescheduleProposals.length > 0) {
    const pendingProposal = dossierBefore.rescheduleProposals.find(
      (p) => p.status === 'PENDING_PATIENT_RESPONSE',
    );
    if (pendingProposal) {
      await uow.inTransaction(
        { correlationId: input.correlationId },
        async (repos) => {
          await repos.rescheduleProposals.updateDecisionWithOptimisticLock({
            proposalId: pendingProposal.id,
            expectedVersion: pendingProposal.version,
            nextStatus: 'ACCEPTED',
            patientRespondedAt: (input.clock ?? systemClock).now(),
          });
        },
      );
    }
  }

  const dossierAfter = await reads.receptionOps.findAppointmentDossier(
    input.appointmentId,
  );
  const activeAllocation = dossierAfter?.allocations.find(
    (a) => a.allocationStatus === 'ACTIVE',
  );

  return {
    appointment: confirmed,
    allocationId: activeAllocation?.id ?? '',
  };
}

export async function proposeRescheduleByReception(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly expectedAppointmentVersion: number;
    readonly proposedConsultantId: string;
    readonly proposedDate: string;
    readonly proposedSession: 'morning' | 'evening';
    readonly allocationMode: 'exact_slot' | 'session_capacity';
    readonly startTime24?: string;
    readonly endTime24?: string;
    readonly reasonCode?: string | null;
    readonly linkedChangeRequestId?: string | null;
    readonly expiryHours?: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly appointment: AppointmentEntity;
  readonly proposal: RescheduleProposalEntity;
}> {
  requireStaffPermission(
    input.caller,
    'appointments.reschedule',
    input.correlationId,
  );

  if (!isValidIsoCalendarDate(input.proposedDate)) {
    throw new DomainError({
      code: 'INVALID_APPOINTMENT_DATE',
      correlationId: input.correlationId,
      internalMessage: `Invalid proposed reschedule date: ${input.proposedDate}`,
    });
  }

  const defaultWindow = resolveApprovedSessionWindowTimes(input.proposedSession);
  const startTime24 = input.startTime24 ?? defaultWindow.startTime24;
  const endTime24 = input.endTime24 ?? defaultWindow.endTime24;

  if (
    !isValidTime24(startTime24) ||
    !isValidTime24(endTime24) ||
    compareTime24(startTime24, endTime24) >= 0
  ) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Proposed reschedule time range is invalid.',
    });
  }

  const { startAt, endAt } = buildConfirmedIstSlotRange({
    dateIso: input.proposedDate,
    startTime24,
    endTime24,
  });

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const now = (input.clock ?? systemClock).now();
  const expiresAt = new Date(
    now.getTime() + Math.max(1, Math.min(input.expiryHours ?? 48, 168)) * 3_600_000,
  );

  return uow.inTransaction(
    {
      correlationId: input.correlationId,
      isolationLevel: 'read committed',
    },
    async (repos) => {
      await repos.consultants.lockConsultantForAllocation(
        input.proposedConsultantId,
      );

      const [appointment, consultant, settings, closures, schedules, exceptions] =
        await Promise.all([
          repos.appointments.findById(input.appointmentId),
          repos.consultants.findById(input.proposedConsultantId),
          repos.hospitalSettings.getByHospitalKey('elite-hospital-tirupati'),
          repos.hospitalClosures.findApprovedForDate(input.proposedDate),
          repos.consultantSchedules.findApprovedByConsultant(
            input.proposedConsultantId,
          ),
          repos.scheduleExceptions.findApprovedForConsultantAndDate(
            input.proposedConsultantId,
            input.proposedDate,
          ),
        ]);

      if (!appointment || !consultant || !settings) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Required appointment, consultant, or settings missing.',
        });
      }

      if (
        appointment.status !== 'REQUESTED' &&
        appointment.status !== 'UNDER_REVIEW' &&
        appointment.status !== 'RESCHEDULE_PROPOSED' &&
        appointment.status !== 'CONFIRMED'
      ) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: `Reschedule cannot be proposed from status ${appointment.status}.`,
        });
      }

      const speciality = await repos.specialities.findById(appointment.specialityId);
      if (!speciality) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Appointment speciality missing.',
        });
      }

      const activeCount = await repos.allocations.countActiveForConsultantSession(
        consultant.id,
        input.proposedDate,
        input.proposedSession,
      );

      validateBookingEligibilityRules({
        settings: { ...settings, appointmentRequestsEnabled: true },
        privacyVersion: {
          id: appointment.privacyAcknowledgementId,
          documentType: 'privacy-policy',
          versionTag: 'v1.0',
          approvalStatus: 'approved',
          contentChecksum: 'verified',
          effectiveAt: now,
          approvedAt: now,
          createdAt: now,
        },
        privacyAcknowledged: true,
        speciality,
        consultant,
        requestedConsultantId: consultant.id,
        consultationType: appointment.consultationType,
        preferredDate: input.proposedDate,
        preferredSession:
          input.proposedSession === 'morning' ? 'MORNING' : 'EVENING',
        closures,
        schedules,
        exceptions,
        activeAllocationCountForSession: activeCount,
        clock: input.clock,
        correlationId: input.correlationId,
      });

      if (input.allocationMode === 'exact_slot') {
        const overlapping =
          await repos.allocations.hasOverlappingActiveExactAllocation(
            consultant.id,
            startAt,
            endAt,
          );
        if (overlapping) {
          throw new DomainError({
            code: 'APPOINTMENT_CAPACITY_EXCEEDED',
            correlationId: input.correlationId,
            internalMessage:
              'Selected proposed consultation window overlaps an active confirmed appointment.',
          });
        }
      }

      // Supersede prior unaccepted proposals before inserting new proposal
      await repos.receptionOps.supersedePendingProposalsForAppointment(
        appointment.id,
      );

      const proposal = await repos.receptionOps.createRescheduleProposal({
        appointmentId: appointment.id,
        proposedConsultantId: consultant.id,
        allocationMode: input.allocationMode,
        proposedDate: input.proposedDate,
        proposedSession: input.proposedSession,
        proposedStartAt: startAt,
        proposedEndAt: endAt,
        proposedByStaffId: input.caller.staff.id,
        expiresAt,
      });

      const isConfirmed = appointment.status === 'CONFIRMED';
      // Section 19: Preserve existing CONFIRMED status & active allocation until reschedule approval completes
      const nextStatus: AppointmentLifecycleStatus = isConfirmed
        ? 'CONFIRMED'
        : 'RESCHEDULE_PROPOSED';

      if (!isConfirmed && appointment.status !== 'RESCHEDULE_PROPOSED') {
        assertValidAppointmentTransition(appointment.status, 'RESCHEDULE_PROPOSED', {
          correlationId: input.correlationId,
        });
      }

      const proposalMsg = isConfirmed
        ? {
          en: 'An alternative OPD date/time has been proposed for your confirmation. Your existing confirmed booking remains valid until you confirm.',
          te: 'మీ ఆమోదం కోసం ప్రత్యామ్నాయ ఓపీడీ సమయం సూచించబడింది. మీరు నిర్ధారించే వరకు మీ ప్రస్తుత అపాయింట్మెంట్ కొనసాగుతుంది.',
        }
        : APPOINTMENT_STATUS_DISPLAY.RESCHEDULE_PROPOSED.defaultPatientMessage;

      const updatedAppointment = await repos.appointments.updateWithOptimisticLock({
        appointmentId: appointment.id,
        expectedVersion: input.expectedAppointmentVersion,
        patch: {
          status: nextStatus,
          patientFacingMessage: proposalMsg,
        },
      });

      await repos.statusHistory.append({
        appointmentId: appointment.id,
        previousStatus: appointment.status,
        newStatus: nextStatus,
        actorType,
        actorId: input.caller.staff.id,
        reasonCode: input.reasonCode ?? 'reception_reschedule_proposed',
        patientFacingMessage: proposalMsg,
        correlationId: input.correlationId,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'appointment.reschedule_proposal_created',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          proposalId: proposal.id,
          proposedDate: proposal.proposedDate,
          proposedSession: proposal.proposedSession,
          preservedExistingConfirmedAllocation: isConfirmed,
          linkedChangeRequestId: input.linkedChangeRequestId ?? null,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `AppointmentRescheduleProposed:${proposal.id}:v${updatedAppointment.version}`,
        eventType: 'AppointmentRescheduleProposed',
        aggregateType: 'appointment',
        aggregateId: updatedAppointment.id,
        channel: 'internal_desk',
        payload: {
          appointmentId: updatedAppointment.id,
          referenceCode: updatedAppointment.referenceCode,
          proposalId: proposal.id,
          proposedDate: proposal.proposedDate,
          proposedSession: proposal.proposedSession,
        },
        correlationId: input.correlationId,
      });

      return { appointment: updatedAppointment, proposal };
    },
  );
}

export async function withdrawRescheduleProposalByReception(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly proposalId: string;
    readonly expectedProposalVersion: number;
    readonly expectedAppointmentVersion: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly appointment: AppointmentEntity;
  readonly proposal: RescheduleProposalEntity;
}> {
  requireStaffPermission(
    input.caller,
    'appointments.reschedule',
    input.correlationId,
  );
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const dossier = await repos.receptionOps.findAppointmentDossier(
        input.appointmentId,
      );
      if (!dossier) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Appointment not found.',
        });
      }

      const targetProposal = dossier.rescheduleProposals.find(
        (p) => p.id === input.proposalId,
      );
      if (!targetProposal) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Reschedule proposal not found on this appointment.',
        });
      }

      const withdrawn = await repos.receptionOps.withdrawRescheduleProposal({
        proposalId: input.proposalId,
        expectedVersion: input.expectedProposalVersion,
      });

      const currAppt = dossier.appointment;
      const nextStatus: AppointmentLifecycleStatus =
        currAppt.status === 'RESCHEDULE_PROPOSED'
          ? 'UNDER_REVIEW'
          : currAppt.status;

      if (nextStatus !== currAppt.status) {
        assertValidAppointmentTransition(currAppt.status, nextStatus, {
          correlationId: input.correlationId,
        });
      }

      const msg =
        nextStatus === 'UNDER_REVIEW'
          ? APPOINTMENT_STATUS_DISPLAY.UNDER_REVIEW.defaultPatientMessage
          : currAppt.patientFacingMessage;

      const updatedAppointment = await repos.appointments.updateWithOptimisticLock({
        appointmentId: currAppt.id,
        expectedVersion: input.expectedAppointmentVersion,
        patch: {
          status: nextStatus,
          patientFacingMessage: msg,
        },
      });

      await repos.statusHistory.append({
        appointmentId: currAppt.id,
        previousStatus: currAppt.status,
        newStatus: nextStatus,
        actorType,
        actorId: input.caller.staff.id,
        reasonCode: 'reception_reschedule_proposal_withdrawn',
        patientFacingMessage: msg,
        correlationId: input.correlationId,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'appointment.reschedule_proposal_withdrawn',
        resourceType: 'appointment',
        resourceId: currAppt.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          proposalId: withdrawn.id,
          preservedStatus: nextStatus,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `AppointmentRescheduleProposalWithdrawn:${withdrawn.id}:v${withdrawn.version}`,
        eventType: 'AppointmentRescheduleProposalWithdrawn',
        aggregateType: 'appointment',
        aggregateId: currAppt.id,
        channel: 'internal_desk',
        payload: {
          appointmentId: currAppt.id,
          proposalId: withdrawn.id,
        },
        correlationId: input.correlationId,
      });

      return { appointment: updatedAppointment, proposal: withdrawn };
    },
  );
}

export async function finalizeConfirmedRescheduleByReception(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly expectedAppointmentVersion: number;
    readonly proposalId?: string;
    readonly newConsultantId?: string;
    readonly newDate?: string;
    readonly newSession?: 'morning' | 'evening';
    readonly allocationMode?: 'exact_slot' | 'session_capacity';
    readonly startTime24?: string;
    readonly endTime24?: string;
    readonly linkedChangeRequestId?: string;
    readonly linkedChangeRequestVersion?: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AppointmentEntity> {
  requireStaffPermission(
    input.caller,
    'appointments.reschedule',
    input.correlationId,
  );
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const now = (input.clock ?? systemClock).now();

  return uow.inTransaction(
    {
      correlationId: input.correlationId,
      isolationLevel: 'read committed',
    },
    async (repos) => {
      const dossier = await repos.receptionOps.findAppointmentDossier(
        input.appointmentId,
      );
      if (!dossier) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Appointment not found.',
        });
      }

      const appointment = dossier.appointment;
      if (
        appointment.status !== 'CONFIRMED' &&
        appointment.status !== 'RESCHEDULE_PROPOSED'
      ) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: `Finalizing reschedule requires CONFIRMED or RESCHEDULE_PROPOSED status (actual: ${appointment.status}).`,
        });
      }

      const pendingProposal = input.proposalId
        ? dossier.rescheduleProposals.find((p) => p.id === input.proposalId) ?? null
        : dossier.rescheduleProposals.find(
          (p) => p.status === 'PENDING_PATIENT_RESPONSE',
        ) ?? null;

      const targetConsultantId =
        input.newConsultantId ??
        pendingProposal?.proposedConsultantId ??
        appointment.assignedConsultantId;
      const targetDate =
        input.newDate ?? pendingProposal?.proposedDate ?? appointment.preferredDate;
      const targetSession =
        input.newSession ?? pendingProposal?.proposedSession ?? 'morning';
      const targetMode =
        input.allocationMode ?? pendingProposal?.allocationMode ?? 'exact_slot';

      if (!targetConsultantId || !isValidIsoCalendarDate(targetDate)) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId: input.correlationId,
          internalMessage: 'Target consultant and valid date are required to confirm reschedule.',
        });
      }

      const defaultWindow = resolveApprovedSessionWindowTimes(targetSession);
      const startTime24 = input.startTime24 ?? defaultWindow.startTime24;
      const endTime24 = input.endTime24 ?? defaultWindow.endTime24;

      const { startAt, endAt } = pendingProposal && !input.newDate && !input.startTime24
        ? { startAt: pendingProposal.proposedStartAt, endAt: pendingProposal.proposedEndAt }
        : buildConfirmedIstSlotRange({
          dateIso: targetDate,
          startTime24,
          endTime24,
        });

      await repos.consultants.lockConsultantForAllocation(targetConsultantId);

      const priorAllocation = await repos.allocations.findActiveByAppointmentId(
        appointment.id,
      );
      if (priorAllocation) {
        const released = await repos.allocations.releaseActiveAllocation(
          appointment.id,
          now,
          priorAllocation.version,
        );
        if (!released) {
          throw new DomainError({
            code: 'CONCURRENT_MODIFICATION',
            correlationId: input.correlationId,
            internalMessage: 'Active allocation could not be swapped concurrently.',
          });
        }
      }

      const [consultant, schedules, exceptions, closures, settings] =
        await Promise.all([
          repos.consultants.findById(targetConsultantId),
          repos.consultantSchedules.findApprovedByConsultant(targetConsultantId),
          repos.scheduleExceptions.findApprovedForConsultantAndDate(
            targetConsultantId,
            targetDate,
          ),
          repos.hospitalClosures.findApprovedForDate(targetDate),
          repos.hospitalSettings.getByHospitalKey('elite-hospital-tirupati'),
        ]);

      const speciality = await repos.specialities.findById(appointment.specialityId);
      if (!consultant || !speciality || !settings) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Consultant, speciality, or hospital settings missing.',
        });
      }

      const activeCount = await repos.allocations.countActiveForConsultantSession(
        consultant.id,
        targetDate,
        targetSession,
      );
      const evalResult = evaluateAvailabilityState({
        settings: { ...settings, appointmentRequestsEnabled: true },
        speciality,
        consultant,
        consultationType: appointment.consultationType,
        preferredDate: targetDate,
        preferredSession: targetSession === 'morning' ? 'MORNING' : 'EVENING',
        closures,
        schedules,
        exceptions,
        activeAllocationCountForSession: activeCount,
        clock: input.clock,
      });

      if (evalResult.state === 'OPD_CLOSED' || evalResult.state === 'CONSULTANT_UNAVAILABLE') {
        throw new DomainError({
          code: 'SCHEDULE_UNAVAILABLE',
          correlationId: input.correlationId,
          internalMessage: evalResult.reasonSummary,
        });
      }
      if (evalResult.state === 'APPROVED_SESSION_FULL') {
        throw new DomainError({
          code: 'APPOINTMENT_CAPACITY_EXCEEDED',
          correlationId: input.correlationId,
          internalMessage: evalResult.reasonSummary,
        });
      }

      if (targetMode === 'exact_slot') {
        const overlaps =
          await repos.allocations.hasOverlappingActiveExactAllocation(
            consultant.id,
            startAt,
            endAt,
          );
        if (overlaps) {
          throw new DomainError({
            code: 'APPOINTMENT_CAPACITY_EXCEEDED',
            correlationId: input.correlationId,
            internalMessage: 'Requested rescheduled slot overlaps an existing confirmed slot.',
          });
        }
      }

      await repos.allocations.createActiveAllocation({
        appointmentId: appointment.id,
        consultantId: consultant.id,
        allocationMode: targetMode,
        slotDate: targetDate,
        sessionId: targetSession,
        confirmedStartAt: startAt,
        confirmedEndAt: endAt,
        capacityResourceRef: `${consultant.slug}:${targetDate}:${targetSession}`,
        approvedCapacitySnapshot: evalResult.effectiveCapacity,
      });

      if (
        pendingProposal &&
        pendingProposal.status === 'PENDING_PATIENT_RESPONSE'
      ) {
        await repos.rescheduleProposals.updateDecisionWithOptimisticLock({
          proposalId: pendingProposal.id,
          expectedVersion: pendingProposal.version,
          nextStatus: 'ACCEPTED',
          patientRespondedAt: now,
        });
      }

      if (input.linkedChangeRequestId && input.linkedChangeRequestVersion) {
        await repos.receptionOps.updateChangeRequestReview({
          changeRequestId: input.linkedChangeRequestId,
          expectedVersion: input.linkedChangeRequestVersion,
          nextStatus: 'APPROVED',
          reviewedByStaffId: input.caller.staff.id,
          reviewedAt: now,
        });
      }

      const confirmedMsg = APPOINTMENT_STATUS_DISPLAY.CONFIRMED.defaultPatientMessage;
      const updatedAppointment = await repos.appointments.updateWithOptimisticLock({
        appointmentId: appointment.id,
        expectedVersion: input.expectedAppointmentVersion,
        patch: {
          status: 'CONFIRMED',
          assignedConsultantId: consultant.id,
          confirmedStartAt: startAt,
          confirmedEndAt: endAt,
          receptionVerifiedBy: input.caller.staff.id,
          confirmedAt: now,
          patientFacingMessage: confirmedMsg,
        },
      });

      await repos.statusHistory.append({
        appointmentId: appointment.id,
        previousStatus: appointment.status,
        newStatus: 'CONFIRMED',
        actorType,
        actorId: input.caller.staff.id,
        reasonCode: 'reception_reschedule_confirmed',
        patientFacingMessage: confirmedMsg,
        correlationId: input.correlationId,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'appointment.reschedule_confirmed',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          consultantId: consultant.id,
          slotDate: targetDate,
          sessionId: targetSession,
          proposalId: pendingProposal?.id ?? null,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `AppointmentRescheduleAccepted:${updatedAppointment.id}:v${updatedAppointment.version}`,
        eventType: 'AppointmentRescheduleAccepted',
        aggregateType: 'appointment',
        aggregateId: updatedAppointment.id,
        channel: 'internal_desk',
        payload: {
          appointmentId: updatedAppointment.id,
          referenceCode: updatedAppointment.referenceCode,
          slotDate: targetDate,
          sessionId: targetSession,
        },
        correlationId: input.correlationId,
      });

      return updatedAppointment;
    },
  );
}

export async function listChangeRequestsForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly requestType?: PatientChangeRequestType;
    readonly status?: PatientChangeRequestStatus;
    readonly limit: number;
    readonly offset: number;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
) {
  const scope = resolveAppointmentReadScope(input.caller, input.correlationId);
  const repos = uow.getReadRepositories();
  const result = await repos.receptionOps.listPendingChangeRequests({
    requestType: input.requestType,
    status: input.status,
    assignedConsultantIdFilter: scope.assignedConsultantIdFilter,
    pagination: { limit: input.limit, offset: input.offset },
  });

  return {
    totalCount: result.totalCount,
    items: result.items.map((row) => ({
      id: row.changeRequest.id,
      appointmentId: row.appointment.id,
      referenceCode: row.appointment.referenceCode,
      appointmentStatus: row.appointment.status,
      requestType: row.changeRequest.requestType,
      status: row.changeRequest.status,
      requestedAlternativeDate: row.changeRequest.requestedAlternativeDate,
      requestedAlternativeSession: row.changeRequest.requestedAlternativeSession,
      patientName: row.patient?.fullName ?? 'Patient record',
      maskedPhone: row.patient
        ? maskPhoneNumber(row.patient.phoneE164)
        : 'Protected',
      specialityName: row.speciality?.name ?? null,
      consultantDisplayName: row.consultant
        ? buildConsultantDisplayLabel(row.consultant)
        : null,
      currentPreferredDate: row.appointment.preferredDate,
      currentConfirmedStartAtIso:
        row.appointment.confirmedStartAt?.toISOString() ?? null,
      createdAtIso: row.changeRequest.createdAt.toISOString(),
      reviewedAtIso: row.changeRequest.reviewedAt?.toISOString() ?? null,
      changeRequestVersion: row.changeRequest.version,
      appointmentVersion: row.appointment.version,
    })),
  };
}

export async function reviewChangeRequestByReception(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly changeRequestId: string;
    readonly expectedChangeRequestVersion: number;
    readonly expectedAppointmentVersion: number;
    readonly decision: 'approve' | 'decline';
    readonly reasonCode?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
) {
  const repos = uow.getReadRepositories();
  const cr = await repos.receptionOps.findChangeRequestById(input.changeRequestId);
  if (!cr) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: `Patient change request ${input.changeRequestId} not found.`,
    });
  }

  if (cr.requestType === 'CANCELLATION_REQUEST') {
    requireStaffPermission(input.caller, 'appointments.cancel', input.correlationId);
  } else {
    requireStaffPermission(
      input.caller,
      'appointments.reschedule',
      input.correlationId,
    );
  }

  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (txRepos) => {
      const [currentCr, appointment] = await Promise.all([
        txRepos.receptionOps.findChangeRequestById(input.changeRequestId),
        txRepos.appointments.findById(cr.appointmentId),
      ]);

      if (!currentCr || !appointment) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Change request or appointment missing.',
        });
      }

      const updatedCr = await txRepos.receptionOps.updateChangeRequestReview({
        changeRequestId: currentCr.id,
        expectedVersion: input.expectedChangeRequestVersion,
        nextStatus: input.decision === 'approve' ? 'APPROVED' : 'DECLINED',
        reviewedByStaffId: input.caller.staff.id,
        reviewedAt: now,
      });

      let updatedAppointment = appointment;

      if (
        input.decision === 'approve' &&
        currentCr.requestType === 'CANCELLATION_REQUEST'
      ) {
        assertValidAppointmentTransition(appointment.status, 'CANCELLED', {
          correlationId: input.correlationId,
        });

        const activeAlloc = await txRepos.allocations.findActiveByAppointmentId(
          appointment.id,
        );
        if (activeAlloc) {
          await txRepos.allocations.releaseActiveAllocation(
            appointment.id,
            now,
            activeAlloc.version,
          );
        }

        const activeQueue =
          await txRepos.receptionOps.findQueueEntryByAppointmentId(
            appointment.id,
          );
        if (
          activeQueue &&
          (activeQueue.queueStatus === 'CHECKED_IN' ||
            activeQueue.queueStatus === 'CALLED')
        ) {
          await txRepos.receptionOps.updateQueueEntryStatus({
            queueEntryId: activeQueue.id,
            expectedVersion: activeQueue.version,
            nextStatus: 'CANCELLED',
          });
        }

        await txRepos.receptionOps.supersedePendingProposalsForAppointment(
          appointment.id,
        );
        await txRepos.accessTokens.revokeActiveForAppointment(appointment.id, now);
        await txRepos.patientAccessSessions.revokeActiveForAppointment(
          appointment.id,
          now,
        );

        const cancelMsg = APPOINTMENT_STATUS_DISPLAY.CANCELLED.defaultPatientMessage;
        updatedAppointment = await txRepos.appointments.updateWithOptimisticLock({
          appointmentId: appointment.id,
          expectedVersion: input.expectedAppointmentVersion,
          patch: {
            status: 'CANCELLED',
            cancelledAt: now,
            patientFacingMessage: cancelMsg,
          },
        });

        await txRepos.statusHistory.append({
          appointmentId: appointment.id,
          previousStatus: appointment.status,
          newStatus: 'CANCELLED',
          actorType,
          actorId: input.caller.staff.id,
          reasonCode: input.reasonCode ?? 'patient_cancellation_approved',
          patientFacingMessage: cancelMsg,
          correlationId: input.correlationId,
        });

        await txRepos.outbox.enqueue({
          idempotencyKey: `AppointmentCancelled:${appointment.id}:cr:${updatedCr.id}`,
          eventType: 'AppointmentCancelled',
          aggregateType: 'appointment',
          aggregateId: appointment.id,
          channel: 'internal_desk',
          payload: {
            appointmentId: appointment.id,
            referenceCode: appointment.referenceCode,
            reasonCode: 'patient_cancellation_approved',
          },
          correlationId: input.correlationId,
        });
      }

      await txRepos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action:
          input.decision === 'approve'
            ? 'appointment.change_request_approved'
            : 'appointment.change_request_declined',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          changeRequestId: updatedCr.id,
          requestType: updatedCr.requestType,
          decision: input.decision,
          resultingAppointmentStatus: updatedAppointment.status,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await txRepos.outbox.enqueue({
        idempotencyKey: `AppointmentChangeRequestReviewed:${updatedCr.id}:v${updatedCr.version}`,
        eventType: 'AppointmentChangeRequestReviewed',
        aggregateType: 'appointment',
        aggregateId: appointment.id,
        channel: 'internal_desk',
        payload: {
          appointmentId: appointment.id,
          changeRequestId: updatedCr.id,
          requestType: updatedCr.requestType,
          reviewStatus: updatedCr.status,
        },
        correlationId: input.correlationId,
      });

      return { changeRequest: updatedCr, appointment: updatedAppointment };
    },
  );
}

export async function listDailyQueueOperations(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly queueDateIst?: string;
    readonly sessionId?: 'morning' | 'evening';
    readonly consultantId?: string;
    readonly queueStatus?: AppointmentQueueStatus;
    readonly correlationId: string;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
) {
  const scope = resolveAppointmentReadScope(input.caller, input.correlationId);
  const targetDateIst =
    input.queueDateIst && isValidIsoCalendarDate(input.queueDateIst)
      ? input.queueDateIst
      : toHospitalIsoDate((input.clock ?? systemClock).now());

  const repos = uow.getReadRepositories();
  const [workspace, consultants] = await Promise.all([
    repos.receptionOps.listDailyQueueWorkspace({
      queueDateIst: targetDateIst,
      sessionId: input.sessionId,
      consultantId:
        scope.mode === 'consultant_scoped'
          ? scope.assignedConsultantIdFilter
          : input.consultantId,
      assignedConsultantIdFilter: scope.assignedConsultantIdFilter,
      queueStatus: input.queueStatus,
    }),
    repos.receptionOps.listOperationalConsultants(),
  ]);

  return {
    queueDateIst: targetDateIst,
    queueRows: workspace.queueRows.map((row) => ({
      queueEntryId: row.queueEntry.id,
      queueVersion: row.queueEntry.version,
      queueNumber: row.queueEntry.queueNumber,
      queueStatus: row.queueEntry.queueStatus,
      sessionId: row.queueEntry.sessionId,
      checkedInAtIso: row.queueEntry.checkedInAt.toISOString(),
      calledAtIso: row.queueEntry.calledAt?.toISOString() ?? null,
      completedAtIso: row.queueEntry.completedAt?.toISOString() ?? null,
      appointmentId: row.appointment.id,
      appointmentVersion: row.appointment.version,
      appointmentStatus: row.appointment.status,
      referenceCode: row.appointment.referenceCode,
      patientName: row.patient?.fullName ?? 'Patient record',
      maskedPhone: row.patient
        ? maskPhoneNumber(row.patient.phoneE164)
        : 'Protected',
      specialityName: row.speciality?.name ?? null,
      consultantId: row.appointment.assignedConsultantId,
      consultantDisplayName: row.consultant
        ? buildConsultantDisplayLabel(row.consultant)
        : null,
      confirmedStartAtIso:
        row.appointment.confirmedStartAt?.toISOString() ?? null,
      confirmedEndAtIso: row.appointment.confirmedEndAt?.toISOString() ?? null,
    })),
    awaitingCheckIn: workspace.awaitingCheckIn.map((row) =>
      toAdminAppointmentListItemDTO({
        appointment: row.appointment,
        patient: row.patient,
        speciality: row.speciality,
        consultant: row.consultant,
        pendingChangeRequestCount: row.pendingChangeRequestCount,
        pendingRescheduleProposalCount: row.pendingRescheduleProposalCount,
        queueEntry: row.queueEntry,
      }),
    ),
    consultants: consultants
      .filter((c) =>
        scope.mode === 'consultant_scoped'
          ? c.id === scope.assignedConsultantIdFilter
          : true,
      )
      .map((c) => ({
        id: c.id,
        displayName: buildConsultantDisplayLabel(c) ?? c.fullName,
      })),
  };
}

export async function checkInAppointmentByReception(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly expectedVersion: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly appointment: AppointmentEntity;
  readonly queueEntry: AppointmentQueueEntryEntity;
}> {
  requireStaffPermission(
    input.caller,
    'appointments.check_in',
    input.correlationId,
  );
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const [appointment, activeAllocation] = await Promise.all([
        repos.appointments.findById(input.appointmentId),
        repos.allocations.findActiveByAppointmentId(input.appointmentId),
      ]);

      if (!appointment) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: `Appointment ${input.appointmentId} not found.`,
        });
      }

      const slotDate =
        activeAllocation?.slotDate ??
        (appointment.confirmedStartAt
          ? toHospitalIsoDate(appointment.confirmedStartAt)
          : appointment.preferredDate);

      const eligibility = evaluateReceptionCheckInEligibility({
        appointmentStatus: appointment.status,
        allocatedSlotDate: slotDate,
        clock: input.clock,
      });

      if (!eligibility.eligible) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: eligibility.reason,
        });
      }

      const consultantId =
        activeAllocation?.consultantId ?? appointment.assignedConsultantId;
      if (consultantId) {
        await repos.consultants.lockConsultantForAllocation(consultantId);
      }

      const sessionId: 'morning' | 'evening' =
        activeAllocation?.sessionId ??
        (appointment.preferredSession === 'EVENING' ? 'evening' : 'morning');
      const scopeKey = `${consultantId ?? 'general'}:${sessionId}`;

      const queueEntry = await repos.receptionOps.checkInToDailyQueue({
        appointmentId: appointment.id,
        queueDateIst: slotDate,
        sessionId,
        consultantId: consultantId ?? null,
        scopeKey,
        checkedInByStaffId: input.caller.staff.id,
        checkedInAt: now,
      });

      assertValidAppointmentTransition(appointment.status, 'CHECKED_IN', {
        correlationId: input.correlationId,
      });

      const checkedInMsg = APPOINTMENT_STATUS_DISPLAY.CHECKED_IN.defaultPatientMessage;
      const updatedAppointment = await repos.appointments.updateWithOptimisticLock({
        appointmentId: appointment.id,
        expectedVersion: input.expectedVersion,
        patch: {
          status: 'CHECKED_IN',
          patientFacingMessage: checkedInMsg,
        },
      });

      await repos.statusHistory.append({
        appointmentId: appointment.id,
        previousStatus: appointment.status,
        newStatus: 'CHECKED_IN',
        actorType,
        actorId: input.caller.staff.id,
        reasonCode: 'reception_patient_checked_in',
        patientFacingMessage: checkedInMsg,
        correlationId: input.correlationId,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'appointment.checked_in',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          queueDateIst: slotDate,
          sessionId,
          queueNumber: queueEntry.queueNumber,
          consultantId: consultantId ?? null,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `AppointmentCheckedIn:${appointment.id}:q${queueEntry.queueNumber}`,
        eventType: 'AppointmentCheckedIn',
        aggregateType: 'appointment',
        aggregateId: appointment.id,
        channel: 'internal_desk',
        payload: {
          appointmentId: appointment.id,
          referenceCode: appointment.referenceCode,
          queueNumber: queueEntry.queueNumber,
          queueDateIst: slotDate,
        },
        correlationId: input.correlationId,
      });

      return { appointment: updatedAppointment, queueEntry };
    },
  );
}

export async function callDailyQueuePatient(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly expectedQueueVersion: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AppointmentQueueEntryEntity> {
  requireStaffPermission(
    input.caller,
    'appointments.check_in',
    input.correlationId,
  );
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const queueEntry = await repos.receptionOps.findQueueEntryByAppointmentId(
        input.appointmentId,
      );
      if (!queueEntry || queueEntry.queueStatus !== 'CHECKED_IN') {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage:
            'Only checked-in queue tokens can be marked as called for consultation.',
        });
      }

      const updated = await repos.receptionOps.updateQueueEntryStatus({
        queueEntryId: queueEntry.id,
        expectedVersion: input.expectedQueueVersion,
        nextStatus: 'CALLED',
        calledAt: now,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'appointment.queue_called',
        resourceType: 'appointment',
        resourceId: input.appointmentId,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          queueEntryId: updated.id,
          queueNumber: updated.queueNumber,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return updated;
    },
  );
}

export async function completeAppointmentByReception(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly expectedVersion: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AdminAppointmentDTO> {
  requireStaffPermission(
    input.caller,
    'appointments.complete',
    input.correlationId,
  );
  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const updated = await transitionAppointmentStatus(
    {
      appointmentId: input.appointmentId,
      expectedVersion: input.expectedVersion,
      nextStatus: 'COMPLETED',
      actorType,
      actorId: input.caller.staff.id,
      reasonCode: 'reception_consultation_completed',
      patientFacingMessage:
        APPOINTMENT_STATUS_DISPLAY.COMPLETED.defaultPatientMessage,
      correlationId: input.correlationId,
      ipHash: input.ipHash,
      clock: input.clock,
    },
    uow,
  );

  await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const queueEntry = await repos.receptionOps.findQueueEntryByAppointmentId(
        input.appointmentId,
      );
      if (
        queueEntry &&
        (queueEntry.queueStatus === 'CHECKED_IN' ||
          queueEntry.queueStatus === 'CALLED')
      ) {
        await repos.receptionOps.updateQueueEntryStatus({
          queueEntryId: queueEntry.id,
          expectedVersion: queueEntry.version,
          nextStatus: 'COMPLETED',
          completedAt: now,
        });
      }
    },
  );

  return updated;
}

export async function markAppointmentNoShowByReception(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly expectedVersion: number;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AdminAppointmentDTO> {
  requireStaffPermission(
    input.caller,
    'appointments.complete',
    input.correlationId,
  );
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const updated = await transitionAppointmentStatus(
    {
      appointmentId: input.appointmentId,
      expectedVersion: input.expectedVersion,
      nextStatus: 'NO_SHOW',
      actorType,
      actorId: input.caller.staff.id,
      reasonCode: 'reception_marked_no_show',
      patientFacingMessage:
        APPOINTMENT_STATUS_DISPLAY.NO_SHOW.defaultPatientMessage,
      correlationId: input.correlationId,
      ipHash: input.ipHash,
      clock: input.clock,
    },
    uow,
  );

  await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      await repos.outbox.enqueue({
        idempotencyKey: `AppointmentNoShowRecorded:${updated.id}:v${updated.version}`,
        eventType: 'AppointmentNoShowRecorded',
        aggregateType: 'appointment',
        aggregateId: updated.id,
        channel: 'internal_desk',
        payload: {
          appointmentId: updated.id,
          referenceCode: updated.referenceCode,
        },
        correlationId: input.correlationId,
      });
    },
  );

  return updated;
}

export async function cancelOrDeclineAppointmentByReception(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly expectedVersion: number;
    readonly nextStatus: 'CANCELLED' | 'DECLINED';
    readonly reasonCode?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AdminAppointmentDTO> {
  requireStaffPermission(input.caller, 'appointments.cancel', input.correlationId);
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  const updated = await transitionAppointmentStatus(
    {
      appointmentId: input.appointmentId,
      expectedVersion: input.expectedVersion,
      nextStatus: input.nextStatus,
      actorType,
      actorId: input.caller.staff.id,
      reasonCode:
        input.reasonCode ??
        (input.nextStatus === 'DECLINED'
          ? 'reception_request_declined'
          : 'reception_appointment_cancelled'),
      patientFacingMessage:
        APPOINTMENT_STATUS_DISPLAY[input.nextStatus].defaultPatientMessage,
      correlationId: input.correlationId,
      ipHash: input.ipHash,
      clock: input.clock,
    },
    uow,
  );

  await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      await repos.receptionOps.supersedePendingProposalsForAppointment(
        input.appointmentId,
      );
      const queueEntry = await repos.receptionOps.findQueueEntryByAppointmentId(
        input.appointmentId,
      );
      if (
        queueEntry &&
        (queueEntry.queueStatus === 'CHECKED_IN' ||
          queueEntry.queueStatus === 'CALLED')
      ) {
        await repos.receptionOps.updateQueueEntryStatus({
          queueEntryId: queueEntry.id,
          expectedVersion: queueEntry.version,
          nextStatus: 'CANCELLED',
        });
      }
    },
  );

  return updated;
}

export async function addOperationalNoteToAppointment(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly noteCategory: AppointmentOperationalNoteCategory;
    readonly noteText: string;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
) {
  if (!canAuthorOrViewOperationalNotes(input.caller)) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage:
        'Only authorised reception and hospital administration roles can add operational notes.',
    });
  }

  const sanitized = sanitizeOperationalNoteText(input.noteText);
  if (sanitized.length < 3 || sanitized.length > 400) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Operational note must be between 3 and 400 characters.',
    });
  }

  if (
    containsAadhaarNumber(input.noteText) ||
    RECEPTION_NOTE_BLOCKED_CLINICAL_RE.test(input.noteText)
  ) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage:
        'Operational notes must exclude clinical diagnoses, symptoms, prescriptions, Aadhaar, or insurance IDs.',
    });
  }

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);
  const now = (input.clock ?? systemClock).now();

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const appointment = await repos.appointments.findById(input.appointmentId);
      if (!appointment) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Appointment not found.',
        });
      }

      const note = await repos.receptionOps.appendOperationalNote({
        appointmentId: appointment.id,
        noteCategory: input.noteCategory,
        noteText: sanitized,
        createdByStaffId: input.caller.staff.id,
        createdAt: now,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'appointment.operational_note_added',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          noteId: note.id,
          noteCategory: note.noteCategory,
          noteLength: note.noteText.length,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return note;
    },
  );
}

export async function correctPatientContactDetails(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly appointmentId: string;
    readonly expectedPatientVersion: number;
    readonly fullName?: string;
    readonly phoneE164?: string;
    readonly email?: string | null;
    readonly preferredLanguage?: 'en' | 'te';
    readonly isRepresentedPatient?: boolean;
    readonly representativeName?: string | null;
    readonly representativeRelationship?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
) {
  if (
    !hasStaffPermission(input.caller, 'appointments.review') &&
    !hasStaffPermission(input.caller, 'appointments.confirm')
  ) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Reception permission required to update patient contact details.',
    });
  }

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const appointment = await repos.appointments.findById(input.appointmentId);
      if (!appointment) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: 'Appointment not found.',
        });
      }

      const updated =
        await repos.receptionOps.updatePatientContactWithOptimisticLock({
          patientId: appointment.patientId,
          expectedVersion: input.expectedPatientVersion,
          fullName: input.fullName,
          phoneE164: input.phoneE164,
          phoneLast4: input.phoneE164 ? input.phoneE164.slice(-4) : undefined,
          email: input.email,
          preferredLanguage: input.preferredLanguage,
          isRepresentedPatient: input.isRepresentedPatient,
          representativeName: input.representativeName,
          representativeRelationship: input.representativeRelationship,
        });

      const changedFields: string[] = [];
      if (input.fullName !== undefined) changedFields.push('fullName');
      if (input.phoneE164 !== undefined) changedFields.push('phone');
      if (input.email !== undefined) changedFields.push('email');
      if (input.preferredLanguage !== undefined) changedFields.push('preferredLanguage');
      if (input.isRepresentedPatient !== undefined) changedFields.push('representedStatus');

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'patient_contact.corrected',
        resourceType: 'appointment',
        resourceId: appointment.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          patientId: updated.id,
          changedFieldCount: changedFields.length,
          fieldsSummary: changedFields.join(',') || 'none',
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return updated;
    },
  );
}

export async function getAppointmentsCalendarWindow(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly dateIso: string;
    readonly viewMode: 'day' | 'week' | 'month';
    readonly specialityId?: string;
    readonly consultantId?: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly viewMode: 'day' | 'week' | 'month';
  readonly dateFromIso: string;
  readonly dateToIso: string;
  readonly dates: ReadonlyArray<string>;
  readonly events: ReadonlyArray<AdminCalendarEventDTO>;
  readonly scheduleSummaries: ReadonlyArray<AdminCalendarScheduleSummaryDTO>;
  readonly specialities: ReadonlyArray<{
    readonly id: string;
    readonly slug: string;
    readonly name: LocalizedText;
  }>;
  readonly consultants: ReadonlyArray<{
    readonly id: string;
    readonly displayName: string;
  }>;
}> {
  const scope = resolveAppointmentReadScope(input.caller, input.correlationId);

  if (!isValidIsoCalendarDate(input.dateIso)) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Invalid calendar base date.',
    });
  }

  let dateFromIso = input.dateIso;
  let totalDays = 1;
  if (input.viewMode === 'week') {
    const weekday = getHospitalWeekday(input.dateIso) ?? 1;
    dateFromIso = addCalendarDaysIso(input.dateIso, -(weekday - 1));
    totalDays = 7;
  } else if (input.viewMode === 'month') {
    const firstOfMonth = `${input.dateIso.slice(0, 7)}-01`;
    const [yStr, mStr] = firstOfMonth.split('-');
    const daysInMonth = new Date(
      Date.UTC(Number(yStr), Number(mStr), 0),
    ).getUTCDate();
    dateFromIso = firstOfMonth;
    totalDays = Math.min(31, daysInMonth);
  }

  const dates: string[] = [];
  for (let i = 0; i < totalDays; i += 1) {
    dates.push(addCalendarDaysIso(dateFromIso, i));
  }
  const dateToIso = dates[dates.length - 1] ?? dateFromIso;

  const repos = uow.getReadRepositories();
  const data = await repos.receptionOps.listCalendarWindowData({
    dateFromIso,
    dateToIso,
    specialityId: input.specialityId,
    consultantId:
      scope.mode === 'consultant_scoped'
        ? scope.assignedConsultantIdFilter
        : input.consultantId,
    assignedConsultantIdFilter: scope.assignedConsultantIdFilter,
  });

  const specMap = new Map<string, SpecialityEntity>(
    data.specialities.map((s) => [s.id, s]),
  );
  const consultantMap = new Map<string, ConsultantEntity>(
    data.consultants.map((c) => [c.id, c]),
  );
  const apptMap = new Map(data.appointments.map((a) => [a.id, a]));
  const patientMap = new Map(data.patients.map((p) => [p.id, p]));
  const queueMap = new Map(data.queueEntries.map((q) => [q.appointmentId, q]));

  const events: AdminCalendarEventDTO[] = [];
  for (const alloc of data.activeAllocations) {
    const appt = apptMap.get(alloc.appointmentId);
    const consultant = consultantMap.get(alloc.consultantId);
    if (!appt || !consultant) continue;
    const patient = patientMap.get(appt.patientId);
    const spec = specMap.get(appt.specialityId) ?? null;
    const queue = queueMap.get(appt.id);

    events.push({
      appointmentId: appt.id,
      referenceCode: appt.referenceCode,
      status: appt.status,
      consultantId: consultant.id,
      consultantName: buildConsultantDisplayLabel(consultant) ?? consultant.fullName,
      specialityName: spec?.name ?? null,
      patientName: patient?.fullName ?? 'Patient record',
      maskedPhone: patient
        ? maskPhoneNumber(patient.phoneE164)
        : 'Protected',
      consultationType: appt.consultationType,
      dateIso: alloc.slotDate,
      sessionId: alloc.sessionId,
      startAtIso: alloc.confirmedStartAt.toISOString(),
      endAtIso: alloc.confirmedEndAt.toISOString(),
      startTimeIst: formatIstTime24(alloc.confirmedStartAt),
      endTimeIst: formatIstTime24(alloc.confirmedEndAt),
      queueNumber: queue?.queueNumber ?? null,
      queueStatus: queue?.queueStatus ?? null,
      version: appt.version,
    });
  }

  const scheduleSummaries: AdminCalendarScheduleSummaryDTO[] = [];
  const evalDates = input.viewMode === 'month' ? [input.dateIso] : dates;

  for (const dIso of evalDates) {
    const dow = getHospitalWeekday(dIso);
    for (const consultant of data.consultants) {
      const cSchedules = data.schedules.filter(
        (s) => s.consultantId === consultant.id,
      );
      const cExceptions = data.exceptions.filter(
        (e) =>
          e.exceptionDate === dIso &&
          (e.consultantId === consultant.id || e.consultantId === null),
      );
      const dayClosures = data.closures.filter((cl) => cl.closureDate === dIso);
      const cSpec = specMap.get(consultant.primarySpecialityId) ?? null;
      const dayEvents = events.filter(
        (e) => e.consultantId === consultant.id && e.dateIso === dIso,
      );

      const isClosedDay =
        dow === 7 ||
        dayClosures.some(
          (cl) =>
            cl.serviceScope !== 'speciality_only' ||
            cl.specialityId === consultant.primarySpecialityId,
        );

      const sessions: Array<AdminCalendarScheduleSummaryDTO['sessions'][number]> =
        [];

      for (const sid of ['morning', 'evening'] as const) {
        const defaultTimes = resolveApprovedSessionWindowTimes(sid);
        const matchingRule =
          dow && dow !== 7
            ? cSchedules.find(
              (r) =>
                r.dayOfWeek === dow &&
                r.sessionId === sid &&
                dIso >= r.effectiveStartDate &&
                (!r.effectiveEndDate || dIso <= r.effectiveEndDate),
            ) ?? null
            : null;
        const excForSession = cExceptions.find(
          (e) => e.sessionScope === 'all' || e.sessionScope === sid,
        );
        const activeCount = data.activeAllocations.filter(
          (al) =>
            al.consultantId === consultant.id &&
            al.slotDate === dIso &&
            al.sessionId === sid,
        ).length;

        let availabilityState: 'available' | 'full' | 'unavailable' | 'closed' | 'unknown' =
          'unknown';
        let capacity = matchingRule?.approvedCapacity ?? null;
        if (isClosedDay) {
          availabilityState = 'closed';
        } else if (
          excForSession &&
          ['unavailable', 'leave', 'temporary_closure'].includes(
            excForSession.exceptionType,
          )
        ) {
          availabilityState = 'unavailable';
        } else if (excForSession) {
          capacity = excForSession.replacementCapacity ?? capacity;
          availabilityState =
            capacity !== null && activeCount >= capacity ? 'full' : 'available';
        } else if (matchingRule) {
          availabilityState =
            capacity !== null && activeCount >= capacity ? 'full' : 'available';
        }

        sessions.push({
          sessionId: sid,
          startTime24:
            excForSession?.overrideStartTime24 ??
            matchingRule?.startTime24 ??
            defaultTimes.startTime24,
          endTime24:
            excForSession?.overrideEndTime24 ??
            matchingRule?.endTime24 ??
            defaultTimes.endTime24,
          approvedCapacity: capacity,
          activeAllocationCount: activeCount,
          availabilityState,
        });
      }

      scheduleSummaries.push({
        consultantId: consultant.id,
        consultantName:
          buildConsultantDisplayLabel(consultant) ?? consultant.fullName,
        specialityId: consultant.primarySpecialityId,
        specialityName: cSpec?.name ?? null,
        dateIso: dIso,
        isClosedDay,
        closureNotice: dayClosures[0]?.publicInfo?.en ?? null,
        exceptionState: cExceptions[0]?.exceptionType ?? 'none',
        sessions,
        events: dayEvents,
      });
    }
  }

  return {
    viewMode: input.viewMode,
    dateFromIso,
    dateToIso,
    dates,
    events,
    scheduleSummaries,
    specialities: data.specialities.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
    })),
    consultants: data.consultants.map((c) => ({
      id: c.id,
      displayName: buildConsultantDisplayLabel(c) ?? c.fullName,
    })),
  };
}

export async function getAppointmentOperationalAnalytics(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly dateFromIso?: string;
    readonly dateToIso?: string;
    readonly correlationId: string;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AppointmentOperationalReportDTO> {
  requireStaffPermission(input.caller, 'reports.read', input.correlationId);
  const now = (input.clock ?? systemClock).now();
  const todayIst = toHospitalIsoDate(now);
  const defaultFrom = addCalendarDaysIso(todayIst, -30);

  const dateFromIso =
    input.dateFromIso && isValidIsoCalendarDate(input.dateFromIso)
      ? input.dateFromIso
      : defaultFrom;
  const dateToIso =
    input.dateToIso && isValidIsoCalendarDate(input.dateToIso)
      ? input.dateToIso
      : todayIst;

  if (dateFromIso > dateToIso) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Report start date must precede end date.',
    });
  }

  const maxToIso = addCalendarDaysIso(dateFromIso, 90);
  const clampedToIso = dateToIso > maxToIso ? maxToIso : dateToIso;

  try {
    const repos = uow.getReadRepositories();
    return await repos.receptionOps.getAppointmentOperationalReport({
      dateFromIso,
      dateToIso: clampedToIso,
      generatedAt: now,
    });
  } catch {
    return {
      state: 'unavailable',
      timezone: 'Asia/Kolkata',
      dateFromIso,
      dateToIso: clampedToIso,
      generatedAtIso: now.toISOString(),
      totals: {
        totalRequests: 0,
        confirmed: 0,
        checkedIn: 0,
        completed: 0,
        cancelled: 0,
        declined: 0,
        noShow: 0,
        expired: 0,
        pendingReview: 0,
        rescheduleProposed: 0,
      },
      byStatus: [],
      bySource: [],
      bySpeciality: [],
      byConsultant: [],
      changeRequestsSummary: { pending: 0, approved: 0, declined: 0 },
      enquiriesSummary: {
        total: 0,
        open: 0,
        responded: 0,
        closed: 0,
        spam: 0,
      },
    };
  }
}
