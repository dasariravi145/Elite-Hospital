import { HOSPITAL_CONFIG } from '@/config/hospital';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { toLegacyConsultantProfileRecord } from '@/features/consultants/consultant-publication-policy';
import { listPublishedConsultants } from '@/services/consultant-service';
import type {
  ConsultantProfileRecord,
  PatientExperienceRecord,
  SpecialitySlug,
  VerificationMetadata,
} from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';

export interface HomepageFaqItem {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
}

export interface HealthArticlePreviewRecord {
  slug: string;
  title: LocalizedText;
  summary: LocalizedText;
  verification: VerificationMetadata;
}

/**
 * Approved dynamic records derive from the central verified repositories until
 * hospital management approves verified consultants, experience permissions, and articles.
 */
export const VERIFIED_CONSULTANTS: ReadonlyArray<ConsultantProfileRecord> =
  listPublishedConsultants().map(toLegacyConsultantProfileRecord);
export const APPROVED_PATIENT_EXPERIENCES: ReadonlyArray<PatientExperienceRecord> = [];
export const APPROVED_HEALTH_ARTICLES: ReadonlyArray<HealthArticlePreviewRecord> = [];

export const HOMEPAGE_SPECIALITY_SHORT_DESCRIPTIONS: Record<
  SpecialitySlug,
  LocalizedText
> = {
  orthopaedics: {
    en: 'Bone, joint and mobility-related consultations.',
    te: 'ఎముకలు, కీళ్లు మరియు కదలిక సంబంధిత వైద్య సంప్రదింపులు.',
  },
  'gynaecology-and-obstetrics': {
    en: "Women's health and maternity-related consultations.",
    te: 'మహిళా ఆరోగ్యం మరియు ప్రసూతి సంబంధిత వైద్య సంప్రదింపులు.',
  },
  'general-medicine': {
    en: 'Medical consultations for general health concerns.',
    te: 'సాధారణ ఆరోగ్య సమస్యల కోసం వైద్య సంప్రదింపులు.',
  },
  dermatology: {
    en: 'Consultations for skin, hair and nail concerns.',
    te: 'చర్మం, జుట్టు మరియు గోళ్ల సమస్యలకు వైద్య సంప్రదింపులు.',
  },
  endocrinology: {
    en: 'Consultations for hormonal and metabolic health concerns.',
    te: 'హార్మోన్లు మరియు జీవక్రియ ఆరోగ్య సమస్యలకు వైద్య సంప్రదింపులు.',
  },
  physiotherapy: {
    en: 'Movement, physical rehabilitation and recovery support.',
    te: 'కదలికలు, భౌతిక పునరుద్ధరణ మరియు కోలుకునే సహాయం.',
  },
  psychiatry: {
    en: 'Consultations for mental health concerns.',
    te: 'మానసిక ఆరోగ్య సమస్యలకు గోప్యమైన వైద్య సంప్రదింపులు.',
  },
  rheumatology: {
    en: 'Consultations for joint and autoimmune-related conditions.',
    te: 'కీళ్లు మరియు ఆటోఇమ్యూన్ సమస్యలకు ప్రత్యేక వైద్య సంప్రదింపులు.',
  },
};

