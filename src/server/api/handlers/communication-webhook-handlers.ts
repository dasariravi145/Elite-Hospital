import 'server-only';
import { NextResponse } from 'next/server';
import { getServerEnv } from '@/config/env';
import { OTP_SECURITY_POLICY, RATE_LIMIT_POLICIES } from '@/config/security';
import type { NotificationLifecycleStatus } from '@/domain/communications/types';
import { DomainError } from '@/domain/errors';
import {
  applyStandardApiHeaders,
  createSuccessResponse,
  enforceEndpointRateLimit,
  executeApiHandler,
} from '@/server/api/pipeline';
import { type ApiRuntimeDependencies, withApiRuntime } from '@/server/api/runtime';
import { processDueAppointmentReminders } from '@/services/communications/appointment-reminder-service';
import { createCommunicationProviderRegistry } from '@/services/communications/communication-providers';
import {
  orchestrateHospitalNotification,
  reconcileProviderDeliveryCallback,
} from '@/services/communications/notification-orchestrator-service';
import { dispatchPendingOutboxBatch } from '@/services/communications/outbox-dispatcher-service';
import {
  constantTimeEqualStrings,
  verifyCronOrSignedAutomationAuth,
  verifyHmacSignedWebhookRequest,
  verifyResendWebhookSignature,
  verifyWhatsAppHubSignature,
} from '@/services/communications/webhook-security-service';
import {
  executeNotificationEnvelopeSchema,
  internalDeliveryCallbackSchema,
  outboxDispatchRequestSchema,
  reminderProcessRequestSchema,
  resendWebhookPayloadSchema,
  smsWebhookCallbackSchema,
  whatsAppWebhookPayloadSchema,
} from '@/validation/communications-v1';

async function readBoundedWebhookRawBody(
  request: Request,
  correlationId: string,
  maxBytes = OTP_SECURITY_POLICY.maxApiMutationBodyBytes * 4,
): Promise<string> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (!Number.isNaN(declaredLength) && declaredLength > maxBytes) {
      throw new DomainError({
        code: 'PAYLOAD_TOO_LARGE',
        correlationId,
        internalMessage: 'Webhook Content-Length exceeds maximum safe byte limit.',
      });
    }
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > maxBytes) {
    throw new DomainError({
      code: 'PAYLOAD_TOO_LARGE',
      correlationId,
      internalMessage: 'Webhook request body exceeds maximum safe byte limit.',
    });
  }

  return rawBody;
}

function parseJsonOrValidationError<T>(
  rawBody: string,
  correlationId: string,
  options?: { readonly allowEmptyObject?: boolean },
): T {
  if (!rawBody.trim()) {
    if (options?.allowEmptyObject) {
      return {} as T;
    }
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId,
      internalMessage: 'Empty JSON body submitted.',
    });
  }

  try {
    return JSON.parse(rawBody) as T;
  } catch {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId,
      internalMessage: 'Malformed JSON body.',
    });
  }
}

async function readSignedRawBodyAndParseJson<T>(
  request: Request,
  correlationId: string,
  maxBytes = OTP_SECURITY_POLICY.maxApiMutationBodyBytes * 4,
): Promise<{ readonly rawBody: string; readonly parsed: T }> {
  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  if (!contentType.includes('application/json')) {
    throw new DomainError({
      code: 'UNSUPPORTED_MEDIA_TYPE',
      correlationId,
      internalMessage: `Unsupported Content-Type: ${contentType || 'missing'}`,
    });
  }

  const rawBody = await readBoundedWebhookRawBody(request, correlationId, maxBytes);
  return {
    rawBody,
    parsed: parseJsonOrValidationError<T>(rawBody, correlationId, {
      allowEmptyObject: false,
    }),
  };
}

export async function handlePostInternalDispatchOutbox(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.internal.automation.dispatch-outbox',
      operationName: 'automation.dispatch_outbox',
    },
    async ({ correlationId }) =>
      withApiRuntime(
        async (deps) => {
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'automation:dispatch_outbox',
            policy: RATE_LIMIT_POLICIES.internalAutomationDispatch,
            correlationId,
          });

          const rawBody = await readBoundedWebhookRawBody(request, correlationId);
          const env = getServerEnv();
          await verifyCronOrSignedAutomationAuth({
            cronSecretHeader: request.headers.get('x-eh-cron-secret'),
            expectedCronSecret: env.N8N_INTERNAL_CRON_SECRET,
            signatureHeader: request.headers.get('x-eh-signature'),
            timestampHeader: request.headers.get('x-eh-timestamp'),
            nonceHeader: request.headers.get('x-eh-nonce'),
            expectedHmacSecret: env.N8N_CALLBACK_SIGNING_SECRET,
            rawBody,
            source: 'internal_dispatch_outbox',
            communicationRepo: deps.uow.getReadRepositories().communications,
            correlationId,
          });

          const parsedJson = parseJsonOrValidationError(rawBody, correlationId, {
            allowEmptyObject: true,
          });
          const payload = outboxDispatchRequestSchema.parse(parsedJson);
          const providers = createCommunicationProviderRegistry(env);

          const result = await dispatchPendingOutboxBatch({
            env,
            uow: deps.uow,
            providers,
            batchSize: payload.batchSize,
            workerId: payload.workerId,
            correlationId,
          });

          return createSuccessResponse(result, { correlationId });
        },
        { overrideDeps },
      ),
  );
}

