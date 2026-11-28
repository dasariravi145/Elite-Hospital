import { APPOINTMENT_STATUS_DISPLAY } from './state-machine';
import type {
  AdminAppointmentDTO,
  AppointmentEntity,
  ConsultantEntity,
  PatientContactEntity,
  PublicAppointmentDTO,
  SpecialityEntity,
} from './types';
import type { Locale } from '@/types/i18n';

/**
 * Maps internal appointment, speciality, and optional published consultant details
 * into a strict privacy-minimised public DTO. Never emits internal patient IDs, phone
 * numbers, emails, acknowledgement IDs, or internal staff notes.
 */
export function toPublicAppointmentDTO(params: {
  readonly appointment: AppointmentEntity;
  readonly speciality: SpecialityEntity;
  readonly consultant?: ConsultantEntity | null;
  readonly locale?: Locale;
}): PublicAppointmentDTO {
  const locale = params.locale ?? params.appointment.preferredLanguage;
  const statusInfo = APPOINTMENT_STATUS_DISPLAY[params.appointment.status];

  const isConsultantPubliclyVisible =
    params.consultant &&
    params.consultant.publicationStatus === 'published' &&
    params.consultant.verificationStatus === 'verified';

  const consultantDisplayName = isConsultantPubliclyVisible
    ? params.consultant?.approvedTitle
      ? `${params.consultant.approvedTitle} ${params.consultant.fullName}`
      : params.consultant?.fullName ?? null
    : null;

  return {
    referenceCode: params.appointment.referenceCode,
    status: params.appointment.status,
    statusLabel: statusInfo.label[locale],
    specialitySlug: params.speciality.slug,
    specialityName: params.speciality.name[locale],
    consultantDisplayName,
    consultationType: params.appointment.consultationType,
    preferredDate: params.appointment.preferredDate,
    preferredSession: params.appointment.preferredSession,
    confirmedStartAtIso: params.appointment.confirmedStartAt
      ? params.appointment.confirmedStartAt.toISOString()
      : null,
    confirmedEndAtIso: params.appointment.confirmedEndAt
      ? params.appointment.confirmedEndAt.toISOString()
      : null,
    patientFacingMessage:
      params.appointment.patientFacingMessage?.[locale] ??
      statusInfo.defaultPatientMessage[locale],
    createdAtIso: params.appointment.createdAt.toISOString(),
  };
}

/**
 * Maps persisted operational appointment + minimal patient contact entity into
 * an authorised reception/admin DTO for internal management workflows.
 */
export function toAdminAppointmentDTO(params: {
  readonly appointment: AppointmentEntity;
  readonly patient: PatientContactEntity;
}): AdminAppointmentDTO {
  return {
    id: params.appointment.id,
    referenceCode: params.appointment.referenceCode,
    status: params.appointment.status,
    requestSource: params.appointment.requestSource,
    consultationType: params.appointment.consultationType,
    patient: {
      id: params.patient.id,
      fullName: params.patient.fullName,
      phoneE164: params.patient.phoneE164,
      email: params.patient.email,
      preferredLanguage: params.patient.preferredLanguage,
      isRepresentedPatient: params.patient.isRepresentedPatient,
      representativeName: params.patient.representativeName,
    },
    specialityId: params.appointment.specialityId,
    requestedConsultantId: params.appointment.requestedConsultantId,
    assignedConsultantId: params.appointment.assignedConsultantId,
    preferredDate: params.appointment.preferredDate,
    preferredSession: params.appointment.preferredSession,
    confirmedStartAtIso: params.appointment.confirmedStartAt
      ? params.appointment.confirmedStartAt.toISOString()
      : null,
    confirmedEndAtIso: params.appointment.confirmedEndAt
      ? params.appointment.confirmedEndAt.toISOString()
      : null,
    privacyAcknowledgementId: params.appointment.privacyAcknowledgementId,
    receptionVerifiedBy: params.appointment.receptionVerifiedBy,
    version: params.appointment.version,
    createdAtIso: params.appointment.createdAt.toISOString(),
    updatedAtIso: params.appointment.updatedAt.toISOString(),
  };
}
