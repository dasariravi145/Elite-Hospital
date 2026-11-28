import 'server-only';
import type { ServerEnv } from '@/config/env';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type {
  DeterministicCostInsightDTO,
  FinOpsCostLineItem,
  HospitalBudgetSettingsEntity,
  SystemHealthAlertEntity,
} from '@/domain/governance/types';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import {
  requireAllStaffPermissions,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from '@/services/admin/staff-authorisation-service';
import {
  getIstDateKey,
  getIstMonthKey,
} from '@/services/communications/communication-budget-service';
import type { CommunicationProviderRegistry } from '@/services/communications/communication-providers';
import { getUnifiedFailureWorkspaceForAdmin } from './automation-admin-service';

export interface FinOpsCostReportDTO {
  readonly currency: 'INR';
  readonly monthIst: string;
  readonly todayIst: string;
  readonly budgetSettings: HospitalBudgetSettingsEntity;
  readonly lineItems: ReadonlyArray<FinOpsCostLineItem>;
  readonly totalEstimatedInr: number | null;
  readonly hasUnavailablePricing: boolean;
  readonly budgetUtilization: {
    readonly aiMonthlyPct: number | null;
    readonly communicationMonthlyPct: number | null;
    readonly triggeredThresholds: ReadonlyArray<'70%' | '90%' | '100%'>;
  };
  readonly insights: ReadonlyArray<DeterministicCostInsightDTO>;
}

export async function getFinOpsCostReportForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<FinOpsCostReportDTO> {
  requireStaffPermission(input.caller, 'operations.costs.read', input.correlationId);

  const now = input.now ?? new Date();
  const todayIst = getIstDateKey(now);
  const monthIst = getIstMonthKey(now);
  const repos = input.uow.getReadRepositories();

  const [
    budgetSettings,
    monthlyChatUsage,
    monthlyEmbedUsage,
    monthlyCommCounters,
    outboxCounts,
    recentTelemetry,
    recentNotifs,
    sources,
  ] = await Promise.all([
    repos.governance.getBudgetSettings(),
    repos.assistant.getMonthlyChatUsageSummary({
      usageMonthIst: monthIst,
      providerName: input.env.AI_CHAT_PROVIDER,
      modelId: input.env.GEMINI_CHAT_MODEL,
    }),
    repos.knowledge.getMonthlyUsageSummary({
      usageMonthIst: monthIst,
      providerName: input.env.AI_EMBEDDING_PROVIDER,
      modelId: input.env.GEMINI_EMBEDDING_MODEL,
    }),
    repos.communications.listMonthlyBudgetCounters(monthIst),
    repos.communications.countOutboxByStatus(),
    repos.assistant.listRecentTelemetryEvents(300),
    repos.communications.listNotificationRecordsForAdmin({
      pagination: { limit: 100, offset: 0 },
    }),
    repos.knowledge.listSources(),
  ]);

  const chatPricingConfigured =
    input.env.AI_CHAT_ESTIMATED_INPUT_INR_PER_1M_TOKENS > 0 ||
    input.env.AI_CHAT_ESTIMATED_OUTPUT_INR_PER_1M_TOKENS > 0 ||
    monthlyChatUsage.estimatedCostInr > 0;

  const embedPricingConfigured = monthlyEmbedUsage.estimatedCostInr > 0;

  const waCounter = monthlyCommCounters.find((c) => c.channel === 'whatsapp');
  const smsCounter = monthlyCommCounters.find((c) => c.channel === 'sms');
  const emailCounter = monthlyCommCounters.find((c) => c.channel === 'email');

  const waCost =
    input.env.COMMUNICATION_WHATSAPP_ESTIMATED_INR > 0 ||
      (waCounter?.reservedCostInr ?? 0) > 0
      ? Number((waCounter?.reservedCostInr ?? 0).toFixed(4))
      : null;
  const smsCost =
    input.env.COMMUNICATION_SMS_SEGMENT_ESTIMATED_INR > 0 ||
      (smsCounter?.reservedCostInr ?? 0) > 0
      ? Number((smsCounter?.reservedCostInr ?? 0).toFixed(4))
      : null;
  const emailCost =
    input.env.COMMUNICATION_EMAIL_ESTIMATED_INR > 0 ||
      (emailCounter?.reservedCostInr ?? 0) > 0
      ? Number((emailCounter?.reservedCostInr ?? 0).toFixed(4))
      : null;

  const lineItems: FinOpsCostLineItem[] = [
    {
      category: 'ai_generation',
      label: 'Gemini Chat Generation',
      usageCount: monthlyChatUsage.generationRequestCount,
      unitDetail: `${monthlyChatUsage.inputTokens} in / ${monthlyChatUsage.outputTokens} out tokens`,
      estimatedCostInr: chatPricingConfigured
        ? Number(monthlyChatUsage.estimatedCostInr.toFixed(4))
        : null,
      valuationStatus: chatPricingConfigured ? 'estimated' : 'unavailable_pricing',
    },
    {
      category: 'ai_embeddings',
      label: 'Gemini Knowledge Embeddings',
      usageCount: monthlyEmbedUsage.requestCount,
      unitDetail: `${monthlyEmbedUsage.embeddedCharacterCount} chars (${monthlyEmbedUsage.estimatedTokenCount} est. tokens)`,
      estimatedCostInr: embedPricingConfigured
        ? Number(monthlyEmbedUsage.estimatedCostInr.toFixed(4))
        : null,
      valuationStatus: embedPricingConfigured ? 'estimated' : 'unavailable_pricing',
    },
    {
      category: 'whatsapp',
      label: 'WhatsApp Utility Messages',
      usageCount: waCounter?.reservedCount ?? 0,
      unitDetail: `${waCounter?.sentCount ?? 0} sent / ${waCounter?.failedCount ?? 0} failed`,
      estimatedCostInr: waCost,
      valuationStatus: waCost !== null ? 'estimated' : 'unavailable_pricing',
    },
    {
      category: 'sms',
      label: 'DLT SMS Gateway',
      usageCount: smsCounter?.reservedCount ?? 0,
      unitDetail: `${smsCounter?.sentCount ?? 0} sent / ${smsCounter?.failedCount ?? 0} failed`,
      estimatedCostInr: smsCost,
      valuationStatus: smsCost !== null ? 'estimated' : 'unavailable_pricing',
    },
    {
      category: 'email',
      label: 'Resend Email Dispatch',
      usageCount: emailCounter?.reservedCount ?? 0,
      unitDetail: `${emailCounter?.sentCount ?? 0} sent / ${emailCounter?.failedCount ?? 0} failed`,
      estimatedCostInr: emailCost,
      valuationStatus: emailCost !== null ? 'estimated' : 'unavailable_pricing',
    },
    {
      category: 'n8n_automation',
      label: 'Self-Hosted n8n Executions',
      usageCount: outboxCounts.SENT ?? 0,
      unitDetail: `${outboxCounts.DEAD_LETTER ?? 0} dead-letter / ${outboxCounts.PENDING ?? 0} pending`,
      estimatedCostInr: null,
      valuationStatus: input.env.N8N_AUTOMATION_ENABLED
        ? 'unavailable_pricing'
        : 'unreconciled',
    },
  ];

  const pricedItems = lineItems.filter((i) => i.estimatedCostInr !== null);
  const totalEstimatedInr =
    pricedItems.length > 0
      ? Number(
        pricedItems
          .reduce((sum, i) => sum + (i.estimatedCostInr ?? 0), 0)
          .toFixed(4),
      )
      : null;

  const aiTotalInr =
    (chatPricingConfigured ? monthlyChatUsage.estimatedCostInr : 0) +
    (embedPricingConfigured ? monthlyEmbedUsage.estimatedCostInr : 0);
  const commTotalInr = (waCost ?? 0) + (smsCost ?? 0) + (emailCost ?? 0);

  const aiMonthlyPct =
    budgetSettings.monthlyAiCostLimitInr > 0 &&
      (chatPricingConfigured || embedPricingConfigured)
      ? Math.round((aiTotalInr / budgetSettings.monthlyAiCostLimitInr) * 100)
      : null;

  const commMonthlyPct =
    budgetSettings.monthlyCommunicationCostLimitInr > 0 &&
      (waCost !== null || smsCost !== null || emailCost !== null)
      ? Math.round(
        (commTotalInr / budgetSettings.monthlyCommunicationCostLimitInr) * 100,
      )
      : null;

  const maxPct = Math.max(aiMonthlyPct ?? 0, commMonthlyPct ?? 0);
  const triggeredThresholds: Array<'70%' | '90%' | '100%'> = [];
  if (budgetSettings.warningThreshold70Pct && maxPct >= 70) {
    triggeredThresholds.push('70%');
  }
  if (budgetSettings.warningThreshold90Pct && maxPct >= 90) {
    triggeredThresholds.push('90%');
  }
  if (budgetSettings.warningThreshold100Pct && maxPct >= 100) {
    triggeredThresholds.push('100%');
  }

  // Strictly evidence-based deterministic insights (ZERO Gemini calls, ZERO invented recommendations)
  const insights: DeterministicCostInsightDTO[] = [];

  const totalNotifs = recentNotifs.items.length;
  const retryCount = recentNotifs.items.filter((r) => r.attemptCount > 1).length;
  if (totalNotifs >= 5 && retryCount / totalNotifs >= 0.25) {
    insights.push({
      insightKey: 'excessive_provider_retries',
      severity: 'WARNING',
      category: 'communications',
      title: 'Elevated Communication Retry Rate',
      evidenceSummary: `${retryCount} of ${totalNotifs} recent notifications required >1 attempt.`,
      recommendedAction:
        'Inspect Provider Health & Failures queue to resolve downstream throttling or invalid templates.',
    });
  }

  const genCount = recentTelemetry.filter(
    (t) => t.resolutionPath === 'knowledge_grounded_gemini',
  ).length;
  if (recentTelemetry.length >= 10 && genCount / recentTelemetry.length > 0.6) {
    insights.push({
      insightKey: 'high_ai_for_routine_queries',
      severity: 'INFORMATION',
      category: 'ai',
      title: 'High Gemini Generation Ratio vs Deterministic FAQs',
      evidenceSummary: `${genCount} of ${recentTelemetry.length} recent chat turns invoked Gemini generation.`,
      recommendedAction:
        'Review recurring intents in Feedback/Telemetry and expand approved deterministic FAQs in Hospital CMS.',
    });
  }

  const highLatencyCount = recentTelemetry.filter((t) => t.latencyMs > 6000).length;
  if (recentTelemetry.length >= 5 && highLatencyCount >= 3) {
    insights.push({
      insightKey: 'increasing_provider_latency',
      severity: 'WARNING',
      category: 'ai',
      title: 'Elevated AI Response Latency Detected',
      evidenceSummary: `${highLatencyCount} recent chat responses exceeded 6,000 ms latency.`,
      recommendedAction:
        'Verify Assistant Context Token cap and timeout settings in /admin/ai/settings.',
    });
  }

  const ineligibleOrUnindexed = sources.filter(
    (s) => s.knowledgeEligible && s.ingestionStatus !== 'INGESTED',
  ).length;
  if (sources.length > 0 && ineligibleOrUnindexed > 0) {
    insights.push({
      insightKey: 'low_knowledge_coverage',
      severity: 'INFORMATION',
      category: 'knowledge',
      title: 'Approved Knowledge Sources Pending Indexing',
      evidenceSummary: `${ineligibleOrUnindexed} eligible knowledge sources are not currently INGESTED.`,
      recommendedAction:
        'Review /admin/ai/ingestion to schedule verified changed sources safely.',
    });
  }

  return {
    currency: 'INR',
    monthIst,
    todayIst,
    budgetSettings,
    lineItems,
    totalEstimatedInr,
    hasUnavailablePricing: lineItems.some(
      (i) => i.valuationStatus === 'unavailable_pricing',
    ),
    budgetUtilization: {
      aiMonthlyPct,
      communicationMonthlyPct: commMonthlyPct,
      triggeredThresholds,
    },
    insights,
  };
}

export async function updateCentralBudgetSettingsForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly expectedVersion: number;
  readonly patch: {
    readonly dailyAiRequestLimit: number;
    readonly dailyEmbeddingLimit: number;
    readonly monthlyAiCostLimitInr: number;
    readonly dailyCommunicationLimit: number;
    readonly monthlyCommunicationCostLimitInr: number;
    readonly whatsappDailyLimit: number;
    readonly smsDailyLimit: number;
    readonly emailDailyLimit: number;
    readonly maxConcurrentRequests: number;
    readonly communicationMaxRetries: number;
    readonly warningThreshold70Pct: boolean;
    readonly warningThreshold90Pct: boolean;
    readonly warningThreshold100Pct: boolean;
  };
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<HospitalBudgetSettingsEntity> {
  requireStaffPermission(
    input.caller,
    'operations.budgets.manage',
    input.correlationId,
  );
  const now = input.now ?? new Date();

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const current = await repos.governance.getBudgetSettings();
      const updated =
        await repos.governance.updateBudgetSettingsWithOptimisticLock({
          expectedVersion: input.expectedVersion,
          patch: {
            ...input.patch,
            reminderEnabled: current.reminderEnabled,
            reminderLeadHours: current.reminderLeadHours,
            secondReminderEnabled: current.secondReminderEnabled,
            secondReminderLeadHours: current.secondReminderLeadHours,
            updatedByStaffId: input.caller.staff.id,
          },
          now,
        });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'operations.budget_settings_updated',
        resourceType: 'hospital_budget_settings',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          dailyAiRequestLimit: updated.dailyAiRequestLimit,
          dailyEmbeddingLimit: updated.dailyEmbeddingLimit,
          monthlyAiCostLimitInr: updated.monthlyAiCostLimitInr,
          dailyCommunicationLimit: updated.dailyCommunicationLimit,
          monthlyCommunicationCostLimitInr:
            updated.monthlyCommunicationCostLimitInr,
          version: updated.version,
        },
        outcome: 'success',
      });

      return updated;
    },
  );
}

