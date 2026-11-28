import { getSpecialityBySlug } from '@/content/specialities';
import { getConsultantLanguageLabel } from '@/features/consultants/consultant-publication-policy';
import type {
  ConsultantLanguageCode,
  ConsultantPublicDTO,
  ConsultantScheduleRule,
  ConsultantSortOption,
  ConsultationType,
  OpdOperatingWeekday,
} from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';

export interface ConsultantSearchFilters {
  query?: string;
  specialitySlugs?: ReadonlyArray<SpecialitySlug>;
  language?: ConsultantLanguageCode | 'all';
  consultationType?: ConsultationType | 'all';
  preferredDay?: OpdOperatingWeekday | 'all';
  designation?: string | 'all';
}

export interface AvailableConsultantFilterMetadata {
  languages: ReadonlyArray<ConsultantLanguageCode>;
  consultationTypes: ReadonlyArray<ConsultationType>;
  operatingDays: ReadonlyArray<OpdOperatingWeekday>;
  designations: ReadonlyArray<string>;
  hasMeaningfulAdvancedFilters: boolean;
}

/**
 * Normalizes query whitespace cleanly without calling external services, LLMs,
 * or storing potentially sensitive patient inputs.
 */
export function normalizeConsultantSearchQuery(rawQuery: string): string {
  return rawQuery.replace(/[<>]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Deterministic keyword matching over approved public consultant fields only:
 * full name, designation, approved specialities (EN/TE), approved qualifications,
 * clinical interests, and languages spoken. Never infers or diagnoses symptoms.
 */
export function searchPublishedConsultants(
  consultants: ReadonlyArray<ConsultantPublicDTO>,
  rawQuery: string,
): ReadonlyArray<ConsultantPublicDTO> {
  const normalized = normalizeConsultantSearchQuery(rawQuery);
  if (!normalized) {
    return consultants;
  }

  return consultants.filter((consultant) => {
    const primarySpec = getSpecialityBySlug(consultant.primarySpecialitySlug);
    const additionalSpecs = consultant.additionalSpecialitySlugs
      .map((slug) => getSpecialityBySlug(slug))
      .filter((spec) => Boolean(spec));

    const searchableFields: string[] = [
      consultant.displayName,
      consultant.fullName,
      consultant.designation?.en ?? '',
      consultant.designation?.te ?? '',
      consultant.qualificationsSummary ?? '',
      ...consultant.qualifications.map((q) => q.degreeName),
      ...consultant.clinicalInterests.flatMap((interest) => [interest.en, interest.te]),
      ...consultant.languagesSpoken.flatMap((code) => [
        getConsultantLanguageLabel(code, 'en'),
        getConsultantLanguageLabel(code, 'te'),
      ]),
      primarySpec?.name.en ?? '',
      primarySpec?.name.te ?? '',
      ...additionalSpecs.flatMap((spec) => [spec?.name.en ?? '', spec?.name.te ?? '']),
    ];

    return searchableFields.some((field) =>
      field.toLowerCase().includes(normalized),
    );
  });
}

/**
 * Filters already-published consultant DTOs using deterministic rules across
 * specialities (single or multi-select) and conditional approved metadata.
 */
export function filterConsultants(
  consultants: ReadonlyArray<ConsultantPublicDTO>,
  filters: ConsultantSearchFilters,
  scheduleRules: ReadonlyArray<ConsultantScheduleRule> = [],
): ReadonlyArray<ConsultantPublicDTO> {
  const afterSearch = filters.query
    ? searchPublishedConsultants(consultants, filters.query)
    : consultants;

  return afterSearch.filter((consultant) => {
    if (filters.specialitySlugs && filters.specialitySlugs.length > 0) {
      const matchesSpeciality = filters.specialitySlugs.some(
        (slug) =>
          consultant.primarySpecialitySlug === slug ||
          consultant.additionalSpecialitySlugs.includes(slug),
      );
      if (!matchesSpeciality) {
        return false;
      }
    }

    if (filters.language && filters.language !== 'all') {
      if (!consultant.languagesSpoken.includes(filters.language)) {
        return false;
      }
    }

    if (filters.consultationType && filters.consultationType !== 'all') {
      if (!consultant.consultationTypes.includes(filters.consultationType)) {
        return false;
      }
    }

    if (filters.designation && filters.designation !== 'all') {
      if (consultant.designation?.en !== filters.designation) {
        return false;
      }
    }

    if (filters.preferredDay && filters.preferredDay !== 'all') {
      const hasApprovedDayRule = scheduleRules.some(
        (rule) =>
          rule.consultantId === consultant.id &&
          rule.isActive &&
          rule.approvalStatus === 'approved' &&
          rule.dayOfWeek === filters.preferredDay,
      );
      if (!hasApprovedDayRule) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Inspects approved consultant DTOs to expose optional filters ONLY when
 * approved records supply meaningful, distinguishable filter options.
 */
export function getAvailableConsultantFilterMetadata(
  consultants: ReadonlyArray<ConsultantPublicDTO>,
  scheduleRules: ReadonlyArray<ConsultantScheduleRule> = [],
): AvailableConsultantFilterMetadata {
  const languageSet = new Set<ConsultantLanguageCode>();
  const typeSet = new Set<ConsultationType>();
  const designationSet = new Set<string>();
  const daySet = new Set<OpdOperatingWeekday>();
  const consultantIds = new Set(consultants.map((c) => c.id));

  for (const consultant of consultants) {
    for (const lang of consultant.languagesSpoken) {
      languageSet.add(lang);
    }
    for (const type of consultant.consultationTypes) {
      typeSet.add(type);
    }
    if (consultant.designation?.en) {
      designationSet.add(consultant.designation.en);
    }
  }

  for (const rule of scheduleRules) {
    if (
      consultantIds.has(rule.consultantId) &&
      rule.isActive &&
      rule.approvalStatus === 'approved'
    ) {
      daySet.add(rule.dayOfWeek);
    }
  }

  const languages = Array.from(languageSet);
  const consultationTypes = Array.from(typeSet);
  const operatingDays = Array.from(daySet).sort((a, b) => a - b);
  const designations = Array.from(designationSet).sort();

  const hasMeaningfulAdvancedFilters =
    consultants.length > 0 &&
    (languages.length > 1 ||
      consultationTypes.length > 1 ||
      operatingDays.length > 0 ||
      designations.length > 1);

  return {
    languages,
    consultationTypes,
    operatingDays,
    designations,
    hasMeaningfulAdvancedFilters,
  };
}

/**
 * Transparent non-hierarchical consultant sorting.
 * Never sorts by medical quality, popularity, unverified ratings, or revenue.
 */
export function sortConsultants(
  consultants: ReadonlyArray<ConsultantPublicDTO>,
  sortOption: ConsultantSortOption = 'display_order',
): ReadonlyArray<ConsultantPublicDTO> {
  const copy = [...consultants];

  if (sortOption === 'name_asc') {
    return copy.sort((a, b) => a.fullName.localeCompare(b.fullName, 'en'));
  }

  if (sortOption === 'name_desc') {
    return copy.sort((a, b) => b.fullName.localeCompare(a.fullName, 'en'));
  }

  return copy.sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) {
      return a.displayOrder - b.displayOrder;
    }
    return a.fullName.localeCompare(b.fullName, 'en');
  });
}
