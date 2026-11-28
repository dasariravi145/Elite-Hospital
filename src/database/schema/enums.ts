import { pgEnum } from 'drizzle-orm/pg-core';

export const verificationStatusEnum = pgEnum('verification_status', [
  'provisional',
  'verified',
  'pending_review',
]);

export const publicationStatusEnum = pgEnum('publication_status', [
  'unpublished',
  'published',
  'archived',
]);

export const approvalStatusEnum = pgEnum('approval_status', [
  'draft',
  'pending_review',
  'approved',
  'rejected',
]);

export const consultationTypeEnum = pgEnum('consultation_type', [
  'in_person',
  'follow_up',
  'online',
]);

export const localeEnum = pgEnum('locale', ['en', 'te']);

export const opdSessionEnum = pgEnum('opd_session', ['morning', 'evening']);

export const opdSessionPreferenceEnum = pgEnum('opd_session_preference', [
  'MORNING',
  'EVENING',
  'ANY_APPROVED_SESSION',
]);

/**
 * Legacy Prompt 01 appointment status enum preserved alongside the Prompt 10 canonical
 * `appointment_lifecycle_status` enum to keep existing migrations cleanly evolvable.
 */
export const appointmentStatusEnum = pgEnum('appointment_status', [
  'pending',
  'confirmed',
  'rescheduled',
  'cancelled',
  'completed',
  'no_show',
]);

export const appointmentLifecycleStatusEnum = pgEnum('appointment_lifecycle_status', [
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
]);

export const appointmentRequestSourceEnum = pgEnum('appointment_request_source', [
  'public_web',
  'reception_desk',
  'telephone_enquiry',
  'WEBSITE',
  'RECEPTION',
  'TELEPHONE',
  'WALK_IN',
  'APPROVED_ASSISTED_BOOKING',
]);

export const appointmentOperationalNoteCategoryEnum = pgEnum(
  'appointment_operational_note_category',
  [
    'reception_contact_attempt',
    'scheduling_clarification',
    'alternative_session_requested',
    'patient_communication_recorded',
    'consultant_coordination',
  ],
);

export const appointmentQueueStatusEnum = pgEnum('appointment_queue_status', [
  'CHECKED_IN',
  'CALLED',
  'COMPLETED',
  'CANCELLED',
]);

export const enquiryResponseChannelEnum = pgEnum('enquiry_response_channel', [
  'phone_call',
  'email',
  'sms',
  'whatsapp',
  'reception_desk',
]);

export const enquiryResponseDeliveryStatusEnum = pgEnum(
  'enquiry_response_delivery_status',
  ['DRAFT', 'RECORDED', 'QUEUED', 'DISPATCHED', 'FAILED'],
);

export const consultantOperationalStatusEnum = pgEnum(
  'consultant_operational_status',
  ['ACTIVE', 'TEMPORARILY_UNAVAILABLE', 'INACTIVE', 'ARCHIVED'],
);

export const consultantRegistrationVerificationStateEnum = pgEnum(
  'consultant_registration_verification_state',
  [
    'UNVERIFIED',
    'PENDING_REVIEW',
    'VERIFIED',
    'REJECTED',
    'REVERIFICATION_REQUIRED',
  ],
);

export const consultantProfileWorkflowStatusEnum = pgEnum(
  'consultant_profile_workflow_status',
  [
    'DRAFT',
    'PENDING_REVIEW',
    'APPROVED',
    'PUBLISHED',
    'UNPUBLISHED',
    'ARCHIVED',
  ],
);

export const consultantSchedulingModeEnum = pgEnum(
  'consultant_scheduling_mode',
  ['session_based', 'exact_slot'],
);

export const consultantLeaveStatusEnum = pgEnum('consultant_leave_status', [
  'REQUESTED',
  'APPROVED',
  'DECLINED',
  'WITHDRAWN',
  'CANCELLED',
]);

export const consultantLeaveReasonCategoryEnum = pgEnum(
  'consultant_leave_reason_category',
  [
    'planned_leave',
    'conference_cme',
    'administrative_duty',
    'emergency_personal',
    'other_non_clinical',
  ],
);

export const scheduleConflictTypeEnum = pgEnum('schedule_conflict_type', [
  'LEAVE_AFFECTING_APPOINTMENTS',
  'SCHEDULE_CHANGE_AFFECTING_ALLOCATIONS',
  'CAPACITY_REDUCTION_BELOW_ALLOCATIONS',
  'OVERLAPPING_SCHEDULES',
  'CONFLICTING_EXCEPTIONS',
  'CONSULTANT_DEACTIVATION_WITH_BOOKINGS',
  'SPECIALITY_CHANGE_WITH_PENDING_REQUESTS',
]);

