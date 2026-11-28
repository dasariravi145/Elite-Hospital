import type { Locale } from '@/types/i18n';

export const NOTIFICATION_LIFECYCLE_STATUSES = [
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
] as const;

export type NotificationLifecycleStatus =
  (typeof NOTIFICATION_LIFECYCLE_STATUSES)[number];

export const COMMUNICATION_CHANNEL_TYPES = [
  'whatsapp',
  'email',
  'sms',
  'internal_staff',
] as const;

export type CommunicationChannelType = (typeof COMMUNICATION_CHANNEL_TYPES)[number];

export const EXTERNAL_PATIENT_CHANNELS = ['whatsapp', 'email', 'sms'] as const;

export type ExternalPatientChannel = (typeof EXTERNAL_PATIENT_CHANNELS)[number];

export const COMMUNICATION_PURPOSES = [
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
] as const;

export type CommunicationPurpose = (typeof COMMUNICATION_PURPOSES)[number];

export const CANONICAL_HOSPITAL_EVENT_NAMES = [
  'AppointmentRequested',
  'AppointmentConfirmed',
  'AppointmentReminderDue',
  'AppointmentRescheduleProposed',
  'AppointmentRescheduled',
  'AppointmentCancelled',
  'AppointmentDeclined',
  'AppointmentVerificationRequested',
  'HospitalEnquiryReceived',
  'HospitalEnquiryAssigned',
  'ConsultantScheduleChanged',
  'CommunicationDeliveryFailed',
] as const;

export type CanonicalHospitalEventName =
  (typeof CANONICAL_HOSPITAL_EVENT_NAMES)[number];

export const TEMPLATE_APPROVAL_STATUSES = [
  'DRAFT',
  'APPROVED',
  'DISABLED',
  'RETIRED',
] as const;

export type TemplateApprovalStatus = (typeof TEMPLATE_APPROVAL_STATUSES)[number];

export const REMINDER_JOB_STATUSES = [
  'SCHEDULED',
  'PROCESSING',
  'TRIGGERED',
  'CANCELLED',
  'SKIPPED',
  'EXPIRED',
] as const;

export type ReminderJobStatus = (typeof REMINDER_JOB_STATUSES)[number];

export const SUPPRESSION_REASONS = [
  'patient_opt_out',
  'hard_bounce',
  'spam_complaint',
  'dlt_blocked',
  'invalid_destination',
  'staff_suppressed',
] as const;

export type SuppressionReason = (typeof SUPPRESSION_REASONS)[number];

export interface BusinessEventEnvelope {
  readonly eventId: string;
  readonly eventName: CanonicalHospitalEventName;
  readonly eventVersion: number;
  readonly occurredAt: string;
  readonly correlationId: string;
  readonly aggregateType:
    | 'appointment'
    | 'enquiry'
    | 'consultant'
    | 'communication_notification';
  readonly aggregateId: string;
  readonly idempotencyKey: string;
  readonly languagePreference: Locale;
  readonly referenceData: Readonly<{
    readonly appointmentReferenceCode?: string;
    readonly enquiryReferenceCode?: string;
    readonly expectedAppointmentRevision?: number;
    readonly appointmentStatus?: string;
    readonly reminderType?: '24h' | '2h';
    readonly failedOutboxId?: string;
    readonly staffAlertScope?: 'reception' | 'admin';
  }>;
}

