import 'server-only';
import { z } from 'zod';
import { getServerEnv } from '@/config/env';
import {
  ASSISTANT_ANSWER_TYPES,
  ASSISTANT_INTENT_CODES,
  ASSISTANT_SAFETY_CLASSIFICATIONS,
  CONVERSATION_ACTION_CODES,
  type ConversationGenerationRequest,
  type ConversationProvider,
  type ConversationProviderConfig,
  type ConversationProviderErrorCode,
  type ConversationProviderFailure,
  type ConversationProviderResponse,
  type ConversationStructuredOutput,
} from '@/domain/assistant/types';

const structuredOutputSchema = z
  .object({
    responseText: z.string().trim().min(1).max(2400),
    responseLanguage: z.enum(['en', 'te']),
    intent: z.enum(ASSISTANT_INTENT_CODES),
    answerType: z.enum(ASSISTANT_ANSWER_TYPES),
    evidenceReferences: z.array(z.string().trim().max(32)).max(10).default([]),
    suggestedActions: z.array(z.enum(CONVERSATION_ACTION_CODES)).max(5).default([]),
    requiresHumanAssistance: z.boolean().default(false),
    safetyClassification: z.enum(ASSISTANT_SAFETY_CLASSIFICATIONS),
  })
  .strict();

export class DisabledConversationProvider implements ConversationProvider {
  readonly config: ConversationProviderConfig;

  constructor(config?: Partial<ConversationProviderConfig>) {
    this.config = {
      providerName: 'disabled',
      modelId: config?.modelId ?? 'gemini-2.5-flash',
      maxOutputTokens: config?.maxOutputTokens ?? 350,
      timeoutMs: config?.timeoutMs ?? 12000,
      maxRetries: config?.maxRetries ?? 0,
      streamingSupported: false,
    };
  }

  isAvailable(): boolean {
    return false;
  }

  async generateStructuredResponse(): Promise<
    ConversationProviderResponse | ConversationProviderFailure
  > {
    return {
      ok: false,
      errorCode: 'PROVIDER_DISABLED',
      retryable: false,
      message:
        'External AI conversation generation is intentionally disabled until provider configuration is verified.',
      latencyMs: 0,
    };
  }
}

/**
 * Provider-independent Gemini REST structured-output client compatible with Cloudflare Workers
 * (`fetch` + `AbortController`). Never exposes API keys or silently upgrades paid tiers.
 */
export class GeminiConversationProvider implements ConversationProvider {
  readonly config: ConversationProviderConfig;
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(options: {
    readonly apiKey: string;
    readonly modelId: string;
    readonly maxOutputTokens?: number;
    readonly timeoutMs?: number;
    readonly maxRetries?: number;
    readonly streamingSupported?: boolean;
    readonly baseUrl?: string;
  }) {
    this.apiKey = options.apiKey;
    this.baseUrl =
      options.baseUrl ?? 'https://generativelanguage.googleapis.com/v1beta';
    this.config = {
      providerName: 'gemini',
      modelId: options.modelId,
      maxOutputTokens: Math.max(64, Math.min(1024, options.maxOutputTokens ?? 350)),
      timeoutMs: Math.max(1000, Math.min(30000, options.timeoutMs ?? 12000)),
      maxRetries: Math.max(0, Math.min(3, options.maxRetries ?? 2)),
      streamingSupported: Boolean(options.streamingSupported),
    };
  }

  isAvailable(): boolean {
    return Boolean(this.apiKey.trim());
  }

  private async executeOnce(
    request: ConversationGenerationRequest,
  ): Promise<ConversationProviderResponse | ConversationProviderFailure> {
    const started = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeoutMs);

