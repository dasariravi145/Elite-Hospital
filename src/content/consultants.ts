import { HOSPITAL_CONFIG } from '@/config/hospital';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import type {
  ConsultantDomainRecord,
  ConsultantScheduleException,
  ConsultantScheduleRule,
} from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';

/**
 * Central approved consultant repository for Elite Hospital, Tirupati.
 * Strictly empty until hospital management provides written confirmation for each
 * consultant identity, medical degree, registration, consent-approved portrait, and OPD timing.
 * Never populate with fictional doctors, review excerpts, or unverified profiles.
 */
export const CONSULTANT_CONTENT_REPOSITORY: ReadonlyArray<ConsultantDomainRecord> = [];

export const CONSULTANT_SCHEDULE_RULES: ReadonlyArray<ConsultantScheduleRule> = [];

export const CONSULTANT_SCHEDULE_EXCEPTIONS: ReadonlyArray<ConsultantScheduleException> =
  [];

export interface InternalMissingConsultantChecklistItem {
  specialitySlug: SpecialitySlug;
  requiredArtifacts: ReadonlyArray<string>;
}

/**
 * Internal governance checklist identifying records required from hospital management
 * before publishing consultant profiles per department. Excluded from public patient UI.
 */
export const MISSING_CONSULTANT_RECORDS_CHECKLIST: ReadonlyArray<InternalMissingConsultantChecklistItem> =
  SPECIALITIES_REGISTRY.map((speciality) => ({
    specialitySlug: speciality.slug,
    requiredArtifacts: [
      'Signed consultant identity and Elite Hospital appointment letter confirmation',
      'Verified medical qualifications (degree, institution, year where published)',
      'State Medical Council / NMC registration verification reference',
      'Signed photograph consent before portrait publication',
      'Department-confirmed OPD schedule and fee approval in INR',
    ],
  }));

export interface DoctorDirectoryFaqItem {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
}

