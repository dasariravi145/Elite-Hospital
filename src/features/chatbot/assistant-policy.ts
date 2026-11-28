import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { AssistantIntent } from '@/types/chatbot';
import type { Locale } from '@/types/i18n';

const EMERGENCY_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(chest pain|heart attack|stroke|unconscious|not breathing|severe bleeding|accident|trauma|seizure|poison|suicide|emergency|critical|bleeding heavily|breathing difficulty)\b/i,
  /(ఛాతీ నొప్పి|గుండెపోటు|అపస్మారక|శ్వాస తీసుకోవడం|తీవ్ర రక్తస్రావం|ప్రమాదం|అత్యవసర)/,
];

const CLINICAL_ADVICE_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(diagnose|diagnosis|what disease|prescribe|prescription|which tablet|dosage|dose|medicine should i take|interpret my report|lab report|blood report|x-ray result|cure|guarantee)\b/i,
  /(వ్యాధి నిర్ధారణ|ఏ మందు|మాత్ర|మోతాదు|రిపోర్ట్|నివేదిక చూసి చెప్పండి)/,
];

const OPD_TIMING_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(opd|timing|timings|hours|open|opening|closing|morning|evening|sunday|saturday)\b/i,
  /(ఓపీడీ|సమయం|వేళలు|ఉదయం|సాయంత్రం|ఆదివారం)/,
];

const LOCATION_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(address|location|where|directions|tirupati|reddy|plus code|map|landmark)\b/i,
  /(చిరునామా|ఎక్కడ|తిరుపతి|లొకేషన్|దారి)/,
];

const APPOINTMENT_STATUS_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(status|track|reference|eh-\d{8}|reschedule|cancel appointment)\b/i,
  /(అపాయింట్‌మెంట్ స్థితి|ట్రాక్|మార్చు|రద్దు)/,
];

const APPOINTMENT_BOOKING_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(book|appointment|consultation|slot|visit|meet doctor|see doctor)\b/i,
  /(అపాయింట్‌మెంట్|డాక్టర్ కలవాలి|సంప్రదింపు)/,
];

const SPECIALITY_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(orthopaedic|orthopedic|gynaecology|gynecology|obstetrics|general medicine|dermatology|endocrinology|physiotherapy|psychiatry|rheumatology|specialit|department|pharmacy|x-ray|bariatric|caesarean|hip replacement|knee replacement|joint replacement|skin grafting|plastic surgery)\b/i,
  /(విభాగం|ఆర్థోపెడిక్స్|గైనకాలజీ|డెర్మటాలజీ|ఫిజియోథెరపీ|ఫార్మసీ|ఎక్స్-రే)/,
];

const RECEPTION_HANDOVER_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(reception|talk to human|call back|staff|front desk|phone number|contact number)\b/i,
  /(రిసెప్షన్|సిబ్బంది|ఫోన్ నంబర్|మాట్లాడాలి)/,
];

/**
 * Redacts phone numbers, emails, and 12-digit numeric identifiers before
 * any future external AI provider invocation or telemetry storage.
 */
export function redactSensitivePatientText(text: string): string {
  return text
    .replace(/\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, '[REDACTED_PHONE]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ID]');
}

export function matchesAny(text: string, patterns: ReadonlyArray<RegExp>): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

/**
 * Deterministic intent classifier executed before any LLM or RAG step.
 */
export function classifyAssistantIntent(message: string): AssistantIntent {
  if (matchesAny(message, EMERGENCY_PATTERNS)) {
    return 'emergency_escalation';
  }
  if (matchesAny(message, CLINICAL_ADVICE_PATTERNS)) {
    return 'out_of_scope_medical_advice';
  }
  if (matchesAny(message, APPOINTMENT_STATUS_PATTERNS)) {
    return 'appointment_status';
  }
  if (matchesAny(message, APPOINTMENT_BOOKING_PATTERNS)) {
    return 'appointment_assistance';
  }
  if (matchesAny(message, OPD_TIMING_PATTERNS)) {
    return 'opd_timings';
  }
  if (matchesAny(message, LOCATION_PATTERNS)) {
    return 'location_directions';
  }
  if (matchesAny(message, RECEPTION_HANDOVER_PATTERNS)) {
    return 'reception_handover';
  }
  if (matchesAny(message, SPECIALITY_PATTERNS)) {
    return 'speciality_info';
  }
  return 'general_approved_rag';
}

export function buildEmergencyEscalationReply(locale: Locale): string {
  if (locale === 'te') {
    return `ఇది వైద్య అత్యవసర పరిస్థితిగా కనిపిస్తోంది. దయచేసి ఆలస్యం చేయకుండా వెంటనే భారత జాతీయ అత్యవసర హెల్ప్‌లైన్ ${HOSPITAL_CONFIG.contact.nationalEmergencyNumber} కు కాల్ చేయండి లేదా సమీపంలోని అత్యవసర వైద్య కేంద్రానికి వెళ్లండి. ఎలైట్ హాస్పిటల్ సాధారణ సంప్రదింపు ఫోన్ నంబర్ ${HOSPITAL_CONFIG.contact.primaryDisplay} (${HOSPITAL_CONFIG.contact.internationalDisplay}).`;
  }

  return `If this is a medical emergency, please do not wait for chat assistance. Dial India’s national emergency helpline ${HOSPITAL_CONFIG.contact.nationalEmergencyNumber} immediately or go to the nearest emergency department. You may also reach Elite Hospital’s general hospital phone at ${HOSPITAL_CONFIG.contact.primaryDisplay} (${HOSPITAL_CONFIG.contact.internationalDisplay}) at ${HOSPITAL_CONFIG.address.formatted.en}`;
}

export function buildClinicalBoundaryReply(locale: Locale): string {
  if (locale === 'te') {
    return `నేను వైద్య నిర్ధారణ చేయలేను, మందులు సూచించలేను లేదా వైద్య నివేదికలను విశ్లేషించలేను. అర్హులైన వైద్యుల సంప్రదింపు కోసం దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద మా రిసెప్షన్‌ను సంప్రదించండి.`;
  }

  return `Elite Care Assistant provides hospital information only and cannot diagnose medical conditions, prescribe medicines, interpret reports, or guarantee treatment outcomes. Please consult a doctor or call our reception desk at ${HOSPITAL_CONFIG.contact.primaryDisplay} to schedule an OPD visit.`;
}
