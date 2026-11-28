import { HOSPITAL_CONFIG } from '@/config/hospital';
import type {
  TreatmentCategoryMeta,
  TreatmentContentRecord,
  TreatmentFaqItem,
} from '@/types/treatments';

export const TREATMENT_MEDICAL_SAFETY_NOTICE = {
  en: 'This information is general and does not replace an individual consultation with a qualified medical professional. Treatment suitability, risks and recovery vary from person to person.',
  te: 'ఇది సాధారణ ఆరోగ్య సమాచారం మాత్రమే; ఇది అర్హులైన వైద్యుల వ్యక్తిగత సంప్రదింపుకు ప్రత్యామ్నాయం కాదు. చికిత్సా అర్హత, ప్రమాదాలు మరియు కోలుకునే విధానం వ్యక్తిని బట్టి మారుతాయి.',
} as const;

export const UNAVAILABLE_TREATMENT_PRICE_NOTICE = {
  en: 'Please contact the hospital for current treatment and billing information.',
  te: 'ప్రస్తుత చికిత్స మరియు బిల్లింగ్ సమాచారం కోసం దయచేసి ఆసుపత్రిని సంప్రదించండి.',
} as const;

export const TREATMENT_CATEGORIES: ReadonlyArray<TreatmentCategoryMeta> = [
  {
    slug: 'bone-joint',
    label: {
      en: 'Bone and joint procedures',
      te: 'ఎముకలు మరియు కీళ్ల చికిత్సలు',
    },
    description: {
      en: 'Navigation grouping for hip, knee, and general joint replacement enquiries.',
      te: 'తుంటి, మోకాలి మరియు కీలు మార్పిడి సంప్రదింపుల సమూహం.',
    },
  },
  {
    slug: 'womens-health',
    label: {
      en: "Women's health procedures",
      te: 'మహిళా మరియు ప్రసూతి సంరక్షణ విధానాలు',
    },
    description: {
      en: 'Obstetric consultation guidance for caesarean delivery enquiries.',
      te: 'సిజేరియన్ ప్రసవ సంప్రదింపులకు సంబంధించిన సమాచారం.',
    },
  },
  {
    slug: 'weight-related-surgery',
    label: {
      en: 'Weight-related surgical procedures',
      te: 'బరువు సంబంధిత శస్త్రచికిత్సా సంప్రదింపులు',
    },
    description: {
      en: 'Educational guidance on bariatric surgery consultation and assessment.',
      te: 'బేరియాట్రిక్ శస్త్రచికిత్స సంప్రదింపుల సాధారణ సమాచారం.',
    },
  },
  {
    slug: 'reconstructive',
    label: {
      en: 'Reconstructive procedures',
      te: 'పునర్నిర్మాణ శస్త్రచికిత్సా విధానాలు',
    },
    description: {
      en: 'Educational information on plastic surgery and skin grafting enquiries.',
      te: 'ప్లాస్టిక్ సర్జరీ మరియు చర్మ మార్పిడి సంప్రదింపు సమాచారం.',
    },
  },
  {
    slug: 'rehabilitation',
    label: {
      en: 'Physical rehabilitation',
      te: 'భౌతిక పునరుద్ధరణ మరియు ఫిజియోథెరపీ',
    },
    description: {
      en: 'Guided physical therapy and movement recovery support.',
      te: 'కదలికల పునరుద్ధరణ మరియు ఫిజియోథెరపీ సంప్రదింపులు.',
    },
  },
];

