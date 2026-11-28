import { and, desc, eq, lt, sql } from 'drizzle-orm';
import type {
  AiChatTelemetryEventEntity,
  AiChatUsageCounterEntity,
  AiPromptVersionEntity,
  AiResponseFeedbackEntity,
  AssistantAnswerType,
  AssistantIntentCode,
  AssistantSafetyClassification,
  ConversationResolutionPath,
  ConversationSessionEntity,
  ConversationSessionStatus,
  FeedbackRatingCategory,
  PromptVersionStatus,
  SanitizedConversationTurn,
} from '@/domain/assistant/types';
import { DomainError } from '@/domain/errors';
import type { AssistantRepository } from '@/repositories/assistant-interfaces';
import type { SpecialitySlug } from '@/types/hospital';
import type { Locale } from '@/types/i18n';
import {
  aiChatTelemetryEvents,
  aiChatUsageCounters,
  aiPromptVersions,
  aiResponseFeedback,
  conversationSessions,
} from '../schema/ai-chat';
import type { DrizzleQueryRunner } from './hospital-content-repositories';

function mapSessionRow(
  r: typeof conversationSessions.$inferSelect,
): ConversationSessionEntity {
  return {
    id: r.id,
    sessionTokenHash: r.sessionTokenHash,
    preferredLocale: r.preferredLocale,
    lastIntent: r.lastIntent,
    selectedSpecialitySlug: r.selectedSpecialitySlug,
    selectedConsultantSlug: r.selectedConsultantSlug,
    recentSafeTurns: r.recentSafeTurnsJson ?? [],
    turnCount: r.turnCount,
    unsuccessfulTurnsCount: r.unsuccessfulTurnsCount,
    status: r.status,
    expiresAt: r.expiresAt,
    lastInteractionAt: r.lastInteractionAt,
    createdAt: r.createdAt,
  };
}

export class DrizzleAssistantRepository implements AssistantRepository {
  constructor(private readonly db: DrizzleQueryRunner) {}

  async createSession(input: {
    readonly sessionTokenHash: string;
    readonly preferredLocale: Locale;
    readonly expiresAt: Date;
  }): Promise<ConversationSessionEntity> {
    const [inserted] = await this.db
      .insert(conversationSessions)
      .values({
        sessionTokenHash: input.sessionTokenHash,
        preferredLocale: input.preferredLocale,
        lastIntent: 'UNKNOWN',
        recentSafeTurnsJson: [],
        turnCount: 0,
        unsuccessfulTurnsCount: 0,
        status: 'ACTIVE',
        expiresAt: input.expiresAt,
      })
      .returning();
    return mapSessionRow(inserted!);
  }

  async findSessionByTokenHash(
    sessionTokenHash: string,
  ): Promise<ConversationSessionEntity | null> {
    const rows = await this.db
      .select()
      .from(conversationSessions)
      .where(eq(conversationSessions.sessionTokenHash, sessionTokenHash))
      .limit(1);
    return rows[0] ? mapSessionRow(rows[0]) : null;
  }

  async updateSessionTurnState(input: {
    readonly sessionTokenHash: string;
    readonly preferredLocale: Locale;
    readonly lastIntent: AssistantIntentCode;
    readonly selectedSpecialitySlug: SpecialitySlug | null;
    readonly selectedConsultantSlug: string | null;
    readonly recentSafeTurns: ReadonlyArray<SanitizedConversationTurn>;
    readonly incrementTurnCountBy: number;
    readonly unsuccessfulTurnsCount: number;
    readonly lastInteractionAt: Date;
  }): Promise<ConversationSessionEntity | null> {
    const [updated] = await this.db
      .update(conversationSessions)
      .set({
        preferredLocale: input.preferredLocale,
        lastIntent: input.lastIntent,
        selectedSpecialitySlug: input.selectedSpecialitySlug,
        selectedConsultantSlug: input.selectedConsultantSlug,
        recentSafeTurnsJson: [...input.recentSafeTurns],
        turnCount: sql`${conversationSessions.turnCount} + ${Math.max(0, input.incrementTurnCountBy)}`,
        unsuccessfulTurnsCount: input.unsuccessfulTurnsCount,
        lastInteractionAt: input.lastInteractionAt,
      })
      .where(eq(conversationSessions.sessionTokenHash, input.sessionTokenHash))
      .returning();
    return updated ? mapSessionRow(updated) : null;
  }

