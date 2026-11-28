import { DomainError } from '@/domain/errors';
import type { LocalizedText } from '@/types/i18n';
import type {
  AppointmentLifecycleStatus,
  EnquiryStatusCode,
} from './types';

export interface LifecycleStatusDisplayInfo {
  readonly status: AppointmentLifecycleStatus;
  readonly label: LocalizedText;
  readonly defaultPatientMessage: LocalizedText;
  readonly isTerminal: boolean;
}

export const APPOINTMENT_STATUS_DISPLAY: Record<
  AppointmentLifecycleStatus,
  LifecycleStatusDisplayInfo
> = {
  REQUESTED: {
    status: 'REQUESTED',
    label: { en: 'Request Received', te: 'అభ్యర్థన అందింది' },
    defaultPatientMessage: {
      en: 'Your appointment request has been received. It is not confirmed yet; hospital reception will review and contact you.',
      te: 'మీ అపాయింట్‌మెంట్ అభ్యర్థన అందింది. ఇది ఇంకా నిర్ధారణ కాలేదు; ఆసుపత్రి రిసెప్షన్ సమీక్షించి మిమ్మల్ని సంప్రదిస్తుంది.',
    },
    isTerminal: false,
  },
  UNDER_REVIEW: {
    status: 'UNDER_REVIEW',
    label: { en: 'Under Reception Review', te: 'రిసెప్షన్ సమీక్షలో ఉంది' },
    defaultPatientMessage: {
      en: 'Hospital reception is currently reviewing consultant availability for your requested date.',
      te: 'మీరు కోరిన తేదీకి వైద్యుల అందుబాటును ఆసుపత్రి రిసెప్షన్ పరిశీలిస్తోంది.',
    },
    isTerminal: false,
  },
  RESCHEDULE_PROPOSED: {
    status: 'RESCHEDULE_PROPOSED',
    label: { en: 'Alternative Time Proposed', te: 'ప్రత్యామ్నాయ సమయం సూచించబడింది' },
    defaultPatientMessage: {
      en: 'Reception has proposed an alternative consultation timing awaiting your acceptance.',
      te: 'రిసెప్షన్ ప్రత్యామ్నాయ వైద్య సంప్రదింపు సమయాన్ని సూచించింది; మీ అంగీకారం అవసరం.',
    },
    isTerminal: false,
  },
  CONFIRMED: {
    status: 'CONFIRMED',
    label: { en: 'Confirmed', te: 'నిర్ధారించబడింది' },
    defaultPatientMessage: {
      en: 'Your consultation time is confirmed by Elite Hospital reception.',
      te: 'ఎలైట్ హాస్పిటల్ రిసెప్షన్ ద్వారా మీ సంప్రదింపు సమయం నిర్ధారించబడింది.',
    },
    isTerminal: false,
  },
  CHECKED_IN: {
    status: 'CHECKED_IN',
    label: { en: 'Checked In at Hospital', te: 'ఆసుపత్రిలో చెక్-ఇన్ పూర్తయింది' },
    defaultPatientMessage: {
      en: 'You have checked in at the reception desk.',
      te: 'ఆసుపత్రి రిసెప్షన్ వద్ద మీ చెక్-ఇన్ నమోదు చేయబడింది.',
    },
    isTerminal: false,
  },
  COMPLETED: {
    status: 'COMPLETED',
    label: { en: 'Completed', te: 'పూర్తయింది' },
    defaultPatientMessage: {
      en: 'Your hospital consultation has been marked completed.',
      te: 'మీ వైద్య సంప్రదింపు పూర్తయినట్లు నమోదు చేయబడింది.',
    },
    isTerminal: true,
  },
  CANCELLED: {
    status: 'CANCELLED',
    label: { en: 'Cancelled', te: 'రద్దు చేయబడింది' },
    defaultPatientMessage: {
      en: 'This appointment request has been cancelled and any held slot has been released.',
      te: 'ఈ అపాయింట్‌మెంట్ అభ్యర్థన రద్దు చేయబడింది మరియు సమయం ఖాళీ చేయబడింది.',
    },
    isTerminal: true,
  },
  DECLINED: {
    status: 'DECLINED',
    label: { en: 'Unable to Accommodate', te: 'అభ్యర్థన తిరస్కరించబడింది' },
    defaultPatientMessage: {
      en: 'Reception could not confirm this request. Please call 077998 10077 for alternative scheduling.',
      te: 'ఈ అభ్యర్థనను నిర్ధారించలేకపోయాము. ప్రత్యామ్నాయ సమయాల కోసం దయచేసి 077998 10077 కు కాల్ చేయండి.',
    },
    isTerminal: true,
  },
  NO_SHOW: {
    status: 'NO_SHOW',
    label: { en: 'Did Not Attend', te: 'హాజరు కాలేదు' },
    defaultPatientMessage: {
      en: 'No check-in was recorded for the confirmed appointment timing.',
      te: 'నిర్ణయించిన సమయంలో హాజరు నమోదు కాలేదు.',
    },
    isTerminal: true,
  },
  EXPIRED: {
    status: 'EXPIRED',
    label: { en: 'Expired', te: 'గడువు ముగిసింది' },
    defaultPatientMessage: {
      en: 'The unconfirmed request expired before the requested consultation date passed. Please submit a new request or call reception.',
      te: 'గడువు తేదీకి ముందే అభ్యర్థన నిర్ధారించబడలేదు. దయచేసి కొత్త అభ్యర్థన చేయండి లేదా రిసెప్షన్‌కు కాల్ చేయండి.',
    },
    isTerminal: true,
  },
};

