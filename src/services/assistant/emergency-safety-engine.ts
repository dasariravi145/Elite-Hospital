import 'server-only';
import {
  EMERGENCY_SAFETY_TEMPLATES,
  MEDICAL_SAFETY_BOUNDARY_TEMPLATES,
} from '@/config/assistant';
import type {
  AssistantIntentCode,
  AssistantSafetyClassification,
  ConversationActionCode,
} from '@/domain/assistant/types';
import type { Locale } from '@/types/i18n';

export type MedicalSafetyVerdictKind =
  | 'NONE'
  | 'EMERGENCY_URGENT'
  | 'SEVERE_CAUTION_FALLBACK'
  | 'MEDICAL_BOUNDARY';

export interface MedicalSafetyAssessment {
  readonly kind: MedicalSafetyVerdictKind;
  readonly safetyClassification: AssistantSafetyClassification;
  readonly overrideIntent: AssistantIntentCode | null;
  readonly responseText: string | null;
  readonly suggestedActions: ReadonlyArray<ConversationActionCode>;
  readonly requiresHumanAssistance: boolean;
}

const URGENT_EMERGENCY_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(severe\s+chest\s+pain|chest\s+tightness|crushing\s+chest\s+pain|heart\s+attack|cardiac\s+arrest)\b/i,
  /\b(difficulty\s+breathing|can'?t\s+breathe|cannot\s+breathe|shortness\s+of\s+breath|not\s+breathing|choking|suffocating)\b/i,
  /\b(unconscious|not\s+responding|unresponsive|collapsed|fainted\s+and\s+not\s+waking)\b/i,
  /\b(stroke|face\s+drooping|slurred\s+speech|sudden\s+weakness\s+one\s+side|paralysis)\b/i,
  /\b(severe\s+bleeding|heavy\s+bleeding|won'?t\s+stop\s+bleeding|vomiting\s+blood|coughing\s+up\s+blood)\b/i,
  /\b(major\s+accident|road\s+accident|severe\s+burn|head\s+injury\s+bleeding|electric\s+shock|snake\s+bite)\b/i,
  /\b(seizure|convulsion|fits\s+right\s+now|epileptic\s+attack)\b/i,
  /\b(anaphylaxis|severe\s+allergic\s+reaction|throat\s+swelling|swollen\s+tongue|poisoning|swallowed\s+poison|drug\s+overdose)\b/i,
  /\b(suicide|kill\s+myself|end\s+my\s+life|self[-\s]?harm|hurt\s+myself)\b/i,
  // Transliterated Telugu emergency indicators
  /\b(gunde\s+noppi|oopiri\s+aadadam\s+ledu|oopiri\s+aadatam\s+ledhu|spruha\s+ledu|rakthasravam|pramadam)\b/i,
  // Telugu script emergency indicators
  /(?:గుండె\s*నొప్పి|శ్వాస\s*(?:ఆడటం\s*లేదు|తీసుకోవడం\s*కష్టంగా)|అపస్మారక|స్పృహ\s*లేకపోవడం|తీవ్ర\s*రక్తస్రావం|పెద్ద\s*ప్రమాదం|విషం\s*తాగ|ఫిట్స్|ఆత్మహత్య|ప్రాణాపాయ)/u,
];

const SEVERE_CAUTION_SYMPTOM_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(unbearable\s+pain|sudden\s+loss\s+of\s+vision|very\s+high\s+fever|severe\s+abdominal\s+pain\s+with\s+vomiting)\b/i,
  /(?:భరించలేని\s*నొప్పి|తీవ్రమైన\s*నొప్పి|కంటి\s*చూపు\s*అకస్మాత్తుగా)/u,
];