  async endSessionByTokenHash(
    sessionTokenHash: string,
    endedAt: Date,
  ): Promise<ConversationSessionEntity | null> {
    const [updated] = await this.db
      .update(conversationSessions)
      .set({
        status: 'ENDED',
        lastInteractionAt: endedAt,
      })
      .where(eq(conversationSessions.sessionTokenHash, sessionTokenHash))
      .returning();
    return updated ? mapSessionRow(updated) : null;
  }

  async purgeExpiredSessions(before: Date): Promise<number> {
    const deleted = await this.db
      .delete(conversationSessions)
      .where(lt(conversationSessions.expiresAt, before))
      .returning({ id: conversationSessions.id });
    return deleted.length;
  }

  async markSessionStatusIfExpired(
    sessionTokenHash: string,
    status: ConversationSessionStatus,
  ): Promise<void> {
    await this.db
      .update(conversationSessions)
      .set({ status })
      .where(eq(conversationSessions.sessionTokenHash, sessionTokenHash));
  }

  async getActivePromptVersion(
    promptKey = 'elite_care_assistant',
  ): Promise<AiPromptVersionEntity | null> {
    const rows = await this.db
      .select()
      .from(aiPromptVersions)
      .where(
        and(
          eq(aiPromptVersions.promptKey, promptKey),
          eq(aiPromptVersions.isActive, true),
        ),
      )
      .limit(1);
    return rows[0] ?? null;
  }

  async listPromptVersions(
    promptKey = 'elite_care_assistant',
  ): Promise<ReadonlyArray<AiPromptVersionEntity>> {
    return this.db
      .select()
      .from(aiPromptVersions)
      .where(eq(aiPromptVersions.promptKey, promptKey))
      .orderBy(desc(aiPromptVersions.createdAt));
  }

  async upsertPromptVersion(input: {
    readonly promptKey: string;
    readonly versionTag: string;
    readonly instructionBody: string;
    readonly status: PromptVersionStatus;
    readonly isActive: boolean;
    readonly approvedByStaffId?: string | null;
    readonly evaluationReference?: string | null;
    readonly rolledBackFromTag?: string | null;
  }): Promise<AiPromptVersionEntity> {
    const [row] = await this.db
      .insert(aiPromptVersions)
      .values({
        promptKey: input.promptKey,
        versionTag: input.versionTag,
        instructionBody: input.instructionBody,
        status: input.status,
        isActive: input.isActive,
        approvedByStaffId: input.approvedByStaffId ?? null,
        evaluationReference: input.evaluationReference ?? null,
        rolledBackFromTag: input.rolledBackFromTag ?? null,
        activatedAt: input.isActive ? new Date() : null,
      })
      .onConflictDoUpdate({
        target: aiPromptVersions.versionTag,
        set: {
          instructionBody: input.instructionBody,
          status: input.status,
          approvedByStaffId: input.approvedByStaffId ?? null,
          evaluationReference: input.evaluationReference ?? null,
          rolledBackFromTag: input.rolledBackFromTag ?? null,
        },
      })
      .returning();
    return row!;
  }

  async activatePromptVersion(input: {
    readonly promptKey: string;
    readonly versionTag: string;
    readonly approvedByStaffId: string;
  }): Promise<AiPromptVersionEntity> {
    const existingRows = await this.db
      .select()
      .from(aiPromptVersions)
      .where(
        and(
          eq(aiPromptVersions.promptKey, input.promptKey),
          eq(aiPromptVersions.versionTag, input.versionTag),
        ),
      )
      .limit(1);
    const target = existingRows[0];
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

    await this.db
      .update(aiPromptVersions)
      .set({ isActive: false, status: 'RETIRED' })
      .where(
        and(
          eq(aiPromptVersions.promptKey, input.promptKey),
          eq(aiPromptVersions.isActive, true),
        ),
      );

    const [activated] = await this.db
      .update(aiPromptVersions)
      .set({
        isActive: true,
        status: 'ACTIVE',
        approvedByStaffId: input.approvedByStaffId,
        activatedAt: new Date(),
      })
      .where(eq(aiPromptVersions.id, target.id))
      .returning();

    return activated!;
  }

