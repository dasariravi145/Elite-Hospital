import 'server-only';
import { getServerEnv } from '@/config/env';
import type { Locale } from '@/types/i18n';

export interface WhatsAppTemplateMessageInput {
  recipientPhoneE164: string;
  templateName: string;
  locale: Locale;
  bodyParameters: ReadonlyArray<string>;
  idempotencyKey: string;
}

export interface WhatsAppSendResult {
  sent: boolean;
  providerMessageId?: string;
  reason?: string;
}

export interface WhatsAppProviderContract {
  sendTemplateMessage(input: WhatsAppTemplateMessageInput): Promise<WhatsAppSendResult>;
}

/**
 * Meta WhatsApp Cloud API abstraction.
 * Disabled when `ENABLE_WHATSAPP_NOTIFICATIONS=false` (Phase 01 default).
 */
export class MetaWhatsAppCloudProvider implements WhatsAppProviderContract {
  async sendTemplateMessage(
    input: WhatsAppTemplateMessageInput,
  ): Promise<WhatsAppSendResult> {
    const env = getServerEnv();

    if (!env.ENABLE_WHATSAPP_NOTIFICATIONS) {
      return {
        sent: false,
        reason: 'WhatsApp notifications are disabled in the current environment.',
      };
    }

    if (!env.META_WHATSAPP_PHONE_NUMBER_ID || !env.META_WHATSAPP_ACCESS_TOKEN) {
      throw new Error('Meta WhatsApp Cloud API credentials are missing.');
    }

    const endpoint = `https://graph.facebook.com/${encodeURIComponent(env.META_WHATSAPP_API_VERSION)}/${encodeURIComponent(env.META_WHATSAPP_PHONE_NUMBER_ID)}/messages`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.META_WHATSAPP_ACCESS_TOKEN}`,
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: input.recipientPhoneE164.replace(/^\+/, ''),
        type: 'template',
        template: {
          name: input.templateName,
          language: {
            code: input.locale === 'te' ? 'te' : 'en',
          },
          components: [
            {
              type: 'body',
              parameters: input.bodyParameters.map((text) => ({
                type: 'text',
                text,
              })),
            },
          ],
        },
      }),
    });

    if (!response.ok) {
      throw new Error(
        `Meta WhatsApp Cloud API failed with status ${response.status}.`,
      );
    }

    const data = (await response.json()) as {
      messages?: Array<{ id?: string }>;
    };

    return {
      sent: true,
      providerMessageId: data.messages?.[0]?.id,
    };
  }
}
