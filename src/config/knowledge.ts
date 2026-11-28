import type { ApprovedKnowledgeSourceType } from '@/domain/knowledge/types';
import type { SpecialitySlug } from '@/types/hospital';

export interface KnowledgeChunkingConfig {
  /** Initial engineering defaults — calibrate with runtime evaluation before locking. */
  readonly targetChunkTokens: number;
  readonly maxChunkTokens: number;
  readonly overlapTokens: number;
  readonly shortFactNoOverlapMaxTokens: number;
}

export const DEFAULT_KNOWLEDGE_CHUNKING_CONFIG: KnowledgeChunkingConfig = {
  targetChunkTokens: 380,
  maxChunkTokens: 700,
  overlapTokens: 60,
  shortFactNoOverlapMaxTokens: 160,
} as const;

export interface KnowledgeRetrievalConfig {
  readonly candidateFetchLimit: number;
  readonly finalContextLimit: number;
  readonly defaultContextTokenBudget: number;
  readonly rrfK: number;
  readonly minKeywordRelevance: number;
  readonly minVectorCosineSimilarity: number;
  readonly minHybridScore: number;
  readonly maxQueryLengthChars: number;
  readonly cacheTtlSeconds: number;
}

export const DEFAULT_KNOWLEDGE_RETRIEVAL_CONFIG: KnowledgeRetrievalConfig = {
  candidateFetchLimit: 12,
  finalContextLimit: 5,
  defaultContextTokenBudget: 2000,
  rrfK: 60,
  minKeywordRelevance: 0.12,
  minVectorCosineSimilarity: 0.25,
  minHybridScore: 0.015,
  maxQueryLengthChars: 500,
  cacheTtlSeconds: 300,
} as const;

export const KNOWLEDGE_EVALUATION_ACCEPTANCE_TARGETS = {
  /** Proposed governance targets — NOT measured achievements; evaluate in Prompts 26–30. */
  targetRecallAt5: 0.85,
  targetPrecisionAt3: 0.75,
  targetMeanReciprocalRank: 0.75,
  targetUnpublishedExclusionRate: 1.0,
  targetPrivateDataExclusionRate: 1.0,
  targetAbstentionAccuracyOnUnsupportedQueries: 0.95,
} as const;

export const PROHIBITED_KNOWLEDGE_CMS_PREFIXES = [
  'patient',
  'appointment',
  'enquiry',
  'staff',
  'audit',
  'verification_challenge',
  'privacy_acknowledgement',
  'leave_internal',
  'credentials',
] as const;

export const HIGH_AUTHORITY_SOURCE_PRECEDENCE: ReadonlyArray<ApprovedKnowledgeSourceType> = [
  'hospital_fact',
  'appointment_request_policy',
  'opd_schedule_policy',
  'contact_information',
  'hospital_announcement',
  'hospital_facility',
  'speciality_profile',
  'consultant_profile',
  'treatment_guide',
  'faq_entry',
  'patient_guide',
  'admission_policy',
  'insurance_guidance',
  'health_checkup_guidance',
  'hospital_introduction',
  'consultation_policy',
  'health_education_article',
] as const;

export interface QueryAliasMapping {
  readonly canonicalTerms: ReadonlyArray<string>;
  readonly aliases: ReadonlyArray<string>;
  readonly intentHint?:
    | 'hospital_location'
    | 'hospital_contact'
    | 'opd_timings'
    | 'appointment_process'
    | 'facilities_xray'
    | 'facilities_pharmacy'
    | 'facilities_icu'
    | 'facilities_beds'
    | 'insurance'
    | 'health_checkups'
    | 'speciality'
    | 'emergency_notice';
  readonly specialityHint?: SpecialitySlug;
}

/**
 * Deterministic bilingual EN/TE + Telugu transliteration alias dictionary
 * avoiding LLM translation or query-rewriting calls on ordinary hospital queries.
 */
