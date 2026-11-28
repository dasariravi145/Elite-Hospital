import 'server-only';
import { getServerEnv } from '@/config/env';

export interface EmailSendInput {
  to: string;
  subject: string;
  textBody: string;
  htmlBody?: string;
  idempotencyKey: string;
}

export interface EmailSendResult {
  sent: boolean;
  messageId?: string;
  reason?: string;
}

export interface EmailProviderContract {
  sendEmail(input: EmailSendInput): Promise<EmailSendResult>;
}

/**
 * Resend transactional email abstraction.
 * Disabled when `ENABLE_EMAIL_NOTIFICATIONS=false` (Phase 01 default).
 */
export class ResendEmailProvider implements EmailProviderContract {
  async sendEmail(input: EmailSendInput): Promise<EmailSendResult> {
    const env = getServerEnv();

    if (!env.ENABLE_EMAIL_NOTIFICATIONS) {
      return {
        sent: false,
        reason: 'Email notifications are disabled in the current environment.',
      };
    }

    if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
      throw new Error('Resend email configuration is incomplete.');
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Idempotency-Key': input.idempotencyKey,
      },
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL,
        to: [input.to],
        subject: input.subject,
        text: input.textBody,
        html: input.htmlBody,
      }),
    });

    if (!response.ok) {
      throw new Error(`Resend API returned status ${response.status}.`);
    }

    const data = (await response.json()) as { id?: string };
    return {
      sent: true,
      messageId: data.id,
    };
  }
}
