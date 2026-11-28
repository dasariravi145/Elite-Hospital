import 'server-only';

/**
 * RFC 6238 TOTP & RFC 4226 HOTP implementation powered exclusively by Web Crypto
 * (`crypto.subtle` HMAC-SHA1) for full Cloudflare Workers and Node.js portability.
 *
 * Zero plaintext secrets are ever returned outside initial enrolment or logged.
 */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const RECOVERY_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export const TOTP_DEFAULT_STEP_SECONDS = 30;
export const TOTP_DEFAULT_DIGITS = 6;

export function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31] ?? 'A';
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31] ?? 'A';
  }

  return output;
}

export function decodeBase32(input: string): Uint8Array | null {
  const cleaned = input.trim().replace(/[\s=-]+/g, '').toUpperCase();
  if (!cleaned) {
    return null;
  }

  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) {
      return null;
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return new Uint8Array(bytes);
}

/** Generates a 160-bit cryptographically random TOTP secret encoded in RFC 4648 Base32. */
export function generateTotpSecretBase32(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return encodeBase32(bytes);
}

export function buildTotpProvisioningUri(params: {
  readonly issuer: string;
  readonly accountLabel: string;
  readonly secretBase32: string;
}): string {
  const encodedIssuer = encodeURIComponent(params.issuer);
  const encodedLabel = encodeURIComponent(`${params.issuer}:${params.accountLabel}`);
  return `otpauth://totp/${encodedLabel}?secret=${params.secretBase32}&issuer=${encodedIssuer}&algorithm=SHA1&digits=${TOTP_DEFAULT_DIGITS}&period=${TOTP_DEFAULT_STEP_SECONDS}`;
}

export async function generateHotpCode(
  secretBytes: Uint8Array,
  counter: number,
  digits: number = TOTP_DEFAULT_DIGITS,
): Promise<string> {
  const counterBytes = new Uint8Array(8);
  let remaining = Math.floor(counter);
  for (let i = 7; i >= 0; i -= 1) {
    counterBytes[i] = remaining & 0xff;
    remaining = Math.floor(remaining / 256);
  }

  const key = await crypto.subtle.importKey(
    'raw',
    secretBytes as BufferSource,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );

  const signature = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, counterBytes),
  );
  const offset = (signature[signature.length - 1] ?? 0) & 0x0f;
  const binaryCode =
    (((signature[offset] ?? 0) & 0x7f) << 24) |
    (((signature[offset + 1] ?? 0) & 0xff) << 16) |
    (((signature[offset + 2] ?? 0) & 0xff) << 8) |
    ((signature[offset + 3] ?? 0) & 0xff);

  const mod = 10 ** digits;
  return String(binaryCode % mod).padStart(digits, '0');
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export interface VerifyTotpResult {
  readonly valid: boolean;
  /** Exact TOTP time-step counter matched, used to enforce single-use replay prevention. */
  readonly matchedCounter: number | null;
}

export async function verifyTotpCode(params: {
  readonly secretBase32: string;
  readonly submittedCode: string;
  readonly nowEpochMs: number;
  readonly lastVerifiedCounter: number | null;
  readonly allowedStepDrift?: number;
}): Promise<VerifyTotpResult> {
  const cleaned = params.submittedCode.trim().replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleaned)) {
    return { valid: false, matchedCounter: null };
  }

  const secretBytes = decodeBase32(params.secretBase32);
  if (!secretBytes) {
    return { valid: false, matchedCounter: null };
  }

  const currentCounter = Math.floor(
    params.nowEpochMs / 1000 / TOTP_DEFAULT_STEP_SECONDS,
  );
  const drift = Math.max(0, Math.min(params.allowedStepDrift ?? 1, 2));

  let matchedCounter: number | null = null;

  for (let delta = -drift; delta <= drift; delta += 1) {
    const candidateCounter = currentCounter + delta;
    if (
      params.lastVerifiedCounter !== null &&
      candidateCounter <= params.lastVerifiedCounter
    ) {
      continue;
    }

    const expectedCode = await generateHotpCode(secretBytes, candidateCounter);
    if (constantTimeCompareStrings(cleaned, expectedCode) && matchedCounter === null) {
      matchedCounter = candidateCounter;
    }
  }

  return matchedCounter !== null
    ? { valid: true, matchedCounter }
    : { valid: false, matchedCounter: null };
}

/**
 * Generates high-entropy human-readable single-use recovery codes (e.g. `ABCDE-FGHJK`).
 * Uses an unambiguous 31-character alphabet (`~49.5 bits` per code).
 */
export function generateMfaRecoveryCodes(count: number = 10): ReadonlyArray<string> {
  const total = Math.max(6, Math.min(count, 16));
  const codes: string[] = [];

  for (let i = 0; i < total; i += 1) {
    const randomBytes = new Uint8Array(10);
    crypto.getRandomValues(randomBytes);
    let chars = '';
    for (let j = 0; j < 10; j += 1) {
      chars += RECOVERY_ALPHABET[(randomBytes[j] ?? 0) % RECOVERY_ALPHABET.length] ?? 'A';
    }
    codes.push(`${chars.slice(0, 5)}-${chars.slice(5)}`);
  }

  return codes;
}

export function normalizeRecoveryCode(rawCode: string): string {
  return rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}