export const scheduleConflictResolutionStatusEnum = pgEnum(
  'schedule_conflict_resolution_status',
  ['OPEN', 'IN_REVIEW', 'RESOLVED'],
);

export const allocationStatusEnum = pgEnum('allocation_status', ['ACTIVE', 'RELEASED']);

export const allocationModeEnum = pgEnum('allocation_mode', [
  'exact_slot',
  'session_capacity',
]);

export const scheduleExceptionTypeEnum = pgEnum('schedule_exception_type', [
  'unavailable',
  'leave',
  'modified_schedule',
  'additional_approved_session',
  'temporary_closure',
]);

export const hospitalClosureScopeEnum = pgEnum('hospital_closure_scope', [
  'opd_only',
  'speciality_only',
  'complete_hospital_notice',
]);

export const actorTypeEnum = pgEnum('actor_type', [
  'patient',
  'reception_staff',
  'administrator',
  'system',
]);

export const appointmentAccessTokenPurposeEnum = pgEnum(
  'appointment_access_token_purpose',
  ['status_lookup', 'reschedule_response', 'cancel_verification'],
);

export const idempotencyProcessingStatusEnum = pgEnum('idempotency_processing_status', [
  'IN_PROGRESS',
  'COMPLETED',
  'FAILED',
]);

export const enquiryCategoryEnum = pgEnum('enquiry_category', [
  'general_hospital_information',
  'consultation_information',
  'admission_information',
  'insurance_and_billing',
  'health_checkup_information',
  'online_consultation_information',
  'recruitment_information',
  'other_non_medical',
]);

export const enquiryStatusEnum = pgEnum('enquiry_status', [
  'RECEIVED',
  'UNDER_REVIEW',
  'RESPONDED',
  'CLOSED',
  'SPAM',
]);

export const legalDocumentTypeEnum = pgEnum('legal_document_type', [
  'privacy-policy',
  'terms-and-conditions',
  'accessibility',
  'appointment-request-terms',
  'communication-preferences',
  'cookie-information',
  'medical-disclaimer',
]);

export const processingPurposeEnum = pgEnum('processing_purpose', [
  'appointment_request',
  'general_enquiry',
  'appointment_communications',
  'optional_marketing',
]);

export const acknowledgementTypeEnum = pgEnum('acknowledgement_type', [
  'notice_acknowledgement',
  'explicit_consent',
  'communication_opt_in',
]);

export const consentStateEnum = pgEnum('consent_state', [
  'ACKNOWLEDGED',
  'GRANTED',
  'DECLINED',
  'WITHDRAWN',
]);

export const outboxDeliveryStatusEnum = pgEnum('outbox_delivery_status', [
  'PENDING',
  'PROCESSING',
  'SENT',
  'FAILED',
  'DEAD_LETTER',
]);

export const auditOutcomeEnum = pgEnum('audit_outcome', ['success', 'denied', 'error']);

export const staffRoleEnum = pgEnum('staff_role', [
  'super_admin',
  'hospital_admin',
  'reception_staff',
  'content_editor',
]);

export const verificationChannelEnum = pgEnum('verification_channel', [
  'sms',
  'email',
  'whatsapp',
]);

export const verificationChallengeStatusEnum = pgEnum(
  'verification_challenge_status',
  ['PENDING', 'VERIFIED', 'LOCKED', 'EXPIRED', 'REVOKED'],
);

export const verificationDeliveryStateEnum = pgEnum(
  'verification_delivery_state',
  ['NOT_SENT', 'PROVIDER_UNAVAILABLE', 'DISPATCHED', 'FAILED'],
);

export const patientChangeRequestTypeEnum = pgEnum(
  'patient_change_request_type',
  ['CANCELLATION_REQUEST', 'RESCHEDULE_REQUEST'],
);

export const patientChangeRequestStatusEnum = pgEnum(
  'patient_change_request_status',
  ['PENDING', 'APPROVED', 'DECLINED', 'WITHDRAWN', 'EXPIRED'],
);

export const rescheduleProposalStatusEnum = pgEnum('reschedule_proposal_status', [
  'PENDING_PATIENT_RESPONSE',
  'ACCEPTED',
  'DECLINED',
  'EXPIRED',
  'SUPERSEDED',
]);

export const staffAccountStatusEnum = pgEnum('staff_account_status', [
  'INVITED',
  'ACTIVE',
  'SUSPENDED',
  'DISABLED',
  'ARCHIVED',
]);

