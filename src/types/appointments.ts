import type { SpecialitySlug, VerificationMetadata } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';

export const APPOINTMENT_STATUSES = [
  'pending',
  'confirmed',
  'rescheduled',
  'cancelled',
  'completed',
  'no_show',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export type AppointmentNotificationChannel = 'whatsapp' | 'email' | 'sms' | 'phone_call';

export interface ConsultantSummary {
  id: string;
  slug: string;
  fullName: string;
  qualifications: string;
  specialitySlug: SpecialitySlug;
  languagesSpoken: ReadonlyArray<Locale>;
  isActive: boolean;
  verification: VerificationMetadata;
}

export interface ConsultantScheduleRule {
  id: string;
  consultantId: string;
  dayOfWeek: number; // 1 = Monday .. 6 = Saturday
  sessionId: 'morning' | 'evening';
  startTime: string; // HH:mm in Asia/Kolkata
  endTime: string; // HH:mm in Asia/Kolkata
  slotDurationMinutes: number;
  isActive: boolean;
}

export interface AppointmentSlot {
  id: string;
  consultantId: string | null;
  specialitySlug: SpecialitySlug;
  slotDate: string; // YYYY-MM-DD in Asia/Kolkata
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  sessionId: 'morning' | 'evening';
  isBlocked: boolean;
  hasActiveBooking: boolean;
}

export interface ConsentRecordInput {
  privacyPolicyAccepted: boolean;
  appointmentContactConsent: boolean;
  preferredLanguage: Locale;
  consentVersion: string;
  capturedAtIso: string;
}

export interface NotificationPreference {
  primaryChannel: AppointmentNotificationChannel;
  allowWhatsappUpdates: boolean;
  allowEmailUpdates: boolean;
  preferredLanguage: Locale;
}

export interface AppointmentRequestInput {
  patientFullName: string;
  patientPhone: string;
  patientEmail?: string;
  patientAge?: number;
  specialitySlug: SpecialitySlug;
  preferredConsultantId?: string;
  preferredDate: string; // YYYY-MM-DD
  preferredSession: 'morning' | 'evening';
  slotId?: string;
  visitReasonSummary?: string;
  notificationPreference: NotificationPreference;
  consent: ConsentRecordInput;
}

export interface AppointmentRecord {
  id: string;
  referenceCode: string; // Public tracking token e.g. EH-YYYYMMDD-XXXX
  specialitySlug: SpecialitySlug;
  consultantId: string | null;
  slotId: string | null;
  appointmentDate: string;
  appointmentSession: 'morning' | 'evening';
  scheduledTime: string | null;
  status: AppointmentStatus;
  patientDisplayName: string;
  patientPhoneMasked: string;
  preferredLanguage: Locale;
  receptionVerifiedBy: string | null;
  confirmedAt: string | null;
  checkInAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentStatusQuery {
  referenceCode: string;
  phoneLastFourDigits: string;
}

export interface ReceptionActionInput {
  appointmentId: string;
  action: 'confirm' | 'reschedule' | 'cancel' | 'check_in' | 'complete' | 'mark_no_show';
  actorStaffId: string;
  slotId?: string;
  scheduledTime?: string;
  notes?: string;
}

export interface AppointmentStatusMetadata {
  status: AppointmentStatus;
  label: LocalizedText;
  description: LocalizedText;
  tone: 'neutral' | 'emerald' | 'gold' | 'emergency';
}
