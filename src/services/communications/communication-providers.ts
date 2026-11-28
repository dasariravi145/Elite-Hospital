import type { ServerEnv } from '@/config/env';
import type {
  CommunicationChannelType,
  NotificationLifecycleStatus,
  RenderedTemplateMessage,
} from '@/domain/communications/types';
import {
  type NotificationProviderAdapter,
  NotificationProviderRegistry,
  type VerificationOtpDispatchRequest,
  type VerificationOtpDispatchResult,
} from '@/services/notifications/provider-abstraction';

export interface OutboundDispatchRequest {
  readonly idempotencyKey: string;
  readonly channel: CommunicationChannelType;
  readonly destination: string;
  readonly rendered: RenderedTemplateMessage;
  readonly correlationId: string;
  readonly referenceCode?: string;
}

export interface OutboundDispatchResult {
  readonly accepted: boolean;
  readonly lifecycleStatus: NotificationLifecycleStatus;
  readonly providerName: string;
  readonly providerMessageId: string | null;
  readonly isTransientFailure: boolean;
  readonly isUnknownTimeout: boolean;
  readonly httpStatusCode: number | null;
  readonly sanitizedErrorCode: string | null;
  readonly durationMs: number;
}

export interface CommunicationChannelProvider {
  readonly channel: CommunicationChannelType;
  readonly providerName: string;
  readonly isConfigured: boolean;
  readonly isEnabled: boolean;
  send(request: OutboundDispatchRequest): Promise<OutboundDispatchResult>;
}

function classifyHttpError(status: number): {
  readonly isTransientFailure: boolean;
  readonly code: string;
} {
  if (status === 429) {
    return { isTransientFailure: true, code: 'provider_rate_limited_429' };
  }
  if (status >= 500) {
    return { isTransientFailure: true, code: `provider_server_error_${status}` };
  }
  if (status === 401 || status === 403) {
    return { isTransientFailure: false, code: `provider_auth_error_${status}` };
  }
  return { isTransientFailure: false, code: `provider_rejected_${status}` };
}

export class DisabledChannelProvider implements CommunicationChannelProvider {
  readonly isConfigured: boolean;
  readonly isEnabled = false;

  constructor(
    readonly channel: CommunicationChannelType,
    readonly providerName: string,
    isConfigured = false,
  ) {
    this.isConfigured = isConfigured;
  }

  async send(): Promise<OutboundDispatchResult> {
    return {
      accepted: false,
      lifecycleStatus: 'FAILED',
      providerName: this.providerName,
      providerMessageId: null,
      isTransientFailure: false,
      isUnknownTimeout: false,
      httpStatusCode: null,
      sanitizedErrorCode: 'provider_disabled',
      durationMs: 0,
    };
  }
}

export class InternalStaffChannelProvider implements CommunicationChannelProvider {
  readonly channel = 'internal_staff' as const;
  readonly providerName = 'internal-staff-desk';
  readonly isConfigured = true;
  readonly isEnabled = true;

  async send(): Promise<OutboundDispatchResult> {
    return {
      accepted: true,
      lifecycleStatus: 'DELIVERED',
      providerName: this.providerName,
      providerMessageId: `staff-${crypto.randomUUID()}`,
      isTransientFailure: false,
      isUnknownTimeout: false,
      httpStatusCode: 200,
      sanitizedErrorCode: null,
      durationMs: 0,
    };
  }
}

export class WhatsAppCloudProvider implements CommunicationChannelProvider {
  readonly channel = 'whatsapp' as const;
  readonly providerName = 'meta-whatsapp-cloud';

  constructor(
    private readonly config: {
      readonly enabled: boolean;
      readonly accessToken: string | undefined;
      readonly phoneNumberId: string | undefined;
      readonly apiVersion: string;
      readonly timeoutMs?: number;
      readonly fetchImpl?: typeof fetch;
    },
  ) {}

  get isConfigured(): boolean {
    return Boolean(this.config.accessToken && this.config.phoneNumberId);
  }

  get isEnabled(): boolean {
    return this.config.enabled && this.isConfigured;
  }

