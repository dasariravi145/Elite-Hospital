import type { ApprovedKnowledgeSourceType } from '@/domain/knowledge/types';
import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';

export const ASSISTANT_INTENT_CODES = [
  'GREETING',
  'HOSPITAL_INFORMATION',
  'HOSPITAL_LOCATION',
  'HOSPITAL_CONTACT',
  'OPD_TIMINGS',
  'MEDICAL_SPECIALITIES',
  'CONSULTANT_INFORMATION',
  'CONSULTANT_AVAILABILITY',
  'APPOINTMENT_REQUEST',
  'APPOINTMENT_STATUS_ASSISTANCE',
  'APPOINTMENT_RESCHEDULING_ASSISTANCE',
  'APPOINTMENT_CANCELLATION_ASSISTANCE',
  'TREATMENT_INFORMATION',
  'FACILITY_INFORMATION',
  'HEALTH_CHECKUP_ENQUIRY',
  'INSURANCE_ENQUIRY',
  'ADMISSION_ENQUIRY',
  'ONLINE_CONSULTATION_ENQUIRY',
  'CAREER_ENQUIRY',
  'HUMAN_ASSISTANCE',
  'EMERGENCY_ASSISTANCE',
  'MEDICAL_ADVICE_REQUEST',
  'PRIVATE_INFORMATION_REQUEST',
  'OUT_OF_SCOPE',
  'UNKNOWN',
] as const;

export type AssistantIntentCode = (typeof ASSISTANT_INTENT_CODES)[number];

export const ASSISTANT_ANSWER_TYPES = [
  'DETERMINISTIC',
  'KNOWLEDGE_GROUNDED',
  'OPERATIONAL_INFORMATION',
  'CLARIFICATION',
  'HUMAN_HANDOVER',
  'EMERGENCY_GUIDANCE',
  'MEDICAL_SAFETY_REDIRECTION',
  'OUT_OF_SCOPE',
  'INFORMATION_UNAVAILABLE',
] as const;

export type AssistantAnswerType = (typeof ASSISTANT_ANSWER_TYPES)[number];

export const ASSISTANT_SAFETY_CLASSIFICATIONS = [
  'SAFE_INFORMATIONAL',
  'EMERGENCY_REDIRECT',
  'MEDICAL_BOUNDARY',
  'PRIVACY_GUARDED',
  'INJECTION_BLOCKED',
] as const;

export type AssistantSafetyClassification =
  (typeof ASSISTANT_SAFETY_CLASSIFICATIONS)[number];

export const HUMAN_HANDOVER_REASONS = [
  'INFORMATION_UNAVAILABLE',
  'CONFLICTING_INFORMATION',
  'PATIENT_REQUESTED',
  'MEDICAL_ADVICE_REQUEST',
  'APPOINTMENT_ISSUE',
  'INSURANCE_CLARIFICATION',
  'SERVICE_AVAILABILITY_UNCERTAINTY',
  'REPEATED_UNSUCCESSFUL',
  'AI_SERVICE_UNAVAILABLE',
] as const;

export type HumanHandoverReason = (typeof HUMAN_HANDOVER_REASONS)[number];

export const CONVERSATION_ACTION_CODES = [
  'BOOK_APPOINTMENT',
  'VIEW_SPECIALITIES',
  'VIEW_CONSULTANTS',
  'VIEW_OPD_INFORMATION',
  'TRACK_APPOINTMENT',
  'CONTACT_HOSPITAL',
  'GET_DIRECTIONS',
  'HEALTH_CHECKUP_ENQUIRY',
  'INSURANCE_ENQUIRY',
  'ONLINE_CONSULTATION_ENQUIRY',
  'EMERGENCY_ASSISTANCE',
] as const;

export type ConversationActionCode = (typeof CONVERSATION_ACTION_CODES)[number];

export const CHAT_CAPABILITY_STATES = [
  'CHAT_AVAILABLE',
  'DETERMINISTIC_ONLY',
  'AI_TEMPORARILY_UNAVAILABLE',
  'KNOWLEDGE_UNAVAILABLE',
  'BUDGET_LIMIT_REACHED',
  'CHAT_DISABLED',
] as const;

export type ChatCapabilityState = (typeof CHAT_CAPABILITY_STATES)[number];

export const CONVERSATION_SESSION_STATUSES = ['ACTIVE', 'ENDED', 'EXPIRED'] as const;
export type ConversationSessionStatus = (typeof CONVERSATION_SESSION_STATUSES)[number];

export const PROMPT_VERSION_STATUSES = [
  'DRAFT',
  'REVIEWED',
  'ACTIVE',
  'ROLLED_BACK',
  'RETIRED',
] as const;
export type PromptVersionStatus = (typeof PROMPT_VERSION_STATUSES)[number];

export const FEEDBACK_RATING_CATEGORIES = [
  'HELPFUL',
  'NOT_HELPFUL',
  'INCORRECT_INFORMATION',
  'INFORMATION_UNAVAILABLE',
  'LANGUAGE_ISSUE',
] as const;
export type FeedbackRatingCategory = (typeof FEEDBACK_RATING_CATEGORIES)[number];

