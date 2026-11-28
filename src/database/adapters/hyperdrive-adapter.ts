import 'server-only';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '@/database/schema';
import type { HyperdriveBindingLike, ManagedDatabaseHandle } from './types';

export interface HyperdriveAdapterOptions {
  readonly binding: HyperdriveBindingLike;
  readonly connectionTimeoutMs: number;
  readonly queryTimeoutMs: number;
}

/**
 * Isolated Cloudflare Workers + Hyperdrive PostgreSQL adapter.
 * Creates a bounded request-scoped pool against Hyperdrive's local proxy string
 * (`max: 1`) so cross-request socket reuse bugs inside Worker isolates are avoided.
 */
export function createHyperdriveAdapter(
  options: HyperdriveAdapterOptions,
): ManagedDatabaseHandle {
  const pool = new Pool({
    connectionString: options.binding.connectionString,
    max: 1,
    connectionTimeoutMillis: options.connectionTimeoutMs,
    statement_timeout: options.queryTimeoutMs,
    application_name: 'elite-hospital-worker',
  });

  const db = drizzle(pool, { schema });

  return {
    db,
    runtimeKind: 'cloudflare-hyperdrive',
    close: async () => {
      await pool.end();
    },
  };
}
