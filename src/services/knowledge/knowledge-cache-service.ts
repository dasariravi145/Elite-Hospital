import 'server-only';
import { DEFAULT_KNOWLEDGE_RETRIEVAL_CONFIG } from '@/config/knowledge';
import type {
  ApprovedKnowledgeSourceType,
  KnowledgeRetrievalResponse,
} from '@/domain/knowledge/types';
import type { Locale } from '@/types/i18n';

interface CachedRetrievalEntry {
  readonly expiresAtMs: number;
  readonly sourceKeys: ReadonlyArray<string>;
  readonly indexVersion: string;
  readonly payload: Omit<KnowledgeRetrievalResponse, 'cacheHit' | 'latencyMs'>;
}

const MAX_CACHE_ENTRIES = 250;

/**
 * Bounded per-isolate TTL/LRU cache for approved public retrieval payloads.
 * Strictly skips caching unsafe queries, budget fallbacks, conflicts, and
 * live operational availability boundaries, and supports instant source/index invalidation.
 */
export class KnowledgeQueryCache {
  private readonly entries = new Map<string, CachedRetrievalEntry>();
  private readonly ttlMs: number;

  constructor(ttlSeconds = DEFAULT_KNOWLEDGE_RETRIEVAL_CONFIG.cacheTtlSeconds) {
    this.ttlMs = Math.max(10, ttlSeconds) * 1000;
  }

  static buildCacheKey(input: {
    readonly normalizedQuery: string;
    readonly locale: Locale;
    readonly indexVersion: string;
    readonly allowedSourceTypes?: ReadonlyArray<ApprovedKnowledgeSourceType>;
  }): string {
    const scopeKey = input.allowedSourceTypes
      ? [...input.allowedSourceTypes].sort().join(',')
      : '*';
    return `${input.indexVersion}::${input.locale}::${scopeKey}::${input.normalizedQuery.toLowerCase()}`;
  }

  get(key: string, nowMs = Date.now()): Omit<KnowledgeRetrievalResponse, 'cacheHit' | 'latencyMs'> | null {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAtMs <= nowMs) {
      this.entries.delete(key);
      return null;
    }
    // Refresh LRU order
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.payload;
  }

  set(input: {
    readonly key: string;
    readonly indexVersion: string;
    readonly sourceKeys: ReadonlyArray<string>;
    readonly response: Omit<KnowledgeRetrievalResponse, 'cacheHit' | 'latencyMs'>;
    readonly nowMs?: number;
  }): void {
    const { response } = input;
    if (
      response.outcome === 'UNSAFE_QUERY' ||
      response.outcome === 'BUDGET_LIMIT_REACHED' ||
      response.outcome === 'CONFLICTING_INFORMATION' ||
      response.requiresLiveOperationalLookup ||
      response.evidenceChunks.length === 0
    ) {
      return;
    }

    const nowMs = input.nowMs ?? Date.now();
    if (this.entries.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) {
        this.entries.delete(oldestKey);
      }
    }

    this.entries.set(input.key, {
      expiresAtMs: nowMs + this.ttlMs,
      sourceKeys: input.sourceKeys,
      indexVersion: input.indexVersion,
      payload: response,
    });
  }

  invalidateBySourceKey(sourceKey: string): number {
    let removed = 0;
    for (const [k, entry] of this.entries.entries()) {
      if (entry.sourceKeys.includes(sourceKey)) {
        this.entries.delete(k);
        removed++;
      }
    }
    return removed;
  }

  invalidateAllForIndexVersion(indexVersion?: string): number {
    if (!indexVersion) {
      const count = this.entries.size;
      this.entries.clear();
      return count;
    }
    let removed = 0;
    for (const [k, entry] of this.entries.entries()) {
      if (entry.indexVersion === indexVersion) {
        this.entries.delete(k);
        removed++;
      }
    }
    return removed;
  }

  clear(): void {
    this.entries.clear();
  }

  get size(): number {
    return this.entries.size;
  }
}

export const sharedKnowledgeQueryCache = new KnowledgeQueryCache();
