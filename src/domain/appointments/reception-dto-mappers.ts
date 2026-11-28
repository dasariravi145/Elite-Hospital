import type {
  AdminAppointmentDetailDTO,
  AdminAppointmentListItemDTO,
  AdminEnquiryDetailDTO,
  AdminEnquiryListItemDTO,
  AppointmentEntity,
  AppointmentOperationalNoteEntity,
  AppointmentQueueEntryEntity,
  AppointmentAllocationEntity,
  AppointmentStatusHistoryEntity,
  ConsultantEntity,
  EnquiryEntity,
  EnquiryResponseEntity,
  EnquiryStatusHistoryEntity,
  PatientChangeRequestEntity,
  PatientContactEntity,
  RescheduleProposalEntity,
  SpecialityEntity,
} from '@/domain/appointments/types';
import { maskPhoneNumber } from '@/lib/formatting';

const NO_SENSITIVE_ID_PATTERN =
  /\b\d{4}\s?\d{4}\s?\d{4}\b|\b[A-Z]{5}\d{4}[A-Z]\b/i;

/**
 * Strips any inadvertent Aadhaar/PAN digit clusters from plain-text administrative notes.
 */
export function sanitizeOperationalNoteText(rawText: string): string {
  const normalized = rawText.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  if (NO_SENSITIVE_ID_PATTERN.test(normalized)) {
    return normalized
      .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[REDACTED-ID]')
      .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[REDACTED-PAN]');
  }
  return normalized;
}

export function buildConsultantDisplayLabel(
  consultant: ConsultantEntity | null | undefined,
): string | null {
  if (!consultant) {
    return null;
  }
  return consultant.approvedTitle
    ? `${consultant.approvedTitle} ${consultant.fullName}`.trim()
    : consultant.fullName;
}

export function toAdminAppointmentListItemDTO(input: {
  readonly appointment: AppointmentEntity;
  readonly patient: PatientContactEntity | null;
  readonly speciality: SpecialityEntity | null;
  readonly consultant: ConsultantEntity | null;
  readonly pendingChangeRequestCount: number;
  readonly pendingRescheduleProposalCount: number;
  readonly queueEntry: AppointmentQueueEntryEntity | null;
}): AdminAppointmentListItemDTO {
  const { appointment, patient, speciality, consultant, queueEntry } = input;
  const maskedPhone = patient
    ? maskPhoneNumber(patient.phoneE164)
    : 'Protected Contact';

  return {
    id: appointment.id,
    referenceCode: appointment.referenceCode,
    status: appointment.status,
    requestSource: appointment.requestSource,
    consultationType: appointment.consultationType,
    patientSummary: {
      id: patient?.id ?? appointment.patientId,
      fullName: patient?.fullName ?? 'Patient record',
      maskedPhone,
      phoneLast4: patient?.phoneLast4 ?? '****',
      preferredLanguage: patient?.preferredLanguage ?? appointment.preferredLanguage,
      isRepresentedPatient: patient?.isRepresentedPatient ?? false,
      representativeName: patient?.representativeName ?? null,
    },
    specialityId: appointment.specialityId,
    specialitySlug: speciality?.slug ?? null,
    specialityName: speciality?.name ?? null,
    requestedConsultantId: appointment.requestedConsultantId,
    assignedConsultantId: appointment.assignedConsultantId,
    consultantDisplayName: buildConsultantDisplayLabel(consultant),
    preferredDate: appointment.preferredDate,
    preferredSession: appointment.preferredSession,
    confirmedStartAtIso: appointment.confirmedStartAt?.toISOString() ?? null,
    confirmedEndAtIso: appointment.confirmedEndAt?.toISOString() ?? null,
    hasPendingChangeRequest: input.pendingChangeRequestCount > 0,
    hasPendingRescheduleProposal: input.pendingRescheduleProposalCount > 0,
    queueEntry: queueEntry
      ? {
          id: queueEntry.id,
          queueNumber: queueEntry.queueNumber,
          queueDateIst: queueEntry.queueDateIst,
          sessionId: queueEntry.sessionId,
          queueStatus: queueEntry.queueStatus,
          checkedInAtIso: queueEntry.checkedInAt.toISOString(),
        }
      : null,
    version: appointment.version,
    createdAtIso: appointment.createdAt.toISOString(),
    updatedAtIso: appointment.updatedAt.toISOString(),
  };
}

