'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_ASSISTANT_IDENTITY,
} from '@/config/assistant';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import type {
  AssistantAnswerType,
  AssistantChatReplyDTO,
  AssistantConsultantCardDTO,
  AssistantIntentCode,
  AssistantSafetyClassification,
  AssistantSpecialityCardDTO,
  ChatCapabilityState,
  ConversationCitationDTO,
  ConversationSuggestedActionDTO,
  FeedbackRatingCategory,
  HumanHandoverReason,
  PublicChatConfigurationDTO,
} from '@/domain/assistant/types';
import {
  createChatSession,
  endChatSession,
  fetchChatConfiguration,
  sendChatMessage,
  submitChatFeedback,
} from '@/lib/api/chat-client';
import {
  sanitizeAssistantRenderText,
} from '@/lib/assistant/assistant-action-resolver';
import { ASSISTANT_UI_COPY } from '@/lib/assistant/assistant-copy';
import type { VerificationStatus } from '@/types/hospital';
import type { Locale } from '@/types/i18n';

export interface AssistantUiMessage {
  readonly id: string;
  readonly role: 'patient' | 'assistant';
  readonly responseId?: string;
  readonly text: string;
  readonly locale: Locale;
  readonly intent?: AssistantIntentCode;
  readonly answerType?: AssistantAnswerType;
  readonly safetyClassification?: AssistantSafetyClassification;
  readonly citations?: ReadonlyArray<ConversationCitationDTO>;
  readonly suggestedActions?: ReadonlyArray<ConversationSuggestedActionDTO>;
  readonly consultantCards?: ReadonlyArray<AssistantConsultantCardDTO>;
  readonly specialityCards?: ReadonlyArray<AssistantSpecialityCardDTO>;
  readonly requiresHumanAssistance?: boolean;
  readonly handoverReason?: HumanHandoverReason | null;
  readonly verificationNotes?: ReadonlyArray<{
    readonly status: VerificationStatus;
    readonly label: string;
  }>;
  readonly createdAtIso: string;
}

export interface AssistantRetryableError {
  readonly failedMessage: string;
  readonly displayMessage: string;
  readonly errorCode: string;
  readonly canRetry: boolean;
}

export interface AssistantApiAdapter {
  readonly fetchChatConfiguration: typeof fetchChatConfiguration;
  readonly createChatSession: typeof createChatSession;
  readonly sendChatMessage: typeof sendChatMessage;
  readonly endChatSession: typeof endChatSession;
  readonly submitChatFeedback: typeof submitChatFeedback;
}

const DEFAULT_API_ADAPTER: AssistantApiAdapter = {
  fetchChatConfiguration,
  createChatSession,
  sendChatMessage,
  endChatSession,
  submitChatFeedback,
};

export const DEFAULT_PUBLIC_CHAT_CONFIG: PublicChatConfigurationDTO = {
  assistantName: DEFAULT_ASSISTANT_IDENTITY.name,
  assistantDescription: DEFAULT_ASSISTANT_IDENTITY.description,
  aiDisclosure: DEFAULT_ASSISTANT_IDENTITY.aiDisclosure,
  capabilityState: 'DETERMINISTIC_ONLY',
  streamingEnabled: false,
  historyEnabled: false,
  maxMessageLength: 500,
  supportedActions: [],
  emergencyNumber: HOSPITAL_CONFIG.contact.nationalEmergencyNumber,
  receptionPhoneDisplay: HOSPITAL_CONFIG.contact.primaryDisplay,
};

export interface UseAssistantConversationOptions {
  readonly locale: Locale;
  readonly isPanelOpen: boolean;
  readonly apiAdapter?: AssistantApiAdapter;
  readonly initialConfiguration?: PublicChatConfigurationDTO;
  readonly requestTimeoutMs?: number;
}

/**
 * Manages transient client-side conversational state strictly in React memory.
 * Defers backend configuration fetch until first panel open, cancels pending requests
 * via AbortController, prevents duplicate submissions and stale cross-session replies,
 * and never persists raw patient messages to browser storage.
 */
