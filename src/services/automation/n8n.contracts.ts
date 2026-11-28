import type { AppointmentStatus } from '@/types/appointments';
import type { SpecialitySlug } from '@/types/hospital';
import type { Locale } from '@/types/i18n';

export const N8N_EVENT_TYPES = [
  'appointment.requested',
  'appointment.confirmed',
  'appointment.reminder_due',
  'appointment.rescheduled',
  'appointment.cancelled',
  'appointment.no_show_followup',
  'patient.enquiry_received',
  'chatbot.reception_handover',
  'patient.feedback_submitted',
  'report.daily_appointments_summary',
  'report.weekly_management_summary',
  'notification.retry_requested',
  'knowledge.sync_requested',
  'system.failure_alert',
  'chatbot.orchestration_event',
] as const;

export type N8nEventType = (typeof N8N_EVENT_TYPES)[number];

export interface N8nRetryPolicy {
  maxAttempts: number;
  initialDelaySeconds: number;
  backoffMultiplier: number;
}

export const DEFAULT_N8N_RETRY_POLICY: N8nRetryPolicy = {
  maxAttempts: 4,
  initialDelaySeconds: 30,
  backoffMultiplier: 3,
};

export interface N8nEventPayloads {
  'appointment.requested': {
    appointmentId: string;
    referenceCode: string;
    specialitySlug: SpecialitySlug;
    appointmentDate: string;
    appointmentSession: 'morning' | 'evening';
    preferredLanguage: Locale;
  };
  'appointment.confirmed': {
    appointmentId: string;
    referenceCode: string;
    scheduledTime: string;
    preferredLanguage: Locale;
  };
  'appointment.reminder_due': {
    appointmentId: string;
    referenceCode: string;
    hoursBeforeSlot: number;
    preferredLanguage: Locale;
  };
  'appointment.rescheduled': {
    appointmentId: string;
    referenceCode: string;
    newDate: string;
    newTime: string;
    preferredLanguage: Locale;
  };
  'appointment.cancelled': {
    appointmentId: string;
    referenceCode: string;
    cancelledBy: 'patient' | 'reception';
    preferredLanguage: Locale;
  };
  'appointment.no_show_followup': {
    appointmentId: string;
    referenceCode: string;
    preferredLanguage: Locale;
  };
  'patient.enquiry_received': {
    enquiryId: string;
    topic: string;
    preferredLanguage: Locale;
  };
  'chatbot.reception_handover': {
    sessionIdHash: string;
    locale: Locale;
    reason: 'emergency_guidance' | 'clinical_question' | 'scheduling_help';
  };
  'patient.feedback_submitted': {
    feedbackId: string;
    appointmentStatus: AppointmentStatus;
    locale: Locale;
  };
  'report.daily_appointments_summary': {
    reportDateIst: string;
    totalRequests: number;
    confirmedCount: number;
  };
  'report.weekly_management_summary': {
    weekStartIst: string;
    weekEndIst: string;
    totalAppointments: number;
  };
  'notification.retry_requested': {
    outboxId: string;
    originalEventType: N8nEventType;
    attemptNumber: number;
  };
  'knowledge.sync_requested': {
    documentIds: ReadonlyArray<string>;
    requestedByStaffId: string;
  };
  'system.failure_alert': {
    subsystem: string;
    severity: 'warning' | 'critical';
    summary: string;
  };
  'chatbot.orchestration_event': {
    sessionIdHash: string;
    intent: string;
    locale: Locale;
  };
}

export interface SignedN8nEventEnvelope<T extends N8nEventType = N8nEventType> {
  eventId: string;
  idempotencyKey: string;
  eventType: T;
  timestampIso: string;
  schemaVersion: '1.0';
  payload: N8nEventPayloads[T];
}
