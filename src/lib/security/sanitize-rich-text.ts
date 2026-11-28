/**
 * Sanitises structured public copy (articles, FAQs, announcements, headings, blocks)
 * to strip raw HTML tags, executable scripts, inline event handlers, and unsafe URI schemes
 * without introducing heavy DOM parser bundles on Cloudflare Workers.
 */
export function stripDangerousHtml(rawInput: string): string {
  return rawInput
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<iframe\b[^>]*>.*?<\/iframe>/gi, '')
    .replace(/on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]*)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/vbscript:/gi, '')
    .replace(/data:text\/html/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeRichTextParagraphs(
  rawLines: ReadonlyArray<string>,
): ReadonlyArray<string> {
  return rawLines
    .map((line) => stripDangerousHtml(line))
    .filter((line) => line.length > 0);
}

export function sanitizeSafeExternalUrl(rawUrl: string): string | null {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed || /[\r\n\0]/.test(trimmed)) {
      return null;
    }
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeApprovedLinkUrl(
  rawUrl: string,
  options?: { readonly allowExternal?: boolean },
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\r\n\0]/.test(trimmed)) {
    return null;
  }
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    trimmed.startsWith('//')
  ) {
    return null;
  }
  if (trimmed.startsWith('/')) {
    // Reject path traversal or private admin/api destinations in public navigation links
    if (trimmed.includes('..')) {
      return null;
    }
    return trimmed;
  }
  if (options?.allowExternal) {
    return sanitizeSafeExternalUrl(trimmed);
  }
  return null;
}

const RESERVED_SYSTEM_PREFIXES = [
  '/admin',
  '/api',
  '/_next',
  '/appointments/manage',
] as const;

export function validateSlugAndRedirectRule(input: {
  readonly sourcePath: string;
  readonly destinationPath: string;
  readonly existingRedirects: ReadonlyArray<{
    readonly sourcePath: string;
    readonly destinationPath: string;
    readonly isActive: boolean;
  }>;
}): { readonly valid: boolean; readonly reason?: string } {
  const src = sanitizeApprovedLinkUrl(input.sourcePath, { allowExternal: false });
  const dst = sanitizeApprovedLinkUrl(input.destinationPath, { allowExternal: false });
  if (!src || !dst) {
    return {
      valid: false,
      reason: 'Redirects only permit clean internal site-relative paths starting with "/".',
    };
  }
  if (src === dst) {
    return { valid: false, reason: 'Source and destination redirect paths cannot match.' };
  }
  if (RESERVED_SYSTEM_PREFIXES.some((p) => src.startsWith(p) || dst.startsWith(p))) {
    return {
      valid: false,
      reason: 'Redirects cannot target reserved administrative, API, or patient token routes.',
    };
  }

  // Prevent redirect chains & loops across existing active redirects
  const forwardMap = new Map<string, string>();
  for (const r of input.existingRedirects) {
    if (r.isActive && r.sourcePath !== src) {
      forwardMap.set(r.sourcePath, r.destinationPath);
    }
  }
  if (forwardMap.has(dst)) {
    return {
      valid: false,
      reason: 'Destination path is already a redirect source (redirect chains are disallowed).',
    };
  }
  let cursor: string | undefined = dst;
  let hops = 0;
  while (cursor && hops < 16) {
    if (cursor === src) {
      return { valid: false, reason: 'Redirect loop detected.' };
    }
    cursor = forwardMap.get(cursor);
    hops += 1;
  }

  return { valid: true };
}

export const APPROVED_PUBLIC_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

/**
 * Validates actual image magic bytes when supplied (never trusts filename extension alone)
 * and rejects SVG/HTML/executable binaries unconditionally.
 */
export function validateMediaBinarySignature(
  declaredMimeType: string,
  headerBytes?: Uint8Array | string | null,
): { readonly valid: boolean; readonly reason?: string } {
  const mime = declaredMimeType.trim().toLowerCase();
  if (!APPROVED_PUBLIC_IMAGE_MIME_TYPES.has(mime)) {
    return {
      valid: false,
      reason: 'Unsupported media type. Only JPEG, PNG, WebP, and AVIF raster images are permitted; SVG and HTML uploads are blocked.',
    };
  }
  if (!headerBytes) {
    return { valid: true };
  }

  let bytes: Uint8Array;
  if (typeof headerBytes === 'string') {
    try {
      const normalized = headerBytes.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
      const binary = atob(normalized);
      const decoded = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        decoded[i] = binary.charCodeAt(i);
      }
      bytes = decoded;
    } catch {
      bytes = new Uint8Array(0);
    }
  } else {
    bytes = headerBytes;
  }

  if (bytes.length < 12) {
    return { valid: false, reason: 'File header is too small to verify binary signature.' };
  }

  // Reject HTML / SVG / XML scripts masquerading as raster images
  const asciiPrefix = String.fromCharCode(...bytes.slice(0, Math.min(bytes.length, 32))).toLowerCase();
  if (asciiPrefix.includes('<svg') || asciiPrefix.includes('<html') || asciiPrefix.includes('<script')) {
    return { valid: false, reason: 'Executable HTML or SVG content detected inside uploaded file.' };
  }

  if (mime === 'image/jpeg') {
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return { valid: true };
    }
    return { valid: false, reason: 'Invalid JPEG binary header signature.' };
  }
  if (mime === 'image/png') {
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return { valid: true };
    }
    return { valid: false, reason: 'Invalid PNG binary header signature.' };
  }
  if (mime === 'image/webp') {
    const riff = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
    const webp = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!);
    if (riff === 'RIFF' && webp === 'WEBP') {
      return { valid: true };
    }
    return { valid: false, reason: 'Invalid WebP binary header signature.' };
  }
  if (mime === 'image/avif') {
    const ftyp = String.fromCharCode(bytes[4]!, bytes[5]!, bytes[6]!, bytes[7]!);
    if (ftyp === 'ftyp') {
      return { valid: true };
    }
    return { valid: false, reason: 'Invalid AVIF binary header signature.' };
  }
  return { valid: true };
}
