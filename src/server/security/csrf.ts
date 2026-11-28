import 'server-only';
import { getServerEnv } from '@/config/env';

/**
 * Verifies that state-changing requests originate from the configured application origin
 * to defend against cross-site request forgery alongside SameSite cookies.
 */
export function verifySameOriginRequest(request: Request): boolean {
  const origin = request.headers.get('origin');
  let host = request.headers.get('host');
  if (!host) {
    try {
      host = new URL(request.url).host || null;
    } catch {
      host = null;
    }
  }
  const { NEXT_PUBLIC_SITE_URL } = getServerEnv();

  if (!origin) {
    // Allow non-browser server-to-server requests only when explicitly authenticated elsewhere
    return false;
  }

  try {
    const originUrl = new URL(origin);
    if (NEXT_PUBLIC_SITE_URL) {
      const configuredUrl = new URL(NEXT_PUBLIC_SITE_URL);
      if (configuredUrl.protocol === 'https:' && originUrl.protocol !== 'https:') {
        return false;
      }
      if (originUrl.origin === configuredUrl.origin) {
        return true;
      }
    }
    if (host && originUrl.host === host) {
      return originUrl.protocol === 'https:' || originUrl.protocol === 'http:';
    }
    return false;
  } catch {
    return false;
  }
}

export async function signCsrfToken(sessionBinding: string): Promise<string> {
  const { CSRF_SECRET } = getServerEnv();
  if (!CSRF_SECRET) {
    throw new Error('CSRF_SECRET is not configured.');
  }

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(CSRF_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const nonce = crypto.randomUUID();
  const payload = `${nonce}.${sessionBinding}`;
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payload),
  );
  const sigHex = Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return `${nonce}.${sigHex}`;
}
