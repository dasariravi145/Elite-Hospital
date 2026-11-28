import 'server-only';

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAtEpochMs: number;
}

export interface RateLimiter {
  consume(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitDecision>;
}

interface BucketRecord {
  count: number;
  resetAtEpochMs: number;
}

/**
 * Single-instance sliding-window rate limiter suitable for development and
 * per-isolate burst throttling. Production multi-region deployments should swap
 * this contract with Cloudflare Rate Limiting bindings or Redis storage.
 */
export class InMemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, BucketRecord>();

  async consume(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitDecision> {
    const now = Date.now();
    const existing = this.buckets.get(key);

    if (!existing || existing.resetAtEpochMs <= now) {
      const resetAtEpochMs = now + windowSeconds * 1000;
      this.buckets.set(key, { count: 1, resetAtEpochMs });
      return {
        allowed: true,
        remaining: Math.max(0, limit - 1),
        resetAtEpochMs,
      };
    }

    if (existing.count >= limit) {
      return {
        allowed: false,
        remaining: 0,
        resetAtEpochMs: existing.resetAtEpochMs,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, limit - existing.count),
      resetAtEpochMs: existing.resetAtEpochMs,
    };
  }
}

export const defaultRateLimiter: RateLimiter = new InMemoryRateLimiter();