export const HOSPITAL_QUERY_ALIAS_DICTIONARY: ReadonlyArray<QueryAliasMapping> = [
  {
    canonicalTerms: ['address', 'location', 'directions', 'tirupati'],
    aliases: [
      'where is elite hospital',
      'hospital location',
      'hospital address',
      'reddy colony',
      'ఎలైట్ హాస్పిటల్ ఎక్కడ ఉంది',
      'చిరునామా',
      'అడ్రస్',
      'హాస్పిటల్ అడ్రస్',
      'ఎక్కడ',
      'ekkada',
      'address enti',
      'location cheppandi',
    ],
    intentHint: 'hospital_location',
  },
  {
    canonicalTerms: ['phone', 'contact', 'telephone', 'reception', 'call'],
    aliases: [
      'phone number',
      'contact number',
      'reception number',
      'helpline',
      'ఫోన్ నంబర్',
      'సంప్రదింపు',
      'కాంటాక్ట్ నంబర్',
      'రిసెప్షన్',
      'హాస్పిటల్ ఫోన్ నంబర్ ఏమిటి',
      'phone number enti',
      'number cheppandi',
    ],
    intentHint: 'hospital_contact',
  },
  {
    canonicalTerms: ['opd', 'timings', 'hours', 'open', 'schedule'],
    aliases: [
      'opd timings',
      'opd timings enti',
      'opening hours',
      'hospital timings',
      'morning',
      'evening',
      'ఓపీ',
      'ఓపీడీ',
      'ఓపీ సమయాలు ఏమిటి',
      'సమయాలు',
      'టైమింగ్స్',
      'వేళలు',
      'op timings',
      'timings enti',
    ],
    intentHint: 'opd_timings',
  },
  {
    canonicalTerms: ['appointment', 'booking', 'consultation', 'request', 'visit'],
    aliases: [
      'doctor appointment',
      'doctor appointment kavali',
      'appointment kavali',
      'book appointment',
      'request appointment',
      'online consultation',
      'అపాయింట్మెంట్',
      'డాక్టర్ అపాయింట్మెంట్',
      'అపాయింట్మెంట్ ఎలా తీసుకోవాలి',
      'సంప్రదింపు',
      'appointment ela teesukovali',
      'doctor booking',
    ],
    intentHint: 'appointment_process',
  },
  {
    canonicalTerms: ['x-ray', 'xray', 'imaging', 'radiology'],
    aliases: [
      'x ray',
      'xray',
      'x-ray facility',
      'ఎక్స్-రే',
      'ఎక్స్ రే',
      'ఎక్స్రే',
    ],
    intentHint: 'facilities_xray',
  },
  {
    canonicalTerms: ['pharmacy', 'medicines', 'medical shop'],
    aliases: ['pharmacy', 'medicines', 'ఫార్మసీ', 'మందులు'],
    intentHint: 'facilities_pharmacy',
  },
  {
    canonicalTerms: ['icu', 'intensive care', 'beds', 'hospital beds'],
    aliases: [
      'icu beds',
      'total beds',
      'bed capacity',
      'ఐసీయూ',
      'పడకలు',
      '100 beds',
      '10 icu',
    ],
    intentHint: 'facilities_icu',
  },
  {
    canonicalTerms: ['insurance', 'billing', 'cashless'],
    aliases: ['insurance', 'health insurance', 'cashless', 'బీమా', 'బిల్లింగ్'],
    intentHint: 'insurance',
  },
  {
    canonicalTerms: ['health checkup', 'preventive checkup', 'master health'],
    aliases: [
      'health checkup',
      'health checkups',
      'checkup package',
      'ఆరోగ్య పరీక్షలు',
      'ఆరోగ్య పరీక్ష',
    ],
    intentHint: 'health_checkups',
  },
  {
    canonicalTerms: ['emergency', '112', 'urgent', '24 hours'],
    aliases: ['emergency', 'ambulance', '112', 'అత్యవసర', 'ఎమర్జెన్సీ'],
    intentHint: 'emergency_notice',
  },
  {
    canonicalTerms: ['orthopaedics', 'bone', 'joint', 'knee'],
    aliases: ['orthopaedics', 'orthopedics', 'bone', 'joint', 'ఎముకలు', 'కీళ్ళు'],
    intentHint: 'speciality',
    specialityHint: 'orthopaedics',
  },
  {
    canonicalTerms: ['gynaecology', 'obstetrics', 'womens health', 'pregnancy'],
    aliases: ['gynaecology', 'obstetrics', 'maternity', 'గైనకాలజీ', 'ప్రసూతి'],
    intentHint: 'speciality',
    specialityHint: 'gynaecology-and-obstetrics',
  },
  {
    canonicalTerms: ['physiotherapy', 'rehabilitation', 'physio'],
    aliases: ['physiotherapy', 'rehab', 'ఫిజియోథెరపీ'],
    intentHint: 'speciality',
    specialityHint: 'physiotherapy',
  },
  {
    canonicalTerms: ['general medicine', 'physician'],
    aliases: ['general medicine', 'general physician', 'జనరల్ మెడిసిన్'],
    intentHint: 'speciality',
    specialityHint: 'general-medicine',
  },
  {
    canonicalTerms: ['dermatology', 'skin'],
    aliases: ['dermatology', 'skin', 'చర్మ వ్యాధులు'],
    intentHint: 'speciality',
    specialityHint: 'dermatology',
  },
  {
    canonicalTerms: ['endocrinology', 'diabetes', 'thyroid'],
    aliases: ['endocrinology', 'diabetes', 'thyroid', 'ఎండోక్రైనాలజీ', 'మధుమేహం'],
    intentHint: 'speciality',
    specialityHint: 'endocrinology',
  },
  {
    canonicalTerms: ['psychiatry', 'mental health'],
    aliases: ['psychiatry', 'mental health', 'సైకియాట్రీ'],
    intentHint: 'speciality',
    specialityHint: 'psychiatry',
  },
  {
    canonicalTerms: ['rheumatology', 'arthritis', 'autoimmune'],
    aliases: ['rheumatology', 'arthritis', 'రుమటాలజీ'],
    intentHint: 'speciality',
    specialityHint: 'rheumatology',
  },
];
