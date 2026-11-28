import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { CentralFaqRecord, FaqCategorySlug } from '@/types/public-pages';
import type { LocalizedText } from '@/types/i18n';

export const FAQ_CATEGORIES: ReadonlyArray<{
  slug: FaqCategorySlug;
  label: LocalizedText;
}> = [
  {
    slug: 'general-hospital',
    label: { en: 'General Hospital Information', te: 'సాధారణ ఆసుపత్రి సమాచారం' },
  },
  {
    slug: 'consultations-appointments',
    label: { en: 'Consultations & Appointments', te: 'వైద్య సంప్రదింపులు & అపాయింట్‌మెంట్‌లు' },
  },
  {
    slug: 'doctors-specialities',
    label: { en: 'Doctors & Medical Specialities', te: 'వైద్యులు & వైద్య విభాగాలు' },
  },
  {
    slug: 'hospital-facilities',
    label: { en: 'Hospital Facilities', te: 'ఆసుపత్రి సౌకర్యాలు' },
  },
  {
    slug: 'admission-discharge',
    label: { en: 'Admission & Discharge', te: 'అడ్మిషన్ & డిశ్చార్జ్' },
  },
  {
    slug: 'insurance-billing',
    label: { en: 'Insurance & Billing', te: 'ఇన్సూరెన్స్ & బిల్లింగ్' },
  },
  {
    slug: 'health-checkups',
    label: { en: 'Health Checkups', te: 'ఆరోగ్య పరీక్షలు' },
  },
  {
    slug: 'online-consultation',
    label: { en: 'Online Consultation Enquiries', te: 'ఆన్‌లైన్ వైద్య సంప్రదింపులు' },
  },
  {
    slug: 'emergency-assistance',
    label: { en: 'Emergency Assistance', te: 'అత్యవసర సహాయం' },
  },
  {
    slug: 'website-privacy',
    label: { en: 'Website & Privacy', te: 'వెబ్‌సైట్ & గోప్యతా విధానం' },
  },
];

/**
 * Central Single Source of Truth for verified/supplied FAQs across all 10 hospital domains.
 */
