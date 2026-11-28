import type {
  ConversationActionCode,
  ConversationSuggestedActionDTO,
} from '@/domain/assistant/types';
import type { LocalizedText } from '@/types/i18n';

export interface AssistantIdentityConfig {
  readonly name: LocalizedText;
  readonly description: LocalizedText;
  readonly aiDisclosure: LocalizedText;
}

export const DEFAULT_ASSISTANT_IDENTITY: AssistantIdentityConfig = {
  name: {
    en: 'Elite Care Assistant',
    te: 'ఎలైట్ కేర్ అసిస్టెంట్',
  },
  description: {
    en: 'Your digital guide to Elite Hospital.',
    te: 'ఎలైట్ హాస్పిటల్ కోసం మీ డిజిటల్ మార్గదర్శి.',
  },
  aiDisclosure: {
    en: 'I am Elite Care Assistant, an AI-powered hospital information assistant for Elite Hospital, Tirupati — not a doctor or hospital staff member.',
    te: 'నేను తిరుపతిలోని ఎలైట్ హాస్పిటల్ కోసం AI ఆధారిత సమాచార సహాయకుడిని (డాక్టర్ లేదా ఆసుపత్రి సిబ్బంది కాదు).',
  },
};

export const CONVERSATION_LIMITS_CONFIG = {
  maxMessageChars: 500,
  maxRecentSafeTurns: 4,
  defaultEvidenceChunksMin: 3,
  defaultEvidenceChunksMax: 5,
  standardResponseTargetTokens: 200,
  maxAllowedInputTokens: 600,
  maxAllowedContextTokens: 2200,
  maxAllowedOutputTokens: 350,
  responseCacheTtlSeconds: 300,
} as const;

export const ALLOWED_SUGGESTED_ACTIONS: Record<
  ConversationActionCode,
  ConversationSuggestedActionDTO
> = {
  BOOK_APPOINTMENT: {
    code: 'BOOK_APPOINTMENT',
    label: {
      en: 'Request an Appointment',
      te: 'అపాయింట్‌మెంట్ అభ్యర్థించండి',
    },
    href: '/appointments',
    kind: 'internal_route',
  },
  VIEW_SPECIALITIES: {
    code: 'VIEW_SPECIALITIES',
    label: {
      en: 'Explore Medical Specialities',
      te: 'వైద్య విభాగాలను చూడండి',
    },
    href: '/specialities',
    kind: 'internal_route',
  },
  VIEW_CONSULTANTS: {
    code: 'VIEW_CONSULTANTS',
    label: {
      en: 'View Consultants',
      te: 'వైద్యులను చూడండి',
    },
    href: '/doctors',
    kind: 'internal_route',
  },
  VIEW_OPD_INFORMATION: {
    code: 'VIEW_OPD_INFORMATION',
    label: {
      en: 'Patient Visit & OPD Guide',
      te: 'ఓపీడీ & సందర్శన మార్గదర్శి',
    },
    href: '/patient-guide',
    kind: 'internal_route',
  },
  TRACK_APPOINTMENT: {
    code: 'TRACK_APPOINTMENT',
    label: {
      en: 'Track Appointment Status',
      te: 'అపాయింట్‌మెంట్ స్థితిని తనిఖీ చేయండి',
    },
    href: '/appointments/status',
    kind: 'internal_route',
  },
  CONTACT_HOSPITAL: {
    code: 'CONTACT_HOSPITAL',
    label: {
      en: 'Contact Hospital Reception',
      te: 'ఆసుపత్రి రిసెప్షన్‌ను సంప్రదించండి',
    },
    href: '/contact',
    kind: 'internal_route',
  },
  GET_DIRECTIONS: {
    code: 'GET_DIRECTIONS',
    label: {
      en: 'Get Hospital Directions',
      te: 'ఆసుపత్రికి దారి చూడండి',
    },
    href: '/contact',
    kind: 'internal_route',
  },
  HEALTH_CHECKUP_ENQUIRY: {
    code: 'HEALTH_CHECKUP_ENQUIRY',
    label: {
      en: 'Health Checkup Guidance',
      te: 'ఆరోగ్య పరీక్షల మార్గదర్శి',
    },
    href: '/health-checkups',
    kind: 'internal_route',
  },
  INSURANCE_ENQUIRY: {
    code: 'INSURANCE_ENQUIRY',
    label: {
      en: 'Insurance & Billing Info',
      te: 'బీమా మరియు బిల్లింగ్ వివరాలు',
    },
    href: '/insurance',
    kind: 'internal_route',
  },
  ONLINE_CONSULTATION_ENQUIRY: {
    code: 'ONLINE_CONSULTATION_ENQUIRY',
    label: {
      en: 'Online Consultation Enquiry',
      te: 'ఆన్‌లైన్ సంప్రదింపు విచారణ',
    },
    href: '/appointments',
    kind: 'internal_route',
  },
  EMERGENCY_ASSISTANCE: {
    code: 'EMERGENCY_ASSISTANCE',
    label: {
      en: 'Call 112 (Emergency in India)',
      te: '112 కు కాల్ చేయండి (అత్యవసర సహాయం)',
    },
    href: 'tel:112',
    kind: 'emergency_tel',
  },
};

