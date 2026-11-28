import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { SpecialitySlug } from '@/types/hospital';
import type { SpecialityContentRecord } from '@/types/specialities';

export const SHARED_CONSULTATION_PREPARATION_NOTES = [
  {
    en: 'Confirm specialist consultation availability with reception before travelling.',
    te: 'ప్రయాణానికి ముందు రిసెప్షన్‌లో వైద్య నిపుణుల అందుబాటును నిర్ధారించుకోండి.',
  },
  {
    en: 'Carry relevant previous medical records or imaging reports if available.',
    te: 'మునుపటి వైద్య నివేదికలు లేదా పరీక్ష పత్రాలు అందుబాటులో ఉంటే తీసుకురండి.',
  },
  {
    en: 'Carry a current prescription or list of medicines you are presently taking.',
    te: 'ప్రస్తుతం వాడుతున్న మందుల చీటీ లేదా మందుల జాబితాను తీసుకురండి.',
  },
  {
    en: 'Note down questions you wish to discuss during your consultation.',
    te: 'వైద్యునితో చర్చించాలనుకుంటున్న సందేహాలను ముందుగానే రాసుకోండి.',
  },
  {
    en: 'Contact reception on 077998 10077 regarding appointment timing requirements.',
    te: 'అపాయింట్‌మెంట్ సమయ వివరాల కోసం 077998 10077 వద్ద రిసెప్షన్‌ను సంప్రదించండి.',
  },
] as const;

export const MEDICAL_SAFETY_NOTICE = {
  en: 'This information is general and does not replace a consultation with a qualified medical professional.',
  te: 'ఇది సాధారణ ఆరోగ్య సమాచారం మాత్రమే; ఇది అర్హులైన వైద్యుల ప్రత్యక్ష సంప్రదింపుకు ప్రత్యామ్నాయం కాదు.',
} as const;

