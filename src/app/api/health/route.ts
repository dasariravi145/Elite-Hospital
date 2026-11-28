import { NextResponse } from 'next/server';
import { getPublicEnv } from '@/config/env';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getSecurityHeaders } from '@/config/security';

export const dynamic = 'force-dynamic';

/**
 * Lightweight, privacy-safe liveness probe for runtime smoke checks.
 * Exposes zero secrets, connection strings, provider keys, or internal diagnostics.
 */
export async function GET() {
  const publicEnv = getPublicEnv();
  const headers = new Headers({
    'Cache-Control': 'no-store, private, max-age=0',
  });
  for (const entry of getSecurityHeaders()) {
    headers.set(entry.key, entry.value);
  }

  return NextResponse.json(
    {
      ok: true,
      service: 'elite-hospital-tirupati',
      environment: publicEnv.NEXT_PUBLIC_APP_ENV,
      timezone: HOSPITAL_CONFIG.timezone,
    },
    { status: 200, headers },
  );
}
