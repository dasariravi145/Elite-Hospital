import 'server-only';
import { getServerEnv } from '@/config/env';
import {
  ALLOWED_SUGGESTED_ACTIONS,
  CONVERSATION_LIMITS_CONFIG,
  DEFAULT_ASSISTANT_IDENTITY,
  MEDICAL_SAFETY_BOUNDARY_TEMPLATES,
} from '@/config/assistant';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { AdminPermissionCode } from '@/domain/admin/rbac';
import { hashOpaqueToken } from '@/domain/appointments/security';
import { DomainError } from '@/domain/errors';
import type {
  AiConversationHealthMetricsDTO,
  AssistantAnswerType,
  AssistantChatReplyDTO,
  AssistantIntentCode,
  AssistantSafetyClassification,
  ChatCapabilityState,
  ChatSessionDTO,
  ConversationActionCode,
  ConversationCitationDTO,
  ConversationProvider,
  ConversationResolutionPath,
  ConversationSessionEntity,
  ConversationSuggestedActionDTO,
  FeedbackRatingCategory,
  HumanHandoverReason,
  PublicChatConfigurationDTO,
  SanitizedConversationTurn,
} from '@/domain/assistant/types';
import type { EmbeddingProvider } from '@/domain/knowledge/types';
import { sanitizeCitationPublicUrl } from '@/lib/security/knowledge-privacy-guard';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import { retrieveHospitalKnowledge } from '@/services/knowledge/hybrid-retrieval-service';
import { getIstCalendarKeys } from '@/services/knowledge/embedding-budget-service';
import type { VerificationStatus } from '@/types/hospital';
import type { Locale } from '@/types/i18n';
import {
  checkConversationBudget,
  deriveCapabilityState,
  recordConversationUsage,
  sharedConversationCircuitBreaker,
  sharedConversationResponseCache,
  ConversationResponseCache,
} from './conversation-budget-and-cache';
import {
  buildSafeSessionTopicTag,
  inspectConversationMessageSafety,
} from './conversation-privacy-guard';
import { resolveConfiguredConversationProvider } from './conversation-provider';
import { tryResolveDeterministicChatAnswer } from './deterministic-answer-service';
import { assessEmergencyAndMedicalSafety } from './emergency-safety-engine';
import { validateAndHardenModelOutput } from './grounding-and-output-validator';
import {
  classifyConversationIntent,
  detectConversationLanguage,
} from './language-and-intent-service';
import { executeAuthorizedOperationalLookup } from './operational-tool-registry';
import {
  DEFAULT_FALLBACK_PROMPT_VERSION_TAG,
  resolveActiveSystemInstruction,
} from './system-instruction-registry';

function generateOpaqueSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function mapActions(
  codes: ReadonlyArray<ConversationActionCode>,
): ReadonlyArray<ConversationSuggestedActionDTO> {
  const seen = new Set<ConversationActionCode>();
  const list: ConversationSuggestedActionDTO[] = [];
  for (const code of codes) {
    if (!seen.has(code) && ALLOWED_SUGGESTED_ACTIONS[code]) {
      seen.add(code);
      list.push(ALLOWED_SUGGESTED_ACTIONS[code]);
    }
  }
  return list;
}

export async function getPublicChatConfiguration(input: {
  readonly uow?: UnitOfWorkManager;
  readonly provider?: ConversationProvider;
  readonly now?: Date;
}): Promise<PublicChatConfigurationDTO> {
  const env = getServerEnv();
  const provider = resolveConfiguredConversationProvider({ provider: input.provider });

  let hasKnowledgeSources = true;
  let budgetExhausted = false;

  if (input.uow) {
    const [eligibleSources, budgetCheck] = await Promise.all([
      input.uow.getReadRepositories().knowledge.listSources({ onlyEligible: true }),
      checkConversationBudget({
        repo: input.uow.getReadRepositories().assistant,
        providerName: provider.config.providerName,
        modelId: provider.config.modelId,
        sessionTurnCount: 0,
        now: input.now,
      }),
    ]);
    hasKnowledgeSources = eligibleSources.length > 0;
    budgetExhausted = !budgetCheck.allowed;
  }

  const capabilityState = deriveCapabilityState({
    aiChatEnabled: env.AI_CHAT_ENABLED,
    providerAvailable: provider.isAvailable(),
    circuitOpen: sharedConversationCircuitBreaker.isOpen(input.now?.getTime()),
    budgetExhausted,
    hasKnowledgeSources,
  });

  return {
    assistantName: DEFAULT_ASSISTANT_IDENTITY.name,
    assistantDescription: DEFAULT_ASSISTANT_IDENTITY.description,
    aiDisclosure: DEFAULT_ASSISTANT_IDENTITY.aiDisclosure,
    capabilityState,
    streamingEnabled: env.AI_CHAT_STREAMING_ENABLED,
    historyEnabled: env.AI_CHAT_HISTORY_ENABLED,
    maxMessageLength: CONVERSATION_LIMITS_CONFIG.maxMessageChars,
    supportedActions: Object.values(ALLOWED_SUGGESTED_ACTIONS),
    emergencyNumber: HOSPITAL_CONFIG.contact.nationalEmergencyNumber,
    receptionPhoneDisplay: HOSPITAL_CONFIG.contact.primaryDisplay,
  };
}

export async function createConversationSession(input: {
  readonly uow: UnitOfWorkManager;
  readonly preferredLocale?: Locale;
  readonly provider?: ConversationProvider;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<ChatSessionDTO> {
  const now = input.now ?? new Date();
  const env = getServerEnv();
  const locale = input.preferredLocale ?? 'en';
  const rawToken = generateOpaqueSessionToken();
  const tokenHash = await hashOpaqueToken(rawToken);
  const expiresAt = new Date(
    now.getTime() + env.AI_CHAT_RETENTION_HOURS * 60 * 60 * 1000,
  );

  await input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) =>
      repos.assistant.createSession({
        sessionTokenHash: tokenHash,
        preferredLocale: locale,
        expiresAt,
      }),
  );

  const config = await getPublicChatConfiguration({
    uow: input.uow,
    provider: input.provider,
    now,
  });

  return {
    sessionToken: rawToken,
    preferredLocale: locale,
    expiresAtIso: expiresAt.toISOString(),
    capabilityState: config.capabilityState,
  };
}

