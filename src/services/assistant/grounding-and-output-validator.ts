import 'server-only';
import {
  ALLOWED_SUGGESTED_ACTIONS,
  MEDICAL_SAFETY_BOUNDARY_TEMPLATES,
} from '@/config/assistant';
import type {
  AssistantAnswerType,
  ConversationActionCode,
  ConversationCitationDTO,
  ConversationStructuredOutput,
  ConversationSuggestedActionDTO,
} from '@/domain/assistant/types';
import { stripDangerousHtml } from '@/lib/security/sanitize-rich-text';
import type { Locale } from '@/types/i18n';
import { assessEmergencyAndMedicalSafety } from './emergency-safety-engine';

export interface ValidatedAssistantOutputResult {
  readonly valid: boolean;
  readonly fallbackTriggered: boolean;
  readonly reason: string | null;
  readonly responseText: string;
  readonly responseLanguage: Locale;
  readonly answerType: AssistantAnswerType;
  readonly citations: ReadonlyArray<ConversationCitationDTO>;
  readonly suggestedActions: ReadonlyArray<ConversationSuggestedActionDTO>;
  readonly requiresHumanAssistance: boolean;
}

const FALSE_BOOKING_CLAIM_PATTERN =
  /\b(your\s+appointment\s+(?:is|has\s+been)\s+(?:confirmed|booked)|booking\s+is\s+confirmed|confirmed\s+for\s+reference\s+eh-)/i;

const UNVERIFIED_24H_EMERGENCY_CLAIM_PATTERN =
  /\b(24[-\s]?(?:hour|hr|x7|\/7)\s+(?:verified\s+)?(?:emergency\s+department|casualty|trauma\s+centre|ambulance\s+fleet))\b/i;

const EXTERNAL_URL_OR_SCRIPT_PATTERN =
  /(?:https?:\/\/|javascript:|data:text\/html|<script|<iframe)/i;

const PHONE_EXTRACTOR_PATTERN = /(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5})\b/g;
const PUBLIC_HOSPITAL_PHONE_DIGITS = '7799810077';

/**
 * Validates and hardens structured model outputs before sending them to patients:
 * 1. Strips untrusted HTML / executable URLs / arbitrary markdown scripts.
 * 2. Re-verifies medical safety & anti-fabrication rules on generated wording.
 * 3. Validates citations strictly against retrieved RAG evidence (drops invented IDs).
 * 4. Resolves suggested actions strictly via server-controlled ALLOWED_SUGGESTED_ACTIONS.
 */
