import 'server-only';
import { getServerEnv } from '@/config/env';

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/avif',
  'image/webp',
  'image/jpeg',
  'image/png',
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export interface MediaUploadDescriptor {
  objectKey: string;
  contentType: AllowedImageMimeType;
  byteLength: number;
}

export interface MediaStorageContract {
  validateUploadDescriptor(descriptor: MediaUploadDescriptor): void;
  buildPublicAssetUrl(objectKey: string): string | null;
}

const MAX_MEDIA_BYTES = 8 * 1024 * 1024; // 8 MB ceiling for verified high-res photos

/**
 * Cloudflare R2-compatible storage contract for verified hospital media assets.
 * Enforces strict MIME allowlists and size bounds prior to signed upload issuance.
 */
export class CloudflareR2StorageProvider implements MediaStorageContract {
  validateUploadDescriptor(descriptor: MediaUploadDescriptor): void {
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(descriptor.contentType)) {
      throw new Error('Unsupported media MIME type.');
    }
    if (descriptor.byteLength <= 0 || descriptor.byteLength > MAX_MEDIA_BYTES) {
      throw new Error('Media asset exceeds the 8 MB upload ceiling.');
    }
    if (descriptor.objectKey.includes('..') || descriptor.objectKey.startsWith('/')) {
      throw new Error('Invalid R2 object key path.');
    }
  }

  buildPublicAssetUrl(objectKey: string): string | null {
    const env = getServerEnv();
    if (!env.R2_PUBLIC_MEDIA_BASE_URL) {
      return null;
    }
    const base = env.R2_PUBLIC_MEDIA_BASE_URL.replace(/\/$/, '');
    return `${base}/${objectKey.replace(/^\//, '')}`;
  }
}
