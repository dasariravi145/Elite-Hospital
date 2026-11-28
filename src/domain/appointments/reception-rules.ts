import type {
  AppointmentLifecycleStatus,
  AppointmentOperationalNoteCategory,
  AppointmentRequestSource,
  EnquiryCategoryCode,
  EnquiryResponseChannel,
  EnquiryResponseDeliveryStatus,
  EnquiryStatusCode,
} from '@/domain/appointments/types';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  addCalendarDaysIso,
  hospitalLocalToUtcDate,
  isPastHospitalDate,
  isValidIsoCalendarDate,
  systemClock,
  toHospitalIsoDate,
  type Clock,
} from '@/lib/date-time/hospital-time';
import type { LocalizedText } from '@/types/i18n';

export const REQUEST_SOURCE_LABELS: Record<AppointmentRequestSource, LocalizedText> = {
  public_web: { en: 'Website Request', te: 'వెబ్‌సైట్ అభ్యర్థన' },
  WEBSITE: { en: 'Website Request', te: 'వెబ్‌సైట్ అభ్యర్థన' },
  reception_desk: { en: 'Reception Desk', te: 'రిసెప్షన్ డెస్క్' },
  RECEPTION: { en: 'Reception Desk', te: 'రిసెప్షన్ డెస్క్' },
  telephone_enquiry: { en: 'Telephone Booking', te: 'టెలిఫోన్ బుకింగ్' },
  TELEPHONE: { en: 'Telephone Booking', te: 'టెలిఫోన్ బుకింగ్' },
  WALK_IN: { en: 'Walk-In Desk', te: 'నేరుగా వచ్చిన రోగి' },
  APPROVED_ASSISTED_BOOKING: {
    en: 'Authorised Assisted Booking',
    te: 'అధీకృత సహాయక బుకింగ్',
  },
};

export const NOTE_CATEGORY_LABELS: Record<
  AppointmentOperationalNoteCategory,
  LocalizedText
> = {
  reception_contact_attempt: {
    en: 'Reception Contact Attempt',
    te: 'రిసెప్షన్ సంప్రదింపు ప్రయత్నం',
  },
  scheduling_clarification: {
    en: 'Scheduling Clarification',
    te: 'షెడ్యూల్ స్పష్టత',
  },
  alternative_session_requested: {
    en: 'Alternative Session Coordinated',
    te: 'ప్రత్యామ్నాయ సెషన్ సమన్వయం',
  },
  patient_communication_recorded: {
    en: 'Patient Communication Recorded',
    te: 'రోగి సమాచారం నమోదు',
  },
  consultant_coordination: {
    en: 'Consultant Timing Coordination',
    te: 'వైద్యుల సమయ సమన్వయం',
  },
};

export const ENQUIRY_CATEGORY_LABELS: Record<EnquiryCategoryCode, LocalizedText> = {
  general_hospital_information: {
    en: 'General Hospital Information',
    te: 'సాధారణ ఆసుపత్రి సమాచారం',
  },
  consultation_information: {
    en: 'Consultation Information',
    te: 'వైద్య సంప్రదింపు సమాచారం',
  },
  admission_information: {
    en: 'Admission Assistance',
    te: 'అడ్మిషన్ సహాయం',
  },
  insurance_and_billing: {
    en: 'Insurance & Billing Desk',
    te: 'బీమా మరియు బిల్లింగ్ సమాచారం',
  },
  health_checkup_information: {
    en: 'Health Checkup Information',
    te: 'ఆరోగ్య పరీక్షల సమాచారం',
  },
  online_consultation_information: {
    en: 'Online Consultation Information',
    te: 'ఆన్‌లైన్ సంప్రదింపు సమాచారం',
  },
  recruitment_information: {
    en: 'Careers & Recruitment',
    te: 'ఉద్యోగ సమాచారం',
  },
  other_non_medical: {
    en: 'Other Non-Medical Enquiry',
    te: 'ఇతర నాన్-మెడికల్ విచారణ',
  },
};

export const ENQUIRY_STATUS_LABELS: Record<EnquiryStatusCode, LocalizedText> = {
  RECEIVED: { en: 'New / Received', te: 'కొత్తగా అందింది' },
  UNDER_REVIEW: { en: 'In Progress', te: 'సమీక్షలో ఉంది' },
  RESPONDED: { en: 'Responded', te: 'సమాధానం ఇవ్వబడింది' },
  CLOSED: { en: 'Resolved / Closed', te: 'మూసివేయబడింది' },
  SPAM: { en: 'Marked Unsolicited / Spam', te: 'స్పామ్‌గా గుర్తించబడింది' },
};

