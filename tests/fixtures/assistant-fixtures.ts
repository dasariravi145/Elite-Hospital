import type {
  AiChatTelemetryEventEntity,
  AiChatUsageCounterEntity,
  AiPromptVersionEntity,
  AiResponseFeedbackEntity,
  ConversationSessionEntity,
} from '@/domain/assistant/types';
import { DomainError } from '@/domain/errors';
import type { AssistantRepository } from '@/repositories/assistant-interfaces';

export interface InMemoryAssistantDbState {
  sessions: ConversationSessionEntity[];
  promptVersions: AiPromptVersionEntity[];
  usageCounters: AiChatUsageCounterEntity[];
  telemetryEvents: AiChatTelemetryEventEntity[];
  feedback: AiResponseFeedbackEntity[];
}

export function createDefaultInMemoryAssistantState(): InMemoryAssistantDbState {
  const now = new Date('2026-11-26T00:00:00.000Z');
  return {
    sessions: [],
    promptVersions: [
      {
        id: 'aaaaaaaa-0000-4000-8000-000000000001',
        promptKey: 'elite_care_assistant',
        versionTag: 'prompt-v1',
        instructionBody:
          'Speak warmly, patiently, concisely, and respectfully as Elite Care Assistant for Elite Hospital, Tirupati. Answer strictly using the supplied <hospital_evidence_data> context blocks, prefer the patient language, preserve medical terms and consultant names, cite evidence IDs, and defer clinical or unverified requests to reception (077998 10077) or a qualified doctor.',
        status: 'ACTIVE',
        isActive: true,
        approvedByStaffId: 'staff-seed-reviewer',
        evaluationReference: 'baseline-initial-seed',
        rolledBackFromTag: null,
        createdAt: now,
        activatedAt: now,
      },
    ],
    usageCounters: [],
    telemetryEvents: [],
    feedback: [],
  };
}

