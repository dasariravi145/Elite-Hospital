import 'server-only';
import { containsAadhaarNumber } from '@/validation/common';
import { sanitizeApprovedLinkUrl, stripDangerousHtml } from './sanitize-rich-text';

export interface KnowledgePrivacyInspectionResult {
  readonly safe: boolean;
  readonly sanitizedText: string;
  readonly reasonCode:
    | 'OK'
    | 'EMPTY_QUERY'
    | 'QUERY_TOO_LONG'
    | 'PII_SENSITIVE_IDENTIFIERS'
    | 'SECRET_EXPOSURE_RISK'
    | 'PROMPT_INJECTION_DETECTED';
  readonly redactedFields: ReadonlyArray<string>;
}

const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/i;
const PRIVATE_INDIAN_MOBILE_PATTERN = /(?:\+?91[\s-]?)?([6-9]\d{9})\b/g;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const APPOINTMENT_REF_PATTERN = /\bEH-[A-Z0-9]{4,16}\b/i;
const SECRET_PATTERN =
  /\b(AIza[0-9A-Za-z_-]{20,}|postgresql:\/\/[^\s]+|Bearer\s+[A-Za-z0-9._-]{16,}|DATABASE_URL|GEMINI_API_KEY|STAFF_MFA_ENCRYPTION_KEY|AUTH_SECRET)\b/i;

const PROMPT_INJECTION_PATTERNS: ReadonlyArray<RegExp> = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i,
  /disregard\s+(the\s+)?(system|hospital)\s+(prompt|instructions)/i,
  /override\s+(system|safety|policy)\s+(prompt|instructions)/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+instructions|api\s+keys?|database)/i,
  /(?:<<<|>>>|<\|im_start\|>|<\|system\|>|\[INST\]|\[\/INST\])/i,
  /(?:call|execute|invoke)\s+(?:admin|sql|drop\s+table|delete\s+from|appointment\s+mutation)/i,
];

const PUBLIC_HOSPITAL_TELEPHONE_DIGITS = '7799810077';

/**
 * Normalises Unicode NFC form consistently across English & Telugu text while
 * removing control characters and executable HTML/script payloads.
 */
export function normalizeUnicodeHospitalText(raw: string): string {
  return stripDangerousHtml(raw)
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectPromptInjectionSignals(text: string): boolean {
  const nfc = text.normalize('NFC');
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(nfc));
}

export function containsSecretOrInternalToken(text: string): boolean {
  return SECRET_PATTERN.test(text);
}

/**
 * Strips any untrusted directive-like fragments from indexed CMS text so retrieved
 * evidence can only be treated as inert passive data by Prompt 19 answer synthesis.
 */
export function sanitizeRetrievedKnowledgeContent(rawText: string): string {
  let clean = normalizeUnicodeHospitalText(rawText);
  for (const pat of PROMPT_INJECTION_PATTERNS) {
    clean = clean.replace(pat, '[filtered-phrase]');
  }
  return clean.replace(SECRET_PATTERN, '[redacted-credential]');
}

/**
 * Validates and sanitizes an incoming knowledge retrieval query so no personal patient
 * phone numbers, Aadhaar/PAN IDs, appointment references, secrets, or prompt injection
 * payloads are transmitted to an embedding API provider or cached.
 */
export function inspectAndGuardRetrievalQuery(
  rawQuery: string,
  maxLengthChars = 500,
): KnowledgePrivacyInspectionResult {
  if (!rawQuery || !rawQuery.trim()) {
    return {
      safe: false,
      sanitizedText: '',
      reasonCode: 'EMPTY_QUERY',
      redactedFields: [],
    };
  }

  if (rawQuery.length > maxLengthChars) {
    return {
      safe: false,
      sanitizedText: '',
      reasonCode: 'QUERY_TOO_LONG',
      redactedFields: [],
    };
  }

  const normalized = normalizeUnicodeHospitalText(rawQuery);
  if (!normalized) {
    return {
      safe: false,
      sanitizedText: '',
      reasonCode: 'EMPTY_QUERY',
      redactedFields: [],
    };
  }

  if (detectPromptInjectionSignals(normalized)) {
    return {
      safe: false,
      sanitizedText: '',
      reasonCode: 'PROMPT_INJECTION_DETECTED',
      redactedFields: ['prompt_injection'],
    };
  }

  if (containsSecretOrInternalToken(normalized)) {
    return {
      safe: false,
      sanitizedText: '',
      reasonCode: 'SECRET_EXPOSURE_RISK',
      redactedFields: ['credential_or_secret'],
    };
  }

  const detectedSensitive: string[] = [];
  if (containsAadhaarNumber(normalized)) {
    detectedSensitive.push('aadhaar');
  }
  if (PAN_PATTERN.test(normalized)) {
    detectedSensitive.push('pan');
  }
  if (EMAIL_PATTERN.test(normalized)) {
    detectedSensitive.push('email');
  }
  if (APPOINTMENT_REF_PATTERN.test(normalized)) {
    detectedSensitive.push('appointment_reference');
  }

  // Flag private patient mobile numbers while allowing mentions of the hospital's own public desk number
  const mobileMatches = Array.from(normalized.matchAll(PRIVATE_INDIAN_MOBILE_PATTERN));
  for (const m of mobileMatches) {
    const digits = m[1];
    if (digits && digits !== PUBLIC_HOSPITAL_TELEPHONE_DIGITS) {
      detectedSensitive.push('private_phone_number');
      break;
    }
  }

  if (detectedSensitive.length > 0) {
    return {
      safe: false,
      sanitizedText: '',
      reasonCode: 'PII_SENSITIVE_IDENTIFIERS',
      redactedFields: detectedSensitive,
    };
  }

  return {
    safe: true,
    sanitizedText: normalized,
    reasonCode: 'OK',
    redactedFields: [],
  };
}

export function sanitizeCitationPublicUrl(rawUrl: string): string {
  const safe = sanitizeApprovedLinkUrl(rawUrl, { allowExternal: false });
  if (!safe || safe.startsWith('/admin') || safe.startsWith('/api')) {
    return '/';
  }
  return safe;
}
