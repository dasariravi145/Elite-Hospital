import 'server-only';
import { getServerEnv } from '@/config/env';
import { validateMediaBinarySignature } from '@/lib/security/sanitize-rich-text';

export interface MediaUploadPreparationRequest {
  readonly assetKey: string;
  readonly category: string;
  readonly mimeType: string;
  readonly byteSize: number;
  readonly width: number;
  readonly height: number;
  readonly isPrivateDocument?: boolean;
  readonly sha256Checksum?: string;
  readonly headerBytesBase64?: string | null;
}

export interface MediaResponsiveVariantContract {
  readonly format: 'webp' | 'avif';
  readonly width: number;
  readonly quality: number;
  readonly variantKey: string;
}

export interface MediaUploadPreparationResult {
  readonly storageConfigured: boolean;
  readonly storageProviderStatus: 'configured' | 'storage_unavailable';
  readonly safeObjectKey: string;
  readonly publicUrlPreview: string | null;
  readonly responsiveVariants: ReadonlyArray<MediaResponsiveVariantContract>;
  readonly statusMessage: string;
}

export const MEDIA_STORAGE_LIMITS = {
  maxFileSizeBytes: 5 * 1024 * 1024,
  minWidth: 200,
  minHeight: 200,
  maxWidth: 4000,
  maxHeight: 4000,
} as const;

const MIME_TO_EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

export function isCloudflareR2Configured(): boolean {
  const env = getServerEnv();
  return Boolean(
    env.R2_ACCOUNT_ID?.trim() &&
      env.R2_ACCESS_KEY_ID?.trim() &&
      env.R2_SECRET_ACCESS_KEY?.trim() &&
      env.R2_BUCKET_NAME?.trim(),
  );
}

export function buildSafeMediaObjectKey(input: {
  readonly category: string;
  readonly assetKey: string;
  readonly mimeType: string;
  readonly isPrivateDocument?: boolean;
}): string {
  const safeCat = input.category
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 48);
  const safeSlug = input.assetKey
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .slice(0, 64);
  const ext = MIME_TO_EXTENSION[input.mimeType.toLowerCase()] ?? 'bin';
  const visibilityPrefix = input.isPrivateDocument ? 'private-governance' : 'public-cms';
  return `${visibilityPrefix}/${safeCat}/${safeSlug}.${ext}`;
}

export function buildResponsiveMediaVariantsContract(
  objectKey: string,
  originalWidth: number,
): ReadonlyArray<MediaResponsiveVariantContract> {
  const widths = [480, 960, 1440].filter((w) => w <= Math.max(480, originalWidth));
  const base = objectKey.replace(/\.[^.]+$/, '');
  const variants: MediaResponsiveVariantContract[] = [];
  for (const width of widths) {
    variants.push({
      format: 'webp',
      width,
      quality: 82,
      variantKey: `${base}.w${width}.webp`,
    });
    variants.push({
      format: 'avif',
      width,
      quality: 72,
      variantKey: `${base}.w${width}.avif`,
    });
  }
  return variants;
}

/**
 * Prepares a safe Cloudflare R2 media object key & upload contract without invoking external
 * network provisioning or CLI tools. When R2 credentials are absent, returns honest
 * `storage_unavailable` metadata mode so metadata governance works cleanly without silent fakes.
 */
export function prepareR2MediaUploadContract(
  req: MediaUploadPreparationRequest,
): MediaUploadPreparationResult {
  const sigCheck = validateMediaBinarySignature(req.mimeType, req.headerBytesBase64);
  if (!sigCheck.valid) {
    throw new Error(sigCheck.reason ?? 'Invalid image binary signature.');
  }

  if (req.byteSize <= 0 || req.byteSize > MEDIA_STORAGE_LIMITS.maxFileSizeBytes) {
    throw new Error('Media size must be between 1 byte and 5 MB.');
  }
  if (
    req.width < MEDIA_STORAGE_LIMITS.minWidth ||
    req.height < MEDIA_STORAGE_LIMITS.minHeight ||
    req.width > MEDIA_STORAGE_LIMITS.maxWidth ||
    req.height > MEDIA_STORAGE_LIMITS.maxHeight
  ) {
    throw new Error('Image dimensions must fall within 200px to 4000px.');
  }

  const env = getServerEnv();
  const configured = isCloudflareR2Configured();
  const safeObjectKey = buildSafeMediaObjectKey({
    category: req.category,
    assetKey: req.assetKey,
    mimeType: req.mimeType,
    isPrivateDocument: req.isPrivateDocument,
  });

  return {
    storageConfigured: configured,
    storageProviderStatus: configured ? 'configured' : 'storage_unavailable',
    safeObjectKey,
    publicUrlPreview:
      configured && !req.isPrivateDocument && env.R2_PUBLIC_MEDIA_BASE_URL
        ? `${env.R2_PUBLIC_MEDIA_BASE_URL.replace(/\/$/, '')}/${safeObjectKey}`
        : null,
    responsiveVariants: buildResponsiveMediaVariantsContract(safeObjectKey, req.width),
    statusMessage: configured
      ? `Ready for Cloudflare R2 bucket "${env.R2_BUCKET_NAME}".`
      : 'Cloudflare R2 bucket credentials are not provisioned; persisted metadata contract only.',
  };
}
