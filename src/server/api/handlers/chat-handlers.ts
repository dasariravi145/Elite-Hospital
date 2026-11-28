import 'server-only';
import { NextResponse } from 'next/server';
import { getServerEnv } from '@/config/env';
import { RATE_LIMIT_POLICIES, getSecurityHeaders } from '@/config/security';
import type { ConversationProvider } from '@/domain/assistant/types';
import type { EmbeddingProvider } from '@/domain/knowledge/types';
import {
  assertSameOriginForBrowserMutation,
  createSuccessResponse,
  enforceEndpointRateLimit,
  executeApiHandler,
  readBoundedJsonBody,
} from '@/server/api/pipeline';
import {
  type ApiRuntimeDependencies,
  createFallbackInMemoryLimiterForStatelessRoutes,
  withApiRuntime,
} from '@/server/api/runtime';
import {
  createConversationSession,
  endConversationSession,
  getPublicChatConfiguration,
  sendConversationMessage,
  submitConversationFeedback,
} from '@/services/assistant/conversation-orchestrator';
import {
  chatFeedbackBodySchema,
  chatMessageBodySchema,
  chatSessionCreateBodySchema,
  chatSessionEndBodySchema,
} from '@/validation/chat-v1';

const CHAT_MAX_BODY_BYTES = 4096;

export interface ChatHandlerProviderOverrides {
  readonly conversationProvider?: ConversationProvider;
  readonly embeddingProvider?: EmbeddingProvider;
}

export async function handleGetChatConfiguration(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
  providerOverrides?: ChatHandlerProviderOverrides,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/chat/configuration',
      operationName: 'get_chat_configuration',
    },
    async ({ correlationId }) => {
      const limiter =
        overrideDeps?.rateLimiter ?? createFallbackInMemoryLimiterForStatelessRoutes();
      await enforceEndpointRateLimit({
        request,
        limiter,
        scope: 'chat_config',
        policy: RATE_LIMIT_POLICIES.publicDirectoryRead,
        correlationId,
      });

      const env = getServerEnv();
      const dto =
        overrideDeps || env.DATABASE_URL
          ? await withApiRuntime(
              async ({ uow }) =>
                getPublicChatConfiguration({
                  uow,
                  provider: providerOverrides?.conversationProvider,
                }),
              { overrideDeps, allowWithoutDatabase: true },
            ).catch(() =>
              getPublicChatConfiguration({
                provider: providerOverrides?.conversationProvider,
              }),
            )
          : await getPublicChatConfiguration({
              provider: providerOverrides?.conversationProvider,
            });

      return createSuccessResponse(dto, {
        correlationId,
        cacheControl: 'private, no-store, max-age=0',
      });
    },
  );
}

export async function handlePostChatSession(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
  providerOverrides?: ChatHandlerProviderOverrides,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/chat/session',
      operationName: 'create_chat_session',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const bodyRaw = await readBoundedJsonBody(request, {
        correlationId,
        maxBytes: CHAT_MAX_BODY_BYTES,
      });
      const parsed = chatSessionCreateBodySchema.parse(bodyRaw);

      return withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'chat_session_create',
            policy: RATE_LIMIT_POLICIES.chatbotSessionCreate,
            correlationId,
          });

          const session = await createConversationSession({
            uow,
            preferredLocale: parsed.preferredLocale,
            provider: providerOverrides?.conversationProvider,
            correlationId,
          });

          return createSuccessResponse(session, {
            correlationId,
            status: 201,
            cacheControl: 'no-store, private, max-age=0',
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostChatMessages(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
  providerOverrides?: ChatHandlerProviderOverrides,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/chat/messages',
      operationName: 'post_chat_message',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const bodyRaw = await readBoundedJsonBody(request, {
        correlationId,
        maxBytes: CHAT_MAX_BODY_BYTES,
      });
      const parsed = chatMessageBodySchema.parse(bodyRaw);
      const env = getServerEnv();

      return withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'chat_messages',
            policy: RATE_LIMIT_POLICIES.chatbotQuery,
            correlationId,
            extraSubjectKey: parsed.sessionToken,
          });

          // Complete server-side safety, grounding, and citation validation BEFORE delivering
          const reply = await sendConversationMessage({
            uow,
            message: parsed.message,
            sessionToken: parsed.sessionToken,
            preferredLocale: parsed.preferredLocale,
            correlationId,
            provider: providerOverrides?.conversationProvider,
            embeddingProvider: providerOverrides?.embeddingProvider,
            signal: request.signal,
          });

          if (parsed.stream && env.AI_CHAT_STREAMING_ENABLED) {
            const encoder = new TextEncoder();
            const stream = new ReadableStream<Uint8Array>({
              start(controller) {
                const payloadEvent = `event: message\ndata: ${JSON.stringify({
                  success: true,
                  correlationId,
                  data: reply,
                })}\n\n`;
                controller.enqueue(encoder.encode(payloadEvent));
                controller.enqueue(encoder.encode('event: done\ndata: {}\n\n'));
                controller.close();
              },
            });

            const headers = new Headers();
            for (const entry of getSecurityHeaders()) {
              headers.set(entry.key, entry.value);
            }
            headers.set('Content-Type', 'text/event-stream; charset=utf-8');
            headers.set('Cache-Control', 'no-store, private, max-age=0');
            headers.set('X-Correlation-Id', correlationId);

            return new NextResponse(stream, { status: 200, headers });
          }

          return createSuccessResponse(reply, {
            correlationId,
            status: 200,
            cacheControl: 'no-store, private, max-age=0',
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostChatSessionEnd(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/chat/session/end',
      operationName: 'end_chat_session',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const bodyRaw = await readBoundedJsonBody(request, {
        correlationId,
        maxBytes: CHAT_MAX_BODY_BYTES,
      });
      const parsed = chatSessionEndBodySchema.parse(bodyRaw);

      return withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'chat_session_end',
            policy: RATE_LIMIT_POLICIES.chatbotQuery,
            correlationId,
          });

          const outcome = await endConversationSession({
            uow,
            sessionToken: parsed.sessionToken,
            correlationId,
          });

          return createSuccessResponse(outcome, {
            correlationId,
            cacheControl: 'no-store, private, max-age=0',
          });
        },
        { overrideDeps },
      );
    },
  );
}

export async function handlePostChatFeedback(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/chat/feedback',
      operationName: 'submit_chat_feedback',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const bodyRaw = await readBoundedJsonBody(request, {
        correlationId,
        maxBytes: CHAT_MAX_BODY_BYTES,
      });
      const parsed = chatFeedbackBodySchema.parse(bodyRaw);

      return withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'chat_feedback',
            policy: RATE_LIMIT_POLICIES.chatbotFeedback,
            correlationId,
            extraSubjectKey: parsed.sessionToken,
          });

          const saved = await submitConversationFeedback({
            uow,
            responseId: parsed.responseId,
            sessionToken: parsed.sessionToken,
            locale: parsed.locale,
            ratingCategory: parsed.ratingCategory,
            intent: parsed.intent,
            answerType: parsed.answerType,
            correlationId,
          });

          return createSuccessResponse(
            {
              feedbackId: saved.id,
              ratingCategory: saved.ratingCategory,
              recordedAtIso: saved.createdAt.toISOString(),
            },
            {
              correlationId,
              status: 201,
              cacheControl: 'no-store, private, max-age=0',
            },
          );
        },
        { overrideDeps },
      );
    },
  );
}
