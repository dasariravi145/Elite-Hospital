import 'server-only';

export interface ChallengeVerificationInput {
  readonly token?: string | null;
  readonly clientIp?: string | null;
}

export interface ChallengeProviderAdapter {
  readonly enabled: boolean;
  readonly providerName: string;
  verify(input: ChallengeVerificationInput): Promise<{ readonly passed: boolean; readonly reason?: string }>;
}

/**
 * Optional Cloudflare Turnstile challenge adapter contract.
 * Remains safely inactive unless explicitly enabled with server secret key.
 */
export function createTurnstileAdapter(options: {
  readonly enabled: boolean;
  readonly secretKey?: string;
}): ChallengeProviderAdapter {
  if (!options.enabled) {
    return {
      enabled: false,
      providerName: 'disabled',
      async verify() {
        return { passed: true };
      },
    };
  }

  return {
    enabled: true,
    providerName: 'cloudflare-turnstile',
    async verify(input: ChallengeVerificationInput) {
      if (!options.secretKey) {
        return { passed: false, reason: 'challenge_secret_unconfigured' };
      }
      if (!input.token || input.token.trim().length < 10) {
        return { passed: false, reason: 'challenge_token_missing' };
      }
      // Production network verification stays inactive during code-generation phases.
      return { passed: false, reason: 'external_challenge_verification_deferred' };
    },
  };
}

const EXCESSIVE_URL_PATTERN = /(https?:\/\/[^\s]+)/gi;

export interface DeterministicAbuseCheckResult {
  readonly allowed: boolean;
  readonly reasonCode?: 'honeypot_triggered' | 'excessive_links' | 'control_chars';
}

/**
 * Deterministic zero-LLM spam/abuse filter checking optional trap honeypot fields,
 * control character injection, and multi-link spam payloads.
 */
export function evaluateDeterministicAbuseSignals(input: {
  readonly honeypotValue?: unknown;
  readonly freeText?: string | null;
}): DeterministicAbuseCheckResult {
  if (
    typeof input.honeypotValue === 'string' &&
    input.honeypotValue.trim().length > 0
  ) {
    return { allowed: false, reasonCode: 'honeypot_triggered' };
  }

  if (input.freeText) {
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(input.freeText)) {
      return { allowed: false, reasonCode: 'control_chars' };
    }
    const urlMatches = input.freeText.match(EXCESSIVE_URL_PATTERN);
    if (urlMatches && urlMatches.length > 1) {
      return { allowed: false, reasonCode: 'excessive_links' };
    }
  }

  return { allowed: true };
}
