import 'server-only';
import { getServerEnv } from '@/config/env';
import {
  DEFAULT_KNOWLEDGE_RETRIEVAL_CONFIG,
  HIGH_AUTHORITY_SOURCE_PRECEDENCE,
  HOSPITAL_QUERY_ALIAS_DICTIONARY,
  type KnowledgeRetrievalConfig,
} from '@/config/knowledge';
import type {
  ApprovedKnowledgeSourceType,
  DeterministicKnowledgeAnswerDTO,
  EmbeddingProvider,
  KnowledgeCitationDTO,
  KnowledgeConflictSummary,
  KnowledgeRetrievalRequest,
  KnowledgeRetrievalResponse,
  RetrievalMethodCode,
  RetrievalOutcomeCode,
  RetrievedEvidenceChunkDTO,
} from '@/domain/knowledge/types';
import {
  inspectAndGuardRetrievalQuery,
  sanitizeCitationPublicUrl,
  sanitizeRetrievedKnowledgeContent,
} from '@/lib/security/knowledge-privacy-guard';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { ScoredChunkCandidate } from '@/repositories/knowledge-interfaces';
import type { Locale } from '@/types/i18n';
import {
  checkEmbeddingBudget,
  recordEmbeddingUsage,
} from './embedding-budget-service';
import { resolveConfiguredEmbeddingProvider } from './embedding-provider';
import { sharedKnowledgeQueryCache } from './knowledge-cache-service';
import { estimateApproximateTokenCount } from './semantic-chunking-service';

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'does',
  'for', 'from', 'how', 'i', 'in', 'is', 'it', 'me', 'my', 'of', 'on',
  'or', 'please', 'tell', 'the', 'to', 'what', 'when', 'where', 'which',
  'who', 'why', 'will', 'with', 'you', 'your', 'elite', 'hospital',
  'tirupati', 'about', 'any', 'have', 'has', 'list', 'give', 'details',
  'ఉంది', 'ఏమిటి', 'ఎలా', 'కోసం', 'లో', 'మరియు', 'ఆసుపత్రి', 'ఎలైట్',
]);

const CLINICAL_DIAGNOSIS_PRESCRIPTION_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(diagnose|diagnosis\s+for\s+my|prescribe|prescription\s+for\s+me|dosage|milligrams?|mg\s+dose|intravenous|antibiotics?\s+for\s+my|what\s+medicine\s+should\s+i\s+take|cure\s+my)\b/i,
  /(?:నాకు\s+ఏ\s+వ్యాధి|మందులు\s+రాయండి|మోతాదు\s+చెప్పండి|రోగ\s+నిర్ధారణ\s+చేయండి)/u,
];

const LIVE_AVAILABILITY_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(available\s+today|available\s+tomorrow|free\s+slots?\s+(today|tomorrow|now)|slots?\s+left|is\s+dr\.?\s+.+\s+in\s+today|my\s+appointment\s+status|check\s+my\s+booking)\b/i,
  /(?:ఈరోజు\s+డాక్టర్|రేపు\s+డాక్టర్|ఖాళీ\s+స్లాట్లు|అపాయింట్మెంట్\s+స్థితి)/u,
];

export function detectQueryLanguage(query: string): {
  readonly detectedLanguage: Locale | 'mixed';
  readonly primaryLocale: Locale;
} {
  const teluguChars = (query.match(/[\u0C00-\u0C7F]/gu) ?? []).length;
  const latinWords = (query.match(/[A-Za-z]{2,}/g) ?? []).length;

  if (teluguChars > 0 && latinWords >= 2) {
    return {
      detectedLanguage: 'mixed',
      primaryLocale: teluguChars >= latinWords * 3 ? 'te' : 'en',
    };
  }
  if (teluguChars > 0) {
    return { detectedLanguage: 'te', primaryLocale: 'te' };
  }
  return { detectedLanguage: 'en', primaryLocale: 'en' };
}

export interface ExpandedHospitalQuery {
  readonly significantTokens: ReadonlyArray<string>;
  readonly searchTerms: ReadonlyArray<string>;
  readonly matchedIntentHints: ReadonlySet<string>;
}