export const TERMINAL_APPOINTMENT_STATUSES: ReadonlySet<AppointmentLifecycleStatus> =
  new Set(['COMPLETED', 'CANCELLED', 'DECLINED', 'NO_SHOW', 'EXPIRED']);

const ALLOWED_APPOINTMENT_TRANSITIONS: Record<
  AppointmentLifecycleStatus,
  ReadonlyArray<AppointmentLifecycleStatus>
> = {
  REQUESTED: [
    'UNDER_REVIEW',
    'CONFIRMED',
    'RESCHEDULE_PROPOSED',
    'CANCELLED',
    'DECLINED',
    'EXPIRED',
  ],
  UNDER_REVIEW: [
    'CONFIRMED',
    'RESCHEDULE_PROPOSED',
    'CANCELLED',
    'DECLINED',
    'EXPIRED',
  ],
  RESCHEDULE_PROPOSED: [
    'CONFIRMED',
    'UNDER_REVIEW',
    'CANCELLED',
    'DECLINED',
    'EXPIRED',
  ],
  CONFIRMED: ['CHECKED_IN', 'RESCHEDULE_PROPOSED', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  DECLINED: [],
  NO_SHOW: [],
  EXPIRED: [],
};

export interface TransitionGuardContext {
  readonly rescheduleAcceptedByPatient?: boolean;
  readonly documentedReceptionConfirmation?: boolean;
  readonly correlationId?: string;
}

export function isTerminalAppointmentStatus(
  status: AppointmentLifecycleStatus,
): boolean {
  return TERMINAL_APPOINTMENT_STATUSES.has(status);
}

export function canTransitionLifecycleStatus(
  currentStatus: AppointmentLifecycleStatus,
  nextStatus: AppointmentLifecycleStatus,
): boolean {
  return ALLOWED_APPOINTMENT_TRANSITIONS[currentStatus].includes(nextStatus);
}

/**
 * Enforces deterministic server-side state transitions, terminal state locking,
 * and patient-acceptance verification before confirming proposed reschedules.
 */
export function assertValidAppointmentTransition(
  currentStatus: AppointmentLifecycleStatus,
  nextStatus: AppointmentLifecycleStatus,
  context: TransitionGuardContext = {},
): void {
  if (currentStatus === nextStatus) {
    throw new DomainError({
      code: 'INVALID_STATUS_TRANSITION',
      correlationId: context.correlationId,
      internalMessage: `No-op status transition requested (${currentStatus} -> ${nextStatus}).`,
    });
  }

  if (isTerminalAppointmentStatus(currentStatus)) {
    throw new DomainError({
      code: 'INVALID_STATUS_TRANSITION',
      correlationId: context.correlationId,
      internalMessage: `Terminal status ${currentStatus} cannot transition to ${nextStatus}.`,
    });
  }

  if (!canTransitionLifecycleStatus(currentStatus, nextStatus)) {
    throw new DomainError({
      code: 'INVALID_STATUS_TRANSITION',
      correlationId: context.correlationId,
      internalMessage: `Transition from ${currentStatus} to ${nextStatus} is not permitted.`,
    });
  }

  if (
    currentStatus === 'RESCHEDULE_PROPOSED' &&
    nextStatus === 'CONFIRMED' &&
    !context.rescheduleAcceptedByPatient &&
    !context.documentedReceptionConfirmation
  ) {
    throw new DomainError({
      code: 'INVALID_STATUS_TRANSITION',
      correlationId: context.correlationId,
      internalMessage:
        'A proposed reschedule requires explicit patient acceptance or documented reception confirmation before reaching CONFIRMED.',
    });
  }
}

const ALLOWED_ENQUIRY_TRANSITIONS: Record<
  EnquiryStatusCode,
  ReadonlyArray<EnquiryStatusCode>
> = {
  RECEIVED: ['UNDER_REVIEW', 'RESPONDED', 'CLOSED', 'SPAM'],
  UNDER_REVIEW: ['RESPONDED', 'CLOSED', 'SPAM'],
  RESPONDED: ['CLOSED', 'UNDER_REVIEW'],
  CLOSED: [],
  SPAM: [],
};

export function assertValidEnquiryTransition(
  currentStatus: EnquiryStatusCode,
  nextStatus: EnquiryStatusCode,
  correlationId?: string,
): void {
  if (!ALLOWED_ENQUIRY_TRANSITIONS[currentStatus].includes(nextStatus)) {
    throw new DomainError({
      code: 'INVALID_STATUS_TRANSITION',
      correlationId,
      internalMessage: `Enquiry transition ${currentStatus} -> ${nextStatus} is not permitted.`,
    });
  }
}

export interface PatientStatusPresentationEntry {
  readonly status: AppointmentLifecycleStatus;
  readonly translationKey: string;
  readonly headline: LocalizedText;
}

/**
 * Approved patient-facing status presentation mapping concealing internal operational
 * and clinical notes while supplying deterministic English & Telugu descriptions.
 */
export const PATIENT_STATUS_PRESENTATION: Record<
  AppointmentLifecycleStatus,
  PatientStatusPresentationEntry
> = {
  REQUESTED: {
    status: 'REQUESTED',
    translationKey: 'appointments.status.requested',
    headline: {
      en: 'Appointment request received.',
      te: 'అపాయింట్‌మెంట్ అభ్యర్థన అందింది.',
    },
  },
  UNDER_REVIEW: {
    status: 'UNDER_REVIEW',
    translationKey: 'appointments.status.underReview',
    headline: {
      en: 'Your request is being reviewed by the hospital.',
      te: 'మీ అభ్యర్థన ఆసుపత్రి ద్వారా సమీక్షించబడుతోంది.',
    },
  },
  RESCHEDULE_PROPOSED: {
    status: 'RESCHEDULE_PROPOSED',
    translationKey: 'appointments.status.rescheduleProposed',
    headline: {
      en: 'The hospital has proposed an alternative consultation time.',
      te: 'ఆసుపత్రి ప్రత్యామ్నాయ సంప్రదింపు సమయాన్ని సూచించింది.',
    },
  },
  CONFIRMED: {
    status: 'CONFIRMED',
    translationKey: 'appointments.status.confirmed',
    headline: {
      en: 'Your appointment has been confirmed.',
      te: 'మీ అపాయింట్‌మెంట్ నిర్ధారించబడింది.',
    },
  },
  CHECKED_IN: {
    status: 'CHECKED_IN',
    translationKey: 'appointments.status.checkedIn',
    headline: {
      en: 'Your arrival has been recorded.',
      te: 'ఆసుపత్రి వద్ద మీ రాక నమోదు చేయబడింది.',
    },
  },
  COMPLETED: {
    status: 'COMPLETED',
    translationKey: 'appointments.status.completed',
    headline: {
      en: 'Your consultation has been marked as completed.',
      te: 'మీ వైద్య సంప్రదింపు పూర్తయినట్లు నమోదు చేయబడింది.',
    },
  },
  CANCELLED: {
    status: 'CANCELLED',
    translationKey: 'appointments.status.cancelled',
    headline: {
      en: 'Your appointment has been cancelled.',
      te: 'మీ అపాయింట్‌మెంట్ రద్దు చేయబడింది.',
    },
  },
  DECLINED: {
    status: 'DECLINED',
    translationKey: 'appointments.status.declined',
    headline: {
      en: 'The hospital could not confirm your appointment request.',
      te: 'మీ అపాయింట్‌మెంట్ అభ్యర్థనను ఆసుపత్రి నిర్ధారించలేకపోయింది.',
    },
  },
  NO_SHOW: {
    status: 'NO_SHOW',
    translationKey: 'appointments.status.noShow',
    headline: {
      en: 'The scheduled appointment was marked as not attended.',
      te: 'నిర్ణయించిన అపాయింట్‌మెంట్‌కు హాజరు కాలేదని గుర్తించబడింది.',
    },
  },
  EXPIRED: {
    status: 'EXPIRED',
    translationKey: 'appointments.status.expired',
    headline: {
      en: 'This appointment request is no longer active.',
      te: 'ఈ అపాయింట్‌మెంట్ అభ్యర్థన ప్రస్తుతం చురుకుగా లేదు.',
    },
  },
};
