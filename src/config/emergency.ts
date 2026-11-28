import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { VerificationStatus } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';

export type EmergencyAvailabilityState = 'unknown' | 'unconfirmed' | 'confirmed';

export interface EmergencyServiceField<T> {
  value: T | null;
  status: EmergencyAvailabilityState;
  label: LocalizedText;
  publicNote: LocalizedText;
}

export interface EmergencyServiceConfiguration {
  nationalEmergency: {
    number: '112';
    telHref: 'tel:112';
    label: LocalizedText;
  };
  generalHospitalContact: {
    display: string;
    internationalDisplay: string;
    telHref: string;
    label: LocalizedText;
    note: LocalizedText;
  };
  emergencyDepartmentAvailability: EmergencyServiceField<boolean>;
  emergencyOperatingHours: EmergencyServiceField<LocalizedText>;
  emergencySpecialistAvailability: EmergencyServiceField<LocalizedText>;
  ambulanceAvailability: EmergencyServiceField<boolean>;
  dedicatedEmergencyTelephone: EmergencyServiceField<string>;
  emergencyAdmissionInfo: EmergencyServiceField<LocalizedText>;
  emergencyDepartmentLocation: EmergencyServiceField<LocalizedText>;
  verificationStatus: VerificationStatus;
  lastReviewedAt: string | null;
}

/**
 * Central Emergency Assistance & Verification Policy.
 * Keeps general hospital contact/opening hours strictly separate from unconfirmed
 * emergency department hours, specialist on-call coverage, ambulance dispatch,
 * or dedicated emergency hotlines.
 */
export const EMERGENCY_SERVICE_CONFIG: EmergencyServiceConfiguration = {
  nationalEmergency: {
    number: '112',
    telHref: 'tel:112',
    label: {
      en: 'National Emergency Number (India)',
      te: 'భారత జాతీయ అత్యవసర నంబర్ (112)',
    },
  },
  generalHospitalContact: {
    display: HOSPITAL_CONFIG.contact.primaryDisplay,
    internationalDisplay: HOSPITAL_CONFIG.contact.internationalDisplay,
    telHref: HOSPITAL_CONFIG.contact.telHref,
    label: {
      en: 'General Hospital Contact',
      te: 'సాధారణ ఆసుపత్రి ఫోన్ నంబర్',
    },
    note: {
      en: '077998 10077 is Elite Hospital’s general hospital telephone number and has not been confirmed as a dedicated emergency hotline.',
      te: '077998 10077 అనేది ఎలైట్ హాస్పిటల్ సాధారణ ఫోన్ నంబర్ మాత్రమే; ఇది ప్రత్యేక అత్యవసర హాట్‌లైన్‌గా నిర్ధారించబడలేదు.',
    },
  },
  emergencyDepartmentAvailability: {
    value: null,
    status: 'unconfirmed',
    label: {
      en: 'Dedicated Emergency Department Availability',
      te: 'ప్రత్యేక అత్యవసర విభాగ లభ్యత',
    },
    publicNote: {
      en: 'Whether a dedicated emergency department operates 24 hours has not been separately confirmed. A general hospital hours listing does not establish continuous emergency department operation.',
      te: 'ప్రత్యేక అత్యవసర విభాగం 24 గంటలు పనిచేస్తుందో లేదో విడిగా నిర్ధారించబడలేదు.',
    },
  },
  emergencyOperatingHours: {
    value: null,
    status: 'unknown',
    label: {
      en: 'Emergency Department Operating Hours',
      te: 'అత్యవసర విభాగ పని వేళలు',
    },
    publicNote: {
      en: 'Separate emergency department hours have not been confirmed.',
      te: 'అత్యవసర విభాగ సమయాలు విడిగా నిర్ధారించబడలేదు.',
    },
  },
  emergencySpecialistAvailability: {
    value: null,
    status: 'unknown',
    label: {
      en: 'Emergency Specialist Availability',
      te: 'అత్యవసర వైద్య నిపుణుల అందుబాటు',
    },
    publicNote: {
      en: 'On-call specialist availability must be confirmed directly with the hospital team.',
      te: 'నిపుణుల అందుబాటును నేరుగా ఆసుపత్రి ఫోన్ నంబర్ ద్వారా నిర్ధారించుకోవాలి.',
    },
  },
  ambulanceAvailability: {
    value: null,
    status: 'unknown',
    label: {
      en: 'Ambulance Availability',
      te: 'అంబులెన్స్ సేవల లభ్యత',
    },
    publicNote: {
      en: 'Ambulance service availability or dispatch via 077998 10077 has not been confirmed. In life-threatening emergencies, call 112 immediately.',
      te: 'అంబులెన్స్ సేవల లభ్యత ఇంకా నిర్ధారించబడలేదు. ప్రాణాపాయ స్థితిలో వెంటనే 112 కు కాల్ చేయండి.',
    },
  },
  dedicatedEmergencyTelephone: {
    value: null,
    status: 'unknown',
    label: {
      en: 'Dedicated Emergency Telephone Number',
      te: 'ప్రత్యేక అత్యవసర ఫోన్ నంబర్',
    },
    publicNote: {
      en: 'No separate dedicated emergency telephone number is confirmed.',
      te: 'ప్రత్యేక అత్యవసర ఫోన్ నంబర్ ఇంకా నిర్ధారించబడలేదు.',
    },
  },
  emergencyAdmissionInfo: {
    value: null,
    status: 'unknown',
    label: {
      en: 'Emergency & ICU Admission Guidance',
      te: 'అత్యవసర & ఐసీయూ అడ్మిషన్ సమాచారం',
    },
    publicNote: {
      en: 'Direct confirmation with hospital staff is required before emergency patient transfer or ICU admission enquiries.',
      te: 'రోగిని తీసుకువచ్చే ముందు లేదా ఐసీయూ అడ్మిషన్ కోసం ఆసుపత్రి సిబ్బందితో నేరుగా నిర్ధారించుకోవాలి.',
    },
  },
  emergencyDepartmentLocation: {
    value: null,
    status: 'unknown',
    label: {
      en: 'Campus Entrance & Arrival Details',
      te: 'ఆసుపత్రి ప్రవేశ చిరునామా',
    },
    publicNote: {
      en: HOSPITAL_CONFIG.address.formatted.en,
      te: HOSPITAL_CONFIG.address.formatted.te,
    },
  },
  verificationStatus: 'pending_review',
  lastReviewedAt: null,
};

export function isDedicatedEmergencyConfirmed(
  config: EmergencyServiceConfiguration = EMERGENCY_SERVICE_CONFIG,
): boolean {
  return (
    config.emergencyDepartmentAvailability.status === 'confirmed' &&
    config.emergencyDepartmentAvailability.value === true
  );
}

export function isAmbulanceConfirmed(
  config: EmergencyServiceConfiguration = EMERGENCY_SERVICE_CONFIG,
): boolean {
  return (
    config.ambulanceAvailability.status === 'confirmed' &&
    config.ambulanceAvailability.value === true
  );
}