export const SHARED_TREATMENT_DIRECTORY_FAQS: ReadonlyArray<TreatmentFaqItem> = [
  {
    id: 'tr-discuss',
    question: {
      en: 'How can I discuss this procedure with a consultant?',
      te: 'ఈ చికిత్సా విధానం గురించి వైద్య నిపుణులతో ఎలా చర్చించాలి?',
    },
    answer: {
      en: `You may call Elite Hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} Monday to Saturday to enquire about OPD consultation timings and request an appointment with an appropriate specialist.`,
      te: `సోమవారం నుండి శనివారం వరకు ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌కు కాల్ చేసి సంబంధిత వైద్య నిపుణుల ఓపీడీ సమయాలను తెలుసుకోవచ్చు.`,
    },
  },
  {
    id: 'tr-available',
    question: {
      en: 'Is this procedure currently available at Elite Hospital?',
      te: 'ఈ చికిత్సా విధానం ప్రస్తుతం ఎలైట్ హాస్పిటల్ లో అందుబాటులో ఉందా?',
    },
    answer: {
      en: `Procedure listings are provisional entries awaiting formal operational verification per case. Please confirm current surgical or clinical availability directly with hospital reception on ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
      te: `జాబితాలోని చికిత్సల ప్రస్తుత లభ్యతను దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్ ద్వారా నేరుగా నిర్ధారించుకోండి.`,
    },
  },
  {
    id: 'tr-cost',
    question: {
      en: 'How can I enquire about treatment costs?',
      te: 'చికిత్స ఖర్చులు మరియు బిల్లింగ్ వివరాలను ఎలా తెలుసుకోవచ్చు?',
    },
    answer: {
      en: `${UNAVAILABLE_TREATMENT_PRICE_NOTICE.en} Treatment charges depend on clinical evaluation and hospital confirmation; call ${HOSPITAL_CONFIG.contact.primaryDisplay} for billing enquiries.`,
      te: `${UNAVAILABLE_TREATMENT_PRICE_NOTICE.te} ఖర్చులు వైద్య పరీక్షపై ఆధారపడి ఉంటాయి; వివరాలకు ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
    },
  },
  {
    id: 'tr-carry',
    question: {
      en: 'What should I carry for my consultation?',
      te: 'నా సంప్రదింపుకు ఏమి తీసుకురావాలి?',
    },
    answer: {
      en: 'Carry prior clinical notes, existing prescriptions or current medication lists, relevant laboratory or X-ray reports you already hold, and questions you wish to ask the consultant.',
      te: 'మునుపటి వైద్య చీటీలు, ప్రస్తుతం వాడుతున్న మందుల జాబితా మరియు మీ వద్ద ఉన్న పరీక్ష నివేదికలను తీసుకురండి.',
    },
  },
  {
    id: 'tr-consultant-avail',
    question: {
      en: 'How can I confirm consultant availability?',
      te: 'వైద్య నిపుణుల అందుబాటు వేళలను ఎలా నిర్ధారించుకోవాలి?',
    },
    answer: {
      en: `Verified individual consultant schedules are confirmed directly by reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} Monday to Saturday (IST).`,
      te: `ప్రతి వైద్య నిపుణుడి అందుబాటు సమయాలను సోమవారం నుండి శనివారం వరకు ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్ నిర్ధారిస్తుంది.`,
    },
  },
  {
    id: 'tr-insurance',
    question: {
      en: 'Can I enquire about insurance documentation?',
      te: 'ఇన్సూరెన్స్ పత్రాల గురించి విచారించవచ్చా?',
    },
    answer: {
      en: `Yes. Before planning admission or surgery, please contact hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} to verify billing rules and applicable insurance documentation.`,
      te: `అవును. అడ్మిషన్ లేదా చికిత్స ప్రణాళికకు ముందు ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద బిల్లింగ్ మరియు ఇన్సూరెన్స్ పత్రాల వివరాలను నిర్ధారించుకోండి.`,
    },
  },
  {
    id: 'tr-request-consult',
    question: {
      en: 'How can I request a consultation?',
      te: 'నేను సంప్రదింపు కోసం అపాయింట్‌మెంట్ ఎలా అభ్యర్థించాలి?',
    },
    answer: {
      en: `General educational reading does not schedule surgery. Please call ${HOSPITAL_CONFIG.contact.primaryDisplay} to arrange an outpatient consultation first.`,
      te: `సమాచారం చదవడం ద్వారా శస్త్రచికిత్స షెడ్యూల్ కాదు. ముందుగా ఓపీడీ సంప్రదింపు కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
    },
  },
];

export const TREATMENT_CONTENT_REPOSITORY: ReadonlyArray<TreatmentContentRecord> = [
  {
    id: '2a7e5c10-9c4b-4b6b-9f1a-010000000001',
    slug: 'hip-replacement',
    order: 1,
    name: {
      en: 'Hip Replacement',
      te: 'తుంటి కీలు మార్పిడి',
    },
    alternativeTerms: {
      en: ['hip', 'hip arthroplasty', 'hip joint surgery', 'bone and joint'],
      te: ['తుంటి కీలు', 'హిప్ రీప్లేస్‌మెంట్', 'తుంటి శస్త్రచికిత్స'],
    },
    categorySlug: 'bone-joint',
    headline: {
      en: 'Understanding hip replacement.',
      te: 'తుంటి కీలు మార్పిడి గురించి అవగాహన.',
    },
    shortDescription: {
      en: 'General information about replacing worn hip joint surfaces with artificial components, subject to orthopaedic evaluation.',
      te: 'దెబ్బతిన్న తుంటి కీలు భాగాలను కృత్రిమ భాగాలతో మార్చే విధానంపై సాధారణ వైద్య సమాచారం.',
    },
    introduction: [
      {
        en: 'Hip replacement is an orthopaedic surgical procedure that replaces worn or damaged parts of the hip joint with artificial components designed to support joint movement.',
        te: 'తుంటి కీలు మార్పిడి అనేది దెబ్బతిన్న లేదా అరిగిపోయిన తుంటి కీలు భాగాలను కృత్రిమ భాగాలతో భర్తీ చేసే ఆర్థోపెడిక్ శస్త్రచికిత్స.',
      },
      {
        en: 'At Elite Hospital, Tirupati, Hip Replacement is a listed provisional entry. Determining whether surgery is suitable or necessary always starts with an in-person orthopaedic consultation.',
        te: 'ఎలైట్ హాస్పిటల్ లో ఇది తాత్కాలిక జాబితాలో ఉంది. శస్త్రచికిత్స అవసరమా లేదా అనేది వైద్య పరీక్ష తర్వాతే నిర్ధారించబడుతుంది.',
      },
    ],
    reasonsForAssessment: [
      {
        en: 'Persistent hip joint pain or stiffness that limits routine walking or standing',
        te: 'నడక లేదా దైనందిన కదలికలను పరిమితం చేసే నిరంతర తుంటి కీళ్ల నొప్పి',
      },
      {
        en: 'Joint wear discussed during prior orthopaedic or X-ray assessment',
        te: 'మునుపటి ఆర్థోపెడిక్ లేదా ఎక్స్-రే పరీక్షలలో గుర్తించిన కీలు అరుగుదల',
      },
      {
        en: 'Exploring both non-surgical support and surgical options with a consultant',
        te: 'శస్త్రచికిత్స లేకుండా మరియు శస్త్రచికిత్సతో కూడిన మార్గాలను వైద్యులతో చర్చించడం',
      },
    ],
    assessmentAndConsultation: [
      {
        en: 'An orthopaedic specialist evaluates joint range of motion, overall general health, prior medicines, and imaging such as X-rays before discussing appropriate care pathways.',
        te: 'వైద్య నిపుణులు కీళ్ల కదలిక, ఆరోగ్య పరిస్థితి మరియు ఎక్స్-రే నివేదికలను పరిశీలించి తగిన చికిత్సా ప్రణాళికను సూచిస్తారు.',
      },
    ],
    generalPreparation: [
      {
        en: 'Discuss all existing medical conditions, regular medicines, and questions with your evaluating doctor.',
        te: 'మీ ప్రస్తుత ఆరోగ్య సమస్యలు మరియు వాడుతున్న మందుల వివరాలను వైద్యునికి తెలియజేయండి.',
      },
      {
        en: 'Confirm with hospital reception and your doctor whether additional tests or clearances are needed before any planned procedure.',
        te: 'ఏదైనా ప్రక్రియకు ముందు అవసరమైన పరీక్షల వివరాలను వైద్యులు మరియు రిసెప్షన్ ద్వారా నిర్ధారించుకోండి.',
      },
    ],
    generalRecovery: [
      {
        en: 'Post-operative rehabilitation plans, such as guided physiotherapy and gradual weight-bearing, differ significantly from patient to patient and depend on individual medical assessment.',
        te: 'శస్త్రచికిత్స తర్వాత ఫిజియోథెరపీ మరియు కోలుకునే సమయం ప్రతి వ్యక్తి ఆరోగ్య పరిస్థితిని బట్టి మారుతుంది.',
      },
    ],
    generalRisksAndLimitations: [
      {
        en: 'As with major joint surgery, general considerations include infection, blood clots, stiffness, component wear, and anaesthesia-related risks. Recovery speed and comfort vary for every individual.',
        te: 'ప్రతి శస్త్రచికిత్సలో వలె ఇన్ఫెక్షన్, రక్తం గడ్డకట్టడం, బిగుతు మరియు అనస్థీషియా సంబంధిత అంశాలను వైద్యులు ముందుగా వివరిస్తారు.',
      },
    ],
    approvedHospitalServiceInfo: [
      {
        en: 'Listed Treatment Entry: Hip Replacement (provisional pending operational confirmation)',
        te: 'జాబితా చేసిన చికిత్స: తుంటి కీలు మార్పిడి (తాత్కాలిక సమాచారం)',
      },
      {
        en: 'Provisional Department Association: Orthopaedics',
        te: 'సంబంధిత విభాగం: ఎముకలు మరియు కీళ్ల వైద్యం',
      },
      {
        en: 'On-campus X-ray listing available for enquiry (provisional)',
        te: 'ప్రాంగణంలో ఎక్స్-రే విభాగ సమాచారం అందుబాటులో ఉంది (తాత్కాలికం)',
      },
    ],
    relatedSpecialitySlugs: ['orthopaedics', 'physiotherapy'],
    relatedConsultantIds: [],
    relatedTreatmentSlugs: ['knee-replacement', 'joint-replacement', 'physical-therapy'],
    priceInfo: {
      currency: 'INR',
      verificationStatus: 'unavailable',
      effectiveDate: null,
    },
    primaryImageAssetId: 'img-treat-hip-replacement',
    supportingImageAssetIds: ['img-spec-orthopaedics', 'img-treatment-rehabilitation'],
    faqs: SHARED_TREATMENT_DIRECTORY_FAQS,
    editorialVariant: 'orthopaedic_joint',
    seo: {
      title: {
        en: 'Hip Replacement Information | Elite Hospital Tirupati',
        te: 'తుంటి కీలు మార్పిడి సమాచారం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'General educational guidance on hip replacement consultations and provisional Orthopaedics care at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో తుంటి కీలు మార్పిడి సంప్రదింపుల సాధారణ సమాచారం.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general patient educational draft',
    verificationStatus: 'provisional',
    hospitalVerificationStatus: 'pending_hospital_verification',
    clinicalReviewStatus: 'pending_clinical_review',
    publicationStatus: 'published',
    reviewerReference: null,
    lastReviewedAt: null,
    createdAt: '2026-11-25T00:00:00Z',
    updatedAt: '2026-11-25T00:00:00Z',
  },
  {
    id: '2a7e5c10-9c4b-4b6b-9f1a-010000000002',
    slug: 'knee-replacement',
    order: 2,
    name: {
      en: 'Knee Replacement',
      te: 'మోకాలి కీలు మార్పిడి',
    },
    alternativeTerms: {
      en: ['knee', 'knee arthroplasty', 'knee surgery', 'bone and joint'],
      te: ['మోకాలి కీలు', 'నీ రీప్లేస్‌మెంట్', 'మోకాలి నొప్పి'],
    },
    categorySlug: 'bone-joint',
    headline: {
      en: 'Understanding knee replacement.',
      te: 'మోకాలి కీలు మార్పిడి గురించి అవగాహన.',
    },
    shortDescription: {
      en: 'Educational overview of knee joint replacement assessment, treatment alternatives, and rehabilitation discussions.',
      te: 'మోకాలి కీలు మార్పిడి, ఇతర చికిత్సా ఎంపికలు మరియు పునరుద్ధరణ అంశాలపై సాధారణ సమాచారం.',
    },
    introduction: [
      {
        en: 'Knee replacement involves resurfacing damaged bone and cartilage within the knee joint using artificial components when non-surgical care is discussed alongside surgical options.',
        te: 'మోకాలి కీలు లో దెబ్బతిన్న ఉపరితలాలను కృత్రిమ భాగాలతో మార్చే శస్త్రచికిత్స విధానం గురించి ఈ సమాచారం వివరిస్తుంది.',
      },
      {
        en: 'A qualified orthopaedic consultant assesses whether physiotherapy, medication, weight management, or surgical intervention is appropriate for an individual patient.',
        te: 'ఫిజియోథెరపీ, మందులు లేదా శస్త్రచికిత్సలలో ఏది తగినదో ఆర్థోపెడిక్ వైద్యులు వ్యక్తిగత పరీక్ష ద్వారా సూచిస్తారు.',
      },
    ],
    reasonsForAssessment: [
      {
        en: 'Long-standing knee discomfort affecting walking, climbing stairs, or standing',
        te: 'నడవడానికి లేదా మెట్లు ఎక్కడానికి ఇబ్బంది కలిగించే దీర్ఘకాలిక మోకాలి నొప్పి',
      },
      {
        en: 'Evaluating non-surgical alternatives versus surgical suitability',
        te: 'శస్త్రచికిత్స లేని చికిత్సలు మరియు శస్త్రచికిత్స అర్హతను పరిశీలించడం',
      },
    ],
    assessmentAndConsultation: [
      {
        en: 'During OPD consultation, a doctor examines knee alignment, stability, and prior X-rays to explain treatment alternatives honestly without recommending surgery before assessment.',
        te: 'ఓపీడీ సంప్రదింపులో మోకాలి స్థితి మరియు ఎక్స్-రే నివేదికలను పరిశీలించి తగిన మార్గాలను చర్చిస్తారు.',
      },
    ],
    generalPreparation: [
      {
        en: 'Review existing medications and medical history during consultation planning.',
        te: 'ప్రస్తుతం వాడుతున్న మందులు మరియు ఆరోగ్య చరిత్ర వివరాలను వైద్యులకు తెలియజేయండి.',
      },
    ],
    generalRecovery: [
      {
        en: 'Mobility recovery requires supervised physiotherapy and varies widely based on overall health and pre-surgery strength.',
        te: 'నడక మరియు కదలికల పునరుద్ధరణ వ్యక్తిగత ఆరోగ్యంపై ఆధారపడి ఉంటుంది; దీనికి నిర్దిష్ట గడువులు ఒకేలా ఉండవు.',
      },
    ],
    generalRisksAndLimitations: [
      {
        en: 'Potential surgical risks discussed before consent include infection, joint stiffness, swelling, blood clots, and anaesthetic risks.',
        te: 'ఇన్ఫెక్షన్, మోకాలి బిగుతు, వాపు మరియు అనస్థీషియా సంబంధిత ప్రమాదాలను వైద్యులు శస్త్రచికిత్సకు ముందే వివరిస్తారు.',
      },
    ],
    approvedHospitalServiceInfo: [
      {
        en: 'Listed Treatment Entry: Knee Replacement (provisional pending confirmation)',
        te: 'జాబితా చేసిన చికిత్స: మోకాలి కీలు మార్పిడి (తాత్కాలిక సమాచారం)',
      },
      {
        en: 'Provisional Department Association: Orthopaedics',
        te: 'సంబంధిత విభాగం: ఎముకలు మరియు కీళ్ల వైద్యం',
      },
    ],
    relatedSpecialitySlugs: ['orthopaedics', 'physiotherapy'],
    relatedConsultantIds: [],
    relatedTreatmentSlugs: ['hip-replacement', 'joint-replacement', 'physical-therapy'],
    priceInfo: {
      currency: 'INR',
      verificationStatus: 'unavailable',
      effectiveDate: null,
    },
    primaryImageAssetId: 'img-treat-knee-replacement',
    supportingImageAssetIds: ['img-spec-orthopaedics', 'img-spec-physiotherapy-support'],
    faqs: SHARED_TREATMENT_DIRECTORY_FAQS,
    editorialVariant: 'orthopaedic_joint',
    seo: {
      title: {
        en: 'Knee Replacement Information | Elite Hospital Tirupati',
        te: 'మోకాలి కీలు మార్పిడి సమాచారం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'General educational information about knee replacement consultations and provisional Orthopaedics care at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో మోకాలి కీలు మార్పిడి సంప్రదింపుల సాధారణ సమాచారం.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general patient educational draft',
    verificationStatus: 'provisional',
    hospitalVerificationStatus: 'pending_hospital_verification',
    clinicalReviewStatus: 'pending_clinical_review',
    publicationStatus: 'published',
    reviewerReference: null,
    lastReviewedAt: null,
    createdAt: '2026-11-25T00:00:00Z',
    updatedAt: '2026-11-25T00:00:00Z',
  },
  {
    id: '2a7e5c10-9c4b-4b6b-9f1a-010000000003',
    slug: 'joint-replacement',
    order: 3,
    name: {
      en: 'Joint Replacement',
      te: 'కీలు మార్పిడి',
    },
    alternativeTerms: {
      en: ['joint', 'arthroplasty', 'joint consultation', 'orthopaedics'],
      te: ['కీళ్లు', 'కీలు మార్పిడి', 'జాయింట్ రీప్లేస్‌మెంట్'],
    },
    categorySlug: 'bone-joint',
    headline: {
      en: 'Joint replacement: information for your consultation.',
      te: 'కీలు మార్పిడి: మీ వైద్య సంప్రదింపుకు ఉపయోగపడే సమాచారం.',
    },
    shortDescription: {
      en: 'Overview of general joint replacement assessment, suitability discussions, and questions for your orthopaedic consultation.',
      te: 'కీలు మార్పిడి అవసరాన్ని అంచనా వేసే వైద్య సంప్రదింపు మరియు ప్రశ్నలపై సాధారణ మార్గదర్శి.',
    },
    introduction: [
      {
        en: 'Joint replacement refers broadly to surgical care in which damaged surfaces of a specific listed joint—such as the hip or knee—are replaced after thorough clinical evaluation.',
        te: 'కీలు మార్పిడి అనేది తుంటి లేదా మోకాలి వంటి నిర్దిష్ట కీళ్లలో దెబ్బతిన్న భాగాలను వైద్య పరీక్ష అనంతరం మార్చే శస్త్రచికిత్స.',
      },
      {
        en: 'Specific listed procedures at Elite Hospital must always be confirmed directly with your consultant and hospital reception; not every body joint is listed as a replacement service.',
        te: 'ఏయే కీళ్లకు సంబంధించిన చికిత్సలు ఆసుపత్రిలో అందుబాటులో ఉన్నాయో రిసెప్షన్ మరియు వైద్యుల ద్వారా తప్పనిసరిగా నిర్ధారించుకోవాలి.',
      },
    ],
    reasonsForAssessment: [
      {
        en: 'Seeking a general orthopaedic opinion on severe joint discomfort or mobility decline',
        te: 'తీవ్రమైన కీళ్ల నొప్పులు లేదా కదలికల తగ్గుదలపై ఆర్థోపెడిక్ వైద్యుల సలహా కోరడం',
      },
      {
        en: 'Clarifying whether conservative therapies or Hip/Knee Replacement discussions apply',
        te: 'మందులు/ఫిజియోథెరపీ లేదా తుంటి/మోకాలి మార్పిడిలో ఏది అవసరమో తెలుసుకోవడం',
      },
    ],
    assessmentAndConsultation: [
      {
        en: 'Preparing written questions on diagnostic steps, anaesthesia fitness, and rehabilitation planning makes an initial OPD visit more structured and clear.',
        te: 'పరీక్షలు, అనస్థీషియా అనుకూలత మరియు అనంతర ఫిజియోథెరపీ గురించి వైద్యుడిని అడగవలసిన ప్రశ్నలను రాసుకోవడం ఉపయోగపడుతుంది.',
      },
    ],
    generalPreparation: [
      {
        en: 'Bring all prior imaging films, discharge summaries, and regular prescriptions.',
        te: 'మీ వద్ద ఉన్న పాత ఎక్స్-రేలు, మందుల చీటీలు మరియు నివేదికలను తీసుకురండి.',
      },
    ],
    generalRecovery: [
      {
        en: 'Follow-up schedules and physical therapy intensity depend on the specific joint evaluated and individual health status.',
        te: 'కోలుకునే ప్రక్రియ మరియు ఫిజియోథెరపీ అవసరం పరీక్షించిన కీలు మరియు వ్యక్తిగత ఆరోగ్యంపై ఆధారపడి ఉంటాయి.',
      },
    ],
    generalRisksAndLimitations: [
      {
        en: 'Suitability depends on overall medical fitness and bone quality; surgical procedures carry inherent risks discussed privately during informed consent.',
        te: 'శస్త్రచికిత్స అర్హత మీ మొత్తం ఆరోగ్య స్థితిపై ఆధారపడి ఉంటుంది; ప్రమాదాలను వైద్యులు వివరంగా తెలియజేస్తారు.',
      },
    ],
    approvedHospitalServiceInfo: [
      {
        en: 'Listed Treatment Entry: Joint Replacement (provisional)',
        te: 'జాబితా చేసిన చికిత్స: కీలు మార్పిడి (తాత్కాలిక సమాచారం)',
      },
      {
        en: 'Linked provisional listings: Orthopaedics, Hip Replacement, Knee Replacement',
        te: 'సంబంధిత జాబితా: ఆర్థోపెడిక్స్, తుంటి కీలు మార్పిడి, మోకాలి కీలు మార్పిడి',
      },
    ],
    relatedSpecialitySlugs: ['orthopaedics', 'physiotherapy'],
    relatedConsultantIds: [],
    relatedTreatmentSlugs: ['hip-replacement', 'knee-replacement', 'physical-therapy'],
    priceInfo: {
      currency: 'INR',
      verificationStatus: 'unavailable',
      effectiveDate: null,
    },
    primaryImageAssetId: 'img-treatment-joint-care',
    supportingImageAssetIds: ['img-spec-orthopaedics'],
    faqs: SHARED_TREATMENT_DIRECTORY_FAQS,
    editorialVariant: 'orthopaedic_joint',
    seo: {
      title: {
        en: 'Joint Replacement Consultation | Elite Hospital Tirupati',
        te: 'కీలు మార్పిడి సమాచారం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'Consultation guidance covering joint replacement evaluation, related Orthopaedics listings, and rehabilitation planning at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో కీలు మార్పిడి సంప్రదింపు మరియు ఆర్థోపెడిక్స్ సమాచారం.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general patient educational draft',
    verificationStatus: 'provisional',
    hospitalVerificationStatus: 'pending_hospital_verification',
    clinicalReviewStatus: 'pending_clinical_review',
    publicationStatus: 'published',
    reviewerReference: null,
    lastReviewedAt: null,
    createdAt: '2026-11-25T00:00:00Z',
    updatedAt: '2026-11-25T00:00:00Z',
  },
  {
    id: '2a7e5c10-9c4b-4b6b-9f1a-010000000004',
    slug: 'bariatric-surgery',
    order: 4,
    name: {
      en: 'Bariatric Surgery',
      te: 'అధిక బరువు తగ్గించేందుకు చేసే శస్త్రచికిత్స',
    },
    alternativeTerms: {
      en: ['bariatric', 'metabolic surgery', 'weight surgery', 'weight-related surgical'],
      te: ['బేరియాట్రిక్ సర్జరీ', 'అధిక బరువు శస్త్రచికిత్స'],
    },
    categorySlug: 'weight-related-surgery',
    headline: {
      en: 'Understanding bariatric surgery.',
      te: 'అధిక బరువు తగ్గించే శస్త్రచికిత్స గురించి అవగాహన.',
    },
    shortDescription: {
      en: 'Respectful, clinically neutral educational information on metabolic/bariatric surgical consultation and assessment.',
      te: 'బేరియాట్రిక్ మరియు జీవక్రియ శస్త్రచికిత్స సంప్రదింపుల గురించి గౌరవప్రదమైన సాధారణ సమాచారం.',
    },
    introduction: [
      {
        en: 'Bariatric surgery encompasses medical and surgical approaches evaluated when obesity or weight-related metabolic health concerns are discussed alongside lifestyle, nutritional, and medical therapies.',
        te: 'అధిక బరువు మరియు సంబంధిత జీవక్రియ ఆరోగ్య సమస్యల నిర్వహణలో భాగంగా బేరియాట్రిక్ శస్త్రచికిత్స ఎంపికలను వైద్య నిపుణులు పరిశీలిస్తారు.',
      },
      {
        en: 'Bariatric Surgery is currently listed provisionally at Elite Hospital with no pre-assigned department relationship until hospital leadership confirms specialist availability and scope.',
        te: 'ఎలైట్ హాస్పిటల్ లో ఈ అంశం తాత్కాలిక జాబితాలో ఉంది; సంబంధిత విభాగ వివరాలను ఆసుపత్రి యాజమాన్యం ధృవీకరించవలసి ఉంది.',
      },
    ],
    reasonsForAssessment: [
      {
        en: 'Understanding medical evaluation criteria before considering surgical weight support',
        te: 'బరువు నిర్వహణ శస్త్రచికిత్సకు ముందు వైద్య మూల్యాంకన అంశాలను తెలుసుకోవడం',
      },
      {
        en: 'Discussing multidisciplinary medical, nutritional, and health history evaluation',
        te: 'వైద్య, పోషకాహార మరియు ఆరోగ్య చరిత్ర పరిశీలనపై సంప్రదించడం',
      },
    ],
    assessmentAndConsultation: [
      {
        en: 'Clinical suitability requires comprehensive individual assessment by qualified medical professionals, including evaluation of underlying health conditions and long-term commitment to medical follow-up.',
        te: 'అర్హత మరియు భద్రతను అర్హులైన వైద్యులు వ్యక్తిగత ఆరోగ్య చరిత్రను పరిశీలించిన తర్వాతే నిర్ధారిస్తారు.',
      },
    ],
    generalPreparation: [
      {
        en: 'Do not begin crash diets or stop current medicines prior to consultation; bring existing laboratory or medical records for evaluation.',
        te: 'సంప్రదింపుకు ముందు వైద్యుల సూచన లేకుండా ఆహారపు అలవాట్లు లేదా మందులను మార్చుకోకండి.',
      },
    ],
    generalRecovery: [
      {
        en: 'Long-term nutritional monitoring and regular medical follow-up form an essential ongoing aspect discussed prior to any procedure. Outcomes vary widely between individuals.',
        te: 'దీర్ఘకాలిక పోషకాహార పర్యవేక్షణ మరియు క్రమం తప్పని వైద్య ఫాలో-అప్ చాలా ముఖ్యమైన అంశాలు.',
      },
    ],
    generalRisksAndLimitations: [
      {
        en: 'Surgical procedures carry general risks including nutritional deficiencies, gastrointestinal discomfort, infection, and anaesthetic considerations. Specific weight or metabolic outcomes are never guaranteed.',
        te: 'పోషక లోపాలు, ఇన్ఫెక్షన్ మరియు అనస్థీషియా సంబంధిత ప్రమాదాలు ఉండవచ్చు; బరువు తగ్గుదల ఫలితాలు వ్యక్తిని బట్టి మారుతాయి.',
      },
    ],
    approvedHospitalServiceInfo: [
      {
        en: 'Listed Treatment Entry: Bariatric Surgery (provisional — confirm specialist availability with reception)',
        te: 'జాబితా చేసిన అంశం: అధిక బరువు తగ్గించేందుకు చేసే శస్త్రచికిత్స (తాత్కాలికం)',
      },
    ],
    relatedSpecialitySlugs: [],
    relatedConsultantIds: [],
    relatedTreatmentSlugs: ['joint-replacement'],
    priceInfo: {
      currency: 'INR',
      verificationStatus: 'unavailable',
      effectiveDate: null,
    },
    primaryImageAssetId: 'img-treat-bariatric-surgery',
    supportingImageAssetIds: ['img-spec-endocrinology', 'img-health-checkup-screening'],
    faqs: SHARED_TREATMENT_DIRECTORY_FAQS,
    editorialVariant: 'metabolic_surgical',
    seo: {
      title: {
        en: 'Bariatric Surgery Consultation Info | Elite Hospital Tirupati',
        te: 'బేరియాట్రిక్ సర్జరీ సమాచారం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'General, respectful educational guidance on bariatric surgery consultation and assessment at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో బేరియాట్రిక్ శస్త్రచికిత్స సంప్రదింపుల సాధారణ సమాచారం.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general patient educational draft',
    verificationStatus: 'provisional',
    hospitalVerificationStatus: 'pending_hospital_verification',
    clinicalReviewStatus: 'pending_clinical_review',
    publicationStatus: 'published',
    reviewerReference: null,
    lastReviewedAt: null,
    createdAt: '2026-11-25T00:00:00Z',
    updatedAt: '2026-11-25T00:00:00Z',
  },
  {
    id: '2a7e5c10-9c4b-4b6b-9f1a-010000000005',
    slug: 'caesarean-delivery',
    order: 5,
    name: {
      en: 'Caesarean Delivery',
      te: 'సిజేరియన్ ప్రసవం',
    },
    alternativeTerms: {
      en: ['c-section', 'caesarean', 'maternity', 'obstetrics', "women's health"],
      te: ['సిజేరియన్', 'ప్రసవం', 'స్త్రీ మరియు ప్రసూతి'],
    },
    categorySlug: 'womens-health',
    headline: {
      en: 'Understanding caesarean delivery.',
      te: 'సిజేరియన్ ప్రసవం గురించి అవగాహన.',
    },
    shortDescription: {
      en: 'General educational information about caesarean childbirth consultations, obstetric evaluation, and recovery.',
      te: 'సిజేరియన్ ప్రసవ సంప్రదింపులు, వైద్య పరీక్ష మరియు అనంతర సంరక్షణ గురించి సాధారణ సమాచారం.',
    },
    introduction: [
      {
        en: 'Caesarean delivery is a surgical method of childbirth in which a baby is delivered through an incision made in the abdomen and uterus when clinically indicated after obstetric evaluation.',
        te: 'వైద్యపరమైన అవసరం ఉన్నప్పుడు గర్భాశయం ద్వారా శిశువును ప్రసవించే శస్త్రచికిత్సా విధానాన్ని సిజేరియన్ ప్రసవం అంటారు.',
      },
      {
        en: 'The appropriate delivery plan is determined solely through ongoing antenatal discussions with an obstetric consultant based on individual maternal and fetal clinical factors.',
        te: 'తల్లి మరియు శిశువు ఆరోగ్య పరిస్థితులను బట్టి ప్రసవ విధానాన్ని గైనకాలజిస్ట్ మాత్రమే నిర్ణయిస్తారు.',
      },
    ],
    reasonsForAssessment: [
      {
        en: 'Antenatal consultations discussing birth plans and obstetric clinical indications',
        te: 'గర్భధారణ సమయంలో ప్రసవ ప్రణాళిక మరియు వైద్య అంశాలను చర్చించడం',
      },
      {
        en: 'Enquiring privately about maternal OPD timings and hospital admission documentation',
        te: 'ప్రసూతి ఓపీడీ సమయాలు మరియు అడ్మిషన్ పత్రాల గురించి గోప్యంగా తెలుసుకోవడం',
      },
    ],
    assessmentAndConsultation: [
      {
        en: 'Private obstetric consultations allow expectant parents to review antenatal records and discuss safety questions directly. Do not submit personal pregnancy histories through public website forms.',
        te: 'రోగుల గోప్యతకు ప్రాధాన్యతనిస్తూ సంప్రదింపులు జరుగుతాయి; పబ్లిక్ వెబ్ ఫారమ్‌లలో వ్యక్తిగత గర్భధారణ వివరాలను నమోదు చేయవద్దు.',
      },
    ],
    generalPreparation: [
      {
        en: 'Keep antenatal cards and current medical records ready for clinic visits, and confirm admission requirements with reception beforehand.',
        te: 'మీ వద్ద ఉన్న ప్రసూతి కార్డులు మరియు వైద్య నివేదికలను సంప్రదింపుకు తీసుకురండి.',
      },
    ],
    generalRecovery: [
      {
        en: 'Post-delivery healing, hospital stay duration, and follow-up timing vary depending on individual health and post-operative assessment.',
        te: 'ప్రసవం తర్వాత కోలుకునే సమయం మరియు ఆసుపత్రిలో ఉండే రోజులు వ్యక్తిగత ఆరోగ్యంపై ఆధారపడి మారుతాయి.',
      },
    ],
    generalRisksAndLimitations: [
      {
        en: 'Surgical birth involves clinical considerations including bleeding, infection, wound discomfort, and anaesthesia risks, which your obstetrician discusses prior to consent.',
        te: 'రక్తస్రావం, ఇన్ఫెక్షన్ మరియు అనస్థీషియా సంబంధిత అంశాలను ప్రసూతి వైద్యులు ముందుగా వివరిస్తారు.',
      },
    ],
    approvedHospitalServiceInfo: [
      {
        en: 'Listed Treatment Entry: Caesarean Delivery (provisional pending confirmation)',
        te: 'జాబితా చేసిన చికిత్స: సిజేరియన్ ప్రసవం (తాత్కాలిక సమాచారం)',
      },
      {
        en: 'Provisional Department Association: Gynaecology and Obstetrics',
        te: 'సంబంధిత విభాగం: స్త్రీ వైద్యం మరియు ప్రసూతి వైద్యం',
      },
    ],
    relatedSpecialitySlugs: ['gynaecology-and-obstetrics'],
    relatedConsultantIds: [],
    relatedTreatmentSlugs: [],
    priceInfo: {
      currency: 'INR',
      verificationStatus: 'unavailable',
      effectiveDate: null,
    },
    primaryImageAssetId: 'img-treatment-maternity',
    supportingImageAssetIds: ['img-spec-gynaecology'],
    faqs: SHARED_TREATMENT_DIRECTORY_FAQS,
    editorialVariant: 'maternal_obstetric',
    seo: {
      title: {
        en: 'Caesarean Delivery Consultation Info | Elite Hospital Tirupati',
        te: 'సిజేరియన్ ప్రసవ సమాచారం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'General patient information regarding Caesarean Delivery consultations and Gynaecology & Obstetrics at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో సిజేరియన్ ప్రసవ సంప్రదింపుల సాధారణ సమాచారం.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general patient educational draft',
    verificationStatus: 'provisional',
    hospitalVerificationStatus: 'pending_hospital_verification',
    clinicalReviewStatus: 'pending_clinical_review',
    publicationStatus: 'published',
    reviewerReference: null,
    lastReviewedAt: null,
    createdAt: '2026-11-25T00:00:00Z',
    updatedAt: '2026-11-25T00:00:00Z',
  },
  {
    id: '2a7e5c10-9c4b-4b6b-9f1a-010000000006',
    slug: 'plastic-surgery',
    order: 6,
    name: {
      en: 'Plastic Surgery',
      te: 'ప్లాస్టిక్ సర్జరీ',
    },
    alternativeTerms: {
      en: ['reconstructive', 'reconstructive surgery', 'plastic surgery'],
      te: ['పునర్నిర్మాణ శస్త్రచికిత్స', 'ప్లాస్టిక్ సర్జరీ'],
    },
    categorySlug: 'reconstructive',
    headline: {
      en: 'Understanding plastic and reconstructive surgery.',
      te: 'ప్లాస్టిక్ మరియు పునర్నిర్మాణ శస్త్రచికిత్స గురించి అవగాహన.',
    },
    shortDescription: {
      en: 'General informational guidance on reconstructive surgical assessment without implying unconfirmed cosmetic procedures.',
      te: 'పునర్నిర్మాణ శస్త్రచికిత్స సంప్రదింపులు మరియు వైద్య మూల్యాంకనం గురించి సాధారణ సమాచారం.',
    },
    introduction: [
      {
        en: 'Plastic and reconstructive surgery broadly addresses medical evaluation for tissue repair and functional reconstruction following trauma, wounds, or medical conditions.',
        te: 'గాయాలు, కణజాల నష్టం లేదా వైద్య కారణాల వల్ల కలిగే సమస్యలను పునర్నిర్మించడానికి సంబంధించిన వైద్య విభాగాన్ని ప్లాస్టిక్ మరియు పునర్నిర్మాణ శస్త్రచికిత్స అంటారు.',
      },
      {
        en: 'Listing Plastic Surgery provisionally does not indicate specific cosmetic procedures. Please speak directly with reception to confirm current clinical scope.',
        te: 'ఆసుపత్రిలో ఏయే చికిత్సా విధానాలు అందుబాటులో ఉన్నాయో రిసెప్షన్‌ను అడిగి నిర్ధారించుకోండి.',
      },
    ],
    reasonsForAssessment: [
      {
        en: 'Evaluating reconstructive surgical enquiries after injury or tissue defects',
        te: 'గాయాల తర్వాత పునర్నిర్మాణ శస్త్రచికిత్స అవసరాలను పరిశీలించడం',
      },
      {
        en: 'Discussing realistic functional healing expectations with a specialist',
        te: 'నిపుణులతో వాస్తవిక కోలుకునే అంశాలను చర్చించడం',
      },
    ],
    assessmentAndConsultation: [
      {
        en: 'A clinical consultation evaluates medical suitability, scar or tissue status, and healing limitations without guaranteeing visual appearance outcomes.',
        te: 'వైద్యులు కణజాల స్థితి మరియు వ్యక్తిగత ఆరోగ్యాన్ని పరిశీలించి సరైన సలహా ఇస్తారు.',
      },
    ],
    generalPreparation: [
      {
        en: 'Bring any previous surgical summaries or hospital records relevant to your enquiry.',
        te: 'మునుపటి శస్త్రచికిత్స లేదా వైద్య నివేదికలు ఉంటే తీసుకురండి.',
      },
    ],
    generalRecovery: [
      {
        en: 'Healing progress depends on procedure scope, skin health, and regular medical follow-up.',
        te: 'కోలుకునే ప్రక్రియ ప్రక్రియ పరిమాణం మరియు వ్యక్తిగత ఆరోగ్యంపై ఆధారపడి ఉంటుంది.',
      },
    ],
    generalRisksAndLimitations: [
      {
        en: 'Considerations discussed before consent include scarring differences, infection, healing delays, and anaesthesia considerations.',
        te: 'మచ్చలు, ఇన్ఫెక్షన్ మరియు నెమ్మదిగా మానడం వంటి అంశాలను వైద్యులు ముందుగా వివరిస్తారు.',
      },
    ],
    approvedHospitalServiceInfo: [
      {
        en: 'Listed Treatment Entry: Plastic Surgery (provisional — confirm scope with reception)',
        te: 'జాబితా చేసిన అంశం: ప్లాస్టిక్ సర్జరీ (తాత్కాలిక సమాచారం)',
      },
    ],
    relatedSpecialitySlugs: [],
    relatedConsultantIds: [],
    relatedTreatmentSlugs: ['skin-grafting'],
    priceInfo: {
      currency: 'INR',
      verificationStatus: 'unavailable',
      effectiveDate: null,
    },
    primaryImageAssetId: 'img-treatment-metabolic-surgical',
    supportingImageAssetIds: ['img-patient-guide-assistance'],
    faqs: SHARED_TREATMENT_DIRECTORY_FAQS,
    editorialVariant: 'reconstructive_care',
    seo: {
      title: {
        en: 'Plastic Surgery Consultation Info | Elite Hospital Tirupati',
        te: 'ప్లాస్టిక్ సర్జరీ సమాచారం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'Educational guidance on plastic and reconstructive surgery consultation enquiries at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో ప్లాస్టిక్ సర్జరీ సంప్రదింపుల సాధారణ సమాచారం.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general patient educational draft',
    verificationStatus: 'provisional',
    hospitalVerificationStatus: 'pending_hospital_verification',
    clinicalReviewStatus: 'pending_clinical_review',
    publicationStatus: 'published',
    reviewerReference: null,
    lastReviewedAt: null,
    createdAt: '2026-11-25T00:00:00Z',
    updatedAt: '2026-11-25T00:00:00Z',
  },
  {
    id: '2a7e5c10-9c4b-4b6b-9f1a-010000000007',
    slug: 'skin-grafting',
    order: 7,
    name: {
      en: 'Skin Grafting',
      te: 'చర్మ మార్పిడి',
    },
    alternativeTerms: {
      en: ['graft', 'wound reconstruction', 'skin graft', 'reconstructive'],
      te: ['స్కిన్ గ్రాఫ్టింగ్', 'చర్మ మార్పిడి', 'పునర్నిర్మాణ'],
    },
    categorySlug: 'reconstructive',
    headline: {
      en: 'Understanding skin grafting.',
      te: 'చర్మ మార్పిడి గురించి అవగాహన.',
    },
    shortDescription: {
      en: 'General educational explanation of reconstructive skin grafting consultations and clinical healing follow-up.',
      te: 'చర్మ మార్పిడి శస్త్రచికిత్సా సంప్రదింపులు మరియు సంరక్షణ అంశాలపై సాధారణ సమాచారం.',
    },
    introduction: [
      {
        en: 'Skin grafting is a reconstructive surgical procedure in which healthy skin is taken from one area of the body to help cover a wound or area of missing skin when clinically advised.',
        te: 'గాయం లేదా చర్మ నష్టం ఉన్న ప్రాంతాన్ని కప్పడానికి శరీరంలోని మరొక ఆరోగ్యకరమైన భాగం నుండి చర్మాన్ని అమర్చే శస్త్రచికిత్సను చర్మ మార్పిడి అంటారు.',
      },
      {
        en: 'Skin Grafting does not have a pre-assigned hospital department link here until hospital leadership formally confirms surgical oversight and scope.',
        te: 'ఆసుపత్రి యాజమాన్యం తుది ధృవీకరణ వరకు ఈ చికిత్సకు ప్రత్యేక విభాగాన్ని కేటాయించలేదు.',
      },
    ],
    reasonsForAssessment: [
      {
        en: 'Medical evaluation for wounds requiring reconstructive surgical assessment',
        te: 'పునర్నిర్మాణ శస్త్రచికిత్సా సలహా అవసరమైన గాయాల వైద్య మూల్యాంకనం',
      },
      {
        en: 'Reviewing follow-up care expectations with an evaluating doctor',
        te: 'అనంతర సంరక్షణ మరియు వైద్య పర్యవేక్షణ అంశాలను చర్చించడం',
      },
    ],
    assessmentAndConsultation: [
      {
        en: 'Suitability depends on overall circulation, wound readiness, and general medical condition as assessed in person by a qualified clinician.',
        te: 'గాయం పరిస్థితి మరియు మొత్తం ఆరోగ్య స్థితిని వైద్యులు ప్రత్యక్షంగా పరీక్షించి నిర్ణయిస్తారు.',
      },
    ],
    generalPreparation: [
      {
        en: 'Follow only direct wound care or medication instructions provided in person by your doctor.',
        te: 'మీ వైద్యులు ప్రత్యక్షంగా ఇచ్చిన సంరక్షణ సూచనలను మాత్రమే పాటించండి.',
      },
    ],
    generalRecovery: [
      {
        en: 'Both donor and grafted areas heal over time depending on individual medical factors; follow-up reviews remain essential and outcomes vary.',
        te: 'చర్మం మానడానికి పట్టే సమయం వ్యక్తిగత ఆరోగ్య పరిస్థితిపై ఆధారపడి మారుతుంది.',
      },
    ],
    generalRisksAndLimitations: [
      {
        en: 'Risks include infection, incomplete graft adherence, colour or texture difference, and donor-site discomfort. Healing differs between individuals and remains subject to clinical follow-up.',
        te: 'ఇన్ఫెక్షన్, చర్మం పూర్తిగా అతుక్కోకపోవడం మరియు రంగు లేదా మచ్చలలో తేడాలు ఉండవచ్చు.',
      },
    ],
    approvedHospitalServiceInfo: [
      {
        en: 'Listed Treatment Entry: Skin Grafting (provisional — confirm specialist availability with reception)',
        te: 'జాబితా చేసిన అంశం: చర్మ మార్పిడి (తాత్కాలిక సమాచారం)',
      },
    ],
    relatedSpecialitySlugs: [],
    relatedConsultantIds: [],
    relatedTreatmentSlugs: ['plastic-surgery'],
    priceInfo: {
      currency: 'INR',
      verificationStatus: 'unavailable',
      effectiveDate: null,
    },
    primaryImageAssetId: 'img-treat-skin-grafting',
    supportingImageAssetIds: ['img-spec-dermatology-support'],
    faqs: SHARED_TREATMENT_DIRECTORY_FAQS,
    editorialVariant: 'reconstructive_care',
    seo: {
      title: {
        en: 'Skin Grafting Consultation Info | Elite Hospital Tirupati',
        te: 'చర్మ మార్పిడి సమాచారం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'General informational guidance covering skin grafting consultations and clinical assessment at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో చర్మ మార్పిడి సంప్రదింపుల సాధారణ సమాచారం.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general patient educational draft',
    verificationStatus: 'provisional',
    hospitalVerificationStatus: 'pending_hospital_verification',
    clinicalReviewStatus: 'pending_clinical_review',
    publicationStatus: 'published',
    reviewerReference: null,
    lastReviewedAt: null,
    createdAt: '2026-11-25T00:00:00Z',
    updatedAt: '2026-11-25T00:00:00Z',
  },
  {
    id: '2a7e5c10-9c4b-4b6b-9f1a-010000000008',
    slug: 'physical-therapy',
    order: 8,
    name: {
      en: 'Physical Therapy',
      te: 'ఫిజియోథెరపీ',
    },
    alternativeTerms: {
      en: ['physiotherapy', 'physical rehabilitation', 'mobility', 'rehab', 'recovery'],
      te: ['ఫిజికల్ థెరపీ', 'భౌతిక చికిత్స', 'పునరుద్ధరణ'],
    },
    categorySlug: 'rehabilitation',
    headline: {
      en: 'Supporting movement and physical recovery.',
      te: 'కదలిక మరియు శారీరక పునరుద్ధరణకు సహాయం.',
    },
    shortDescription: {
      en: 'General overview of supervised physiotherapy assessment and guided mobility support.',
      te: 'పర్యవేక్షణతో కూడిన ఫిజియోథెరపీ మూల్యాంకనం మరియు కదలికల పునరుద్ధరణపై సాధారణ సమాచారం.',
    },
    introduction: [
      {
        en: 'Physical therapy supports physical movement, joint function, and safe recovery following musculoskeletal pain, injury, or surgical procedures.',
        te: 'కండరాలు, కీళ్ల నొప్పులు, గాయాలు లేదా శస్త్రచికిత్సల తర్వాత సురక్షితమైన కదలికలు మరియు శారీరక పునరుద్ధరణకు ఫిజియోథెరపీ సహాయపడుతుంది.',
      },
      {
        en: 'At Elite Hospital, Tirupati, Physical Therapy connects closely with the provisionally listed Physiotherapy and Orthopaedics departments.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో ఫిజియోథెరపీ మరియు ఆర్థోపెడిక్స్ విభాగాలతో ఇది సమన్వయంగా ఉంటుంది.',
      },
    ],
    reasonsForAssessment: [
      {
        en: 'Post-operative mobility follow-up recommended after joint or bone surgery',
        te: 'కీళ్ల లేదా ఎముకల శస్త్రచికిత్స తర్వాత కదలికల పునరుద్ధరణ సహాయం',
      },
      {
        en: 'Evaluating posture, stiffness, or functional strength challenges safely',
        te: 'కండరాల బిగుతు లేదా కదలికల ఇబ్బందులకు సురక్షితమైన మార్గదర్శనం',
      },
    ],
    assessmentAndConsultation: [
      {
        en: 'An initial assessment reviews existing orthopaedic or medical notes and measures comfortable range of motion before guiding safe activity levels.',
        te: 'వైద్య నివేదికలు మరియు కదలిక సామర్థ్యాన్ని పరిశీలించిన తర్వాతే తగిన వ్యాయామ మార్గదర్శనం అందిస్తారు.',
      },
    ],
    generalPreparation: [
      {
        en: 'Wear comfortable clothing that allows safe joint movement and carry relevant doctor referral or surgical discharge notes.',
        te: 'సౌకర్యవంతమైన దుస్తులు ధరించి, మీ వద్ద ఉన్న డాక్టర్ రిఫరల్ లేదా డిశ్చార్జ్ నోట్స్ తీసుకురండి.',
      },
    ],
    generalRecovery: [
      {
        en: 'Progress depends on individual condition severity, clinical supervision, and consistent follow-up rather than fixed session counts.',
        te: 'కోలుకునే వేగం వ్యక్తిగత ఆరోగ్య స్థితి మరియు క్రమం తప్పని పర్యవేక్షణపై ఆధారపడి ఉంటుంది.',
      },
    ],
    generalRisksAndLimitations: [
      {
        en: 'Temporary muscle fatigue or mild soreness can occur when restarting movement; exercises should never cause sharp pain and must follow qualified guidance.',
        te: 'కొన్నిసార్లు తాత్కాలిక కండరాల అలసట ఉండవచ్చు; నిపుణుల సూచన మేరకే వ్యాయామాలు చేయాలి.',
      },
    ],
    approvedHospitalServiceInfo: [
      {
        en: 'Listed Service Entry: Physical Therapy (provisional pending confirmation)',
        te: 'జాబితా చేసిన సేవ: ఫిజియోథెరపీ (తాత్కాలిక సమాచారం)',
      },
      {
        en: 'Provisional Department Association: Physiotherapy',
        te: 'సంబంధిత విభాగం: ఫిజియోథెరపీ',
      },
    ],
    relatedSpecialitySlugs: ['physiotherapy', 'orthopaedics'],
    relatedConsultantIds: [],
    relatedTreatmentSlugs: ['hip-replacement', 'knee-replacement', 'joint-replacement'],
    priceInfo: {
      currency: 'INR',
      verificationStatus: 'unavailable',
      effectiveDate: null,
    },
    primaryImageAssetId: 'img-treatment-rehabilitation',
    supportingImageAssetIds: ['img-spec-physiotherapy-support'],
    faqs: SHARED_TREATMENT_DIRECTORY_FAQS,
    editorialVariant: 'rehabilitation_therapy',
    seo: {
      title: {
        en: 'Physical Therapy & Rehabilitation | Elite Hospital Tirupati',
        te: 'ఫిజియోథెరపీ సమాచారం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'General guidance on physical therapy consultations and rehabilitation support at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో ఫిజియోథెరపీ మరియు కదలికల పునరుద్ధరణ సహాయ సమాచారం.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general patient educational draft',
    verificationStatus: 'provisional',
    hospitalVerificationStatus: 'pending_hospital_verification',
    clinicalReviewStatus: 'pending_clinical_review',
    publicationStatus: 'published',
    reviewerReference: null,
    lastReviewedAt: null,
    createdAt: '2026-11-25T00:00:00Z',
    updatedAt: '2026-11-25T00:00:00Z',
  },
];
