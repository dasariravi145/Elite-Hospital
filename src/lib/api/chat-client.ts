import type {
  AssistantAnswerType,
  AssistantChatReplyDTO,
  AssistantIntentCode,
  ChatCapabilityState,
  ChatSessionDTO,
  ConversationActionCode,
  ConversationCitationDTO,
  ConversationSuggestedActionDTO,
  FeedbackRatingCategory,
  HumanHandoverReason,
  PublicChatConfigurationDTO,
} from '@/domain/assistant/types';
import type { Locale } from '@/types/i18n';

export type {
  AssistantAnswerType,
  AssistantChatReplyDTO,
  AssistantIntentCode,
  ChatCapabilityState,
  ChatSessionDTO,
  ConversationActionCode,
  ConversationCitationDTO,
  ConversationSuggestedActionDTO,
  FeedbackRatingCategory,
  HumanHandoverReason,
  PublicChatConfigurationDTO,
};

export interface ChatApiClientError {
  readonly code: string;
  readonly message: string;
  readonly correlationId?: string;
}

export type ChatApiResult<T> =
  | { readonly ok: true; readonly data: T; readonly correlationId?: string }
  | { readonly ok: false; readonly error: ChatApiClientError };

async function parseApiResponse<T>(res: Response): Promise<ChatApiResult<T>> {
  const payload = (await res.json()) as
    | { readonly success: true; readonly data: T; readonly correlationId?: string }
    | {
        readonly success: false;
        readonly error?: { readonly code?: string; readonly message?: string };
        readonly correlationId?: string;
      };

  if (res.ok && payload && 'success' in payload && payload.success) {
    return {
      ok: true,
      data: payload.data,
      correlationId: payload.correlationId,
    };
  }

  const errObj = payload && 'error' in payload ? payload.error : undefined;
  return {
    ok: false,
    error: {
      code: errObj?.code ?? 'INTERNAL_ERROR',
      message:
        errObj?.message ??
        'Unable to reach Elite Care Assistant right now. Please call 077998 10077.',
      correlationId: payload?.correlationId,
    },
  };
}

export async function fetchChatConfiguration(
  signal?: AbortSignal,
): Promise<ChatApiResult<PublicChatConfigurationDTO>> {
  const res = await fetch('/api/v1/chat/configuration', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });
  return parseApiResponse<PublicChatConfigurationDTO>(res);
}

export async function createChatSession(
  preferredLocale: Locale = 'en',
  signal?: AbortSignal,
): Promise<ChatApiResult<ChatSessionDTO>> {
  const res = await fetch('/api/v1/chat/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ preferredLocale }),
    signal,
  });
  return parseApiResponse<ChatSessionDTO>(res);
}

export async function sendChatMessage(input: {
  readonly message: string;
  readonly sessionToken?: string;
  readonly preferredLocale?: Locale;
  readonly signal?: AbortSignal;
}): Promise<ChatApiResult<AssistantChatReplyDTO>> {
  const res = await fetch('/api/v1/chat/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      message: input.message,
      ...(input.sessionToken ? { sessionToken: input.sessionToken } : {}),
      ...(input.preferredLocale ? { preferredLocale: input.preferredLocale } : {}),
    }),
    signal: input.signal,
  });
  return parseApiResponse<AssistantChatReplyDTO>(res);
}

export async function endChatSession(
  sessionToken: string,
): Promise<ChatApiResult<{ readonly ended: boolean }>> {
  const res = await fetch('/api/v1/chat/session/end', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ sessionToken }),
  });
  return parseApiResponse<{ readonly ended: boolean }>(res);
}

export async function submitChatFeedback(input: {
  readonly responseId: string;
  readonly sessionToken: string;
  readonly locale: Locale;
  readonly ratingCategory: FeedbackRatingCategory;
  readonly intent: AssistantIntentCode;
  readonly answerType: AssistantAnswerType;
}): Promise<
  ChatApiResult<{
    readonly feedbackId: string;
    readonly ratingCategory: FeedbackRatingCategory;
    readonly recordedAtIso: string;
  }>
> {
  const res = await fetch('/api/v1/chat/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(input),
  });
  return parseApiResponse(res);
}
