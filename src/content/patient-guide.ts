import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { LocalizedText } from '@/types/i18n';

export interface FirstVisitStep {
  stepNumber: string;
  title: LocalizedText;
  detail: LocalizedText;
  actionHref?: string;
  actionLabel?: LocalizedText;
}

export const FIRST_VISIT_JOURNEY_STEPS: ReadonlyArray<FirstVisitStep> = [
  {
    stepNumber: 'Step 01',
    title: {
      en: 'Explore medical specialities',
      te: 'వైద్య విభాగాలను పరిశీలించండి',
    },
    detail: {
      en: 'Review the eight listed departments at Elite Hospital to understand which speciality aligns with your enquiry.',
      te: 'మీ సంప్రదింపుకు ఏ వైద్య విభాగం తగినదో తెలుసుకోవడానికి జాబితా చేయబడిన ఎనిమిది విభాగాలను చూడండి.',
    },
    actionHref: '/specialities',
    actionLabel: { en: 'Browse Specialities', te: 'వైద్య విభాగాలు' },
  },
  {
    stepNumber: 'Step 02',
    title: {
      en: 'Confirm consultant availability',
      te: 'వైద్యుల అందుబాటును నిర్ధారించుకోండి',
    },
    detail: {
      en: `Call hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} Monday to Saturday to check specific doctor consultation timings before travelling.`,
      te: `ప్రయాణానికి ముందు ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్‌కు కాల్ చేసి సంబంధిత వైద్యుల ఓపీడీ వేళలను నిర్ధారించుకోండి.`,
    },
    actionHref: '/doctors',
    actionLabel: { en: 'Find a Doctor', te: 'వైద్యులను కనుగొనండి' },
  },
  {
    stepNumber: 'Step 03',
    title: {
      en: 'Request a consultation',
      te: 'సంప్రదింపు కోసం అభ్యర్థించండి',
    },
    detail: {
      en: 'Speak to reception to arrange an outpatient consultation request. Appointments require confirmation by the hospital desk.',
      te: 'ఓపీడీ సంప్రదింపు అభ్యర్థన కోసం రిసెప్షన్‌తో మాట్లాడండి. ఆసుపత్రి నిర్ధారణ తర్వాతే అపాయింట్‌మెంట్ ఖరారవుతుంది.',
    },
  },
  {
    stepNumber: 'Step 04',
    title: {
      en: 'Prepare relevant documents',
      te: 'సంబంధిత పత్రాలను సిద్ధం చేసుకోండి',
    },
    detail: {
      en: 'Carry prior clinical notes, current prescriptions, or diagnostic reports you already hold so the doctor has complete context.',
      te: 'మీ వద్ద ఉన్న పాత వైద్య నివేదికలు, ప్రస్తుతం వాడుతున్న మందుల చీటీలను తీసుకురండి.',
    },
  },
  {
    stepNumber: 'Step 05',
    title: {
      en: 'Visit hospital reception',
      te: 'ఆసుపత్రి రిసెప్షన్‌ను సంప్రదించండి',
    },
    detail: {
      en: `Arrive at ${HOSPITAL_CONFIG.address.formatted.en} and check in at reception for OPD registration guidance.`,
      te: 'ఆసుపత్రికి చేరుకున్న తర్వాత రిసెప్షన్ వద్ద ఓపీడీ నమోదు సహాయం పొందండి.',
    },
  },
  {
    stepNumber: 'Step 06',
    title: {
      en: 'Follow the instructions provided by your medical professional',
      te: 'మీ వైద్య నిపుణులు ఇచ్చిన సూచనలను పాటించండి',
    },
    detail: {
      en: 'Discuss follow-up schedules, prescribed tests, or medications directly with your evaluating doctor.',
      te: 'తదుపరి సంప్రదింపు తేదీలు మరియు వైద్య సూచనలను మీ వైద్యులతో నేరుగా నిర్ధారించుకోండి.',
    },
  },
];

export const PATIENT_VISIT_CHECKLIST_ITEMS: ReadonlyArray<LocalizedText> = [
  {
    en: 'Relevant previous medical records, if available',
    te: 'మునుపటి వైద్య నివేదికలు మరియు చికిత్సా చీటీలు (అందుబాటులో ఉంటే)',
  },
  {
    en: 'Current prescriptions or medication information',
    te: 'ప్రస్తుతం వాడుతున్న మందుల చీటీ లేదా మందుల పేర్ల జాబితా',
  },
  {
    en: 'Previous diagnostic reports, if relevant',
    te: 'సంబంధిత మునుపటి రక్త లేదా ఎక్స్-రే నివేదికలు',
  },
  {
    en: 'Appointment confirmation details, if applicable',
    te: 'రిసెప్షన్ ద్వారా అందిన అపాయింట్‌మెంట్ వివరాలు (వర్తించేటప్పుడు)',
  },
  {
    en: 'Insurance documentation, where applicable',
    te: 'ఆరోగ్య బీమా (Insurance) పత్రాలు (వర్తించే సందర్భంలో)',
  },
  {
    en: 'Questions to discuss with the consultant',
    te: 'వైద్యునితో చర్చించాలనుకుంటున్న ముఖ్య ప్రశ్నల జాబితా',
  },
  {
    en: `Contact details for reception assistance (${HOSPITAL_CONFIG.contact.primaryDisplay})`,
    te: `రిసెప్షన్ సహాయ నంబర్ (${HOSPITAL_CONFIG.contact.primaryDisplay})`,
  },
];

export const ADMISSION_ENQUIRY_POINTS: ReadonlyArray<LocalizedText> = [
  {
    en: 'Confirm planned inpatient admission timing and doctor referral with hospital reception',
    te: 'ప్రణాళికాబద్ధమైన ఇన్‌పేషెంట్ అడ్మిషన్ సమయం మరియు వైద్యుల సూచనను రిసెప్షన్‌లో నిర్ధారించుకోండి',
  },
  {
    en: 'Verify current room and bed availability directly by calling before travel',
    te: 'ప్రయాణానికి ముందే ఆసుపత్రిలో ప్రస్తుత పడకల లభ్యతను ఫోన్ ద్వారా తెలుసుకోండి',
  },
  {
    en: 'Enquire about required patient documentation, billing desk hours, and advance formalities',
    te: 'అడ్మిషన్ పత్రాలు మరియు బిల్లింగ్ ప్రక్రియ వివరాలను రిసెప్షన్‌ను అడిగి తెలుసుకోండి',
  },
  {
    en: 'Confirm patient attendant rules, visiting allowances, and discharge steps with hospital staff',
    te: 'రోగి సహాయకులు, సందర్శన నియమాలు మరియు డిశ్చార్జ్ ప్రక్రియ వివరాలను సిబ్బందితో నిర్ధారించుకోండి',
  },
];