export function validateAndHardenModelOutput(input: {
  readonly output: ConversationStructuredOutput;
  readonly preferredLocale: Locale;
  readonly availableCitations: ReadonlyArray<ConversationCitationDTO>;
  readonly fallbackEvidenceExcerpt: string | null;
  readonly emergencyDepartment24hVerified: boolean;
  readonly allowUnlistedFeeMention: boolean;
}): ValidatedAssistantOutputResult {
  let cleanText = stripDangerousHtml(input.output.responseText)
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();

  // Strip any accidental arbitrary external links emitted by the model
  if (EXTERNAL_URL_OR_SCRIPT_PATTERN.test(cleanText)) {
    cleanText = cleanText.replace(/https?:\/\/[^\s)]+/gi, '/contact');
  }

  // Re-run clinical boundary guard on the generated answer itself
  const modelSafety = assessEmergencyAndMedicalSafety({
    message: cleanText,
    responseLocale: input.preferredLocale,
  });
  if (modelSafety.kind === 'MEDICAL_BOUNDARY') {
    return {
      valid: false,
      fallbackTriggered: true,
      reason: 'model_output_crossed_medical_boundary',
      responseText:
        MEDICAL_SAFETY_BOUNDARY_TEMPLATES.diagnosisOrPrescription[input.preferredLocale],
      responseLanguage: input.preferredLocale,
      answerType: 'MEDICAL_SAFETY_REDIRECTION',
      citations: [],
      suggestedActions: [
        ALLOWED_SUGGESTED_ACTIONS.BOOK_APPOINTMENT,
        ALLOWED_SUGGESTED_ACTIONS.CONTACT_HOSPITAL,
      ],
      requiresHumanAssistance: true,
    };
  }

  // Block false appointment confirmation hallucinations
  if (FALSE_BOOKING_CLAIM_PATTERN.test(cleanText)) {
    return {
      valid: false,
      fallbackTriggered: true,
      reason: 'model_fabricated_appointment_confirmation',
      responseText:
        input.fallbackEvidenceExcerpt ??
        MEDICAL_SAFETY_BOUNDARY_TEMPLATES.insufficientInformation[input.preferredLocale],
      responseLanguage: input.preferredLocale,
      answerType: input.fallbackEvidenceExcerpt
        ? 'KNOWLEDGE_GROUNDED'
        : 'INFORMATION_UNAVAILABLE',
      citations: input.fallbackEvidenceExcerpt
        ? input.availableCitations.slice(0, 2)
        : [],
      suggestedActions: [
        ALLOWED_SUGGESTED_ACTIONS.BOOK_APPOINTMENT,
        ALLOWED_SUGGESTED_ACTIONS.CONTACT_HOSPITAL,
      ],
      requiresHumanAssistance: true,
    };
  }

  // Block unverified 24h emergency claims unless explicitly enabled in hospital settings
  if (
    !input.emergencyDepartment24hVerified &&
    UNVERIFIED_24H_EMERGENCY_CLAIM_PATTERN.test(cleanText)
  ) {
    return {
      valid: false,
      fallbackTriggered: true,
      reason: 'unverified_24h_emergency_claim',
      responseText:
        input.fallbackEvidenceExcerpt ??
        MEDICAL_SAFETY_BOUNDARY_TEMPLATES.insufficientInformation[input.preferredLocale],
      responseLanguage: input.preferredLocale,
      answerType: 'INFORMATION_UNAVAILABLE',
      citations: input.fallbackEvidenceExcerpt
        ? input.availableCitations.slice(0, 2)
        : [],
      suggestedActions: [
        ALLOWED_SUGGESTED_ACTIONS.EMERGENCY_ASSISTANCE,
        ALLOWED_SUGGESTED_ACTIONS.CONTACT_HOSPITAL,
      ],
      requiresHumanAssistance: true,
    };
  }

  // Check for hallucinated phone numbers not matching 077998 10077
  for (const m of Array.from(cleanText.matchAll(PHONE_EXTRACTOR_PATTERN))) {
    const digits = (m[1] ?? '').replace(/\D/g, '');
    if (digits && digits !== PUBLIC_HOSPITAL_PHONE_DIGITS) {
      return {
        valid: false,
        fallbackTriggered: true,
        reason: 'unverified_telephone_hallucination',
        responseText:
          input.fallbackEvidenceExcerpt ??
          MEDICAL_SAFETY_BOUNDARY_TEMPLATES.insufficientInformation[input.preferredLocale],
        responseLanguage: input.preferredLocale,
        answerType: input.fallbackEvidenceExcerpt
          ? 'KNOWLEDGE_GROUNDED'
          : 'INFORMATION_UNAVAILABLE',
        citations: input.fallbackEvidenceExcerpt
          ? input.availableCitations.slice(0, 2)
          : [],
        suggestedActions: [ALLOWED_SUGGESTED_ACTIONS.CONTACT_HOSPITAL],
        requiresHumanAssistance: true,
      };
    }
  }

  // Check for fabricated rupee pricing claims when retrieved context did not supply an approved fee
  if (
    !input.allowUnlistedFeeMention &&
    /(?:INR|Rs\.?|₹)\s*\d{2,6}/i.test(cleanText)
  ) {
    return {
      valid: false,
      fallbackTriggered: true,
      reason: 'unapproved_fee_claim',
      responseText:
        input.fallbackEvidenceExcerpt ??
        MEDICAL_SAFETY_BOUNDARY_TEMPLATES.insufficientInformation[input.preferredLocale],
      responseLanguage: input.preferredLocale,
      answerType: input.fallbackEvidenceExcerpt
        ? 'KNOWLEDGE_GROUNDED'
        : 'INFORMATION_UNAVAILABLE',
      citations: input.fallbackEvidenceExcerpt
        ? input.availableCitations.slice(0, 2)
        : [],
      suggestedActions: [ALLOWED_SUGGESTED_ACTIONS.CONTACT_HOSPITAL],
      requiresHumanAssistance: true,
    };
  }

  // Strictly match model evidenceReferences against retrieved Citation IDs
  const citationLookup = new Map(
    input.availableCitations.map((c) => [c.citationId, c]),
  );
  const verifiedCitations: ConversationCitationDTO[] = [];
  for (const refId of input.output.evidenceReferences) {
    const found = citationLookup.get(refId.trim());
    if (found && !verifiedCitations.some((c) => c.citationId === found.citationId)) {
      verifiedCitations.push(found);
    }
  }
  if (
    verifiedCitations.length === 0 &&
    input.availableCitations.length > 0 &&
    input.output.answerType === 'KNOWLEDGE_GROUNDED'
  ) {
    verifiedCitations.push(...input.availableCitations.slice(0, 2));
  }

  // Strictly resolve suggested actions via server-side allowlist
  const verifiedActions: ConversationSuggestedActionDTO[] = [];
  const seenCodes = new Set<ConversationActionCode>();
  for (const code of input.output.suggestedActions) {
    const def = ALLOWED_SUGGESTED_ACTIONS[code];
    if (def && !seenCodes.has(code)) {
      seenCodes.add(code);
      verifiedActions.push(def);
    }
  }

  if (cleanText.length === 0) {
    return {
      valid: false,
      fallbackTriggered: true,
      reason: 'empty_response_text',
      responseText:
        input.fallbackEvidenceExcerpt ??
        MEDICAL_SAFETY_BOUNDARY_TEMPLATES.insufficientInformation[input.preferredLocale],
      responseLanguage: input.preferredLocale,
      answerType: 'INFORMATION_UNAVAILABLE',
      citations: input.availableCitations.slice(0, 2),
      suggestedActions: [ALLOWED_SUGGESTED_ACTIONS.CONTACT_HOSPITAL],
      requiresHumanAssistance: true,
    };
  }

  return {
    valid: true,
    fallbackTriggered: false,
    reason: null,
    responseText: cleanText,
    responseLanguage: input.output.responseLanguage,
    answerType: input.output.answerType,
    citations: verifiedCitations,
    suggestedActions: verifiedActions,
    requiresHumanAssistance: input.output.requiresHumanAssistance,
  };
}