export interface CommunicationTemplateEntity {
  readonly id: string;
  readonly templateKey: string;
  readonly purpose: CommunicationPurpose;
  readonly channel: CommunicationChannelType;
  readonly locale: Locale;
  readonly version: number;
  readonly approvalStatus: TemplateApprovalStatus;
  readonly externalTemplateName: string | null;
  readonly dltTemplateId: string | null;
  readonly subjectTemplate: string | null;
  readonly bodyTemplate: string;
  readonly allowedVariables: ReadonlyArray<string>;
  readonly approvedByStaffId: string | null;
  readonly approvedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface RenderedTemplateMessage {
  readonly templateId: string;
  readonly templateKey: string;
  readonly templateVersion: number;
  readonly channel: CommunicationChannelType;
  readonly purpose: CommunicationPurpose;
  readonly locale: Locale;
  readonly externalTemplateName: string | null;
  readonly dltTemplateId: string | null;
  readonly subject: string | null;
  readonly bodyText: string;
  readonly bodyHtml: string | null;
  readonly parameterValues: Readonly<Record<string, string>>;
  readonly smsSegmentCount: number;
  readonly isUnicodeSms: boolean;
}

export interface ChannelEligibilityEvaluation {
  readonly eligible: boolean;
  readonly selectedChannel: CommunicationChannelType | null;
  readonly candidateChannels: ReadonlyArray<CommunicationChannelType>;
  readonly excludedReasons: Readonly<Record<string, string>>;
  readonly selectedLocale: Locale;
  readonly suppressionHit: boolean;
}

export interface NotificationRecordEntity {
  readonly id: string;
  readonly outboxId: string | null;
  readonly idempotencyKey: string;
  readonly eventName: CanonicalHospitalEventName;
  readonly aggregateType:
    | 'appointment'
    | 'enquiry'
    | 'consultant'
    | 'communication_notification';
  readonly aggregateId: string;
  readonly aggregateRevision: number | null;
  readonly patientId: string | null;
  readonly purpose: CommunicationPurpose;
  readonly channel: CommunicationChannelType;
  readonly locale: Locale;
  readonly recipientMasked: string;
  readonly templateKey: string | null;
  readonly templateVersion: number | null;
  readonly lifecycleStatus: NotificationLifecycleStatus;
  readonly providerName: string | null;
  readonly providerMessageId: string | null;
  readonly correlationId: string;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly nextRetryAt: Date | null;
  readonly estimatedCostInr: number;
  readonly actualCostInr: number | null;
  readonly sanitizedErrorCode: string | null;
  readonly scheduledFor: Date | null;
  readonly lastAttemptAt: Date | null;
  readonly deliveredAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface DeliveryAttemptEntity {
  readonly id: string;
  readonly notificationRecordId: string;
  readonly attemptNumber: number;
  readonly channel: CommunicationChannelType;
  readonly providerName: string;
  readonly outcomeStatus: NotificationLifecycleStatus;
  readonly providerMessageId: string | null;
  readonly isTransientFailure: boolean;
  readonly httpStatusCode: number | null;
  readonly sanitizedErrorCode: string | null;
  readonly estimatedCostInr: number;
  readonly correlationId: string;
  readonly durationMs: number | null;
  readonly createdAt: Date;
}

export interface DeliveryReceiptEntity {
  readonly id: string;
  readonly notificationRecordId: string | null;
  readonly providerName: string;
  readonly providerMessageId: string;
  readonly providerEventKey: string;
  readonly channel: ExternalPatientChannel;
  readonly reportedStatus: NotificationLifecycleStatus;
  readonly rawStatusLabel: string;
  readonly occurredAt: Date;
  readonly appliedToRecord: boolean;
  readonly ignoredReason: string | null;
  readonly correlationId: string;
  readonly receivedAt: Date;
}

export interface ScheduledAppointmentReminderEntity {
  readonly id: string;
  readonly appointmentId: string;
  readonly reminderKind: '24h' | '2h';
  readonly expectedAppointmentRevision: number;
  readonly scheduledFor: Date;
  readonly timezone: 'Asia/Kolkata';
  readonly status: ReminderJobStatus;
  readonly idempotencyKey: string;
  readonly notificationRecordId: string | null;
  readonly correlationId: string;
  readonly cancelledReason: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly processedAt: Date | null;
}

export interface CommunicationBudgetCounterEntity {
  readonly id: string;
  readonly periodScope: 'daily_ist' | 'monthly_ist';
  readonly periodKey: string;
  readonly channel: CommunicationChannelType | 'all';
  readonly reservedCount: number;
  readonly sentCount: number;
  readonly failedCount: number;
  readonly reservedCostInr: number;
  readonly actualCostInr: number;
  readonly updatedAt: Date;
}

export interface CommunicationSuppressionEntity {
  readonly id: string;
  readonly channel: ExternalPatientChannel;
  readonly destinationHash: string;
  readonly destinationMasked: string;
  readonly reason: SuppressionReason;
  readonly active: boolean;
  readonly sourceEventKey: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly liftedAt: Date | null;
}

export interface NotificationRecordAdminDTO {
  readonly id: string;
  readonly eventName: CanonicalHospitalEventName;
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly aggregateRevision: number | null;
  readonly purpose: CommunicationPurpose;
  readonly channel: CommunicationChannelType;
  readonly locale: Locale;
  readonly recipientMasked: string;
  readonly templateKey: string | null;
  readonly templateVersion: number | null;
  readonly lifecycleStatus: NotificationLifecycleStatus;
  readonly providerName: string | null;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly estimatedCostInr: number;
  readonly sanitizedErrorCode: string | null;
  readonly nextRetryAtIso: string | null;
  readonly lastAttemptAtIso: string | null;
  readonly deliveredAtIso: string | null;
  readonly createdAtIso: string;
}

export interface CommunicationAdminOverviewDTO {
  readonly communicationsEnabled: boolean;
  readonly n8nAutomationEnabled: boolean;
  readonly remindersEnabled: boolean;
  readonly reminderLeadHours: number;
  readonly secondReminderEnabled: boolean;
  readonly secondReminderLeadHours: number;
  readonly budget: {
    readonly dailyCount: number;
    readonly dailyLimit: number;
    readonly monthlyEstimatedCostInr: number;
    readonly monthlyLimitInr: number;
  };
  readonly countsByStatus: Readonly<Record<string, number>>;
  readonly channelCapabilities: ReadonlyArray<{
    readonly channel: ExternalPatientChannel;
    readonly configured: boolean;
    readonly enabled: boolean;
    readonly providerName: string;
  }>;
  readonly pendingOutboxCount: number;
  readonly deadLetterCount: number;
}