export function toAdminAppointmentDetailDTO(input: {
  readonly appointment: AppointmentEntity;
  readonly patient: PatientContactEntity;
  readonly speciality: SpecialityEntity | null;
  readonly consultant: ConsultantEntity | null;
  readonly allocations: ReadonlyArray<AppointmentAllocationEntity>;
  readonly statusHistory: ReadonlyArray<AppointmentStatusHistoryEntity>;
  readonly changeRequests: ReadonlyArray<PatientChangeRequestEntity>;
  readonly rescheduleProposals: ReadonlyArray<RescheduleProposalEntity>;
  readonly operationalNotes: ReadonlyArray<AppointmentOperationalNoteEntity>;
  readonly queueEntry: AppointmentQueueEntryEntity | null;
  readonly includeFullContactDetails: boolean;
}): AdminAppointmentDetailDTO {
  const pendingChangeRequests = input.changeRequests.filter(
    (c) => c.status === 'PENDING',
  ).length;
  const pendingProposals = input.rescheduleProposals.filter(
    (p) => p.status === 'PENDING_PATIENT_RESPONSE',
  ).length;

  const base = toAdminAppointmentListItemDTO({
    appointment: input.appointment,
    patient: input.patient,
    speciality: input.speciality,
    consultant: input.consultant,
    pendingChangeRequestCount: pendingChangeRequests,
    pendingRescheduleProposalCount: pendingProposals,
    queueEntry: input.queueEntry,
  });

  const maskedPhone = maskPhoneNumber(input.patient.phoneE164);

  return {
    ...base,
    patientContact: {
      id: input.patient.id,
      fullName: input.patient.fullName,
      phoneE164: input.includeFullContactDetails
        ? input.patient.phoneE164
        : maskedPhone,
      maskedPhone,
      email: input.includeFullContactDetails ? input.patient.email : null,
      preferredLanguage: input.patient.preferredLanguage,
      isRepresentedPatient: input.patient.isRepresentedPatient,
      representativeName: input.patient.representativeName,
      representativeRelationship: input.patient.representativeRelationship,
      version: input.patient.version,
    },
    privacyAcknowledgementId: input.appointment.privacyAcknowledgementId,
    patientFacingMessage: input.appointment.patientFacingMessage,
    receptionVerifiedBy: input.appointment.receptionVerifiedBy,
    confirmedAtIso: input.appointment.confirmedAt?.toISOString() ?? null,
    cancelledAtIso: input.appointment.cancelledAt?.toISOString() ?? null,
    completedAtIso: input.appointment.completedAt?.toISOString() ?? null,
    allocations: input.allocations.map((a) => ({
      id: a.id,
      consultantId: a.consultantId,
      allocationMode: a.allocationMode,
      slotDate: a.slotDate,
      sessionId: a.sessionId,
      confirmedStartAtIso: a.confirmedStartAt.toISOString(),
      confirmedEndAtIso: a.confirmedEndAt.toISOString(),
      allocationStatus: a.allocationStatus,
      approvedCapacitySnapshot: a.approvedCapacitySnapshot,
      createdAtIso: a.createdAt.toISOString(),
      releasedAtIso: a.releasedAt?.toISOString() ?? null,
    })),
    statusHistory: input.statusHistory.map((h) => ({
      id: h.id,
      previousStatus: h.previousStatus,
      newStatus: h.newStatus,
      actorType: h.actorType,
      actorId: h.actorId,
      reasonCode: h.reasonCode,
      patientFacingMessage: h.patientFacingMessage,
      createdAtIso: h.createdAt.toISOString(),
    })),
    changeRequests: input.changeRequests.map((c) => ({
      id: c.id,
      requestType: c.requestType,
      requestedAlternativeDate: c.requestedAlternativeDate,
      requestedAlternativeSession: c.requestedAlternativeSession,
      status: c.status,
      reviewedByStaffId: c.reviewedByStaffId,
      createdAtIso: c.createdAt.toISOString(),
      reviewedAtIso: c.reviewedAt?.toISOString() ?? null,
      resolvedAtIso: c.resolvedAt?.toISOString() ?? null,
      version: c.version,
    })),
    rescheduleProposals: input.rescheduleProposals.map((p) => ({
      id: p.id,
      proposedConsultantId: p.proposedConsultantId,
      allocationMode: p.allocationMode,
      proposedDate: p.proposedDate,
      proposedSession: p.proposedSession,
      proposedStartAtIso: p.proposedStartAt.toISOString(),
      proposedEndAtIso: p.proposedEndAt.toISOString(),
      status: p.status,
      proposedByStaffId: p.proposedByStaffId,
      expiresAtIso: p.expiresAt.toISOString(),
      patientRespondedAtIso: p.patientRespondedAt?.toISOString() ?? null,
      createdAtIso: p.createdAt.toISOString(),
      version: p.version,
    })),
    operationalNotes: input.operationalNotes.map((n) => ({
      id: n.id,
      noteCategory: n.noteCategory,
      noteText: n.noteText,
      createdByStaffId: n.createdByStaffId,
      createdByStaffName: n.createdByStaffName,
      createdAtIso: n.createdAt.toISOString(),
    })),
  };
}