export async function handlePostInternalProcessReminders(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.internal.automation.process-reminders',
      operationName: 'automation.process_reminders',
    },
    async ({ correlationId }) =>
      withApiRuntime(
        async (deps) => {
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'automation:process_reminders',
            policy: RATE_LIMIT_POLICIES.internalAutomationDispatch,
            correlationId,
          });

          const rawBody = await readBoundedWebhookRawBody(request, correlationId);
          const env = getServerEnv();
          await verifyCronOrSignedAutomationAuth({
            cronSecretHeader: request.headers.get('x-eh-cron-secret'),
            expectedCronSecret: env.N8N_INTERNAL_CRON_SECRET,
            signatureHeader: request.headers.get('x-eh-signature'),
            timestampHeader: request.headers.get('x-eh-timestamp'),
            nonceHeader: request.headers.get('x-eh-nonce'),
            expectedHmacSecret: env.N8N_CALLBACK_SIGNING_SECRET,
            rawBody,
            source: 'internal_process_reminders',
            communicationRepo: deps.uow.getReadRepositories().communications,
            correlationId,
          });

          const parsedJson = parseJsonOrValidationError(rawBody, correlationId, {
            allowEmptyObject: true,
          });
          const payload = reminderProcessRequestSchema.parse(parsedJson);
          const providers = createCommunicationProviderRegistry(env);

          const summary = await processDueAppointmentReminders({
            env,
            uow: deps.uow,
            providers,
            limit: payload.limit,
            correlationId,
          });

          return createSuccessResponse(summary, { correlationId });
        },
        { overrideDeps },
      ),
  );
}

export async function handlePostInternalExecuteNotification(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.internal.automation.execute-notification',
      operationName: 'automation.execute_notification',
    },
    async ({ correlationId }) =>
      withApiRuntime(
        async (deps) => {
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'automation:execute_notification',
            policy: RATE_LIMIT_POLICIES.internalAutomationDispatch,
            correlationId,
          });

          const { rawBody, parsed } = await readSignedRawBodyAndParseJson(
            request,
            correlationId,
          );
          const env = getServerEnv();
          await verifyHmacSignedWebhookRequest({
            secret: env.N8N_CALLBACK_SIGNING_SECRET,
            signatureHeader: request.headers.get('x-eh-signature'),
            timestampHeader: request.headers.get('x-eh-timestamp'),
            nonceHeader: request.headers.get('x-eh-nonce'),
            rawBody,
            source: 'n8n_execute_notification',
            communicationRepo: deps.uow.getReadRepositories().communications,
            correlationId,
          });

          const envelope = executeNotificationEnvelopeSchema.parse(parsed);
          const providers = createCommunicationProviderRegistry(env);
          const outcome = await orchestrateHospitalNotification({
            request: {
              outboxId: envelope.eventId,
              idempotencyKey: envelope.idempotencyKey,
              eventName: envelope.eventName,
              aggregateType: envelope.aggregateType,
              aggregateId: envelope.aggregateId,
              expectedRevision:
                envelope.referenceData.expectedAppointmentRevision ?? null,
              correlationId: envelope.correlationId || correlationId,
              preferredLanguage: envelope.languagePreference,
              payload: envelope.referenceData,
            },
            env,
            uow: deps.uow,
            providers,
          });

          return createSuccessResponse(outcome, { correlationId });
        },
        { overrideDeps },
      ),
  );
}

