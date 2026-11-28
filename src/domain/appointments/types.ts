import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';

export const APPOINTMENT_LIFECYCLE_STATUSES = [
  'REQUESTED',
  'UNDER_REVIEW',
  'RESCHEDULE_PROPOSED',
  'CONFIRMED',
  'CHECKED_IN',
  'COMPLETED',
  'CANCELLED',
  'DECLINED',
  'NO_SHOW',
  'EXPIRED',
] as const;

export type AppointmentLifecycleStatus =
  (typeof APPOINTMENT_LIFECYCLE_STATUSES)[number];

export const CONSULTATION_SESSION_PREFERENCES = [
  'MORNING',
  'EVENING',
  'ANY_APPROVED_SESSION',
] as const;

export type ConsultationSessionPreference =
  (typeof CONSULTATION_SESSION_PREFERENCES)[number];

export type ConsultationTypeCode = 'in_person' | 'follow_up' | 'online';

export const APPOINTMENT_REQUEST_SOURCES = [
  'public_web',
  'reception_desk',
  'telephone_enquiry',
  'WEBSITE',
  'RECEPTION',
  'TELEPHONE',
  'WALK_IN',
  'APPROVED_ASSISTED_BOOKING',
] as const;

export type AppointmentRequestSource =
  (typeof APPOINTMENT_REQUEST_SOURCES)[number];

export const RECEPTION_ASSISTED_REQUEST_SOURCES = [
  'RECEPTION',
  'TELEPHONE',
  'WALK_IN',
  'APPROVED_ASSISTED_BOOKING',
] as const;

export type ReceptionAssistedRequestSource =
  (typeof RECEPTION_ASSISTED_REQUEST_SOURCES)[number];

export type ActorType = 'patient' | 'reception_staff' | 'administrator' | 'system';

export type ApprovalState = 'draft' | 'pending_review' | 'approved' | 'rejected';

export type PublicationState = 'unpublished' | 'published' | 'archived';

export type AvailabilityEvaluationState =
  | 'REQUESTS_DISABLED'
  | 'CONSULTANT_NOT_ELIGIBLE'
  | 'SCHEDULE_UNKNOWN'
  | 'CONFIRMATION_REQUIRED'
  | 'APPROVED_SESSION_AVAILABLE'
  | 'APPROVED_SESSION_FULL'
  | 'CONSULTANT_UNAVAILABLE'
  | 'OPD_CLOSED';

