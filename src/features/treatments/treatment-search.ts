import { TREATMENT_CATEGORIES } from '@/content/treatment-details';
import type { TreatmentCategorySlug, TreatmentPublicDTO } from '@/types/treatments';

/**
 * Normalizes whitespace and punctuation deterministically without sending search
 * terms to external APIs, AI models, or browser storage.
 */
export function normalizeTreatmentSearchQuery(rawQuery: string): string {
  return rawQuery.replace(/[<>]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function getCategoryLabelStrings(categorySlug: TreatmentCategorySlug): string[] {
  const category = TREATMENT_CATEGORIES.find((cat) => cat.slug === categorySlug);
  return category ? [category.label.en, category.label.te] : [];
}

/**
 * Deterministic keyword matching across English and Telugu treatment names,
 * approved alternative terminology, categories, and short descriptions.
 * Never diagnoses symptoms or recommends surgery.
 */
export function searchApprovedTreatments(
  treatments: ReadonlyArray<TreatmentPublicDTO>,
  rawQuery: string,
): ReadonlyArray<TreatmentPublicDTO> {
  const normalized = normalizeTreatmentSearchQuery(rawQuery);
  if (!normalized) {
    return treatments;
  }

  return treatments.filter((treatment) => {
    const searchable = [
      treatment.name.en,
      treatment.name.te,
      treatment.shortDescription.en,
      treatment.shortDescription.te,
      ...treatment.alternativeTerms.en,
      ...treatment.alternativeTerms.te,
      ...getCategoryLabelStrings(treatment.categorySlug),
    ];

    return searchable.some((value) => value.toLowerCase().includes(normalized));
  });
}

export function filterTreatments(
  treatments: ReadonlyArray<TreatmentPublicDTO>,
  {
    query = '',
    categorySlug = 'all',
  }: {
    query?: string;
    categorySlug?: TreatmentCategorySlug | 'all';
  },
): ReadonlyArray<TreatmentPublicDTO> {
  const searched = searchApprovedTreatments(treatments, query);
  if (categorySlug === 'all') {
    return searched;
  }
  return searched.filter((item) => item.categorySlug === categorySlug);
}