export const staffAssuranceLevelEnum = pgEnum('staff_assurance_level', ['AAL1', 'AAL2']);

export const staffMfaMethodEnum = pgEnum('staff_mfa_method', ['totp']);

export const staffInvitationDeliveryChannelEnum = pgEnum(
  'staff_invitation_delivery_channel',
  ['manual_internal', 'email'],
);

export const staffTokenDeliveryStateEnum = pgEnum('staff_token_delivery_state', [
  'PENDING_MANUAL_HANDOFF',
  'DISPATCHED',
  'FAILED',
  'PROVIDER_UNAVAILABLE',
]);

export const authAttemptTypeEnum = pgEnum('auth_attempt_type', [
  'password_login',
  'totp_verify',
  'recovery_code',
  'invitation_accept',
  'password_reset',
  'bootstrap',
]);

export const authAttemptOutcomeEnum = pgEnum('auth_attempt_outcome', [
  'success',
  'failure',
  'locked_out',
  'mfa_pending',
]);

export const cmsContentLifecycleStatusEnum = pgEnum(
  'cms_content_lifecycle_status',
  [
    'DRAFT',
    'PENDING_REVIEW',
    'CHANGES_REQUESTED',
    'APPROVED',
    'SCHEDULED',
    'PUBLISHED',
    'UNPUBLISHED',
    'ARCHIVED',
  ],
);

export const cmsApprovalDecisionEnum = pgEnum('cms_approval_decision', [
  'APPROVE',
  'REJECT',
  'CHANGES_REQUESTED',
]);

export const knowledgeIngestionStatusEnum = pgEnum(
  'knowledge_ingestion_status',
  ['PENDING', 'INGESTED', 'STALE', 'FAILED', 'EXCLUDED'],
);

export const embeddingJobStatusEnum = pgEnum('embedding_job_status', [
  'PENDING',
  'PROCESSING',
  'COMPLETED',
  'RETRY_SCHEDULED',
  'FAILED',
  'CANCELLED',
]);

export const knowledgeIndexVersionStatusEnum = pgEnum(
  'knowledge_index_version_status',
  ['BUILDING', 'READY', 'ACTIVE', 'ROLLED_BACK', 'RETIRED'],
);

export const conversationSessionStatusEnum = pgEnum(
  'conversation_session_status',
  ['ACTIVE', 'ENDED', 'EXPIRED'],
);

export const aiPromptVersionStatusEnum = pgEnum('ai_prompt_version_status', [
  'DRAFT',
  'REVIEWED',
  'ACTIVE',
  'ROLLED_BACK',
  'RETIRED',
]);

export const aiFeedbackRatingCategoryEnum = pgEnum(
  'ai_feedback_rating_category',
  [
    'HELPFUL',
    'NOT_HELPFUL',
    'INCORRECT_INFORMATION',
    'INFORMATION_UNAVAILABLE',
    'LANGUAGE_ISSUE',
  ],
);

export const notificationLifecycleStatusEnum = pgEnum(
  'notification_lifecycle_status',
  [
    'PENDING',
    'SCHEDULED',
    'PROCESSING',
    'PROVIDER_ACCEPTED',
    'DELIVERED',
    'FAILED',
    'RETRY_SCHEDULED',
    'DELIVERY_UNKNOWN',
    'SUPPRESSED',
    'CANCELLED',
    'EXPIRED',
  ],
);

export const communicationChannelTypeEnum = pgEnum(
  'communication_channel_type',
  ['whatsapp', 'email', 'sms', 'internal_staff'],
);

export const communicationPurposeEnum = pgEnum('communication_purpose', [
  'appointment_request_received',
  'appointment_confirmed',
  'appointment_reminder',
  'appointment_reschedule_proposal',
  'appointment_rescheduled',
  'appointment_cancelled_or_declined',
  'appointment_verification_otp',
  'enquiry_received',
  'staff_operational_alert',
  'communication_failure_alert',
]);

export const templateApprovalStatusEnum = pgEnum('template_approval_status', [
  'DRAFT',
  'APPROVED',
  'DISABLED',
  'RETIRED',
]);

export const reminderJobStatusEnum = pgEnum('reminder_job_status', [
  'SCHEDULED',
  'PROCESSING',
  'TRIGGERED',
  'CANCELLED',
  'SKIPPED',
  'EXPIRED',
]);

export const suppressionReasonEnum = pgEnum('suppression_reason', [
  'patient_opt_out',
  'hard_bounce',
  'spam_complaint',
  'dlt_blocked',
  'invalid_destination',
  'staff_suppressed',
]);
