import 'server-only';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '@/database/schema';
import type { DatabaseAdapterConfig, ManagedDatabaseHandle } from './types';

function shouldEnableSsl(connectionString: string): boolean {
  if (
    connectionString.includes('localhost') ||
    connectionString.includes('127.0.0.1') ||
    connectionString.includes('sslmode=disable')
  ) {
    return false;
  }
  return process.env.NODE_ENV === 'production' || connectionString.includes('sslmode=require');
}

/**
 * Creates a standard Node.js pg.Pool Drizzle client.
 * Isolated from edge/Workers adapters so environment assumptions remain explicit.
 */
export function createNodePgAdapter(config: DatabaseAdapterConfig): ManagedDatabaseHandle {
  const pool = new Pool({
    connectionString: config.connectionString,
    max: config.maxConnections,
    connectionTimeoutMillis: config.connectionTimeoutMs,
    statement_timeout: config.queryTimeoutMs,
    idleTimeoutMillis: 30_000,
    application_name: config.applicationName ?? 'elite-hospital-web',
    ...(shouldEnableSsl(config.connectionString) ? { ssl: { rejectUnauthorized: true } } : {}),
  });

  const db = drizzle(pool, { schema });

  return {
    db,
    runtimeKind: 'node-pg',
    close: async () => {
      await pool.end();
    },
  };
}
