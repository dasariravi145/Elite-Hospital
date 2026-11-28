import { getPublishedSpecialities } from '@/content/speciality-details';
import type { SpecialityContentRecord } from '@/types/specialities';

/**
 * Normalizes whitespace and punctuation without storing queries or sending
 * potentially sensitive terms to external APIs or browser storage.
 */
export function normalizeSpecialitySearchQuery(rawQuery: string): string {
  return rawQuery.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Lightweight deterministic directory search matching English and Telugu
 * speciality names, approved alternative terms, and short descriptions.
 */
export function searchApprovedSpecialities(
  rawQuery: string,
  records: ReadonlyArray<SpecialityContentRecord> = getPublishedSpecialities(),
): ReadonlyArray<SpecialityContentRecord> {
  const normalized = normalizeSpecialitySearchQuery(rawQuery);
  if (!normalized) {
    return records;
  }

  return records.filter((record) => {
    const searchableStrings = [
      record.name.en,
      record.name.te,
      record.shortDescription.en,
      record.shortDescription.te,
      ...record.alternativeTerms.en,
      ...record.alternativeTerms.te,
    ];

    return searchableStrings.some((value) =>
      value.toLowerCase().includes(normalized),
    );
  });
}
