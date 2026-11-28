import 'server-only';
import { sql } from 'drizzle-orm';
import { getServerEnv } from '@/config/env';
import { withRequestDatabase } from '@/database/client';

export interface RestrictedReadinessReport {
  readonly ready: boolean;
  readonly databaseConfigured: boolean;
  readonly databaseReachable: boolean;
  readonly appointmentFeatureGateClosedByDefault: boolean;
  readonly checkedAtIso: string;
}

/**
 * Restricted internal/admin readiness check that validates server env schema
 * and runs a minimal parameterized `SELECT 1` probe without ever exposing DB URLs,
 * credentials, hostnames, stack traces, or schema names.
 */
export async function checkRestrictedSystemReadiness(): Promise<RestrictedReadinessReport> {
  const checkedAtIso = new Date().toISOString();
  let databaseConfigured = false;
  let appointmentFeatureGateClosedByDefault = true;

  try {
    const env = getServerEnv();
    databaseConfigured = Boolean(env.DATABASE_URL);
    appointmentFeatureGateClosedByDefault = !env.ENABLE_APPOINTMENT_REQUESTS;
  } catch {
    return {
      ready: false,
      databaseConfigured: false,
      databaseReachable: false,
      appointmentFeatureGateClosedByDefault: true,
      checkedAtIso,
    };
  }

  if (!databaseConfigured) {
    return {
      ready: false,
      databaseConfigured: false,
      databaseReachable: false,
      appointmentFeatureGateClosedByDefault,
      checkedAtIso,
    };
  }

  try {
    await withRequestDatabase(async (db) => {
      await db.execute(sql`SELECT 1`);
    });
    return {
      ready: true,
      databaseConfigured: true,
      databaseReachable: true,
      appointmentFeatureGateClosedByDefault,
      checkedAtIso,
    };
  } catch {
    return {
      ready: false,
      databaseConfigured: true,
      databaseReachable: false,
      appointmentFeatureGateClosedByDefault,
      checkedAtIso,
    };
  }
}
