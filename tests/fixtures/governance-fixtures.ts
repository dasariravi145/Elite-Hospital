import type { AssistantRepository } from '@/repositories/assistant-interfaces';
import type {
  AiEvaluationRunEntity,
  FeedbackTriageTaskEntity,
  HospitalAssistantSettingsEntity,
  HospitalBudgetSettingsEntity,
  ProviderConnectivityCheckEntity,
  SystemHealthAlertEntity,
} from '@/domain/governance/types';
import { DomainError } from '@/domain/errors';
import type { GovernanceOperationsRepository } from '@/repositories/governance-interfaces';
import type { InMemoryAssistantDbState } from './assistant-fixtures';

export interface InMemoryGovernanceDbState {
  assistantSettings: HospitalAssistantSettingsEntity;
  budgetSettings: HospitalBudgetSettingsEntity;
  feedbackTriageTasks: FeedbackTriageTaskEntity[];
  evaluationRuns: AiEvaluationRunEntity[];
  providerChecks: ProviderConnectivityCheckEntity[];
  healthAlerts: SystemHealthAlertEntity[];
}

export function createDefaultInMemoryGovernanceState(): InMemoryGovernanceDbState {
  const now = new Date('2026-11-26T00:00:00.000Z');
  return {
    assistantSettings: {
      id: 'ggggggg1-0000-4000-8000-000000000001',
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
      updatedAt: now,
      version: 1,
    },
    budgetSettings: {
      id: 'ggggggg2-0000-4000-8000-000000000001',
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
      updatedAt: now,
      version: 1,
    },
    feedbackTriageTasks: [],
    evaluationRuns: [],
    providerChecks: [],
    healthAlerts: [],
  };
}

