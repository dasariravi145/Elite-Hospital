import 'server-only';
import { getServerEnv } from '@/config/env';
import { CONVERSATION_LIMITS_CONFIG } from '@/config/assistant';
import type {
  AssistantChatReplyDTO,
  AssistantIntentCode,
  ChatCapabilityState,
} from '@/domain/assistant/types';
import type { AssistantRepository } from '@/repositories/assistant-interfaces';
import { getIstCalendarKeys } from '@/services/knowledge/embedding-budget-service';
import type { Locale } from '@/types/i18n';

export interface ConversationBudgetCheckResult {
  readonly allowed: boolean;
  readonly reason:
    | 'OK'
    | 'DAILY_REQUEST_LIMIT_REACHED'
    | 'MONTHLY_COST_LIMIT_REACHED'
    | 'SESSION_LIMIT_REACHED';
  readonly dailyRequestsUsed: number;
  readonly dailyRequestsLimit: number;
  readonly monthlyEstimatedCostInr: number;
  readonly monthlyCostLimitInr: number;
}

export function estimateChatCostInr(
  inputTokens: number,
  outputTokens: number,
): number {
  const env = getServerEnv();
  const inCost =
    (Math.max(0, inputTokens) * env.AI_CHAT_ESTIMATED_INPUT_INR_PER_1M_TOKENS) /
    1_000_000;
  const outCost =
    (Math.max(0, outputTokens) * env.AI_CHAT_ESTIMATED_OUTPUT_INR_PER_1M_TOKENS) /
    1_000_000;
  return Number((inCost + outCost).toFixed(6));
}

export async function checkConversationBudget(input: {
  readonly repo: AssistantRepository;
  readonly providerName: string;
  readonly modelId: string;
  readonly sessionTurnCount: number;
  readonly estimatedNextInputTokens?: number;
  readonly estimatedMaxOutputTokens?: number;
  readonly now?: Date;
}): Promise<ConversationBudgetCheckResult> {
  const env = getServerEnv();
  const { usageDateIst, usageMonthIst } = getIstCalendarKeys(input.now);

  const [daily, monthly] = await Promise.all([
    input.repo.getOrCreateDailyChatUsageCounter({
      usageDateIst,
      usageMonthIst,
      providerName: input.providerName,
      modelId: input.modelId,
    }),
    input.repo.getMonthlyChatUsageSummary({
      usageMonthIst,
      providerName: input.providerName,
      modelId: input.modelId,
    }),
  ]);

  if (input.sessionTurnCount >= env.AI_CHAT_SESSION_REQUEST_LIMIT) {
    return {
      allowed: false,
      reason: 'SESSION_LIMIT_REACHED',
      dailyRequestsUsed: daily.requestCount,
      dailyRequestsLimit: env.AI_CHAT_DAILY_REQUEST_LIMIT,
      monthlyEstimatedCostInr: monthly.estimatedCostInr,
      monthlyCostLimitInr: env.AI_CHAT_MONTHLY_COST_LIMIT_INR,
    };
  }

  if (daily.generationRequestCount + 1 > env.AI_CHAT_DAILY_REQUEST_LIMIT) {
    return {
      allowed: false,
      reason: 'DAILY_REQUEST_LIMIT_REACHED',
      dailyRequestsUsed: daily.requestCount,
      dailyRequestsLimit: env.AI_CHAT_DAILY_REQUEST_LIMIT,
      monthlyEstimatedCostInr: monthly.estimatedCostInr,
      monthlyCostLimitInr: env.AI_CHAT_MONTHLY_COST_LIMIT_INR,
    };
  }

  const incrementalEstimatedCost = estimateChatCostInr(
    input.estimatedNextInputTokens ?? env.AI_CHAT_MAX_CONTEXT_TOKENS,
    input.estimatedMaxOutputTokens ?? env.AI_CHAT_MAX_OUTPUT_TOKENS,
  );
  if (
    env.AI_CHAT_MONTHLY_COST_LIMIT_INR > 0 &&
    monthly.estimatedCostInr + incrementalEstimatedCost >
      env.AI_CHAT_MONTHLY_COST_LIMIT_INR
  ) {
    return {
      allowed: false,
      reason: 'MONTHLY_COST_LIMIT_REACHED',
      dailyRequestsUsed: daily.requestCount,
      dailyRequestsLimit: env.AI_CHAT_DAILY_REQUEST_LIMIT,
      monthlyEstimatedCostInr: monthly.estimatedCostInr,
      monthlyCostLimitInr: env.AI_CHAT_MONTHLY_COST_LIMIT_INR,
    };
  }

  return {
    allowed: true,
    reason: 'OK',
    dailyRequestsUsed: daily.requestCount,
    dailyRequestsLimit: env.AI_CHAT_DAILY_REQUEST_LIMIT,
    monthlyEstimatedCostInr: monthly.estimatedCostInr,
    monthlyCostLimitInr: env.AI_CHAT_MONTHLY_COST_LIMIT_INR,
  };
}

