import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type * as schema from '@/database/schema';

export type DrizzleSchema = typeof schema;
export type DatabaseClient = NodePgDatabase<DrizzleSchema>;

export interface HyperdriveBindingLike {
  readonly connectionString: string;
}

export interface DatabaseAdapterConfig {
  readonly connectionString: string;
  readonly maxConnections: number;
  readonly connectionTimeoutMs: number;
  readonly queryTimeoutMs: number;
  readonly applicationName?: string;
}

export interface ManagedDatabaseHandle {
  readonly db: DatabaseClient;
  readonly runtimeKind: 'node-pg' | 'cloudflare-hyperdrive';
  close(): Promise<void>;
}
