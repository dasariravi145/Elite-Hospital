import 'server-only';

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Generates an HMAC-SHA256 signature over `${timestampIso}.${rawBody}` using Web Crypto.
 * Compatible with both Node.js and Cloudflare Workers runtimes.
 */
export async function signWebhookPayload(
  secret: string,
  timestampIso: string,
  rawBody: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const message = `${timestampIso}.${rawBody}`;
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(message),
  );

  return `v1=${toHex(signature)}`;
}

/**
 * Verifies an incoming `v1=<hex>` webhook signature in constant time.
 */
export async function verifyWebhookSignature(
  secret: string,
  timestampIso: string,
  rawBody: string,
  signatureHeader: string,
): Promise<boolean> {
  if (!signatureHeader.startsWith('v1=')) {
    return false;
  }

  const providedBytes = fromHex(signatureHeader.slice(3));
  if (!providedBytes) {
    return false;
  }

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );

  const messageBytes = new TextEncoder().encode(`${timestampIso}.${rawBody}`);
  return crypto.subtle.verify(
    'HMAC',
    key,
    providedBytes as BufferSource,
    messageBytes as BufferSource,
  );
}

export function buildIdempotencyKey(
  eventType: string,
  entityId: string,
  versionTag: string,
): string {
  return `${eventType}:${entityId}:${versionTag}`;
}