export interface HospitalSettingsRecord {
  readonly id: string;
  readonly hospitalKey: string;
  readonly hospitalName: string;
  readonly teluguName: string;
  readonly tagline: LocalizedText;
  readonly approvedAddress: LocalizedText;
  readonly generalTelephoneDisplay: string;
  readonly generalTelephoneE164: string;
  readonly schedulingTimezone: 'Asia/Kolkata';
  readonly generalOpeningInfo: LocalizedText;
  readonly generalOpdInfo: LocalizedText;
  readonly appointmentRequestsEnabled: boolean;
  readonly onlineConsultationEnabled: boolean;
  readonly emergencyDepartment24hVerified: boolean;
  readonly bookingWindowDays: number;
  readonly bookingConfiguration: {
    readonly allowUnknownScheduleRequests: boolean;
    readonly requireApprovedPrivacyVersion: boolean;
    readonly duplicateCooldownMinutes: number;
  };
  readonly verificationStatus: VerificationStatus;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface SpecialityEntity {
  readonly id: string;
  readonly slug: SpecialitySlug;
  readonly name: LocalizedText;
  readonly summary: LocalizedText;
  readonly displayOrder: number;
  readonly verificationStatus: VerificationStatus;
  readonly publicationStatus: PublicationState;
  readonly appointmentRequestEligible: boolean;
  readonly isActive: boolean;
}

export interface ConsultantEntity {
  readonly id: string;
  readonly slug: string;
  readonly fullName: string;
  readonly approvedTitle: string | null;
  readonly designation: LocalizedText | null;
  readonly primarySpecialityId: string;
  readonly additionalSpecialityIds: ReadonlyArray<string>;
  readonly qualifications: string;
  readonly consultationTypes: ReadonlyArray<ConsultationTypeCode>;
  readonly consultationFeeMinorUnits: number | null;
  readonly feeCurrency: 'INR';
  readonly feeApproved: boolean;
  readonly verificationStatus: VerificationStatus;
  readonly publicationStatus: PublicationState;
  readonly isActive: boolean;
  readonly appointmentRequestEligible: boolean;
  readonly onlineConsultationEligible: boolean;
  readonly portraitAssetKey: string | null;
  readonly version: number;
}

export interface ConsultantScheduleEntity {
  readonly id: string;
  readonly consultantId: string;
  readonly dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6;
  readonly sessionId: 'morning' | 'evening';
  readonly consultationType: ConsultationTypeCode;
  readonly startTime24: string;
  readonly endTime24: string;
  readonly effectiveStartDate: string;
  readonly effectiveEndDate: string | null;
  readonly slotDurationMinutes: number;
  /** Nullable: unknown capacity remains null and is never treated as unlimited. */
  readonly approvedCapacity: number | null;
  readonly appointmentRequestEligible: boolean;
  readonly approvalStatus: ApprovalState;
  readonly isActive: boolean;
  readonly version: number;
}

export type ScheduleExceptionType =
  | 'unavailable'
  | 'leave'
  | 'modified_schedule'
  | 'additional_approved_session'
  | 'temporary_closure';

export interface ScheduleExceptionEntity {
  readonly id: string;
  readonly consultantId: string | null;
  readonly exceptionDate: string;
  readonly exceptionType: ScheduleExceptionType;
  readonly sessionScope: 'morning' | 'evening' | 'all';
  readonly overrideStartTime24: string | null;
  readonly overrideEndTime24: string | null;
  readonly replacementCapacity: number | null;
  readonly internalReason: string | null;
  readonly publicNote: LocalizedText | null;
  readonly approvalStatus: ApprovalState;
  readonly isActive: boolean;
}

export interface HospitalClosureEntity {
  readonly id: string;
  readonly closureDate: string;
  readonly serviceScope: 'opd_only' | 'speciality_only' | 'complete_hospital_notice';
  readonly specialityId: string | null;
  readonly sessionId: 'morning' | 'evening' | null;
  readonly publicInfo: LocalizedText | null;
  readonly internalReason: string | null;
  readonly approvalStatus: ApprovalState;
  readonly isActive: boolean;
}

export interface PatientContactEntity {
  readonly id: string;
  readonly fullName: string;
  readonly phoneE164: string;
  readonly phoneLast4: string;
  readonly email: string | null;
  readonly preferredLanguage: Locale;
  readonly isRepresentedPatient: boolean;
  readonly representativeName: string | null;
  readonly representativeRelationship: string | null;
  readonly retentionExpiresAt: Date | null;
  readonly anonymizedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface AppointmentEntity {
  readonly id: string;
  readonly referenceCode: string;
  readonly patientId: string;
  readonly specialityId: string;
  readonly requestedConsultantId: string | null;
  readonly assignedConsultantId: string | null;
  readonly consultationType: ConsultationTypeCode;
  readonly requestSource: AppointmentRequestSource;
  /** Local Asia/Kolkata YYYY-MM-DD preserved regardless of future reschedule. */
  readonly preferredDate: string;
  /** Patient's preferred session preserved regardless of future reschedule. */
  readonly preferredSession: ConsultationSessionPreference;
  readonly confirmedStartAt: Date | null;
  readonly confirmedEndAt: Date | null;
  readonly status: AppointmentLifecycleStatus;
  readonly privacyAcknowledgementId: string;
  readonly patientFacingMessage: LocalizedText | null;
  readonly preferredLanguage: Locale;
  readonly receptionVerifiedBy: string | null;
  readonly confirmedAt: Date | null;
  readonly cancelledAt: Date | null;
  readonly completedAt: Date | null;
  readonly retentionExpiresAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface AppointmentStatusHistoryEntity {
  readonly id: string;
  readonly appointmentId: string;
  readonly previousStatus: AppointmentLifecycleStatus | null;
  readonly newStatus: AppointmentLifecycleStatus;
  readonly actorType: ActorType;
  readonly actorId: string | null;
  readonly reasonCode: string | null;
  readonly patientFacingMessage: LocalizedText | null;
  readonly correlationId: string;
  readonly createdAt: Date;
}

export interface AppointmentAllocationEntity {
  readonly id: string;
  readonly appointmentId: string;
  readonly consultantId: string;
  readonly allocationMode: 'exact_slot' | 'session_capacity';
  readonly slotDate: string;
  readonly sessionId: 'morning' | 'evening';
  readonly confirmedStartAt: Date;
  readonly confirmedEndAt: Date;
  readonly allocationStatus: 'ACTIVE' | 'RELEASED';
  readonly capacityResourceRef: string | null;
  readonly approvedCapacitySnapshot: number | null;
  readonly createdAt: Date;
  readonly releasedAt: Date | null;
  readonly version: number;
}

export type AppointmentAccessTokenPurpose =
  | 'status_lookup'
  | 'reschedule_response'
  | 'cancel_verification';

export interface AppointmentAccessTokenEntity {
  readonly id: string;
  readonly appointmentId: string;
  readonly purpose: AppointmentAccessTokenPurpose;
  readonly tokenHash: string;
  readonly createdAt: Date;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
  readonly consumedAt: Date | null;
}

export interface AppointmentIdempotencyEntity {
  readonly id: string;
  readonly operationScope: string;
  readonly idempotencyKey: string;
  readonly requestFingerprint: string;
  readonly appointmentId: string | null;
  readonly processingStatus: 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  readonly createdAt: Date;
  readonly expiresAt: Date;
}

export const ENQUIRY_CATEGORY_CODES = [
  'general_hospital_information',
  'consultation_information',
  'admission_information',
  'insurance_and_billing',
  'health_checkup_information',
  'online_consultation_information',
  'recruitment_information',
  'other_non_medical',
] as const;

export type EnquiryCategoryCode = (typeof ENQUIRY_CATEGORY_CODES)[number];

export const ENQUIRY_STATUS_CODES = [
  'RECEIVED',
  'UNDER_REVIEW',
  'RESPONDED',
  'CLOSED',
  'SPAM',
] as const;

export type EnquiryStatusCode = (typeof ENQUIRY_STATUS_CODES)[number];

export interface EnquiryEntity {
  readonly id: string;
  readonly referenceCode: string;
  readonly contactName: string;
  readonly phoneE164: string;
  readonly email: string | null;
  readonly category: EnquiryCategoryCode;
  readonly messageBody: string | null;
  readonly preferredLanguage: Locale;
  readonly privacyAcknowledgementId: string;
  readonly status: EnquiryStatusCode;
  readonly assignedStaffId: string | null;
  readonly retentionExpiresAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export interface EnquiryStatusHistoryEntity {
  readonly id: string;
  readonly enquiryId: string;
  readonly previousStatus: EnquiryStatusCode | null;
  readonly newStatus: EnquiryStatusCode;
  readonly actorType: ActorType;
  readonly actorId: string | null;
  readonly reasonCode: string | null;
  readonly correlationId: string;
  readonly createdAt: Date;
}

export interface LegalDocumentVersionEntity {
  readonly id: string;
  readonly documentType: 'privacy-policy' | 'terms-and-conditions' | 'accessibility';
  readonly versionTag: string;
  readonly approvalStatus: ApprovalState;
  readonly contentChecksum: string;
  readonly effectiveAt: Date | null;
  readonly approvedAt: Date | null;
  readonly createdAt: Date;
}

export interface PrivacyAcknowledgementEntity {
  readonly id: string;
  readonly patientId: string | null;
  readonly enquiryReferenceId: string | null;
  readonly legalDocumentVersionId: string;
  readonly processingPurpose:
    | 'appointment_request'
    | 'general_enquiry'
    | 'appointment_communications'
    | 'optional_marketing';
  readonly acknowledgementType:
    | 'notice_acknowledgement'
    | 'explicit_consent'
    | 'communication_opt_in';
  readonly consentState: 'ACKNOWLEDGED' | 'GRANTED' | 'DECLINED' | 'WITHDRAWN';
  readonly language: Locale;
  readonly recordedAt: Date;
  readonly withdrawnAt: Date | null;
}

export interface CommunicationPreferencesEntity {
  readonly id: string;
  readonly patientId: string;
  readonly allowPhoneCalls: boolean;
  readonly allowSms: boolean;
  readonly allowEmail: boolean;
  readonly allowWhatsappTransactional: boolean;
  readonly allowMarketingCommunications: boolean;
  readonly preferredLanguage: Locale;
  readonly consentVersion: string;
  readonly updatedAt: Date;
  readonly version: number;
}

export type OutboxEventType =
  | 'AppointmentRequested'
  | 'AppointmentConfirmed'
  | 'AppointmentReminderDue'
  | 'AppointmentRescheduleProposed'
  | 'AppointmentRescheduleProposalWithdrawn'
  | 'AppointmentRescheduled'
  | 'AppointmentCancellationRequested'
  | 'AppointmentRescheduleRequested'
  | 'AppointmentRescheduleAccepted'
  | 'AppointmentRescheduleDeclined'
  | 'AppointmentChangeRequestReviewed'
  | 'AppointmentConsultantAssigned'
  | 'AppointmentCheckedIn'
  | 'AppointmentNoShowRecorded'
  | 'AppointmentCancelled'
  | 'AppointmentDeclined'
  | 'AppointmentCompleted'
  | 'AppointmentVerificationRequested'
  | 'EnquiryReceived'
  | 'HospitalEnquiryReceived'
  | 'HospitalEnquiryAssigned'
  | 'EnquiryStatusUpdated'
  | 'EnquiryResponseRecorded'
  | 'ConsultantProfilePublished'
  | 'ConsultantProfileUnpublished'
  | 'ConsultantProfileUpdated'
  | 'ConsultantLeaveApproved'
  | 'ConsultantScheduleChanged'
  | 'SpecialityPublished'
  | 'SpecialityUnpublished'
  | 'ApprovedOPDInformationUpdated'
  | 'ApprovedConsultationInformationUpdated'
  | 'KnowledgeSourcePublished'
  | 'KnowledgeSourceUpdated'
  | 'KnowledgeSourceUnpublished'
  | 'KnowledgeSourceArchived'
  | 'CommunicationDeliveryFailed';

export type VerificationChannel = 'sms' | 'email' | 'whatsapp';
export type VerificationChallengeStatus =
  | 'PENDING'
  | 'VERIFIED'
  | 'LOCKED'
  | 'EXPIRED'
  | 'REVOKED';
export type VerificationDeliveryState =
  | 'NOT_SENT'
  | 'PROVIDER_UNAVAILABLE'
  | 'DISPATCHED'
  | 'FAILED';

export interface VerificationChallengeEntity {
  readonly id: string;
  readonly appointmentId: string;
  readonly purpose: AppointmentAccessTokenPurpose;
  readonly channel: VerificationChannel;
  readonly protectedDestination: string;
  readonly codeDigest: string;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly challengeStatus: VerificationChallengeStatus;
  readonly deliveryState: VerificationDeliveryState;
  readonly correlationId: string;
  readonly createdAt: Date;
  readonly lastAttemptAt: Date | null;
  readonly expiresAt: Date;
  readonly consumedAt: Date | null;
  readonly revokedAt: Date | null;
}

export type PatientAccessOperation =
  | 'status:read'
  | 'cancellation:request'
  | 'reschedule:request'
  | 'reschedule:respond';

export interface PatientAccessSessionEntity {
  readonly id: string;
  readonly appointmentId: string;
  readonly challengeId: string | null;
  readonly tokenHash: string;
  readonly permittedOperations: ReadonlyArray<PatientAccessOperation>;
  readonly createdAt: Date;
  readonly expiresAt: Date;
  readonly revokedAt: Date | null;
  readonly lastAccessedAt: Date | null;
}

export type PatientChangeRequestType =
  | 'CANCELLATION_REQUEST'
  | 'RESCHEDULE_REQUEST';

export type PatientChangeRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'DECLINED'
  | 'WITHDRAWN'
  | 'EXPIRED';

export interface PatientChangeRequestEntity {
  readonly id: string;
  readonly appointmentId: string;
  readonly requestType: PatientChangeRequestType;
  readonly requestedAlternativeDate: string | null;
  readonly requestedAlternativeSession: ConsultationSessionPreference | null;
  readonly status: PatientChangeRequestStatus;
  readonly idempotencyKey: string | null;
  readonly reviewedByStaffId: string | null;
  readonly createdAt: Date;
  readonly reviewedAt: Date | null;
  readonly resolvedAt: Date | null;
  readonly updatedAt: Date;
  readonly version: number;
}

export type RescheduleProposalStatus =
  | 'PENDING_PATIENT_RESPONSE'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'EXPIRED'
  | 'SUPERSEDED';

export interface RescheduleProposalEntity {
  readonly id: string;
  readonly appointmentId: string;
  readonly proposedConsultantId: string;
  readonly allocationMode: 'exact_slot' | 'session_capacity';
  readonly proposedDate: string;
  readonly proposedSession: 'morning' | 'evening';
  readonly proposedStartAt: Date;
  readonly proposedEndAt: Date;
  readonly status: RescheduleProposalStatus;
  readonly proposedByStaffId: string | null;
  readonly expiresAt: Date;
  readonly patientRespondedAt: Date | null;
  readonly createdAt: Date;
  readonly version: number;
}

export type OutboxAggregateType =
  | 'appointment'
  | 'enquiry'
  | 'cms_knowledge_source'
  | 'consultant'
  | 'speciality'
  | 'hospital_settings'
  | 'hospital_closure'
  | 'communication_notification';

export interface NotificationOutboxEntity {
  readonly id: string;
  readonly idempotencyKey: string;
  readonly eventType: OutboxEventType;
  readonly aggregateType: OutboxAggregateType;
  readonly aggregateId: string;
  readonly eventVersion: number;
  readonly channel: 'whatsapp' | 'email' | 'sms' | 'phone_call' | 'internal_desk';
  readonly payload: Readonly<Record<string, unknown>>;
  readonly correlationId: string;
  readonly deliveryStatus: 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED' | 'DEAD_LETTER';
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly nextRetryAt: Date | null;
  readonly leaseOwner?: string | null;
  readonly leaseExpiresAt?: Date | null;
  readonly sanitizedErrorCode: string | null;
  readonly createdAt: Date;
  readonly processedAt: Date | null;
}

export interface AuditEventEntity {
  readonly id: string;
  readonly actorType: ActorType;
  readonly actorId: string | null;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId: string | null;
  readonly correlationId: string;
  readonly sanitizedChangeMetadata: Readonly<
    Record<string, string | number | boolean | null>
  >;
  readonly outcome: 'success' | 'denied' | 'error';
  readonly ipHash: string | null;
  readonly createdAt: Date;
}

/** Strict non-sensitive public appointment response exposed to patient callers. */
export interface PublicAppointmentDTO {
  readonly referenceCode: string;
  readonly status: AppointmentLifecycleStatus;
  readonly statusLabel: string;
  readonly specialitySlug: SpecialitySlug;
  readonly specialityName: string;
  readonly consultantDisplayName: string | null;
  readonly consultationType: ConsultationTypeCode;
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  readonly confirmedStartAtIso: string | null;
  readonly confirmedEndAtIso: string | null;
  readonly patientFacingMessage: string;
  readonly createdAtIso: string;
}

/** Authorised staff operational DTO separated cleanly from public patient responses. */
export interface AdminAppointmentDTO {
  readonly id: string;
  readonly referenceCode: string;
  readonly status: AppointmentLifecycleStatus;
  readonly requestSource: AppointmentRequestSource;
  readonly consultationType: ConsultationTypeCode;
  readonly patient: {
    readonly id: string;
    readonly fullName: string;
    readonly phoneE164: string;
    readonly email: string | null;
    readonly preferredLanguage: Locale;
    readonly isRepresentedPatient: boolean;
    readonly representativeName: string | null;
  };
  readonly specialityId: string;
  readonly requestedConsultantId: string | null;
  readonly assignedConsultantId: string | null;
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  readonly confirmedStartAtIso: string | null;
  readonly confirmedEndAtIso: string | null;
  readonly privacyAcknowledgementId: string;
  readonly receptionVerifiedBy: string | null;
  readonly version: number;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}

export const APPOINTMENT_OPERATIONAL_NOTE_CATEGORIES = [
  'reception_contact_attempt',
  'scheduling_clarification',
  'alternative_session_requested',
  'patient_communication_recorded',
  'consultant_coordination',
] as const;

export type AppointmentOperationalNoteCategory =
  (typeof APPOINTMENT_OPERATIONAL_NOTE_CATEGORIES)[number];

export interface AppointmentOperationalNoteEntity {
  readonly id: string;
  readonly appointmentId: string;
  readonly noteCategory: AppointmentOperationalNoteCategory;
  readonly noteText: string;
  readonly createdByStaffId: string | null;
  readonly createdByStaffName: string | null;
  readonly createdAt: Date;
}

export const APPOINTMENT_QUEUE_STATUSES = [
  'CHECKED_IN',
  'CALLED',
  'COMPLETED',
  'CANCELLED',
] as const;

export type AppointmentQueueStatus =
  (typeof APPOINTMENT_QUEUE_STATUSES)[number];

export interface AppointmentQueueEntryEntity {
  readonly id: string;
  readonly appointmentId: string;
  readonly queueDateIst: string;
  readonly sessionId: 'morning' | 'evening';
  readonly consultantId: string | null;
  readonly scopeKey: string;
  readonly queueNumber: number;
  readonly queueStatus: AppointmentQueueStatus;
  readonly checkedInAt: Date;
  readonly checkedInByStaffId: string | null;
  readonly calledAt: Date | null;
  readonly completedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly version: number;
}

export const ENQUIRY_RESPONSE_CHANNELS = [
  'phone_call',
  'email',
  'sms',
  'whatsapp',
  'reception_desk',
] as const;

export type EnquiryResponseChannel = (typeof ENQUIRY_RESPONSE_CHANNELS)[number];

export const ENQUIRY_RESPONSE_DELIVERY_STATUSES = [
  'DRAFT',
  'RECORDED',
  'QUEUED',
  'DISPATCHED',
  'FAILED',
] as const;

export type EnquiryResponseDeliveryStatus =
  (typeof ENQUIRY_RESPONSE_DELIVERY_STATUSES)[number];

export interface EnquiryResponseEntity {
  readonly id: string;
  readonly enquiryId: string;
  readonly responseChannel: EnquiryResponseChannel;
  readonly responseSummary: string;
  readonly deliveryStatus: EnquiryResponseDeliveryStatus;
  readonly recordedByStaffId: string | null;
  readonly recordedByStaffName: string | null;
  readonly createdAt: Date;
}

/** List-level appointment summary with masked phone contact for operational safety. */
export interface AdminAppointmentListItemDTO {
  readonly id: string;
  readonly referenceCode: string;
  readonly status: AppointmentLifecycleStatus;
  readonly requestSource: AppointmentRequestSource;
  readonly consultationType: ConsultationTypeCode;
  readonly patientSummary: {
    readonly id: string;
    readonly fullName: string;
    readonly maskedPhone: string;
    readonly phoneLast4: string;
    readonly preferredLanguage: Locale;
    readonly isRepresentedPatient: boolean;
    readonly representativeName: string | null;
  };
  readonly specialityId: string;
  readonly specialitySlug: SpecialitySlug | null;
  readonly specialityName: LocalizedText | null;
  readonly requestedConsultantId: string | null;
  readonly assignedConsultantId: string | null;
  readonly consultantDisplayName: string | null;
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  readonly confirmedStartAtIso: string | null;
  readonly confirmedEndAtIso: string | null;
  readonly hasPendingChangeRequest: boolean;
  readonly hasPendingRescheduleProposal: boolean;
  readonly queueEntry: {
    readonly id: string;
    readonly queueNumber: number;
    readonly queueDateIst: string;
    readonly sessionId: 'morning' | 'evening';
    readonly queueStatus: AppointmentQueueStatus;
    readonly checkedInAtIso: string;
  } | null;
  readonly version: number;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}

/** Authorised full appointment detail dossier gated to role permissions and scope. */
export interface AdminAppointmentDetailDTO extends AdminAppointmentListItemDTO {
  readonly patientContact: {
    readonly id: string;
    readonly fullName: string;
    readonly phoneE164: string;
    readonly maskedPhone: string;
    readonly email: string | null;
    readonly preferredLanguage: Locale;
    readonly isRepresentedPatient: boolean;
    readonly representativeName: string | null;
    readonly representativeRelationship: string | null;
    readonly version: number;
  };
  readonly privacyAcknowledgementId: string;
  readonly patientFacingMessage: LocalizedText | null;
  readonly receptionVerifiedBy: string | null;
  readonly confirmedAtIso: string | null;
  readonly cancelledAtIso: string | null;
  readonly completedAtIso: string | null;
  readonly allocations: ReadonlyArray<{
    readonly id: string;
    readonly consultantId: string;
    readonly allocationMode: 'exact_slot' | 'session_capacity';
    readonly slotDate: string;
    readonly sessionId: 'morning' | 'evening';
    readonly confirmedStartAtIso: string;
    readonly confirmedEndAtIso: string;
    readonly allocationStatus: 'ACTIVE' | 'RELEASED';
    readonly approvedCapacitySnapshot: number | null;
    readonly createdAtIso: string;
    readonly releasedAtIso: string | null;
  }>;
  readonly statusHistory: ReadonlyArray<{
    readonly id: string;
    readonly previousStatus: AppointmentLifecycleStatus | null;
    readonly newStatus: AppointmentLifecycleStatus;
    readonly actorType: ActorType;
    readonly actorId: string | null;
    readonly reasonCode: string | null;
    readonly patientFacingMessage: LocalizedText | null;
    readonly createdAtIso: string;
  }>;
  readonly changeRequests: ReadonlyArray<{
    readonly id: string;
    readonly requestType: PatientChangeRequestType;
    readonly requestedAlternativeDate: string | null;
    readonly requestedAlternativeSession: ConsultationSessionPreference | null;
    readonly status: PatientChangeRequestStatus;
    readonly reviewedByStaffId: string | null;
    readonly createdAtIso: string;
    readonly reviewedAtIso: string | null;
    readonly resolvedAtIso: string | null;
    readonly version: number;
  }>;
  readonly rescheduleProposals: ReadonlyArray<{
    readonly id: string;
    readonly proposedConsultantId: string;
    readonly allocationMode: 'exact_slot' | 'session_capacity';
    readonly proposedDate: string;
    readonly proposedSession: 'morning' | 'evening';
    readonly proposedStartAtIso: string;
    readonly proposedEndAtIso: string;
    readonly status: RescheduleProposalStatus;
    readonly proposedByStaffId: string | null;
    readonly expiresAtIso: string;
    readonly patientRespondedAtIso: string | null;
    readonly createdAtIso: string;
    readonly version: number;
  }>;
  readonly operationalNotes: ReadonlyArray<{
    readonly id: string;
    readonly noteCategory: AppointmentOperationalNoteCategory;
    readonly noteText: string;
    readonly createdByStaffId: string | null;
    readonly createdByStaffName: string | null;
    readonly createdAtIso: string;
  }>;
}

export interface AdminCalendarEventDTO {
  readonly appointmentId: string;
  readonly referenceCode: string;
  readonly status: AppointmentLifecycleStatus;
  readonly consultantId: string;
  readonly consultantName: string;
  readonly specialityName: LocalizedText | null;
  readonly patientName: string;
  readonly maskedPhone: string;
  readonly consultationType: ConsultationTypeCode;
  readonly dateIso: string;
  readonly sessionId: 'morning' | 'evening';
  readonly startAtIso: string;
  readonly endAtIso: string;
  readonly startTimeIst: string;
  readonly endTimeIst: string;
  readonly queueNumber: number | null;
  readonly queueStatus: AppointmentQueueStatus | null;
  readonly version: number;
}

export interface AdminCalendarScheduleSummaryDTO {
  readonly consultantId: string;
  readonly consultantName: string;
  readonly specialityId: string;
  readonly specialityName: LocalizedText | null;
  readonly dateIso: string;
  readonly isClosedDay: boolean;
  readonly closureNotice: string | null;
  readonly exceptionState:
    | 'none'
    | 'unavailable'
    | 'leave'
    | 'modified_schedule'
    | 'additional_approved_session'
    | 'temporary_closure';
  readonly sessions: ReadonlyArray<{
    readonly sessionId: 'morning' | 'evening';
    readonly startTime24: string;
    readonly endTime24: string;
    readonly approvedCapacity: number | null;
    readonly activeAllocationCount: number;
    readonly availabilityState: 'available' | 'full' | 'unavailable' | 'closed' | 'unknown';
  }>;
  readonly events: ReadonlyArray<AdminCalendarEventDTO>;
}

export interface AdminEnquiryListItemDTO {
  readonly id: string;
  readonly referenceCode: string;
  readonly contactName: string;
  readonly maskedPhone: string;
  readonly category: EnquiryCategoryCode;
  readonly status: EnquiryStatusCode;
  readonly preferredLanguage: Locale;
  readonly assignedStaffId: string | null;
  readonly assignedStaffName: string | null;
  readonly hasMessage: boolean;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
  readonly version: number;
}

export interface AdminEnquiryDetailDTO extends AdminEnquiryListItemDTO {
  readonly phoneE164: string;
  readonly email: string | null;
  readonly messageBody: string | null;
  readonly privacyAcknowledgementId: string;
  readonly statusHistory: ReadonlyArray<{
    readonly id: string;
    readonly previousStatus: EnquiryStatusCode | null;
    readonly newStatus: EnquiryStatusCode;
    readonly actorType: ActorType;
    readonly actorId: string | null;
    readonly reasonCode: string | null;
    readonly createdAtIso: string;
  }>;
  readonly responses: ReadonlyArray<{
    readonly id: string;
    readonly responseChannel: EnquiryResponseChannel;
    readonly responseSummary: string;
    readonly deliveryStatus: EnquiryResponseDeliveryStatus;
    readonly recordedByStaffId: string | null;
    readonly recordedByStaffName: string | null;
    readonly createdAtIso: string;
  }>;
}

export interface AppointmentOperationalReportDTO {
  readonly state: 'available' | 'unavailable';
  readonly timezone: 'Asia/Kolkata';
  readonly dateFromIso: string;
  readonly dateToIso: string;
  readonly generatedAtIso: string;
  readonly totals: {
    readonly totalRequests: number;
    readonly confirmed: number;
    readonly checkedIn: number;
    readonly completed: number;
    readonly cancelled: number;
    readonly declined: number;
    readonly noShow: number;
    readonly expired: number;
    readonly pendingReview: number;
    readonly rescheduleProposed: number;
  };
  readonly byStatus: ReadonlyArray<{
    readonly status: AppointmentLifecycleStatus;
    readonly count: number;
  }>;
  readonly bySource: ReadonlyArray<{
    readonly source: AppointmentRequestSource;
    readonly count: number;
  }>;
  readonly bySpeciality: ReadonlyArray<{
    readonly specialityId: string;
    readonly specialityName: LocalizedText | null;
    readonly total: number;
    readonly confirmedOrProgressed: number;
    readonly completed: number;
    readonly cancelled: number;
    readonly noShow: number;
  }>;
  readonly byConsultant: ReadonlyArray<{
    readonly consultantId: string;
    readonly consultantName: string;
    readonly assignedTotal: number;
    readonly completed: number;
    readonly noShow: number;
  }>;
  readonly changeRequestsSummary: {
    readonly pending: number;
    readonly approved: number;
    readonly declined: number;
  };
  readonly enquiriesSummary: {
    readonly total: number;
    readonly open: number;
    readonly responded: number;
    readonly closed: number;
    readonly spam: number;
  };
}
