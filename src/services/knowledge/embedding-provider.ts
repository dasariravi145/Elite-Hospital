import 'server-only';
import { getServerEnv } from '@/config/env';
import { HOSPITAL_QUERY_ALIAS_DICTIONARY } from '@/config/knowledge';
import type {
  BatchEmbeddingResult,
  EmbeddingProvider,
  EmbeddingProviderConfig,
  EmbeddingProviderFailure,
  EmbeddingTaskType,
  SingleEmbeddingResult,
} from '@/domain/knowledge/types';

export const DEFAULT_GEMINI_CONFIG_VERSION = 'cfg-v1';

export class DisabledEmbeddingProvider implements EmbeddingProvider {
  readonly config: EmbeddingProviderConfig;

  constructor(config?: Partial<EmbeddingProviderConfig>) {
    this.config = {
      providerName: 'disabled',
      modelId: config?.modelId ?? 'gemini-embedding-001',
      configVersion: config?.configVersion ?? DEFAULT_GEMINI_CONFIG_VERSION,
      dimensions: config?.dimensions ?? 768,
      batchSize: config?.batchSize ?? 20,
      timeoutMs: config?.timeoutMs ?? 10000,
      maxRetries: config?.maxRetries ?? 0,
    };
  }

  isAvailable(): boolean {
    return false;
  }

  async embedText(_input?: {
    readonly text: string;
    readonly taskType: EmbeddingTaskType;
    readonly title?: string;
  }): Promise<SingleEmbeddingResult | EmbeddingProviderFailure> {
    return {
      ok: false,
      errorCode: 'PROVIDER_DISABLED',
      retryable: false,
      message:
        'Embedding generation is intentionally disabled until provider configuration and credentials are enabled.',
    };
  }

  async embedBatch(_input?: {
    readonly texts: readonly string[];
    readonly taskType: EmbeddingTaskType;
  }): Promise<BatchEmbeddingResult | EmbeddingProviderFailure> {
    return {
      ok: false,
      errorCode: 'PROVIDER_DISABLED',
      retryable: false,
      message:
        'Embedding generation is intentionally disabled until provider configuration and credentials are enabled.',
    };
  }
}

/**
 * Provider-independent Gemini Embeddings REST adapter compatible with Cloudflare Workers
 * (`fetch` + `AbortSignal.timeout` / `AbortController`). Never assumes a fixed dimension
 * or hardcoded quota tier, and validates response lengths strictly.
 */
export class GeminiEmbeddingProvider implements EmbeddingProvider {
  readonly config: EmbeddingProviderConfig;
  private readonly apiKey: string;
  private readonly endpointBaseUrl: string;

  constructor(options: {
    readonly apiKey: string;
    readonly modelId: string;
    readonly dimensions: number;
    readonly configVersion?: string;
    readonly batchSize?: number;
    readonly timeoutMs?: number;
    readonly maxRetries?: number;
    readonly endpointBaseUrl?: string;
  }) {
    this.apiKey = options.apiKey;
    this.endpointBaseUrl =
      options.endpointBaseUrl ?? 'https://generativelanguage.googleapis.com/v1beta';
    this.config = {
      providerName: 'gemini',
      modelId: options.modelId,
      configVersion: options.configVersion ?? DEFAULT_GEMINI_CONFIG_VERSION,
      dimensions: options.dimensions,
      batchSize: Math.max(1, Math.min(100, options.batchSize ?? 20)),
      timeoutMs: Math.max(1000, Math.min(60000, options.timeoutMs ?? 10000)),
      maxRetries: Math.max(0, Math.min(5, options.maxRetries ?? 3)),
    };
  }

  isAvailable(): boolean {
    return Boolean(this.apiKey.trim());
  }

