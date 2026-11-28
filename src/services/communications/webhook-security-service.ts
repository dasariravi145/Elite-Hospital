import { DomainError } from '@/domain/errors';
import type { CommunicationRepository } from '@/repositories/communication-interfaces';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function constantTimeEqualStrings(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) {
    diff |= ab[i]! ^ bb[i]!;
  }
  return diff === 0;
}

async function importHmacKey(secretBytes: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    secretBytes.buffer.slice(
      secretBytes.byteOffset,
      secretBytes.byteOffset + secretBytes.byteLength,
    ) as ArrayBuffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function computeHmacSha256Hex(
  secret: string,
  payload: string,
): Promise<string> {
  const enc = new TextEncoder();
  const key = await importHmacKey(enc.encode(secret));
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return bytesToHex(new Uint8Array(sig));
}

export async function signInternalWebhookPayload(input: {
  readonly secret: string;
  readonly rawBody: string;
  readonly now?: Date;
  readonly nonce?: string;
  readonly correlationId: string;
}): Promise<{
  readonly headers: {
    readonly 'x-eh-signature': string;
    readonly 'x-eh-timestamp': string;
    readonly 'x-eh-nonce': string;
    readonly 'x-eh-correlation-id': string;
  };
  readonly timestampSeconds: number;
  readonly nonce: string;
}> {
  const now = input.now ?? new Date();
  const timestampSeconds = Math.floor(now.getTime() / 1000);
  const nonce = input.nonce ?? crypto.randomUUID();
  const signingInput = `${timestampSeconds}.${nonce}.${input.rawBody}`;
  const hex = await computeHmacSha256Hex(input.secret, signingInput);

  return {
    headers: {
      'x-eh-signature': `sha256=${hex}`,
      'x-eh-timestamp': String(timestampSeconds),
      'x-eh-nonce': nonce,
      'x-eh-correlation-id': input.correlationId,
    },
    timestampSeconds,
    nonce,
  };
}

export async function verifyHmacSignedWebhookRequest(input: {
  readonly secret: string | undefined;
  readonly signatureHeader: string | null;
  readonly timestampHeader: string | null;
  readonly nonceHeader: string | null;
  readonly rawBody: string;
  readonly source: string;
  readonly communicationRepo: CommunicationRepository;
  readonly correlationId: string;
  readonly now?: Date;
  readonly maxSkewSeconds?: number;
}): Promise<{ readonly verified: true; readonly timestampSeconds: number; readonly nonce: string }> {
  const now = input.now ?? new Date();
  const maxSkewSeconds = input.maxSkewSeconds ?? 300;

  if (!input.secret || input.secret.length < 16) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Webhook signing secret is not configured.',
    });
  }

  if (!input.signatureHeader || !input.timestampHeader || !input.nonceHeader) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Missing required webhook HMAC signature headers.',
    });
  }

  const parsedTs = Number(input.timestampHeader.trim());
  if (!Number.isInteger(parsedTs) || parsedTs <= 0) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Invalid webhook timestamp header.',
    });
  }

  const nowSeconds = Math.floor(now.getTime() / 1000);
  if (Math.abs(nowSeconds - parsedTs) > maxSkewSeconds) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Webhook request timestamp outside replay protection window.',
    });
  }

  const normalizedNonce = input.nonceHeader.trim();
  if (normalizedNonce.length < 8 || normalizedNonce.length > 120) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Invalid webhook nonce header.',
    });
  }

  const signingInput = `${parsedTs}.${normalizedNonce}.${input.rawBody}`;
  const expectedHex = await computeHmacSha256Hex(input.secret, signingInput);
  const providedRaw = input.signatureHeader.trim().toLowerCase();
  const providedHex = providedRaw.startsWith('sha256=')
    ? providedRaw.slice('sha256='.length)
    : providedRaw;

  if (!constantTimeEqualStrings(expectedHex, providedHex)) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Webhook HMAC signature mismatch.',
    });
  }

  const nonceAccepted = await input.communicationRepo.consumeWebhookNonce(
    `${input.source}:${normalizedNonce}`,
    input.source,
    new Date((nowSeconds + maxSkewSeconds + 60) * 1000),
    now,
  );

  if (!nonceAccepted) {
    throw new DomainError({
      code: 'CONCURRENT_MODIFICATION',
      correlationId: input.correlationId,
      internalMessage: 'Webhook nonce replay detected.',
    });
  }

  return { verified: true, timestampSeconds: parsedTs, nonce: normalizedNonce };
}