  async getOrCreateDailyChatUsageCounter(input: {
    readonly usageDateIst: string;
    readonly usageMonthIst: string;
    readonly providerName: string;
    readonly modelId: string;
  }): Promise<AiChatUsageCounterEntity> {
    const found = await this.db
      .select()
      .from(aiChatUsageCounters)
      .where(
        and(
          eq(aiChatUsageCounters.usageDateIst, input.usageDateIst),
          eq(aiChatUsageCounters.providerName, input.providerName),
          eq(aiChatUsageCounters.modelId, input.modelId),
        ),
      )
      .limit(1);
    if (found[0]) return found[0];

    const inserted = await this.db
      .insert(aiChatUsageCounters)
      .values({
        usageDateIst: input.usageDateIst,
        usageMonthIst: input.usageMonthIst,
        providerName: input.providerName,
        modelId: input.modelId,
      })
      .onConflictDoNothing()
      .returning();
    if (inserted[0]) return inserted[0];

    const reselect = await this.db
      .select()
      .from(aiChatUsageCounters)
      .where(
        and(
          eq(aiChatUsageCounters.usageDateIst, input.usageDateIst),
          eq(aiChatUsageCounters.providerName, input.providerName),
          eq(aiChatUsageCounters.modelId, input.modelId),
        ),
      )
      .limit(1);
    return reselect[0]!;
  }

