import type {
  AppointmentSlot,
  AppointmentStatus,
  AppointmentStatusMetadata,
} from '@/types/appointments';

export const APPOINTMENT_STATUS_CATALOG: Record<
  AppointmentStatus,
  AppointmentStatusMetadata
> = {
  pending: {
    status: 'pending',
    label: {
      en: 'Pending',
      te: 'పెండింగ్‌లో ఉంది',
    },
    description: {
      en: 'Request received. Awaiting hospital reception verification and slot confirmation.',
      te: 'మీ అభ్యర్థన అందింది. ఆసుపత్రి రిసెప్షన్ సమయం ధృవీకరణ కోసం వేచి ఉంది.',
    },
    tone: 'gold',
  },
  confirmed: {
    status: 'confirmed',
    label: {
      en: 'Confirmed',
      te: 'ధృవీకరించబడింది',
    },
    description: {
      en: 'Appointment confirmed by reception. Please arrive 15 minutes prior to your OPD slot.',
      te: 'రిసెప్షన్ ద్వారా అపాయింట్‌మెంట్ నిర్ధారించబడింది. దయచేసి 15 నిమిషాలు ముందుగా రండి.',
    },
    tone: 'emerald',
  },
  rescheduled: {
    status: 'rescheduled',
    label: {
      en: 'Rescheduled',
      te: 'సమయం మార్చబడింది',
    },
    description: {
      en: 'Your consultation time has been updated in coordination with the reception desk.',
      te: 'రిసెప్షన్ సహకారంతో మీ వైద్య సంప్రదింపు సమయం మార్చబడింది.',
    },
    tone: 'gold',
  },
  cancelled: {
    status: 'cancelled',
    label: {
      en: 'Cancelled',
      te: 'రద్దు చేయబడింది',
    },
    description: {
      en: 'This appointment has been cancelled and the slot has been released.',
      te: 'ఈ అపాయింట్‌మెంట్ రద్దు చేయబడింది మరియు సమయం ఖాళీ చేయబడింది.',
    },
    tone: 'neutral',
  },
  completed: {
    status: 'completed',
    label: {
      en: 'Completed',
      te: 'పూర్తయింది',
    },
    description: {
      en: 'Consultation completed.',
      te: 'వైద్య సంప్రదింపు పూర్తయింది.',
    },
    tone: 'emerald',
  },
  no_show: {
    status: 'no_show',
    label: {
      en: 'No-show',
      te: 'హాజరు కాలేదు',
    },
    description: {
      en: 'Patient did not check in for the scheduled consultation slot.',
      te: 'నిర్ణయించిన సమయంలో రోగి ఓపీడీకి హాజరు కాలేదు.',
    },
    tone: 'emergency',
  },
};

const ALLOWED_TRANSITIONS: Record<AppointmentStatus, ReadonlyArray<AppointmentStatus>> = {
  pending: ['confirmed', 'rescheduled', 'cancelled'],
  confirmed: ['rescheduled', 'cancelled', 'completed', 'no_show'],
  rescheduled: ['confirmed', 'cancelled', 'completed', 'no_show'],
  cancelled: [],
  completed: [],
  no_show: ['rescheduled'],
};

export function canTransitionAppointmentStatus(
  currentStatus: AppointmentStatus,
  nextStatus: AppointmentStatus,
): boolean {
  return ALLOWED_TRANSITIONS[currentStatus].includes(nextStatus);
}

/**
 * Prevents confirmation unless a real slot exists, is unblocked, and has no active booking.
 */
export function isSlotEligibleForConfirmation(slot: AppointmentSlot | null): boolean {
  if (!slot) {
    return false;
  }
  return !slot.isBlocked && !slot.hasActiveBooking;
}
