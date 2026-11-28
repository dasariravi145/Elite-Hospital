import type { TreatmentOrServiceRecord, VerificationMetadata } from '@/types/hospital';

const PROVISIONAL_TREATMENT_META: VerificationMetadata = {
  sourceReference: 'Initial hospital intake brief (supplied procedures and services)',
  verificationStatus: 'provisional',
  lastVerifiedAt: null,
  verificationNote:
    'Availability, clinical eligibility, and preparation guidance require specialist consultation and management confirmation.',
};

export const TREATMENTS_AND_SERVICES_REGISTRY: ReadonlyArray<TreatmentOrServiceRecord> = [
  {
    slug: 'bariatric-surgery',
    category: 'procedure',
    name: {
      en: 'Bariatric Surgery',
      te: 'అధిక బరువు తగ్గించేందుకు చేసే శస్త్రచికిత్స',
    },
    summary: {
      en: 'General surgical consultation and individual clinical eligibility assessment.',
      te: 'వైద్య అర్హత ఆధారంగా అధిక బరువు మరియు జీవక్రియ నిర్వహణ కోసం శస్త్రచికిత్స సంప్రదింపులు.',
    },
    specialitySlugs: [],
    verification: PROVISIONAL_TREATMENT_META,
  },
  {
    slug: 'caesarean-delivery',
    category: 'procedure',
    name: {
      en: 'Caesarean Delivery',
      te: 'సిజేరియన్ ప్రసవం',
    },
    summary: {
      en: 'Obstetric surgical delivery care coordinated with maternal assessment.',
      te: 'తల్లి మరియు శిశువు పర్యవేక్షణతో ప్రసూతి శస్త్రచికిత్స సంరక్షణ.',
    },
    specialitySlugs: ['gynaecology-and-obstetrics'],
    verification: PROVISIONAL_TREATMENT_META,
  },
  {
    slug: 'hip-replacement',
    category: 'procedure',
    name: {
      en: 'Hip Replacement',
      te: 'తుంటి కీలు మార్పిడి',
    },
    summary: {
      en: 'Orthopaedic hip joint evaluation, surgical discussion, and rehabilitation planning.',
      te: 'తుంటి కీలు పరీక్ష, శస్త్రచికిత్స ప్రణాళిక మరియు అనంతర ఫిజియోథెరపీ సహాయం.',
    },
    specialitySlugs: ['orthopaedics'],
    verification: PROVISIONAL_TREATMENT_META,
  },
  {
    slug: 'joint-replacement',
    category: 'procedure',
    name: {
      en: 'Joint Replacement',
      te: 'కీలు మార్పిడి',
    },
    summary: {
      en: 'Orthopaedic assessment for joint conditions alongside structured rehabilitation planning.',
      te: 'దెబ్బతిన్న కీళ్లకు ఆర్థోపెడిక్ మూల్యాంకనం మరియు పునరుద్ధరణ ప్రణాళిక.',
    },
    specialitySlugs: ['orthopaedics'],
    verification: PROVISIONAL_TREATMENT_META,
  },
  {
    slug: 'knee-replacement',
    category: 'procedure',
    name: {
      en: 'Knee Replacement',
      te: 'మోకాలి కీలు మార్పిడి',
    },
    summary: {
      en: 'Orthopaedic knee replacement consultation and mobility recovery support.',
      te: 'మోకాలి కీలు మార్పిడి సంప్రదింపులు మరియు నడక పునరుద్ధరణ సహాయం.',
    },
    specialitySlugs: ['orthopaedics'],
    verification: PROVISIONAL_TREATMENT_META,
  },
  {
    slug: 'physical-therapy',
    category: 'procedure',
    name: {
      en: 'Physical Therapy',
      te: 'ఫిజియోథెరపీ',
    },
    summary: {
      en: 'Supervised physical movement support and recovery assessment.',
      te: 'గాయాలు, కీళ్ల నొప్పులు లేదా శస్త్రచికిత్స తర్వాత కదలికల పునరుద్ధరణకు వ్యాయామ చికిత్స.',
    },
    specialitySlugs: ['physiotherapy'],
    verification: PROVISIONAL_TREATMENT_META,
  },
  {
    slug: 'plastic-surgery',
    category: 'procedure',
    name: {
      en: 'Plastic Surgery',
      te: 'ప్లాస్టిక్ సర్జరీ',
    },
    summary: {
      en: 'Reconstructive and restorative surgical consultation subject to specialist evaluation.',
      te: 'వైద్య నిపుణుల పరీక్ష ఆధారంగా పునర్నిర్మాణ శస్త్రచికిత్స సంప్రదింపులు.',
    },
    specialitySlugs: [],
    verification: PROVISIONAL_TREATMENT_META,
  },
  {
    slug: 'skin-grafting',
    category: 'procedure',
    name: {
      en: 'Skin Grafting',
      te: 'చర్మ మార్పిడి',
    },
    summary: {
      en: 'Reconstructive skin closure consultation guided by specialist medical assessment.',
      te: 'గాయాల పునరుద్ధరణ మరియు చర్మ మార్పిడి శస్త్రచికిత్స సంప్రదింపు.',
    },
    specialitySlugs: [],
    verification: PROVISIONAL_TREATMENT_META,
  },
  {
    slug: 'pharmacy',
    category: 'diagnostic_support',
    name: {
      en: 'Pharmacy',
      te: 'ఫార్మసీ (మందుల విభాగం)',
    },
    summary: {
      en: 'On-campus hospital pharmacy dispensing prescribed medicines for outpatients and inpatients.',
      te: 'ఓపీడీ మరియు ఇన్‌పేషెంట్ రోగులకు వైద్యుల సూచన మేరకు మందులు అందించే ఆసుపత్రి ఫార్మసీ.',
    },
    specialitySlugs: ['general-medicine'],
    verification: PROVISIONAL_TREATMENT_META,
  },
  {
    slug: 'x-ray',
    category: 'diagnostic_support',
    name: {
      en: 'X-ray',
      te: 'ఎక్స్-రే సేవలు',
    },
    summary: {
      en: 'On-site radiographic imaging supporting orthopaedic, respiratory, and general diagnostic consultations.',
      te: 'ఆర్థోపెడిక్ మరియు సాధారణ వైద్య పరీక్షలకు సహాయపడే ఆసుపత్రి ఎక్స్-రే విభాగం.',
    },
    specialitySlugs: ['orthopaedics', 'general-medicine'],
    verification: PROVISIONAL_TREATMENT_META,
  },
];

export const LISTED_PROCEDURES = TREATMENTS_AND_SERVICES_REGISTRY.filter(
  (item) => item.category === 'procedure',
);

export const LISTED_SUPPORT_SERVICES = TREATMENTS_AND_SERVICES_REGISTRY.filter(
  (item) => item.category === 'diagnostic_support',
);
