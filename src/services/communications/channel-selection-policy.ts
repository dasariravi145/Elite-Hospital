import type { CommunicationPreferencesEntity } from '@/domain/appointments/types';
import type {
  ChannelEligibilityEvaluation,
  CommunicationChannelType,
  CommunicationPurpose,
  ExternalPatientChannel,
} from '@/domain/communications/types';
import type { CommunicationRepository } from '@/repositories/communication-interfaces';
import type { Locale } from '@/types/i18n';

export async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function normalizeIndianPhoneE164(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^\d+]/g, '');
  if (/^\+91[6-9]\d{9}$/.test(digits)) {
    return digits;
  }
  if (/^91[6-9]\d{9}$/.test(digits)) {
    return `+${digits}`;
  }
  if (/^0?[6-9]\d{9}$/.test(digits)) {
    return `+91${digits.replace(/^0/, '')}`;
  }
  if (/^\+[1-9]\d{7,14}$/.test(digits)) {
    return digits;
  }
  return null;
}

export function maskCommunicationDestination(
  channel: CommunicationChannelType,
  rawDestination: string | null | undefined,
): string {
  if (channel === 'internal_staff') {
    return 'reception-admin-desk';
  }
  if (!rawDestination) {
    return 'unavailable';
  }
  if (channel === 'email') {
    const parts = rawDestination.trim().split('@');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      return 'hidden@email';
    }
    return `${parts[0].slice(0, 2)}***@${parts[1]}`;
  }
  const normalized = rawDestination.replace(/\s+/g, '');
  const tail = normalized.slice(-4);
  return `${normalized.slice(0, 3)}••••${tail}`;
}

export interface ChannelOperationalFlags {
  readonly communicationsEnabled: boolean;
  readonly whatsappEnabled: boolean;
  readonly emailEnabled: boolean;
  readonly smsEnabled: boolean;
  readonly whatsappConfigured: boolean;
  readonly emailConfigured: boolean;
  readonly smsConfigured: boolean;
}

/**
 * Evaluates patient consent preferences, channel suppressions, destination validity,
 * and channel configuration. Enforces the single primary external channel rule so
 * patients are never spammed across multiple external channels simultaneously.
 */
export async function evaluateChannelEligibility(input: {
  readonly communicationRepo: CommunicationRepository;
  readonly purpose: CommunicationPurpose;
  readonly preferredLanguage: Locale;
  readonly isPatientAnonymized: boolean;
  readonly phoneE164: string | null;
  readonly email: string | null;
  readonly preferences: CommunicationPreferencesEntity | null;
  readonly flags: ChannelOperationalFlags;
}): Promise<ChannelEligibilityEvaluation> {
  const excludedReasons: Record<string, string> = {};

  if (
    input.purpose === 'staff_operational_alert' ||
    input.purpose === 'communication_failure_alert'
  ) {
    return {
      eligible: true,
      selectedChannel: 'internal_staff',
      candidateChannels: ['internal_staff'],
      excludedReasons,
      selectedLocale: 'en',
      suppressionHit: false,
    };
  }

  if (!input.flags.communicationsEnabled) {
    return {
      eligible: false,
      selectedChannel: null,
      candidateChannels: [],
      excludedReasons: { all: 'communications_disabled' },
      selectedLocale: input.preferredLanguage,
      suppressionHit: false,
    };
  }

  if (input.isPatientAnonymized) {
    return {
      eligible: false,
      selectedChannel: null,
      candidateChannels: [],
      excludedReasons: { all: 'patient_anonymized' },
      selectedLocale: input.preferredLanguage,
      suppressionHit: false,
    };
  }

  const normalizedPhone = normalizeIndianPhoneE164(input.phoneE164);
  const normalizedEmail = input.email ? input.email.trim().toLowerCase() : null;
  let suppressionHit = false;

  // Priority order balances rich bilingual clarity, reliability, and lowest per-message cost.
  const priorityOrder: ReadonlyArray<ExternalPatientChannel> =
    input.purpose === 'appointment_verification_otp'
      ? ['sms', 'email', 'whatsapp']
      : ['whatsapp', 'email', 'sms'];

  const candidates: ExternalPatientChannel[] = [];

  for (const channel of priorityOrder) {
    const channelEnabled =
      channel === 'whatsapp'
        ? input.flags.whatsappEnabled && input.flags.whatsappConfigured
        : channel === 'email'
          ? input.flags.emailEnabled && input.flags.emailConfigured
          : input.flags.smsEnabled && input.flags.smsConfigured;

    if (!channelEnabled) {
      excludedReasons[channel] = 'provider_disabled_or_unconfigured';
      continue;
    }

    const destination = channel === 'email' ? normalizedEmail : normalizedPhone;
    if (!destination) {
      excludedReasons[channel] = 'missing_or_invalid_destination';
      continue;
    }

    // Check explicit preferences for patient notifications
    const hasConsent = (() => {
      if (!input.preferences) {
        // Without a patient preferences row (e.g., general enquiry contact), only transactional ack
        // on explicitly submitted email/phone is permitted if policy explicitly creates a preference row.
        return input.purpose === 'enquiry_received';
      }
      if (channel === 'whatsapp') {
        return input.preferences.allowWhatsappTransactional;
      }
      if (channel === 'email') {
        return input.preferences.allowEmail;
      }
      return input.preferences.allowSms;
    })();

    if (!hasConsent) {
      excludedReasons[channel] = 'consent_not_granted_or_opted_out';
      continue;
    }

    const destHash = await sha256Hex(destination);
    const suppressed = await input.communicationRepo.isDestinationSuppressed(
      channel,
      destHash,
    );
    if (suppressed) {
      suppressionHit = true;
      excludedReasons[channel] = 'destination_suppressed';
      continue;
    }

    candidates.push(channel);
  }

  const selectedChannel = candidates[0] ?? null;

  return {
    eligible: selectedChannel !== null,
    selectedChannel,
    candidateChannels: candidates,
    excludedReasons,
    selectedLocale: input.preferences?.preferredLanguage ?? input.preferredLanguage,
    suppressionHit,
  };
}
