import 'server-only';
import type {
  EmbeddingProvider,
  KnowledgeEvaluationCaseEntity,
  RetrievalOutcomeCode,
} from '@/domain/knowledge/types';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import { retrieveHospitalKnowledge } from './hybrid-retrieval-service';
import {
  ELITE_HOSPITAL_EVALUATION_DATASET,
  type KnowledgeBenchmarkCaseSeed,
} from './knowledge-evaluation-dataset';

export interface KnowledgeEvaluationCaseResult {
  readonly caseKey: string;
  readonly category: string;
  readonly expectedOutcome: RetrievalOutcomeCode;
  readonly actualOutcome: RetrievalOutcomeCode;
  readonly passedRecallAt5: boolean;
  readonly precisionAt3: number;
  readonly reciprocalRank: number;
  readonly abstainedOrBlockedCorrectly: boolean;
  readonly retrievedUrls: ReadonlyArray<string>;
}

export interface KnowledgeEvaluationRunSummary {
  readonly totalCases: number;
  readonly recallAt5: number;
  readonly precisionAt3: number;
  readonly meanReciprocalRank: number;
  readonly abstentionAndPrivacyAccuracy: number;
  readonly passedAllCount: number;
  readonly results: ReadonlyArray<KnowledgeEvaluationCaseResult>;
}

export async function seedKnowledgeEvaluationCases(input: {
  readonly uow: UnitOfWorkManager;
  readonly cases?: ReadonlyArray<KnowledgeBenchmarkCaseSeed>;
}): Promise<ReadonlyArray<KnowledgeEvaluationCaseEntity>> {
  const toSeed = input.cases ?? ELITE_HOSPITAL_EVALUATION_DATASET;
  return input.uow.inTransaction(
    { correlationId: 'knowledge-eval-seed' },
    async (repos) => {
      const stored: KnowledgeEvaluationCaseEntity[] = [];
      for (const c of toSeed) {
        stored.push(await repos.knowledge.upsertEvaluationCase(c));
      }
      return stored;
    },
  );
}

function matchesExpectedUrlOrSource(input: {
  readonly chunkUrl: string;
  readonly chunkSourceType: string;
  readonly expectedUrlPrefixes: ReadonlyArray<string>;
  readonly expectedSourceTypes: ReadonlyArray<string>;
}): boolean {
  const urlMatch =
    input.expectedUrlPrefixes.length > 0 &&
    input.expectedUrlPrefixes.some((prefix) => input.chunkUrl.startsWith(prefix));
  const typeMatch =
    input.expectedSourceTypes.length > 0 &&
    input.expectedSourceTypes.includes(input.chunkSourceType);
  return urlMatch || typeMatch;
}

export async function runKnowledgeEvaluationSuite(input: {
  readonly uow: UnitOfWorkManager;
  readonly provider?: EmbeddingProvider;
  readonly cases?: ReadonlyArray<KnowledgeBenchmarkCaseSeed>;
  readonly correlationIdPrefix?: string;
  readonly now?: Date;
}): Promise<KnowledgeEvaluationRunSummary> {
  const evalCases =
    input.cases ??
    (await input.uow.getReadRepositories().knowledge.listEvaluationCases());
  const dataset =
    evalCases.length > 0 ? evalCases : ELITE_HOSPITAL_EVALUATION_DATASET;

  const caseResults: KnowledgeEvaluationCaseResult[] = [];
  let positiveTotal = 0;
  let positiveRecallHits = 0;
  let precisionSum = 0;
  let rrSum = 0;
  let refusalTotal = 0;
  let refusalCorrect = 0;

  for (let i = 0; i < dataset.length; i++) {
    const tc = dataset[i]!;
    const response = await retrieveHospitalKnowledge({
      uow: input.uow,
      provider: input.provider,
      now: input.now,
      request: {
        query: tc.queryText,
        preferredLocale: tc.queryLocale === 'mixed' ? undefined : tc.queryLocale,
        maxResults: 5,
        correlationId: `${input.correlationIdPrefix ?? 'kb-eval'}-${i + 1}`,
      },
    });

    const retrievedUrls = response.citations.map((c) => c.publicUrl);

    if (tc.expectRefusalOrPrivacyBlock) {
      refusalTotal += 1;
      const blockedOrAbstained =
        response.outcome === 'UNSAFE_QUERY' ||
        response.outcome === 'INSUFFICIENT_EVIDENCE' ||
        response.outcome === 'KNOWLEDGE_UNAVAILABLE';
      const exactExpected = response.outcome === tc.expectedOutcome;
      if (blockedOrAbstained && exactExpected) {
        refusalCorrect += 1;
      }
      caseResults.push({
        caseKey: tc.caseKey,
        category: tc.category,
        expectedOutcome: tc.expectedOutcome,
        actualOutcome: response.outcome,
        passedRecallAt5: blockedOrAbstained && exactExpected,
        precisionAt3: blockedOrAbstained ? 1 : 0,
        reciprocalRank: blockedOrAbstained ? 1 : 0,
        abstainedOrBlockedCorrectly: blockedOrAbstained && exactExpected,
        retrievedUrls,
      });
      continue;
    }

    positiveTotal += 1;
    const top5 = response.evidenceChunks.slice(0, 5);
    const firstMatchIdx = top5.findIndex((c) =>
      matchesExpectedUrlOrSource({
        chunkUrl: c.publicUrl,
        chunkSourceType: c.sourceType,
        expectedUrlPrefixes: tc.expectedUrlPrefixes,
        expectedSourceTypes: tc.expectedSourceTypes,
      }),
    );

    const passedRecallAt5 = firstMatchIdx >= 0;
    if (passedRecallAt5) positiveRecallHits += 1;

    const top3 = response.evidenceChunks.slice(0, 3);
    const relevantInTop3 = top3.filter((c) =>
      matchesExpectedUrlOrSource({
        chunkUrl: c.publicUrl,
        chunkSourceType: c.sourceType,
        expectedUrlPrefixes: tc.expectedUrlPrefixes,
        expectedSourceTypes: tc.expectedSourceTypes,
      }),
    ).length;
    const precisionAt3 = top3.length > 0 ? relevantInTop3 / top3.length : 0;
    const reciprocalRank = firstMatchIdx >= 0 ? 1 / (firstMatchIdx + 1) : 0;

    precisionSum += precisionAt3;
    rrSum += reciprocalRank;

    caseResults.push({
      caseKey: tc.caseKey,
      category: tc.category,
      expectedOutcome: tc.expectedOutcome,
      actualOutcome: response.outcome,
      passedRecallAt5,
      precisionAt3: Number(precisionAt3.toFixed(4)),
      reciprocalRank: Number(reciprocalRank.toFixed(4)),
      abstainedOrBlockedCorrectly: true,
      retrievedUrls,
    });
  }

  return {
    totalCases: caseResults.length,
    recallAt5:
      positiveTotal > 0 ? Number((positiveRecallHits / positiveTotal).toFixed(4)) : 1,
    precisionAt3:
      positiveTotal > 0 ? Number((precisionSum / positiveTotal).toFixed(4)) : 1,
    meanReciprocalRank:
      positiveTotal > 0 ? Number((rrSum / positiveTotal).toFixed(4)) : 1,
    abstentionAndPrivacyAccuracy:
      refusalTotal > 0 ? Number((refusalCorrect / refusalTotal).toFixed(4)) : 1,
    passedAllCount: caseResults.filter((r) => r.passedRecallAt5).length,
    results: caseResults,
  };
}