export async function verifyCronOrSignedAutomationAuth(input: {
  readonly cronSecretHeader: string | null;
  readonly expectedCronSecret: string | undefined;
  readonly signatureHeader: string | null;
  readonly timestampHeader: string | null;
  readonly nonceHeader: string | null;
  readonly expectedHmacSecret: string | undefined;
  readonly rawBody: string;
  readonly source: string;
  readonly communicationRepo: CommunicationRepository;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<{ readonly authMethod: 'cron_secret' | 'hmac_signature' }> {
  if (input.signatureHeader && input.timestampHeader && input.nonceHeader) {
    await verifyHmacSignedWebhookRequest({
      secret: input.expectedHmacSecret,
      signatureHeader: input.signatureHeader,
      timestampHeader: input.timestampHeader,
      nonceHeader: input.nonceHeader,
      rawBody: input.rawBody,
      source: input.source,
      communicationRepo: input.communicationRepo,
      correlationId: input.correlationId,
      now: input.now,
    });
    return { authMethod: 'hmac_signature' };
  }

  if (
    input.expectedCronSecret &&
    input.expectedCronSecret.length >= 16 &&
    input.cronSecretHeader &&
    constantTimeEqualStrings(input.cronSecretHeader.trim(), input.expectedCronSecret)
  ) {
    return { authMethod: 'cron_secret' };
  }

  throw new DomainError({
    code: 'VERIFICATION_REQUIRED',
    correlationId: input.correlationId,
    internalMessage: 'Missing valid automation HMAC signature or internal cron secret.',
  });
}

export async function verifyWhatsAppHubSignature(input: {
  readonly appSecret: string | undefined;
  readonly signatureHeader: string | null;
  readonly rawBody: string;
  readonly correlationId: string;
}): Promise<void> {
  if (!input.appSecret || !input.signatureHeader) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Missing WhatsApp webhook app secret or X-Hub-Signature-256.',
    });
  }

  const provided = input.signatureHeader.trim().toLowerCase();
  if (!provided.startsWith('sha256=')) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Invalid WhatsApp signature format.',
    });
  }

  const expectedHex = await computeHmacSha256Hex(input.appSecret, input.rawBody);
  const providedHex = provided.slice('sha256='.length);
  if (!constantTimeEqualStrings(expectedHex, providedHex)) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'WhatsApp webhook signature mismatch.',
    });
  }
}

export async function verifyResendWebhookSignature(input: {
  readonly signingSecret: string | undefined;
  readonly svixId: string | null;
  readonly svixTimestamp: string | null;
  readonly svixSignature: string | null;
  readonly rawBody: string;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<void> {
  if (!input.signingSecret || !input.svixId || !input.svixTimestamp || !input.svixSignature) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Missing Resend webhook signing headers.',
    });
  }

  const trimmedTs = input.svixTimestamp.trim();
  const ts = /^\d+$/.test(trimmedTs) ? Number(trimmedTs) : Number.NaN;
  const nowSec = Math.floor((input.now ?? new Date()).getTime() / 1000);
  if (!Number.isInteger(ts) || ts <= 0 || Math.abs(nowSec - ts) > 300) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Resend webhook timestamp outside acceptable skew window.',
    });
  }

  let rawKeyBytes: Uint8Array;
  if (input.signingSecret.startsWith('whsec_')) {
    const secretBody = input.signingSecret.slice('whsec_'.length).trim();
    if (!secretBody) {
      throw new DomainError({
        code: 'VERIFICATION_REQUIRED',
        correlationId: input.correlationId,
        internalMessage: 'Invalid Resend webhook signing secret format.',
      });
    }
    try {
      rawKeyBytes = Uint8Array.from(atob(secretBody), (c) => c.charCodeAt(0));
    } catch {
      throw new DomainError({
        code: 'VERIFICATION_REQUIRED',
        correlationId: input.correlationId,
        internalMessage: 'Invalid Resend webhook base64 signing secret.',
      });
    }
  } else {
    rawKeyBytes = new TextEncoder().encode(input.signingSecret);
  }

  const key = await importHmacKey(rawKeyBytes);
  const payload = `${input.svixId}.${trimmedTs}.${input.rawBody}`;
  const sigBuf = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  const expectedBase64 = bytesToBase64(new Uint8Array(sigBuf));

  const signatures = input.svixSignature
    .split(' ')
    .map((entry) => entry.trim())
    .filter(Boolean);

  const matched = signatures.some((sig) => {
    const commaIdx = sig.indexOf(',');
    if (commaIdx <= 0) {
      return false;
    }
    const version = sig.slice(0, commaIdx);
    const value = sig.slice(commaIdx + 1);
    return version === 'v1' && Boolean(value) && constantTimeEqualStrings(value, expectedBase64);
  });

  if (!matched) {
    throw new DomainError({
      code: 'VERIFICATION_REQUIRED',
      correlationId: input.correlationId,
      internalMessage: 'Resend webhook HMAC signature mismatch.',
    });
  }
}