export async function handlePostInternalDeliveryCallback(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.internal.automation.delivery-callback',
      operationName: 'automation.delivery_callback',
    },
    async ({ correlationId }) =>
      withApiRuntime(
        async (deps) => {
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'automation:delivery_callback',
            policy: RATE_LIMIT_POLICIES.webhookCallback,
            correlationId,
          });

          const { rawBody, parsed } = await readSignedRawBodyAndParseJson(
            request,
            correlationId,
          );
          const env = getServerEnv();
          await verifyHmacSignedWebhookRequest({
            secret: env.N8N_CALLBACK_SIGNING_SECRET,
            signatureHeader: request.headers.get('x-eh-signature'),
            timestampHeader: request.headers.get('x-eh-timestamp'),
            nonceHeader: request.headers.get('x-eh-nonce'),
            rawBody,
            source: 'n8n_delivery_callback',
            communicationRepo: deps.uow.getReadRepositories().communications,
            correlationId,
          });

          const input = internalDeliveryCallbackSchema.parse(parsed);
          const result = await reconcileProviderDeliveryCallback({
            providerName: input.providerName,
            providerMessageId: input.providerMessageId,
            providerEventKey: input.providerEventKey,
            channel: input.channel,
            reportedStatus: input.reportedStatus,
            rawStatusLabel: input.rawStatusLabel,
            occurredAt: new Date(input.occurredAtIso),
            suppressionDestination: input.suppressionDestination,
            suppressionReason: input.suppressionReason,
            correlationId,
            uow: deps.uow,
          });

          return createSuccessResponse(result, { correlationId });
        },
        { overrideDeps },
      ),
  );
}

export async function handleGetWhatsAppWebhookVerify(request: Request) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.webhooks.communications.whatsapp.verify',
      operationName: 'webhooks.whatsapp.verify',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const mode = url.searchParams.get('hub.mode');
      const token = url.searchParams.get('hub.verify_token');
      const challenge = url.searchParams.get('hub.challenge');
      const env = getServerEnv();

      if (
        mode !== 'subscribe' ||
        !challenge ||
        !token ||
        !env.WHATSAPP_WEBHOOK_VERIFY_TOKEN ||
        !constantTimeEqualStrings(token, env.WHATSAPP_WEBHOOK_VERIFY_TOKEN)
      ) {
        throw new DomainError({
          code: 'VERIFICATION_REQUIRED',
          correlationId,
          internalMessage: 'WhatsApp webhook verification token check failed.',
        });
      }

      const response = new NextResponse(challenge, { status: 200 });
      applyStandardApiHeaders(response.headers, { correlationId });
      response.headers.set('Content-Type', 'text/plain; charset=utf-8');
      return response;
    },
  );
}

function mapWhatsAppStatusToLifecycle(status: string): NotificationLifecycleStatus {
  const normalized = status.trim().toLowerCase();
  if (normalized === 'delivered' || normalized === 'read') {
    return 'DELIVERED';
  }
  if (normalized === 'sent') {
    return 'PROVIDER_ACCEPTED';
  }
  if (normalized === 'failed') {
    return 'FAILED';
  }
  return 'PROCESSING';
}

export async function handlePostWhatsAppWebhookEvents(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.webhooks.communications.whatsapp.events',
      operationName: 'webhooks.whatsapp.events',
    },
    async ({ correlationId }) =>
      withApiRuntime(
        async (deps) => {
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'webhooks:whatsapp',
            policy: RATE_LIMIT_POLICIES.webhookCallback,
            correlationId,
          });

          const { rawBody, parsed } = await readSignedRawBodyAndParseJson(
            request,
            correlationId,
          );
          const env = getServerEnv();
          await verifyWhatsAppHubSignature({
            appSecret: env.WHATSAPP_APP_SECRET,
            signatureHeader: request.headers.get('x-hub-signature-256'),
            rawBody,
            correlationId,
          });

          const payload = whatsAppWebhookPayloadSchema.parse(parsed);
          let processedStatuses = 0;
          let recordedOptOuts = 0;

          for (const entry of payload.entry) {
            for (const change of entry.changes ?? []) {
              for (const st of change.value?.statuses ?? []) {
                const ts = Number(st.timestamp);
                const occurredAt = Number.isFinite(ts)
                  ? new Date(ts * 1000)
                  : new Date();
                const reportedStatus = mapWhatsAppStatusToLifecycle(st.status);

                await reconcileProviderDeliveryCallback({
                  providerName: 'meta-whatsapp-cloud',
                  providerMessageId: st.id,
                  providerEventKey: `wa:${st.id}:${st.status}:${st.timestamp}`,
                  channel: 'whatsapp',
                  reportedStatus,
                  rawStatusLabel: st.status,
                  occurredAt,
                  correlationId,
                  uow: deps.uow,
                });
                processedStatuses += 1;
              }

              for (const msg of change.value?.messages ?? []) {
                const body = msg.text?.body?.trim().toUpperCase() ?? '';
                if (body === 'STOP' || body === 'UNSUBSCRIBE' || body === 'OPT OUT') {
                  await reconcileProviderDeliveryCallback({
                    providerName: 'meta-whatsapp-cloud',
                    providerMessageId: msg.id,
                    providerEventKey: `wa-optout:${msg.id}`,
                    channel: 'whatsapp',
                    reportedStatus: 'SUPPRESSED',
                    rawStatusLabel: 'patient_stop_keyword',
                    occurredAt: new Date(Number(msg.timestamp || '0') * 1000 || Date.now()),
                    suppressionDestination: `+${msg.from.replace(/^\+/, '')}`,
                    suppressionReason: 'patient_opt_out',
                    correlationId,
                    uow: deps.uow,
                  });
                  recordedOptOuts += 1;
                }
              }
            }
          }

          return createSuccessResponse(
            { received: true, processedStatuses, recordedOptOuts },
            { correlationId },
          );
        },
        { overrideDeps },
      ),
  );
}

