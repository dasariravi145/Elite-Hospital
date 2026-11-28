import type { SpecialityRecord, VerificationMetadata } from '@/types/hospital';

const PROVISIONAL_SPECIALITY_META: VerificationMetadata = {
  sourceReference: 'Initial hospital intake brief (supplied specialities list)',
  verificationStatus: 'provisional',
  lastVerifiedAt: null,
  verificationNote:
    'Department scope and consultant roster require confirmation from Elite Hospital management.',
};

export const SPECIALITIES_REGISTRY: ReadonlyArray<SpecialityRecord> = [
  {
    slug: 'orthopaedics',
    order: 1,
    name: {
      en: 'Orthopaedics',
      te: 'ఎముకలు మరియు కీళ్ల వైద్య విభాగం',
    },
    summary: {
      en: 'Bone, joint, and mobility-related clinical consultations and listed joint replacement procedures.',
      te: 'ఎముకలు, కీళ్లు మరియు కదలిక సమస్యలకు వైద్య సంప్రదింపులు.',
    },
    relatedProcedures: ['hip-replacement', 'knee-replacement', 'joint-replacement'],
    verification: PROVISIONAL_SPECIALITY_META,
  },
  {
    slug: 'gynaecology-and-obstetrics',
    order: 2,
    name: {
      en: 'Gynaecology and Obstetrics',
      te: 'స్త్రీ వైద్య మరియు ప్రసూతి విభాగం',
    },
    summary: {
      en: "Women's health consultations, antenatal OPD follow-ups, and maternity support.",
      te: 'మహిళా ఆరోగ్యం మరియు ప్రసూతి సంబంధిత వైద్య సంప్రదింపులు.',
    },
    relatedProcedures: ['caesarean-delivery'],
    verification: PROVISIONAL_SPECIALITY_META,
  },
  {
    slug: 'general-medicine',
    order: 3,
    name: {
      en: 'General Medicine',
      te: 'జనరల్ మెడిసిన్',
    },
    summary: {
      en: 'Primary adult medical consultations for everyday health concerns and ongoing follow-up care.',
      te: 'సాధారణ ఆరోగ్య సమస్యల కోసం ప్రాథమిక వైద్య సంప్రదింపులు.',
    },
    relatedProcedures: [],
    verification: PROVISIONAL_SPECIALITY_META,
  },
  {
    slug: 'dermatology',
    order: 4,
    name: {
      en: 'Dermatology',
      te: 'చర్మ వైద్య విభాగం',
    },
    summary: {
      en: 'Clinical consultations for skin, hair, and nail health concerns.',
      te: 'చర్మం, జుట్టు మరియు గోళ్ల ఆరోగ్య సమస్యలకు వైద్య సంప్రదింపులు.',
    },
    relatedProcedures: [],
    verification: PROVISIONAL_SPECIALITY_META,
  },
  {
    slug: 'endocrinology',
    order: 5,
    name: {
      en: 'Endocrinology',
      te: 'హార్మోన్ల సంబంధిత వైద్య విభాగం',
    },
    summary: {
      en: 'Consultations for hormonal, thyroid, blood sugar, and metabolic health concerns.',
      te: 'హార్మోన్లు, థైరాయిడ్ మరియు జీవక్రియ ఆరోగ్య సమస్యలకు వైద్య సంప్రదింపులు.',
    },
    relatedProcedures: [],
    verification: PROVISIONAL_SPECIALITY_META,
  },
  {
    slug: 'physiotherapy',
    order: 6,
    name: {
      en: 'Physiotherapy',
      te: 'ఫిజియోథెరపీ',
    },
    summary: {
      en: 'Movement support, physical rehabilitation, and post-operative recovery guidance.',
      te: 'కదలికలు, భౌతిక పునరుద్ధరణ మరియు కోలుకునే సహాయం.',
    },
    relatedProcedures: ['physical-therapy'],
    verification: PROVISIONAL_SPECIALITY_META,
  },
  {
    slug: 'psychiatry',
    order: 7,
    name: {
      en: 'Psychiatry',
      te: 'మానసిక వైద్య విభాగం',
    },
    summary: {
      en: 'Confidential, respectful psychiatric consultations for mental and emotional wellbeing.',
      te: 'మానసిక మరియు భావోద్వేగ ఆరోగ్యం కోసం గోప్యమైన వైద్య సంప్రదింపులు.',
    },
    relatedProcedures: [],
    verification: PROVISIONAL_SPECIALITY_META,
  },
  {
    slug: 'rheumatology',
    order: 8,
    name: {
      en: 'Rheumatology',
      te: 'రుమటాలజీ (కీళ్ల వాపు వైద్య విభాగం)',
    },
    summary: {
      en: 'Consultations for persistent joint concerns, inflammation, and autoimmune conditions.',
      te: 'కీళ్ల వాపు మరియు ఆటోఇమ్యూన్ సమస్యలకు ప్రత్యేక వైద్య సంప్రదింపులు.',
    },
    relatedProcedures: [],
    verification: PROVISIONAL_SPECIALITY_META,
  },
];

export function getSpecialityBySlug(slug: string): SpecialityRecord | undefined {
  return SPECIALITIES_REGISTRY.find((item) => item.slug === slug);
}