export function toAdminEnquiryListItemDTO(input: {
  readonly enquiry: EnquiryEntity;
  readonly assignedStaffName: string | null;
}): AdminEnquiryListItemDTO {
  const { enquiry } = input;
  return {
    id: enquiry.id,
    referenceCode: enquiry.referenceCode,
    contactName: enquiry.contactName,
    maskedPhone: maskPhoneNumber(enquiry.phoneE164),
    category: enquiry.category,
    status: enquiry.status,
    preferredLanguage: enquiry.preferredLanguage,
    assignedStaffId: enquiry.assignedStaffId,
    assignedStaffName: input.assignedStaffName,
    hasMessage: Boolean(enquiry.messageBody && enquiry.messageBody.trim().length > 0),
    createdAtIso: enquiry.createdAt.toISOString(),
    updatedAtIso: enquiry.updatedAt.toISOString(),
    version: enquiry.version,
  };
}

export function toAdminEnquiryDetailDTO(input: {
  readonly enquiry: EnquiryEntity;
  readonly assignedStaffName: string | null;
  readonly statusHistory: ReadonlyArray<EnquiryStatusHistoryEntity>;
  readonly responses: ReadonlyArray<EnquiryResponseEntity>;
}): AdminEnquiryDetailDTO {
  const base = toAdminEnquiryListItemDTO({
    enquiry: input.enquiry,
    assignedStaffName: input.assignedStaffName,
  });
  return {
    ...base,
    phoneE164: input.enquiry.phoneE164,
    email: input.enquiry.email,
    messageBody: input.enquiry.messageBody,
    privacyAcknowledgementId: input.enquiry.privacyAcknowledgementId,
    statusHistory: input.statusHistory.map((h) => ({
      id: h.id,
      previousStatus: h.previousStatus,
      newStatus: h.newStatus,
      actorType: h.actorType,
      actorId: h.actorId,
      reasonCode: h.reasonCode,
      createdAtIso: h.createdAt.toISOString(),
    })),
    responses: input.responses.map((r) => ({
      id: r.id,
      responseChannel: r.responseChannel,
      responseSummary: r.responseSummary,
      deliveryStatus: r.deliveryStatus,
      recordedByStaffId: r.recordedByStaffId,
      recordedByStaffName: r.recordedByStaffName,
      createdAtIso: r.createdAt.toISOString(),
    })),
  };
}