export const ENQUIRY_CHANNEL_LABELS: Record<EnquiryResponseChannel, LocalizedText> = {
  phone_call: { en: 'Phone Call', te: 'ఫోన్ కాల్' },
  reception_desk: { en: 'Reception Desk', te: 'రిసెప్షన్ కౌంటర్' },
  whatsapp: { en: 'WhatsApp Message', te: 'వాట్సాప్ సందేశం' },
  sms: { en: 'SMS Notification', te: 'ఎస్ఎంఎస్ సందేశం' },
  email: { en: 'Email Reply', te: 'ఇమెయిల్ సమాధానం' },
};

export const ENQUIRY_DELIVERY_LABELS: Record<
  EnquiryResponseDeliveryStatus,
  LocalizedText
> = {
  DRAFT: { en: 'Draft Only', te: 'ముసాయిదా మాత్రమే' },
  RECORDED: { en: 'Recorded at Desk (Not External Dispatch)', te: 'డెస్క్ వద్ద నమోదు' },
  QUEUED: { en: 'Queued for Notification Outbox', te: 'అవుట్‌బాక్స్‌లో ఉంది' },
  DISPATCHED: { en: 'Sent via Configured Provider', te: 'పంపబడింది' },
  FAILED: { en: 'Provider Dispatch Failed', te: 'పంపడం విఫలమైంది' },
};

export function resolveApprovedSessionWindowTimes(
  sessionId: 'morning' | 'evening',
): { readonly startTime24: string; readonly endTime24: string } {
  const session = HOSPITAL_CONFIG.opdSchedule.sessions.find((s) => s.id === sessionId);
  if (session) {
    return {
      startTime24: session.startTime24,
      endTime24: session.endTime24,
    };
  }
  return sessionId === 'morning'
    ? { startTime24: '09:30', endTime24: '13:30' }
    : { startTime24: '16:00', endTime24: '19:30' };
}

/**
 * Formats an exact UTC Date into Asia/Kolkata HH:mm 24-hour clock for calendar positioning.
 */
export function formatIstTime24(instant: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: HOSPITAL_CONFIG.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(instant);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour === '24' ? '00' : hour}:${minute}`;
}

export function buildConsultantDisplayLabel(consultant: {
  readonly approvedTitle?: string | null;
  readonly fullName: string;
}): string {
  const cleanName = consultant.fullName.trim();
  const title = consultant.approvedTitle?.trim();
  if (!title) {
    return cleanName;
  }
  return cleanName.toLowerCase().startsWith(title.toLowerCase())
    ? cleanName
    : `${title} ${cleanName}`;
}

/**
 * Checks whether a confirmation window starts/ends cleanly inside the given IST calendar date.
 */
export function buildConfirmedIstSlotRange(params: {
  readonly dateIso: string;
  readonly startTime24: string;
  readonly endTime24: string;
}): { readonly startAt: Date; readonly endAt: Date } {
  const startAt = hospitalLocalToUtcDate(params.dateIso, params.startTime24);
  const endAt = hospitalLocalToUtcDate(params.dateIso, params.endTime24);
  if (endAt.getTime() <= startAt.getTime()) {
    throw new Error('Confirmed end time must follow start time on the selected date.');
  }
  return { startAt, endAt };
}

/**
 * Determines whether a confirmed appointment belongs to today's IST OPD window or an overdue/upcoming window.
 */
export function evaluateReceptionCheckInEligibility(params: {
  readonly appointmentStatus: AppointmentLifecycleStatus;
  readonly allocatedSlotDate: string;
  readonly clock?: Clock;
  readonly allowEarlyAdvanceDays?: number;
}): { readonly eligible: boolean; readonly reason: string } {
  if (params.appointmentStatus !== 'CONFIRMED') {
    return {
      eligible: false,
      reason: `Check-in is allowed only for confirmed appointments (current status: ${params.appointmentStatus}).`,
    };
  }
  if (!isValidIsoCalendarDate(params.allocatedSlotDate)) {
    return { eligible: false, reason: 'Missing confirmed appointment calendar date.' };
  }

  const todayIst = toHospitalIsoDate((params.clock ?? systemClock).now());
  const maxAllowedFuture = addCalendarDaysIso(
    todayIst,
    params.allowEarlyAdvanceDays ?? 0,
  );
  if (params.allocatedSlotDate < todayIst || isPastHospitalDate(params.allocatedSlotDate, params.clock)) {
    return {
      eligible: false,
      reason: `Cannot check in an appointment scheduled for past IST date ${params.allocatedSlotDate}.`,
    };
  }
  if (params.allocatedSlotDate > maxAllowedFuture) {
    return {
      eligible: false,
      reason: `Check-in is restricted to today's consultation date (${todayIst} IST); this booking is scheduled for ${params.allocatedSlotDate}.`,
    };
  }

  return { eligible: true, reason: 'Eligible for OPD reception check-in.' };
}