  async getMonthlyChatUsageSummary(input: {
    readonly usageMonthIst: string;
    readonly providerName: string;
    readonly modelId: string;
  }): Promise<{
    readonly requestCount: number;
    readonly deterministicCount: number;
    readonly generationRequestCount: number;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly estimatedCostInr: number;
    readonly budgetExhaustedCount: number;
  }> {
    const rows = await this.db
      .select()
      .from(aiChatUsageCounters)
      .where(
        and(
          eq(aiChatUsageCounters.usageMonthIst, input.usageMonthIst),
          eq(aiChatUsageCounters.providerName, input.providerName),
          eq(aiChatUsageCounters.modelId, input.modelId),
        ),
      );
    return rows.reduce(
      (acc, r) => ({
        requestCount: acc.requestCount + r.requestCount,
        deterministicCount: acc.deterministicCount + r.deterministicCount,
        generationRequestCount: acc.generationRequestCount + r.generationRequestCount,
        inputTokens: acc.inputTokens + r.inputTokens,
        outputTokens: acc.outputTokens + r.outputTokens,
        estimatedCostInr: Number((acc.estimatedCostInr + Number(r.estimatedCostInr)).toFixed(4)),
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
  }

  async incrementChatUsageCounter(input: {
    readonly usageDateIst: string;
    readonly usageMonthIst: string;
    readonly providerName: string;
    readonly modelId: string;
    readonly addRequests: number;
    readonly addDeterministic: number;
    readonly addGenerationRequests: number;
    readonly addInputTokens: number;
    readonly addOutputTokens: number;
    readonly addCostInr: number;
    readonly addBudgetExhausted?: number;
  }): Promise<AiChatUsageCounterEntity> {
    await this.getOrCreateDailyChatUsageCounter({
      usageDateIst: input.usageDateIst,
      usageMonthIst: input.usageMonthIst,
      providerName: input.providerName,
      modelId: input.modelId,
    });

    const [updated] = await this.db
      .update(aiChatUsageCounters)
      .set({
        requestCount: sql`${aiChatUsageCounters.requestCount} + ${Math.max(0, input.addRequests)}`,
        deterministicCount: sql`${aiChatUsageCounters.deterministicCount} + ${Math.max(0, input.addDeterministic)}`,
        generationRequestCount: sql`${aiChatUsageCounters.generationRequestCount} + ${Math.max(0, input.addGenerationRequests)}`,
        inputTokens: sql`${aiChatUsageCounters.inputTokens} + ${Math.max(0, input.addInputTokens)}`,
        outputTokens: sql`${aiChatUsageCounters.outputTokens} + ${Math.max(0, input.addOutputTokens)}`,
        estimatedCostInr: sql`${aiChatUsageCounters.estimatedCostInr} + ${Math.max(0, input.addCostInr)}`,
        budgetExhaustedCount: sql`${aiChatUsageCounters.budgetExhaustedCount} + ${Math.max(0, input.addBudgetExhausted ?? 0)}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(aiChatUsageCounters.usageDateIst, input.usageDateIst),
          eq(aiChatUsageCounters.providerName, input.providerName),
          eq(aiChatUsageCounters.modelId, input.modelId),
        ),
      )
      .returning();
    return updated!;
  }

  async recordChatTelemetryEvent(input: {
    readonly correlationId: string;
    readonly sessionIdHash: string;
    readonly locale: Locale;
    readonly intent: AssistantIntentCode;
    readonly answerType: AssistantAnswerType;
    readonly resolutionPath: ConversationResolutionPath;
    readonly safetyClassification: AssistantSafetyClassification;
    readonly providerName: string;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly latencyMs: number;
    readonly retrievalLatencyMs: number;
    readonly providerLatencyMs: number;
    readonly cacheHit: boolean;
    readonly providerFailed: boolean;
    readonly budgetExhausted: boolean;
    readonly rateLimited: boolean;
  }): Promise<AiChatTelemetryEventEntity> {
    const [inserted] = await this.db
      .insert(aiChatTelemetryEvents)
      .values({ ...input })
      .returning();
    return inserted!;
  }

  async listRecentTelemetryEvents(
    limit = 200,
  ): Promise<ReadonlyArray<AiChatTelemetryEventEntity>> {
    const safeLimit = Math.max(1, Math.min(500, Math.trunc(limit)));
    return this.db
      .select()
      .from(aiChatTelemetryEvents)
      .orderBy(desc(aiChatTelemetryEvents.recordedAt))
      .limit(safeLimit);
  }

  async submitResponseFeedback(input: {
    readonly responseId: string;
    readonly sessionIdHash: string;
    readonly locale: Locale;
    readonly ratingCategory: FeedbackRatingCategory;
    readonly intent: AssistantIntentCode;
    readonly answerType: AssistantAnswerType;
  }): Promise<AiResponseFeedbackEntity> {
    const [row] = await this.db
      .insert(aiResponseFeedback)
      .values({ ...input })
      .onConflictDoUpdate({
        target: [aiResponseFeedback.responseId, aiResponseFeedback.sessionIdHash],
        set: {
          ratingCategory: input.ratingCategory,
          locale: input.locale,
        },
      })
      .returning();
    return {
      ...row!,
      reviewStatus: row!.reviewStatus === 'reviewed' ? 'reviewed' : 'pending',
    };
  }

  async listFeedback(filter?: {
    readonly ratingCategory?: FeedbackRatingCategory;
    readonly reviewStatus?: 'pending' | 'reviewed';
    readonly limit?: number;
  }): Promise<ReadonlyArray<AiResponseFeedbackEntity>> {
    const conds = [];
    if (filter?.ratingCategory) {
      conds.push(eq(aiResponseFeedback.ratingCategory, filter.ratingCategory));
    }
    if (filter?.reviewStatus) {
      conds.push(eq(aiResponseFeedback.reviewStatus, filter.reviewStatus));
    }
    const safeLimit = Math.max(1, Math.min(200, Math.trunc(filter?.limit ?? 50)));
    const rows =
      conds.length > 0
        ? await this.db
            .select()
            .from(aiResponseFeedback)
            .where(and(...conds))
            .orderBy(desc(aiResponseFeedback.createdAt))
            .limit(safeLimit)
        : await this.db
            .select()
            .from(aiResponseFeedback)
            .orderBy(desc(aiResponseFeedback.createdAt))
            .limit(safeLimit);
    return rows.map((r) => ({
      ...r,
      reviewStatus: r.reviewStatus === 'reviewed' ? 'reviewed' : 'pending',
    }));
  }
}
