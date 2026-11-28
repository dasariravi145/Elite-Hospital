import 'server-only';

/**
 * Staff Password Hashing Service compatible with Node.js (>=20) and Cloudflare Workers.
 *
 * Uses Web Crypto API PBKDF2-HMAC-SHA256 (`100_000` iterations, Cloudflare Workers maximum
 * for standard PBKDF2, paired with per-credential 128-bit cryptographic salts and constant-time
 * equality checking). Supports hash version/work-factor upgrade detection cleanly.
 *
 * Strictly avoids custom hashing, plaintext passwords, encryption-for-recovery, or unsalted SHA-256.
 */

export const DEFAULT_PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const DERIVED_KEY_BITS = 256;
const PBKDF2_PREFIX = 'pbkdf2-sha256';
const SUPPORTED_HASH_VERSION = 'v=1';

const COMMON_COMPROMISED_PASSWORD_SET = new Set([
  'password1234',
  'password123456',
  '123456789012',
  'administrator',
  'administrator123',
  'admin1234567',
  'elitehospital',
  'elitehospital123',
  'tirupati12345',
  'welcome123456',
  'qwerty123456',
  'hospital12345',
  'changeme12345',
]);

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + '='.repeat(padLen);
    const bin = atob(base64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

export interface PasswordValidationResult {
  readonly valid: boolean;
  readonly reasonCode?:
    | 'TOO_SHORT'
    | 'TOO_LONG'
    | 'COMMON_COMPROMISED'
    | 'MATCHES_IDENTIFIER';
}

/**
 * Encourages long passphrases and password managers without fragile arbitrary special-character
 * quotas while blocking short, blank, or trivially compromised inputs.
 */
export function validateStaffPasswordStrength(
  rawPassword: string,
  options?: {
    readonly minLength?: number;
    readonly maxLength?: number;
    readonly forbiddenFragments?: ReadonlyArray<string>;
  },
): PasswordValidationResult {
  const minLength = Math.max(10, Math.min(options?.minLength ?? 12, 64));
  const maxLength = Math.max(minLength, options?.maxLength ?? 128);

  if (rawPassword.length < minLength) {
    return { valid: false, reasonCode: 'TOO_SHORT' };
  }
  if (rawPassword.length > maxLength) {
    return { valid: false, reasonCode: 'TOO_LONG' };
  }

  const normalizedLower = rawPassword.toLowerCase().replace(/[\s_-]+/g, '');
  if (
    COMMON_COMPROMISED_PASSWORD_SET.has(normalizedLower) ||
    /^(.)\1+$/.test(normalizedLower)
  ) {
    return { valid: false, reasonCode: 'COMMON_COMPROMISED' };
  }

  for (const fragment of options?.forbiddenFragments ?? []) {
    const cleaned = fragment.trim().toLowerCase();
    if (cleaned.length >= 4 && rawPassword.toLowerCase().includes(cleaned)) {
      return { valid: false, reasonCode: 'MATCHES_IDENTIFIER' };
    }
  }

  return { valid: true };
}

async function derivePbkdf2Bits(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );

  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    DERIVED_KEY_BITS,
  );

  return new Uint8Array(derived);
}

export async function hashStaffPassword(
  rawPassword: string,
  iterations: number = DEFAULT_PBKDF2_ITERATIONS,
): Promise<{
  readonly encodedHash: string;
  readonly algorithm: string;
  readonly iterations: number;
}> {
  const boundedIterations = Math.max(10_000, Math.min(iterations, 100_000));
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);

  const digest = await derivePbkdf2Bits(rawPassword, salt, boundedIterations);
  const encodedHash = `${PBKDF2_PREFIX}$${SUPPORTED_HASH_VERSION}$i=${boundedIterations}$${encodeBase64Url(salt)}$${encodeBase64Url(digest)}`;

  return {
    encodedHash,
    algorithm: PBKDF2_PREFIX,
    iterations: boundedIterations,
  };
}

export interface ParsedPbkdf2Hash {
  readonly algorithm: string;
  readonly iterations: number;
  readonly salt: Uint8Array;
  readonly digest: Uint8Array;
}

export function parseStoredPasswordHash(encoded: string): ParsedPbkdf2Hash | null {
  const parts = encoded.split('$');
  if (parts.length !== 5) {
    return null;
  }
  const [alg, version, iterPart, saltB64, hashB64] = parts;
  if (
    alg !== PBKDF2_PREFIX ||
    version !== SUPPORTED_HASH_VERSION ||
    !iterPart?.startsWith('i=') ||
    !saltB64 ||
    !hashB64
  ) {
    return null;
  }

  const iterations = Number(iterPart.slice(2));
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 500_000) {
    return null;
  }

  const salt = decodeBase64Url(saltB64);
  const digest = decodeBase64Url(hashB64);
  if (!salt || !digest || salt.length < 16 || digest.length !== DERIVED_KEY_BITS / 8) {
    return null;
  }

  return { algorithm: alg, iterations, salt, digest };
}

export async function verifyStaffPassword(
  rawPassword: string,
  storedEncodedHash: string,
  targetIterations: number = DEFAULT_PBKDF2_ITERATIONS,
): Promise<{
  readonly verified: boolean;
  readonly needsUpgrade: boolean;
}> {
  const parsed = parseStoredPasswordHash(storedEncodedHash);
  if (!parsed) {
    // Burn comparable PBKDF2 work even on malformed dummy hashes
    const dummySalt = new Uint8Array(SALT_BYTES);
    await derivePbkdf2Bits(rawPassword, dummySalt, Math.min(targetIterations, 100_000));
    return { verified: false, needsUpgrade: false };
  }

  const candidate = await derivePbkdf2Bits(rawPassword, parsed.salt, parsed.iterations);
  const verified = constantTimeEqualBytes(candidate, parsed.digest);
  const needsUpgrade = verified && parsed.iterations < Math.min(targetIterations, 100_000);

  return { verified, needsUpgrade };
}

/**
 * Generates an inert benchmark work factor dummy hash at module scope without storing real credentials,
 * used on unknown login identifiers to mitigate obvious timing side channels.
 */
export async function burnDummyPasswordVerificationWork(
  rawPassword: string,
  iterations: number = DEFAULT_PBKDF2_ITERATIONS,
): Promise<void> {
  const fixedDummySalt = new TextEncoder().encode('eh-dummy-salt-01');
  await derivePbkdf2Bits(rawPassword, fixedDummySalt, Math.min(iterations, 100_000));
}