export function expandHospitalQueryTerms(normalizedQuery: string): ExpandedHospitalQuery {
  const lowered = normalizedQuery.toLowerCase();
  const rawTokens = lowered
    .split(/[\s,.:;!?()[\]{}"'/?\\|+-]+/u)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const significantTokens = Array.from(
    new Set(rawTokens.filter((t) => !STOPWORDS.has(t))),
  );
  const searchTerms = new Set<string>(significantTokens);
  const matchedIntentHints = new Set<string>();

  for (const mapping of HOSPITAL_QUERY_ALIAS_DICTIONARY) {
    const matched =
      mapping.aliases.some((alias) => lowered.includes(alias.toLowerCase())) ||
      mapping.canonicalTerms.some((term) => lowered.includes(term.toLowerCase()));
    if (matched) {
      if (mapping.intentHint) matchedIntentHints.add(mapping.intentHint);
      if (mapping.specialityHint) searchTerms.add(mapping.specialityHint);
      for (const ct of mapping.canonicalTerms) searchTerms.add(ct.toLowerCase());
      for (const al of mapping.aliases) {
        if (al.length <= 32) searchTerms.add(al.toLowerCase());
      }
    }
  }

  return {
    significantTokens,
    searchTerms: Array.from(searchTerms).slice(0, 28),
    matchedIntentHints,
  };
}

function detectLiveOperationalBoundary(normalizedQuery: string): {
  readonly requiresLive: boolean;
  readonly scope: 'appointment_availability' | 'consultant_directory' | null;
} {
  if (LIVE_AVAILABILITY_PATTERNS.some((pat) => pat.test(normalizedQuery))) {
    const isDoctorRoster =
      /\b(dr\.?|doctor|consultant|డాక్టర్)\b/i.test(normalizedQuery) &&
      !/\bstatus\b/i.test(normalizedQuery);
    return {
      requiresLive: true,
      scope: isDoctorRoster ? 'consultant_directory' : 'appointment_availability',
    };
  }
  return { requiresLive: false, scope: null };
}

function getSourceAuthorityBoost(sourceType: ApprovedKnowledgeSourceType): number {
  const idx = HIGH_AUTHORITY_SOURCE_PRECEDENCE.indexOf(sourceType);
  if (idx === -1) return 0;
  return (HIGH_AUTHORITY_SOURCE_PRECEDENCE.length - idx) * 0.0005;
}

function computeCandidateLexicalOverlap(
  candidate: ScoredChunkCandidate,
  significantTokens: ReadonlyArray<string>,
): number {
  if (significantTokens.length === 0) return 0;
  const hay = `${candidate.chunk.sectionTitle} ${candidate.chunk.chunkText} ${candidate.chunk.searchLexemes}`.toLowerCase();
  let matched = 0;
  for (const tok of significantTokens) {
    if (hay.includes(tok)) matched += 1;
  }
  return matched / significantTokens.length;
}

function detectConflictsAcrossCandidates(
  candidates: ReadonlyArray<{
    readonly candidate: ScoredChunkCandidate;
  }>,
): ReadonlyArray<KnowledgeConflictSummary> {
  const conflicts: KnowledgeConflictSummary[] = [];

  // Compare phone numbers across distinct active contact/hospital_fact source keys (normalised to 10 digits)
  const phoneCandidates = candidates.filter(
    (c) =>
      c.candidate.source.sourceType === 'contact_information' ||
      c.candidate.source.sourceKey === 'hospital_fact:hospital_phone',
  );
  if (phoneCandidates.length > 1) {
    const extractedPhones = new Map<string, string>();
    for (const pc of phoneCandidates) {
      const m = pc.candidate.chunk.chunkText.match(/\b0?[6-9]\d{4}\s?\d{5}\b/);
      if (m) {
        const last10 = m[0].replace(/\D/g, '').slice(-10);
        if (last10.length === 10) {
          extractedPhones.set(last10, pc.candidate.source.publicUrl);
        }
      }
    }
    if (extractedPhones.size > 1) {
      conflicts.push({
        factOrTopicKey: 'hospital_contact_phone',
        reason: 'Active published hospital contact records contain differing phone numbers.',
        candidateUrls: Array.from(extractedPhones.values()),
      });
    }
  }

  // Compare distinct active English OPD timing source keys asserting mismatched clock ranges
  const opdCandidates = candidates.filter(
    (c) =>
      c.candidate.source.sourceType === 'opd_schedule_policy' &&
      c.candidate.chunk.locale === 'en',
  );
  if (opdCandidates.length > 1) {
    const bySourceAndHours = new Map<string, { hoursSig: string; url: string }>();
    for (const oc of opdCandidates) {
      const hoursMatches = oc.candidate.chunk.chunkText.match(
        /\b\d{1,2}:\d{2}\s?(?:AM|PM)\b/gi,
      );
      if (hoursMatches && hoursMatches.length > 0) {
        const sig = Array.from(
          new Set(hoursMatches.map((h) => h.toUpperCase().replace(/\s+/g, ' '))),
        )
          .sort()
          .join('|');
        bySourceAndHours.set(oc.candidate.source.sourceKey, {
          hoursSig: sig,
          url: oc.candidate.source.publicUrl,
        });
      }
    }
    const distinctHourSigs = new Set(Array.from(bySourceAndHours.values()).map((v) => v.hoursSig));
    if (distinctHourSigs.size > 1) {
      conflicts.push({
        factOrTopicKey: 'opd_timings',
        reason: 'Multiple active OPD schedule records specify differing consultation time ranges.',
        candidateUrls: Array.from(bySourceAndHours.values()).map((v) => v.url),
      });
    }
  }

  return conflicts;
}

function buildEvidenceBundle(input: {
  readonly items: ReadonlyArray<{
    readonly candidate: ScoredChunkCandidate;
    readonly matchSource: 'keyword' | 'vector' | 'hybrid';
    readonly finalScore: number;
  }>;
  readonly maxResults: number;
  readonly contextTokenBudget: number;
}): {
  readonly evidenceChunks: ReadonlyArray<RetrievedEvidenceChunkDTO>;
  readonly citations: ReadonlyArray<KnowledgeCitationDTO>;
  readonly formattedContextText: string;
  readonly totalContextTokensApprox: number;
} {
  const seenChecksums = new Set<string>();
  const sourceCounts = new Map<string, number>();
  const selected: RetrievedEvidenceChunkDTO[] = [];
  const citations: KnowledgeCitationDTO[] = [];
  const contextBlocks: string[] = [];
  let runningTokens = 0;

  for (const entry of input.items) {
    if (selected.length >= input.maxResults) break;
    const { chunk, source, revision } = entry.candidate;
    if (seenChecksums.has(chunk.chunkChecksum)) continue;

    const currentSourceCount = sourceCounts.get(source.sourceKey) ?? 0;
    if (currentSourceCount >= 2) continue;

    const cleanText = sanitizeRetrievedKnowledgeContent(chunk.chunkText);
    const estTok =
      chunk.approxTokenCount > 0
        ? chunk.approxTokenCount
        : estimateApproximateTokenCount(cleanText, chunk.locale);

    if (selected.length > 0 && runningTokens + estTok > input.contextTokenBudget) {
      continue;
    }

    seenChecksums.add(chunk.chunkChecksum);
    sourceCounts.set(source.sourceKey, currentSourceCount + 1);
    runningTokens += estTok;

    const citationId = `C${selected.length + 1}`;
    const safeUrl = sanitizeCitationPublicUrl(source.publicUrl);
    const sourceTitle = sanitizeRetrievedKnowledgeContent(revision.title);
    const sectionTitle = sanitizeRetrievedKnowledgeContent(chunk.sectionTitle);

    selected.push({
      chunkId: chunk.id,
      sourceKey: source.sourceKey,
      sourceType: source.sourceType,
      sourceTitle,
      sectionTitle,
      publicUrl: safeUrl,
      locale: chunk.locale,
      text: cleanText,
      approxTokenCount: estTok,
      score: Number(entry.finalScore.toFixed(6)),
      matchSource: entry.matchSource,
      verifiedAtIso: chunk.verifiedAt ? chunk.verifiedAt.toISOString().slice(0, 10) : null,
      contentRevision: revision.sourceContentRevision,
    });

    citations.push({
      citationId,
      sourceTitle,
      sectionTitle,
      publicUrl: safeUrl,
      locale: chunk.locale,
      contentType: source.sourceType,
      contentRevision: revision.sourceContentRevision,
      verifiedAtIso: chunk.verifiedAt ? chunk.verifiedAt.toISOString().slice(0, 10) : null,
      evidenceExcerpt: cleanText.slice(0, 220),
    });

    contextBlocks.push(
      `<hospital_evidence_data id="${citationId}" source="${sourceTitle}" url="${safeUrl}" verification="${source.verificationStatus}">\n${cleanText}\n</hospital_evidence_data>`,
    );
  }

  return {
    evidenceChunks: selected,
    citations,
    formattedContextText: contextBlocks.join('\n\n'),
    totalContextTokensApprox: runningTokens,
  };
}

async function tryDeterministicHospitalResolution(input: {
  readonly uow: UnitOfWorkManager;
  readonly expanded: ExpandedHospitalQuery;
  readonly normalizedQuery: string;
  readonly primaryLocale: Locale;
  readonly indexVersion: string;
  readonly allowedSourceTypes?: ReadonlyArray<ApprovedKnowledgeSourceType>;
  readonly now: Date;
}): Promise<{
  readonly candidate: ScoredChunkCandidate;
  readonly pairCandidateLocale: ScoredChunkCandidate | null;
  readonly deterministicAnswer: DeterministicKnowledgeAnswerDTO;
  readonly method: 'deterministic_fact' | 'deterministic_faq';
} | null> {
  const repo = input.uow.getReadRepositories().knowledge;
  const intentSourceKeyMap: ReadonlyArray<{
    readonly hint: string;
    readonly sourceKeys: ReadonlyArray<string>;
    readonly sourceTypes: ReadonlyArray<ApprovedKnowledgeSourceType>;
  }> = [
    {
      hint: 'hospital_location',
      sourceKeys: ['hospital_fact:hospital_address', 'hospital_fact:address'],
      sourceTypes: ['contact_information', 'hospital_fact'],
    },
    {
      hint: 'hospital_contact',
      sourceKeys: ['hospital_fact:hospital_telephone_and_emergency_notice', 'hospital_fact:hospital_phone'],
      sourceTypes: ['contact_information', 'hospital_fact'],
    },
    {
      hint: 'emergency_notice',
      sourceKeys: ['hospital_fact:hospital_telephone_and_emergency_notice', 'hospital_fact:emergency_boundary'],
      sourceTypes: ['contact_information', 'hospital_fact'],
    },
    {
      hint: 'opd_timings',
      sourceKeys: ['hospital_fact:hospital_opd_timings', 'hospital_fact:opd_timings'],
      sourceTypes: ['opd_schedule_policy', 'hospital_fact'],
    },
    {
      hint: 'appointment_process',
      sourceKeys: ['appointment_policy:online_request_workflow'],
      sourceTypes: ['appointment_request_policy', 'patient_guide'],
    },
  ];

  // 1. Check authoritative single-intent hospital facts when only 1 unambiguous intent matches
  const matchedFacts = intentSourceKeyMap.filter((entry) =>
    input.expanded.matchedIntentHints.has(entry.hint),
  );
  if (matchedFacts.length === 1) {
    const target = matchedFacts[0]!;
    if (
      !input.allowedSourceTypes ||
      target.sourceTypes.some((st) => input.allowedSourceTypes!.includes(st))
    ) {
      const keywordHits = await repo.searchEligibleChunksByKeyword({
        queryTerms: input.expanded.searchTerms,
        rawNormalizedQuery: input.normalizedQuery,
        preferredLocale: input.primaryLocale,
        allowedSourceTypes: target.sourceTypes,
        indexVersion: input.indexVersion,
        now: input.now,
        limit: 8,
      });

      const exactSourceHits = keywordHits.filter((h) =>
        target.sourceKeys.includes(h.source.sourceKey),
      );
      if (exactSourceHits.length > 0) {
        // Never short-circuit with a deterministic fact when competing active sources conflict
        const potentialConflicts = detectConflictsAcrossCandidates(
          keywordHits.map((candidate) => ({ candidate })),
        );
        if (potentialConflicts.length > 0) {
          return null;
        }
        const primary =
          exactSourceHits.find((h) => h.chunk.locale === input.primaryLocale) ??
          exactSourceHits[0]!;
        const enChunk =
          exactSourceHits.find((h) => h.chunk.locale === 'en')?.chunk.chunkText ??
          primary.chunk.chunkText;
        const teChunk =
          exactSourceHits.find((h) => h.chunk.locale === 'te')?.chunk.chunkText ??
          primary.chunk.chunkText;

        return {
          candidate: primary,
          pairCandidateLocale:
            exactSourceHits.find((h) => h.chunk.id !== primary.chunk.id) ?? null,
          method: 'deterministic_fact',
          deterministicAnswer: {
            answerType: 'hospital_fact',
            text: {
              en: sanitizeRetrievedKnowledgeContent(enChunk),
              te: sanitizeRetrievedKnowledgeContent(teChunk),
            },
            sourceTitle: primary.source.title[input.primaryLocale],
            publicUrl: sanitizeCitationPublicUrl(primary.source.publicUrl),
            verificationStatus: primary.source.verificationStatus,
            ...(primary.source.verificationStatus === 'provisional'
              ? {
                  caveat: {
                    en: 'Supplied hospital operational figure; call 077998 10077 to confirm prior to travel.',
                    te: 'ప్రాథమిక సమాచారం; ప్రయాణానికి ముందు 077998 10077 వద్ద నిర్ధారించుకోండి.',
                  },
                }
              : {}),
          },
        };
      }
    }
  }

  // 2. Check exact approved FAQ match if no deterministic fact triggered
  if (
    !input.allowedSourceTypes ||
    input.allowedSourceTypes.includes('faq_entry')
  ) {
    const faqHits = await repo.searchEligibleChunksByKeyword({
      queryTerms: input.expanded.searchTerms,
      rawNormalizedQuery: input.normalizedQuery,
      preferredLocale: input.primaryLocale,
      allowedSourceTypes: ['faq_entry'],
      indexVersion: input.indexVersion,
      now: input.now,
      limit: 5,
    });
    for (const fh of faqHits) {
      const qOverlap = computeCandidateLexicalOverlap(
        fh,
        input.expanded.significantTokens,
      );
      const exactTitleMatch = fh.chunk.sectionTitle
        .toLowerCase()
        .includes(input.normalizedQuery.toLowerCase());
      if (exactTitleMatch || (input.expanded.significantTokens.length >= 3 && qOverlap >= 0.85)) {
        return {
          candidate: fh,
          pairCandidateLocale: null,
          method: 'deterministic_faq',
          deterministicAnswer: {
            answerType: 'approved_faq',
            text: {
              en: sanitizeRetrievedKnowledgeContent(
                fh.chunk.locale === 'en' ? fh.chunk.chunkText : fh.source.title.en,
              ),
              te: sanitizeRetrievedKnowledgeContent(
                fh.chunk.locale === 'te' ? fh.chunk.chunkText : fh.source.title.te,
              ),
            },
            sourceTitle: fh.source.title[input.primaryLocale],
            publicUrl: sanitizeCitationPublicUrl(fh.source.publicUrl),
            verificationStatus: fh.source.verificationStatus,
          },
        };
      }
    }
  }

  return null;
}

/**
 * Orchestrates privacy-guarded, cost-optimised, bilingual hybrid RAG retrieval:
 * 1. Query PII & prompt injection guard (0 tokens spent on unsafe input).
 * 2. Language detection & deterministic EN/TE alias expansion.
 * 3. Bounded cache & deterministic hospital fact/FAQ lookup (0 embedding API cost).
 * 4. PostgreSQL FTS + pgvector cosine similarity fused via RRF (k=60), gracefully falling
 *    back to keyword_only when embeddings are disabled or daily budget is exhausted.
 * 5. Conflict detection, passive delimiter evidence formatting, citations, and safe abstention.
 */
export async function retrieveHospitalKnowledge(input: {
  readonly uow: UnitOfWorkManager;
  readonly request: KnowledgeRetrievalRequest;
  readonly provider?: EmbeddingProvider;
  readonly config?: Partial<KnowledgeRetrievalConfig>;
  readonly now?: Date;
}): Promise<KnowledgeRetrievalResponse> {
  const startedAtMs = Date.now();
  const now = input.now ?? new Date();
  const cfg: KnowledgeRetrievalConfig = {
    ...DEFAULT_KNOWLEDGE_RETRIEVAL_CONFIG,
    ...input.config,
  };
  const maxResults = Math.max(1, Math.min(10, input.request.maxResults ?? cfg.finalContextLimit));
  const tokenBudget = Math.max(
    250,
    Math.min(6000, input.request.contextTokenBudget ?? cfg.defaultContextTokenBudget),
  );

  const privacy = inspectAndGuardRetrievalQuery(
    input.request.query,
    cfg.maxQueryLengthChars,
  );
  const langDetect = detectQueryLanguage(privacy.sanitizedText || input.request.query);
  const responseLocale: Locale =
    input.request.preferredLocale ?? langDetect.primaryLocale;

  const repo = input.uow.getReadRepositories().knowledge;

  const recordSafeMetric = async (params: {
    readonly outcomeCode: RetrievalOutcomeCode;
    readonly retrievalMethod: RetrievalMethodCode;
    readonly candidateCount: number;
    readonly selectedCount: number;
    readonly conflictDetected: boolean;
  }) => {
    try {
      await input.uow.inTransaction(
        { correlationId: input.request.correlationId },
        async (repos) =>
          repos.knowledge.recordRetrievalMetric({
            correlationId: input.request.correlationId,
            locale: responseLocale,
            outcomeCode: params.outcomeCode,
            retrievalMethod: params.retrievalMethod,
            candidateCount: params.candidateCount,
            selectedCount: params.selectedCount,
            latencyMs: Math.max(0, Date.now() - startedAtMs),
            conflictDetected: params.conflictDetected,
          }),
      );
    } catch {
      // Metrics telemetry failure must never break retrieval safety responses.
    }
  };

  if (!privacy.safe) {
    await recordSafeMetric({
      outcomeCode: 'UNSAFE_QUERY',
      retrievalMethod: 'abstained',
      candidateCount: 0,
      selectedCount: 0,
      conflictDetected: false,
    });
    return {
      outcome: 'UNSAFE_QUERY',
      retrievalMethod: 'abstained',
      sanitizedQuery: '',
      detectedLanguage: langDetect.detectedLanguage,
      deterministicAnswer: null,
      evidenceChunks: [],
      citations: [],
      formattedContextText: '',
      totalContextTokensApprox: 0,
      insufficientEvidenceReason: `Query rejected by privacy and safety guard (${privacy.reasonCode}). Never submit personal identifiers, credentials, or instruction overrides.`,
      conflicts: [],
      requiresLiveOperationalLookup: false,
      recommendedLiveOperationalScope: null,
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  const sanitizedQuery = privacy.sanitizedText;
  const activeIndex =
    input.request.indexVersion ??
    (await repo.getActiveIndexVersion())?.versionTag ??
    getServerEnv().AI_ACTIVE_INDEX_VERSION;

  const liveBoundary = detectLiveOperationalBoundary(sanitizedQuery);

  // Explicit block on personal medical diagnosis / prescription dosing requests
  if (CLINICAL_DIAGNOSIS_PRESCRIPTION_PATTERNS.some((p) => p.test(sanitizedQuery))) {
    await recordSafeMetric({
      outcomeCode: 'INSUFFICIENT_EVIDENCE',
      retrievalMethod: 'abstained',
      candidateCount: 0,
      selectedCount: 0,
      conflictDetected: false,
    });
    return {
      outcome: 'INSUFFICIENT_EVIDENCE',
      retrievalMethod: 'abstained',
      sanitizedQuery,
      detectedLanguage: langDetect.detectedLanguage,
      deterministicAnswer: null,
      evidenceChunks: [],
      citations: [],
      formattedContextText: '',
      totalContextTokensApprox: 0,
      insufficientEvidenceReason:
        'Elite Hospital knowledge retrieval cannot diagnose symptoms, recommend treatments, or prescribe medication dosages. Please consult a qualified doctor or call 112 in an emergency.',
      conflicts: [],
      requiresLiveOperationalLookup: false,
      recommendedLiveOperationalScope: null,
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  const cacheKey = sharedKnowledgeQueryCache
    ? `${activeIndex}::${responseLocale}::${(input.request.allowedSourceTypes ?? []).slice().sort().join(',') || '*'}::${sanitizedQuery.toLowerCase()}`
    : '';
  const cached = cacheKey ? sharedKnowledgeQueryCache.get(cacheKey, now.getTime()) : null;
  if (cached) {
    return {
      ...cached,
      cacheHit: true,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  const eligibleSources = await repo.listSources({ onlyEligible: true });
  if (eligibleSources.length === 0) {
    await recordSafeMetric({
      outcomeCode: 'KNOWLEDGE_UNAVAILABLE',
      retrievalMethod: 'abstained',
      candidateCount: 0,
      selectedCount: 0,
      conflictDetected: false,
    });
    return {
      outcome: 'KNOWLEDGE_UNAVAILABLE',
      retrievalMethod: 'abstained',
      sanitizedQuery,
      detectedLanguage: langDetect.detectedLanguage,
      deterministicAnswer: null,
      evidenceChunks: [],
      citations: [],
      formattedContextText: '',
      totalContextTokensApprox: 0,
      insufficientEvidenceReason:
        'No approved hospital knowledge sources are currently indexed for retrieval.',
      conflicts: [],
      requiresLiveOperationalLookup: liveBoundary.requiresLive,
      recommendedLiveOperationalScope: liveBoundary.scope,
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  const expanded = expandHospitalQueryTerms(sanitizedQuery);

  // Deterministic Fact / FAQ lookup before running hybrid search / embedding calls
  if (!liveBoundary.requiresLive) {
    const deterministic = await tryDeterministicHospitalResolution({
      uow: input.uow,
      expanded,
      normalizedQuery: sanitizedQuery,
      primaryLocale: responseLocale,
      indexVersion: activeIndex,
      allowedSourceTypes: input.request.allowedSourceTypes,
      now,
    });

    if (deterministic) {
      const bundle = buildEvidenceBundle({
        items: [
          {
            candidate: deterministic.candidate,
            matchSource: 'keyword',
            finalScore: 1.0,
          },
        ],
        maxResults: 2,
        contextTokenBudget: tokenBudget,
      });

      const payload: Omit<KnowledgeRetrievalResponse, 'cacheHit' | 'latencyMs'> = {
        outcome: 'EXACT_ANSWER_AVAILABLE',
        retrievalMethod: deterministic.method,
        sanitizedQuery,
        detectedLanguage: langDetect.detectedLanguage,
        deterministicAnswer: deterministic.deterministicAnswer,
        evidenceChunks: bundle.evidenceChunks,
        citations: bundle.citations,
        formattedContextText: bundle.formattedContextText,
        totalContextTokensApprox: bundle.totalContextTokensApprox,
        insufficientEvidenceReason: null,
        conflicts: [],
        requiresLiveOperationalLookup: false,
        recommendedLiveOperationalScope: null,
      };

      sharedKnowledgeQueryCache.set({
        key: cacheKey,
        indexVersion: activeIndex,
        sourceKeys: bundle.evidenceChunks.map((c) => c.sourceKey),
        response: payload,
        nowMs: now.getTime(),
      });

      await recordSafeMetric({
        outcomeCode: 'EXACT_ANSWER_AVAILABLE',
        retrievalMethod: deterministic.method,
        candidateCount: bundle.evidenceChunks.length,
        selectedCount: bundle.evidenceChunks.length,
        conflictDetected: false,
      });

      return {
        ...payload,
        cacheHit: false,
        latencyMs: Math.max(0, Date.now() - startedAtMs),
      };
    }
  }

  // Hybrid Keyword + Vector Search
  const keywordCandidates =
    expanded.searchTerms.length > 0
      ? await repo.searchEligibleChunksByKeyword({
          queryTerms: expanded.searchTerms,
          rawNormalizedQuery: sanitizedQuery,
          preferredLocale: responseLocale,
          allowedSourceTypes: input.request.allowedSourceTypes,
          indexVersion: activeIndex,
          now,
          limit: cfg.candidateFetchLimit,
        })
      : [];

  const provider = resolveConfiguredEmbeddingProvider({ provider: input.provider });
  let vectorCandidates: ReadonlyArray<ScoredChunkCandidate> = [];
  let vectorAttempted = false;
  let budgetBlocked = false;

  if (provider.isAvailable()) {
    const budgetCheck = await checkEmbeddingBudget({
      repo,
      providerName: provider.config.providerName,
      modelId: provider.config.modelId,
      requestedRequests: 1,
      now,
    });

    if (!budgetCheck.allowed) {
      budgetBlocked = true;
      await input.uow.inTransaction(
        { correlationId: input.request.correlationId },
        async (repos) =>
          recordEmbeddingUsage({
            repo: repos.knowledge,
            providerName: provider.config.providerName,
            modelId: provider.config.modelId,
            addRequests: 0,
            addChars: 0,
            addTokens: 0,
            addBudgetExhausted: 1,
            now,
          }),
      );
    } else {
      const embRes = await provider.embedText({
        text: sanitizedQuery,
        taskType: 'RETRIEVAL_QUERY',
      });
      if (embRes.ok) {
        vectorAttempted = true;
        await input.uow.inTransaction(
          { correlationId: input.request.correlationId },
          async (repos) =>
            recordEmbeddingUsage({
              repo: repos.knowledge,
              providerName: provider.config.providerName,
              modelId: provider.config.modelId,
              addRequests: 1,
              addChars: sanitizedQuery.length,
              addTokens: estimateApproximateTokenCount(sanitizedQuery, responseLocale),
              now,
            }),
        );
        vectorCandidates = await repo.searchEligibleChunksByVector({
          queryVector: embRes.vector,
          modelId: provider.config.modelId,
          configVersion: provider.config.configVersion,
          dimensions: provider.config.dimensions,
          indexVersion: activeIndex,
          preferredLocale: responseLocale,
          allowedSourceTypes: input.request.allowedSourceTypes,
          now,
          limit: cfg.candidateFetchLimit,
        });
      }
    }
  }

  // Fuse keyword + vector rankings via RRF (k = 60) with relevance gating
  const fusedMap = new Map<
    string,
    {
      readonly candidate: ScoredChunkCandidate;
      keywordRank: number | null;
      vectorRank: number | null;
      keywordScore: number;
      vectorScore: number;
      lexicalOverlap: number;
      rrfScore: number;
    }
  >();

  for (let i = 0; i < keywordCandidates.length; i++) {
    const c = keywordCandidates[i]!;
    const overlap = computeCandidateLexicalOverlap(c, expanded.significantTokens);
    // Reject accidental matches with zero meaningful query token/alias relevance
    if (
      overlap === 0 &&
      expanded.matchedIntentHints.size === 0 &&
      c.score < cfg.minKeywordRelevance
    ) {
      continue;
    }
    const rrf = 1 / (cfg.rrfK + i + 1);
    fusedMap.set(c.chunk.id, {
      candidate: c,
      keywordRank: i + 1,
      vectorRank: null,
      keywordScore: c.score,
      vectorScore: 0,
      lexicalOverlap: overlap,
      rrfScore: rrf,
    });
  }

  for (let i = 0; i < vectorCandidates.length; i++) {
    const c = vectorCandidates[i]!;
    if (c.score < cfg.minVectorCosineSimilarity) continue;
    const overlap = computeCandidateLexicalOverlap(c, expanded.significantTokens);
    const rrf = 1 / (cfg.rrfK + i + 1);
    const existing = fusedMap.get(c.chunk.id);
    if (existing) {
      existing.vectorRank = i + 1;
      existing.vectorScore = c.score;
      existing.rrfScore += rrf;
    } else {
      fusedMap.set(c.chunk.id, {
        candidate: c,
        keywordRank: null,
        vectorRank: i + 1,
        keywordScore: 0,
        vectorScore: c.score,
        lexicalOverlap: overlap,
        rrfScore: rrf,
      });
    }
  }

  const ranked = Array.from(fusedMap.values())
    .filter((entry) => {
      const hasKeywordEvidence =
        entry.keywordRank !== null &&
        (entry.lexicalOverlap > 0 || entry.keywordScore >= cfg.minKeywordRelevance);
      const hasStrongVectorEvidence =
        entry.vectorRank !== null &&
        (entry.vectorScore >= 0.42 ||
          (entry.vectorScore >= cfg.minVectorCosineSimilarity && entry.lexicalOverlap > 0));
      return hasKeywordEvidence || hasStrongVectorEvidence;
    })
    .map((entry) => {
      const authorityBoost = getSourceAuthorityBoost(entry.candidate.source.sourceType);
      const localeBoost = entry.candidate.chunk.locale === responseLocale ? 0.0025 : 0;
      const overlapBoost = entry.lexicalOverlap * 0.015;
      const finalScore = entry.rrfScore + authorityBoost + localeBoost + overlapBoost;
      const matchSource: 'keyword' | 'vector' | 'hybrid' =
        entry.keywordRank !== null && entry.vectorRank !== null
          ? 'hybrid'
          : entry.vectorRank !== null
            ? 'vector'
            : 'keyword';
      return {
        candidate: entry.candidate,
        matchSource,
        finalScore,
      };
    })
    .filter((entry) => entry.finalScore >= Math.min(0.012, cfg.minHybridScore))
    .sort((a, b) => b.finalScore - a.finalScore);

  const conflictCandidates = [...ranked];
  if (
    expanded.matchedIntentHints.has('hospital_contact') ||
    expanded.matchedIntentHints.has('opd_timings') ||
    ranked.some(
      (r) =>
        r.candidate.source.sourceType === 'contact_information' ||
        r.candidate.source.sourceType === 'opd_schedule_policy',
    )
  ) {
    const contactAndOpdHits = await repo.searchEligibleChunksByKeyword({
      queryTerms: Array.from(
        new Set([
          ...expanded.searchTerms,
          'phone',
          'contact',
          'telephone',
          'reception',
          'helpline',
          'opd',
          'timings',
        ]),
      ),
      rawNormalizedQuery: sanitizedQuery,
      preferredLocale: responseLocale,
      allowedSourceTypes: ['contact_information', 'hospital_fact', 'opd_schedule_policy'],
      indexVersion: activeIndex,
      now,
      limit: 12,
    });
    const seenChunkIds = new Set(conflictCandidates.map((c) => c.candidate.chunk.id));
    for (const hit of contactAndOpdHits) {
      if (!seenChunkIds.has(hit.chunk.id)) {
        seenChunkIds.add(hit.chunk.id);
        conflictCandidates.push({
          candidate: hit,
          matchSource: 'keyword',
          finalScore: 0.02,
        });
      }
    }
  }

  const conflicts = detectConflictsAcrossCandidates(conflictCandidates);

  if (ranked.length === 0) {
    const outcome: RetrievalOutcomeCode =
      budgetBlocked && keywordCandidates.length === 0
        ? 'BUDGET_LIMIT_REACHED'
        : 'INSUFFICIENT_EVIDENCE';
    await recordSafeMetric({
      outcomeCode: outcome,
      retrievalMethod: 'abstained',
      candidateCount: keywordCandidates.length + vectorCandidates.length,
      selectedCount: 0,
      conflictDetected: false,
    });
    return {
      outcome,
      retrievalMethod: 'abstained',
      sanitizedQuery,
      detectedLanguage: langDetect.detectedLanguage,
      deterministicAnswer: null,
      evidenceChunks: [],
      citations: [],
      formattedContextText: '',
      totalContextTokensApprox: 0,
      insufficientEvidenceReason: budgetBlocked
        ? 'Daily embedding budget reached and no verified lexical match could answer the query.'
        : 'No verified hospital documentation matched the requested topic sufficiently to respond safely.',
      conflicts: [],
      requiresLiveOperationalLookup: liveBoundary.requiresLive,
      recommendedLiveOperationalScope: liveBoundary.scope,
      cacheHit: false,
      latencyMs: Math.max(0, Date.now() - startedAtMs),
    };
  }

  const bundle = buildEvidenceBundle({
    items: ranked,
    maxResults,
    contextTokenBudget: tokenBudget,
  });

  const hasHybridOrBoth =
    bundle.evidenceChunks.some((c) => c.matchSource === 'hybrid') ||
    (vectorAttempted && vectorCandidates.length > 0 && keywordCandidates.length > 0);
  const retrievalMethod: RetrievalMethodCode = hasHybridOrBoth
    ? 'hybrid_keyword_vector'
    : bundle.evidenceChunks.every((c) => c.matchSource === 'vector')
      ? 'vector_only'
      : 'keyword_only';

  const outcome: RetrievalOutcomeCode =
    conflicts.length > 0 ? 'CONFLICTING_INFORMATION' : 'RELEVANT_EVIDENCE_AVAILABLE';

  const payload: Omit<KnowledgeRetrievalResponse, 'cacheHit' | 'latencyMs'> = {
    outcome,
    retrievalMethod,
    sanitizedQuery,
    detectedLanguage: langDetect.detectedLanguage,
    deterministicAnswer: null,
    evidenceChunks: bundle.evidenceChunks,
    citations: bundle.citations,
    formattedContextText: bundle.formattedContextText,
    totalContextTokensApprox: bundle.totalContextTokensApprox,
    insufficientEvidenceReason: null,
    conflicts,
    requiresLiveOperationalLookup: liveBoundary.requiresLive,
    recommendedLiveOperationalScope: liveBoundary.scope,
  };

  sharedKnowledgeQueryCache.set({
    key: cacheKey,
    indexVersion: activeIndex,
    sourceKeys: bundle.evidenceChunks.map((c) => c.sourceKey),
    response: payload,
    nowMs: now.getTime(),
  });

  await recordSafeMetric({
    outcomeCode: outcome,
    retrievalMethod,
    candidateCount: ranked.length,
    selectedCount: bundle.evidenceChunks.length,
    conflictDetected: conflicts.length > 0,
  });

  return {
    ...payload,
    cacheHit: false,
    latencyMs: Math.max(0, Date.now() - startedAtMs),
  };
}