export const HOMEPAGE_COPY = {
  hero: {
    eyebrow: {
      en: 'MULTISPECIALITY CARE IN TIRUPATI',
      te: 'తిరుపతిలో మల్టీస్పెషాలిటీ వైద్య సేవలు',
    },
    headline: {
      en: 'Good care begins with understanding you.',
      te: 'మంచి వైద్య సంరక్షణ మిమ్మల్ని అర్థం చేసుకోవడంతో మొదలవుతుంది.',
    },
    description: {
      en: 'From routine consultations to specialist treatment, find the medical care you need at Elite Hospital, Tirupati. Our reception team can help you arrange your visit and connect with the appropriate department.',
      te: 'సాధారణ వైద్య సంప్రదింపుల నుండి ప్రత్యేక చికిత్సల వరకు తిరుపతిలోని ఎలైట్ హాస్పిటల్ వద్ద మీకు అవసరమైన సంరక్షణ పొందండి. మా రిసెప్షన్ బృందం మీ సందర్శనను సులభతరం చేయడంలో సహాయం చేస్తుంది.',
    },
    locationTag: {
      en: "Reddy and Reddy's Colony, Tirupati",
      te: 'రెడ్డి అండ్ రెడ్డిస్ కాలనీ, తిరుపతి',
    },
  },
  quickActions: {
    heading: {
      en: 'How can we help you today?',
      te: 'ఈరోజు మేము మీకు ఎలా సహాయపడగలము?',
    },
    subtitle: {
      en: 'Find the information you need or arrange your next visit.',
      te: 'మీకు అవసరమైన సమాచారం తెలుసుకోండి లేదా మీ సందర్శనను ఏర్పాటు చేసుకోండి.',
    },
  },
  specialitiesIndex: {
    eyebrow: {
      en: 'SPECIALITIES',
      te: 'వైద్య విభాగాలు',
    },
    heading: {
      en: 'Find the right care for your needs.',
      te: 'మీ అవసరాలకు తగిన వైద్య విభాగాన్ని కనుగొనండి.',
    },
    subtitle: {
      en: 'Explore the medical specialities listed at Elite Hospital and find the department you need for your consultation.',
      te: 'ఎలైట్ హాస్పిటల్ లో జాబితా చేయబడిన వైద్య విభాగాలను పరిశీలించి మీ సంప్రదింపుకు అవసరమైన విభాగాన్ని తెలుసుకోండి.',
    },
    orderDisclaimer: {
      en: 'Department numbers indicate directory order only, not medical quality rankings. Draft speciality descriptions await clinical confirmation.',
      te: 'విభాగ సంఖ్యలు కేవలం పట్టిక క్రమాన్ని మాత్రమే సూచిస్తాయి; వైద్య నాణ్యత శ్రేణిని కాదు.',
    },
  },
  about: {
    eyebrow: {
      en: 'ABOUT ELITE HOSPITAL',
      te: 'ఎలైట్ హాస్పిటల్ గురించి',
    },
    heading: {
      en: 'Medical care, with a personal touch.',
      te: 'వ్యక్తిగత శ్రద్ధతో కూడిన వైద్య సంరక్షణ.',
    },
    paragraphs: [
      {
        en: "Located in Reddy and Reddy's Colony, Tirupati, Elite Hospital brings medical consultations, treatment services and patient support together under one roof.",
        te: 'తిరుపతిలోని రెడ్డి అండ్ రెడ్డిస్ కాలనీలో ఉన్న ఎలైట్ హాస్పిటల్ వైద్య సంప్రదింపులు, చికిత్సా సేవలు మరియు రోగుల సహాయాన్ని ఒకే చోట అందిస్తుంది.',
      },
      {
        en: 'Whether you are arranging a routine consultation or seeking information about specialist treatment, our reception team can help you plan your visit.',
        te: 'మీరు సాధారణ వైద్య సంప్రదింపును ఏర్పాటు చేసుకుంటున్నా లేదా ప్రత్యేక చికిత్స సమాచారం కోరుతున్నా, మా రిసెప్షన్ బృందం మీ సందర్శనకు సహాయం చేస్తుంది.',
      },
    ],
  },
  consultants: {
    eyebrow: {
      en: 'CONSULTANTS',
      te: 'వైద్య నిపుణులు',
    },
    heading: {
      en: 'Meet the people behind your care.',
      te: 'మీ వైద్య సంరక్షణ వెనుక ఉన్న నిపుణులు.',
    },
    subtitle: {
      en: 'Find a consultant by medical speciality and enquire about available consultation timings.',
      te: 'వైద్య విభాగం ఆధారంగా నిపుణులను తెలుసుకొని అందుబాటులో ఉన్న సంప్రదింపు వేళలను విచారించండి.',
    },
    unverifiedNoticeTitle: {
      en: 'Consultant schedules confirmed directly by reception',
      te: 'వైద్య నిపుణుల వేళలు రిసెప్షన్ ద్వారా నిర్ధారించబడతాయి',
    },
    unverifiedNoticeBody: {
      en: 'Verified consultant profiles and individual OPD rosters are awaiting formal confirmation from Elite Hospital management. Please select a department or call reception for current specialist timings.',
      te: 'ధృవీకరించబడిన వైద్యుల వివరాలు మరియు వ్యక్తిగత ఓపీడీ వేళలు యాజమాన్య నిర్ధారణ దశలో ఉన్నాయి. ప్రస్తుత నిపుణుల సమయాల కోసం దయచేసి రిసెప్షన్‌కు కాల్ చేయండి.',
    },
  },
  treatments: {
    eyebrow: {
      en: 'TREATMENTS & PROCEDURES',
      te: 'చికిత్సలు మరియు శస్త్రచికిత్సలు',
    },
    heading: {
      en: 'Understand your treatment options.',
      te: 'మీ చికిత్సా ఎంపికలను అర్థం చేసుకోండి.',
    },
    subtitle: {
      en: 'Explore listed procedures and speak to the hospital team about the appropriate consultation for your needs.',
      te: 'జాబితా చేయబడిన చికిత్సలను పరిశీలించి మీ అవసరానికి తగిన సంప్రదింపు కోసం ఆసుపత్రి బృందంతో మాట్లాడండి.',
    },
    clinicalNote: {
      en: 'Listed procedures are provisional hospital entries. Suitability, preparation, and treatment plans are determined only after an in-person doctor consultation.',
      te: 'జాబితా చేసిన విధానాలు తాత్కాలిక సమాచారం మాత్రమే. చికిత్సా అర్హత వైద్య పరీక్ష తర్వాతే నిర్ణయించబడుతుంది.',
    },
  },
  facilities: {
    eyebrow: {
      en: 'HOSPITAL FACILITIES',
      te: 'ఆసుపత్రి సౌకర్యాలు',
    },
    heading: {
      en: 'Care and support under one roof.',
      te: 'ఒకే ప్రాంగణంలో సంరక్షణ మరియు సహాయం.',
    },
    subtitle: {
      en: 'Inpatient beds, intensive care monitoring, on-campus pharmacy dispensing, X-ray imaging, and reception & emergency contact guidance.',
      te: 'ఇన్‌పేషెంట్ పడకలు, ఐసీయూ పర్యవేక్షణ, ఫార్మసీ, ఎక్స్-రే మరియు ఆసుపత్రి సహాయక వివరాలు.',
    },
  },
  booking: {
    eyebrow: {
      en: 'PLAN YOUR VISIT',
      te: 'మీ సందర్శన ప్రణాళిక',
    },
    heading: {
      en: 'Your next consultation starts here.',
      te: 'మీ తదుపరి వైద్య సంప్రదింపు ఇక్కడి నుండి మొదలవుతుంది.',
    },
    subtitle: {
      en: 'Choose a medical speciality and your preferred consultation session. Our reception team can help confirm the appropriate appointment.',
      te: 'వైద్య విభాగం మరియు మీకు అనుకూలమైన సమయాన్ని ఎంచుకోండి. మా రిసెప్షన్ బృందం అపాయింట్‌మెంట్ నిర్ధారణకు సహాయం చేస్తుంది.',
    },
  },
  experiences: {
    eyebrow: {
      en: 'PATIENT EXPERIENCES',
      te: 'రోగుల అనుభవాలు',
    },
    heading: {
      en: 'Experiences shared by our patients.',
      te: 'మా రోగులు పంచుకున్న అనుభవాలు.',
    },
    pendingPermissionNote: {
      en: 'Individual patient review excerpts are held pending formal publication permission and verification. Supplied Google listing figures remain provisional and are not connected as a live feed.',
      te: 'రోగుల అనుభవ వ్యాఖ్యలు అధికారిక ప్రచురణ అనుమతి మరియు ధృవీకరణ దశలో ఉన్నాయి. చూపిన రేటింగ్ గణాంకాలు తాత్కాలిక సమాచారం మాత్రమే.',
    },
  },
  support: {
    eyebrow: {
      en: 'PATIENT SUPPORT',
      te: 'రోగుల సహాయ సేవలు',
    },
    heading: {
      en: 'Need help planning your hospital visit?',
      te: 'మీ ఆసుపత్రి సందర్శన ప్రణాళికలో సహాయం కావాలా?',
    },
    subtitle: {
      en: 'For questions about hospital admission, billing or insurance documentation, speak to our reception team before your visit.',
      te: 'ఆసుపత్రి అడ్మిషన్, బిల్లింగ్ లేదా ఇన్సూరెన్స్ పత్రాల సందేహాల కోసం మీ సందర్శనకు ముందుగా మా రిసెప్షన్ బృందంతో మాట్లాడండి.',
    },
  },
  healthInfo: {
    eyebrow: {
      en: 'PATIENT VISIT GUIDANCE',
      te: 'ఆరోగ్య & సందర్శన మార్గదర్శకాలు',
    },
    heading: {
      en: 'Information for everyday health.',
      te: 'రోజువారీ ఆరోగ్యం & సందర్శన సమాచారం.',
    },
    subtitle: {
      en: 'Practical steps to prepare for your outpatient consultation while clinician-reviewed health library articles are being finalised.',
      te: 'వైద్యుల పర్యవేక్షణలో ఆరోగ్య వ్యాసాలు సిద్ధమవుతున్న ఈ సమయంలో మీ ఓపీడీ సందర్శనకు ఉపయోగపడే సూచనలు.',
    },
  },
  faq: {
    eyebrow: {
      en: 'FREQUENTLY ASKED QUESTIONS',
      te: 'తరచుగా అడిగే ప్రశ్నలు',
    },
    heading: {
      en: 'Before your visit.',
      te: 'మీ సందర్శనకు ముందు తెలుసుకోవలసినవి.',
    },
    subtitle: {
      en: 'Clear answers based on currently supplied Elite Hospital, Tirupati information.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ గురించి తరచుగా అడిగే ప్రశ్నలకు స్పష్టమైన సమాధానాలు.',
    },
  },
  location: {
    eyebrow: {
      en: 'HOSPITAL LOCATION',
      te: 'ఆసుపత్రి చిరునామా',
    },
    heading: {
      en: 'Visit Elite Hospital in Tirupati.',
      te: 'తిరుపతిలోని ఎలైట్ హాస్పిటల్‌ను సందర్శించండి.',
    },
  },
  finalCta: {
    heading: {
      en: 'Let us help you plan your visit.',
      te: 'మీ సందర్శనను ప్రణాళిక చేయడంలో మాకు సహాయం చేయనివ్వండి.',
    },
    subtitle: {
      en: 'Speak to our reception team for consultation information, hospital timings and assistance with your next appointment.',
      te: 'వైద్య సంప్రదింపుల సమాచారం, ఆసుపత్రి వేళలు మరియు మీ తదుపరి అపాయింట్‌మెంట్ సహాయం కోసం మా రిసెప్షన్ బృందంతో మాట్లాడండి.',
    },
  },
} as const;

