import 'server-only';
import { getServerEnv } from '@/config/env';
import { DomainError } from '@/domain/errors';
import { createHyperdriveAdapter } from './adapters/hyperdrive-adapter';
import { createNodePgAdapter } from './adapters/node-pg-adapter';
import type {
  DatabaseClient,
  HyperdriveBindingLike,
  ManagedDatabaseHandle,
} from './adapters/types';

export type { DatabaseClient, HyperdriveBindingLike, ManagedDatabaseHandle };

let cachedNodeHandle: ManagedDatabaseHandle | null = null;

/**
 * Lazily returns the Node.js runtime database client without opening connections at import
 * or during Next.js static rendering when unused.
 */
export function getDatabaseClient(): DatabaseClient {
  if (cachedNodeHandle) {
    return cachedNodeHandle.db;
  }

  const env = getServerEnv();
  if (!env.DATABASE_URL) {
    throw new DomainError({
      code: 'DATABASE_UNAVAILABLE',
      internalMessage:
        'DATABASE_URL is not configured. Database operations require a verified PostgreSQL connection.',
    });
  }

  cachedNodeHandle = createNodePgAdapter({
    connectionString: env.DATABASE_URL,
    maxConnections: env.DATABASE_POOL_MAX,
    connectionTimeoutMs: env.DATABASE_CONNECTION_TIMEOUT_MS,
    queryTimeoutMs: env.DATABASE_QUERY_TIMEOUT_MS,
  });

  return cachedNodeHandle.db;
}

/**
 * Creates a request-scoped database handle compatible with both Cloudflare Hyperdrive
 * bindings and fallback Node.js environments. Caller is responsible for closing
 * per-request Hyperdrive handles via `withRequestDatabase`.
 */
export function createRequestDatabaseHandle(options?: {
  hyperdrive?: HyperdriveBindingLike | null;
}): ManagedDatabaseHandle {
  const env = getServerEnv();

  if (options?.hyperdrive?.connectionString) {
    return createHyperdriveAdapter({
      binding: options.hyperdrive,
      connectionTimeoutMs: env.DATABASE_CONNECTION_TIMEOUT_MS,
      queryTimeoutMs: env.DATABASE_QUERY_TIMEOUT_MS,
    });
  }

  const db = getDatabaseClient();
  return {
    db,
    runtimeKind: 'node-pg',
    close: async () => {
      // Pooled singleton remains open across requests on long-lived Node runtimes.
    },
  };
}

export async function withRequestDatabase<T>(
  work: (db: DatabaseClient) => Promise<T>,
  options?: { hyperdrive?: HyperdriveBindingLike | null },
): Promise<T> {
  const handle = createRequestDatabaseHandle(options);
  try {
    return await work(handle.db);
  } finally {
    if (handle.runtimeKind === 'cloudflare-hyperdrive') {
      await handle.close();
    }
  }
}

export async function closeNodeDatabasePool(): Promise<void> {
  if (cachedNodeHandle) {
    await cachedNodeHandle.close();
    cachedNodeHandle = null;
  }
}
