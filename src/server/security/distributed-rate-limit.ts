import 'server-only';
import { sql } from 'drizzle-orm';
import type { DatabaseClient } from '@/database/client';
import { apiRateLimits } from '@/database/schema';
import type { RateLimitDecision, RateLimiter } from '@/server/security/rate-limit';
import { hashIdentifier } from '@/server/security/audit-log';

export type TrustedProxyPlatform = 'cloudflare' | 'none';

/**
 * Extracts a client network identifier strictly from a trusted ingress header
 * (`cf-connecting-ip` on Cloudflare Workers) rather than trusting spoofable
 * arbitrary forwarding headers (`x-forwarded-for`). Returns null when unverified.
 */
export function extractTrustedClientIp(
  headers: Headers,
  trustedPlatform: TrustedProxyPlatform,
): string | null {
  if (trustedPlatform !== 'cloudflare') {
    return null;
  }
  const cfIp = headers.get('cf-connecting-ip')?.trim();
  if (!cfIp || cfIp.length > 64) {
    return null;
  }
  return cfIp;
}

export async function buildRateLimitBucketKey(params: {
  readonly scope: string;
  readonly rawIdentifier: string;
}): Promise<string> {
  const hashed = await hashIdentifier(`${params.scope}:${params.rawIdentifier}`);
  return `${params.scope}:${hashed.slice(0, 32)}`;
}

/**
 * PostgreSQL-backed atomic fixed-window rate limiter compatible with serverless Workers,
 * Cloudflare Hyperdrive, and Node deployments without requiring Redis.
 */
export class PostgresDistributedRateLimiter implements RateLimiter {
  constructor(
    private readonly db: DatabaseClient,
    private readonly nowProvider: () => Date = () => new Date(),
  ) {}

  async consume(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitDecision> {
    const now = this.nowProvider();
    const windowMs = windowSeconds * 1000;
    const nextExpiry = new Date(now.getTime() + windowMs);

    const rows = await this.db
      .insert(apiRateLimits)
      .values({
        bucketKey: key,
        hitCount: 1,
        windowExpiresAt: nextExpiry,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: apiRateLimits.bucketKey,
        set: {
          hitCount: sql`CASE WHEN ${apiRateLimits.windowExpiresAt} <= ${now} THEN 1 ELSE ${apiRateLimits.hitCount} + 1 END`,
          windowExpiresAt: sql`CASE WHEN ${apiRateLimits.windowExpiresAt} <= ${now} THEN ${nextExpiry} ELSE ${apiRateLimits.windowExpiresAt} END`,
          updatedAt: now,
        },
      })
      .returning({
        hitCount: apiRateLimits.hitCount,
        windowExpiresAt: apiRateLimits.windowExpiresAt,
      });

    const row = rows[0];
    if (!row) {
      return {
        allowed: true,
        remaining: Math.max(0, limit - 1),
        resetAtEpochMs: nextExpiry.getTime(),
      };
    }

    const allowed = row.hitCount <= limit;
    return {
      allowed,
      remaining: Math.max(0, limit - row.hitCount),
      resetAtEpochMs: row.windowExpiresAt.getTime(),
    };
  }
}

export async function evaluateCompoundRateLimits(
  limiter: RateLimiter,
  descriptors: ReadonlyArray<{
    readonly bucketKey: string;
    readonly limit: number;
    readonly windowSeconds: number;
  }>,
): Promise<RateLimitDecision> {
  let mostRestrictive: RateLimitDecision = {
    allowed: true,
    remaining: Number.MAX_SAFE_INTEGER,
    resetAtEpochMs: Date.now(),
  };

  for (const descriptor of descriptors) {
    const decision = await limiter.consume(
      descriptor.bucketKey,
      descriptor.limit,
      descriptor.windowSeconds,
    );

    if (!decision.allowed) {
      return decision;
    }

    if (decision.remaining < mostRestrictive.remaining) {
      mostRestrictive = decision;
    }
  }

  return mostRestrictive;
}