export const HOMEPAGE_PATIENT_VISIT_TIPS: ReadonlyArray<{
  id: string;
  title: LocalizedText;
  detail: LocalizedText;
}> = [
  {
    id: 'tip-records',
    title: {
      en: 'What to carry when visiting the hospital',
      te: 'ఆసుపత్రికి వచ్చేటప్పుడు తీసుకురావలసినవి',
    },
    detail: {
      en: 'Bring any previous doctor notes, current medicine lists, or recent X-ray and laboratory reports if relevant to your consultation.',
      te: 'మీరు ప్రస్తుతం వాడుతున్న మందుల వివరాలు, పాత వైద్య చీటీలు మరియు సంబంధిత పరీక్ష నివేదికలను తీసుకురండి.',
    },
  },
  {
    id: 'tip-opd-check',
    title: {
      en: 'Confirm consultant timings before travel',
      te: 'ప్రయాణానికి ముందు ఓపీడీ వేళలు నిర్ధారించుకోండి',
    },
    detail: {
      en: `General OPD operates Monday to Saturday (9:30 AM – 1:30 PM and 4:00 PM – 7:30 PM, provisional). Calling ${HOSPITAL_CONFIG.contact.primaryDisplay} helps confirm specialist availability on the day of your visit.`,
      te: `సాధారణ ఓపీడీ సోమవారం నుండి శనివారం వరకు నడుస్తుంది. సందర్శన రోజున నిపుణుల అందుబాటు కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
    },
  },
  {
    id: 'tip-questions',
    title: {
      en: 'Questions to ask during your specialist consultation',
      te: 'వైద్య సంప్రదింపులో అడగవలసిన ముఖ్య ప్రశ్నలు',
    },
    detail: {
      en: 'Note down how long symptoms have lasted, follow-up timelines, and any mobility or dietary clarifications needed for recovery.',
      te: 'మీ లక్షణాలు ఎప్పటి నుండి ఉన్నాయో, తదుపరి ఫాలో-అప్ వివరాలు మరియు జాగ్రత్తల గురించి వైద్యుడిని స్పష్టంగా అడగండి.',
    },
  },
];

export const HOMEPAGE_FAQS: ReadonlyArray<HomepageFaqItem> = [
  {
    id: 'faq-location',
    question: {
      en: 'Where is Elite Hospital located?',
      te: 'ఎలైట్ హాస్పిటల్ ఎక్కడ ఉంది?',
    },
    answer: {
      en: `Elite Hospital is located at ${HOSPITAL_CONFIG.address.formatted.en} Address verification status is currently provisional pending formal management confirmation.`,
      te: `ఎలైట్ హాస్పిటల్ ${HOSPITAL_CONFIG.address.formatted.te} వద్ద ఉంది.`,
    },
  },
  {
    id: 'faq-consultation',
    question: {
      en: 'How can I request a doctor consultation?',
      te: 'వైద్య సంప్రదింపు కోసం అపాయింట్‌మెంట్ ఎలా పొందాలి?',
    },
    answer: {
      en: `You can submit a consultation request online through our Request an Appointment page, or arrange a visit directly by calling our reception desk at ${HOSPITAL_CONFIG.contact.primaryDisplay} (${HOSPITAL_CONFIG.contact.internationalDisplay}). Final slot confirmation is handled by hospital reception.`,
      te: `మీరు మా అపాయింట్‌మెంట్ అభ్యర్థన పేజీ ద్వారా ఆన్‌లైన్‌లో సంప్రదింపు అభ్యర్థనను పంపవచ్చు లేదా ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌కు కాల్ చేసి సంప్రదింపును ఏర్పాటు చేసుకోవచ్చు.`,
    },
  },
  {
    id: 'faq-opd-timings',
    question: {
      en: 'What are the general OPD timings?',
      te: 'సాధారణ ఓపీడీ వేళలు ఏమిటి?',
    },
    answer: {
      en: 'Supplied general OPD timings are Monday to Saturday: Morning 9:30 AM – 1:30 PM and Evening 4:00 PM – 7:30 PM (IST, provisional). Individual consultant availability varies by department.',
      te: 'సోమవారం నుండి శనివారం వరకు: ఉదయం 9:30 – 1:30 మరియు సాయంత్రం 4:00 – 7:30 (తాత్కాలిక సమాచారం). వైద్యుల వ్యక్తిగత వేళలు విభాగాన్ని బట్టి మారవచ్చు.',
    },
  },
  {
    id: 'faq-emergency',
    question: {
      en: 'What should I do for emergency assistance?',
      te: 'అత్యవసర సహాయం కోసం ఏమి చేయాలి?',
    },
    answer: {
      en: `For a life-threatening emergency, dial India’s national emergency number ${HOSPITAL_CONFIG.contact.nationalEmergencyNumber} immediately or seek immediate emergency care. ${HOSPITAL_CONFIG.contact.primaryDisplay} is Elite Hospital’s general hospital contact; dedicated 24-hour emergency department hours have not been separately confirmed.`,
      te: `ప్రాణాపాయ అత్యవసర పరిస్థితుల్లో వెంటనే భారత జాతీయ అత్యవసర నంబర్ ${HOSPITAL_CONFIG.contact.nationalEmergencyNumber} కు కాల్ చేయండి. ${HOSPITAL_CONFIG.contact.primaryDisplay} సాధారణ ఆసుపత్రి ఫోన్ నంబర్ మాత్రమే.`,
    },
  },
  {
    id: 'faq-specialities',
    question: {
      en: 'What medical specialities are listed at Elite Hospital?',
      te: 'ఎలైట్ హాస్పిటల్ లో ఏ వైద్య విభాగాలు ఉన్నాయి?',
    },
    answer: {
      en: `The eight supplied specialities are: ${SPECIALITIES_REGISTRY.map((s) => s.name.en).join(', ')}. Pharmacy and X-ray support services are also listed.`,
      te: `జాబితా చేయబడిన ఎనిమిది విభాగాలు: ${SPECIALITIES_REGISTRY.map((s) => s.name.te).join(', ')}. ఫార్మసీ మరియు ఎక్స్-రే సేవలు కూడా ఉన్నాయి.`,
    },
  },
  {
    id: 'faq-consultant-availability',
    question: {
      en: "How can I check a consultant's availability?",
      te: 'నిర్దిష్ట వైద్యుల అందుబాటును ఎలా తెలుసుకోవాలి?',
    },
    answer: {
      en: `Verified consultant profiles and OPD schedules are listed on our Doctors page as they are confirmed by hospital management. You can also call ${HOSPITAL_CONFIG.contact.primaryDisplay} so reception can confirm today’s OPD schedule.`,
      te: `ధృవీకరించబడిన వైద్యుల వివరాలు మరియు ఓపీడీ వేళలు మా వైద్యుల పేజీలో అందుబాటులో ఉంటాయి. ఈరోజు ఓపీడీ సమాచారం కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌కు కూడా కాల్ చేయవచ్చు.`,
    },
  },
  {
    id: 'faq-insurance',
    question: {
      en: 'Who should I contact for insurance-related questions?',
      te: 'ఇన్సూరెన్స్ మరియు బిల్లింగ్ సందేహాల కోసం ఎవరిని సంప్రదించాలి?',
    },
    answer: {
      en: `Please contact Elite Hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} prior to admission for confirmed billing and insurance panel guidance.`,
      te: `ఇన్సూరెన్స్ మరియు బిల్లింగ్ వివరాల కోసం ఆసుపత్రిలో చేరే ముందు ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌ను సంప్రదించండి.`,
    },
  },
  {
    id: 'faq-online-consultation',
    question: {
      en: 'Are online consultations available?',
      te: 'ఆన్‌లైన్ వైద్య సంప్రదింపులు అందుబాటులో ఉన్నాయా?',
    },
    answer: {
      en: `Online tele-consultation availability has not yet been confirmed for public booking. Please enquire with hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} regarding whether your department offers remote follow-up.`,
      te: `ఆన్‌లైన్ సంప్రదింపుల సౌకర్యం ఇంకా ధృవీకరించబడలేదు. వివరాల కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌ను అడగండి.`,
    },
  },
];
