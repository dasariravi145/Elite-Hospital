import 'server-only';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import type {
  AssistantIntentCode,
  ConversationSessionEntity,
} from '@/domain/assistant/types';
import { detectQueryLanguage } from '@/services/knowledge/hybrid-retrieval-service';
import type { SpecialitySlug } from '@/types/hospital';
import type { Locale } from '@/types/i18n';

export interface LanguageAndIntentAnalysis {
  readonly detectedLanguage: Locale | 'mixed';
  readonly responseLocale: Locale;
  readonly isTransliteratedTelugu: boolean;
  readonly intent: AssistantIntentCode;
  readonly confidence: 'high' | 'medium' | 'low';
  readonly resolvedSpecialitySlug: SpecialitySlug | null;
  readonly resolvedConsultantSlug: string | null;
  readonly isShortFollowUp: boolean;
}

const TRANSLITERATED_TELUGU_MARKERS =
  /\b(ekkada|undhi|undi|kavali|kaavali|enti|evvaru|eppudu|cheppandi|samayalu|untundha|untunda|elaga|ela|manchi|vastharu|vundha|teeyali|teesukovali)\b/i;

const SPECIALITY_PHRASE_MAP: ReadonlyArray<{
  readonly slug: SpecialitySlug;
  readonly patterns: ReadonlyArray<RegExp>;
}> = [
  {
    slug: 'orthopaedics',
    patterns: [/\b(orthopaedics|orthopedics|ortho|bone|joint|fracture|knee|spine)\b/i, /(?:ఆర్థోపెడిక్స్|ఎముకలు|కీళ్లు|కీళ్ళు)/u],
  },
  {
    slug: 'gynaecology-and-obstetrics',
    patterns: [/\b(gynaecology|gynecology|obstetrics|obgyn|maternity|pregnancy|women'?s\s+health)\b/i, /(?:గైనకాలజీ|ప్రసూతి|మహిళా)/u],
  },
  {
    slug: 'general-medicine',
    patterns: [/\b(general\s+medicine|general\s+physician|physician|fever|general\s+doctor)\b/i, /(?:జనరల్\s*మెడిసిన్|సాధారణ\s*వైద్య)/u],
  },
  {
    slug: 'dermatology',
    patterns: [/\b(dermatology|dermatologist|skin|hair\s+and\s+nail|rash)\b/i, /(?:డెర్మటాలజీ|చర్మ)/u],
  },
  {
    slug: 'endocrinology',
    patterns: [/\b(endocrinology|endocrinologist|diabetes|thyroid|hormone)\b/i, /(?:ఎండోక్రైనాలజీ|మధుమేహం|షుగర్|థైరాయిడ్)/u],
  },
  {
    slug: 'physiotherapy',
    patterns: [/\b(physiotherapy|physio|rehabilitation|rehab|exercise\s+therapy)\b/i, /(?:ఫిజియోథెరపీ|పునరుద్ధరణ)/u],
  },
  {
    slug: 'psychiatry',
    patterns: [/\b(psychiatry|psychiatrist|mental\s+health|depression|anxiety)\b/i, /(?:సైకియాట్రీ|మానసిక)/u],
  },
  {
    slug: 'rheumatology',
    patterns: [/\b(rheumatology|rheumatologist|arthritis|autoimmune|joint\s+inflammation)\b/i, /(?:రుమటాలజీ|కీళ్ల\s*వాపు)/u],
  },
];

export function detectConversationLanguage(input: {
  readonly message: string;
  readonly explicitPreferredLocale?: Locale;
  readonly sessionPreferredLocale?: Locale;
}): {
  readonly detectedLanguage: Locale | 'mixed';
  readonly responseLocale: Locale;
  readonly isTransliteratedTelugu: boolean;
} {
  const base = detectQueryLanguage(input.message);
  const isTransliteratedTelugu = TRANSLITERATED_TELUGU_MARKERS.test(input.message);

  if (input.explicitPreferredLocale) {
    return {
      detectedLanguage: base.detectedLanguage,
      responseLocale: input.explicitPreferredLocale,
      isTransliteratedTelugu,
    };
  }

  if (base.detectedLanguage === 'te') {
    return {
      detectedLanguage: 'te',
      responseLocale: 'te',
      isTransliteratedTelugu: false,
    };
  }

  if (base.detectedLanguage === 'mixed') {
    const teluguChars = (input.message.match(/[\u0C00-\u0C7F]/gu) ?? []).length;
    const latinWords = (input.message.match(/[A-Za-z]{2,}/g) ?? []).length;
    const responseLocale: Locale =
      teluguChars >= Math.max(4, latinWords * 2)
        ? 'te'
        : input.sessionPreferredLocale ?? 'en';
    return {
      detectedLanguage: 'mixed',
      responseLocale,
      isTransliteratedTelugu,
    };
  }

  if (isTransliteratedTelugu) {
    // Respond cleanly in English when query is in Latin script unless session prefers Telugu
    return {
      detectedLanguage: 'mixed',
      responseLocale: input.sessionPreferredLocale ?? 'en',
      isTransliteratedTelugu: true,
    };
  }

  return {
    detectedLanguage: 'en',
    responseLocale: input.sessionPreferredLocale ?? 'en',
    isTransliteratedTelugu: false,
  };
}

function extractSpecialitySlug(text: string): SpecialitySlug | null {
  for (const entry of SPECIALITY_PHRASE_MAP) {
    if (entry.patterns.some((p) => p.test(text))) {
      return entry.slug;
    }
  }
  for (const reg of SPECIALITIES_REGISTRY) {
    if (text.toLowerCase().includes(reg.slug.replace(/-/g, ' '))) {
      return reg.slug;
    }
  }
  return null;
}

/**
 * Deterministic multi-lingual intent & follow-up classifier. Runs in <1ms without any LLM calls.
 */
export function classifyConversationIntent(input: {
  readonly message: string;
  readonly explicitPreferredLocale?: Locale;
  readonly session: ConversationSessionEntity | null;
  readonly consultantSlugs?: ReadonlyArray<{ readonly slug: string; readonly fullName: string }>;
}): LanguageAndIntentAnalysis {
  const nfc = input.message.normalize('NFC').trim();
  const lowered = nfc.toLowerCase();
  const lang = detectConversationLanguage({
    message: nfc,
    explicitPreferredLocale: input.explicitPreferredLocale,
    sessionPreferredLocale: input.session?.preferredLocale,
  });

  const matchedSpeciality = extractSpecialitySlug(nfc);
  let matchedConsultantSlug: string | null = null;
  if (input.consultantSlugs) {
    for (const c of input.consultantSlugs) {
      const bareName = c.fullName.toLowerCase().replace(/^dr\.?\s+/i, '').trim();
      if (
        lowered.includes(c.fullName.toLowerCase()) ||
        (bareName.length >= 4 && lowered.includes(bareName))
      ) {
        matchedConsultantSlug = c.slug;
        break;
      }
    }
  }

  const wordCount = nfc.split(/\s+/u).filter(Boolean).length;
  const hasPreviousContext = Boolean(
    input.session && input.session.recentSafeTurns.length > 0,
  );
  const isShortFollowUp = hasPreviousContext && wordCount <= 5;

  const carriedSpeciality =
    matchedSpeciality ??
    (hasPreviousContext ? input.session?.selectedSpecialitySlug ?? null : null);
  const carriedConsultant =
    matchedConsultantSlug ??
    (hasPreviousContext ? input.session?.selectedConsultantSlug ?? null : null);

  let intent: AssistantIntentCode = 'UNKNOWN';
  let confidence: 'high' | 'medium' | 'low' = 'medium';

  if (
    /^(?:hi+|hello+|hey+|good\s+(?:morning|afternoon|evening)|namaste|namaskaram|నమస్కారం|హలో)[!.,\s]*$/i.test(
      nfc,
    )
  ) {
    intent = 'GREETING';
    confidence = 'high';
  } else if (
    /\b(talk\s+to\s+(?:human|staff|receptionist|person|agent)|speak\s+to\s+someone|human\s+assistance|connect\s+(?:me\s+)?to\s+(?:a\s+)?(?:human|staff|receptionist|person|agent|reception))\b/i.test(
      nfc,
    ) ||
    /(?:రిసెప్షన్‌తో\s*మాట్లాడాలి|సిబ్బందితో\s*మాట్లాడాలి|మనిషితో\s*మాట్లాడాలి)/u.test(nfc)
  ) {
    intent = 'HUMAN_ASSISTANCE';
    confidence = 'high';
  } else if (
    /\b(my\s+appointment|appointment\s+status|track\s+appointment|check\s+booking|reference\s+code)\b/i.test(
      nfc,
    ) ||
    /(?:అపాయింట్మెంట్\s*స్థితి|ట్రాక్)/u.test(nfc)
  ) {
    intent = 'APPOINTMENT_STATUS_ASSISTANCE';
    confidence = 'high';
  } else if (
    /\b(reschedule|change\s+appointment\s+date|postpone\s+appointment)\b/i.test(nfc) ||
    /(?:రీషెడ్యూల్|తేదీ\s*మార్చాలి)/u.test(nfc)
  ) {
    intent = 'APPOINTMENT_RESCHEDULING_ASSISTANCE';
    confidence = 'high';
  } else if (
    /\b(cancel\s+(?:my\s+)?appointment|appointment\s+cancellation)\b/i.test(nfc) ||
    /(?:రద్దు\s*చేయాలి|క్యాన్సిల్)/u.test(nfc)
  ) {
    intent = 'APPOINTMENT_CANCELLATION_ASSISTANCE';
    confidence = 'high';
  } else if (
    /\b(online\s+consultation|video\s+consult(?:ation)?|teleconsult(?:ation)?)\b/i.test(nfc) ||
    /(?:ఆన్‌లైన్\s*(?:సంప్రదింపు|కన్సల్టేషన్)|వీడియో\s*కన్సల్టేషన్)/u.test(nfc)
  ) {
    intent = 'ONLINE_CONSULTATION_ENQUIRY';
    confidence = 'high';
  } else if (
    /\b(available\s+today|available\s+tomorrow|free\s+slots?|slots?\s+available|doctor\s+available|when\s+is\s+dr)/i.test(
      nfc,
    ) ||
    /(?:డాక్టర్\s*అందుబాటులో|ఖాళీ\s*స్లాట్లు|ఈరోజు\s*ఉంటారా)/u.test(nfc)
  ) {
    intent = 'CONSULTANT_AVAILABILITY';
    confidence = 'high';
  } else if (
    /\b(book\s+(?:an?\s+)?appointment|appointment\s+(?:kavali|kaavali|booking|request)|schedule\s+(?:a\s+)?visit|take\s+appointment)\b/i.test(
      nfc,
    ) ||
    /(?:అపాయింట్మెంట్\s*(?:కావాలి|బుక్|ఎలా)|సంప్రదింపు\s*కోసం\s*అభ్యర్థించ)/u.test(nfc)
  ) {
    intent = 'APPOINTMENT_REQUEST';
    confidence = 'high';
  } else if (
    /\b(where\s+is|location|address|directions|how\s+to\s+reach|colony|prakasam\s+road|ekkada)\b/i.test(
      nfc,
    ) ||
    /(?:ఎక్కడ\s*ఉంది|చిరునామా|అడ్రస్|దారి)/u.test(nfc)
  ) {
    intent = 'HOSPITAL_LOCATION';
    confidence = 'high';
  } else if (
    /\b(phone\s*number|contact\s*number|telephone|helpline|call\s+number|reception\s+number)\b/i.test(
      nfc,
    ) ||
    /(?:ఫోన్\s*నంబర్|కాంటాక్ట్\s*నంబర్|సంప్రదింపు\s*నంబర్)/u.test(nfc)
  ) {
    intent = 'HOSPITAL_CONTACT';
    confidence = 'high';
  } else if (
    /\b(opd\s*timings?|op\s*timings?|opening\s+hours|hospital\s+timings?|sunday\s+(?:hospital\s+)?open|morning\s+opd|evening\s+opd|working\s+hours|timings?\s+enti)\b/i.test(
      nfc,
    ) ||
    /(?:ఓపీడీ|ఓపీ\s*సమయాలు|సమయాలు|వేళలు|ఆదివారం)/u.test(nfc)
  ) {
    intent = 'OPD_TIMINGS';
    confidence = 'high';
  } else if (
    /\b(insurance|cashless|tpa|aarogyasri|reimbursement|claim\s+documents)\b/i.test(nfc) ||
    /(?:బీమా|ఇన్సూరెన్స్|క్యాష్‌లెస్)/u.test(nfc)
  ) {
    intent = 'INSURANCE_ENQUIRY';
    confidence = 'high';
  } else if (
    /\b(health\s+checkup|checkup\s+packages?|preventive\s+check|master\s+health)\b/i.test(nfc) ||
    /(?:హెల్త్\s*చెకప్|ఆరోగ్య\s*పరీక్షలు)/u.test(nfc)
  ) {
    intent = 'HEALTH_CHECKUP_ENQUIRY';
    confidence = 'high';
  } else if (
    /\b(admission|inpatient|admit|visiting\s+hours|attendant|discharge\s+summary|billing\s+desk)\b/i.test(
      nfc,
    ) ||
    /(?:అడ్మిషన్|ఇన్‌పేషెంట్|డిశ్చార్జ్|పడకలు)/u.test(nfc)
  ) {
    intent = 'ADMISSION_ENQUIRY';
    confidence = 'high';
  } else if (
    /\b(careers?|jobs?|vacanc(?:y|ies)|hiring|recruitment|apply\s+for\s+job)\b/i.test(nfc) ||
    /(?:ఉద్యోగాలు|కెరీర్|ఖాళీలు)/u.test(nfc)
  ) {
    intent = 'CAREER_ENQUIRY';
    confidence = 'high';
  } else if (
    /\b(facilit(?:y|ies)|x-?ray|pharmacy|icu|beds?|ward|waiting\s+area|infrastructure)\b/i.test(
      nfc,
    ) ||
    /(?:వసతులు|సౌకర్యాలు|ఎక్స్-?రే|ఫార్మసీ|ఐసీయూ)/u.test(nfc)
  ) {
    intent = 'FACILITY_INFORMATION';
    confidence = 'high';
  } else if (
    /\b(specialit(?:y|ies)|departments?|which\s+departments)\b/i.test(nfc) ||
    /(?:విభాగాలు|స్పెషాలిటీలు)/u.test(nfc)
  ) {
    intent = 'MEDICAL_SPECIALITIES';
    confidence = 'high';
  } else if (
    matchedConsultantSlug ||
    /\b(doctors?|consultants?|physicians?|qualifications?|specialist)\b/i.test(nfc) ||
    /(?:వైద్యులు|డాక్టర్లు|డాక్టర్)/u.test(nfc)
  ) {
    intent = 'CONSULTANT_INFORMATION';
    confidence = 'high';
  } else if (
    /\b(treatment|procedure|surgery|therapy|rehab)\b/i.test(nfc) ||
    /(?:చికిత్స|శస్త్రచికిత్స|విధానం)/u.test(nfc)
  ) {
    intent = 'TREATMENT_INFORMATION';
    confidence = 'medium';
  } else if (matchedSpeciality) {
    // Follow-up speciality selection (e.g., "Orthopaedics")
    intent = 'MEDICAL_SPECIALITIES';
    confidence = 'high';
  } else if (
    /\b(stock\s+price|recipe|biryani|cricket|weather|python\s+code|write\s+an\s+essay|movie|news|politics|bitcoin)\b/i.test(
      nfc,
    )
  ) {
    intent = 'OUT_OF_SCOPE';
    confidence = 'high';
  } else if (
    /\b(about\s+elite\s+hospital|hospital\s+overview|caring\s+hands)\b/i.test(nfc)
  ) {
    intent = 'HOSPITAL_INFORMATION';
    confidence = 'medium';
  } else if (
    isShortFollowUp &&
    (input.session?.lastIntent === 'APPOINTMENT_REQUEST' ||
      /\b(yes|ok|okay|sure|kavali|details)\b/i.test(nfc))
  ) {
    intent = input.session?.lastIntent ?? 'UNKNOWN';
    confidence = 'low';
  } else {
    intent = 'UNKNOWN';
    confidence = 'low';
  }

  return {
    detectedLanguage: lang.detectedLanguage,
    responseLocale: lang.responseLocale,
    isTransliteratedTelugu: lang.isTransliteratedTelugu,
    intent,
    confidence,
    resolvedSpecialitySlug: carriedSpeciality,
    resolvedConsultantSlug: carriedConsultant,
    isShortFollowUp,
  };
}
