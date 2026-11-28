import { getPublicEnv } from '@/config/env';

/**
 * Private development design system preview must remain strictly disabled
 * in production environments.
 */
export function isDesignPreviewEnabled(): boolean {
  if (process.env.NODE_ENV === 'production') {
    return false;
  }

  try {
    const publicEnv = getPublicEnv();
    return publicEnv.NEXT_PUBLIC_APP_ENV !== 'production';
  } catch {
    return false;
  }
}