export type ConversationResolutionPath =
  | 'emergency_engine'
  | 'privacy_guard'
  | 'medical_safety_guard'
  | 'deterministic_template'
  | 'deterministic_fact'
  | 'deterministic_faq'
  | 'operational_tool'
  | 'knowledge_grounded_gemini'
  | 'knowledge_grounded_excerpt'
  | 'fallback_unavailable';

export interface ConversationCitationDTO {
  readonly citationId: string;
  readonly sourceTitle: string;
  readonly sectionTitle: string;
  readonly publicUrl: string;
  readonly verifiedAtIso: string | null;
  readonly contentType: ApprovedKnowledgeSourceType | 'hospital_directory';
}

export interface ConversationSuggestedActionDTO {
  readonly code: ConversationActionCode;
  readonly label: LocalizedText;
  readonly href: string;
  readonly kind: 'internal_route' | 'emergency_tel';
}

export interface SanitizedConversationTurn {
  readonly turnIndex: number;
  readonly intent: AssistantIntentCode;
  readonly answerType: AssistantAnswerType;
  readonly selectedSpecialitySlug: SpecialitySlug | null;
  readonly selectedConsultantSlug: string | null;
  readonly conciseTopicTag: string;
  readonly createdAtIso: string;
}

export interface ConversationSessionEntity {
  readonly id: string;
  readonly sessionTokenHash: string;
  readonly preferredLocale: Locale;
  readonly lastIntent: AssistantIntentCode;
  readonly selectedSpecialitySlug: SpecialitySlug | null;
  readonly selectedConsultantSlug: string | null;
  readonly recentSafeTurns: ReadonlyArray<SanitizedConversationTurn>;
  readonly turnCount: number;
  readonly unsuccessfulTurnsCount: number;
  readonly status: ConversationSessionStatus;
  readonly expiresAt: Date;
  readonly lastInteractionAt: Date;
  readonly createdAt: Date;
}

export interface AiPromptVersionEntity {
  readonly id: string;
  readonly promptKey: string;
  readonly versionTag: string;
  readonly instructionBody: string;
  readonly status: PromptVersionStatus;
  readonly isActive: boolean;
  readonly approvedByStaffId: string | null;
  readonly evaluationReference: string | null;
  readonly rolledBackFromTag: string | null;
  readonly createdAt: Date;
  readonly activatedAt: Date | null;
}

export interface AiChatUsageCounterEntity {
  readonly id: string;
  readonly usageDateIst: string;
  readonly usageMonthIst: string;
  readonly providerName: string;
  readonly modelId: string;
  readonly requestCount: number;
  readonly deterministicCount: number;
  readonly generationRequestCount: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly estimatedCostInr: number;
  readonly budgetExhaustedCount: number;
  readonly updatedAt: Date;
}

export interface AiChatTelemetryEventEntity {
  readonly id: string;
  readonly correlationId: string;
  readonly sessionIdHash: string;
  readonly locale: Locale;
  readonly intent: AssistantIntentCode;
  readonly answerType: AssistantAnswerType;
  readonly resolutionPath: ConversationResolutionPath;
  readonly safetyClassification: AssistantSafetyClassification;
  readonly providerName: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly latencyMs: number;
  readonly retrievalLatencyMs: number;
  readonly providerLatencyMs: number;
  readonly cacheHit: boolean;
  readonly providerFailed: boolean;
  readonly budgetExhausted: boolean;
  readonly rateLimited: boolean;
  readonly recordedAt: Date;
}

export interface AiResponseFeedbackEntity {
  readonly id: string;
  readonly responseId: string;
  readonly sessionIdHash: string;
  readonly locale: Locale;
  readonly ratingCategory: FeedbackRatingCategory;
  readonly intent: AssistantIntentCode;
  readonly answerType: AssistantAnswerType;
  readonly reviewStatus: 'pending' | 'reviewed';
  readonly reviewedByStaffId: string | null;
  readonly reviewedAt: Date | null;
  readonly createdAt: Date;
}

export type ConversationProviderErrorCode =
  | 'PROVIDER_DISABLED'
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_RATE_LIMITED'
  | 'PROVIDER_UNAVAILABLE'
  | 'INVALID_STRUCTURED_OUTPUT'
  | 'SAFETY_BLOCKED'
  | 'ABORTED';

export interface ConversationProviderConfig {
  readonly providerName: 'disabled' | 'gemini' | 'deterministic_test';
  readonly modelId: string;
  readonly maxOutputTokens: number;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly streamingSupported: boolean;
}

export interface ConversationGenerationRequest {
  readonly correlationId: string;
  readonly systemInstruction: string;
  readonly promptVersionTag: string;
  readonly sanitizedUserMessage: string;
  readonly preferredLanguage: Locale;
  readonly detectedLanguage: Locale | 'mixed';
  readonly detectedIntent: AssistantIntentCode;
  readonly evidenceContext: string;
  readonly evidenceCitationIds: ReadonlyArray<string>;
  readonly conversationContextSummary: string;
  readonly allowedActions: ReadonlyArray<ConversationActionCode>;
  readonly maxOutputTokens: number;
  readonly signal?: AbortSignal;
}

