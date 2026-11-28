import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  createInMemoryAppointmentUnitOfWork,
  createTestNotificationProviders,
} from '../fixtures/appointment-fixtures';
import { InMemoryRateLimiter } from '@/server/security/rate-limit';
import {
  handleGetChatConfiguration,
  handlePostChatFeedback,
  handlePostChatMessages,
  handlePostChatSession,
  handlePostChatSessionEnd,
} from '@/server/api/handlers/chat-handlers';
import { DeterministicTestConversationProvider } from '@/services/assistant/conversation-provider';
import { DeterministicTestEmbeddingProvider } from '@/services/knowledge/embedding-provider';
import { ingestAllApprovedHospitalKnowledge } from '@/services/knowledge/knowledge-ingestion-service';
import { sharedConversationResponseCache } from '@/services/assistant/conversation-budget-and-cache';
import { sharedKnowledgeQueryCache } from '@/services/knowledge/knowledge-cache-service';

function makeJsonPost(url: string, body: unknown, headers?: Record<string, string>) {
  return new Request(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe('Chat v1 API route handlers, security boundaries, rate limits, and session isolation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    sharedConversationResponseCache.invalidateAll();
    sharedKnowledgeQueryCache.clear();
  });

  it('serves public chat config with no-store headers and enforces same-origin CSRF checks', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();
    const deps = {
      uow,
      rateLimiter: new InMemoryRateLimiter(),
      providers: createTestNotificationProviders().registry,
    };

    const configRes = await handleGetChatConfiguration(
      new Request('http://localhost:3000/api/v1/chat/configuration'),
      deps,
      { conversationProvider: new DeterministicTestConversationProvider() },
    );
    expect(configRes.status).toBe(200);
    expect(configRes.headers.get('cache-control')).toContain('no-store');
    const configJson = (await configRes.json()) as {
      readonly success: boolean;
      readonly data: { readonly assistantName: { readonly en: string } };
    };
    expect(configJson.success).toBe(true);
    expect(configJson.data.assistantName.en).toBe('Elite Care Assistant');

    // Cross-origin POST rejected with 403 ACCESS_DENIED
    const crossOriginRes = await handlePostChatSession(
      makeJsonPost(
        'http://localhost:3000/api/v1/chat/session',
        { preferredLocale: 'en' },
        { Origin: 'https://untrusted.example.com' },
      ),
      deps,
    );
    expect(crossOriginRes.status).toBe(403);
  });

  it('rejects strict schema tampering, oversized bodies, and enforces compound rate limits', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();
    const limiter = new InMemoryRateLimiter();
    const deps = {
      uow,
      rateLimiter: limiter,
      providers: createTestNotificationProviders().registry,
    };

    // Strict schema rejects caller-injected modelId or systemInstruction
    const tamperedRes = await handlePostChatMessages(
      makeJsonPost('http://localhost:3000/api/v1/chat/messages', {
        message: 'Where is Elite Hospital?',
        modelId: 'gpt-4o',
      }),
      deps,
    );
    expect(tamperedRes.status).toBe(400);

    // Oversized JSON body > 4096 bytes rejected with 413 PAYLOAD_TOO_LARGE
    const hugePayloadRes = await handlePostChatMessages(
      makeJsonPost('http://localhost:3000/api/v1/chat/messages', {
        message: 'A'.repeat(4500),
      }),
      deps,
    );
    expect(hugePayloadRes.status).toBe(413);

    // Unsupported Content-Type rejected cleanly
    const plainTextRes = await handlePostChatMessages(
      new Request('http://localhost:3000/api/v1/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: 'hello',
      }),
      deps,
    );
    expect(plainTextRes.status).toBe(415);

    // Trigger chatbotQuery rate limit (12 requests / 60s window)
    vi.stubEnv('TRUSTED_PROXY_PLATFORM', 'cloudflare');
    let hit429 = false;
    for (let i = 0; i < 15; i++) {
      const r = await handlePostChatMessages(
        makeJsonPost(
          'http://localhost:3000/api/v1/chat/messages',
          { message: 'Hello' },
          { 'cf-connecting-ip': '203.0.113.55' },
        ),
        deps,
      );
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    expect(hit429).toBe(true);
  });

  it('supports session create -> message -> feedback -> end while storing zero raw patient text', async () => {
    const uowHarness = createInMemoryAppointmentUnitOfWork();
    const { uow } = uowHarness;
    const emb = new DeterministicTestEmbeddingProvider({ dimensions: 128 });
    await ingestAllApprovedHospitalKnowledge({
      uow,
      provider: emb,
      runJobsAfterEnqueue: true,
    });

    const deps = {
      uow,
      rateLimiter: new InMemoryRateLimiter(),
      providers: createTestNotificationProviders().registry,
    };

    const sessRes = await handlePostChatSession(
      makeJsonPost('http://localhost:3000/api/v1/chat/session', {
        preferredLocale: 'en',
      }),
      deps,
      { conversationProvider: new DeterministicTestConversationProvider() },
    );
    expect(sessRes.status).toBe(201);
    const sessJson = (await sessRes.json()) as {
      readonly data: { readonly sessionToken: string };
    };
    const token = sessJson.data.sessionToken;

    const msgRes = await handlePostChatMessages(
      makeJsonPost('http://localhost:3000/api/v1/chat/messages', {
        message: 'Where is Elite Hospital located in Tirupati?',
        sessionToken: token,
      }),
      deps,
      {
        conversationProvider: new DeterministicTestConversationProvider(),
        embeddingProvider: emb,
      },
    );
    expect(msgRes.status).toBe(200);
    const msgJson = (await msgRes.json()) as {
      readonly data: {
        readonly responseId: string;
        readonly intent: string;
        readonly answerType: string;
        readonly responseText: string;
      };
    };
    expect(msgJson.data.intent).toBe('HOSPITAL_LOCATION');
    expect(msgJson.data.responseText).toContain("Reddy and Reddy's Colony");

    // Submit optional response feedback
    const fbRes = await handlePostChatFeedback(
      makeJsonPost('http://localhost:3000/api/v1/chat/feedback', {
        responseId: msgJson.data.responseId,
        sessionToken: token,
        locale: 'en',
        ratingCategory: 'HELPFUL',
        intent: 'HOSPITAL_LOCATION',
        answerType: 'DETERMINISTIC',
      }),
      deps,
    );
    expect(fbRes.status).toBe(201);

    // End session
    const endRes = await handlePostChatSessionEnd(
      makeJsonPost('http://localhost:3000/api/v1/chat/session/end', {
        sessionToken: token,
      }),
      deps,
    );
    expect(endRes.status).toBe(200);

    // Ended session cannot carry stale context into future requests (rotates cleanly to new session)
    const afterEndRes = await handlePostChatMessages(
      makeJsonPost('http://localhost:3000/api/v1/chat/messages', {
        message: 'Hello',
        sessionToken: token,
      }),
      deps,
    );
    const afterEndJson = (await afterEndRes.json()) as {
      readonly data: { readonly sessionToken: string };
    };
    expect(afterEndJson.data.sessionToken).not.toBe(token);

    // Verify telemetry & session storage contain zero raw patient message strings
    const serializedEvents = JSON.stringify(uowHarness.assistantState.telemetryEvents);
    expect(serializedEvents).not.toContain('Where is Elite Hospital located in Tirupati');
    expect(uowHarness.assistantState.feedback).toHaveLength(1);
  });
});