  async embedText(input: {
    readonly text: string;
    readonly taskType: EmbeddingTaskType;
  }): Promise<SingleEmbeddingResult | EmbeddingProviderFailure> {
    if (!this.isAvailable()) {
      return {
        ok: false,
        errorCode: 'PROVIDER_DISABLED',
        retryable: false,
        message: 'Gemini API key is absent.',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const modelResource = this.config.modelId.startsWith('models/')
        ? this.config.modelId
        : `models/${this.config.modelId}`;
      const res = await fetch(
        `${this.endpointBaseUrl}/${encodeURIComponent(modelResource)}:embedContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.apiKey,
          },
          body: JSON.stringify({
            model: modelResource,
            content: { parts: [{ text: input.text }] },
            taskType: input.taskType,
            outputDimensionality: this.config.dimensions,
          }),
          signal: controller.signal,
        },
      );

      if (res.status === 429) {
        return {
          ok: false,
          errorCode: 'PROVIDER_RATE_LIMITED',
          retryable: true,
          message: 'Embedding provider rate limit reached; retry scheduled.',
        };
      }
      if (!res.ok) {
        return {
          ok: false,
          errorCode: res.status >= 500 ? 'PROVIDER_UNAVAILABLE' : 'MODEL_INCOMPATIBLE',
          retryable: res.status >= 500,
          message: `Embedding provider returned HTTP ${res.status}.`,
        };
      }

      const json = (await res.json()) as {
        readonly embedding?: { readonly values?: ReadonlyArray<number> };
      };
      const vector = json.embedding?.values;
      if (!Array.isArray(vector) || vector.length !== this.config.dimensions) {
        return {
          ok: false,
          errorCode: 'DIMENSION_MISMATCH',
          retryable: false,
          message: `Embedding vector dimension mismatch: expected ${this.config.dimensions}.`,
        };
      }

      return {
        ok: true,
        vector,
        dimensions: vector.length,
        modelId: this.config.modelId,
        configVersion: this.config.configVersion,
        approxInputChars: input.text.length,
      };
    } catch (err) {
      const aborted = err instanceof Error && err.name === 'AbortError';
      return {
        ok: false,
        errorCode: aborted ? 'PROVIDER_TIMEOUT' : 'PROVIDER_UNAVAILABLE',
        retryable: true,
        message: aborted
          ? 'Embedding provider request timed out.'
          : 'Embedding provider request failed safely.',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async embedBatch(input: {
    readonly texts: ReadonlyArray<string>;
    readonly taskType: EmbeddingTaskType;
  }): Promise<BatchEmbeddingResult | EmbeddingProviderFailure> {
    if (input.texts.length === 0) {
      return {
        ok: true,
        vectors: [],
        dimensions: this.config.dimensions,
        modelId: this.config.modelId,
        configVersion: this.config.configVersion,
        totalInputChars: 0,
      };
    }
    if (!this.isAvailable()) {
      return {
        ok: false,
        errorCode: 'PROVIDER_DISABLED',
        retryable: false,
        message: 'Gemini API key is absent.',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const modelResource = this.config.modelId.startsWith('models/')
        ? this.config.modelId
        : `models/${this.config.modelId}`;
      const res = await fetch(
        `${this.endpointBaseUrl}/${encodeURIComponent(modelResource)}:batchEmbedContents`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.apiKey,
          },
          body: JSON.stringify({
            requests: input.texts.slice(0, this.config.batchSize).map((text) => ({
              model: modelResource,
              content: { parts: [{ text }] },
              taskType: input.taskType,
              outputDimensionality: this.config.dimensions,
            })),
          }),
          signal: controller.signal,
        },
      );

      if (res.status === 429) {
        return {
          ok: false,
          errorCode: 'PROVIDER_RATE_LIMITED',
          retryable: true,
          message: 'Embedding batch rate limit reached.',
        };
      }
      if (!res.ok) {
        return {
          ok: false,
          errorCode: res.status >= 500 ? 'PROVIDER_UNAVAILABLE' : 'MODEL_INCOMPATIBLE',
          retryable: res.status >= 500,
          message: `Embedding batch provider returned HTTP ${res.status}.`,
        };
      }

      const json = (await res.json()) as {
        readonly embeddings?: ReadonlyArray<{ readonly values?: ReadonlyArray<number> }>;
      };
      const embeddings = json.embeddings ?? [];
      if (embeddings.length !== Math.min(input.texts.length, this.config.batchSize)) {
        return {
          ok: false,
          errorCode: 'PROVIDER_UNAVAILABLE',
          retryable: true,
          message: 'Incomplete embedding batch response from provider.',
        };
      }

      const vectors: ReadonlyArray<number>[] = [];
      for (const item of embeddings) {
        if (!Array.isArray(item.values) || item.values.length !== this.config.dimensions) {
          return {
            ok: false,
            errorCode: 'DIMENSION_MISMATCH',
            retryable: false,
            message: `Batch embedding dimension mismatch: expected ${this.config.dimensions}.`,
          };
        }
        vectors.push(item.values);
      }

      return {
        ok: true,
        vectors,
        dimensions: this.config.dimensions,
        modelId: this.config.modelId,
        configVersion: this.config.configVersion,
        totalInputChars: input.texts.reduce((sum, t) => sum + t.length, 0),
      };
    } catch (err) {
      const aborted = err instanceof Error && err.name === 'AbortError';
      return {
        ok: false,
        errorCode: aborted ? 'PROVIDER_TIMEOUT' : 'PROVIDER_UNAVAILABLE',
        retryable: true,
        message: aborted
          ? 'Embedding batch request timed out.'
          : 'Embedding batch request failed.',
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Isolated unit-test embedding provider projecting domain-canonical concepts and token
 * hashes deterministically into unit-length vectors. Strictly forbidden in production.
 */
export class DeterministicTestEmbeddingProvider implements EmbeddingProvider {
  readonly config: EmbeddingProviderConfig;

  constructor(config?: Partial<EmbeddingProviderConfig>) {
    const env = getServerEnv();
    if (env.NODE_ENV !== 'test') {
      throw new Error(
        'DeterministicTestEmbeddingProvider is strictly restricted to NODE_ENV === "test".',
      );
    }
    this.config = {
      providerName: 'deterministic_test',
      modelId: config?.modelId ?? 'deterministic-test-v1',
      configVersion: config?.configVersion ?? 'test-cfg-v1',
      dimensions: config?.dimensions ?? 768,
      batchSize: config?.batchSize ?? 20,
      timeoutMs: 2000,
      maxRetries: 0,
    };
  }

  isAvailable(): boolean {
    return true;
  }

  private buildDeterministicVector(text: string): ReadonlyArray<number> {
    const dim = this.config.dimensions;
    const vec = new Array<number>(dim).fill(0);
    const normalized = text.normalize('NFC').toLowerCase();

    // Project canonical bilingual medical/hospital aliases onto shared orthogonal slots
    for (let i = 0; i < HOSPITAL_QUERY_ALIAS_DICTIONARY.length; i++) {
      const entry = HOSPITAL_QUERY_ALIAS_DICTIONARY[i]!;
      const matched =
        entry.canonicalTerms.some((t) => normalized.includes(t.toLowerCase())) ||
        entry.aliases.some((a) => normalized.includes(a.toLowerCase()));
      if (matched) {
        const slot = (i * 7) % dim;
        vec[slot] = (vec[slot] ?? 0) + 4.0;
      }
    }

    const tokens = normalized.split(/[\s,.:;!?()[\]{}"'-]+/u).filter((w) => w.length >= 2);
    for (const tok of tokens) {
      let hash = 2166136261;
      for (let i = 0; i < tok.length; i++) {
        hash ^= tok.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      const bucket = Math.abs(hash) % dim;
      const sign = (hash & 1) === 0 ? 1 : -1;
      vec[bucket] = (vec[bucket] ?? 0) + sign;
    }

    let normSq = 0;
    for (const v of vec) normSq += v * v;
    const norm = Math.sqrt(normSq);
    if (norm === 0) {
      vec[0] = 1;
      return vec;
    }
    return vec.map((v) => Number((v / norm).toFixed(6)));
  }

  async embedText(input: {
    readonly text: string;
    readonly taskType: EmbeddingTaskType;
  }): Promise<SingleEmbeddingResult | EmbeddingProviderFailure> {
    return {
      ok: true,
      vector: this.buildDeterministicVector(input.text),
      dimensions: this.config.dimensions,
      modelId: this.config.modelId,
      configVersion: this.config.configVersion,
      approxInputChars: input.text.length,
    };
  }

  async embedBatch(input: {
    readonly texts: ReadonlyArray<string>;
    readonly taskType: EmbeddingTaskType;
  }): Promise<BatchEmbeddingResult | EmbeddingProviderFailure> {
    return {
      ok: true,
      vectors: input.texts.map((t) => this.buildDeterministicVector(t)),
      dimensions: this.config.dimensions,
      modelId: this.config.modelId,
      configVersion: this.config.configVersion,
      totalInputChars: input.texts.reduce((sum, t) => sum + t.length, 0),
    };
  }
}

export function resolveConfiguredEmbeddingProvider(overrides?: {
  readonly provider?: EmbeddingProvider;
}): EmbeddingProvider {
  if (overrides?.provider) {
    return overrides.provider;
  }

  const env = getServerEnv();
  if (!env.AI_EMBEDDING_ENABLED) {
    return new DisabledEmbeddingProvider({
      modelId: env.GEMINI_EMBEDDING_MODEL,
      dimensions: env.AI_EMBEDDING_DIMENSIONS,
      batchSize: env.AI_EMBEDDING_BATCH_SIZE,
      timeoutMs: env.AI_EMBEDDING_TIMEOUT_MS,
    });
  }

  if (env.AI_EMBEDDING_PROVIDER === 'gemini') {
    if (!env.GEMINI_API_KEY?.trim()) {
      return new DisabledEmbeddingProvider({
        modelId: env.GEMINI_EMBEDDING_MODEL,
        dimensions: env.AI_EMBEDDING_DIMENSIONS,
      });
    }
    return new GeminiEmbeddingProvider({
      apiKey: env.GEMINI_API_KEY,
      modelId: env.GEMINI_EMBEDDING_MODEL,
      dimensions: env.AI_EMBEDDING_DIMENSIONS,
      batchSize: env.AI_EMBEDDING_BATCH_SIZE,
      timeoutMs: env.AI_EMBEDDING_TIMEOUT_MS,
      maxRetries: env.AI_EMBEDDING_MAX_RETRIES,
    });
  }

  if (env.AI_EMBEDDING_PROVIDER === 'deterministic_test' && env.NODE_ENV === 'test') {
    return new DeterministicTestEmbeddingProvider({
      dimensions: env.AI_EMBEDDING_DIMENSIONS,
    });
  }

  return new DisabledEmbeddingProvider({
    modelId: env.GEMINI_EMBEDDING_MODEL,
    dimensions: env.AI_EMBEDDING_DIMENSIONS,
  });
}
