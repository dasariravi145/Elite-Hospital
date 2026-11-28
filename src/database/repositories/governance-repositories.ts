import { desc, eq, sql } from 'drizzle-orm';
import {
  aiEvaluationRuns,
  aiFeedbackTriageTasks,
  aiResponseFeedback,
  hospitalAssistantSettings,
  hospitalBudgetSettings,
  providerConnectivityChecks,
  systemHealthAlerts,
} from '@/database/schema';
import type {
  AiEvaluationRunEntity,
  EvaluationDimensionResult,
  EvaluationRunStatus,
  FeedbackResolutionCategory,
  FeedbackTriageTaskEntity,
  FeedbackTriageTaskStatus,
  HealthAlertSeverity,
  HospitalAssistantSettingsEntity,
  HospitalBudgetSettingsEntity,
  ProviderConnectivityCheckEntity,
  ProviderConnectivityStatus,
  SystemHealthAlertEntity,
} from '@/domain/governance/types';
import { DomainError } from '@/domain/errors';
import type { GovernanceOperationsRepository } from '@/repositories/governance-interfaces';
import type { Locale } from '@/types/i18n';
import type { DrizzleQueryRunner } from './hospital-content-repositories';

const DEFAULT_ASSISTANT_SETTINGS: Omit<
  HospitalAssistantSettingsEntity,
  'id' | 'updatedAt'
> = {
  singletonKey: 'elite_care_assistant',
  displayNameEn: 'Elite Care Assistant',
  displayNameTe: 'ఎలైట్ కేర్ అసిస్టెంట్',
  welcomeMessageEn:
    'Namaste! Welcome to Elite Care Assistant for Elite Hospital, Tirupati. How may I assist you with doctor profiles, OPD timings, or booking information?',
  welcomeMessageTe:
    'నమస్కారం! ఎలైట్ హాస్పిటల్, తిరుపతి సహాయక అసిస్టెంట్‌కు స్వాగతం. వైద్యులు, ఓపీడీ సమయాలు లేదా అపాయింట్‌మెంట్ వివరాలతో నేను ఎలా సహాయం చేయగలను?',
  fallbackMessageEn:
    'I do not have verified information on that specific request right now. Please contact Elite Hospital reception at 077998 10077 during OPD hours.',
  fallbackMessageTe:
    'ఈ అంశంపై నిర్ధారించబడిన సమాచారం ప్రస్తుతం అందుబాటులో లేదు. దయచేసి ఎలైట్ హాస్పిటల్ రిసెప్షన్‌ను 077998 10077 ద్వారా సంప్రదించండి.',
  assistantEnabled: false,
  deterministicOnlyMode: true,
  externalGenerationEnabled: false,
  feedbackEnabled: true,
  preferredDefaultLocale: 'en',
  maxTurnsPerSession: 20,
  maxContextTokens: 2200,
  maxOutputTokens: 350,
  requestTimeoutMs: 12000,
  updatedByStaffId: null,
  version: 1,
};

const DEFAULT_BUDGET_SETTINGS: Omit<
  HospitalBudgetSettingsEntity,
  'id' | 'updatedAt'
> = {
  singletonKey: 'default',
  dailyAiRequestLimit: 1000,
  dailyEmbeddingLimit: 5000,
  monthlyAiCostLimitInr: 1000,
  dailyCommunicationLimit: 1000,
  monthlyCommunicationCostLimitInr: 1500,
  whatsappDailyLimit: 600,
  smsDailyLimit: 200,
  emailDailyLimit: 600,
  maxConcurrentRequests: 10,
  communicationMaxRetries: 3,
  warningThreshold70Pct: true,
  warningThreshold90Pct: true,
  warningThreshold100Pct: true,
  reminderEnabled: false,
  reminderLeadHours: 24,
  secondReminderEnabled: false,
  secondReminderLeadHours: 2,
  updatedByStaffId: null,
  version: 1,
};

