import type { ServerEnv } from '@/config/env';
import type { CommunicationChannelType } from '@/domain/communications/types';
import type { CommunicationRepository } from '@/repositories/communication-interfaces';

export function getIstDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getIstMonthKey(date: Date): string {
  return getIstDateKey(date).slice(0, 7);
}

export interface CommunicationCostPolicy {
  readonly dailyLimit: number;
  readonly monthlyCostLimitInr: number;
  readonly whatsappEstimatedInr: number;
  readonly smsSegmentEstimatedInr: number;
  readonly emailEstimatedInr: number;
}

export function buildCostPolicyFromEnv(
  env: Pick<
    ServerEnv,
    | 'COMMUNICATION_DAILY_LIMIT'
    | 'COMMUNICATION_MONTHLY_COST_LIMIT_INR'
    | 'COMMUNICATION_WHATSAPP_ESTIMATED_INR'
    | 'COMMUNICATION_SMS_SEGMENT_ESTIMATED_INR'
    | 'COMMUNICATION_EMAIL_ESTIMATED_INR'
  >,
): CommunicationCostPolicy {
  return {
    dailyLimit: env.COMMUNICATION_DAILY_LIMIT,
    monthlyCostLimitInr: env.COMMUNICATION_MONTHLY_COST_LIMIT_INR,
    whatsappEstimatedInr: env.COMMUNICATION_WHATSAPP_ESTIMATED_INR,
    smsSegmentEstimatedInr: env.COMMUNICATION_SMS_SEGMENT_ESTIMATED_INR,
    emailEstimatedInr: env.COMMUNICATION_EMAIL_ESTIMATED_INR,
  };
}

export function estimateMessageCostInr(
  channel: CommunicationChannelType,
  smsSegmentCount: number,
  policy: CommunicationCostPolicy,
): number {
  if (channel === 'internal_staff') {
    return 0;
  }
  if (channel === 'whatsapp') {
    return Number(Math.max(0, policy.whatsappEstimatedInr).toFixed(4));
  }
  if (channel === 'email') {
    return Number(Math.max(0, policy.emailEstimatedInr).toFixed(4));
  }
  return Number(
    (
      Math.max(0, policy.smsSegmentEstimatedInr) * Math.max(1, smsSegmentCount)
    ).toFixed(4),
  );
}

export async function reserveBudgetForMessage(input: {
  readonly communicationRepo: CommunicationRepository;
  readonly channel: CommunicationChannelType;
  readonly smsSegmentCount: number;
  readonly policy: CommunicationCostPolicy;
  readonly now: Date;
}): Promise<{
  readonly allowed: boolean;
  readonly reason?: 'daily_limit_reached' | 'monthly_cost_limit_reached';
  readonly estimatedCostInr: number;
  readonly dailyKey: string;
  readonly monthlyKey: string;
  readonly dailyCount: number;
  readonly monthlyCostInr: number;
}> {
  const dailyKey = getIstDateKey(input.now);
  const monthlyKey = getIstMonthKey(input.now);
  const estimatedCostInr = estimateMessageCostInr(
    input.channel,
    input.smsSegmentCount,
    input.policy,
  );

  // Internal staff operational alerts do not consume paid external quota or INR cost
  if (input.channel === 'internal_staff') {
    return {
      allowed: true,
      estimatedCostInr: 0,
      dailyKey,
      monthlyKey,
      dailyCount: 0,
      monthlyCostInr: 0,
    };
  }

  const reservation = await input.communicationRepo.reserveCommunicationBudget({
    dailyKey,
    monthlyKey,
    channel: input.channel,
    countDelta: 1,
    estimatedCostInr,
    dailyLimit: input.policy.dailyLimit,
    monthlyCostLimitInr: input.policy.monthlyCostLimitInr,
    now: input.now,
  });

  return {
    allowed: reservation.allowed,
    reason: reservation.reason,
    estimatedCostInr,
    dailyKey,
    monthlyKey,
    dailyCount: reservation.dailyCount,
    monthlyCostInr: reservation.monthlyCostInr,
  };
}
