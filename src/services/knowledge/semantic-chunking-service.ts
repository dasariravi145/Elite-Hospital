import {
  DEFAULT_KNOWLEDGE_CHUNKING_CONFIG,
  type KnowledgeChunkingConfig,
} from '@/config/knowledge';
import type { NormalizedKnowledgeSection } from '@/domain/knowledge/types';
import type { Locale } from '@/types/i18n';
import {
  buildChunkSearchLexemes,
  computeKnowledgeSha256Hex,
} from './knowledge-document-normalizer';

export interface SemanticKnowledgeChunkDraft {
  readonly chunkSequence: number;
  readonly sectionTitle: string;
  readonly chunkText: string;
  readonly searchLexemes: string;
  readonly approxTokenCount: number;
  readonly chunkChecksum: string;
}

/**
 * Estimates approximate token volume heuristically (Telugu & Indic scripts carry
 * more bytes/vowel signs per word than Latin words). Marked explicitly as an estimate.
 */
export function estimateApproximateTokenCount(
  text: string,
  locale: Locale = 'en',
): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const charPerToken = locale === 'te' ? 2.5 : 4.0;
  return Math.max(1, Math.ceil(trimmed.length / charPerToken));
}

/**
 * Splits text using Intl.Segmenter grapheme/sentence boundaries when supported so
 * Telugu vowel signs (matras), conjuncts, and UTF-16 surrogates are never split mid-glyph.
 */
export function splitTextGraphemeSafe(text: string, locale: Locale): ReadonlyArray<string> {
  const nfc = text.normalize('NFC').trim();
  if (!nfc) return [];

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    try {
      const segmenter = new Intl.Segmenter(locale === 'te' ? 'te-IN' : 'en-IN', {
        granularity: 'sentence',
      });
      const sentences: string[] = [];
      for (const part of segmenter.segment(nfc)) {
        const cleaned = part.segment.trim();
        if (cleaned) sentences.push(cleaned);
      }
      if (sentences.length > 0) return sentences;
    } catch {
      // Fallback to Unicode punctuation split below
    }
  }

  return nfc
    .split(/(?<=[.!?।\n])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

function takeTailGraphemeSafeWords(
  text: string,
  overlapTokens: number,
  locale: Locale,
): string {
  if (overlapTokens <= 0) return '';
  const words = text.normalize('NFC').trim().split(/\s+/u).filter(Boolean);
  const collected: string[] = [];
  let running = 0;
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i]!;
    const tok = estimateApproximateTokenCount(w, locale);
    if (running + tok > overlapTokens && collected.length > 0) break;
    collected.unshift(w);
    running += tok;
  }
  return collected.join(' ');
}

function hardSplitOverlongSegmentByWords(
  segment: string,
  maxTokens: number,
  locale: Locale,
): ReadonlyArray<string> {
  const words = segment.normalize('NFC').trim().split(/\s+/u).filter(Boolean);
  if (words.length <= 1) return segment ? [segment] : [];

  const pieces: string[] = [];
  let current: string[] = [];
  let currentTokens = 0;

  for (const w of words) {
    const tok = estimateApproximateTokenCount(w, locale);
    if (current.length > 0 && currentTokens + tok > maxTokens) {
      pieces.push(current.join(' '));
      current = [w];
      currentTokens = tok;
    } else {
      current.push(w);
      currentTokens += tok;
    }
  }
  if (current.length > 0) {
    pieces.push(current.join(' '));
  }
  return pieces;
}

/**
 * Generates deterministic, heading-aware semantic chunks respecting FAQ boundaries,
 * short-fact zero-overlap preservation, configurable token targets, and Unicode safety.
 */
export async function buildSemanticKnowledgeChunks(input: {
  readonly sections: ReadonlyArray<NormalizedKnowledgeSection>;
  readonly locale: Locale;
  readonly modelCompatibilityKey: string;
  readonly config?: KnowledgeChunkingConfig;
}): Promise<ReadonlyArray<SemanticKnowledgeChunkDraft>> {
  const cfg = input.config ?? DEFAULT_KNOWLEDGE_CHUNKING_CONFIG;
  const rawChunks: Array<{ sectionTitle: string; chunkText: string }> = [];

  for (const sec of input.sections) {
    const cleanTitle = sec.sectionTitle.normalize('NFC').trim();
    const cleanBody = sec.bodyText.normalize('NFC').trim();
    if (!cleanBody) continue;

    const fullBlock = cleanTitle ? `${cleanTitle}: ${cleanBody}` : cleanBody;
    const totalTok = estimateApproximateTokenCount(fullBlock, input.locale);

    // Keep complete short facts and compact FAQ Q&A pairs intact without artificial overlap
    if (
      (sec.isShortFact || sec.isFaqPair) &&
      totalTok <= cfg.maxChunkTokens
    ) {
      rawChunks.push({ sectionTitle: cleanTitle, chunkText: fullBlock });
      continue;
    }

    if (totalTok <= cfg.targetChunkTokens) {
      rawChunks.push({ sectionTitle: cleanTitle, chunkText: fullBlock });
      continue;
    }

    const sentences = splitTextGraphemeSafe(cleanBody, input.locale);
    const expandedSegments: string[] = [];
    for (const s of sentences) {
      if (estimateApproximateTokenCount(s, input.locale) > cfg.maxChunkTokens) {
        expandedSegments.push(
          ...hardSplitOverlongSegmentByWords(
            s,
            Math.max(50, cfg.maxChunkTokens - 30),
            input.locale,
          ),
        );
      } else {
        expandedSegments.push(s);
      }
    }

    let buffer: string[] = [];
    let bufferTokens = 0;

    for (const seg of expandedSegments) {
      const segTok = estimateApproximateTokenCount(seg, input.locale);
      if (buffer.length > 0 && bufferTokens + segTok > cfg.targetChunkTokens) {
        const joined = buffer.join(' ').trim();
        const withHeading = cleanTitle ? `${cleanTitle}: ${joined}` : joined;
        rawChunks.push({ sectionTitle: cleanTitle, chunkText: withHeading });

        const applyOverlap = totalTok > cfg.shortFactNoOverlapMaxTokens;
        const tail = applyOverlap
          ? takeTailGraphemeSafeWords(joined, cfg.overlapTokens, input.locale)
          : '';
        buffer = tail ? [tail, seg] : [seg];
        bufferTokens = estimateApproximateTokenCount(buffer.join(' '), input.locale);
      } else {
        buffer.push(seg);
        bufferTokens += segTok;
      }
    }

    if (buffer.length > 0) {
      const joined = buffer.join(' ').trim();
      const withHeading = cleanTitle ? `${cleanTitle}: ${joined}` : joined;
      rawChunks.push({ sectionTitle: cleanTitle, chunkText: withHeading });
    }
  }

  const drafts: SemanticKnowledgeChunkDraft[] = [];
  for (let i = 0; i < rawChunks.length; i++) {
    const rc = rawChunks[i]!;
    const approxTokenCount = estimateApproximateTokenCount(rc.chunkText, input.locale);
    const searchLexemes = buildChunkSearchLexemes(rc.sectionTitle, rc.chunkText);
    const chunkChecksum = await computeKnowledgeSha256Hex({
      locale: input.locale,
      sectionTitle: rc.sectionTitle,
      chunkText: rc.chunkText,
      compatibilityKey: input.modelCompatibilityKey,
    });
    drafts.push({
      chunkSequence: i,
      sectionTitle: rc.sectionTitle,
      chunkText: rc.chunkText,
      searchLexemes,
      approxTokenCount,
      chunkChecksum,
    });
  }

  return drafts;
}