export function buildInMemoryGovernanceRepository(
  state: InMemoryGovernanceDbState,
  assistantState: InMemoryAssistantDbState,
  nextUuid: () => string,
  _assistantRepo?: AssistantRepository,
): GovernanceOperationsRepository {
  return {
    async getAssistantSettings() {
      return state.assistantSettings;
    },

    async updateAssistantSettingsWithOptimisticLock(input) {
      if (state.assistantSettings.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Assistant settings version mismatch.',
        });
      }
      state.assistantSettings = {
        ...state.assistantSettings,
        ...input.patch,
        updatedAt: input.now,
        version: state.assistantSettings.version + 1,
      };
      return state.assistantSettings;
    },

    async getBudgetSettings() {
      return state.budgetSettings;
    },

    async updateBudgetSettingsWithOptimisticLock(input) {
      if (state.budgetSettings.version !== input.expectedVersion) {
        throw new DomainError({
          code: 'CONCURRENT_MODIFICATION',
          internalMessage: 'Budget settings version mismatch.',
        });
      }
      state.budgetSettings = {
        ...state.budgetSettings,
        ...input.patch,
        updatedAt: input.now,
        version: state.budgetSettings.version + 1,
      };
      return state.budgetSettings;
    },

    async markFeedbackReviewedAndUpsertTriage(input) {
      const fbIdx = assistantState.feedback.findIndex(
        (f) => f.id === input.feedbackId,
      );
      if (fbIdx < 0) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Feedback item not found for triage review.',
        });
      }
      const fb = assistantState.feedback[fbIdx]!;
      assistantState.feedback[fbIdx] = {
        ...fb,
        reviewStatus: 'reviewed',
        reviewedByStaffId: input.staffId,
        reviewedAt: input.now,
      };

      const existingIdx = state.feedbackTriageTasks.findIndex(
        (t) => t.feedbackId === input.feedbackId,
      );
      if (existingIdx >= 0) {
        const current = state.feedbackTriageTasks[existingIdx]!;
        const updated: FeedbackTriageTaskEntity = {
          ...current,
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
        };
        state.feedbackTriageTasks[existingIdx] = updated;
        return updated;
      }

      const created: FeedbackTriageTaskEntity = {
        id: nextUuid(),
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
        createdAt: input.now,
        updatedAt: input.now,
      };
      state.feedbackTriageTasks.push(created);
      return created;
    },

    async listFeedbackTriageTasks() {
      return [...state.feedbackTriageTasks].sort(
        (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime(),
      );
    },

    async createEvaluationRun(input) {
      const created: AiEvaluationRunEntity = {
        id: nextUuid(),
        suiteName: input.suiteName,
        scopeCategory: input.scopeCategory,
        status: input.status,
        totalCases: input.totalCases,
        passedCases: input.passedCases,
        failedCases: input.failedCases,
        avgLatencyMs: input.avgLatencyMs,
        totalTokens: input.totalTokens,
        estimatedCostInr: input.estimatedCostInr,
        dimensions: [...input.dimensions],
        triggeredByStaffId: input.triggeredByStaffId,
        completedAt: input.completedAt,
        createdAt: new Date(),
      };
      state.evaluationRuns.push(created);
      return created;
    },

    async listEvaluationRuns(limit = 20) {
      return [...state.evaluationRuns]
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, limit);
    },

    async upsertProviderConnectivityCheck(input) {
      const idx = state.providerChecks.findIndex(
        (c) => c.providerKey === input.providerKey,
      );
      if (idx >= 0) {
        const updated: ProviderConnectivityCheckEntity = {
          ...state.providerChecks[idx]!,
          lastCheckStatus: input.lastCheckStatus,
          latencyMs: input.latencyMs,
          sanitizedErrorCode: input.sanitizedErrorCode,
          checkedByStaffId: input.checkedByStaffId,
          checkedAt: input.checkedAt,
        };
        state.providerChecks[idx] = updated;
        return updated;
      }
      const created: ProviderConnectivityCheckEntity = {
        id: nextUuid(),
        providerKey: input.providerKey,
        lastCheckStatus: input.lastCheckStatus,
        latencyMs: input.latencyMs,
        sanitizedErrorCode: input.sanitizedErrorCode,
        checkedByStaffId: input.checkedByStaffId,
        checkedAt: input.checkedAt,
      };
      state.providerChecks.push(created);
      return created;
    },

    async listProviderConnectivityChecks() {
      return [...state.providerChecks];
    },

    async upsertHealthAlertWithCooldown(input) {
      const idx = state.healthAlerts.findIndex((a) => a.alertKey === input.alertKey);
      const nextCooldown = new Date(
        input.now.getTime() + Math.max(1, input.cooldownMinutes) * 60_000,
      );

      if (idx >= 0) {
        const current = state.healthAlerts[idx]!;
        const withinCooldown =
          current.cooldownUntil &&
          current.cooldownUntil.getTime() > input.now.getTime();
        if (withinCooldown && current.status === 'ACKNOWLEDGED') {
          return current;
        }
        const updated: SystemHealthAlertEntity = {
          ...current,
          severity: input.severity,
          summaryText: input.summaryText,
          occurrenceCount: withinCooldown
            ? current.occurrenceCount
            : current.occurrenceCount + 1,
          lastDetectedAt: input.now,
          cooldownUntil: withinCooldown ? current.cooldownUntil : nextCooldown,
          status: current.status === 'RESOLVED' ? 'ACTIVE' : current.status,
        };
        state.healthAlerts[idx] = updated;
        return updated;
      }

      const created: SystemHealthAlertEntity = {
        id: nextUuid(),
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
        acknowledgedByStaffId: null,
        acknowledgedAt: null,
      };
      state.healthAlerts.push(created);
      return created;
    },

    async listHealthAlerts() {
      return [...state.healthAlerts].sort(
        (a, b) => b.lastDetectedAt.getTime() - a.lastDetectedAt.getTime(),
      );
    },

    async acknowledgeHealthAlert(input) {
      const idx = state.healthAlerts.findIndex((a) => a.id === input.alertId);
      if (idx < 0) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Health alert not found for acknowledgement.',
        });
      }
      const updated: SystemHealthAlertEntity = {
        ...state.healthAlerts[idx]!,
        status: 'ACKNOWLEDGED',
        acknowledgedByStaffId: input.staffId,
        acknowledgedAt: input.now,
      };
      state.healthAlerts[idx] = updated;
      return updated;
    },
  };
}
