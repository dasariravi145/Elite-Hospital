import 'server-only';
import { getServerEnv } from '@/config/env';
import {
  buildIdempotencyKey,
  signWebhookPayload,
} from '@/server/security/webhook-signature';
import type {
  N8nEventPayloads,
  N8nEventType,
  SignedN8nEventEnvelope,
} from '@/services/automation/n8n.contracts';

export interface N8nDispatchResult {
  dispatched: boolean;
  reason?: string;
  eventId: string;
  idempotencyKey: string;
}

/**
 * Server-only n8n webhook dispatcher.
 * Signs outbound events with HMAC-SHA256 and enforces idempotency keys to
 * prevent duplicate patient notifications. Inactive when `ENABLE_N8N_WEBHOOKS=false`.
 */
export class N8nAutomationClient {
  async dispatchEvent<T extends N8nEventType>(params: {
    eventType: T;
    entityId: string;
    versionTag: string;
    webhookPath: string;
    payload: N8nEventPayloads[T];
  }): Promise<N8nDispatchResult> {
    const env = getServerEnv();
    const eventId = crypto.randomUUID();
    const timestampIso = new Date().toISOString();
    const idempotencyKey = buildIdempotencyKey(
      params.eventType,
      params.entityId,
      params.versionTag,
    );

    if (!env.ENABLE_N8N_WEBHOOKS) {
      return {
        dispatched: false,
        reason: 'n8n webhook dispatch is disabled by environment configuration.',
        eventId,
        idempotencyKey,
      };
    }

    if (!env.N8N_BASE_URL || !env.N8N_WEBHOOK_SIGNING_SECRET) {
      throw new Error(
        'N8N_BASE_URL and N8N_WEBHOOK_SIGNING_SECRET must be set before enabling n8n webhooks.',
      );
    }

    const envelope: SignedN8nEventEnvelope<T> = {
      eventId,
      idempotencyKey,
      eventType: params.eventType,
      timestampIso,
      schemaVersion: '1.0',
      payload: params.payload,
    };

    const rawBody = JSON.stringify(envelope);
    const signature = await signWebhookPayload(
      env.N8N_WEBHOOK_SIGNING_SECRET,
      timestampIso,
      rawBody,
    );

    const targetUrl = new URL(params.webhookPath, env.N8N_BASE_URL).toString();
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Elite-Event-Id': eventId,
        'X-Elite-Idempotency-Key': idempotencyKey,
        'X-Elite-Timestamp': timestampIso,
        'X-Elite-Signature': signature,
      },
      body: rawBody,
    });

    if (!response.ok) {
      throw new Error(
        `n8n webhook rejected event ${params.eventType} with status ${response.status}.`,
      );
    }

    return {
      dispatched: true,
      eventId,
      idempotencyKey,
    };
  }
}