export const CENTRAL_FAQ_REPOSITORY: ReadonlyArray<CentralFaqRecord> = [
  {
    id: 'faq-location-central',
    order: 1,
    category: 'general-hospital',
    relatedPagePath: '/contact',
    question: {
      en: 'Where is Elite Hospital located?',
      te: 'ఎలైట్ హాస్పిటల్ ఎక్కడ ఉంది?',
    },
    answer: {
      en: `Elite Hospital is located at ${HOSPITAL_CONFIG.address.formatted.en} Reception enquiries are answered at ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
      te: `ఎలైట్ హాస్పిటల్ ${HOSPITAL_CONFIG.address.formatted.te} వద్ద ఉంది. వివరాలకు ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
    },
    sourceReference: 'HOSPITAL_CONFIG.address',
    verificationStatus: 'provisional',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
  {
    id: 'faq-opd-timings-central',
    order: 2,
    category: 'general-hospital',
    relatedPagePath: '/patient-guide',
    question: {
      en: 'What are the general hospital OPD timings?',
      te: 'సాధారణ ఆసుపత్రి ఓపీడీ వేళలు ఏమిటి?',
    },
    answer: {
      en: 'General hospital OPD timings are Monday to Saturday: Morning 9:30 AM – 1:30 PM and Evening 4:00 PM – 7:30 PM (IST, provisional). Individual consultant timings vary.',
      te: 'సాధారణ ఓపీడీ వేళలు సోమవారం నుండి శనివారం వరకు: ఉదయం 9:30 – 1:30 మరియు సాయంత్రం 4:00 – 7:30 (IST, తాత్కాలిక సమాచారం). వైద్యుల వ్యక్తిగత వేళలు మారవచ్చు.',
    },
    sourceReference: 'HOSPITAL_CONFIG.opdSchedule',
    verificationStatus: 'provisional',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
  {
    id: 'faq-book-consult-central',
    order: 3,
    category: 'consultations-appointments',
    relatedPagePath: '/patient-guide',
    question: {
      en: 'How can I request a doctor consultation?',
      te: 'వైద్య సంప్రదింపు కోసం అపాయింట్‌మెంట్ ఎలా అభ్యర్థించాలి?',
    },
    answer: {
      en: `Self-service online appointment submission opens in an upcoming phase. Please call reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} Monday to Saturday to enquire about doctor timings and arrange a visit.`,
      te: `ఆన్‌లైన్ అపాయింట్‌మెంట్ బుకింగ్ త్వరలో ప్రారంభమవుతుంది. ప్రస్తుతం సంప్రదింపు కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్‌కు కాల్ చేయండి.`,
    },
    sourceReference: 'Patient booking rollout plan',
    verificationStatus: 'provisional',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
  {
    id: 'faq-what-to-carry-central',
    order: 4,
    category: 'consultations-appointments',
    relatedPagePath: '/patient-guide',
    question: {
      en: 'What documents should I bring to my consultation?',
      te: 'వైద్య సంప్రదింపుకు వచ్చేటప్పుడు ఏ పత్రాలు తీసుకురావాలి?',
    },
    answer: {
      en: 'Carry relevant previous medical records, current medicine prescriptions, and any existing diagnostic reports you already hold.',
      te: 'మునుపటి వైద్య నివేదికలు, ప్రస్తుతం వాడుతున్న మందుల చీటీలు మరియు మీ వద్ద ఉన్న పరీక్ష పత్రాలను తీసుకురండి.',
    },
    sourceReference: 'PATIENT_VISIT_CHECKLIST_ITEMS',
    verificationStatus: 'provisional',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
  {
    id: 'faq-specialities-list-central',
    order: 5,
    category: 'doctors-specialities',
    relatedPagePath: '/specialities',
    question: {
      en: 'Which medical specialities are listed at Elite Hospital?',
      te: 'ఎలైట్ హాస్పిటల్ లో ఏ వైద్య విభాగాలు జాబితా చేయబడ్డాయి?',
    },
    answer: {
      en: 'The eight listed specialities are Orthopaedics, Gynaecology and Obstetrics, General Medicine, Dermatology, Endocrinology, Physiotherapy, Psychiatry, and Rheumatology.',
      te: 'ఎముకలు మరియు కీళ్ల వైద్యం, స్త్రీ మరియు ప్రసూతి వైద్యం, జనరల్ మెడిసిన్, చర్మ వైద్యం, హార్మోన్ల వైద్యం, ఫిజియోథెరపీ, మానసిక వైద్యం మరియు కీళ్ల వాపు వైద్యం.',
    },
    sourceReference: 'SPECIALITIES_REGISTRY',
    verificationStatus: 'provisional',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
  {
    id: 'faq-consultant-schedules-central',
    order: 6,
    category: 'doctors-specialities',
    relatedPagePath: '/doctors',
    question: {
      en: 'How do I verify an individual consultant’s OPD availability?',
      te: 'వ్యక్తిగత వైద్య నిపుణుల ఓపీడీ వేళలను ఎలా నిర్ధారించుకోవాలి?',
    },
    answer: {
      en: `Individual consultant schedules vary and are awaiting management publication sign-off. Call ${HOSPITAL_CONFIG.contact.primaryDisplay} to confirm availability before travelling.`,
      te: `ప్రతి వైద్య నిపుణుడి అందుబాటు వేళలు మారవచ్చు. ప్రయాణానికి ముందు ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్‌కు కాల్ చేసి నిర్ధారించుకోండి.`,
    },
    sourceReference: 'CONSULTANT_CONTENT_REPOSITORY',
    verificationStatus: 'provisional',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
  {
    id: 'faq-facilities-services-central',
    order: 7,
    category: 'hospital-facilities',
    relatedPagePath: '/facilities',
    question: {
      en: 'Are Pharmacy and X-ray services listed on campus?',
      te: 'ఆసుపత్రి ప్రాంగణంలో ఫార్మసీ మరియు ఎక్స్-రే సేవలు ఉన్నాయా?',
    },
    answer: {
      en: `Yes, Pharmacy and X-ray are listed among Elite Hospital’s facilities (provisional). Call ${HOSPITAL_CONFIG.contact.primaryDisplay} to confirm service timings.`,
      te: `అవును, ఫార్మసీ మరియు ఎక్స్-రే సేవలు ఆసుపత్రి జాబితాలో ఉన్నాయి (తాత్కాలికం). సమయాల కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
    },
    sourceReference: 'TREATMENTS_AND_SERVICES_REGISTRY',
    verificationStatus: 'provisional',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
  {
    id: 'faq-admission-beds-central',
    order: 8,
    category: 'admission-discharge',
    relatedPagePath: '/admission',
    question: {
      en: 'How do I check current inpatient or ICU bed availability?',
      te: 'ప్రస్తుత ఇన్‌పేషెంట్ లేదా ఐసీయూ పడకల లభ్యతను ఎలా తెలుసుకోవాలి?',
    },
    answer: {
      en: `Although 100 hospital beds and 10 ICU beds are listed in our capacity overview (provisional), current bed availability is not displayed live online and must be verified by calling ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
      te: `మొత్తం 100 పడకలు మరియు 10 ఐసీయూ పడకలు సామర్థ్య జాబితాలో ఉన్నప్పటికీ, ప్రస్తుత లభ్యత కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేసి నిర్ధారించుకోవాలి.`,
    },
    sourceReference: 'HOSPITAL_CONFIG.capacity',
    verificationStatus: 'provisional',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
  {
    id: 'faq-insurance-central',
    order: 9,
    category: 'insurance-billing',
    relatedPagePath: '/insurance',
    question: {
      en: 'How can I enquire about insurance, cashless, or billing charges?',
      te: 'ఆరోగ్య బీమా, క్యాష్‌లెస్ లేదా బిల్లింగ్ వివరాలను ఎలా తెలుసుకోవాలి?',
    },
    answer: {
      en: `Accepted insurance providers, TPAs, and treatment charges are not listed online. Please call reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} prior to admission for verified billing guidance.`,
      te: `ఆమోదించబడిన బీమా సంస్థలు మరియు ఛార్జీల వివరాలు ఆన్‌లైన్‌లో జాబితా చేయబడలేదు. అడ్మిషన్‌కు ముందే ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌ను సంప్రదించండి.`,
    },
    sourceReference: 'INSURANCE_PROVIDERS_REPOSITORY',
    verificationStatus: 'provisional',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
  {
    id: 'faq-health-checkups-central',
    order: 10,
    category: 'health-checkups',
    relatedPagePath: '/health-checkups',
    question: {
      en: 'Are preventive health checkup packages published online?',
      te: 'ఆరోగ్య పరీక్షల ప్యాకేజీలు వెబ్‌సైట్‌లో ఉన్నాయా?',
    },
    answer: {
      en: `Specific checkup packages have not yet been published online. Please contact ${HOSPITAL_CONFIG.contact.primaryDisplay} for current checkup information, General Medicine consultations, and charges.`,
      te: `ప్రత్యేక హెల్త్ చెకప్ ప్యాకేజీలు ఇంకా ఆన్‌లైన్‌లో ప్రచురించబడలేదు. వివరాలకు ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
    },
    sourceReference: 'HEALTH_CHECKUP_PACKAGES_REPOSITORY',
    verificationStatus: 'provisional',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
  {
    id: 'faq-online-consult-central',
    order: 11,
    category: 'online-consultation',
    relatedPagePath: '/online-consultation',
    question: {
      en: 'Are online video consultations available?',
      te: 'ఆన్‌లైన్ వీడియో వైద్య సంప్రదింపులు అందుబాటులో ఉన్నాయా?',
    },
    answer: {
      en: `Online consultations have not yet been confirmed for public scheduling. Call ${HOSPITAL_CONFIG.contact.primaryDisplay} to enquire whether your specialist offers remote follow-up.`,
      te: `ఆన్‌లైన్ సంప్రదింపులు ఇంకా అధికారికంగా ప్రారంభించబడలేదు. వివరాల కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌ను అడగండి.`,
    },
    sourceReference: 'CONSULTANT_CONTENT_REPOSITORY',
    verificationStatus: 'provisional',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
  {
    id: 'faq-emergency-central',
    order: 12,
    category: 'emergency-assistance',
    relatedPagePath: '/emergency',
    question: {
      en: 'What number should I dial in a life-threatening emergency?',
      te: 'ప్రాణాపాయ అత్యవసర పరిస్థితిలో ఏ నంబర్‌కు కాల్ చేయాలి?',
    },
    answer: {
      en: `Dial India’s national emergency number 112 immediately in life-threatening emergencies. 077998 10077 is Elite Hospital’s general hospital phone; dedicated 24-hour emergency department hours and ambulance services have not been separately confirmed.`,
      te: `ప్రాణాపాయ అత్యవసర పరిస్థితుల్లో వెంటనే 112 కు కాల్ చేయండి. 077998 10077 సాధారణ ఆసుపత్రి ఫోన్ నంబర్ మాత్రమే; ప్రత్యేక 24-గంటల అత్యవసర విభాగం లేదా అంబులెన్స్ లభ్యత విడిగా నిర్ధారించబడలేదు.`,
    },
    sourceReference: 'EMERGENCY_SERVICE_CONFIG',
    verificationStatus: 'pending_review',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
  {
    id: 'faq-privacy-central',
    order: 13,
    category: 'website-privacy',
    relatedPagePath: '/privacy-policy',
    question: {
      en: 'Should I share medical reports, symptoms, or Aadhaar numbers on website forms?',
      te: 'వెబ్‌సైట్ ఫారమ్‌లలో వైద్య నివేదికలు లేదా ఆధార్ సంఖ్యలు ఇవ్వవచ్చా?',
    },
    answer: {
      en: 'No. Public pages and search fields on this website never collect medical histories, symptoms, diagnostic reports, or Aadhaar numbers.',
      te: 'వద్దు. ఈ వెబ్‌సైట్ ఫారమ్‌లలో లేదా శోధనలో ఆధార్ సంఖ్యలు, వ్యాధి లక్షణాలు లేదా వైద్య నివేదికలను నమోదు చేయవద్దు.',
    },
    sourceReference: 'PRIVACY_POLICY_DOCUMENT',
    verificationStatus: 'provisional',
    clinicalReviewRequired: false,
    clinicalReviewApproved: false,
    publicationStatus: 'published',
    lastReviewedAt: null,
  },
];
