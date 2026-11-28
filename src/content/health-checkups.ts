import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { HealthCheckupPackageRecord } from '@/types/health-checkups';
import type { LocalizedText } from '@/types/i18n';

/**
 * Approved health checkup packages remain strictly empty until Elite Hospital
 * management confirms actual package definitions, included consultations/tests, and prices.
 * Never populate with fictional Basic/Executive/Diabetes/Senior Citizen/Full Body packages.
 */
export const HEALTH_CHECKUP_PACKAGES_REPOSITORY: ReadonlyArray<HealthCheckupPackageRecord> =
  [];

export const PREVENTIVE_HEALTH_PRINCIPLES: ReadonlyArray<{
  id: string;
  title: LocalizedText;
  detail: LocalizedText;
}> = [
  {
    id: 'prev-consult-first',
    title: {
      en: 'Discuss individual health needs with a doctor',
      te: 'వైద్యులతో వ్యక్తిగత ఆరోగ్య అవసరాలను చర్చించండి',
    },
    detail: {
      en: 'A consultation helps determine whether specific routine health checks are clinically relevant to your age, medical history, and current medications.',
      te: 'మీ వయస్సు, ఆరోగ్య చరిత్ర మరియు వాడుతున్న మందులను బట్టి ఏ పరీక్షలు అవసరమో వైద్యులు తగిన విధంగా సూచిస్తారు.',
    },
  },
  {
    id: 'prev-history',
    title: {
      en: 'Bring existing prescriptions and prior reports',
      te: 'పాత వైద్య నివేదికలు మరియు మందుల చీటీలను తీసుకురండి',
    },
    detail: {
      en: 'Reviewing previous blood pressure, sugar, or general clinical notes prevents unnecessary duplication of tests.',
      te: 'మునుపటి నివేదికలను చూపించడం ద్వారా అనవసరమైన పరీక్షలను నివారించవచ్చు.',
    },
  },
  {
    id: 'prev-individual',
    title: {
      en: 'Understand that screening needs differ by person',
      te: 'పరీక్షల అవసరాలు వ్యక్తిని బట్టి మారుతాయి',
    },
    detail: {
      en: 'There is no universal checkup panel suitable for everyone; doctors recommend checks based on individual assessment rather than blanket packages.',
      te: 'అందరికీ ఒకే విధమైన పరీక్షలు వర్తించవు; వైద్యుల వ్యక్తిగత మూల్యాంకనం తర్వాతే సరైన సూచనలు ఉంటాయి.',
    },
  },
  {
    id: 'prev-questions',
    title: {
      en: 'Note questions before attending OPD',
      te: 'సంప్రదింపుకు ముందు మీ సందేహాలను రాసుకోండి',
    },
    detail: {
      en: `Never change meals or regular medicines for any test unless advised by a doctor. Contact ${HOSPITAL_CONFIG.contact.primaryDisplay} for appointment preparation queries.`,
      te: `వైద్యుల సలహా లేకుండా ఆహారం లేదా మందులను మార్చుకోవద్దు. వివరాలకు ${HOSPITAL_CONFIG.contact.primaryDisplay} ను సంప్రదించండి.`,
    },
  },
];

export const HEALTH_CHECKUP_FAQS: ReadonlyArray<{
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
}> = [
  {
    id: 'hc-available',
    question: {
      en: 'Are specific health checkup packages currently published online?',
      te: 'ఆన్‌లైన్‌లో ప్రత్యేక హెల్త్ చెకప్ ప్యాకేజీలు ప్రస్తుతం ఉన్నాయా?',
    },
    answer: {
      en: `Confirmed health checkup packages are not yet published online. Please contact Elite Hospital on ${HOSPITAL_CONFIG.contact.primaryDisplay} for current checkup availability and charges.`,
      te: `ధృవీకరించబడిన హెల్త్ చెకప్ ప్యాకేజీలు ఇంకా ఆన్‌లైన్‌లో ప్రచురించబడలేదు. ప్రస్తుత సమాచారం కోసం దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
    },
  },
  {
    id: 'hc-general-med',
    question: {
      en: 'Can I book a General Medicine consultation for a routine health check?',
      te: 'సాధారణ ఆరోగ్య పరీక్ష కోసం జనరల్ మెడిసిన్ వైద్యులను సంప్రదించవచ్చా?',
    },
    answer: {
      en: `Yes, General Medicine is listed among Elite Hospital’s departments. Call ${HOSPITAL_CONFIG.contact.primaryDisplay} Monday to Saturday to confirm OPD timings and request a consultation.`,
      te: `అవును, జనరల్ మెడిసిన్ విభాగం జాబితాలో ఉంది. ఓపీడీ వేళల నిర్ధారణ కోసం సోమవారం నుండి శనివారం వరకు ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
    },
  },
  {
    id: 'hc-fasting',
    question: {
      en: 'Should I fast before visiting for a health checkup enquiry?',
      te: 'ఆరోగ్య పరీక్షల విచారణకు ఉపవాసం (Fasting) ఉండాలా?',
    },
    answer: {
      en: `Do not change your meals or regular medications without direct instructions from a qualified doctor. Please ask reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} when confirming an appointment.`,
      te: `వైద్యుల ప్రత్యక్ష సూచన లేకుండా ఆహారం లేదా మందుల సమయాలను మార్చుకోవద్దు.`,
    },
  },
  {
    id: 'hc-charges',
    question: {
      en: 'How can I enquire about applicable consultation or test charges?',
      te: 'సంప్రదింపు మరియు పరీక్షల రుసుములను ఎలా తెలుసుకోవచ్చు?',
    },
    answer: {
      en: `Please contact Elite Hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} regarding currently available checkup services, required physician referrals, and billing details.`,
      te: `ప్రస్తుత ఆరోగ్య పరీక్షల వివరాలు మరియు ఛార్జీల కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌ను సంప్రదించండి.`,
    },
  },
];
