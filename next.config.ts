import type { NextConfig } from 'next';
import { getSecurityHeaders } from './src/config/security';

function resolveOptionalR2RemotePattern() {
  const rawBase = process.env.R2_PUBLIC_MEDIA_BASE_URL;
  if (!rawBase) {
    return [];
  }
  try {
    const parsed = new URL(rawBase);
    if (parsed.protocol !== 'https:') {
      return [];
    }
    return [
      {
        protocol: 'https' as const,
        hostname: parsed.hostname,
      },
    ];
  } catch {
    return [];
  }
}

const isProductionIndexable =
  process.env.NEXT_PUBLIC_APP_ENV === 'production' &&
  Boolean(process.env.NEXT_PUBLIC_SITE_URL);

const isHttpsProduction =
  process.env.NODE_ENV === 'production' &&
  (process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https://') ?? false);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  outputFileTracingExcludes: {
    '*': [
      'node_modules/sharp/**',
      'node_modules/@img/**',
      'node_modules/next/dist/compiled/next-devtools/**',
      'node_modules/next/dist/server/capsize-font-metrics.json',
      'node_modules/next/dist/compiled/@next/font/dist/google/font-data.json',
    ],
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [360, 640, 768, 1024, 1280, 1536],
    imageSizes: [64, 128, 256, 384],
    unoptimized: process.env.NEXT_IMAGE_UNOPTIMIZED === 'true',
    localPatterns: [
      { pathname: '/images/**' },
      { pathname: '/brand/**' },
    ],
    remotePatterns: resolveOptionalR2RemotePattern(),
  },
  async redirects() {
    return [
      {
        source: '/appointments/track',
        destination: '/appointments/status',
        permanent: true,
      },
      {
        source: '/doctors/directory',
        destination: '/doctors',
        permanent: true,
      },
      {
        source: '/contact-us',
        destination: '/contact',
        permanent: true,
      },
    ];
  },
  async headers() {
    const securityHeaders = getSecurityHeaders({
      isHttpsProduction,
      allowTurnstile: process.env.ENABLE_TURNSTILE_CHALLENGE === 'true',
    });

    return [
      {
        source: '/(.*)',
        headers: [
          ...securityHeaders,
          ...(!isProductionIndexable
            ? [
                {
                  key: 'X-Robots-Tag',
                  value: 'noindex, nofollow, noarchive',
                },
              ]
            : []),
        ],
      },
      {
        source: '/admin/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow, noarchive',
          },
          {
            key: 'Cache-Control',
            value: 'no-store, private, max-age=0',
          },
        ],
      },
      {
        source: '/appointments/status',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow, noarchive',
          },
          {
            key: 'Cache-Control',
            value: 'no-store, private, max-age=0',
          },
        ],
      },
      {
        source: '/api/:path*',
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow, noarchive',
          },
          {
            key: 'Cache-Control',
            value: 'no-store, private, max-age=0',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