export function buildInMemoryAssistantRepository(
  state: InMemoryAssistantDbState,
  nextUuid: () => string,
): AssistantRepository {
  return {
    async createSession(input) {
      const now = new Date();
      const created: ConversationSessionEntity = {
        id: nextUuid(),
        sessionTokenHash: input.sessionTokenHash,
        preferredLocale: input.preferredLocale,
        lastIntent: 'UNKNOWN',
        selectedSpecialitySlug: null,
        selectedConsultantSlug: null,
        recentSafeTurns: [],
        turnCount: 0,
        unsuccessfulTurnsCount: 0,
        status: 'ACTIVE',
        expiresAt: input.expiresAt,
        lastInteractionAt: now,
        createdAt: now,
      };
      state.sessions.push(created);
      return created;
    },

    async findSessionByTokenHash(sessionTokenHash) {
      return (
        state.sessions.find((s) => s.sessionTokenHash === sessionTokenHash) ?? null
      );
    },

    async updateSessionTurnState(input) {
      const idx = state.sessions.findIndex(
        (s) => s.sessionTokenHash === input.sessionTokenHash,
      );
      if (idx === -1) return null;
      const existing = state.sessions[idx]!;
      const updated: ConversationSessionEntity = {
        ...existing,
        preferredLocale: input.preferredLocale,
        lastIntent: input.lastIntent,
        selectedSpecialitySlug: input.selectedSpecialitySlug,
        selectedConsultantSlug: input.selectedConsultantSlug,
        recentSafeTurns: [...input.recentSafeTurns],
        turnCount: existing.turnCount + Math.max(0, input.incrementTurnCountBy),
        unsuccessfulTurnsCount: input.unsuccessfulTurnsCount,
        lastInteractionAt: input.lastInteractionAt,
      };
      state.sessions[idx] = updated;
      return updated;
    },

    async endSessionByTokenHash(sessionTokenHash, endedAt) {
      const idx = state.sessions.findIndex(
        (s) => s.sessionTokenHash === sessionTokenHash,
      );
      if (idx === -1) return null;
      const updated: ConversationSessionEntity = {
        ...state.sessions[idx]!,
        status: 'ENDED',
        lastInteractionAt: endedAt,
      };
      state.sessions[idx] = updated;
      return updated;
    },

    async purgeExpiredSessions(before) {
      const prev = state.sessions.length;
      state.sessions = state.sessions.filter((s) => s.expiresAt >= before);
      return prev - state.sessions.length;
    },

    async markSessionStatusIfExpired(sessionTokenHash, status) {
      const idx = state.sessions.findIndex(
        (s) => s.sessionTokenHash === sessionTokenHash,
      );
      if (idx >= 0) {
        state.sessions[idx] = { ...state.sessions[idx]!, status };
      }
    },

    async getActivePromptVersion(promptKey = 'elite_care_assistant') {
      return (
        state.promptVersions.find(
          (p) => p.promptKey === promptKey && p.isActive,
        ) ?? null
      );
    },

    async listPromptVersions(promptKey = 'elite_care_assistant') {
      return state.promptVersions
        .filter((p) => p.promptKey === promptKey)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },

    async upsertPromptVersion(input) {
      const now = new Date();
      const idx = state.promptVersions.findIndex(
        (p) => p.versionTag === input.versionTag,
      );
      if (idx >= 0) {
        const updated: AiPromptVersionEntity = {
          ...state.promptVersions[idx]!,
          instructionBody: input.instructionBody,
          status: input.status,
          approvedByStaffId: input.approvedByStaffId ?? null,
          evaluationReference: input.evaluationReference ?? null,
          rolledBackFromTag: input.rolledBackFromTag ?? null,
        };
        state.promptVersions[idx] = updated;
        return updated;
      }
      const created: AiPromptVersionEntity = {
        id: nextUuid(),
        promptKey: input.promptKey,
        versionTag: input.versionTag,
        instructionBody: input.instructionBody,
        status: input.status,
        isActive: input.isActive,
        approvedByStaffId: input.approvedByStaffId ?? null,
        evaluationReference: input.evaluationReference ?? null,
        rolledBackFromTag: input.rolledBackFromTag ?? null,
        createdAt: now,
        activatedAt: input.isActive ? now : null,
      };
      state.promptVersions.push(created);
      return created;
    },

    async activatePromptVersion(input) {
      const target = state.promptVersions.find(
        (p) => p.promptKey === input.promptKey && p.versionTag === input.versionTag,
      );
      if (!target) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: `Prompt version "${input.versionTag}" not found.`,
        });
      }
      if (target.status === 'DRAFT' || !target.approvedByStaffId) {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          internalMessage: 'Unreviewed prompt versions cannot be activated.',
        });
      }
      const now = new Date();
      state.promptVersions = state.promptVersions.map((p) => {
        if (p.promptKey !== input.promptKey) return p;
        if (p.id === target.id) {
          return {
            ...p,
            isActive: true,
            status: 'ACTIVE',
            approvedByStaffId: input.approvedByStaffId,
            activatedAt: now,
          };
        }
        if (p.isActive) {
          return { ...p, isActive: false, status: 'RETIRED' };
        }
        return p;
      });
      return state.promptVersions.find((p) => p.id === target.id)!;
    },

    async getOrCreateDailyChatUsageCounter(input) {
      const found = state.usageCounters.find(
        (u) =>
          u.usageDateIst === input.usageDateIst &&
          u.providerName === input.providerName &&
          u.modelId === input.modelId,
      );
      if (found) return found;
      const created: AiChatUsageCounterEntity = {
        id: nextUuid(),
        usageDateIst: input.usageDateIst,
        usageMonthIst: input.usageMonthIst,
        providerName: input.providerName,
        modelId: input.modelId,
        requestCount: 0,
        deterministicCount: 0,
        generationRequestCount: 0,
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostInr: 0,
        budgetExhaustedCount: 0,
        updatedAt: new Date(),
      };
      state.usageCounters.push(created);
      return created;
    },

    async getMonthlyChatUsageSummary(input) {
      const rows = state.usageCounters.filter(
        (u) =>
          u.usageMonthIst === input.usageMonthIst &&
          u.providerName === input.providerName &&
          u.modelId === input.modelId,
      );
      return rows.reduce(
        (acc, r) => ({
          requestCount: acc.requestCount + r.requestCount,
          deterministicCount: acc.deterministicCount + r.deterministicCount,
          generationRequestCount: acc.generationRequestCount + r.generationRequestCount,
          inputTokens: acc.inputTokens + r.inputTokens,
          outputTokens: acc.outputTokens + r.outputTokens,
          estimatedCostInr: Number((acc.estimatedCostInr + r.estimatedCostInr).toFixed(4)),
          budgetExhaustedCount: acc.budgetExhaustedCount + r.budgetExhaustedCount,
        }),
        {
          requestCount: 0,
          deterministicCount: 0,
          generationRequestCount: 0,
          inputTokens: 0,
          outputTokens: 0,
          estimatedCostInr: 0,
          budgetExhaustedCount: 0,
        },
      );
    },

    async incrementChatUsageCounter(input) {
      const existing = await this.getOrCreateDailyChatUsageCounter({
        usageDateIst: input.usageDateIst,
        usageMonthIst: input.usageMonthIst,
        providerName: input.providerName,
        modelId: input.modelId,
      });
      const idx = state.usageCounters.findIndex((u) => u.id === existing.id);
      const updated: AiChatUsageCounterEntity = {
        ...existing,
        requestCount: existing.requestCount + Math.max(0, input.addRequests),
        deterministicCount:
          existing.deterministicCount + Math.max(0, input.addDeterministic),
        generationRequestCount:
          existing.generationRequestCount + Math.max(0, input.addGenerationRequests),
        inputTokens: existing.inputTokens + Math.max(0, input.addInputTokens),
        outputTokens: existing.outputTokens + Math.max(0, input.addOutputTokens),
        estimatedCostInr: Number(
          (existing.estimatedCostInr + Math.max(0, input.addCostInr)).toFixed(4),
        ),
        budgetExhaustedCount:
          existing.budgetExhaustedCount + Math.max(0, input.addBudgetExhausted ?? 0),
        updatedAt: new Date(),
      };
      state.usageCounters[idx] = updated;
      return updated;
    },

    async recordChatTelemetryEvent(input) {
      const created: AiChatTelemetryEventEntity = {
        id: nextUuid(),
        ...input,
        recordedAt: new Date(),
      };
      state.telemetryEvents.push(created);
      return created;
    },

    async listRecentTelemetryEvents(limit = 200) {
      return [...state.telemetryEvents]
        .sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime())
        .slice(0, limit);
    },

    async submitResponseFeedback(input) {
      const idx = state.feedback.findIndex(
        (f) =>
          f.responseId === input.responseId && f.sessionIdHash === input.sessionIdHash,
      );
      if (idx >= 0) {
        const updated: AiResponseFeedbackEntity = {
          ...state.feedback[idx]!,
          ratingCategory: input.ratingCategory,
          locale: input.locale,
        };
        state.feedback[idx] = updated;
        return updated;
      }
      const created: AiResponseFeedbackEntity = {
        id: nextUuid(),
        ...input,
        reviewStatus: 'pending',
        reviewedByStaffId: null,
        reviewedAt: null,
        createdAt: new Date(),
      };
      state.feedback.push(created);
      return created;
    },

    async listFeedback(filter) {
      return state.feedback
        .filter((f) => {
          if (filter?.ratingCategory && f.ratingCategory !== filter.ratingCategory) {
            return false;
          }
          if (filter?.reviewStatus && f.reviewStatus !== filter.reviewStatus) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, filter?.limit ?? 50);
    },
  };
}