    const onExternalAbort = () => controller.abort();
    if (request.signal) {
      if (request.signal.aborted) {
        clearTimeout(timeoutId);
        return {
          ok: false,
          errorCode: 'ABORTED',
          retryable: false,
          message: 'Generation request was cancelled.',
          latencyMs: 0,
        };
      }
      request.signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const userEnvelope = [
      `<conversation_state>`,
      `preferredLanguage: ${request.preferredLanguage}`,
      `detectedLanguage: ${request.detectedLanguage}`,
      `detectedIntent: ${request.detectedIntent}`,
      `allowedSuggestedActions: ${request.allowedActions.join(', ')}`,
      request.conversationContextSummary
        ? `recentTurnsMetadata: ${request.conversationContextSummary}`
        : `recentTurnsMetadata: none`,
      `</conversation_state>`,
      ``,
      `<hospital_evidence_data>`,
      request.evidenceContext || 'No approved evidence excerpts available.',
      `</hospital_evidence_data>`,
      ``,
      `<user_message>`,
      request.sanitizedUserMessage,
      `</user_message>`,
    ].join('\n');

    const endpoint = `${this.baseUrl}/models/${encodeURIComponent(this.config.modelId)}:generateContent`;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: request.systemInstruction }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: userEnvelope }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: Math.min(this.config.maxOutputTokens, request.maxOutputTokens),
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              required: [
                'responseText',
                'responseLanguage',
                'intent',
                'answerType',
                'evidenceReferences',
                'suggestedActions',
                'requiresHumanAssistance',
                'safetyClassification',
              ],
              properties: {
                responseText: { type: 'STRING' },
                responseLanguage: { type: 'STRING', enum: ['en', 'te'] },
                intent: { type: 'STRING', enum: [...ASSISTANT_INTENT_CODES] },
                answerType: { type: 'STRING', enum: [...ASSISTANT_ANSWER_TYPES] },
                evidenceReferences: { type: 'ARRAY', items: { type: 'STRING' } },
                suggestedActions: {
                  type: 'ARRAY',
                  items: { type: 'STRING', enum: [...CONVERSATION_ACTION_CODES] },
                },
                requiresHumanAssistance: { type: 'BOOLEAN' },
                safetyClassification: {
                  type: 'STRING',
                  enum: [...ASSISTANT_SAFETY_CLASSIFICATIONS],
                },
              },
            },
          },
        }),
      });

      const latencyMs = Math.max(0, Date.now() - started);

      if (!response.ok) {
        const errorCode: ConversationProviderErrorCode =
          response.status === 429
            ? 'PROVIDER_RATE_LIMITED'
            : response.status >= 500
              ? 'PROVIDER_UNAVAILABLE'
              : 'PROVIDER_UNAVAILABLE';
        const retryable = response.status === 429 || response.status >= 500;
        return {
          ok: false,
          errorCode,
          retryable,
          message: `Generation provider returned HTTP ${response.status}.`,
          latencyMs,
        };
      }

      const payload = (await response.json()) as {
        readonly candidates?: ReadonlyArray<{
          readonly finishReason?: string;
          readonly content?: {
            readonly parts?: ReadonlyArray<{ readonly text?: string }>;
          };
        }>;
        readonly promptFeedback?: { readonly blockReason?: string };
        readonly usageMetadata?: {
          readonly promptTokenCount?: number;
          readonly candidatesTokenCount?: number;
        };
      };

      if (payload.promptFeedback?.blockReason) {
        return {
          ok: false,
          errorCode: 'SAFETY_BLOCKED',
          retryable: false,
          message: 'Provider safety filter blocked generation.',
          latencyMs,
        };
      }

      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        return {
          ok: false,
          errorCode: 'INVALID_STRUCTURED_OUTPUT',
          retryable: false,
          message: 'Provider returned empty content.',
          latencyMs,
        };
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        return {
          ok: false,
          errorCode: 'INVALID_STRUCTURED_OUTPUT',
          retryable: false,
          message: 'Provider output was not valid JSON.',
          latencyMs,
        };
      }

      const validated = structuredOutputSchema.safeParse(parsedJson);
      if (!validated.success) {
        return {
          ok: false,
          errorCode: 'INVALID_STRUCTURED_OUTPUT',
          retryable: false,
          message: 'Provider JSON output violated strict response schema.',
          latencyMs,
        };
      }

      return {
        ok: true,
        structured: validated.data,
        inputTokens: Math.max(0, payload.usageMetadata?.promptTokenCount ?? 0),
        outputTokens: Math.max(0, payload.usageMetadata?.candidatesTokenCount ?? 0),
        modelId: this.config.modelId,
        latencyMs,
      };
    } catch (error) {
      const latencyMs = Math.max(0, Date.now() - started);
      if (request.signal?.aborted) {
        return {
          ok: false,
          errorCode: 'ABORTED',
          retryable: false,
          message: 'Request aborted by caller.',
          latencyMs,
        };
      }
      const isAbort =
        error instanceof Error &&
        (error.name === 'AbortError' || error.name === 'TimeoutError');
      return {
        ok: false,
        errorCode: isAbort ? 'PROVIDER_TIMEOUT' : 'PROVIDER_UNAVAILABLE',
        retryable: true,
        message: isAbort
          ? 'Conversation provider request timed out.'
          : 'Conversation provider network error.',
        latencyMs,
      };
    } finally {
      clearTimeout(timeoutId);
      if (request.signal) {
        request.signal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  async generateStructuredResponse(
    request: ConversationGenerationRequest,
  ): Promise<ConversationProviderResponse | ConversationProviderFailure> {
    if (!this.isAvailable()) {
      return {
        ok: false,
        errorCode: 'PROVIDER_DISABLED',
        retryable: false,
        message: 'Gemini API key is not configured.',
        latencyMs: 0,
      };
    }

    let lastFailure: ConversationProviderFailure | null = null;
    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      const result = await this.executeOnce(request);
      if (result.ok) {
        return result;
      }
      lastFailure = result;
      if (!result.retryable) {
        return result;
      }
    }

    return (
      lastFailure ?? {
        ok: false,
        errorCode: 'PROVIDER_UNAVAILABLE',
        retryable: false,
        message: 'Generation provider unavailable.',
        latencyMs: 0,
      }
    );
  }
}