export async function handlePostResendWebhookEvents(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.webhooks.communications.email.events',
      operationName: 'webhooks.resend.events',
    },
    async ({ correlationId }) =>
      withApiRuntime(
        async (deps) => {
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'webhooks:email',
            policy: RATE_LIMIT_POLICIES.webhookCallback,
            correlationId,
          });

          const { rawBody, parsed } = await readSignedRawBodyAndParseJson(
            request,
            correlationId,
          );
          const env = getServerEnv();
          await verifyResendWebhookSignature({
            signingSecret: env.N8N_CALLBACK_SIGNING_SECRET,
            svixId: request.headers.get('svix-id'),
            svixTimestamp: request.headers.get('svix-timestamp'),
            svixSignature: request.headers.get('svix-signature'),
            rawBody,
            correlationId,
          });

          const event = resendWebhookPayloadSchema.parse(parsed);
          const reportedStatus: NotificationLifecycleStatus =
            event.type === 'email.delivered'
              ? 'DELIVERED'
              : event.type === 'email.bounced' || event.type === 'email.complained'
                ? 'FAILED'
                : event.type === 'email.delivery_delayed'
                  ? 'RETRY_SCHEDULED'
                  : 'PROVIDER_ACCEPTED';

          const suppressionReason =
            event.type === 'email.bounced'
              ? ('hard_bounce' as const)
              : event.type === 'email.complained'
                ? ('spam_complaint' as const)
                : null;

          const result = await reconcileProviderDeliveryCallback({
            providerName: 'resend-email',
            providerMessageId: event.data.email_id,
            providerEventKey: `resend:${event.data.email_id}:${event.type}:${event.created_at}`,
            channel: 'email',
            reportedStatus,
            rawStatusLabel: event.type,
            occurredAt: new Date(event.created_at),
            suppressionDestination: suppressionReason ? (event.data.to?.[0] ?? null) : null,
            suppressionReason,
            correlationId,
            uow: deps.uow,
          });

          return createSuccessResponse(result, { correlationId });
        },
        { overrideDeps },
      ),
  );
}

export async function handlePostSmsWebhookEvents(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: 'api.v1.webhooks.communications.sms.events',
      operationName: 'webhooks.sms.events',
    },
    async ({ correlationId }) =>
      withApiRuntime(
        async (deps) => {
          await enforceEndpointRateLimit({
            request,
            limiter: deps.rateLimiter,
            scope: 'webhooks:sms',
            policy: RATE_LIMIT_POLICIES.webhookCallback,
            correlationId,
          });

          const { rawBody, parsed } = await readSignedRawBodyAndParseJson(
            request,
            correlationId,
          );
          const env = getServerEnv();
          await verifyHmacSignedWebhookRequest({
            secret: env.N8N_CALLBACK_SIGNING_SECRET,
            signatureHeader: request.headers.get('x-eh-signature'),
            timestampHeader: request.headers.get('x-eh-timestamp'),
            nonceHeader: request.headers.get('x-eh-nonce'),
            rawBody,
            source: 'sms_webhook_callback',
            communicationRepo: deps.uow.getReadRepositories().communications,
            correlationId,
          });

          const event = smsWebhookCallbackSchema.parse(parsed);
          const reportedStatus: NotificationLifecycleStatus =
            event.status === 'delivered'
              ? 'DELIVERED'
              : event.status === 'accepted'
                ? 'PROVIDER_ACCEPTED'
                : event.status === 'opt_out'
                  ? 'SUPPRESSED'
                  : 'FAILED';

          const result = await reconcileProviderDeliveryCallback({
            providerName: `sms-${env.SMS_PROVIDER || 'unconfigured'}`,
            providerMessageId: event.messageId,
            providerEventKey: `sms:${event.eventKey}`,
            channel: 'sms',
            reportedStatus,
            rawStatusLabel: event.reasonCode ?? event.status,
            occurredAt: new Date(event.occurredAt),
            suppressionDestination:
              event.status === 'opt_out' || event.status === 'undeliverable'
                ? (event.destination ?? null)
                : null,
            suppressionReason:
              event.status === 'opt_out'
                ? 'patient_opt_out'
                : event.status === 'undeliverable'
                  ? 'dlt_blocked'
                  : null,
            correlationId,
            uow: deps.uow,
          });

          return createSuccessResponse(result, { correlationId });
        },
        { overrideDeps },
      ),
  );
}
