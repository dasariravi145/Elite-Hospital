import { CENTRAL_FAQ_REPOSITORY } from '@/content/faqs';
import { isCentralFaqPublished } from '@/features/public/publication-policies';
import { stripDangerousHtml } from '@/lib/security/sanitize-rich-text';
import type { CentralFaqRecord, FaqCategorySlug } from '@/types/public-pages';

export function normalizeFaqSearchQuery(rawQuery: string): string {
  return stripDangerousHtml(rawQuery).toLowerCase();
}

export function listPublishedCentralFaqs(
  records: ReadonlyArray<CentralFaqRecord> = CENTRAL_FAQ_REPOSITORY,
): ReadonlyArray<CentralFaqRecord> {
  return records
    .filter(isCentralFaqPublished)
    .slice()
    .sort((a, b) => a.order - b.order);
}

/**
 * Deterministic FAQ search & category filtering in English and Telugu without
 * external AI calls, search telemetry, or symptom diagnosis.
 */
export function searchAndFilterFaqs(
  records: ReadonlyArray<CentralFaqRecord> = listPublishedCentralFaqs(),
  query = '',
  category: FaqCategorySlug | 'all' = 'all',
): ReadonlyArray<CentralFaqRecord> {
  const normalized = normalizeFaqSearchQuery(query);

  return records.filter((faq) => {
    if (category !== 'all' && faq.category !== category) {
      return false;
    }
    if (!normalized) {
      return true;
    }

    return [faq.question.en, faq.question.te, faq.answer.en, faq.answer.te].some(
      (value) => value.toLowerCase().includes(normalized),
    );
  });
}
