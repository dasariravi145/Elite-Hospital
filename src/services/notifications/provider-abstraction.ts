import 'server-only';
import type { ServerEnv } from '@/config/env';
import type { Locale } from '@/types/i18n';

export type CommunicationCategory =
  | 'verification_otp'
  | 'transactional_appointment'
  | 'general_enquiry'
  | 'optional_marketing';

export type NotificationChannel = 'sms' | 'email' | 'whatsapp';

export interface NotificationProviderCapability {
  readonly channel: NotificationChannel;
  readonly category: CommunicationCategory;
  readonly isConfigured: boolean;
  readonly isApprovedForUse: boolean;
  readonly providerName: string;
}

export interface VerificationOtpDispatchRequest {
  readonly channel: NotificationChannel;
  readonly destination: string;
  readonly otpCode: string;
  readonly expiresMinutes: number;
  readonly locale: Locale;
  readonly appointmentReference: string;
  readonly correlationId: string;
}

export interface VerificationOtpDispatchResult {
  readonly delivered: boolean;
  readonly deliveryState: 'DISPATCHED' | 'PROVIDER_UNAVAILABLE' | 'FAILED';
  readonly reasonCode?: string;
}

export interface NotificationProviderAdapter {
  readonly capability: NotificationProviderCapability;
  sendVerificationOtp?(
    request: VerificationOtpDispatchRequest,
  ): Promise<VerificationOtpDispatchResult>;
}

/**
 * Provider-independent verification & communication registry.
 * Returns fail-closed unconfigured providers when no approved SMS/Email/WhatsApp
 * credentials & opt-in flags are active — NEVER fabricates successful OTP sends.
 */
export class NotificationProviderRegistry {
  constructor(private readonly adapters: ReadonlyArray<NotificationProviderAdapter>) {}

  getVerificationAdapter(channel: NotificationChannel): NotificationProviderAdapter | null {
    return (
      this.adapters.find(
        (adapter) =>
          adapter.capability.channel === channel &&
          adapter.capability.category === 'verification_otp',
      ) ?? null
    );
  }

  hasAnyOperationalVerificationProvider(): boolean {
    return this.adapters.some(
      (adapter) =>
        adapter.capability.category === 'verification_otp' &&
        adapter.capability.isConfigured &&
        adapter.capability.isApprovedForUse,
    );
  }

  getOperationalVerificationChannels(): ReadonlyArray<NotificationChannel> {
    return this.adapters
      .filter(
        (adapter) =>
          adapter.capability.category === 'verification_otp' &&
          adapter.capability.isConfigured &&
          adapter.capability.isApprovedForUse,
      )
      .map((adapter) => adapter.capability.channel);
  }
}

export function createDefaultNotificationProviderRegistry(
  env: Pick<
    ServerEnv,
    | 'ENABLE_SMS_NOTIFICATIONS'
    | 'ENABLE_EMAIL_NOTIFICATIONS'
    | 'ENABLE_WHATSAPP_NOTIFICATIONS'
    | 'RESEND_API_KEY'
    | 'META_WHATSAPP_ACCESS_TOKEN'
  >,
): NotificationProviderRegistry {
  const unconfiguredVerificationAdapter = (
    channel: NotificationChannel,
    flagEnabled: boolean,
    hasCredentials: boolean,
    providerName: string,
  ): NotificationProviderAdapter => ({
    capability: {
      channel,
      category: 'verification_otp',
      isConfigured: hasCredentials,
      isApprovedForUse: flagEnabled && hasCredentials,
      providerName,
    },
    async sendVerificationOtp(): Promise<VerificationOtpDispatchResult> {
      return {
        delivered: false,
        deliveryState: 'PROVIDER_UNAVAILABLE',
        reasonCode: 'notification_provider_unconfigured',
      };
    },
  });

  return new NotificationProviderRegistry([
    unconfiguredVerificationAdapter(
      'sms',
      env.ENABLE_SMS_NOTIFICATIONS,
      false,
      'unconfigured-sms',
    ),
    unconfiguredVerificationAdapter(
      'email',
      env.ENABLE_EMAIL_NOTIFICATIONS,
      Boolean(env.RESEND_API_KEY),
      'unconfigured-email',
    ),
    unconfiguredVerificationAdapter(
      'whatsapp',
      env.ENABLE_WHATSAPP_NOTIFICATIONS,
      Boolean(env.META_WHATSAPP_ACCESS_TOKEN),
      'unconfigured-whatsapp',
    ),
  ]);
}