export async function recordConversationUsage(input: {
  readonly repo: AssistantRepository;
  readonly providerName: string;
  readonly modelId: string;
  readonly isDeterministic: boolean;
  readonly isGenerationRequest: boolean;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly budgetExhausted?: boolean;
  readonly now?: Date;
}): Promise<void> {
  const { usageDateIst, usageMonthIst } = getIstCalendarKeys(input.now);
  const estimatedCostInr = input.isGenerationRequest
    ? estimateChatCostInr(input.inputTokens, input.outputTokens)
    : 0;
  await input.repo.incrementChatUsageCounter({
    usageDateIst,
    usageMonthIst,
    providerName: input.providerName,
    modelId: input.modelId,
    addRequests: 1,
    addDeterministic: input.isDeterministic ? 1 : 0,
    addGenerationRequests: input.isGenerationRequest ? 1 : 0,
    addInputTokens: Math.max(0, input.inputTokens),
    addOutputTokens: Math.max(0, input.outputTokens),
    addCostInr: estimatedCostInr,
    addBudgetExhausted: input.budgetExhausted ? 1 : 0,
  });
}

/**
 * Per-isolate transient circuit breaker protecting latency and cost during upstream
 * Gemini outages while still keeping emergency safety and deterministic answers active.
 */
class ConversationProviderCircuitBreaker {
  private consecutiveFailures = 0;
  private openUntilMs = 0;
  private readonly failureThreshold = 3;
  private readonly cooldownMs = 60_000;

  isOpen(nowMs = Date.now()): boolean {
    if (this.openUntilMs > nowMs) {
      return true;
    }
    if (this.openUntilMs > 0 && nowMs >= this.openUntilMs) {
      this.openUntilMs = 0;
      this.consecutiveFailures = 0;
    }
    return false;
  }

  recordSuccess(): void {
    this.consecutiveFailures = 0;
    this.openUntilMs = 0;
  }

  recordFailure(nowMs = Date.now()): void {
    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= this.failureThreshold) {
      this.openUntilMs = nowMs + this.cooldownMs;
    }
  }

  reset(): void {
    this.consecutiveFailures = 0;
    this.openUntilMs = 0;
  }
}

export const sharedConversationCircuitBreaker =
  new ConversationProviderCircuitBreaker();

interface CachedChatReplyEntry {
  readonly expiresAtMs: number;
  readonly promptVersionTag: string;
  readonly payload: Omit<
    AssistantChatReplyDTO,
    'responseId' | 'sessionToken' | 'cacheHit' | 'latencyMs'
  >;
}

const MAX_CHAT_CACHE_SIZE = 200;

export class ConversationResponseCache {
  private readonly entries = new Map<string, CachedChatReplyEntry>();
  private readonly ttlMs: number;

  constructor(ttlSeconds = CONVERSATION_LIMITS_CONFIG.responseCacheTtlSeconds) {
    this.ttlMs = Math.max(15, ttlSeconds) * 1000;
  }

  static buildKey(input: {
    readonly indexVersion: string;
    readonly promptVersionTag: string;
    readonly locale: Locale;
    readonly intent: AssistantIntentCode;
    readonly normalizedMessage: string;
  }): string {
    return `${input.indexVersion}::${input.promptVersionTag}::${input.locale}::${input.intent}::${input.normalizedMessage.toLowerCase()}`;
  }

  get(key: string, nowMs = Date.now()) {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAtMs <= nowMs) {
      this.entries.delete(key);
      return null;
    }
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.payload;
  }

  set(input: {
    readonly key: string;
    readonly promptVersionTag: string;
    readonly payload: Omit<
      AssistantChatReplyDTO,
      'responseId' | 'sessionToken' | 'cacheHit' | 'latencyMs'
    >;
    readonly nowMs?: number;
  }): void {
    const { payload } = input;
    if (
      payload.safetyClassification !== 'SAFE_INFORMATIONAL' ||
      payload.requiresHumanAssistance ||
      payload.answerType === 'INFORMATION_UNAVAILABLE' ||
      payload.answerType === 'CLARIFICATION' ||
      payload.answerType === 'HUMAN_HANDOVER' ||
      payload.answerType === 'EMERGENCY_GUIDANCE'
    ) {
      return;
    }

    const nowMs = input.nowMs ?? Date.now();
    if (this.entries.size >= MAX_CHAT_CACHE_SIZE) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }

    this.entries.set(input.key, {
      expiresAtMs: nowMs + this.ttlMs,
      promptVersionTag: input.promptVersionTag,
      payload,
    });
  }

  invalidateAll(): void {
    this.entries.clear();
  }
}

export const sharedConversationResponseCache = new ConversationResponseCache();

export function deriveCapabilityState(input: {
  readonly aiChatEnabled: boolean;
  readonly providerAvailable: boolean;
  readonly circuitOpen: boolean;
  readonly budgetExhausted: boolean;
  readonly hasKnowledgeSources: boolean;
}): ChatCapabilityState {
  if (!input.hasKnowledgeSources && !input.aiChatEnabled) {
    return 'DETERMINISTIC_ONLY';
  }
  if (!input.hasKnowledgeSources) {
    return 'KNOWLEDGE_UNAVAILABLE';
  }
  if (!input.aiChatEnabled) {
    return 'DETERMINISTIC_ONLY';
  }
  if (input.budgetExhausted) {
    return 'BUDGET_LIMIT_REACHED';
  }
  if (!input.providerAvailable || input.circuitOpen) {
    return 'AI_TEMPORARILY_UNAVAILABLE';
  }
  return 'CHAT_AVAILABLE';
}