export class DrizzleGovernanceOperationsRepository
  implements GovernanceOperationsRepository
{
  constructor(private readonly db: DrizzleQueryRunner) {}

  async getAssistantSettings(): Promise<HospitalAssistantSettingsEntity> {
    const existing = await this.db
      .select()
      .from(hospitalAssistantSettings)
      .where(eq(hospitalAssistantSettings.singletonKey, 'elite_care_assistant'))
      .limit(1);

    if (existing[0]) {
      return existing[0];
    }

    const [created] = await this.db
      .insert(hospitalAssistantSettings)
      .values({ ...DEFAULT_ASSISTANT_SETTINGS })
      .onConflictDoNothing({ target: hospitalAssistantSettings.singletonKey })
      .returning();

    if (created) {
      return created;
    }

    const retried = await this.db
      .select()
      .from(hospitalAssistantSettings)
      .where(eq(hospitalAssistantSettings.singletonKey, 'elite_care_assistant'))
      .limit(1);
    return retried[0]!;
  }

  async updateAssistantSettingsWithOptimisticLock(input: {
    readonly expectedVersion: number;
    readonly patch: {
      readonly displayNameEn: string;
      readonly displayNameTe: string;
      readonly welcomeMessageEn: string;
      readonly welcomeMessageTe: string;
      readonly fallbackMessageEn: string;
      readonly fallbackMessageTe: string;
      readonly assistantEnabled: boolean;
      readonly deterministicOnlyMode: boolean;
      readonly externalGenerationEnabled: boolean;
      readonly feedbackEnabled: boolean;
      readonly preferredDefaultLocale: Locale;
      readonly maxTurnsPerSession: number;
      readonly maxContextTokens: number;
      readonly maxOutputTokens: number;
      readonly requestTimeoutMs: number;
      readonly updatedByStaffId: string;
    };
    readonly now: Date;
  }): Promise<HospitalAssistantSettingsEntity> {
    await this.getAssistantSettings();
    const updated = await this.db
      .update(hospitalAssistantSettings)
      .set({
        ...input.patch,
        updatedAt: input.now,
        version: input.expectedVersion + 1,
      })
      .where(
        sql`${hospitalAssistantSettings.singletonKey} = 'elite_care_assistant' AND ${hospitalAssistantSettings.version} = ${input.expectedVersion}`,
      )
      .returning();

    if (!updated[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Assistant settings modified concurrently by another administrator.',
      });
    }

    return updated[0];
  }

  async getBudgetSettings(): Promise<HospitalBudgetSettingsEntity> {
    const existing = await this.db
      .select()
      .from(hospitalBudgetSettings)
      .where(eq(hospitalBudgetSettings.singletonKey, 'default'))
      .limit(1);

    if (existing[0]) {
      return {
        ...existing[0],
        monthlyAiCostLimitInr: Number(existing[0].monthlyAiCostLimitInr),
        monthlyCommunicationCostLimitInr: Number(
          existing[0].monthlyCommunicationCostLimitInr,
        ),
      };
    }

    const [created] = await this.db
      .insert(hospitalBudgetSettings)
      .values({ ...DEFAULT_BUDGET_SETTINGS })
      .onConflictDoNothing({ target: hospitalBudgetSettings.singletonKey })
      .returning();

    const row =
      created ??
      (
        await this.db
          .select()
          .from(hospitalBudgetSettings)
          .where(eq(hospitalBudgetSettings.singletonKey, 'default'))
          .limit(1)
      )[0]!;

    return {
      ...row,
      monthlyAiCostLimitInr: Number(row.monthlyAiCostLimitInr),
      monthlyCommunicationCostLimitInr: Number(row.monthlyCommunicationCostLimitInr),
    };
  }

  async updateBudgetSettingsWithOptimisticLock(input: {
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
      readonly reminderEnabled: boolean;
      readonly reminderLeadHours: number;
      readonly secondReminderEnabled: boolean;
      readonly secondReminderLeadHours: number;
      readonly updatedByStaffId: string;
    };
    readonly now: Date;
  }): Promise<HospitalBudgetSettingsEntity> {
    await this.getBudgetSettings();
    const updated = await this.db
      .update(hospitalBudgetSettings)
      .set({
        ...input.patch,
        updatedAt: input.now,
        version: input.expectedVersion + 1,
      })
      .where(
        sql`${hospitalBudgetSettings.singletonKey} = 'default' AND ${hospitalBudgetSettings.version} = ${input.expectedVersion}`,
      )
      .returning();

    if (!updated[0]) {
      throw new DomainError({
        code: 'CONCURRENT_MODIFICATION',
        internalMessage: 'Budget settings updated concurrently by another administrator.',
      });
    }

    return {
      ...updated[0],
      monthlyAiCostLimitInr: Number(updated[0].monthlyAiCostLimitInr),
      monthlyCommunicationCostLimitInr: Number(
        updated[0].monthlyCommunicationCostLimitInr,
      ),
    };
  }

  async markFeedbackReviewedAndUpsertTriage(input: {
    readonly feedbackId: string;
    readonly resolutionCategory: FeedbackResolutionCategory;
    readonly taskStatus: FeedbackTriageTaskStatus;
    readonly affectedSourceId: string | null;
    readonly cmsCorrectionNote: string | null;
    readonly staffId: string;
    readonly now: Date;
  }): Promise<FeedbackTriageTaskEntity> {
    const updatedFeedback = await this.db
      .update(aiResponseFeedback)
      .set({
        reviewStatus: 'reviewed',
        reviewedByStaffId: input.staffId,
        reviewedAt: input.now,
      })
      .where(eq(aiResponseFeedback.id, input.feedbackId))
      .returning({ id: aiResponseFeedback.id });

    if (!updatedFeedback[0]) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Feedback item not found for triage review.',
      });
    }

    const [task] = await this.db
      .insert(aiFeedbackTriageTasks)
      .values({
        feedbackId: input.feedbackId,
        resolutionCategory: input.resolutionCategory,
        taskStatus: input.taskStatus,
        affectedSourceId: input.affectedSourceId,
        cmsCorrectionNote: input.cmsCorrectionNote,
        createdByStaffId: input.staffId,
        resolvedByStaffId:
          input.taskStatus === 'RESOLVED' ||
          input.taskStatus === 'REVIEWED_NO_ACTION'
            ? input.staffId
            : null,
        updatedAt: input.now,
      })
      .onConflictDoUpdate({
        target: aiFeedbackTriageTasks.feedbackId,
        set: {
          resolutionCategory: input.resolutionCategory,
          taskStatus: input.taskStatus,
          affectedSourceId: input.affectedSourceId,
          cmsCorrectionNote: input.cmsCorrectionNote,
          resolvedByStaffId:
            input.taskStatus === 'RESOLVED' ||
            input.taskStatus === 'REVIEWED_NO_ACTION'
              ? input.staffId
              : null,
          updatedAt: input.now,
        },
      })
      .returning();

    return task!;
  }

  async listFeedbackTriageTasks(): Promise<ReadonlyArray<FeedbackTriageTaskEntity>> {
    return this.db
      .select()
      .from(aiFeedbackTriageTasks)
      .orderBy(desc(aiFeedbackTriageTasks.updatedAt))
      .limit(200);
  }

  async createEvaluationRun(input: {
    readonly suiteName: string;
    readonly scopeCategory: string;
    readonly status: EvaluationRunStatus;
    readonly totalCases: number;
    readonly passedCases: number;
    readonly failedCases: number;
    readonly avgLatencyMs: number | null;
    readonly totalTokens: number;
    readonly estimatedCostInr: number;
    readonly dimensions: ReadonlyArray<EvaluationDimensionResult>;
    readonly triggeredByStaffId: string | null;
    readonly completedAt: Date | null;
  }): Promise<AiEvaluationRunEntity> {
    const [row] = await this.db
      .insert(aiEvaluationRuns)
      .values({
        suiteName: input.suiteName,
        scopeCategory: input.scopeCategory,
        status: input.status,
        totalCases: input.totalCases,
        passedCases: input.passedCases,
        failedCases: input.failedCases,
        avgLatencyMs: input.avgLatencyMs,
        totalTokens: input.totalTokens,
        estimatedCostInr: Number(input.estimatedCostInr.toFixed(4)),
        dimensionsJson: [...input.dimensions],
        triggeredByStaffId: input.triggeredByStaffId,
        completedAt: input.completedAt,
      })
      .returning();

    return {
      ...row!,
      estimatedCostInr: Number(row!.estimatedCostInr),
      dimensions: row!.dimensionsJson ?? [],
    };
  }

  async listEvaluationRuns(limit = 20): Promise<ReadonlyArray<AiEvaluationRunEntity>> {
    const safeLimit = Math.max(1, Math.min(50, Math.trunc(limit)));
    const rows = await this.db
      .select()
      .from(aiEvaluationRuns)
      .orderBy(desc(aiEvaluationRuns.createdAt))
      .limit(safeLimit);

    return rows.map((r) => ({
      ...r,
      estimatedCostInr: Number(r.estimatedCostInr),
      dimensions: r.dimensionsJson ?? [],
    }));
  }

  async upsertProviderConnectivityCheck(input: {
    readonly providerKey: string;
    readonly lastCheckStatus: ProviderConnectivityStatus;
    readonly latencyMs: number | null;
    readonly sanitizedErrorCode: string | null;
    readonly checkedByStaffId: string | null;
    readonly checkedAt: Date;
  }): Promise<ProviderConnectivityCheckEntity> {
    const [row] = await this.db
      .insert(providerConnectivityChecks)
      .values({
        providerKey: input.providerKey,
        lastCheckStatus: input.lastCheckStatus,
        latencyMs: input.latencyMs,
        sanitizedErrorCode: input.sanitizedErrorCode,
        checkedByStaffId: input.checkedByStaffId,
        checkedAt: input.checkedAt,
      })
      .onConflictDoUpdate({
        target: providerConnectivityChecks.providerKey,
        set: {
          lastCheckStatus: input.lastCheckStatus,
          latencyMs: input.latencyMs,
          sanitizedErrorCode: input.sanitizedErrorCode,
          checkedByStaffId: input.checkedByStaffId,
          checkedAt: input.checkedAt,
        },
      })
      .returning();

    return row!;
  }

  async listProviderConnectivityChecks(): Promise<
    ReadonlyArray<ProviderConnectivityCheckEntity>
  > {
    return this.db.select().from(providerConnectivityChecks);
  }

  async upsertHealthAlertWithCooldown(input: {
    readonly alertKey: string;
    readonly category: string;
    readonly severity: HealthAlertSeverity;
    readonly summaryText: string;
    readonly sourceEntityType: string | null;
    readonly sourceEntityId: string | null;
    readonly cooldownMinutes: number;
    readonly now: Date;
  }): Promise<SystemHealthAlertEntity> {
    const existing = await this.db
      .select()
      .from(systemHealthAlerts)
      .where(eq(systemHealthAlerts.alertKey, input.alertKey))
      .limit(1);

    const nextCooldown = new Date(
      input.now.getTime() + Math.max(1, input.cooldownMinutes) * 60_000,
    );

    if (existing[0]) {
      const withinCooldown =
        existing[0].cooldownUntil &&
        existing[0].cooldownUntil.getTime() > input.now.getTime();
      if (withinCooldown && existing[0].status === 'ACKNOWLEDGED') {
        return existing[0];
      }

      const [updated] = await this.db
        .update(systemHealthAlerts)
        .set({
          severity: input.severity,
          summaryText: input.summaryText,
          occurrenceCount: withinCooldown
            ? existing[0].occurrenceCount
            : existing[0].occurrenceCount + 1,
          lastDetectedAt: input.now,
          cooldownUntil: withinCooldown ? existing[0].cooldownUntil : nextCooldown,
          status:
            existing[0].status === 'RESOLVED' ? 'ACTIVE' : existing[0].status,
        })
        .where(eq(systemHealthAlerts.id, existing[0].id))
        .returning();

      return updated!;
    }

    const [created] = await this.db
      .insert(systemHealthAlerts)
      .values({
        alertKey: input.alertKey,
        category: input.category,
        severity: input.severity,
        summaryText: input.summaryText,
        sourceEntityType: input.sourceEntityType,
        sourceEntityId: input.sourceEntityId,
        occurrenceCount: 1,
        firstDetectedAt: input.now,
        lastDetectedAt: input.now,
        cooldownUntil: nextCooldown,
        status: 'ACTIVE',
      })
      .returning();

    return created!;
  }

  async listHealthAlerts(): Promise<ReadonlyArray<SystemHealthAlertEntity>> {
    return this.db
      .select()
      .from(systemHealthAlerts)
      .orderBy(desc(systemHealthAlerts.lastDetectedAt))
      .limit(100);
  }

  async acknowledgeHealthAlert(input: {
    readonly alertId: string;
    readonly staffId: string;
    readonly now: Date;
  }): Promise<SystemHealthAlertEntity> {
    const [updated] = await this.db
      .update(systemHealthAlerts)
      .set({
        status: 'ACKNOWLEDGED',
        acknowledgedByStaffId: input.staffId,
        acknowledgedAt: input.now,
      })
      .where(eq(systemHealthAlerts.id, input.alertId))
      .returning();

    if (!updated) {
      throw new DomainError({
        code: 'RESOURCE_NOT_FOUND',
        internalMessage: 'Health alert not found for acknowledgement.',
      });
    }

    return updated;
  }
}