export function useAssistantConversation({
  locale,
  isPanelOpen,
  apiAdapter = DEFAULT_API_ADAPTER,
  initialConfiguration,
  requestTimeoutMs = 15000,
}: UseAssistantConversationOptions) {
  const [configuration, setConfiguration] = useState<PublicChatConfigurationDTO>(
    initialConfiguration ?? DEFAULT_PUBLIC_CHAT_CONFIG,
  );
  const [hasLoadedConfig, setHasLoadedConfig] = useState(Boolean(initialConfiguration));
  const [isLoadingConfig, setIsLoadingConfig] = useState(false);

  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantUiMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [retryableError, setRetryableError] =
    useState<AssistantRetryableError | null>(null);
  const [feedbackByResponseId, setFeedbackByResponseId] = useState<
    Readonly<Record<string, FeedbackRatingCategory>>
  >({});

  const requestSeqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const sessionTokenRef = useRef<string | null>(null);
  sessionTokenRef.current = sessionToken;

  useEffect(() => {
    if (!isPanelOpen || hasLoadedConfig) {
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setIsLoadingConfig(true);

    void apiAdapter
      .fetchChatConfiguration(controller.signal)
      .then((res) => {
        if (cancelled) return;
        if (res.ok) {
          setConfiguration(res.data);
        }
        setHasLoadedConfig(true);
      })
      .catch(() => {
        if (!cancelled) setHasLoadedConfig(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingConfig(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isPanelOpen, hasLoadedConfig, apiAdapter]);

  const cancelActiveRequest = useCallback(() => {
    requestSeqRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsSending(false);
  }, []);

  const sendMessage = useCallback(
    async (rawInput: string) => {
      const copy = ASSISTANT_UI_COPY[locale];
      const cleaned = sanitizeAssistantRenderText(rawInput);

      if (!cleaned) {
        return;
      }
      if (cleaned.length > configuration.maxMessageLength) {
        setRetryableError({
          failedMessage: cleaned,
          displayMessage: copy.validationTooLong,
          errorCode: 'VALIDATION_ERROR',
          canRetry: false,
        });
        return;
      }
      // Prevent duplicate concurrent requests while a turn is already in flight
      if (isSending) {
        return;
      }

      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), requestTimeoutMs);

      const patientMsg: AssistantUiMessage = {
        id: `pt-${seq}-${Date.now()}`,
        role: 'patient',
        text: cleaned,
        locale,
        createdAtIso: new Date().toISOString(),
      };

      setRetryableError(null);
      setMessages((prev) => [...prev, patientMsg]);
      setIsSending(true);

      try {
        const res = await apiAdapter.sendChatMessage({
          message: cleaned,
          sessionToken: sessionTokenRef.current ?? undefined,
          preferredLocale: locale,
          signal: controller.signal,
        });

        // Ignore stale replies from cancelled requests or previous conversations
        if (requestSeqRef.current !== seq) {
          return;
        }

        if (!res.ok) {
          const isRateLimit = res.error.code === 'RATE_LIMIT_EXCEEDED';
          setRetryableError({
            failedMessage: cleaned,
            displayMessage: res.error.message || copy.genericErrorText,
            errorCode: res.error.code,
            canRetry: !isRateLimit && res.error.code !== 'VALIDATION_ERROR',
          });
          return;
        }

        const reply: AssistantChatReplyDTO = res.data;
        if (reply.sessionToken) {
          setSessionToken(reply.sessionToken);
        }
        setConfiguration((prev) => ({
          ...prev,
          capabilityState: reply.capabilityState,
        }));

        const assistantMsg: AssistantUiMessage = {
          id: reply.responseId,
          role: 'assistant',
          responseId: reply.responseId,
          text: sanitizeAssistantRenderText(reply.responseText),
          locale: reply.responseLanguage,
          intent: reply.intent,
          answerType: reply.answerType,
          safetyClassification: reply.safetyClassification,
          citations: reply.citations,
          suggestedActions: reply.suggestedActions,
          consultantCards: reply.consultantCards,
          specialityCards: reply.specialityCards,
          requiresHumanAssistance: reply.requiresHumanAssistance,
          handoverReason: reply.handoverReason,
          verificationNotes: reply.verificationNotes,
          createdAtIso: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        if (requestSeqRef.current !== seq) {
          return;
        }
        const aborted =
          err instanceof Error && err.name === 'AbortError';
        if (!aborted) {
          setRetryableError({
            failedMessage: cleaned,
            displayMessage: copy.genericErrorText,
            errorCode: 'NETWORK_ERROR',
            canRetry: true,
          });
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        if (requestSeqRef.current === seq) {
          setIsSending(false);
        }
      }
    },
    [apiAdapter, configuration.maxMessageLength, isSending, locale, requestTimeoutMs],
  );

  const retryLastFailedMessage = useCallback(async () => {
    if (!retryableError || !retryableError.canRetry || isSending) {
      return;
    }
    const text = retryableError.failedMessage;
    setRetryableError(null);
    await sendMessage(text);
  }, [isSending, retryableError, sendMessage]);

  const startNewConversation = useCallback(() => {
    requestSeqRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    const oldToken = sessionTokenRef.current;
    setIsSending(false);
    setMessages([]);
    setRetryableError(null);
    setSessionToken(null);
    setFeedbackByResponseId({});

    if (oldToken) {
      void apiAdapter.endChatSession(oldToken).catch(() => {
        // Best-effort session cleanup
      });
    }
  }, [apiAdapter]);

  const submitFeedback = useCallback(
    async (
      message: AssistantUiMessage,
      category: FeedbackRatingCategory,
    ) => {
      if (
        !message.responseId ||
        !sessionTokenRef.current ||
        feedbackByResponseId[message.responseId]
      ) {
        return;
      }

      // Optimistically guard duplicate submissions
      setFeedbackByResponseId((prev) => ({
        ...prev,
        [message.responseId!]: category,
      }));

      const res = await apiAdapter
        .submitChatFeedback({
          responseId: message.responseId,
          sessionToken: sessionTokenRef.current,
          locale: message.locale,
          ratingCategory: category,
          intent: message.intent ?? 'UNKNOWN',
          answerType: message.answerType ?? 'KNOWLEDGE_GROUNDED',
        })
        .catch(() => null);

      if (!res || !res.ok) {
        setFeedbackByResponseId((prev) => {
          const next = { ...prev };
          delete next[message.responseId!];
          return next;
        });
      }
    },
    [apiAdapter, feedbackByResponseId],
  );

  const capabilityState: ChatCapabilityState = configuration.capabilityState;

  return {
    configuration,
    capabilityState,
    isLoadingConfig,
    sessionToken,
    messages,
    isSending,
    retryableError,
    feedbackByResponseId,
    sendMessage,
    retryLastFailedMessage,
    cancelActiveRequest,
    startNewConversation,
    submitFeedback,
  };
}