/**
 * Isolated test-only conversation provider synthesizing structured outputs from retrieved
 * evidence excerpts without calling external Gemini APIs.
 */
export class DeterministicTestConversationProvider implements ConversationProvider {
  readonly config: ConversationProviderConfig;
  private readonly customResponder?: (
    req: ConversationGenerationRequest,
  ) => Promise<ConversationProviderResponse | ConversationProviderFailure>;

  constructor(options?: {
    readonly modelId?: string;
    readonly maxOutputTokens?: number;
    readonly customResponder?: (
      req: ConversationGenerationRequest,
    ) => Promise<ConversationProviderResponse | ConversationProviderFailure>;
  }) {
    this.customResponder = options?.customResponder;
    this.config = {
      providerName: 'deterministic_test',
      modelId: options?.modelId ?? 'deterministic-test-chat-v1',
      maxOutputTokens: options?.maxOutputTokens ?? 350,
      timeoutMs: 5000,
      maxRetries: 0,
      streamingSupported: false,
    };
  }

  isAvailable(): boolean {
    return true;
  }

  async generateStructuredResponse(
    request: ConversationGenerationRequest,
  ): Promise<ConversationProviderResponse | ConversationProviderFailure> {
    if (this.customResponder) {
      return this.customResponder(request);
    }

    // Extract first evidence block text deterministically for test synthesis
    const match = request.evidenceContext.match(
      /<hospital_evidence_data[^>]*>\s*([\s\S]*?)\s*<\/hospital_evidence_data>/,
    );
    const excerpt = (match?.[1] ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 320);

    const responseText = excerpt
      ? request.preferredLanguage === 'te'
        ? `ఆమోదించబడిన ఎలైట్ హాస్పిటల్ సమాచారం ప్రకారం: ${excerpt}`
        : `Based on approved Elite Hospital information: ${excerpt}`
      : request.preferredLanguage === 'te'
        ? 'ఈ అంశంపై ఆమోదించబడిన సమాచారం లేదు. దయచేసి 077998 10077 కు కాల్ చేయండి.'
        : 'Verified information on this detail is unavailable; please call 077998 10077.';

    const structured: ConversationStructuredOutput = {
      responseText,
      responseLanguage: request.preferredLanguage,
      intent: request.detectedIntent,
      answerType: excerpt ? 'KNOWLEDGE_GROUNDED' : 'INFORMATION_UNAVAILABLE',
      evidenceReferences: excerpt ? request.evidenceCitationIds.slice(0, 2) : [],
      suggestedActions: request.allowedActions.slice(0, 2),
      requiresHumanAssistance: !excerpt,
      safetyClassification: 'SAFE_INFORMATIONAL',
    };

    return {
      ok: true,
      structured,
      inputTokens: Math.ceil(request.evidenceContext.length / 4) + 80,
      outputTokens: Math.ceil(responseText.length / 4),
      modelId: this.config.modelId,
      latencyMs: 8,
    };
  }
}

export function resolveConfiguredConversationProvider(overrides?: {
  readonly provider?: ConversationProvider;
}): ConversationProvider {
  if (overrides?.provider) {
    return overrides.provider;
  }

  const env = getServerEnv();
  if (!env.AI_CHAT_ENABLED) {
    return new DisabledConversationProvider({
      modelId: env.GEMINI_CHAT_MODEL,
      maxOutputTokens: env.AI_CHAT_MAX_OUTPUT_TOKENS,
      timeoutMs: env.AI_CHAT_TIMEOUT_MS,
    });
  }

  if (env.AI_CHAT_PROVIDER === 'gemini') {
    if (!env.GEMINI_API_KEY?.trim()) {
      return new DisabledConversationProvider({
        modelId: env.GEMINI_CHAT_MODEL,
        maxOutputTokens: env.AI_CHAT_MAX_OUTPUT_TOKENS,
        timeoutMs: env.AI_CHAT_TIMEOUT_MS,
      });
    }
    return new GeminiConversationProvider({
      apiKey: env.GEMINI_API_KEY,
      modelId: env.GEMINI_CHAT_MODEL,
      maxOutputTokens: env.AI_CHAT_MAX_OUTPUT_TOKENS,
      timeoutMs: env.AI_CHAT_TIMEOUT_MS,
      maxRetries: env.AI_CHAT_MAX_RETRIES,
      streamingSupported: env.AI_CHAT_STREAMING_ENABLED,
    });
  }

  if (env.AI_CHAT_PROVIDER === 'deterministic_test' && env.NODE_ENV === 'test') {
    return new DeterministicTestConversationProvider({
      modelId: env.GEMINI_CHAT_MODEL,
      maxOutputTokens: env.AI_CHAT_MAX_OUTPUT_TOKENS,
    });
  }

  return new DisabledConversationProvider({
    modelId: env.GEMINI_CHAT_MODEL,
    maxOutputTokens: env.AI_CHAT_MAX_OUTPUT_TOKENS,
    timeoutMs: env.AI_CHAT_TIMEOUT_MS,
  });
}
