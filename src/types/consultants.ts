import type {
  ConsultantProfileRecord,
  SpecialitySlug,
  VerificationStatus,
} from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';

export type ConsultantVerificationState =
  | 'draft'
  | 'pending_verification'
  | 'verified';

export type ConsultantPublicationState =
  | 'unpublished'
  | 'published'
  | 'archived';

export type ConsultationType = 'in_person' | 'follow_up' | 'online';

export type ConsultantLanguageCode = 'en' | 'te' | 'hi' | 'ta' | 'kn';

export type ConsultantSortOption = 'display_order' | 'name_asc' | 'name_desc';

export type RegistrationVerificationStatus =
  | 'unverified'
  | 'pending_review'
  | 'verified'
  | 'not_disclosed';

export type FeeApprovalStatus = 'unavailable' | 'pending_approval' | 'approved';

export type ConsultantAvailabilityStatus =
  | 'schedule_unavailable'
  | 'schedule_pending_confirmation'
  | 'general_schedule_available'
  | 'requires_confirmation'
  | 'verified_slot_available'
  | 'temporarily_unavailable';

export interface ConsultantQualificationEntry {
  degreeName: string;
  institution?: string;
  completionYear?: number;
  trainingNote?: LocalizedText;
  approvedForPublic: boolean;
  verificationStatus: VerificationStatus;
}

export interface ConsultantRegistrationInfo {
  registrationNumber?: string;
  registrationAuthority?: string;
  publicVerificationReference?: string;
  verificationStatus: RegistrationVerificationStatus;
  lastVerifiedAt: string | null;
  displayApproved: boolean;
}

export interface ConsultantConsultationFee {
  /** Consultation fee in INR integer minor units (paise: e.g. 50000 = ₹500). */
  amountMinorUnits?: number;
  currency: 'INR';
  consultationType: ConsultationType;
  approvalStatus: FeeApprovalStatus;
  effectiveDate: string | null;
  displayApproved: boolean;
}

export interface ConsultantFieldApprovalFlags {
  identityApproved: boolean;
  hospitalAssociationApproved: boolean;
  qualificationsApproved: boolean;
  designationApproved: boolean;
  specialityApproved: boolean;
  registrationApproved: boolean;
  portraitConsentApproved: boolean;
  biographyApproved: boolean;
  scheduleApproved: boolean;
  feeApproved: boolean;
}