export interface SystemHealthOverviewDTO {
  readonly overallStatus: 'HEALTHY' | 'ATTENTION_REQUIRED' | 'CRITICAL';
  readonly alerts: ReadonlyArray<SystemHealthAlertEntity>;
  readonly indicators: {
    readonly knowledgeIngestionBacklog: number;
    readonly embeddingFailures: number;
    readonly aiProviderFailures: number;
    readonly outboxBacklog: number;
    readonly communicationFailures: number;
    readonly unknownDeliveries: number;
  };
}

export async function getSystemHealthOverviewForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly providers: CommunicationProviderRegistry;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<SystemHealthOverviewDTO> {
  requireStaffPermission(input.caller, 'operations.health.read', input.correlationId);
  const now = input.now ?? new Date();
  const repos = input.uow.getReadRepositories();

  const [failures, sources, embedJobs, outboxCounts, telemetry] = await Promise.all([
    getUnifiedFailureWorkspaceForAdmin({
      caller: input.caller,
      uow: input.uow,
      correlationId: input.correlationId,
    }),
    repos.knowledge.listSources(),
    repos.knowledge.listEmbeddingJobs({ limit: 200 }),
    repos.communications.countOutboxByStatus(),
    repos.assistant.listRecentTelemetryEvents(100),
  ]);

  const knowledgeIngestionBacklog = sources.filter(
    (s) => s.knowledgeEligible && (s.ingestionStatus === 'PENDING' || s.ingestionStatus === 'STALE'),
  ).length;
  const embeddingFailures = embedJobs.filter((j) => j.jobStatus === 'FAILED').length;
  const aiProviderFailures = telemetry.filter((t) => t.providerFailed).length;
  const outboxBacklog = (outboxCounts.PENDING ?? 0) + (outboxCounts.PROCESSING ?? 0);
  const communicationFailures = failures.filter(
    (f) => f.domain === 'communication_delivery' && f.recoveryClassification !== 'delivery_unknown',
  ).length;
  const unknownDeliveries = failures.filter(
    (f) => f.recoveryClassification === 'delivery_unknown',
  ).length;

  await input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (txRepos) => {
      if ((outboxCounts.DEAD_LETTER ?? 0) > 0) {
        await txRepos.governance.upsertHealthAlertWithCooldown({
          alertKey: 'outbox_dead_letter_present',
          category: 'outbox',
          severity: 'CRITICAL',
          summaryText: `${outboxCounts.DEAD_LETTER} notification outbox event(s) reached dead-letter status and require operator review.`,
          sourceEntityType: 'notification_outbox',
          sourceEntityId: null,
          cooldownMinutes: 30,
          now,
        });
      }
      if (unknownDeliveries > 0) {
        await txRepos.governance.upsertHealthAlertWithCooldown({
          alertKey: 'communication_delivery_unknown',
          category: 'communications',
          severity: 'WARNING',
          summaryText: `${unknownDeliveries} notification(s) are in DELIVERY_UNKNOWN state awaiting provider callback reconciliation.`,
          sourceEntityType: 'communication_notification_records',
          sourceEntityId: null,
          cooldownMinutes: 30,
          now,
        });
      }
      if (embeddingFailures > 0) {
        await txRepos.governance.upsertHealthAlertWithCooldown({
          alertKey: 'knowledge_embedding_failures',
          category: 'knowledge',
          severity: 'WARNING',
          summaryText: `${embeddingFailures} knowledge embedding job(s) recorded failed status.`,
          sourceEntityType: 'knowledge_embedding_jobs',
          sourceEntityId: null,
          cooldownMinutes: 30,
          now,
        });
      }
    },
  );

  const alerts = await input.uow
    .getReadRepositories()
    .governance.listHealthAlerts();

  const hasCritical = alerts.some(
    (a) => a.status === 'ACTIVE' && a.severity === 'CRITICAL',
  );
  const hasAttention =
    alerts.some((a) => a.status === 'ACTIVE') ||
    unknownDeliveries > 0 ||
    embeddingFailures > 0 ||
    communicationFailures > 0;

  return {
    overallStatus: hasCritical
      ? 'CRITICAL'
      : hasAttention
        ? 'ATTENTION_REQUIRED'
        : 'HEALTHY',
    alerts,
    indicators: {
      knowledgeIngestionBacklog,
      embeddingFailures,
      aiProviderFailures,
      outboxBacklog,
      communicationFailures,
      unknownDeliveries,
    },
  };
}

export async function acknowledgeHealthAlertForAdmin(input: {
  readonly caller: AuthenticatedStaffContext;
  readonly alertId: string;
  readonly uow: UnitOfWorkManager;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<SystemHealthAlertEntity> {
  requireAllStaffPermissions(
    input.caller,
    ['operations.health.read', 'automation.manage'],
    input.correlationId,
  );
  const now = input.now ?? new Date();

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const updated = await repos.governance.acknowledgeHealthAlert({
        alertId: input.alertId,
        staffId: input.caller.staff.id,
        now,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'operations.health_alert_acknowledged',
        resourceType: 'system_health_alert',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          alertKey: updated.alertKey,
          severity: updated.severity,
        },
        outcome: 'success',
      });

      return updated;
    },
  );
}
