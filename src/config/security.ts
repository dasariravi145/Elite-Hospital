export interface SecurityHeaderEntry {
  key: string;
  value: string;
}

export const DATA_MINIMISATION_POLICY = {
  /**
   * Aadhaar, PAN, passport, or full clinical records must never be collected
   * in the initial web appointment request flow.
   */
  prohibitedInitialBookingFields: ['aadhaar', 'pan', 'medical_records'] as const,
  appointmentRequestRetentionDays: 365,
  auditLogRetentionDays: 730,
  chatbotSessionRetentionHours: 24,
} as const;

export const RATE_LIMIT_POLICIES = {
  publicDirectoryRead: {
    windowSeconds: 60,
    maxRequests: 60,
  },
  availabilityCheck: {
    windowSeconds: 60,
    maxRequests: 30,
  },
  appointmentRequest: {
    windowSeconds: 600,
    maxRequests: 5,
  },
  verificationRequest: {
    windowSeconds: 600,
    maxRequests: 5,
  },
  verificationConfirm: {
    windowSeconds: 300,
    maxRequests: 10,
  },
  appointmentStatusLookup: {
    windowSeconds: 300,
    maxRequests: 15,
  },
  appointmentChangeRequest: {
    windowSeconds: 600,
    maxRequests: 6,
  },
  generalEnquiry: {
    windowSeconds: 600,
    maxRequests: 5,
  },
  chatbotQuery: {
    windowSeconds: 60,
    maxRequests: 12,
  },
  chatbotSessionCreate: {
    windowSeconds: 300,
    maxRequests: 10,
  },
  chatbotFeedback: {
    windowSeconds: 300,
    maxRequests: 15,
  },
  adminAuthAttempt: {
    windowSeconds: 900,
    maxRequests: 8,
  },
  adminMfaVerify: {
    windowSeconds: 300,
    maxRequests: 6,
  },
  adminInvitationAccept: {
    windowSeconds: 900,
    maxRequests: 6,
  },
  adminPasswordRecovery: {
    windowSeconds: 900,
    maxRequests: 5,
  },
  adminPasswordReset: {
    windowSeconds: 900,
    maxRequests: 6,
  },
  adminSensitiveMutation: {
    windowSeconds: 300,
    maxRequests: 20,
  },
  adminBootstrap: {
    windowSeconds: 3600,
    maxRequests: 3,
  },
  internalAutomationDispatch: {
    windowSeconds: 60,
    maxRequests: 120,
  },
  webhookCallback: {
    windowSeconds: 60,
    maxRequests: 300,
  },
} as const;

export const STAFF_SECURITY_POLICY = {
  /** Proposed engineering defaults requiring hospital operational sign-off. */
  idleTimeoutSeconds: 30 * 60,
  absoluteSessionSeconds: 8 * 60 * 60,
  mfaChallengeTtlSeconds: 10 * 60,
  recentAuthenticationWindowSeconds: 10 * 60,
  invitationExpirySeconds: 48 * 60 * 60,
  passwordResetExpirySeconds: 30 * 60,
  defaultMinPasswordLength: 12,
  maxPasswordLength: 128,
  defaultMaxConcurrentSessions: 5,
  recoveryCodeCount: 10,
} as const;

export const OTP_SECURITY_POLICY = {
  codeLength: 6,
  expirySeconds: 300,
  maxVerificationAttempts: 5,
  resendCooldownSeconds: 60,
  patientSessionTtlSeconds: 900,
  maxApiMutationBodyBytes: 16 * 1024,
} as const;

export interface SecurityHeaderOptions {
  readonly isHttpsProduction?: boolean;
  readonly allowTurnstile?: boolean;
}

function resolveDefaultIsHttpsProduction(): boolean {
  const isProdNode = process.env.NODE_ENV === 'production';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? '';
  if (!isProdNode) {
    return false;
  }
  return siteUrl ? siteUrl.startsWith('https://') : true;
}

export function buildContentSecurityPolicy(
  options: SecurityHeaderOptions = {},
): string {
  const isHttpsProduction =
    options.isHttpsProduction ?? resolveDefaultIsHttpsProduction();
  const allowTurnstile = options.allowTurnstile ?? false;

  const scriptSrc = allowTurnstile
    ? "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com"
    : "script-src 'self' 'unsafe-inline'";
  const frameSrc = allowTurnstile
    ? "frame-src 'self' https://challenges.cloudflare.com"
    : "frame-src 'none'";

  const directives = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    frameSrc,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(isHttpsProduction ? ['upgrade-insecure-requests'] : []),
  ];

  return directives.join('; ');
}

export function getSecurityHeaders(
  options: SecurityHeaderOptions = {},
): SecurityHeaderEntry[] {
  const isHttpsProduction =
    options.isHttpsProduction ?? resolveDefaultIsHttpsProduction();

  const headers: SecurityHeaderEntry[] = [
    {
      key: 'Content-Security-Policy',
      value: buildContentSecurityPolicy({ ...options, isHttpsProduction }),
    },
    {
      key: 'X-Frame-Options',
      value: 'DENY',
    },
    {
      key: 'X-Content-Type-Options',
      value: 'nosniff',
    },
    {
      key: 'Referrer-Policy',
      value: 'strict-origin-when-cross-origin',
    },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
    },
    {
      key: 'Cross-Origin-Opener-Policy',
      value: 'same-origin',
    },
  ];

  if (isHttpsProduction) {
    headers.push({
      key: 'Strict-Transport-Security',
      value: 'max-age=63072000; includeSubDomains; preload',
    });
  }

  return headers;
}

/**
 * Validates relative navigation redirect targets to block open redirects and unsafe schemes.
 */
export function sanitizeSafeRedirectPath(
  target: string | null | undefined,
  fallback = '/',
): string {
  if (!target) {
    return fallback;
  }
  const trimmed = target.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('\\') ||
    trimmed.includes('..') ||
    /[\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}
