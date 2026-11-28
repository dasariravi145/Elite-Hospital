import { HOSPITAL_QUERY_ALIAS_DICTIONARY } from '@/config/knowledge';
import type {
  AuthoritativeKnowledgeSourceInput,
  NormalizedKnowledgeSection,
} from '@/domain/knowledge/types';
import {
  normalizeUnicodeHospitalText,
  sanitizeRetrievedKnowledgeContent,
} from '@/lib/security/knowledge-privacy-guard';
import type { Locale } from '@/types/i18n';

export async function computeKnowledgeSha256Hex(payload: unknown): Promise<string> {
  const encoded = new TextEncoder().encode(
    typeof payload === 'string' ? payload : JSON.stringify(payload),
  );
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface NormalizedKnowledgeDocumentPayload {
  readonly locale: Locale;
  readonly title: string;
  readonly sections: ReadonlyArray<NormalizedKnowledgeSection>;
  readonly combinedText: string;
  readonly checksum: string;
}

/**
 * Deterministically extracts approved, Unicode-normalised text for a single language
 * without rewriting approved medical statements or calling paid translation APIs.
 */
export async function normalizeKnowledgeSourceForLocale(
  source: AuthoritativeKnowledgeSourceInput,
  locale: Locale,
): Promise<NormalizedKnowledgeDocumentPayload | null> {
  const rawTitle = sanitizeRetrievedKnowledgeContent(source.title[locale] ?? '');
  const rawSections = source.sectionsByLocale[locale] ?? [];
  const normalizedSections: NormalizedKnowledgeSection[] = [];

  for (const sec of rawSections) {
    const cleanTitle = sanitizeRetrievedKnowledgeContent(sec.sectionTitle);
    const cleanBody = sanitizeRetrievedKnowledgeContent(sec.bodyText);
    if (!cleanBody && !cleanTitle) continue;
    normalizedSections.push({
      sectionTitle: cleanTitle || rawTitle || source.title.en,
      bodyText: cleanBody,
      isFaqPair: Boolean(sec.isFaqPair),
      isShortFact: Boolean(sec.isShortFact),
    });
  }

  if (normalizedSections.length === 0) {
    return null;
  }

  const effectiveTitle = rawTitle || sanitizeRetrievedKnowledgeContent(source.title.en);
  const combinedText = normalizedSections
    .map((s) => `[${s.sectionTitle}]\n${s.bodyText}`)
    .join('\n\n')
    .normalize('NFC');

  const checksum = await computeKnowledgeSha256Hex({
    sourceKey: source.sourceKey,
    locale,
    title: effectiveTitle,
    publicUrl: source.publicUrl,
    contentRevision: source.contentRevision,
    verificationStatus: source.verificationStatus,
    combinedText,
  });

  return {
    locale,
    title: effectiveTitle,
    sections: normalizedSections,
    combinedText,
    checksum,
  };
}

/**
 * Expands searchable lexemes cleanly using our deterministic EN/TE alias dictionary
 * so mixed English-Telugu and transliterated queries match verified content locally.
 */
export function buildChunkSearchLexemes(
  sectionTitle: string,
  bodyText: string,
): string {
  const base = normalizeUnicodeHospitalText(`${sectionTitle} ${bodyText}`).toLowerCase();
  const matchedAliases = new Set<string>();

  for (const entry of HOSPITAL_QUERY_ALIAS_DICTIONARY) {
    const hasMatch =
      entry.canonicalTerms.some((t) => base.includes(t.toLowerCase())) ||
      entry.aliases.some((a) => base.includes(a.toLowerCase()));
    if (hasMatch) {
      for (const canon of entry.canonicalTerms) matchedAliases.add(canon);
      for (const alias of entry.aliases) matchedAliases.add(alias);
    }
  }

  return Array.from(matchedAliases).join(' ');
}