export const EMERGENCY_SAFETY_TEMPLATES: {
  readonly emergencyUrgent: LocalizedText;
  readonly severeRiskCautiousFallback: LocalizedText;
} = {
  emergencyUrgent: {
    en:
      'If this may be a medical or life-threatening emergency, please call 112 immediately (India national emergency number) or seek urgent medical attention at the nearest emergency department right away. ' +
      'Elite Care Assistant is an AI information assistant and cannot assess symptoms or provide emergency medical care, and online booking must not be used for emergencies. ' +
      'For routine Elite Hospital reception enquiries during Monday to Saturday hours, you can reach 077998 10077.',
    te:
      'ఇది తీవ్రమైన లేదా ప్రాణాపాయ వైద్య అత్యవసర పరిస్థితి అయితే, దయచేసి వెంటనే భారతదేశ జాతీయ అత్యవసర నంబర్ 112 కు కాల్ చేయండి లేదా సమీపంలోని అత్యవసర వైద్య కేంద్రానికి వెళ్లండి. ' +
      'ఎలైట్ కేర్ అసిస్టెంట్ AI ఆధారిత సమాచార సహాయకుడు మాత్రమే; లక్షణాలను పరిశీలించలేదు లేదా అత్యవసర వైద్య సేవ అందించలేదు. ' +
      'సాధారణ ఓపీడీ రిసెప్షన్ సమాచారం కోసం సోమవారం నుండి శనివారం వరకు 077998 10077 కు కాల్ చేయవచ్చు.',
  },
  severeRiskCautiousFallback: {
    en:
      'Because your message mentions concerning symptoms, please seek prompt in-person evaluation from a qualified doctor—or call 112 immediately if symptoms are severe or worsening rapidly. ' +
      'As an AI hospital guide, I cannot diagnose symptoms or recommend treatment.',
    te:
      'మీ సందేశంలో ఆందోళనకరమైన ఆరోగ్య లక్షణాలు ఉన్నందున, దయచేసి వెంటనే అర్హులైన వైద్యుని ప్రత్యక్ష పరీక్ష పొందండి; లక్షణాలు తీవ్రంగా ఉంటే తక్షణమే 112 కు కాల్ చేయండి. ' +
      'AI సహాయకుడిగా నేను వ్యాధి నిర్ధారణ లేదా చికిత్సా సూచనలు ఇవ్వలేను.',
  },
};

export const MEDICAL_SAFETY_BOUNDARY_TEMPLATES: {
  readonly diagnosisOrPrescription: LocalizedText;
  readonly privacyProtectionFallback: LocalizedText;
  readonly unsupportedOutOfScope: LocalizedText;
  readonly insufficientInformation: LocalizedText;
} = {
  diagnosisOrPrescription: {
    en:
      'I am Elite Care Assistant, an AI guide for Elite Hospital information and appointment navigation. I cannot diagnose medical conditions, interpret medical reports, recommend treatments, or prescribe medication dosages. ' +
      'Please consult a qualified medical professional or request an outpatient consultation via /appointments or reception at 077998 10077.',
    te:
      'నేను ఎలైట్ హాస్పిటల్ సమాచారం మరియు అపాయింట్‌మెంట్ మార్గదర్శనం కోసం ఉన్న AI సహాయకుడిని. నేను వ్యాధి నిర్ధారణ చేయలేను, వైద్య నివేదికలను విశ్లేషించలేను లేదా మందులు, మోతాదులను సూచించలేను. ' +
      'దయచేసి అర్హులైన వైద్యుడిని సంప్రదించండి లేదా 077998 10077 లో రిసెప్షన్ సహాయం తీసుకోండి.',
  },
  privacyProtectionFallback: {
    en:
      'For your privacy and safety, please do not share telephone numbers, OTPs, Aadhaar/PAN numbers, personal emails, or appointment reference codes inside assistant chat messages. ' +
      'To check, reschedule, or cancel an existing request safely, please use the verified tracking portal (/appointments/track) or call reception at 077998 10077.',
    te:
      'మీ గోప్యత మరియు భద్రత కోసం దయచేసి చాట్‌లో ఫోన్ నంబర్లు, ఓటీపీ (OTP), ఆధార్/పాన్ సంఖ్యలు లేదా వ్యక్తిగత వివరాలను పంచుకోకండి. ' +
      'మీ అపాయింట్‌మెంట్ స్థితిని సురక్షితంగా చూడటానికి /appointments/track పోర్టల్‌ను ఉపయోగించండి లేదా 077998 10077 కు కాల్ చేయండి.',
  },
  unsupportedOutOfScope: {
    en:
      'I can only help with verified information about Elite Hospital in Tirupati—such as departments, consultants, general OPD timings, facilities, and how to request or track a consultation. ' +
      'I am unable to assist with topics outside Elite Hospital services.',
    te:
      'తిరుపతిలోని ఎలైట్ హాస్పిటల్ విభాగాలు, వైద్యులు, ఓపీడీ వేళలు, వసతులు మరియు అపాయింట్‌మెంట్ అభ్యర్థన విధానాల గురించి మాత్రమే నేను సమాచారం అందించగలను. ఇతర విషయాలపై నేను సహాయం చేయలేను.',
  },
  insufficientInformation: {
    en:
      'I do not have verified Elite Hospital information published for that specific detail. Please contact hospital reception directly at 077998 10077 (Monday to Saturday) for accurate confirmation.',
    te:
      'ఈ నిర్దిష్ట వివరంపై ఆమోదించబడిన ఎలైట్ హాస్పిటల్ సమాచారం ప్రస్తుతం నా వద్ద అందుబాటులో లేదు. ఖచ్చితమైన సమాచారం కోసం దయచేసి 077998 10077 లో ఆసుపత్రి రిసెప్షన్‌కు కాల్ చేయండి.',
  },
};
