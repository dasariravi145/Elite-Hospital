import type { ServerEnv } from '@/config/env';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { CommunicationProviderRegistry } from './communication-providers';
import {
  buildEnvelopeFromOutboxRow,
  computeRetryBackoffDate,
  orchestrateHospitalNotification,
} from './notification-orchestrator-service';
import { signInternalWebhookPayload } from './webhook-security-service';

export interface OutboxDispatchSummary {
  readonly mode: 'disabled' | 'n8n_webhook' | 'direct_orchestrator';
  readonly claimedCount: number;
  readonly sentCount: number;
  readonly retryScheduledCount: number;
  readonly deadLetteredCount: number;
  readonly skippedReason?: string;
}

/**
 * Worker/cron-safe outbox batch dispatcher. Uses bounded batch claiming + DB leases so
 * overlapping invocations do not double-dispatch events, and fails closed when
 * external communications are disabled without discarding queued outbox records.
 */
export async function dispatchPendingOutboxBatch(input: {
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly providers: CommunicationProviderRegistry;
  readonly workerId?: string;
  readonly batchSize?: number;
  readonly leaseSeconds?: number;
  readonly now?: Date;
  readonly fetchImpl?: typeof fetch;
  readonly correlationId: string;
}): Promise<OutboxDispatchSummary> {
  const now = input.now ?? new Date();
  const workerId = input.workerId ?? `worker-${crypto.randomUUID().slice(0, 8)}`;
  const batchSize = Math.max(1, Math.min(input.batchSize ?? 20, 50));
  const leaseSeconds = Math.max(15, input.leaseSeconds ?? 60);

  if (!input.env.COMMUNICATIONS_ENABLED) {
    return {
      mode: 'disabled',
      claimedCount: 0,
      sentCount: 0,
      retryScheduledCount: 0,
      deadLetteredCount: 0,
      skippedReason: 'communications_disabled',
    };
  }

  const useN8nWebhook = Boolean(
    input.env.N8N_AUTOMATION_ENABLED &&
      input.env.N8N_WEBHOOK_BASE_URL &&
      input.env.N8N_CALLBACK_SIGNING_SECRET,
  );

  const claimedRows = await input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) =>
      repos.communications.claimPendingOutboxBatch({
        now,
        limit: batchSize,
        workerId,
        leaseSeconds,
      }),
  );

  if (claimedRows.length === 0) {
    return {
      mode: useN8nWebhook ? 'n8n_webhook' : 'direct_orchestrator',
      claimedCount: 0,
      sentCount: 0,
      retryScheduledCount: 0,
      deadLetteredCount: 0,
    };
  }

  let sentCount = 0;
  let retryScheduledCount = 0;
  let deadLetteredCount = 0;

  for (const row of claimedRows) {
    if (useN8nWebhook && input.env.N8N_WEBHOOK_BASE_URL && input.env.N8N_CALLBACK_SIGNING_SECRET) {
      const envelopeJson = JSON.stringify(buildEnvelopeFromOutboxRow(row));
      const signed = await signInternalWebhookPayload({
        secret: input.env.N8N_CALLBACK_SIGNING_SECRET,
        rawBody: envelopeJson,
        now,
        correlationId: row.correlationId,
      });

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort('n8n_timeout'), 8000);
      let ok = false;
      let isTransient = true;
      let errorCode = 'n8n_dispatch_error';

      try {
        const ingressUrl = `${input.env.N8N_WEBHOOK_BASE_URL.replace(/\/$/, '')}/webhook/elite-hospital-event-ingress`;
        const res = await (input.fetchImpl ?? fetch)(ingressUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...signed.headers,
          },
          body: envelopeJson,
          signal: controller.signal,
        });
        ok = res.ok;
        if (!res.ok) {
          errorCode = `n8n_http_${res.status}`;
          isTransient = res.status === 429 || res.status >= 500;
        }
      } catch (error) {
        isTransient = true;
        errorCode =
          error instanceof Error && error.name === 'AbortError'
            ? 'n8n_webhook_timeout'
            : 'n8n_webhook_network_error';
      } finally {
        clearTimeout(timeout);
      }

      const nextAttempts = row.attemptCount + 1;
      await input.uow.inTransaction(
        { correlationId: row.correlationId },
        async (repos) => {
          if (ok) {
            await repos.communications.markOutboxSent(row.id, now);
            sentCount += 1;
            return;
          }
          if (isTransient && nextAttempts < row.maxAttempts) {
            await repos.communications.scheduleOutboxRetry({
              outboxId: row.id,
              attemptCount: nextAttempts,
              nextRetryAt: computeRetryBackoffDate(now, nextAttempts),
              sanitizedErrorCode: errorCode,
              now,
            });
            retryScheduledCount += 1;
            return;
          }
          await repos.communications.markOutboxDeadLetter({
            outboxId: row.id,
            attemptCount: nextAttempts,
            sanitizedErrorCode: errorCode,
            now,
          });
          deadLetteredCount += 1;
        },
      );
      continue;
    }

    // Direct orchestrator execution when communications are active without external n8n URL
    const aggregateType =
      row.aggregateType === 'enquiry'
        ? 'enquiry'
        : row.aggregateType === 'consultant'
          ? 'consultant'
          : row.aggregateType === 'communication_notification'
            ? 'communication_notification'
            : 'appointment';

    const outcome = await orchestrateHospitalNotification({
      request: {
        outboxId: row.id,
        idempotencyKey: row.idempotencyKey,
        eventName: row.eventType,
        aggregateType,
        aggregateId: row.aggregateId,
        expectedRevision:
          typeof row.payload.expectedAppointmentRevision === 'number'
            ? row.payload.expectedAppointmentRevision
            : undefined,
        correlationId: row.correlationId,
        preferredLanguage: row.payload.preferredLanguage === 'te' ? 'te' : 'en',
        payload: row.payload,
      },
      env: input.env,
      uow: input.uow,
      providers: input.providers,
      now,
    });

    const nextAttempts = row.attemptCount + 1;
    await input.uow.inTransaction(
      { correlationId: row.correlationId },
      async (repos) => {
        if (
          outcome.status === 'dispatched' ||
          outcome.status === 'delivered' ||
          outcome.status === 'already_handled' ||
          outcome.status === 'suppressed_or_cancelled' ||
          outcome.status === 'delivery_unknown'
        ) {
          await repos.communications.markOutboxSent(row.id, now);
          sentCount += 1;
          return;
        }

        if (outcome.status === 'retry_scheduled' && nextAttempts < row.maxAttempts) {
          await repos.communications.scheduleOutboxRetry({
            outboxId: row.id,
            attemptCount: nextAttempts,
            nextRetryAt: computeRetryBackoffDate(now, nextAttempts),
            sanitizedErrorCode: outcome.reasonCode ?? 'transient_failure',
            now,
          });
          retryScheduledCount += 1;
          return;
        }

        await repos.communications.markOutboxDeadLetter({
          outboxId: row.id,
          attemptCount: nextAttempts,
          sanitizedErrorCode: outcome.reasonCode ?? 'permanent_failure',
          now,
        });
        deadLetteredCount += 1;
      },
    );
  }

  return {
    mode: useN8nWebhook ? 'n8n_webhook' : 'direct_orchestrator',
    claimedCount: claimedRows.length,
    sentCount,
    retryScheduledCount,
    deadLetteredCount,
  };
}
