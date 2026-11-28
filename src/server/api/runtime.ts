import 'server-only';
import { getServerEnv } from '@/config/env';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { DomainError } from '@/domain/errors';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import {
  PostgresDistributedRateLimiter,
} from '@/server/security/distributed-rate-limit';
import { InMemoryRateLimiter, type RateLimiter } from '@/server/security/rate-limit';
import {
  type NotificationProviderRegistry,
} from '@/services/notifications/provider-abstraction';
import {
  createCommunicationProviderRegistry,
  createRuntimeVerificationOtpRegistry,
} from '@/services/communications/communication-providers';

export interface ApiFeatureFlagOverrides {
  readonly enableAppointmentRequests?: boolean;
  readonly enablePatientVerification?: boolean;
  readonly enablePatientStatusLookup?: boolean;
  readonly enableSelfServiceCancellation?: boolean;
  readonly enableRescheduleRequests?: boolean;
  readonly enableGeneralEnquiries?: boolean;
  readonly otpHmacSecret?: string;
  readonly staffMfaEncryptionKey?: string;
  readonly authSecret?: string;
  readonly pbkdf2Iterations?: number;
  readonly enableInitialAdminBootstrap?: boolean;
  readonly expectedBootstrapToken?: string;
}

export interface ApiRuntimeDependencies {
  readonly uow: UnitOfWorkManager;
  readonly rateLimiter: RateLimiter;
  readonly providers: NotificationProviderRegistry;
  readonly flagOverrides?: ApiFeatureFlagOverrides;
}

/**
 * Executes a route handler action inside a managed database handle or fails safely with
 * 503 DATABASE_UNAVAILABLE when DATABASE_URL is not provisioned. Supports optional dependency
 * injection overrides strictly for isolated tests.
 */
export async function withApiRuntime<T>(
  work: (deps: ApiRuntimeDependencies) => Promise<T>,
  options?: {
    readonly overrideDeps?: ApiRuntimeDependencies;
    readonly allowWithoutDatabase?: boolean;
  },
): Promise<T> {
  if (options?.overrideDeps) {
    return work(options.overrideDeps);
  }

  const env = getServerEnv();
  const commProviders = createCommunicationProviderRegistry(env);
  const providers = createRuntimeVerificationOtpRegistry(env, commProviders);

  if (!env.DATABASE_URL) {
    if (options?.allowWithoutDatabase) {
      throw new DomainError({
        code: 'DATABASE_UNAVAILABLE',
        internalMessage: 'DATABASE_URL not configured cleanly; caller fallback permitted.',
      });
    }
    throw new DomainError({
      code: 'DATABASE_UNAVAILABLE',
      internalMessage:
        'PostgreSQL DATABASE_URL is not configured for API operations.',
    });
  }

  return withRequestDatabase(async (db) => {
    const uow = new PostgresUnitOfWorkManager(db);
    const rateLimiter = new PostgresDistributedRateLimiter(db);
    return work({ uow, rateLimiter, providers });
  });
}

export function createFallbackInMemoryLimiterForStatelessRoutes(): RateLimiter {
  return new InMemoryRateLimiter();
}