export const DOCTOR_DIRECTORY_FAQS: ReadonlyArray<DoctorDirectoryFaqItem> = [
  {
    id: 'doc-find',
    question: {
      en: 'How can I find a consultant at Elite Hospital?',
      te: 'ఎలైట్ హాస్పిటల్ లో వైద్య నిపుణులను ఎలా కనుగొనాలి?',
    },
    answer: {
      en: `You can browse verified consultant profiles here by medical speciality when published, explore our eight departments on the Specialities page, or call reception on ${HOSPITAL_CONFIG.contact.primaryDisplay} for guidance.`,
      te: `ప్రచురించబడిన ధృవీకరించబడిన వైద్యుల వివరాలను ఇక్కడ విభాగాల వారీగా చూడవచ్చు, లేదా ప్రస్తుత సమాచారం కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్‌కు కాల్ చేయవచ్చు.`,
    },
  },
  {
    id: 'doc-timings',
    question: {
      en: "How can I confirm a doctor's consultation timings?",
      te: 'వైద్యుల సంప్రదింపు వేళలను ఎలా నిర్ధారించుకోవాలి?',
    },
    answer: {
      en: `Individual consultant consultation hours vary by speciality and day. Please call Elite Hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} Monday to Saturday before travelling to confirm exact timings.`,
      te: `ప్రతి వైద్య నిపుణుడి ఓపీడీ సమయాలు విభాగాన్ని బట్టి మారుతాయి. ఆసుపత్రికి వచ్చే ముందు ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌కు కాల్ చేసి వేళలను నిర్ధారించుకోండి.`,
    },
  },
  {
    id: 'doc-online-request',
    question: {
      en: 'Can I request an appointment online?',
      te: 'ఆన్‌లైన్‌లో అపాయింట్‌మెంట్ అభ్యర్థించవచ్చా?',
    },
    answer: {
      en: `Online self-service appointment request workflows will open in an upcoming phase. Currently, please call ${HOSPITAL_CONFIG.contact.primaryDisplay} to arrange your OPD consultation with our reception desk.`,
      te: `ఆన్‌లైన్ అపాయింట్‌మెంట్ అభ్యర్థన సౌకర్యం తదుపరి దశలో ప్రారంభమవుతుంది. ప్రస్తుతం అపాయింట్‌మెంట్ కోసం దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
    },
  },
  {
    id: 'doc-general-opd',
    question: {
      en: 'Are all consultants available during general OPD hours?',
      te: 'సాధారణ ఓపీడీ వేళల్లో అందరు వైద్య నిపుణులు అందుబాటులో ఉంటారా?',
    },
    answer: {
      en: 'No. Monday to Saturday 9:30 AM – 1:30 PM and 4:00 PM – 7:30 PM are general hospital OPD hours (provisional). Individual consultant timings may vary and should be confirmed with reception.',
      te: 'కాదు. సోమవారం నుండి శనివారం వరకు ఉదయం 9:30 – 1:30 మరియు సాయంత్రం 4:00 – 7:30 సాధారణ ఓపీడీ వేళలు మాత్రమే. ప్రతి వైద్యుని వ్యక్తిగత వేళలు మారవచ్చు.',
    },
  },
  {
    id: 'doc-fee',
    question: {
      en: 'How can I enquire about consultation fees?',
      te: 'వైద్య సంప్రదింపు రుసుము (Consultation Fee) వివరాలను ఎలా తెలుసుకోవాలి?',
    },
    answer: {
      en: `Where a consultant’s approved fee is not displayed on their public profile, please contact hospital reception on ${HOSPITAL_CONFIG.contact.primaryDisplay} for current consultation fee information.`,
      te: `ప్రొఫైల్‌లో రుసుము వివరాలు లేనప్పుడు దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌ను సంప్రదించి ప్రస్తుత సంప్రదింపు రుసుము తెలుసుకోండి.`,
    },
  },
  {
    id: 'doc-specific-request',
    question: {
      en: 'Can I request a particular consultant?',
      te: 'నేను ఒక నిర్దిష్ట వైద్యుడితో సంప్రదింపు అభ్యర్థించవచ్చా?',
    },
    answer: {
      en: `Yes. You may mention your preferred department or consultant when speaking with our reception team on ${HOSPITAL_CONFIG.contact.primaryDisplay}, and they will confirm current availability.`,
      te: `అవును. ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్‌తో మాట్లాడేటప్పుడు మీకు అవసరమైన విభాగం లేదా వైద్యుని పేరును తెలియజేసి అందుబాటును నిర్ధారించుకోవచ్చు.`,
    },
  },
  {
    id: 'doc-teleconsultation',
    question: {
      en: 'Are online consultations available?',
      te: 'ఆన్‌లైన్ / టెలీ-సంప్రదింపులు అందుబాటులో ఉన్నాయా?',
    },
    answer: {
      en: `Online consultation availability is restricted to consultants and specialities explicitly approved by hospital management. Call ${HOSPITAL_CONFIG.contact.primaryDisplay} to enquire whether your consultation requires an in-person visit.`,
      te: `ఆసుపత్రి యాజమాన్యం ఆమోదించిన విభాగాలకు మాత్రమే ఆన్‌లైన్ సంప్రదింపులు అందుబాటులో ఉంటాయి. వివరాల కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
    },
  },
  {
    id: 'doc-bring',
    question: {
      en: 'What should I carry for my consultation?',
      te: 'వైద్య సంప్రదింపుకు వచ్చేటప్పుడు ఏమి తీసుకురావాలి?',
    },
    answer: {
      en: 'Carry relevant prior medical prescriptions, laboratory or imaging reports if you have them, a list of current medicines, and any questions you wish to ask the consultant.',
      te: 'మీ వద్ద ఉన్న మునుపటి మందుల చీటీలు, పరీక్ష నివేదికలు మరియు ప్రస్తుతం వాడుతున్న మందుల జాబితాను తీసుకురండి.',
    },
  },
];
