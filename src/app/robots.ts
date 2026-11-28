import type { MetadataRoute } from 'next';
import { getPublicEnv } from '@/config/env';

export default function robots(): MetadataRoute.Robots {
  const { NEXT_PUBLIC_APP_ENV, NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');

  if (NEXT_PUBLIC_APP_ENV !== 'production' || !baseUrl) {
    return {
      rules: [
        {
          userAgent: '*',
          disallow: ['/'],
        },
      ],
    };
  }

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/'],
        disallow: [
          '/admin',
          '/admin/',
          '/appointments/status',
          '/appointments/track',
          '/api/',
          '/dev/',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
