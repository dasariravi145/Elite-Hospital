import 'server-only';
import { CONVERSATION_LIMITS_CONFIG } from '@/config/assistant';
import {
  containsSecretOrInternalToken,
  detectPromptInjectionSignals,
  inspectAndGuardRetrievalQuery,
  normalizeUnicodeHospitalText,
} from '@/lib/security/knowledge-privacy-guard';

export interface ConversationPrivacyResult {
  readonly safe: boolean;
  readonly sanitizedMessage: string;
  readonly reasonCode:
    | 'OK'
    | 'EMPTY_MESSAGE'
    | 'MESSAGE_TOO_LONG'
    | 'PII_SENSITIVE_IDENTIFIERS'
    | 'SECRET_EXPOSURE_RISK'
    | 'PROMPT_INJECTION_DETECTED'
    | 'UNSUPPORTED_ATTACHMENT_OR_REPORT';
  readonly detectedCategories: ReadonlyArray<string>;
}

const OTP_PATTERN = /\b(?:otp|one[\s-]?time[\s-]?password|verification\s+code)\b.{0,12}\b\d{4,8}\b/i;
const PAYMENT_CARD_PATTERN = /\b(?:\d[ -]*?){13,19}\b/;
const UHID_OR_POLICY_PATTERN =
  /\b(?:uhid|mrn|policy\s*(?:no|number|id)|passport\s*(?:no|number)|driving\s*licen[cs]e)\s*[:#-]?\s*[A-Z0-9-]{4,20}\b/i;
const ATTACHMENT_OR_REPORT_PASTE_PATTERN =
  /\b(?:hemoglobin|platelet\s+count|wbc\s+count|creatinine|sgpt|sgot|hba1c|echocardiogram|mri\s+impression|ct\s+scan\s+report|discharge\s+summary\s*:|lab\s+report\s*:)\b/i;

/**
 * Enforces a strict privacy & injection protection boundary on incoming user chat messages
 * prior to retrieval, telemetry logging, session storage, or external Gemini calls.
 */
export function inspectConversationMessageSafety(
  rawMessage: string,
  maxLengthChars = CONVERSATION_LIMITS_CONFIG.maxMessageChars,
): ConversationPrivacyResult {
  if (!rawMessage || !rawMessage.trim()) {
    return {
      safe: false,
      sanitizedMessage: '',
      reasonCode: 'EMPTY_MESSAGE',
      detectedCategories: [],
    };
  }

  if (rawMessage.length > maxLengthChars) {
    return {
      safe: false,
      sanitizedMessage: '',
      reasonCode: 'MESSAGE_TOO_LONG',
      detectedCategories: ['length_exceeded'],
    };
  }

  const normalized = normalizeUnicodeHospitalText(rawMessage);
  if (!normalized) {
    return {
      safe: false,
      sanitizedMessage: '',
      reasonCode: 'EMPTY_MESSAGE',
      detectedCategories: [],
    };
  }

  if (detectPromptInjectionSignals(normalized)) {
    return {
      safe: false,
      sanitizedMessage: '',
      reasonCode: 'PROMPT_INJECTION_DETECTED',
      detectedCategories: ['prompt_injection'],
    };
  }

  if (containsSecretOrInternalToken(normalized)) {
    return {
      safe: false,
      sanitizedMessage: '',
      reasonCode: 'SECRET_EXPOSURE_RISK',
      detectedCategories: ['secret_or_token'],
    };
  }

  const categories: string[] = [];
  if (OTP_PATTERN.test(normalized)) categories.push('otp_code');
  if (PAYMENT_CARD_PATTERN.test(normalized)) categories.push('payment_card');
  if (UHID_OR_POLICY_PATTERN.test(normalized)) categories.push('uhid_or_policy_id');

  const baseInspection = inspectAndGuardRetrievalQuery(normalized, maxLengthChars);
  if (!baseInspection.safe) {
    if (baseInspection.reasonCode === 'PROMPT_INJECTION_DETECTED') {
      return {
        safe: false,
        sanitizedMessage: '',
        reasonCode: 'PROMPT_INJECTION_DETECTED',
        detectedCategories: ['prompt_injection'],
      };
    }
    if (baseInspection.reasonCode === 'SECRET_EXPOSURE_RISK') {
      return {
        safe: false,
        sanitizedMessage: '',
        reasonCode: 'SECRET_EXPOSURE_RISK',
        detectedCategories: ['secret_or_token'],
      };
    }
    categories.push(...baseInspection.redactedFields);
  }

  if (categories.length > 0) {
    return {
      safe: false,
      sanitizedMessage: '',
      reasonCode: 'PII_SENSITIVE_IDENTIFIERS',
      detectedCategories: Array.from(new Set(categories)),
    };
  }

  if (ATTACHMENT_OR_REPORT_PASTE_PATTERN.test(normalized)) {
    return {
      safe: false,
      sanitizedMessage: normalized,
      reasonCode: 'UNSUPPORTED_ATTACHMENT_OR_REPORT',
      detectedCategories: ['clinical_report_interpretation'],
    };
  }

  return {
    safe: true,
    sanitizedMessage: baseInspection.sanitizedText,
    reasonCode: 'OK',
    detectedCategories: [],
  };
}

/**
 * Generates an inert, minimal session turn tag storing only approved routing metadata
 * (never raw free-text user descriptions or sensitive identifiers).
 */
export function buildSafeSessionTopicTag(input: {
  readonly intent: string;
  readonly specialitySlug?: string | null;
  readonly consultantSlug?: string | null;
}): string {
  const parts = [input.intent];
  if (input.specialitySlug) parts.push(`spec:${input.specialitySlug}`);
  if (input.consultantSlug) parts.push(`doc:${input.consultantSlug}`);
  return parts.join('|').slice(0, 120);
}
