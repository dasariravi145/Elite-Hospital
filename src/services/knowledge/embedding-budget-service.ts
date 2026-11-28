import 'server-only';
import { getServerEnv } from '@/config/env';
import type { KnowledgeRepository } from '@/repositories/knowledge-interfaces';

export interface IstCalendarKeys {
  readonly usageDateIst: string;
  readonly usageMonthIst: string;
}

/**
 * Computes Asia/Kolkata calendar date and month keys deterministically without OS locale drift.
 */
export function getIstCalendarKeys(now: Date = new Date()): IstCalendarKeys {
  const istMs = now.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  const year = ist.getUTCFullYear();
  const month = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ist.getUTCDate()).padStart(2, '0');
  return {
    usageDateIst: `${year}-${month}-${day}`,
    usageMonthIst: `${year}-${month}`,
  };
}

export interface EmbeddingBudgetCheckResult {
  readonly allowed: boolean;
  readonly reason: 'OK' | 'DAILY_REQUEST_LIMIT_REACHED' | 'MONTHLY_COST_LIMIT_REACHED';
  readonly usageDateIst: string;
  readonly usageMonthIst: string;
  readonly dailyRequestsUsed: number;
  readonly dailyRequestsBudget: number;
  readonly monthlyEstimatedCostInr: number;
  readonly monthlyCostLimitInr: number;
}

export async function checkEmbeddingBudget(input: {
  readonly repo: KnowledgeRepository;
  readonly providerName: string;
  readonly modelId: string;
  readonly requestedRequests: number;
  readonly estimatedIncrementalCostInr?: number;
  readonly now?: Date;
}): Promise<EmbeddingBudgetCheckResult> {
  const env = getServerEnv();
  const { usageDateIst, usageMonthIst } = getIstCalendarKeys(input.now);

  const [daily, monthly] = await Promise.all([
    input.repo.getOrCreateDailyUsageCounter({
      usageDateIst,
      usageMonthIst,
      providerName: input.providerName,
      modelId: input.modelId,
    }),
    input.repo.getMonthlyUsageSummary({
      usageMonthIst,
      providerName: input.providerName,
      modelId: input.modelId,
    }),
  ]);

  if (daily.requestCount + input.requestedRequests > env.AI_DAILY_EMBEDDING_BUDGET) {
    return {
      allowed: false,
      reason: 'DAILY_REQUEST_LIMIT_REACHED',
      usageDateIst,
      usageMonthIst,
      dailyRequestsUsed: daily.requestCount,
      dailyRequestsBudget: env.AI_DAILY_EMBEDDING_BUDGET,
      monthlyEstimatedCostInr: monthly.estimatedCostInr,
      monthlyCostLimitInr: env.AI_MONTHLY_COST_LIMIT_INR,
    };
  }

  const nextCostInr =
    monthly.estimatedCostInr + Math.max(0, input.estimatedIncrementalCostInr ?? 0);
  if (
    env.AI_MONTHLY_COST_LIMIT_INR > 0 &&
    nextCostInr > env.AI_MONTHLY_COST_LIMIT_INR
  ) {
    return {
      allowed: false,
      reason: 'MONTHLY_COST_LIMIT_REACHED',
      usageDateIst,
      usageMonthIst,
      dailyRequestsUsed: daily.requestCount,
      dailyRequestsBudget: env.AI_DAILY_EMBEDDING_BUDGET,
      monthlyEstimatedCostInr: monthly.estimatedCostInr,
      monthlyCostLimitInr: env.AI_MONTHLY_COST_LIMIT_INR,
    };
  }

  return {
    allowed: true,
    reason: 'OK',
    usageDateIst,
    usageMonthIst,
    dailyRequestsUsed: daily.requestCount,
    dailyRequestsBudget: env.AI_DAILY_EMBEDDING_BUDGET,
    monthlyEstimatedCostInr: monthly.estimatedCostInr,
    monthlyCostLimitInr: env.AI_MONTHLY_COST_LIMIT_INR,
  };
}

export async function recordEmbeddingUsage(input: {
  readonly repo: KnowledgeRepository;
  readonly providerName: string;
  readonly modelId: string;
  readonly addRequests: number;
  readonly addChars: number;
  readonly addTokens: number;
  readonly addCostInr?: number;
  readonly addBudgetExhausted?: number;
  readonly now?: Date;
}): Promise<void> {
  const { usageDateIst, usageMonthIst } = getIstCalendarKeys(input.now);
  await input.repo.incrementUsageCounter({
    usageDateIst,
    usageMonthIst,
    providerName: input.providerName,
    modelId: input.modelId,
    addRequests: Math.max(0, input.addRequests),
    addChars: Math.max(0, input.addChars),
    addTokens: Math.max(0, input.addTokens),
    addCostInr: Math.max(0, input.addCostInr ?? 0),
    addBudgetExhausted: Math.max(0, input.addBudgetExhausted ?? 0),
  });
}