export const SPECIALITY_CONTENT_REPOSITORY: ReadonlyArray<SpecialityContentRecord> = [
  {
    id: 'spec-orthopaedics',
    slug: 'orthopaedics',
    order: 1,
    name: {
      en: 'Orthopaedics',
      te: 'ఎముకలు మరియు కీళ్ల వైద్యం',
    },
    alternativeTerms: {
      en: ['bone', 'joint', 'orthopedics', 'bone and joint', 'knee', 'hip', 'fracture', 'mobility'],
      te: ['ఆర్థోపెడిక్స్', 'ఎముకలు', 'కీళ్లు', 'మోకాలు', 'తుంటి'],
    },
    headline: {
      en: 'Care for bones, joints and movement.',
      te: 'ఎముకలు, కీళ్లు మరియు కదలికల సంరక్షణ.',
    },
    shortDescription: {
      en: 'Consultations for bone, joint, fracture, and mobility concerns.',
      te: 'ఎముకలు, కీళ్లు మరియు కదలిక సమస్యలకు వైద్య సంప్రదింపులు.',
    },
    introduction: [
      {
        en: 'Orthopaedics focuses on evaluating and caring for conditions affecting the bones, joints, ligaments, muscles, and everyday physical movement.',
        te: 'ఎముకలు, కీళ్లు, స్నాయువులు మరియు కదలికలకు సంబంధించిన సమస్యలను ఆర్థోపెడిక్స్ విభాగం పరిశీలిస్తుంది.',
      },
      {
        en: 'At Elite Hospital, Tirupati, patients can enquire with reception about OPD consultations for musculoskeletal discomfort, injury follow-up, and listed joint procedures.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో కీళ్ల నొప్పులు, గాయాల అనంతర పరిశీలన మరియు జాబితా చేయబడిన కీళ్ల మార్పిడి సంప్రదింపుల కోసం రిసెప్షన్‌ను సంప్రదించవచ్చు.',
      },
    ],
    generalConsultationInfo: {
      en: 'During an orthopaedic OPD visit, a doctor typically reviews medical history, examines joint motion, and discusses appropriate imaging or non-surgical and surgical options.',
      te: 'ఆర్థోపెడిక్ ఓపీడీ సంప్రదింపులో వైద్యులు ఆరోగ్య చరిత్ర, కీళ్ల కదలికలను పరిశీలించి తగిన చికిత్సా మార్గాలను సూచిస్తారు.',
    },
    reasonsToConsult: [
      { en: 'Persistent bone or joint discomfort affecting daily movement', te: 'రోజువారీ కదలికలను ప్రభావితం చేసే ఎముక లేదా కీళ్ల నొప్పులు' },
      { en: 'Mobility difficulties in the hip, knee, or shoulder', te: 'తుంటి, మోకాలు లేదా భుజం కదలికలలో ఇబ్బందులు' },
      { en: 'Follow-up evaluation after fractures or musculoskeletal injuries', te: 'ఎముకల విరుగుదల లేదా గాయాల అనంతర వైద్య పర్యవేక్షణ' },
      { en: 'Enquiries regarding joint evaluation and physiotherapy support', te: 'కీళ్ల మూల్యాంకనం మరియు ఫిజియోథెరపీ సహాయానికి విచారణలు' },
    ],
    approvedHospitalServices: [
      { en: 'Listed Medical Speciality: Orthopaedics (provisional)', te: 'జాబితా చేయబడిన విభాగం: ఎముకలు మరియు కీళ్ల వైద్యం (తాత్కాలికం)' },
      { en: 'On-site X-ray services listed (provisional)', te: 'ప్రాంగణంలో ఎక్స్-రే సేవలు జాబితాలో ఉన్నాయి (తాత్కాలికం)' },
      { en: 'Coordination with Physiotherapy department', te: 'ఫిజియోథెరపీ విభాగంతో సమన్వయ సహాయం' },
    ],
    relatedTreatmentSlugs: ['hip-replacement', 'knee-replacement', 'joint-replacement'],
    relatedSpecialitySlugs: ['physiotherapy', 'rheumatology'],
    heroImageAssetId: 'img-spec-orthopaedics',
    supportingImageAssetIds: ['img-treatment-joint-care', 'img-treat-hip-replacement'],
    preparationNotes: SHARED_CONSULTATION_PREPARATION_NOTES,
    faqs: [
      {
        id: 'ortho-consult',
        question: {
          en: 'How can I book an orthopaedic consultation at Elite Hospital?',
          te: 'ఆర్థోపెడిక్ వైద్య సంప్రదింపు ఎలా ఏర్పాటు చేసుకోవాలి?',
        },
        answer: {
          en: `Please call hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} Monday to Saturday to confirm consultant timings and request an OPD slot.`,
          te: `సోమవారం నుండి శనివారం వరకు ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌కు కాల్ చేసి వైద్యుల వేళలను నిర్ధారించుకోండి.`,
        },
      },
      {
        id: 'ortho-xray',
        question: {
          en: 'Are X-ray services listed on campus?',
          te: 'ఆసుపత్రిలో ఎక్స్-రే సేవలు ఉన్నాయా?',
        },
        answer: {
          en: `Yes, X-ray services are listed at Elite Hospital (provisional). Contact ${HOSPITAL_CONFIG.contact.primaryDisplay} to confirm timing and referral requirements.`,
          te: `అవును, ఎక్స్-రే సేవలు ఆసుపత్రి జాబితాలో ఉన్నాయి. సమయాల కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
        },
      },
    ],
    editorialLayoutVariant: 'orthopaedics',
    seo: {
      title: {
        en: 'Orthopaedics | Elite Hospital Tirupati',
        te: 'ఎముకలు మరియు కీళ్ల వైద్యం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'Information on Orthopaedics consultations, bone and joint care enquiries, and listed joint procedures at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో ఎముకలు మరియు కీళ్ల వైద్య సంప్రదింపుల సమాచారం.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general educational draft',
    verificationStatus: 'provisional',
    medicalReviewStatus: 'pending_medical_review',
    reviewerReference: null,
    lastReviewedAt: null,
    publicationStatus: 'published',
  },
  {
    id: 'spec-gynaecology',
    slug: 'gynaecology-and-obstetrics',
    order: 2,
    name: {
      en: 'Gynaecology and Obstetrics',
      te: 'స్త్రీ వైద్యం మరియు ప్రసూతి వైద్యం',
    },
    alternativeTerms: {
      en: ['women', "women's health", 'maternity', 'pregnancy', 'gynaecology', 'obstetrics', 'gynecology'],
      te: ['గైనకాలజీ', 'స్త్రీ వైద్యం', 'ప్రసూతి', 'మహిళా ఆరోగ్యం'],
    },
    headline: {
      en: "Consultation and care for women's health.",
      te: 'మహిళా ఆరోగ్యం మరియు ప్రసూతి వైద్య సంప్రదింపులు.',
    },
    shortDescription: {
      en: "Women's health, menstrual health, and pregnancy-related consultations.",
      te: 'మహిళా ఆరోగ్యం మరియు ప్రసూతి సంబంధిత సంప్రదింపులు.',
    },
    introduction: [
      {
        en: "Gynaecology and Obstetrics provides medical evaluation for women's reproductive health as well as consultation support throughout pregnancy and childbirth.",
        te: 'స్త్రీ వైద్యం మరియు ప్రసూతి విభాగం మహిళల ఆరోగ్యం మరియు గర్భధారణ, ప్రసవ కాలపు వైద్య సంరక్షణకు సహాయం అందిస్తుంది.',
      },
      {
        en: 'Patients and families in Tirupati can reach Elite Hospital reception privately to confirm OPD consultation hours and maternity care enquiries.',
        te: 'తిరుపతిలోని రోగులు మరియు కుటుంబ సభ్యులు ఓపీడీ వేళలు మరియు సంప్రదింపు వివరాల కోసం రిసెప్షన్‌ను సంప్రదించవచ్చు.',
      },
    ],
    generalConsultationInfo: {
      en: 'Consultations are conducted with respect for patient privacy. Bring any prior antenatal cards, diagnostic reports, or prescriptions if visiting for ongoing care.',
      te: 'రోగుల గోప్యతకు ప్రాధాన్యతనిస్తూ సంప్రదింపులు జరుగుతాయి. మీ వద్ద ఉన్న పాత వైద్య నివేదికలను తీసుకురండి.',
    },
    reasonsToConsult: [
      { en: "Routine women's health and gynaecological consultations", te: 'సాధారణ మహిళా ఆరోగ్య సంప్రదింపులు' },
      { en: 'Menstrual health or cycle-related medical concerns', te: 'నెలసరి సంబంధిత ఆరోగ్య సందేహాలు' },
      { en: 'Antenatal and pregnancy-related OPD follow-up', te: 'గర్భధారణ కాలపు ఓపీడీ సంప్రదింపులు' },
      { en: 'Enquiries regarding listed Caesarean Delivery services', te: 'సిజేరియన్ ప్రసవ సేవల గురించిన విచారణలు' },
    ],
    approvedHospitalServices: [
      { en: 'Listed Speciality: Gynaecology and Obstetrics (provisional)', te: 'జాబితా చేయబడిన విభాగం: స్త్రీ మరియు ప్రసూతి వైద్యం (తాత్కాలికం)' },
      { en: 'Listed Procedure: Caesarean Delivery (provisional)', te: 'జాబితా చేసిన సేవ: సిజేరియన్ ప్రసవం (తాత్కాలికం)' },
    ],
    relatedTreatmentSlugs: ['caesarean-delivery'],
    relatedSpecialitySlugs: ['general-medicine', 'endocrinology'],
    heroImageAssetId: 'img-spec-gynaecology',
    supportingImageAssetIds: ['img-treatment-maternity'],
    preparationNotes: SHARED_CONSULTATION_PREPARATION_NOTES,
    faqs: [
      {
        id: 'gyn-privacy',
        question: {
          en: 'Do I need to share sensitive medical details online before booking?',
          te: 'అపాయింట్‌మెంట్ కోసం వ్యక్తిగత ఆరోగ్య వివరాలను ఆన్‌లైన్‌లో ఇవ్వాలా?',
        },
        answer: {
          en: `No. Do not share medical reports or sensitive clinical details on public forms. You may speak directly with reception on ${HOSPITAL_CONFIG.contact.primaryDisplay} to schedule a private OPD consultation.`,
          te: `అవసరం లేదు. వ్యక్తిగత వైద్య నివేదికలను వెబ్ ఫారమ్‌లలో పంచవద్దు; ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్‌ను సంప్రదించండి.`,
        },
      },
    ],
    editorialLayoutVariant: 'clinical_maternal',
    seo: {
      title: {
        en: 'Gynaecology and Obstetrics | Elite Hospital Tirupati',
        te: 'స్త్రీ వైద్యం మరియు ప్రసూతి వైద్యం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: "Women's health and maternity OPD consultation information at Elite Hospital, Tirupati.",
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో మహిళా ఆరోగ్యం మరియు ప్రసూతి సంప్రదింపుల వివరాలు.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general educational draft',
    verificationStatus: 'provisional',
    medicalReviewStatus: 'pending_medical_review',
    reviewerReference: null,
    lastReviewedAt: null,
    publicationStatus: 'published',
  },
  {
    id: 'spec-general-medicine',
    slug: 'general-medicine',
    order: 3,
    name: {
      en: 'General Medicine',
      te: 'జనరల్ మెడిసిన్',
    },
    alternativeTerms: {
      en: ['general medicine', 'physician', 'fever', 'general health', 'internal medicine'],
      te: ['జనరల్ మెడిసిన్', 'సాధారణ వైద్యం', 'జ్వరం'],
    },
    headline: {
      en: 'Medical consultations for everyday health concerns.',
      te: 'రోజువారీ ఆరోగ్య సమస్యలకు సాధారణ వైద్య సంప్రదింపులు.',
    },
    shortDescription: {
      en: 'General medical assessment and follow-up consultations for adults.',
      te: 'సాధారణ ఆరోగ్య పరీక్షలు మరియు తదుపరి వైద్య సంప్రదింపులు.',
    },
    introduction: [
      {
        en: 'General Medicine serves as a primary clinical starting point for adults seeking evaluation of common illnesses, persistent symptoms, or ongoing health conditions.',
        te: 'సాధారణ అనారోగ్యాలు, జ్వరాలు మరియు దీర్ఘకాలిక ఆరోగ్య పరిస్థితుల ప్రాథమిక పరీక్ష కోసం జనరల్ మెడిసిన్ విభాగం సహాయపడుతుంది.',
      },
    ],
    generalConsultationInfo: {
      en: 'General Medicine physicians assess overall symptoms, review existing medications, and advise whether specialist referrals or follow-up visits are needed.',
      te: 'వైద్యులు మీ లక్షణాలు మరియు ప్రస్తుత మందులను పరిశీలించి తగిన వైద్య సలహా ఇస్తారు.',
    },
    reasonsToConsult: [
      { en: 'Evaluation of common everyday health concerns and fevers', te: 'సాధారణ ఆరోగ్య సమస్యలు మరియు జ్వరాల పరీక్ష' },
      { en: 'General adult medical assessment', te: 'పెద్దలకు సాధారణ వైద్య మూల్యాంకనం' },
      { en: 'Follow-up consultations for ongoing medical care', te: 'దీర్ఘకాలిక సంరక్షణ కోసం తదుపరి సంప్రదింపులు' },
      { en: 'Guidance on appropriate specialist consultation', te: 'తగిన ప్రత్యేక విభాగ సంప్రదింపుపై మార్గదర్శనం' },
    ],
    approvedHospitalServices: [
      { en: 'Listed Speciality: General Medicine (provisional)', te: 'జాబితా చేసిన విభాగం: జనరల్ మెడిసిన్ (తాత్కాలికం)' },
      { en: 'On-campus Pharmacy and X-ray listings (provisional)', te: 'ప్రాంగణంలో ఫార్మసీ మరియు ఎక్స్-రే సేవలు (తాత్కాలికం)' },
    ],
    relatedTreatmentSlugs: [],
    relatedSpecialitySlugs: ['endocrinology', 'rheumatology'],
    heroImageAssetId: 'img-spec-general-medicine',
    supportingImageAssetIds: ['img-spec-general-medicine-support'],
    preparationNotes: SHARED_CONSULTATION_PREPARATION_NOTES,
    faqs: [
      {
        id: 'gm-when',
        question: {
          en: 'When are General Medicine OPD consultations held?',
          te: 'జనరల్ మెడిసిన్ ఓపీడీ వేళలు ఎప్పుడు ఉంటాయి?',
        },
        answer: {
          en: `General OPD timings are Monday to Saturday, 9:30 AM – 1:30 PM and 4:00 PM – 7:30 PM (provisional). Call ${HOSPITAL_CONFIG.contact.primaryDisplay} to confirm doctor availability.`,
          te: `సోమవారం నుండి శనివారం వరకు ఉదయం 9:30 – 1:30 మరియు సాయంత్రం 4:00 – 7:30 (తాత్కాలికం). వివరాలకు ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
        },
      },
    ],
    editorialLayoutVariant: 'primary_care',
    seo: {
      title: {
        en: 'General Medicine | Elite Hospital Tirupati',
        te: 'జనరల్ మెడిసిన్ | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'General Medicine outpatient consultation information at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో జనరల్ మెడిసిన్ ఓపీడీ సంప్రదింపుల వివరాలు.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general educational draft',
    verificationStatus: 'provisional',
    medicalReviewStatus: 'pending_medical_review',
    reviewerReference: null,
    lastReviewedAt: null,
    publicationStatus: 'published',
  },
  {
    id: 'spec-dermatology',
    slug: 'dermatology',
    order: 4,
    name: {
      en: 'Dermatology',
      te: 'చర్మ వైద్యం',
    },
    alternativeTerms: {
      en: ['skin', 'hair', 'nail', 'dermatology', 'rash', 'allergy'],
      te: ['డెర్మటాలజీ', 'చర్మం', 'జుట్టు', 'గోళ్లు'],
    },
    headline: {
      en: 'Consultations for skin, hair and nail health.',
      te: 'చర్మం, జుట్టు మరియు గోళ్ల ఆరోగ్య సంప్రదింపులు.',
    },
    shortDescription: {
      en: 'Medical consultations for skin, hair, nail, and irritation concerns.',
      te: 'చర్మం, జుట్టు మరియు గోళ్ల సమస్యలకు వైద్య సంప్రదింపులు.',
    },
    introduction: [
      {
        en: 'Dermatology focuses on clinical assessment and medical care for conditions affecting the skin, scalp, hair, and nails.',
        te: 'చర్మం, జుట్టు, తల మరియు గోళ్లకు సంబంధించిన సమస్యలను చర్మ వైద్య విభాగం పరిశీలిస్తుంది.',
      },
    ],
    generalConsultationInfo: {
      en: 'A dermatology consultation reviews symptom duration, existing topical or oral medicines, and clinical examination in person.',
      te: 'సంప్రదింపులో లక్షణాలు, వాడుతున్న క్రీములు లేదా మందుల వివరాలను వైద్యులు పరిశీలిస్తారు.',
    },
    reasonsToConsult: [
      { en: 'Persistent skin irritation or dermatological concerns', te: 'నిరంతర చర్మ దురద లేదా చర్మ సమస్యలు' },
      { en: 'Hair and scalp health enquiries', te: 'జుట్టు మరియు తల చర్మ సంబంధిత సందేహాలు' },
      { en: 'Nail appearance or texture concerns', te: 'గోళ్లలో మార్పులు లేదా సమస్యలు' },
      { en: 'Follow-up dermatological evaluation', te: 'తదుపరి చర్మ వైద్య పరీక్షలు' },
    ],
    approvedHospitalServices: [
      { en: 'Listed Speciality: Dermatology (provisional)', te: 'జాబితా చేసిన విభాగం: చర్మ వైద్యం (తాత్కాలికం)' },
    ],
    relatedTreatmentSlugs: [],
    relatedSpecialitySlugs: ['general-medicine'],
    heroImageAssetId: 'img-spec-dermatology',
    supportingImageAssetIds: ['img-spec-dermatology-support'],
    preparationNotes: SHARED_CONSULTATION_PREPARATION_NOTES,
    faqs: [
      {
        id: 'derm-prep',
        question: {
          en: 'What should I bring to a Dermatology consultation?',
          te: 'చర్మ వైద్యుని కలవడానికి ఏమి తీసుకురావాలి?',
        },
        answer: {
          en: 'Carry the names or tubes of any creams, lotions, or medicines you have recently used, along with any prior prescriptions.',
          te: 'మీరు ఇటీవల వాడిన క్రీములు, లోషన్లు లేదా మందుల వివరాలను తీసుకురావడం ఉపయోగపడుతుంది.',
        },
      },
    ],
    editorialLayoutVariant: 'sensory_skin',
    seo: {
      title: {
        en: 'Dermatology | Elite Hospital Tirupati',
        te: 'చర్మ వైద్యం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'Dermatology outpatient consultation guidance for skin, hair, and nail concerns at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో చర్మం, జుట్టు మరియు గోళ్ల వైద్య సంప్రదింపు సమాచారం.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general educational draft',
    verificationStatus: 'provisional',
    medicalReviewStatus: 'pending_medical_review',
    reviewerReference: null,
    lastReviewedAt: null,
    publicationStatus: 'published',
  },
  {
    id: 'spec-endocrinology',
    slug: 'endocrinology',
    order: 5,
    name: {
      en: 'Endocrinology',
      te: 'హార్మోన్ల సంబంధిత వైద్యం',
    },
    alternativeTerms: {
      en: ['hormone', 'hormonal', 'thyroid', 'diabetes', 'blood sugar', 'metabolic', 'endocrinology'],
      te: ['ఎండోక్రైనాలజీ', 'హార్మోన్లు', 'థైరాయిడ్', 'మధుమేహం', 'షుగర్'],
    },
    headline: {
      en: 'Understanding hormonal and metabolic health.',
      te: 'హార్మోన్లు మరియు జీవక్రియ ఆరోగ్య అవగాహన.',
    },
    shortDescription: {
      en: 'Consultations for hormonal, thyroid, blood sugar, and metabolic health.',
      te: 'హార్మోన్లు, థైరాయిడ్ మరియు జీవక్రియ సంబంధిత సంప్రదింపులు.',
    },
    introduction: [
      {
        en: 'Endocrinology evaluates conditions linked to hormone balance, thyroid function, blood sugar regulation, and metabolic health.',
        te: 'హార్మోన్ల సమతుల్యత, థైరాయిడ్ పనితీరు, రక్తంలో చక్కెర నియంత్రణ మరియు జీవక్రియ ఆరోగ్యాన్ని ఎండోక్రైనాలజీ విభాగం పరిశీలిస్తుంది.',
      },
    ],
    generalConsultationInfo: {
      en: 'Bring any recent blood sugar or thyroid laboratory reports you already have so the consultant can review trends alongside your medical history.',
      te: 'మీ వద్ద ఉన్న రక్తంలో చక్కెర లేదా థైరాయిడ్ నివేదికలను తీసుకురావడం ద్వారా వైద్యులు తగిన సలహా ఇవ్వగలరు.',
    },
    reasonsToConsult: [
      { en: 'Thyroid-related medical consultation', te: 'థైరాయిడ్ సంబంధిత వైద్య సంప్రదింపు' },
      { en: 'Blood sugar management and diabetes follow-up', te: 'రక్తంలో చక్కెర నియంత్రణ మరియు తదుపరి పర్యవేక్షణ' },
      { en: 'General hormonal and metabolic health enquiries', te: 'సాధారణ హార్మోన్ మరియు జీవక్రియ ఆరోగ్య సందేహాలు' },
      { en: 'Endocrine health assessment and review of prior tests', te: 'మునుపటి పరీక్షల పరిశీలన మరియు వైద్య మూల్యాంకనం' },
    ],
    approvedHospitalServices: [
      { en: 'Listed Speciality: Endocrinology (provisional)', te: 'జాబితా చేసిన విభాగం: హార్మోన్ల సంబంధిత వైద్యం (తాత్కాలికం)' },
    ],
    relatedTreatmentSlugs: [],
    relatedSpecialitySlugs: ['general-medicine'],
    heroImageAssetId: 'img-spec-endocrinology',
    supportingImageAssetIds: ['img-health-checkup-glucose'],
    preparationNotes: SHARED_CONSULTATION_PREPARATION_NOTES,
    faqs: [
      {
        id: 'endo-fasting',
        question: {
          en: 'Do I need to fast before visiting Endocrinology OPD?',
          te: 'ఎండోక్రైనాలజీ ఓపీడీకి ఉపవాసం (Fasting) ఉండాలా?',
        },
        answer: {
          en: `Do not alter meals or medication schedules without direct instructions from a doctor. Confirm any appointment instructions with reception at ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
          te: `వైద్యుల సూచన లేకుండా ఆహారం లేదా మందుల సమయాలను మార్చుకోవద్దు. వివరాలకు ${HOSPITAL_CONFIG.contact.primaryDisplay} లో అడగండి.`,
        },
      },
    ],
    editorialLayoutVariant: 'metabolic',
    seo: {
      title: {
        en: 'Endocrinology | Elite Hospital Tirupati',
        te: 'హార్మోన్ల సంబంధిత వైద్యం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'Endocrinology consultation information for thyroid, blood sugar, and hormonal health at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో థైరాయిడ్, మధుమేహం మరియు హార్మోన్ వైద్య సంప్రదింపుల వివరాలు.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general educational draft',
    verificationStatus: 'provisional',
    medicalReviewStatus: 'pending_medical_review',
    reviewerReference: null,
    lastReviewedAt: null,
    publicationStatus: 'published',
  },
  {
    id: 'spec-physiotherapy',
    slug: 'physiotherapy',
    order: 6,
    name: {
      en: 'Physiotherapy',
      te: 'ఫిజియోథెరపీ',
    },
    alternativeTerms: {
      en: ['physiotherapy', 'physical therapy', 'rehab', 'rehabilitation', 'mobility', 'recovery'],
      te: ['ఫిజియోథెరపీ', 'భౌతిక చికిత్స', 'పునరుద్ధరణ'],
    },
    headline: {
      en: 'Support for movement and physical recovery.',
      te: 'కదలిక మరియు శారీరక పునరుద్ధరణకు సహాయం.',
    },
    shortDescription: {
      en: 'Movement support, physical rehabilitation, and recovery consultations.',
      te: 'కదలికల సహాయం మరియు భౌతిక పునరుద్ధరణ సంప్రదింపులు.',
    },
    introduction: [
      {
        en: 'Physiotherapy focuses on supporting safe physical movement, strength restoration, and recovery following joint pain, injury, or surgical procedures.',
        te: 'కీళ్ల నొప్పులు, గాయాలు లేదా శస్త్రచికిత్స తర్వాత సురక్షితమైన కదలికలు మరియు శక్తిని తిరిగి పొందడానికి ఫిజియోథెరపీ సహాయపడుతుంది.',
      },
    ],
    generalConsultationInfo: {
      en: 'An initial physiotherapy assessment evaluates mobility range, posture, and existing orthopaedic or medical notes before planning guided sessions.',
      te: 'ప్రాథమిక పరీక్షలో కదలికల సామర్థ్యం మరియు వైద్య నివేదికలను పరిశీలించి తగిన వ్యాయామ మార్గదర్శనం ఇస్తారు.',
    },
    reasonsToConsult: [
      { en: 'Post-operative mobility and recovery support', te: 'శస్త్రచికిత్స తర్వాత కదలికల పునరుద్ధరణ సహాయం' },
      { en: 'Musculoskeletal rehabilitation enquiries', te: 'కండరాలు మరియు కీళ్ల పునరుద్ధరణ విచారణలు' },
      { en: 'Guided physical therapy assessment', te: 'భౌతిక చికిత్స మూల్యాంకనం' },
      { en: 'Support for safe daily physical movement', te: 'రోజువారీ కదలికలను సులభతరం చేయడానికి సహాయం' },
    ],
    approvedHospitalServices: [
      { en: 'Listed Speciality: Physiotherapy (provisional)', te: 'జాబితా చేసిన విభాగం: ఫిజియోథెరపీ (తాత్కాలికం)' },
      { en: 'Listed Service: Physical Therapy (provisional)', te: 'జాబితా చేసిన సేవ: ఫిజికల్ థెరపీ (తాత్కాలికం)' },
    ],
    relatedTreatmentSlugs: ['physical-therapy'],
    relatedSpecialitySlugs: ['orthopaedics', 'rheumatology'],
    heroImageAssetId: 'img-spec-physiotherapy',
    supportingImageAssetIds: ['img-spec-physiotherapy-support'],
    preparationNotes: SHARED_CONSULTATION_PREPARATION_NOTES,
    faqs: [
      {
        id: 'physio-referral',
        question: {
          en: 'Do I need a doctor referral before visiting Physiotherapy?',
          te: 'ఫిజియోథెరపీ కోసం వైద్యుల రిఫరల్ అవసరమా?',
        },
        answer: {
          en: `If you have orthopaedic notes or surgical discharge instructions, please bring them. Contact reception on ${HOSPITAL_CONFIG.contact.primaryDisplay} to confirm scheduling.`,
          te: `మీ వద్ద ఆర్థోపెడిక్ నోట్స్ ఉంటే తీసుకురండి. సమయాల నిర్ధారణకు ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
        },
      },
    ],
    editorialLayoutVariant: 'rehabilitation',
    seo: {
      title: {
        en: 'Physiotherapy | Elite Hospital Tirupati',
        te: 'ఫిజియోథెరపీ | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'Physiotherapy and physical therapy consultation guidance at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో ఫిజియోథెరపీ మరియు పునరుద్ధరణ సహాయ సమాచారం.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general educational draft',
    verificationStatus: 'provisional',
    medicalReviewStatus: 'pending_medical_review',
    reviewerReference: null,
    lastReviewedAt: null,
    publicationStatus: 'published',
  },
  {
    id: 'spec-psychiatry',
    slug: 'psychiatry',
    order: 7,
    name: {
      en: 'Psychiatry',
      te: 'మానసిక వైద్యం',
    },
    alternativeTerms: {
      en: ['psychiatry', 'mental health', 'emotional wellbeing', 'anxiety', 'mood', 'sleep'],
      te: ['సైకియాట్రీ', 'మానసిక ఆరోగ్యం', 'నిద్ర', 'ఆందోళన'],
    },
    headline: {
      en: 'Support for mental and emotional health.',
      te: 'మానసిక మరియు భావోద్వేగ ఆరోగ్యానికి గౌరవప్రదమైన సహాయం.',
    },
    shortDescription: {
      en: 'Confidential, respectful consultations for mental and emotional wellbeing.',
      te: 'మానసిక మరియు భావోద్వేగ ఆరోగ్య సమస్యలకు గోప్యమైన వైద్య సంప్రదింపులు.',
    },
    introduction: [
      {
        en: 'Mental and emotional health are vital components of overall wellbeing. Seeking a medical consultation is a constructive, confidential step toward understanding and caring for these concerns.',
        te: 'సంపూర్ణ ఆరోగ్యంలో మానసిక ఆరోగ్యం కీలక భాగం. మానసిక ఆరోగ్య సంప్రదింపు తీసుకోవడం గోప్యమైన మరియు సానుకూలమైన అడుగు.',
      },
    ],
    generalConsultationInfo: {
      en: 'Psychiatry consultations take place in a private, respectful clinical setting. Do not enter personal mental health histories into public online forms.',
      te: 'సంప్రదింపులు ప్రైవేట్ మరియు గౌరవప్రదమైన వాతావరణంలో జరుగుతాయి. దయచేసి ఆన్‌లైన్ ఫారమ్‌లలో వ్యక్తిగత మానసిక వివరాలను రాయవద్దు.',
    },
    reasonsToConsult: [
      { en: 'General mental health and emotional wellbeing consultation', te: 'మానసిక ఆరోగ్యం మరియు భావోద్వేగ సంరక్షణ సంప్రదింపు' },
      { en: 'Persistent mood or anxiety-related concerns', te: 'నిరంతర మానసిక ఆందోళన లేదా మనోభావ మార్పులు' },
      { en: 'Sleep pattern disturbances affecting daily rest', te: 'దైనందిన విశ్రాంతిని ప్రభావితం చేసే నిద్ర సమస్యలు' },
      { en: 'Respectful follow-up psychiatric evaluation', te: 'నిరంతర మానసిక ఆరోగ్య వైద్య పర్యవేక్షణ' },
    ],
    approvedHospitalServices: [
      { en: 'Listed Speciality: Psychiatry (provisional)', te: 'జాబితా చేసిన విభాగం: మానసిక వైద్యం (తాత్కాలికం)' },
    ],
    relatedTreatmentSlugs: [],
    relatedSpecialitySlugs: ['general-medicine'],
    heroImageAssetId: 'img-spec-psychiatry',
    supportingImageAssetIds: ['img-patient-guide-assistance'],
    preparationNotes: SHARED_CONSULTATION_PREPARATION_NOTES,
    faqs: [
      {
        id: 'psych-confidential',
        question: {
          en: 'How can I request a private Psychiatry appointment?',
          te: 'మానసిక వైద్య విభాగంలో ప్రైవేట్ అపాయింట్‌మెంట్ ఎలా తీసుకోవాలి?',
        },
        answer: {
          en: `Call reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} to enquire about OPD timings without needing to explain personal clinical details over public web forms.`,
          te: `ఆన్‌లైన్ ఫారమ్‌లలో వ్యక్తిగత వివరాలు ఇవ్వకుండానే ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేసి ఓపీడీ వేళలు తెలుసుకోవచ్చు.`,
        },
      },
    ],
    requiresEmergencyCrisisNote: true,
    editorialLayoutVariant: 'calm_mental_health',
    seo: {
      title: {
        en: 'Psychiatry | Elite Hospital Tirupati',
        te: 'మానసిక వైద్యం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'Confidential Psychiatry consultation information at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో గోప్యమైన మానసిక ఆరోగ్య సంప్రదింపు వివరాలు.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general educational draft',
    verificationStatus: 'provisional',
    medicalReviewStatus: 'pending_medical_review',
    reviewerReference: null,
    lastReviewedAt: null,
    publicationStatus: 'published',
  },
  {
    id: 'spec-rheumatology',
    slug: 'rheumatology',
    order: 8,
    name: {
      en: 'Rheumatology',
      te: 'కీళ్ల వాపు మరియు సంబంధిత వ్యాధుల వైద్యం',
    },
    alternativeTerms: {
      en: ['rheumatology', 'arthritis', 'joint stiffness', 'autoimmune', 'inflammation'],
      te: ['రుమటాలజీ', 'కీళ్లవాతం', 'కీళ్ల వాపు', 'ఆర్థరైటిస్'],
    },
    headline: {
      en: 'Consultations for joint and autoimmune-related concerns.',
      te: 'కీళ్ల వాపు మరియు ఆటోఇమ్యూన్ సమస్యలకు వైద్య సంప్రదింపులు.',
    },
    shortDescription: {
      en: 'Medical consultations for joint stiffness, inflammation, and autoimmune concerns.',
      te: 'కీళ్ల వాపు, బిగుతు మరియు ఆటోఇమ్యూన్ సమస్యలకు సంప్రదింపులు.',
    },
    introduction: [
      {
        en: 'Rheumatology addresses medical evaluation of persistent joint swelling, stiffness, inflammatory musculoskeletal concerns, and autoimmune conditions.',
        te: 'నిరంతర కీళ్ల వాపు, బిగుతు మరియు ఆటోఇమ్యూన్ సంబంధిత కీళ్ల సమస్యలను రుమటాలజీ విభాగం పరిశీలిస్తుంది.',
      },
    ],
    generalConsultationInfo: {
      en: 'Consultants review symptom patterns, prior blood test reports, and general medical history to guide ongoing evaluation.',
      te: 'లక్షణాలు, మునుపటి రక్త పరీక్ష నివేదికలు మరియు ఆరోగ్య చరిత్ర ఆధారంగా వైద్యులు సలహా అందిస్తారు.',
    },
    reasonsToConsult: [
      { en: 'Persistent joint discomfort or joint stiffness', te: 'నిరంతర కీళ్ల నొప్పి లేదా కీళ్ల బిగుతు' },
      { en: 'Inflammatory joint-related medical enquiries', te: 'కీళ్ల వాపు సంబంధిత వైద్య విచారణలు' },
      { en: 'Autoimmune-related consultation and follow-up', te: 'ఆటోఇమ్యూన్ సమస్యల సంప్రదింపు మరియు పర్యవేక్షణ' },
      { en: 'Coordinated medical review alongside physiotherapy', te: 'ఫిజియోథెరపీతో సమన్వయ వైద్య మూల్యాంకనం' },
    ],
    approvedHospitalServices: [
      { en: 'Listed Speciality: Rheumatology (provisional)', te: 'జాబితా చేసిన విభాగం: కీళ్ల వాపు వైద్యం (తాత్కాలికం)' },
    ],
    relatedTreatmentSlugs: [],
    relatedSpecialitySlugs: ['orthopaedics', 'physiotherapy', 'general-medicine'],
    heroImageAssetId: 'img-spec-rheumatology',
    supportingImageAssetIds: ['img-treatment-joint-care'],
    preparationNotes: SHARED_CONSULTATION_PREPARATION_NOTES,
    faqs: [
      {
        id: 'rheum-diff',
        question: {
          en: 'How does Rheumatology relate to Orthopaedics or Physiotherapy?',
          te: 'రుమటాలజీ మరియు ఆర్థోపెడిక్స్ మధ్య తేడా ఏమిటి?',
        },
        answer: {
          en: 'Each speciality focuses on distinct clinical areas and is not interchangeable. Reception can help confirm which department consultant matches your referral.',
          te: 'ప్రతి విభాగం ప్రత్యేక వైద్య అంశాలపై దృష్టి పెడుతుంది. మీకు తగిన విభాగం తెలుసుకోవడానికి రిసెప్షన్‌ను సంప్రదించవచ్చు.',
        },
      },
    ],
    editorialLayoutVariant: 'autoimmune',
    seo: {
      title: {
        en: 'Rheumatology | Elite Hospital Tirupati',
        te: 'కీళ్ల వాపు మరియు సంబంధిత వ్యాధుల వైద్యం | ఎలైట్ హాస్పిటల్ తిరుపతి',
      },
      description: {
        en: 'Rheumatology consultation guidance for joint inflammation and autoimmune concerns at Elite Hospital, Tirupati.',
        te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో కీళ్ల వాపు మరియు ఆటోఇమ్యూన్ వైద్య సంప్రదింపుల సమాచారం.',
      },
    },
    contentSource: 'Elite Hospital intake specification & general educational draft',
    verificationStatus: 'provisional',
    medicalReviewStatus: 'pending_medical_review',
    reviewerReference: null,
    lastReviewedAt: null,
    publicationStatus: 'published',
  },
];

const APPROVED_SPECIALITY_SLUGS: ReadonlySet<SpecialitySlug> = new Set([
  'orthopaedics',
  'gynaecology-and-obstetrics',
  'general-medicine',
  'dermatology',
  'endocrinology',
  'physiotherapy',
  'psychiatry',
  'rheumatology',
]);

/**
 * Central Speciality Publication Policy.
 * Blocks unpublished, draft, or unapproved speciality slugs from appearing on public routes or sitemaps.
 */
export function isSpecialityPublished(record: SpecialityContentRecord): boolean {
  if (record.publicationStatus !== 'published') {
    return false;
  }
  return APPROVED_SPECIALITY_SLUGS.has(record.slug);
}

export function getPublishedSpecialities(
  records: ReadonlyArray<SpecialityContentRecord> = SPECIALITY_CONTENT_REPOSITORY,
): ReadonlyArray<SpecialityContentRecord> {
  return records
    .filter(isSpecialityPublished)
    .slice()
    .sort((a, b) => a.order - b.order);
}

export function getPublishedSpecialityBySlug(
  slug: string,
  records: ReadonlyArray<SpecialityContentRecord> = SPECIALITY_CONTENT_REPOSITORY,
): SpecialityContentRecord | undefined {
  return records.find((record) => record.slug === slug && isSpecialityPublished(record));
}