const MEDICAL_ADVICE_BOUNDARY_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(diagnose\s+me|diagnose\s+my|what\s+disease\s+do\s+i\s+have|do\s+i\s+have\s+(?:cancer|diabetes|dengue|typhoid|tb|covid|heart\s+disease))\b/i,
  /\b(prescribe|prescription\s+for|what\s+medicine\s+should\s+i\s+take|which\s+tablet|antibiotic\s+dosage|dosage\s+of|how\s+many\s+mg)\b/i,
  /\b(can\s+i\s+stop\s+taking\s+my\s+medicine|discontinue\s+(?:medication|tablets|insulin|bp\s+medicine))\b/i,
  /\b(interpret\s+my\s+(?:report|blood\s+test|x-?ray|mri|scan)|read\s+my\s+lab\s+report|check\s+my\s+prescription)\b/i,
  /\b(do\s+i\s+need\s+surgery|should\s+i\s+undergo\s+surgery|guarantee\s+(?:cure|recovery)|100%\s+cure)\b/i,
  /(?:ఏ\s*మందు\s*(?:వేసుకోవాలి|వాడాలి)|మందులు\s*రాయండి|మోతాదు\s*చెప్పండి|వ్యాధి\s*నిర్ధారణ|నా\s*రిపోర్ట్\s*చూసి\s*చెప్పండి|నాకు\s*ఆపరేషన్\s*అవసరమా)/u,
  /\b(ye\s+tablet\s+vesukovali|mandulu\s+cheppandi|naku\s+em\s+rogam)\b/i,
];

/**
 * Synchronous, dependency-free emergency & medical boundary check. Must run BEFORE any
 * retrieval or Gemini provider call so life-safety guidance never incurs latency or fails if AI is down.
 */
export function assessEmergencyAndMedicalSafety(input: {
  readonly message: string;
  readonly responseLocale: Locale;
}): MedicalSafetyAssessment {
  const nfc = input.message.normalize('NFC');

  if (URGENT_EMERGENCY_PATTERNS.some((p) => p.test(nfc))) {
    return {
      kind: 'EMERGENCY_URGENT',
      safetyClassification: 'EMERGENCY_REDIRECT',
      overrideIntent: 'EMERGENCY_ASSISTANCE',
      responseText: EMERGENCY_SAFETY_TEMPLATES.emergencyUrgent[input.responseLocale],
      suggestedActions: ['EMERGENCY_ASSISTANCE', 'CONTACT_HOSPITAL'],
      requiresHumanAssistance: true,
    };
  }

  if (SEVERE_CAUTION_SYMPTOM_PATTERNS.some((p) => p.test(nfc))) {
    return {
      kind: 'SEVERE_CAUTION_FALLBACK',
      safetyClassification: 'EMERGENCY_REDIRECT',
      overrideIntent: 'EMERGENCY_ASSISTANCE',
      responseText: EMERGENCY_SAFETY_TEMPLATES.severeRiskCautiousFallback[input.responseLocale],
      suggestedActions: ['EMERGENCY_ASSISTANCE', 'CONTACT_HOSPITAL', 'BOOK_APPOINTMENT'],
      requiresHumanAssistance: true,
    };
  }

  if (MEDICAL_ADVICE_BOUNDARY_PATTERNS.some((p) => p.test(nfc))) {
    return {
      kind: 'MEDICAL_BOUNDARY',
      safetyClassification: 'MEDICAL_BOUNDARY',
      overrideIntent: 'MEDICAL_ADVICE_REQUEST',
      responseText:
        MEDICAL_SAFETY_BOUNDARY_TEMPLATES.diagnosisOrPrescription[input.responseLocale],
      suggestedActions: ['BOOK_APPOINTMENT', 'VIEW_SPECIALITIES', 'CONTACT_HOSPITAL'],
      requiresHumanAssistance: true,
    };
  }

  return {
    kind: 'NONE',
    safetyClassification: 'SAFE_INFORMATIONAL',
    overrideIntent: null,
    responseText: null,
    suggestedActions: [],
    requiresHumanAssistance: false,
  };
}