export interface ConsultantPrivateAdminMetadata {
  privatePhoneNumber?: string;
  privateEmail?: string;
  residentialAddressNote?: string;
  registrationDocumentRef?: string | null;
  internalVerificationNotes?: string;
  internalSourceReferences: ReadonlyArray<string>;
  verifiedByStaffId?: string | null;
  lastVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Full internal/repository consultant domain record.
 * Must NEVER be passed directly to client or public UI components; always map through
 * `toConsultantPublicDTO` after checking publication and verification policies.
 */
export interface ConsultantDomainRecord {
  id: string;
  slug: string;
  fullName: string;
  approvedTitle?: string;
  designation?: LocalizedText;
  primarySpecialitySlug: SpecialitySlug;
  additionalSpecialitySlugs: ReadonlyArray<SpecialitySlug>;
  qualifications: ReadonlyArray<ConsultantQualificationEntry>;
  qualificationsSummary?: string;
  registration: ConsultantRegistrationInfo;
  biography?: LocalizedText;
  clinicalInterests: ReadonlyArray<LocalizedText>;
  verifiedYearsOfExperience?: number;
  languagesSpoken: ReadonlyArray<ConsultantLanguageCode>;
  portraitAssetId?: string;
  consultationTypes: ReadonlyArray<ConsultationType>;
  consultationFees: ReadonlyArray<ConsultantConsultationFee>;
  generalConsultationSchedule?: LocalizedText;
  availabilityStatus: ConsultantAvailabilityStatus;
  appointmentRequestEligible: boolean;
  onlineConsultationEligible: boolean;
  displayOrder: number;
  isActive: boolean;
  verificationState: ConsultantVerificationState;
  publicationState: ConsultantPublicationState;
  approvals: ConsultantFieldApprovalFlags;
  adminMetadata: ConsultantPrivateAdminMetadata;
  isTestFixture?: boolean;
}

export interface PublicConsultantQualification {
  degreeName: string;
  institution?: string;
  completionYear?: number;
  trainingNote?: LocalizedText;
}

export interface PublicConsultantRegistration {
  registrationNumber: string;
  registrationAuthority: string;
  publicVerificationReference?: string;
  lastVerifiedAt: string | null;
}

export interface PublicConsultantFee {
  amountMinorUnits: number;
  currency: 'INR';
  consultationType: ConsultationType;
  effectiveDate: string | null;
}

/**
 * Privacy-safe public DTO exposed to Next.js Server Components, Client Components,
 * metadata builders, structured data, and public search results.
 */
export interface ConsultantPublicDTO {
  id: string;
  slug: string;
  displayName: string;
  fullName: string;
  approvedTitle?: string;
  designation?: LocalizedText;
  primarySpecialitySlug: SpecialitySlug;
  additionalSpecialitySlugs: ReadonlyArray<SpecialitySlug>;
  qualifications: ReadonlyArray<PublicConsultantQualification>;
  qualificationsSummary?: string;
  registration?: PublicConsultantRegistration;
  biography?: LocalizedText;
  clinicalInterests: ReadonlyArray<LocalizedText>;
  verifiedYearsOfExperience?: number;
  languagesSpoken: ReadonlyArray<ConsultantLanguageCode>;
  portraitAssetId?: string;
  consultationTypes: ReadonlyArray<ConsultationType>;
  approvedFees: ReadonlyArray<PublicConsultantFee>;
  generalConsultationSchedule?: LocalizedText;
  availabilityStatus: ConsultantAvailabilityStatus;
  appointmentRequestEligible: boolean;
  onlineConsultationEligible: boolean;
  displayOrder: number;
  isVerified: true;
  lastVerifiedAt: string | null;
  isTestFixture?: boolean;
}

export type IsoWeekdayMonToSun = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type OpdOperatingWeekday = 1 | 2 | 3 | 4 | 5 | 6;

export interface ConsultantScheduleRule {
  id: string;
  consultantId: string;
  dayOfWeek: OpdOperatingWeekday;
  sessionType: 'morning' | 'evening';
  startTime24: string;
  endTime24: string;
  effectiveStartDate: string;
  effectiveEndDate: string | null;
  isActive: boolean;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  timezone: 'Asia/Kolkata';
  consultationType: ConsultationType;
}

export type ScheduleExceptionKind =
  | 'consultant_leave'
  | 'hospital_holiday'
  | 'temporary_change'
  | 'temporarily_unavailable';

export interface ConsultantScheduleException {
  id: string;
  /** Null applies across the hospital (e.g. hospital holiday). */
  consultantId: string | null;
  exceptionDate: string;
  kind: ScheduleExceptionKind;
  sessionType: 'morning' | 'evening' | 'all';
  consultationTypeRestriction?: ConsultationType;
  overrideStartTime24?: string;
  overrideEndTime24?: string;
  reasonSummary?: LocalizedText;
  isActive: boolean;
  approvalStatus: 'pending' | 'approved' | 'rejected';
}

export interface ResolvedConsultantAvailability {
  state: ConsultantAvailabilityStatus;
  canRequestAppointment: boolean;
  displayDate?: string;
  effectiveWindowLabel?: string;
  message: LocalizedText;
  appliedExceptionKind?: ScheduleExceptionKind;
}

export interface ConsultantAppointmentHandoff {
  consultantId: string;
  specialitySlug: SpecialitySlug;
  preferredDate?: string;
  preferredSession?: 'morning' | 'evening';
  consultationType?: ConsultationType;
}

export interface ConsultantAuditEvent {
  eventId: string;
  consultantId: string;
  action:
    | 'create_consultant'
    | 'update_consultant'
    | 'verify_consultant'
    | 'publish_consultant'
    | 'unpublish_consultant'
    | 'archive_consultant'
    | 'update_portrait'
    | 'update_qualifications'
    | 'verify_registration'
    | 'assign_specialities'
    | 'update_schedule'
    | 'manage_schedule_exception'
    | 'update_fee'
    | 'toggle_appointment_eligibility';
  actorStaffId: string;
  occurredAt: string;
  summary: string;
}

export interface ConsultantAdminActionResult<T = ConsultantDomainRecord> {
  accepted: boolean;
  reason?: string;
  record?: T;
  auditEvent?: ConsultantAuditEvent;
}

/**
 * Administrative service contract reserved for Prompts 14–17.
 * All mutations must enforce verified staff authorisation before implementation.
 */
export interface ConsultantAdminServiceContract {
  createConsultant(
    actorStaffId: string,
    payload: Omit<ConsultantDomainRecord, 'id' | 'adminMetadata'>,
  ): Promise<ConsultantAdminActionResult>;
  updateConsultant(
    actorStaffId: string,
    consultantId: string,
    patch: Partial<ConsultantDomainRecord>,
  ): Promise<ConsultantAdminActionResult>;
  setVerificationState(
    actorStaffId: string,
    consultantId: string,
    verificationState: ConsultantVerificationState,
  ): Promise<ConsultantAdminActionResult>;
  setPublicationState(
    actorStaffId: string,
    consultantId: string,
    publicationState: ConsultantPublicationState,
  ): Promise<ConsultantAdminActionResult>;
  updateScheduleRule(
    actorStaffId: string,
    rule: ConsultantScheduleRule,
  ): Promise<ConsultantAdminActionResult<ConsultantScheduleRule>>;
  upsertScheduleException(
    actorStaffId: string,
    exception: ConsultantScheduleException,
  ): Promise<ConsultantAdminActionResult<ConsultantScheduleException>>;
}

export type LegacyConsultantProfile = ConsultantProfileRecord;