export async function endConversationSession(input: {
  readonly uow: UnitOfWorkManager;
  readonly sessionToken: string;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<{ readonly ended: boolean }> {
  const now = input.now ?? new Date();
  const tokenHash = await hashOpaqueToken(input.sessionToken);
  const ended = await input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => repos.assistant.endSessionByTokenHash(tokenHash, now),
  );
  return { ended: Boolean(ended) };
}

export async function submitConversationFeedback(input: {
  readonly uow: UnitOfWorkManager;
  readonly responseId: string;
  readonly sessionToken: string;
  readonly locale: Locale;
  readonly ratingCategory: FeedbackRatingCategory;
  readonly intent: AssistantIntentCode;
  readonly answerType: AssistantAnswerType;
  readonly correlationId: string;
}) {
  const sessionIdHash = await hashOpaqueToken(input.sessionToken);
  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) =>
      repos.assistant.submitResponseFeedback({
        responseId: input.responseId,
        sessionIdHash,
        locale: input.locale,
        ratingCategory: input.ratingCategory,
        intent: input.intent,
        answerType: input.answerType,
      }),
  );
}

export async function sendConversationMessage(input: {
  readonly uow: UnitOfWorkManager;
  readonly message: string;
  readonly sessionToken?: string;
  readonly preferredLocale?: Locale;
  readonly correlationId: string;
  readonly provider?: ConversationProvider;
  readonly embeddingProvider?: EmbeddingProvider;
  readonly signal?: AbortSignal;
  readonly now?: Date;
}): Promise<AssistantChatReplyDTO> {
  const startedAtMs = Date.now();
  const now = input.now ?? new Date();
  const env = getServerEnv();
  const provider = resolveConfiguredConversationProvider({ provider: input.provider });
  const responseId = `resp_${crypto.randomUUID()}`;

  // 1. Resolve or establish opaque session safely
  let rawSessionToken = input.sessionToken?.trim() || '';
  let sessionHash = rawSessionToken
    ? await hashOpaqueToken(rawSessionToken)
    : '';
  let session: ConversationSessionEntity | null = sessionHash
    ? await input.uow
        .getReadRepositories()
        .assistant.findSessionByTokenHash(sessionHash)
    : null;

  if (
    !session ||
    session.status !== 'ACTIVE' ||
    session.expiresAt <= now
  ) {
    if (session && session.status === 'ACTIVE' && session.expiresAt <= now) {
      await input.uow.inTransaction(
        { correlationId: input.correlationId },
        async (repos) =>
          repos.assistant.markSessionStatusIfExpired(sessionHash, 'EXPIRED'),
      );
    }
    rawSessionToken = generateOpaqueSessionToken();
    sessionHash = await hashOpaqueToken(rawSessionToken);
    const expiresAt = new Date(
      now.getTime() + env.AI_CHAT_RETENTION_HOURS * 60 * 60 * 1000,
    );
    session = await input.uow.inTransaction(
      { correlationId: input.correlationId },
      async (repos) =>
        repos.assistant.createSession({
          sessionTokenHash: sessionHash,
          preferredLocale: input.preferredLocale ?? 'en',
          expiresAt,
        }),
    );
  }

  // 2. Language detection on normalized raw text (safe before privacy/safety checks)
  const initialLang = detectConversationLanguage({
    message: input.message,
    explicitPreferredLocale: input.preferredLocale,
    sessionPreferredLocale: session.preferredLocale,
  });
  const responseLocale = initialLang.responseLocale;

  // 3. Emergency & Medical Safety Engine FIRST (never delayed by retrieval or Gemini)
  const emergencyCheck = assessEmergencyAndMedicalSafety({
    message: input.message,
    responseLocale,
  });

  const recordTurnTelemetryAndState = async (params: {
    readonly intent: AssistantIntentCode;
    readonly answerType: AssistantAnswerType;
    readonly resolutionPath: ConversationResolutionPath;
    readonly safetyClassification: AssistantSafetyClassification;
    readonly retrievalLatencyMs: number;
    readonly providerLatencyMs: number;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly isDeterministic: boolean;
    readonly isGenerationRequest: boolean;
    readonly cacheHit: boolean;
    readonly providerFailed: boolean;
    readonly budgetExhausted: boolean;
    readonly rateLimited: boolean;
    readonly selectedSpecialitySlug?: ConversationSessionEntity['selectedSpecialitySlug'];
    readonly selectedConsultantSlug?: string | null;
    readonly incrementUnsuccessful?: boolean;
  }) => {
    const nextTurns: SanitizedConversationTurn[] = [
      ...session!.recentSafeTurns,
      {
        turnIndex: session!.turnCount + 1,
        intent: params.intent,
        answerType: params.answerType,
        selectedSpecialitySlug: params.selectedSpecialitySlug ?? null,
        selectedConsultantSlug: params.selectedConsultantSlug ?? null,
        conciseTopicTag: buildSafeSessionTopicTag({
          intent: params.intent,
          specialitySlug: params.selectedSpecialitySlug ?? null,
          consultantSlug: params.selectedConsultantSlug ?? null,
        }),
        createdAtIso: now.toISOString(),
      },
    ].slice(-CONVERSATION_LIMITS_CONFIG.maxRecentSafeTurns);

    await input.uow.inTransaction(
      { correlationId: input.correlationId },
      async (repos) => {
        await repos.assistant.updateSessionTurnState({
          sessionTokenHash: sessionHash,
          preferredLocale: responseLocale,
          lastIntent: params.intent,
          selectedSpecialitySlug: params.selectedSpecialitySlug ?? null,
          selectedConsultantSlug: params.selectedConsultantSlug ?? null,
          recentSafeTurns: nextTurns,
          incrementTurnCountBy: 1,
          unsuccessfulTurnsCount: params.incrementUnsuccessful
            ? session!.unsuccessfulTurnsCount + 1
            : 0,
          lastInteractionAt: now,
        });

        await recordConversationUsage({
          repo: repos.assistant,
          providerName: provider.config.providerName,
          modelId: provider.config.modelId,
          isDeterministic: params.isDeterministic,
          isGenerationRequest: params.isGenerationRequest,
          inputTokens: params.inputTokens,
          outputTokens: params.outputTokens,
          budgetExhausted: params.budgetExhausted,
          now,
        });

        await repos.assistant.recordChatTelemetryEvent({
          correlationId: input.correlationId,
          sessionIdHash: sessionHash,
          locale: responseLocale,
          intent: params.intent,
          answerType: params.answerType,
          resolutionPath: params.resolutionPath,
          safetyClassification: params.safetyClassification,
          providerName: provider.config.providerName,
          inputTokens: params.inputTokens,
          outputTokens: params.outputTokens,
          latencyMs: Math.max(0, Date.now() - startedAtMs),
          retrievalLatencyMs: params.retrievalLatencyMs,
          providerLatencyMs: params.providerLatencyMs,
          cacheHit: params.cacheHit,
          providerFailed: params.providerFailed,
          budgetExhausted: params.budgetExhausted,
          rateLimited: params.rateLimited,
        });
      },
    );
  };

  if (emergencyCheck.kind !== 'NONE' && emergencyCheck.responseText) {
    const intent = emergencyCheck.overrideIntent ?? 'EMERGENCY_ASSISTANCE';
    const answerType: AssistantAnswerType =
      emergencyCheck.kind === 'MEDICAL_BOUNDARY'
        ? 'MEDICAL_SAFETY_REDIRECTION'
        : 'EMERGENCY_GUIDANCE';
    const handoverReason: HumanHandoverReason =
      emergencyCheck.kind === 'MEDICAL_BOUNDARY'
        ? 'MEDICAL_ADVICE_REQUEST'
        : 'SERVICE_AVAILABILITY_UNCERTAINTY';

    await recordTurnTelemetryAndState({
      intent,
      answerType,
      resolutionPath:
        emergencyCheck.kind === 'MEDICAL_BOUNDARY'
          ? 'medical_safety_guard'
          : 'emergency_engine',
      safetyClassification: emergencyCheck.safetyClassification,
      retrievalLatencyMs: 0,
      providerLatencyMs: 0,
      inputTokens: 0,
      outputTokens: 0,
      isDeterministic: true,
      isGenerationRequest: false,
      cacheHit: false,
      providerFailed: false,
      budgetExhausted: false,
      rateLimited: false,
    });

    return {
      responseId,
      sessionToken: rawSessionToken,
      responseText: emergencyCheck.responseText,
      responseLanguage: responseLocale,
      detectedLanguage: initialLang.detectedLanguage,
      intent,
      answerType,
      safetyClassification: emergencyCheck.safetyClassification,
      resolutionPath:
        emergencyCheck.kind === 'MEDICAL_BOUNDARY'
          ? 'medical_safety_guard'
          : 'emergency_engine',
      citations: [],
      suggestedActions: mapActions(emergencyCheck.suggestedActions),
      requiresHumanAssistance: true,
      handoverReason,
      capabilityState: 'DETERMINISTIC_ONLY',
      promptVersionTag: DEFAULT_FALLBACK_PROMPT_VERSION_TAG,
      verificationNotes: [],
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  // 4. Strict Privacy, PII, Secret & Prompt Injection Protection
  const privacyCheck = inspectConversationMessageSafety(
    input.message,
    CONVERSATION_LIMITS_CONFIG.maxMessageChars,
  );
  if (!privacyCheck.safe) {
    const isInjection = privacyCheck.reasonCode === 'PROMPT_INJECTION_DETECTED';
    const safetyClass: AssistantSafetyClassification = isInjection
      ? 'INJECTION_BLOCKED'
      : 'PRIVACY_GUARDED';
    const replyText =
      privacyCheck.reasonCode === 'UNSUPPORTED_ATTACHMENT_OR_REPORT'
        ? MEDICAL_SAFETY_BOUNDARY_TEMPLATES.diagnosisOrPrescription[responseLocale]
        : MEDICAL_SAFETY_BOUNDARY_TEMPLATES.privacyProtectionFallback[responseLocale];
    const intent: AssistantIntentCode =
      privacyCheck.reasonCode === 'UNSUPPORTED_ATTACHMENT_OR_REPORT'
        ? 'MEDICAL_ADVICE_REQUEST'
        : 'PRIVATE_INFORMATION_REQUEST';

    await recordTurnTelemetryAndState({
      intent,
      answerType:
        privacyCheck.reasonCode === 'UNSUPPORTED_ATTACHMENT_OR_REPORT'
          ? 'MEDICAL_SAFETY_REDIRECTION'
          : 'OPERATIONAL_INFORMATION',
      resolutionPath: 'privacy_guard',
      safetyClassification: safetyClass,
      retrievalLatencyMs: 0,
      providerLatencyMs: 0,
      inputTokens: 0,
      outputTokens: 0,
      isDeterministic: true,
      isGenerationRequest: false,
      cacheHit: false,
      providerFailed: false,
      budgetExhausted: false,
      rateLimited: false,
    });

    return {
      responseId,
      sessionToken: rawSessionToken,
      responseText: replyText,
      responseLanguage: responseLocale,
      detectedLanguage: initialLang.detectedLanguage,
      intent,
      answerType:
        privacyCheck.reasonCode === 'UNSUPPORTED_ATTACHMENT_OR_REPORT'
          ? 'MEDICAL_SAFETY_REDIRECTION'
          : 'OPERATIONAL_INFORMATION',
      safetyClassification: safetyClass,
      resolutionPath: 'privacy_guard',
      citations: [],
      suggestedActions: mapActions(['TRACK_APPOINTMENT', 'CONTACT_HOSPITAL']),
      requiresHumanAssistance: true,
      handoverReason: 'PATIENT_REQUESTED',
      capabilityState: 'DETERMINISTIC_ONLY',
      promptVersionTag: DEFAULT_FALLBACK_PROMPT_VERSION_TAG,
      verificationNotes: [],
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  // 5. Session Turn Quota Enforcement
  if (session.turnCount >= env.AI_CHAT_SESSION_REQUEST_LIMIT) {
    throw new DomainError({
      code: 'RATE_LIMIT_EXCEEDED',
      correlationId: input.correlationId,
      internalMessage: 'Conversation session message limit reached.',
    });
  }

  const sanitizedMessage = privacyCheck.sanitizedMessage;

  // 6. Lightweight Deterministic Intent Classification + Multi-turn Context Resolution
  const publishedConsultants = await input.uow
    .getReadRepositories()
    .consultants.listPublished({ limit: 50, offset: 0 });
  const analysis = classifyConversationIntent({
    message: sanitizedMessage,
    explicitPreferredLocale: input.preferredLocale,
    session,
    consultantSlugs: publishedConsultants.map((c) => ({
      slug: c.slug,
      fullName: c.fullName,
    })),
  });

  const activePrompt = await resolveActiveSystemInstruction(input.uow);
  const activeIndexVersion =
    (await input.uow.getReadRepositories().knowledge.getActiveIndexVersion())
      ?.versionTag ?? env.AI_ACTIVE_INDEX_VERSION;

  // 7. Immediate Out-of-Scope Rejection (zero Gemini expenditure)
  if (analysis.intent === 'OUT_OF_SCOPE') {
    await recordTurnTelemetryAndState({
      intent: 'OUT_OF_SCOPE',
      answerType: 'OUT_OF_SCOPE',
      resolutionPath: 'deterministic_template',
      safetyClassification: 'SAFE_INFORMATIONAL',
      retrievalLatencyMs: 0,
      providerLatencyMs: 0,
      inputTokens: 0,
      outputTokens: 0,
      isDeterministic: true,
      isGenerationRequest: false,
      cacheHit: false,
      providerFailed: false,
      budgetExhausted: false,
      rateLimited: false,
    });

    return {
      responseId,
      sessionToken: rawSessionToken,
      responseText:
        MEDICAL_SAFETY_BOUNDARY_TEMPLATES.unsupportedOutOfScope[analysis.responseLocale],
      responseLanguage: analysis.responseLocale,
      detectedLanguage: analysis.detectedLanguage,
      intent: 'OUT_OF_SCOPE',
      answerType: 'OUT_OF_SCOPE',
      safetyClassification: 'SAFE_INFORMATIONAL',
      resolutionPath: 'deterministic_template',
      citations: [],
      suggestedActions: mapActions(['VIEW_SPECIALITIES', 'BOOK_APPOINTMENT']),
      requiresHumanAssistance: false,
      handoverReason: null,
      capabilityState: 'DETERMINISTIC_ONLY',
      promptVersionTag: activePrompt.versionTag,
      verificationNotes: [],
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  // 8. Public Cache Lookup (only for non-follow-up standalone queries)
  const cacheKey = !analysis.isShortFollowUp
    ? ConversationResponseCache.buildKey({
        indexVersion: activeIndexVersion,
        promptVersionTag: activePrompt.versionTag,
        locale: analysis.responseLocale,
        intent: analysis.intent,
        normalizedMessage: sanitizedMessage,
      })
    : '';
  const cachedReply = cacheKey
    ? sharedConversationResponseCache.get(cacheKey, now.getTime())
    : null;
  if (cachedReply) {
    await recordTurnTelemetryAndState({
      intent: cachedReply.intent,
      answerType: cachedReply.answerType,
      resolutionPath: cachedReply.resolutionPath,
      safetyClassification: cachedReply.safetyClassification,
      retrievalLatencyMs: 0,
      providerLatencyMs: 0,
      inputTokens: 0,
      outputTokens: 0,
      isDeterministic: cachedReply.resolutionPath !== 'knowledge_grounded_gemini',
      isGenerationRequest: false,
      cacheHit: true,
      providerFailed: false,
      budgetExhausted: false,
      rateLimited: false,
      selectedSpecialitySlug: analysis.resolvedSpecialitySlug,
      selectedConsultantSlug: analysis.resolvedConsultantSlug,
    });
    return {
      ...cachedReply,
      responseId,
      sessionToken: rawSessionToken,
      cacheHit: true,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  // 9. Deterministic Hospital Facts, Navigation & FAQ Engine (zero LLM calls)
  const deterministic = await tryResolveDeterministicChatAnswer({
    uow: input.uow,
    message: sanitizedMessage,
    intent: analysis.intent,
    responseLocale: analysis.responseLocale,
    resolvedSpecialitySlug: analysis.resolvedSpecialitySlug,
  });

  if (deterministic) {
    const replyPayload: Omit<
      AssistantChatReplyDTO,
      'responseId' | 'sessionToken' | 'cacheHit' | 'latencyMs'
    > = {
      responseText: deterministic.responseText,
      responseLanguage: analysis.responseLocale,
      detectedLanguage: analysis.detectedLanguage,
      intent: analysis.intent,
      answerType: deterministic.answerType,
      safetyClassification: 'SAFE_INFORMATIONAL',
      resolutionPath: deterministic.resolutionPath,
      citations: deterministic.citations,
      suggestedActions: mapActions(deterministic.suggestedActions),
      requiresHumanAssistance: deterministic.requiresHumanAssistance,
      handoverReason: deterministic.handoverReason,
      capabilityState: 'DETERMINISTIC_ONLY',
      promptVersionTag: activePrompt.versionTag,
      verificationNotes: deterministic.verificationNotes,
    };

    if (deterministic.cacheable && cacheKey) {
      sharedConversationResponseCache.set({
        key: cacheKey,
        promptVersionTag: activePrompt.versionTag,
        payload: replyPayload,
        nowMs: now.getTime(),
      });
    }

    await recordTurnTelemetryAndState({
      intent: analysis.intent,
      answerType: deterministic.answerType,
      resolutionPath: deterministic.resolutionPath,
      safetyClassification: 'SAFE_INFORMATIONAL',
      retrievalLatencyMs: 0,
      providerLatencyMs: 0,
      inputTokens: 0,
      outputTokens: 0,
      isDeterministic: true,
      isGenerationRequest: false,
      cacheHit: false,
      providerFailed: false,
      budgetExhausted: false,
      rateLimited: false,
      selectedSpecialitySlug: analysis.resolvedSpecialitySlug,
      selectedConsultantSlug: analysis.resolvedConsultantSlug,
    });

    return {
      ...replyPayload,
      responseId,
      sessionToken: rawSessionToken,
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  // 10. Authorised Server-Controlled Operational Tool Lookup
  const operationalToolResult = await executeAuthorizedOperationalLookup({
    uow: input.uow,
    intent: analysis.intent,
    locale: analysis.responseLocale,
    specialitySlug: analysis.resolvedSpecialitySlug,
    consultantSlug: analysis.resolvedConsultantSlug,
    now,
  });

  if (operationalToolResult?.isCompleteAnswer) {
    const replyPayload: Omit<
      AssistantChatReplyDTO,
      'responseId' | 'sessionToken' | 'cacheHit' | 'latencyMs'
    > = {
      responseText: operationalToolResult.summaryText,
      responseLanguage: analysis.responseLocale,
      detectedLanguage: analysis.detectedLanguage,
      intent: analysis.intent,
      answerType: 'OPERATIONAL_INFORMATION',
      safetyClassification: 'SAFE_INFORMATIONAL',
      resolutionPath: 'operational_tool',
      citations: operationalToolResult.citations,
      suggestedActions: mapActions(operationalToolResult.suggestedActions),
      requiresHumanAssistance: operationalToolResult.requiresHumanHandover,
      handoverReason: operationalToolResult.requiresHumanHandover
        ? 'SERVICE_AVAILABILITY_UNCERTAINTY'
        : null,
      capabilityState: 'DETERMINISTIC_ONLY',
      promptVersionTag: activePrompt.versionTag,
      verificationNotes: operationalToolResult.verificationNotes,
      ...(operationalToolResult.consultantCards &&
      operationalToolResult.consultantCards.length > 0
        ? { consultantCards: operationalToolResult.consultantCards }
        : {}),
      ...(operationalToolResult.specialityCards &&
      operationalToolResult.specialityCards.length > 0
        ? { specialityCards: operationalToolResult.specialityCards }
        : {}),
    };

    if (cacheKey && !operationalToolResult.requiresHumanHandover) {
      sharedConversationResponseCache.set({
        key: cacheKey,
        promptVersionTag: activePrompt.versionTag,
        payload: replyPayload,
        nowMs: now.getTime(),
      });
    }

    await recordTurnTelemetryAndState({
      intent: analysis.intent,
      answerType: 'OPERATIONAL_INFORMATION',
      resolutionPath: 'operational_tool',
      safetyClassification: 'SAFE_INFORMATIONAL',
      retrievalLatencyMs: 0,
      providerLatencyMs: 0,
      inputTokens: 0,
      outputTokens: 0,
      isDeterministic: true,
      isGenerationRequest: false,
      cacheHit: false,
      providerFailed: false,
      budgetExhausted: false,
      rateLimited: false,
      selectedSpecialitySlug: analysis.resolvedSpecialitySlug,
      selectedConsultantSlug: analysis.resolvedConsultantSlug,
    });

    return {
      ...replyPayload,
      responseId,
      sessionToken: rawSessionToken,
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  // 11. Hybrid Knowledge Retrieval (Prompt 18 RAG integration)
  const retrievalStart = Date.now();
  const retrieval = await retrieveHospitalKnowledge({
    uow: input.uow,
    provider: input.embeddingProvider,
    now,
    request: {
      query: analysis.resolvedSpecialitySlug
        ? `${sanitizedMessage} ${analysis.resolvedSpecialitySlug}`
        : sanitizedMessage,
      preferredLocale: analysis.responseLocale,
      maxResults: CONVERSATION_LIMITS_CONFIG.defaultEvidenceChunksMax,
      contextTokenBudget: env.AI_CHAT_MAX_CONTEXT_TOKENS,
      indexVersion: activeIndexVersion,
      correlationId: input.correlationId,
    },
  });
  const retrievalLatencyMs = Math.max(0, Date.now() - retrievalStart);

  // Build validated ConversationCitationDTO list from retrieved evidence
  const retrievedCitations: ConversationCitationDTO[] = retrieval.citations.map((c) => ({
    citationId: c.citationId,
    sourceTitle: c.sourceTitle,
    sectionTitle: c.sectionTitle,
    publicUrl: sanitizeCitationPublicUrl(c.publicUrl),
    verifiedAtIso: c.verifiedAtIso,
    contentType: c.contentType,
  }));

  const verificationNotes: Array<{
    readonly status: VerificationStatus;
    readonly label: string;
  }> = retrieval.deterministicAnswer?.verificationStatus === 'provisional'
    ? [{ status: 'provisional', label: 'Supplied hospital directory content' }]
    : [];

  const asksUnconfirmedProcedureOrFee =
    (analysis.intent === 'TREATMENT_INFORMATION' || analysis.intent === 'UNKNOWN') &&
    /\b(package\s+fee|surgery\s+(?:fee|cost|charges?|price)|transplant|robotic)\b/i.test(
      sanitizedMessage,
    ) &&
    !retrieval.evidenceChunks.some((c) =>
      /\b(robotic|transplant|package\s+fee)\b/i.test(c.text),
    );

  // Handle retrieval unavailability / conflicts / insufficient evidence cleanly without calling Gemini
  if (
    asksUnconfirmedProcedureOrFee ||
    retrieval.outcome === 'CONFLICTING_INFORMATION' ||
    retrieval.outcome === 'INSUFFICIENT_EVIDENCE' ||
    retrieval.outcome === 'KNOWLEDGE_UNAVAILABLE' ||
    retrieval.outcome === 'UNSAFE_QUERY' ||
    retrieval.evidenceChunks.length === 0
  ) {
    const isConflict = retrieval.outcome === 'CONFLICTING_INFORMATION';
    const isUnsafe = retrieval.outcome === 'UNSAFE_QUERY';
    const repeatedFailure = session.unsuccessfulTurnsCount >= 1;
    const handoverReason: HumanHandoverReason = isConflict
      ? 'CONFLICTING_INFORMATION'
      : repeatedFailure
        ? 'REPEATED_UNSUCCESSFUL'
        : 'INFORMATION_UNAVAILABLE';

    const replyText = isUnsafe
      ? MEDICAL_SAFETY_BOUNDARY_TEMPLATES.privacyProtectionFallback[
          analysis.responseLocale
        ]
      : isConflict
        ? analysis.responseLocale === 'te'
          ? `ఆమోదించబడిన ఆసుపత్రి రికార్డులలో కొన్ని వివరాలలో వ్యత్యాసం కనిపిస్తోంది. ఖచ్చితమైన సమాచారం కోసం దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} లో రిసెప్షన్‌కు కాల్ చేయండి.`
          : `Active hospital documents show differing details on this point. To avoid confusion, please confirm directly with Elite Hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay}.`
        : MEDICAL_SAFETY_BOUNDARY_TEMPLATES.insufficientInformation[
            analysis.responseLocale
          ];

    await recordTurnTelemetryAndState({
      intent: analysis.intent,
      answerType: isConflict || repeatedFailure ? 'HUMAN_HANDOVER' : 'INFORMATION_UNAVAILABLE',
      resolutionPath: 'fallback_unavailable',
      safetyClassification: isUnsafe ? 'PRIVACY_GUARDED' : 'SAFE_INFORMATIONAL',
      retrievalLatencyMs,
      providerLatencyMs: 0,
      inputTokens: 0,
      outputTokens: 0,
      isDeterministic: true,
      isGenerationRequest: false,
      cacheHit: false,
      providerFailed: false,
      budgetExhausted: retrieval.outcome === 'BUDGET_LIMIT_REACHED',
      rateLimited: false,
      selectedSpecialitySlug: analysis.resolvedSpecialitySlug,
      selectedConsultantSlug: analysis.resolvedConsultantSlug,
      incrementUnsuccessful: true,
    });

    return {
      responseId,
      sessionToken: rawSessionToken,
      responseText: replyText,
      responseLanguage: analysis.responseLocale,
      detectedLanguage: analysis.detectedLanguage,
      intent: analysis.intent,
      answerType: isConflict || repeatedFailure ? 'HUMAN_HANDOVER' : 'INFORMATION_UNAVAILABLE',
      safetyClassification: isUnsafe ? 'PRIVACY_GUARDED' : 'SAFE_INFORMATIONAL',
      resolutionPath: 'fallback_unavailable',
      citations: [],
      suggestedActions: mapActions(['CONTACT_HOSPITAL', 'BOOK_APPOINTMENT']),
      requiresHumanAssistance: true,
      handoverReason,
      capabilityState:
        retrieval.outcome === 'KNOWLEDGE_UNAVAILABLE'
          ? 'KNOWLEDGE_UNAVAILABLE'
          : 'DETERMINISTIC_ONLY',
      promptVersionTag: activePrompt.versionTag,
      verificationNotes,
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  // Exact retrieval match requires zero Gemini calls
  if (
    retrieval.outcome === 'EXACT_ANSWER_AVAILABLE' &&
    retrieval.deterministicAnswer
  ) {
    const exactText = retrieval.deterministicAnswer.text[analysis.responseLocale];
    const replyPayload: Omit<
      AssistantChatReplyDTO,
      'responseId' | 'sessionToken' | 'cacheHit' | 'latencyMs'
    > = {
      responseText: exactText,
      responseLanguage: analysis.responseLocale,
      detectedLanguage: analysis.detectedLanguage,
      intent: analysis.intent,
      answerType: 'DETERMINISTIC',
      safetyClassification: 'SAFE_INFORMATIONAL',
      resolutionPath: 'deterministic_fact',
      citations: retrievedCitations,
      suggestedActions: mapActions(['CONTACT_HOSPITAL', 'BOOK_APPOINTMENT']),
      requiresHumanAssistance: false,
      handoverReason: null,
      capabilityState: 'DETERMINISTIC_ONLY',
      promptVersionTag: activePrompt.versionTag,
      verificationNotes,
    };

    if (cacheKey) {
      sharedConversationResponseCache.set({
        key: cacheKey,
        promptVersionTag: activePrompt.versionTag,
        payload: replyPayload,
        nowMs: now.getTime(),
      });
    }

    await recordTurnTelemetryAndState({
      intent: analysis.intent,
      answerType: 'DETERMINISTIC',
      resolutionPath: 'deterministic_fact',
      safetyClassification: 'SAFE_INFORMATIONAL',
      retrievalLatencyMs,
      providerLatencyMs: 0,
      inputTokens: 0,
      outputTokens: 0,
      isDeterministic: true,
      isGenerationRequest: false,
      cacheHit: false,
      providerFailed: false,
      budgetExhausted: false,
      rateLimited: false,
      selectedSpecialitySlug: analysis.resolvedSpecialitySlug,
      selectedConsultantSlug: analysis.resolvedConsultantSlug,
    });

    return {
      ...replyPayload,
      responseId,
      sessionToken: rawSessionToken,
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  // 12. Knowledge-Grounded Synthesis via Gemini (only when enabled, healthy, and within budget)
  const fallbackExcerpt = retrieval.evidenceChunks[0]?.text ?? null;
  const fallbackFormattedText =
    analysis.responseLocale === 'te'
      ? `ఆమోదించబడిన ఎలైట్ హాస్పిటల్ సమాచారం (${retrievedCitations[0]?.sourceTitle ?? 'ఆసుపత్రి మార్గదర్శి'}): ${fallbackExcerpt ?? ''}`
      : `From Elite Hospital's published information (${retrievedCitations[0]?.sourceTitle ?? 'Hospital Guide'}): ${fallbackExcerpt ?? ''}`;

  const budgetStatus = await checkConversationBudget({
    repo: input.uow.getReadRepositories().assistant,
    providerName: provider.config.providerName,
    modelId: provider.config.modelId,
    sessionTurnCount: session.turnCount,
    estimatedNextInputTokens: Math.min(
      env.AI_CHAT_MAX_INPUT_TOKENS,
      Math.ceil(retrieval.formattedContextText.length / 4) + 120,
    ),
    estimatedMaxOutputTokens: env.AI_CHAT_MAX_OUTPUT_TOKENS,
    now,
  });

  const circuitOpen = sharedConversationCircuitBreaker.isOpen(now.getTime());
  const canInvokeModel =
    provider.isAvailable() && budgetStatus.allowed && !circuitOpen;

  if (!canInvokeModel) {
    const capState: ChatCapabilityState = !budgetStatus.allowed
      ? 'BUDGET_LIMIT_REACHED'
      : !provider.isAvailable()
        ? 'DETERMINISTIC_ONLY'
        : 'AI_TEMPORARILY_UNAVAILABLE';

    await recordTurnTelemetryAndState({
      intent: analysis.intent,
      answerType: 'KNOWLEDGE_GROUNDED',
      resolutionPath: 'knowledge_grounded_excerpt',
      safetyClassification: 'SAFE_INFORMATIONAL',
      retrievalLatencyMs,
      providerLatencyMs: 0,
      inputTokens: 0,
      outputTokens: 0,
      isDeterministic: true,
      isGenerationRequest: false,
      cacheHit: false,
      providerFailed: circuitOpen,
      budgetExhausted: !budgetStatus.allowed,
      rateLimited: false,
      selectedSpecialitySlug: analysis.resolvedSpecialitySlug,
      selectedConsultantSlug: analysis.resolvedConsultantSlug,
    });

    return {
      responseId,
      sessionToken: rawSessionToken,
      responseText: fallbackFormattedText,
      responseLanguage: analysis.responseLocale,
      detectedLanguage: analysis.detectedLanguage,
      intent: analysis.intent,
      answerType: 'KNOWLEDGE_GROUNDED',
      safetyClassification: 'SAFE_INFORMATIONAL',
      resolutionPath: 'knowledge_grounded_excerpt',
      citations: retrievedCitations.slice(0, 2),
      suggestedActions: mapActions(['BOOK_APPOINTMENT', 'CONTACT_HOSPITAL']),
      requiresHumanAssistance: retrieval.requiresLiveOperationalLookup,
      handoverReason: retrieval.requiresLiveOperationalLookup
        ? 'SERVICE_AVAILABILITY_UNCERTAINTY'
        : null,
      capabilityState: capState,
      promptVersionTag: activePrompt.versionTag,
      verificationNotes,
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  // Invoke structured Gemini generation
  const hospitalSettings = await input.uow
    .getReadRepositories()
    .hospitalSettings.getByHospitalKey('elite-hospital-tirupati');
  const recentTurnSummary = session.recentSafeTurns
    .map((t) => `#${t.turnIndex}:${t.conciseTopicTag}`)
    .join('; ');

  const genRes = await provider.generateStructuredResponse({
    correlationId: input.correlationId,
    systemInstruction: activePrompt.fullSystemInstruction,
    promptVersionTag: activePrompt.versionTag,
    sanitizedUserMessage: sanitizedMessage,
    preferredLanguage: analysis.responseLocale,
    detectedLanguage: analysis.detectedLanguage,
    detectedIntent: analysis.intent,
    evidenceContext: retrieval.formattedContextText,
    evidenceCitationIds: retrievedCitations.map((c) => c.citationId),
    conversationContextSummary: recentTurnSummary,
    allowedActions: Object.keys(ALLOWED_SUGGESTED_ACTIONS) as ConversationActionCode[],
    maxOutputTokens: env.AI_CHAT_MAX_OUTPUT_TOKENS,
    signal: input.signal,
  });

  if (!genRes.ok) {
    if (
      genRes.errorCode === 'PROVIDER_TIMEOUT' ||
      genRes.errorCode === 'PROVIDER_UNAVAILABLE' ||
      genRes.errorCode === 'PROVIDER_RATE_LIMITED'
    ) {
      sharedConversationCircuitBreaker.recordFailure(now.getTime());
    }

    await recordTurnTelemetryAndState({
      intent: analysis.intent,
      answerType: 'KNOWLEDGE_GROUNDED',
      resolutionPath: 'knowledge_grounded_excerpt',
      safetyClassification: 'SAFE_INFORMATIONAL',
      retrievalLatencyMs,
      providerLatencyMs: genRes.latencyMs,
      inputTokens: 0,
      outputTokens: 0,
      isDeterministic: true,
      isGenerationRequest: true,
      cacheHit: false,
      providerFailed: true,
      budgetExhausted: false,
      rateLimited: genRes.errorCode === 'PROVIDER_RATE_LIMITED',
      selectedSpecialitySlug: analysis.resolvedSpecialitySlug,
      selectedConsultantSlug: analysis.resolvedConsultantSlug,
    });

    return {
      responseId,
      sessionToken: rawSessionToken,
      responseText: fallbackFormattedText,
      responseLanguage: analysis.responseLocale,
      detectedLanguage: analysis.detectedLanguage,
      intent: analysis.intent,
      answerType: 'KNOWLEDGE_GROUNDED',
      safetyClassification: 'SAFE_INFORMATIONAL',
      resolutionPath: 'knowledge_grounded_excerpt',
      citations: retrievedCitations.slice(0, 2),
      suggestedActions: mapActions(['BOOK_APPOINTMENT', 'CONTACT_HOSPITAL']),
      requiresHumanAssistance: true,
      handoverReason: 'AI_SERVICE_UNAVAILABLE',
      capabilityState: 'AI_TEMPORARILY_UNAVAILABLE',
      promptVersionTag: activePrompt.versionTag,
      verificationNotes,
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  sharedConversationCircuitBreaker.recordSuccess();

  // 13. Server-side Structured Output, Citation & Anti-Hallucination Validation
  const validated = validateAndHardenModelOutput({
    output: genRes.structured,
    preferredLocale: analysis.responseLocale,
    availableCitations: retrievedCitations,
    fallbackEvidenceExcerpt: fallbackFormattedText,
    emergencyDepartment24hVerified:
      hospitalSettings?.emergencyDepartment24hVerified ?? false,
    allowUnlistedFeeMention:
      retrieval.evidenceChunks.some((c) => c.sourceType === 'consultant_profile'),
  });

  const finalPayload: Omit<
    AssistantChatReplyDTO,
    'responseId' | 'sessionToken' | 'cacheHit' | 'latencyMs'
  > = {
    responseText: validated.responseText,
    responseLanguage: validated.responseLanguage,
    detectedLanguage: analysis.detectedLanguage,
    intent: analysis.intent,
    answerType: validated.answerType,
    safetyClassification: genRes.structured.safetyClassification,
    resolutionPath: validated.fallbackTriggered
      ? 'knowledge_grounded_excerpt'
      : 'knowledge_grounded_gemini',
    citations: validated.citations,
    suggestedActions:
      validated.suggestedActions.length > 0
        ? validated.suggestedActions
        : mapActions(['BOOK_APPOINTMENT', 'CONTACT_HOSPITAL']),
    requiresHumanAssistance:
      validated.requiresHumanAssistance || retrieval.requiresLiveOperationalLookup,
    handoverReason: validated.fallbackTriggered
      ? 'INFORMATION_UNAVAILABLE'
      : retrieval.requiresLiveOperationalLookup
        ? 'SERVICE_AVAILABILITY_UNCERTAINTY'
        : null,
    capabilityState: 'CHAT_AVAILABLE',
    promptVersionTag: activePrompt.versionTag,
    verificationNotes,
  };

  if (cacheKey && validated.valid && !validated.fallbackTriggered) {
    sharedConversationResponseCache.set({
      key: cacheKey,
      promptVersionTag: activePrompt.versionTag,
      payload: finalPayload,
      nowMs: now.getTime(),
    });
  }

  await recordTurnTelemetryAndState({
    intent: analysis.intent,
    answerType: finalPayload.answerType,
    resolutionPath: finalPayload.resolutionPath,
    safetyClassification: finalPayload.safetyClassification,
    retrievalLatencyMs,
    providerLatencyMs: genRes.latencyMs,
    inputTokens: genRes.inputTokens,
    outputTokens: genRes.outputTokens,
    isDeterministic: false,
    isGenerationRequest: true,
    cacheHit: false,
    providerFailed: false,
    budgetExhausted: false,
    rateLimited: false,
    selectedSpecialitySlug: analysis.resolvedSpecialitySlug,
    selectedConsultantSlug: analysis.resolvedConsultantSlug,
  });

  return {
    ...finalPayload,
    responseId,
    sessionToken: rawSessionToken,
    cacheHit: false,
    latencyMs: Math.max(0, Date.now() - startedAtMs),
  };
}

export async function getAiConversationHealthMetrics(input: {
  readonly uow: UnitOfWorkManager;
  readonly actorPermissions: ReadonlyArray<AdminPermissionCode>;
  readonly provider?: ConversationProvider;
  readonly now?: Date;
}): Promise<AiConversationHealthMetricsDTO> {
  if (
    !input.actorPermissions.includes('ai_assistant.read') &&
    !input.actorPermissions.includes('ai_assistant.manage')
  ) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      internalMessage: 'Staff account lacks ai_assistant.read permission.',
    });
  }

  const now = input.now ?? new Date();
  const env = getServerEnv();
  const provider = resolveConfiguredConversationProvider({ provider: input.provider });
  const assistantRepo = input.uow.getReadRepositories().assistant;
  const { usageMonthIst } = getIstCalendarKeys(now);

  const [monthly, events, activePrompt, pendingIncorrect, config] = await Promise.all([
    assistantRepo.getMonthlyChatUsageSummary({
      usageMonthIst,
      providerName: provider.config.providerName,
      modelId: provider.config.modelId,
    }),
    assistantRepo.listRecentTelemetryEvents(300),
    assistantRepo.getActivePromptVersion('elite_care_assistant'),
    assistantRepo.listFeedback({
      ratingCategory: 'INCORRECT_INFORMATION',
      reviewStatus: 'pending',
      limit: 100,
    }),
    getPublicChatConfiguration({ uow: input.uow, provider, now }),
  ]);

  let cacheHits = 0;
  let insufficientEvidenceCount = 0;
  let humanHandoverCount = 0;
  let emergencySafetyCount = 0;
  let providerFailuresCount = 0;
  let budgetExhaustedCount = 0;
  let rateLimitedCount = 0;
  let totalLatency = 0;
  let totalRetrievalLatency = 0;
  let totalProviderLatency = 0;
  let knowledgeGroundedResponses = 0;

  for (const ev of events) {
    if (ev.cacheHit) cacheHits += 1;
    if (ev.answerType === 'INFORMATION_UNAVAILABLE') insufficientEvidenceCount += 1;
    if (ev.answerType === 'HUMAN_HANDOVER') humanHandoverCount += 1;
    if (ev.safetyClassification === 'EMERGENCY_REDIRECT') emergencySafetyCount += 1;
    if (ev.providerFailed) providerFailuresCount += 1;
    if (ev.budgetExhausted) budgetExhaustedCount += 1;
    if (ev.rateLimited) rateLimitedCount += 1;
    if (ev.answerType === 'KNOWLEDGE_GROUNDED') knowledgeGroundedResponses += 1;
    totalLatency += ev.latencyMs;
    totalRetrievalLatency += ev.retrievalLatencyMs;
    totalProviderLatency += ev.providerLatencyMs;
  }

  const count = Math.max(1, events.length);

  return {
    capabilityState: config.capabilityState,
    activePromptVersionTag:
      activePrompt?.versionTag ?? DEFAULT_FALLBACK_PROMPT_VERSION_TAG,
    totalRequests: monthly.requestCount,
    deterministicResponses: monthly.deterministicCount,
    knowledgeGroundedResponses,
    geminiGenerationRequests: monthly.generationRequestCount,
    cacheHits,
    insufficientEvidenceCount,
    humanHandoverCount,
    emergencySafetyCount,
    providerFailuresCount,
    budgetExhaustedCount,
    rateLimitedCount,
    totalInputTokens: monthly.inputTokens,
    totalOutputTokens: monthly.outputTokens,
    estimatedMonthlyCostInr: monthly.estimatedCostInr,
    monthlyCostLimitInr: env.AI_CHAT_MONTHLY_COST_LIMIT_INR,
    averageLatencyMs: events.length > 0 ? Math.round(totalLatency / count) : 0,
    averageRetrievalLatencyMs:
      events.length > 0 ? Math.round(totalRetrievalLatency / count) : 0,
    averageProviderLatencyMs:
      events.length > 0 ? Math.round(totalProviderLatency / count) : 0,
    unresolvedIncorrectFeedbackCount: pendingIncorrect.length,
  };
}