  async send(request: OutboundDispatchRequest): Promise<OutboundDispatchResult> {
    if (!this.isEnabled || !this.config.accessToken || !this.config.phoneNumberId) {
      return {
        accepted: false,
        lifecycleStatus: 'FAILED',
        providerName: this.providerName,
        providerMessageId: null,
        isTransientFailure: false,
        isUnknownTimeout: false,
        httpStatusCode: null,
        sanitizedErrorCode: 'whatsapp_disabled_or_unconfigured',
        durationMs: 0,
      };
    }

    const templateName = request.rendered.externalTemplateName;
    if (!templateName) {
      return {
        accepted: false,
        lifecycleStatus: 'FAILED',
        providerName: this.providerName,
        providerMessageId: null,
        isTransientFailure: false,
        isUnknownTimeout: false,
        httpStatusCode: null,
        sanitizedErrorCode: 'whatsapp_template_name_missing',
        durationMs: 0,
      };
    }

    const startedAt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort('provider_timeout'),
      this.config.timeoutMs ?? 8000,
    );

    try {
      const url = `https://graph.facebook.com/${this.config.apiVersion}/${this.config.phoneNumberId}/messages`;
      const orderedParams = Object.values(request.rendered.parameterValues).map((val) => ({
        type: 'text',
        text: val,
      }));

      const res = await (this.config.fetchImpl ?? fetch)(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.accessToken}`,
          'Content-Type': 'application/json',
          'X-Correlation-ID': request.correlationId,
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: request.destination.replace(/^\+/, ''),
          type: 'template',
          template: {
            name: templateName,
            language: { code: request.rendered.locale === 'te' ? 'te' : 'en' },
            components:
              orderedParams.length > 0
                ? [{ type: 'body', parameters: orderedParams }]
                : [],
          },
        }),
        signal: controller.signal,
      });

      const durationMs = Date.now() - startedAt;
      if (!res.ok) {
        const classified = classifyHttpError(res.status);
        return {
          accepted: false,
          lifecycleStatus: 'FAILED',
          providerName: this.providerName,
          providerMessageId: null,
          isTransientFailure: classified.isTransientFailure,
          isUnknownTimeout: false,
          httpStatusCode: res.status,
          sanitizedErrorCode: classified.code,
          durationMs,
        };
      }

      const data = (await res.json()) as {
        readonly messages?: ReadonlyArray<{ readonly id?: string }>;
      };

      return {
        accepted: true,
        lifecycleStatus: 'PROVIDER_ACCEPTED',
        providerName: this.providerName,
        providerMessageId: data.messages?.[0]?.id ?? null,
        isTransientFailure: false,
        isUnknownTimeout: false,
        httpStatusCode: res.status,
        sanitizedErrorCode: null,
        durationMs,
      };
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      const isAbort =
        error instanceof Error &&
        (error.name === 'AbortError' || String(error.message).includes('timeout'));
      return {
        accepted: false,
        lifecycleStatus: isAbort ? 'DELIVERY_UNKNOWN' : 'FAILED',
        providerName: this.providerName,
        providerMessageId: null,
        isTransientFailure: true,
        isUnknownTimeout: isAbort,
        httpStatusCode: null,
        sanitizedErrorCode: isAbort ? 'whatsapp_request_timeout' : 'whatsapp_network_error',
        durationMs,
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}

export class ResendEmailProvider implements CommunicationChannelProvider {
  readonly channel = 'email' as const;
  readonly providerName = 'resend-email';

  constructor(
    private readonly config: {
      readonly enabled: boolean;
      readonly apiKey: string | undefined;
      readonly fromAddress: string | undefined;
      readonly replyToAddress?: string | undefined;
      readonly timeoutMs?: number;
      readonly fetchImpl?: typeof fetch;
    },
  ) {}

  get isConfigured(): boolean {
    return Boolean(this.config.apiKey && this.config.fromAddress);
  }

  get isEnabled(): boolean {
    return this.config.enabled && this.isConfigured;
  }

  async send(request: OutboundDispatchRequest): Promise<OutboundDispatchResult> {
    if (!this.isEnabled || !this.config.apiKey || !this.config.fromAddress) {
      return {
        accepted: false,
        lifecycleStatus: 'FAILED',
        providerName: this.providerName,
        providerMessageId: null,
        isTransientFailure: false,
        isUnknownTimeout: false,
        httpStatusCode: null,
        sanitizedErrorCode: 'email_disabled_or_unconfigured',
        durationMs: 0,
      };
    }

    const startedAt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort('provider_timeout'),
      this.config.timeoutMs ?? 8000,
    );

    try {
      const res = await (this.config.fetchImpl ?? fetch)(
        'https://api.resend.com/emails',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.config.apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': request.idempotencyKey,
          },
          body: JSON.stringify({
            from: this.config.fromAddress,
            to: [request.destination],
            reply_to: this.config.replyToAddress,
            subject: request.rendered.subject ?? 'Elite Hospital, Tirupati — Update',
            text: request.rendered.bodyText,
            html: request.rendered.bodyHtml ?? undefined,
          }),
          signal: controller.signal,
        },
      );

      const durationMs = Date.now() - startedAt;
      if (!res.ok) {
        const classified = classifyHttpError(res.status);
        return {
          accepted: false,
          lifecycleStatus: 'FAILED',
          providerName: this.providerName,
          providerMessageId: null,
          isTransientFailure: classified.isTransientFailure,
          isUnknownTimeout: false,
          httpStatusCode: res.status,
          sanitizedErrorCode: classified.code,
          durationMs,
        };
      }

      const data = (await res.json()) as { readonly id?: string };
      return {
        accepted: true,
        lifecycleStatus: 'PROVIDER_ACCEPTED',
        providerName: this.providerName,
        providerMessageId: data.id ?? null,
        isTransientFailure: false,
        isUnknownTimeout: false,
        httpStatusCode: res.status,
        sanitizedErrorCode: null,
        durationMs,
      };
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      const isAbort =
        error instanceof Error &&
        (error.name === 'AbortError' || String(error.message).includes('timeout'));
      return {
        accepted: false,
        lifecycleStatus: isAbort ? 'DELIVERY_UNKNOWN' : 'FAILED',
        providerName: this.providerName,
        providerMessageId: null,
        isTransientFailure: true,
        isUnknownTimeout: isAbort,
        httpStatusCode: null,
        sanitizedErrorCode: isAbort ? 'email_request_timeout' : 'email_network_error',
        durationMs,
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}

export class ConfigurableSmsProvider implements CommunicationChannelProvider {
  readonly channel = 'sms' as const;
  readonly providerName: string;

  constructor(
    private readonly config: {
      readonly enabled: boolean;
      readonly providerCode: string;
      readonly apiKey: string | undefined;
      readonly senderId: string | undefined;
      readonly dltEntityId: string | undefined;
      readonly endpointUrl?: string | undefined;
      readonly timeoutMs?: number;
      readonly fetchImpl?: typeof fetch;
    },
  ) {
    this.providerName = `sms-${config.providerCode || 'unconfigured'}`;
  }

  get isConfigured(): boolean {
    return Boolean(
      this.config.providerCode !== 'disabled' &&
        this.config.apiKey &&
        this.config.senderId &&
        this.config.endpointUrl,
    );
  }

  get isEnabled(): boolean {
    return this.config.enabled && this.isConfigured;
  }

  async send(request: OutboundDispatchRequest): Promise<OutboundDispatchResult> {
    if (!this.isEnabled || !this.config.apiKey || !this.config.endpointUrl) {
      return {
        accepted: false,
        lifecycleStatus: 'FAILED',
        providerName: this.providerName,
        providerMessageId: null,
        isTransientFailure: false,
        isUnknownTimeout: false,
        httpStatusCode: null,
        sanitizedErrorCode: 'sms_disabled_or_unconfigured',
        durationMs: 0,
      };
    }

    const startedAt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort('provider_timeout'),
      this.config.timeoutMs ?? 8000,
    );

    try {
      const res = await (this.config.fetchImpl ?? fetch)(this.config.endpointUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
          'X-Idempotency-Key': request.idempotencyKey,
        },
        body: JSON.stringify({
          to: request.destination,
          senderId: this.config.senderId,
          dltEntityId: this.config.dltEntityId,
          dltTemplateId: request.rendered.dltTemplateId,
          message: request.rendered.bodyText,
          unicode: request.rendered.isUnicodeSms,
          correlationId: request.correlationId,
        }),
        signal: controller.signal,
      });

      const durationMs = Date.now() - startedAt;
      if (!res.ok) {
        const classified = classifyHttpError(res.status);
        return {
          accepted: false,
          lifecycleStatus: 'FAILED',
          providerName: this.providerName,
          providerMessageId: null,
          isTransientFailure: classified.isTransientFailure,
          isUnknownTimeout: false,
          httpStatusCode: res.status,
          sanitizedErrorCode: classified.code,
          durationMs,
        };
      }

      const data = (await res.json()) as { readonly messageId?: string; readonly id?: string };
      return {
        accepted: true,
        lifecycleStatus: 'PROVIDER_ACCEPTED',
        providerName: this.providerName,
        providerMessageId: data.messageId ?? data.id ?? null,
        isTransientFailure: false,
        isUnknownTimeout: false,
        httpStatusCode: res.status,
        sanitizedErrorCode: null,
        durationMs,
      };
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      const isAbort =
        error instanceof Error &&
        (error.name === 'AbortError' || String(error.message).includes('timeout'));
      return {
        accepted: false,
        lifecycleStatus: isAbort ? 'DELIVERY_UNKNOWN' : 'FAILED',
        providerName: this.providerName,
        providerMessageId: null,
        isTransientFailure: true,
        isUnknownTimeout: isAbort,
        httpStatusCode: null,
        sanitizedErrorCode: isAbort ? 'sms_request_timeout' : 'sms_network_error',
        durationMs,
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}

export class CommunicationProviderRegistry {
  constructor(
    private readonly providers: Readonly<
      Partial<Record<CommunicationChannelType, CommunicationChannelProvider>>
    >,
  ) {}

  get(channel: CommunicationChannelType): CommunicationChannelProvider {
    return (
      this.providers[channel] ??
      new DisabledChannelProvider(channel, `${channel}-unconfigured`, false)
    );
  }
}

export function createCommunicationProviderRegistry(
  env: Pick<
    ServerEnv,
    | 'COMMUNICATIONS_ENABLED'
    | 'WHATSAPP_ENABLED'
    | 'WHATSAPP_ACCESS_TOKEN'
    | 'WHATSAPP_PHONE_NUMBER_ID'
    | 'WHATSAPP_API_VERSION'
    | 'EMAIL_ENABLED'
    | 'RESEND_API_KEY'
    | 'EMAIL_FROM_ADDRESS'
    | 'EMAIL_REPLY_TO_ADDRESS'
    | 'SMS_ENABLED'
    | 'SMS_PROVIDER'
    | 'SMS_PROVIDER_API_KEY'
    | 'SMS_SENDER_ID'
    | 'SMS_DLT_ENTITY_ID'
    | 'META_WHATSAPP_ACCESS_TOKEN'
  >,
): CommunicationProviderRegistry {
  const globalEnabled = env.COMMUNICATIONS_ENABLED;
  return new CommunicationProviderRegistry({
    whatsapp: new WhatsAppCloudProvider({
      enabled: globalEnabled && env.WHATSAPP_ENABLED,
      accessToken: env.WHATSAPP_ACCESS_TOKEN ?? env.META_WHATSAPP_ACCESS_TOKEN,
      phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID,
      apiVersion: env.WHATSAPP_API_VERSION,
    }),
    email: new ResendEmailProvider({
      enabled: globalEnabled && env.EMAIL_ENABLED,
      apiKey: env.RESEND_API_KEY,
      fromAddress: env.EMAIL_FROM_ADDRESS,
      replyToAddress: env.EMAIL_REPLY_TO_ADDRESS,
    }),
    sms: new ConfigurableSmsProvider({
      enabled: globalEnabled && env.SMS_ENABLED,
      providerCode: env.SMS_PROVIDER,
      apiKey: env.SMS_PROVIDER_API_KEY,
      senderId: env.SMS_SENDER_ID,
      dltEntityId: env.SMS_DLT_ENTITY_ID,
    }),
    internal_staff: new InternalStaffChannelProvider(),
  });
}

/**
 * Direct-to-provider verification OTP adapter registry bridge.
 * OTP codes MUST NOT be persisted to notification_outbox or forwarded through n8n workflows;
 * they dispatch directly to configured Resend/SMS/WhatsApp channels and return safely if disabled.
 */
export function createRuntimeVerificationOtpRegistry(
  env: ServerEnv,
  commRegistry: CommunicationProviderRegistry,
): NotificationProviderRegistry {
  const wrapChannel = (
    channel: 'sms' | 'email' | 'whatsapp',
    legacyFlag: boolean,
  ): NotificationProviderAdapter => {
    const provider = commRegistry.get(channel);
    const operational =
      env.COMMUNICATIONS_ENABLED &&
      legacyFlag &&
      provider.isConfigured &&
      provider.isEnabled;

    return {
      capability: {
        channel,
        category: 'verification_otp',
        isConfigured: provider.isConfigured,
        isApprovedForUse: operational,
        providerName: provider.providerName,
      },
      async sendVerificationOtp(
        request: VerificationOtpDispatchRequest,
      ): Promise<VerificationOtpDispatchResult> {
        if (!operational) {
          return {
            delivered: false,
            deliveryState: 'PROVIDER_UNAVAILABLE',
            reasonCode: 'verification_provider_unconfigured',
          };
        }

        const renderedText =
          request.locale === 'te'
            ? `ఎలైట్ హాస్పిటల్ తిరుపతి: మీ అపాయింట్‌మెంట్ (${request.appointmentReference}) ధృవీకరణ కోడ్ ${request.otpCode}. ${request.expiresMinutes} నిమిషాల పాటు చెల్లుతుంది.`
            : `Elite Hospital Tirupati: Your verification code for ${request.appointmentReference} is ${request.otpCode}. Valid for ${request.expiresMinutes} min.`;

        const result = await provider.send({
          idempotencyKey: `otp:${request.correlationId}:${channel}`,
          channel,
          destination: request.destination,
          correlationId: request.correlationId,
          referenceCode: request.appointmentReference,
          rendered: {
            templateId: 'direct-otp-runtime',
            templateKey: 'appt_verification_otp',
            templateVersion: 1,
            channel,
            purpose: 'appointment_verification_otp',
            locale: request.locale,
            externalTemplateName: channel === 'whatsapp' ? 'eh_verification_otp_v1' : null,
            dltTemplateId: env.SMS_DLT_ENTITY_ID ?? null,
            subject:
              channel === 'email'
                ? `Verification Code (${request.appointmentReference}) — Elite Hospital`
                : null,
            bodyText: renderedText,
            bodyHtml:
              channel === 'email'
                ? `<p>Your one-time verification code for appointment reference <strong>${request.appointmentReference}</strong> is <strong>${request.otpCode}</strong>. It expires in ${request.expiresMinutes} minutes.</p>`
                : null,
            parameterValues: {
              referenceCode: request.appointmentReference,
              otpCode: request.otpCode,
              expiresMinutes: String(request.expiresMinutes),
            },
            smsSegmentCount: 1,
            isUnicodeSms: request.locale === 'te',
          },
        });

        return {
          delivered: result.accepted,
          deliveryState: result.accepted ? 'DISPATCHED' : 'FAILED',
          reasonCode: result.sanitizedErrorCode ?? undefined,
        };
      },
    };
  };

  return new NotificationProviderRegistry([
    wrapChannel('sms', env.ENABLE_SMS_NOTIFICATIONS || env.SMS_ENABLED),
    wrapChannel('email', env.ENABLE_EMAIL_NOTIFICATIONS || env.EMAIL_ENABLED),
    wrapChannel('whatsapp', env.ENABLE_WHATSAPP_NOTIFICATIONS || env.WHATSAPP_ENABLED),
  ]);
}
