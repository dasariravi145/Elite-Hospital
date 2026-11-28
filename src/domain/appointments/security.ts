import 'server-only';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Generates a 256-bit cryptographically random opaque bearer token for future
 * verified patient status verification links. Never persisted in plaintext.
 */
export function generateOpaqueAccessToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

/**
 * Computes an irreversible SHA-256 hex digest using Web Crypto (`crypto.subtle`).
 * Compatible with Cloudflare Workers and Node.js runtimes.
 */
export async function hashOpaqueToken(rawToken: string): Promise<string> {
  const encoded = new TextEncoder().encode(rawToken);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return toHex(new Uint8Array(digest));
}

/**
 * Produces a deterministic canonical SHA-256 request fingerprint for idempotency conflict checks
 * without persisting sensitive request text verbatim inside the idempotency table.
 */
export async function computeIdempotencyRequestFingerprint(
  payload: Record<string, string | number | boolean | null | undefined>,
): Promise<string> {
  const sortedKeys = Object.keys(payload).sort();
  const canonicalObject: Record<string, unknown> = {};
  for (const key of sortedKeys) {
    canonicalObject[key] = payload[key] ?? null;
  }
  const encoded = new TextEncoder().encode(JSON.stringify(canonicalObject));
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return toHex(new Uint8Array(digest));
}

export interface FieldEncryptionProvider {
  readonly keyId: string;
  readonly isOperational: boolean;
  encrypt(plaintext: string): Promise<string>;
  decrypt(ciphertextEnvelope: string): Promise<string>;
}

/**
 * Standard AES-GCM envelope adapter prepared for future KMS-backed column encryption.
 * Never embeds keys in source code and never claims active DB encryption before verification.
 */
export function createAesGcmFieldEncryptor(
  keyId: string | undefined,
  rawKeyBytes32: Uint8Array | null,
): FieldEncryptionProvider {
  if (!keyId || !rawKeyBytes32 || rawKeyBytes32.length !== 32) {
    return {
      keyId: keyId ?? 'unconfigured',
      isOperational: false,
      async encrypt() {
        throw new Error('Field-level encryption key is not provisioned or verified.');
      },
      async decrypt() {
        throw new Error('Field-level encryption key is not provisioned or verified.');
      },
    };
  }

  return {
    keyId,
    isOperational: true,
    async encrypt(plaintext: string) {
      const iv = new Uint8Array(12);
      crypto.getRandomValues(iv);
      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        rawKeyBytes32 as BufferSource,
        'AES-GCM',
        false,
        ['encrypt'],
      );
      const encrypted = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        cryptoKey,
        new TextEncoder().encode(plaintext),
      );
      return `v1:${keyId}:${toBase64Url(iv)}:${toBase64Url(new Uint8Array(encrypted))}`;
    },
    async decrypt(envelope: string) {
      const parts = envelope.split(':');
      if (parts.length !== 4 || parts[0] !== 'v1' || !parts[2] || !parts[3]) {
        throw new Error('Malformed encrypted field envelope.');
      }
      const decodeB64 = (val: string) => {
        const padded = val.replace(/-/g, '+').replace(/_/g, '/');
        const bin = atob(padded);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) {
          out[i] = bin.charCodeAt(i);
        }
        return out;
      };
      const iv = decodeB64(parts[2]);
      const ciphertext = decodeB64(parts[3]);
      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        rawKeyBytes32 as BufferSource,
        'AES-GCM',
        false,
        ['decrypt'],
      );
      const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        cryptoKey,
        ciphertext,
      );
      return new TextDecoder().decode(decrypted);
    },
  };
}

export interface DataRetentionPolicyConfig {
  /** Automated background cleanup remains off until formal legal + management approval. */
  readonly autoDeletionEnabled: false;
  readonly requiresLegalAndManagementSignOff: true;
  readonly configuredPeriodsDays: {
    readonly expiredAccessTokensCleanupAfterDays: number | null;
    readonly expiredIdempotencyKeysCleanupAfterDays: number | null;
    readonly completedOutboxArchiveAfterDays: number | null;
    readonly appointmentsRetentionDays: number | null;
    readonly enquiriesRetentionDays: number | null;
    readonly auditEventsRetentionDays: number | null;
  };
}

/** Retention rules keep statutory durations unset/null until verified by hospital legal counsel. */
export const DEFAULT_RETENTION_POLICY: DataRetentionPolicyConfig = {
  autoDeletionEnabled: false,
  requiresLegalAndManagementSignOff: true,
  configuredPeriodsDays: {
    expiredAccessTokensCleanupAfterDays: null,
    expiredIdempotencyKeysCleanupAfterDays: null,
    completedOutboxArchiveAfterDays: null,
    appointmentsRetentionDays: null,
    enquiriesRetentionDays: null,
    auditEventsRetentionDays: null,
  },
};