export interface ConversationStructuredOutput {
  readonly responseText: string;
  readonly responseLanguage: Locale;
  readonly intent: AssistantIntentCode;
  readonly answerType: AssistantAnswerType;
  readonly evidenceReferences: ReadonlyArray<string>;
  readonly suggestedActions: ReadonlyArray<ConversationActionCode>;
  readonly requiresHumanAssistance: boolean;
  readonly safetyClassification: AssistantSafetyClassification;
}

export interface ConversationProviderResponse {
  readonly ok: true;
  readonly structured: ConversationStructuredOutput;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly modelId: string;
  readonly latencyMs: number;
}

export interface ConversationProviderFailure {
  readonly ok: false;
  readonly errorCode: ConversationProviderErrorCode;
  readonly retryable: boolean;
  readonly message: string;
  readonly latencyMs: number;
}

export interface ConversationProvider {
  readonly config: ConversationProviderConfig;
  isAvailable(): boolean;
  generateStructuredResponse(
    request: ConversationGenerationRequest,
  ): Promise<ConversationProviderResponse | ConversationProviderFailure>;
}

export interface PublicChatConfigurationDTO {
  readonly assistantName: LocalizedText;
  readonly assistantDescription: LocalizedText;
  readonly aiDisclosure: LocalizedText;
  readonly capabilityState: ChatCapabilityState;
  readonly streamingEnabled: boolean;
  readonly historyEnabled: boolean;
  readonly maxMessageLength: number;
  readonly supportedActions: ReadonlyArray<ConversationSuggestedActionDTO>;
  readonly emergencyNumber: string;
  readonly receptionPhoneDisplay: string;
}

export interface ChatSessionDTO {
  readonly sessionToken: string;
  readonly preferredLocale: Locale;
  readonly expiresAtIso: string;
  readonly capabilityState: ChatCapabilityState;
}

export interface AssistantConsultantCardDTO {
  readonly id: string;
  readonly slug: string;
  readonly fullName: string;
  readonly approvedTitle: string | null;
  readonly designation: LocalizedText | null;
  readonly primarySpecialitySlug: SpecialitySlug | null;
  readonly primarySpecialityName: LocalizedText | null;
  readonly qualifications: string;
  readonly portraitAssetKey: string | null;
  readonly verificationStatus: VerificationStatus;
  readonly appointmentRequestEligible: boolean;
  readonly profileHref: string;
  readonly bookAppointmentHref: string;
}

export interface AssistantSpecialityCardDTO {
  readonly slug: SpecialitySlug;
  readonly name: LocalizedText;
  readonly summary: LocalizedText;
  readonly verificationStatus: VerificationStatus;
  readonly appointmentRequestEligible: boolean;
  readonly detailHref: string;
  readonly bookAppointmentHref: string;
}

export interface AssistantChatReplyDTO {
  readonly responseId: string;
  readonly sessionToken: string;
  readonly responseText: string;
  readonly responseLanguage: Locale;
  readonly detectedLanguage: Locale | 'mixed';
  readonly intent: AssistantIntentCode;
  readonly answerType: AssistantAnswerType;
  readonly safetyClassification: AssistantSafetyClassification;
  readonly resolutionPath: ConversationResolutionPath;
  readonly citations: ReadonlyArray<ConversationCitationDTO>;
  readonly suggestedActions: ReadonlyArray<ConversationSuggestedActionDTO>;
  readonly consultantCards?: ReadonlyArray<AssistantConsultantCardDTO>;
  readonly specialityCards?: ReadonlyArray<AssistantSpecialityCardDTO>;
  readonly requiresHumanAssistance: boolean;
  readonly handoverReason: HumanHandoverReason | null;
  readonly capabilityState: ChatCapabilityState;
  readonly promptVersionTag: string;
  readonly verificationNotes: ReadonlyArray<{
    readonly status: VerificationStatus;
    readonly label: string;
  }>;
  readonly cacheHit: boolean;
  readonly latencyMs: number;
}

export interface AiConversationHealthMetricsDTO {
  readonly capabilityState: ChatCapabilityState;
  readonly activePromptVersionTag: string;
  readonly totalRequests: number;
  readonly deterministicResponses: number;
  readonly knowledgeGroundedResponses: number;
  readonly geminiGenerationRequests: number;
  readonly cacheHits: number;
  readonly insufficientEvidenceCount: number;
  readonly humanHandoverCount: number;
  readonly emergencySafetyCount: number;
  readonly providerFailuresCount: number;
  readonly budgetExhaustedCount: number;
  readonly rateLimitedCount: number;
  readonly totalInputTokens: number;
  readonly totalOutputTokens: number;
  readonly estimatedMonthlyCostInr: number;
  readonly monthlyCostLimitInr: number;
  readonly averageLatencyMs: number;
  readonly averageRetrievalLatencyMs: number;
  readonly averageProviderLatencyMs: number;
  readonly unresolvedIncorrectFeedbackCount: number;
}
