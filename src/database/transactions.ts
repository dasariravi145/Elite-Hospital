import 'server-only';
import type { DatabaseClient } from '@/database/client';
import { DomainError, isDomainError } from '@/domain/errors';

export type TransactionIsolationLevel =
  | 'read committed'
  | 'repeatable read'
  | 'serializable';

export type DatabaseTransactionClient = Parameters<
  Parameters<DatabaseClient['transaction']>[0]
>[0];

export interface TransactionExecutionOptions {
  readonly isolationLevel?: TransactionIsolationLevel;
  readonly correlationId: string;
  /**
   * Transient serialization/deadlock retries are ONLY allowed for operations explicitly
   * proven idempotent or using idempotency keys.
   */
  readonly isIdempotent?: boolean;
  readonly maxTransientAttempts?: number;
}

const TRANSIENT_SQLSTATES = new Set(['40001', '40P01']);

function extractPgErrorFields(error: unknown): {
  code?: string;
  constraint?: string;
} {
  if (!error || typeof error !== 'object') {
    return {};
  }
  const candidate = error as {
    code?: unknown;
    constraint?: unknown;
    cause?: unknown;
  };
  if (typeof candidate.code === 'string') {
    return {
      code: candidate.code,
      constraint: typeof candidate.constraint === 'string' ? candidate.constraint : undefined,
    };
  }
  if (candidate.cause && typeof candidate.cause === 'object') {
    const inner = candidate.cause as { code?: unknown; constraint?: unknown };
    return {
      code: typeof inner.code === 'string' ? inner.code : undefined,
      constraint: typeof inner.constraint === 'string' ? inner.constraint : undefined,
    };
  }
  return {};
}

export function isTransientPgError(error: unknown): boolean {
  const { code } = extractPgErrorFields(error);
  return Boolean(code && TRANSIENT_SQLSTATES.has(code));
}

/**
 * Maps low-level PostgreSQL SQLSTATE codes into structured DomainErrors without leaking
 * SQL statements, column names, or database credentials.
 */
export function translateDatabaseError(
  error: unknown,
  correlationId: string,
): DomainError {
  if (isDomainError(error)) {
    return error;
  }

  const { code, constraint } = extractPgErrorFields(error);

  if (code === '23P01') {
    return new DomainError({
      code: 'APPOINTMENT_CAPACITY_EXCEEDED',
      correlationId,
      internalMessage: `Exclusion constraint violation (${constraint ?? 'schedule_overlap'}).`,
      cause: error,
    });
  }

  if (code === '23505') {
    if (constraint?.includes('idempotency')) {
      return new DomainError({
        code: 'IDEMPOTENCY_CONFLICT',
        correlationId,
        internalMessage: `Unique idempotency constraint conflict (${constraint}).`,
        cause: error,
      });
    }
    if (constraint?.includes('allocation') || constraint?.includes('slot')) {
      return new DomainError({
        code: 'APPOINTMENT_CAPACITY_EXCEEDED',
        correlationId,
        internalMessage: `Allocation unique constraint conflict (${constraint}).`,
        cause: error,
      });
    }
    return new DomainError({
      code: 'CONCURRENT_MODIFICATION',
      correlationId,
      internalMessage: `Unique constraint conflict (${constraint ?? 'unique_key'}).`,
      cause: error,
    });
  }

  if (code === '23503' || code === '23514' || code === '22P02') {
    return new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId,
      internalMessage: `Database integrity constraint failure (${code}).`,
      cause: error,
    });
  }

  if (code === '40001' || code === '40P01') {
    return new DomainError({
      code: 'CONCURRENT_MODIFICATION',
      correlationId,
      internalMessage: `Concurrent database serialization failure (${code}).`,
      cause: error,
    });
  }

  if (code && (code.startsWith('08') || code === '57P03')) {
    return new DomainError({
      code: 'DATABASE_UNAVAILABLE',
      correlationId,
      internalMessage: `Database connection unavailable (${code}).`,
      cause: error,
    });
  }

  return new DomainError({
    code: 'INTERNAL_ERROR',
    correlationId,
    internalMessage: 'Unexpected database transaction failure.',
    cause: error,
  });
}

/**
 * Executes work inside a Drizzle PostgreSQL transaction with automatic rollback on errors,
 * safe domain error mapping, and bounded retry strictly for idempotent serialization conflicts.
 */
export async function runInTransaction<T>(
  db: DatabaseClient,
  options: TransactionExecutionOptions,
  work: (tx: DatabaseTransactionClient) => Promise<T>,
): Promise<T> {
  const maxAttempts =
    options.isIdempotent === true ? Math.max(1, Math.min(options.maxTransientAttempts ?? 3, 5)) : 1;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await db.transaction(
        async (tx) => work(tx),
        options.isolationLevel ? { isolationLevel: options.isolationLevel } : undefined,
      );
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts && options.isIdempotent && isTransientPgError(error)) {
        continue;
      }
      throw translateDatabaseError(error, options.correlationId);
    }
  }

  throw translateDatabaseError(lastError, options.correlationId);
}
