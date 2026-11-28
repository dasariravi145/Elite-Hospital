import 'server-only';
import { getServerEnv } from '@/config/env';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import { CONSULTANT_SCHEDULE_EXCEPTIONS, CONSULTANT_SCHEDULE_RULES } from '@/content/consultants';
import { getPublishedSpecialities, getPublishedSpecialityBySlug, SPECIALITY_CONTENT_REPOSITORY } from '@/content/speciality-details';
import type { AdminSpecialityGovernanceDTO } from '@/domain/admin/consultant-types';
import type {
  ConsultantScheduleEntity,
  ScheduleExceptionEntity,
} from '@/domain/appointments/types';
import { filterConsultants, sortConsultants } from '@/features/consultants/consultant-search';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import {
  getApprovedExceptionsForConsultant,
  getApprovedSchedulesForConsultant,
  getPublishedConsultantBySlug,
  listPublishedConsultants,
} from '@/services/consultant-service';
import type {
  ConsultantLanguageCode,
  ConsultantPublicDTO,
  ConsultantScheduleException,
  ConsultantScheduleRule,
  ConsultationType,
  OpdOperatingWeekday,
} from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import type { SpecialityContentRecord } from '@/types/specialities';

export const PUBLIC_CACHE_TAGS = {
  consultants: 'public-consultants',
  specialities: 'public-specialities',
  schedules: 'public-schedules',
  cms: 'public-cms',
} as const;

export async function revalidatePublicHospitalPages(options?: {
  readonly consultantSlug?: string;
  readonly specialitySlug?: string;
  readonly treatmentSlug?: string;
  readonly articleSlug?: string;
  readonly pageSlug?: string;
  readonly tags?: ReadonlyArray<string>;
}): Promise<void> {
  try {
    const nextCache = (await import('next/cache')) as {
      revalidatePath?: (path: string, type?: 'page' | 'layout') => void;
      revalidateTag?: (tag: string, profile?: string) => void;
    };

    const paths = [
      '/',
      '/about',
      '/doctors',
      '/specialities',
      '/treatments',
      '/facilities',
      '/gallery',
      '/health-library',
      '/patient-experiences',
      '/faq',
      '/careers',
      '/contact',
      '/patient-guide',
      '/insurance',
      '/health-checkups',
      '/privacy-policy',
      '/terms-and-conditions',
      '/accessibility',
      '/appointments',
      '/sitemap.xml',
      '/api/v1/consultants',
      '/api/v1/specialities',
      '/api/v1/appointments/configuration',
    ];
    if (options?.consultantSlug) {
      paths.push(`/doctors/${options.consultantSlug}`);
      paths.push(`/api/v1/consultants/${options.consultantSlug}`);
    }
    if (options?.specialitySlug) {
      paths.push(`/specialities/${options.specialitySlug}`);
    }
    if (options?.treatmentSlug) {
      paths.push(`/treatments/${options.treatmentSlug}`);
    }
    if (options?.articleSlug) {
      paths.push(`/health-library/${options.articleSlug}`);
    }
    if (options?.pageSlug && options.pageSlug.startsWith('/')) {
      paths.push(options.pageSlug);
    }

    for (const path of paths) {
      try {
        nextCache.revalidatePath?.(path);
      } catch {
        // Ignore outside Next request lifecycle (e.g. unit tests or CLI workers).
      }
    }

    const tags = options?.tags ?? [
      PUBLIC_CACHE_TAGS.consultants,
      PUBLIC_CACHE_TAGS.specialities,
      PUBLIC_CACHE_TAGS.schedules,
      PUBLIC_CACHE_TAGS.cms,
    ];
    for (const tag of tags) {
      try {
        nextCache.revalidateTag?.(tag, 'default');
      } catch {
        // Ignore outside Next request lifecycle.
      }
    }
  } catch {
    // Gracefully skip cache API outside Next runtime.
  }
}

export function mapScheduleEntityToPublicRule(
  entity: ConsultantScheduleEntity,
): ConsultantScheduleRule {
  return {
    id: entity.id,
    consultantId: entity.consultantId,
    dayOfWeek: entity.dayOfWeek as OpdOperatingWeekday,
    sessionType: entity.sessionId,
    consultationType: entity.consultationType,
    startTime24: entity.startTime24,
    endTime24: entity.endTime24,
    timezone: 'Asia/Kolkata',
    effectiveStartDate: entity.effectiveStartDate,
    effectiveEndDate: entity.effectiveEndDate,
    approvalStatus:
      entity.approvalStatus === 'approved'
        ? 'approved'
        : entity.approvalStatus === 'rejected'
          ? 'rejected'
          : 'pending',
    isActive: entity.isActive,
  };
}

export function mapExceptionEntityToPublicException(
  entity: ScheduleExceptionEntity,
): ConsultantScheduleException {
  return {
    id: entity.id,
    consultantId: entity.consultantId,
    exceptionDate: entity.exceptionDate,
    kind:
      entity.exceptionType === 'leave'
        ? 'consultant_leave'
        : entity.exceptionType === 'modified_schedule' ||
          entity.exceptionType === 'additional_approved_session'
          ? 'temporary_change'
          : entity.exceptionType === 'temporary_closure'
            ? 'hospital_holiday'
            : 'temporarily_unavailable',
    sessionType: entity.sessionScope,
    overrideStartTime24: entity.overrideStartTime24 ?? undefined,
    overrideEndTime24: entity.overrideEndTime24 ?? undefined,
    reasonSummary: entity.publicNote ?? undefined,
    approvalStatus:
      entity.approvalStatus === 'approved'
        ? 'approved'
        : entity.approvalStatus === 'rejected'
          ? 'rejected'
          : 'pending',
    isActive: entity.isActive,
  };
}

function resolveLivePublicDto(dossier: {
  readonly approvedPublicSnapshotDto: ConsultantPublicDTO | null;
  readonly publicPreviewDto: ConsultantPublicDTO;
}): ConsultantPublicDTO {
  // Section 12: previously published consultants serve their approved snapshot while draft edits remain isolated.
  return dossier.approvedPublicSnapshotDto ?? dossier.publicPreviewDto;
}

export async function readPublicConsultantsFromUow(
  uow: UnitOfWorkManager,
  filters?: {
    readonly specialitySlug?: SpecialitySlug;
    readonly consultationType?: ConsultationType;
    readonly language?: ConsultantLanguageCode;
    readonly search?: string;
  },
): Promise<{
  readonly consultants: ReadonlyArray<ConsultantPublicDTO>;
  readonly scheduleRules: ReadonlyArray<ConsultantScheduleRule>;
}> {
  const repos = uow.getReadRepositories();
  const [dossiers, activeSpecs] = await Promise.all([
    repos.consultantGovernance.listPublishedPublicConsultantDossiers(),
    repos.specialities.listPublicActive(),
  ]);

  const activeSpecSlugs = new Set(activeSpecs.map((s) => s.slug));
  const publishedDtos = dossiers
    .map(resolveLivePublicDto)
    .filter((dto) => activeSpecSlugs.has(dto.primarySpecialitySlug));

  const filtered = filterConsultants(publishedDtos, {
    specialitySlugs: filters?.specialitySlug ? [filters.specialitySlug] : undefined,
    consultationType: filters?.consultationType,
    language: filters?.language,
    query: filters?.search,
  });

  const sorted = sortConsultants(filtered, 'display_order');
  const scheduleRules: ConsultantScheduleRule[] = [];
  for (const d of dossiers) {
    for (const s of d.schedules) {
      if (s.isActive && s.approvalStatus === 'approved') {
        scheduleRules.push(mapScheduleEntityToPublicRule(s));
      }
    }
  }

  return { consultants: sorted, scheduleRules };
}

export async function readPublicConsultantBySlugFromUow(
  uow: UnitOfWorkManager,
  slug: string,
): Promise<{
  readonly consultant: ConsultantPublicDTO;
  readonly scheduleRules: ReadonlyArray<ConsultantScheduleRule>;
  readonly scheduleExceptions: ReadonlyArray<ConsultantScheduleException>;
  readonly relatedConsultants: ReadonlyArray<ConsultantPublicDTO>;
} | null> {
  const repos = uow.getReadRepositories();
  const [dossier, activeSpecs] = await Promise.all([
    repos.consultantGovernance.findPublishedPublicConsultantDossierBySlug(slug),
    repos.specialities.listPublicActive(),
  ]);
  if (!dossier) return null;

  const activeSpecSlugs = new Set(activeSpecs.map((s) => s.slug));
  const dto = resolveLivePublicDto(dossier);
  if (!activeSpecSlugs.has(dto.primarySpecialitySlug)) {
    return null;
  }

  const allPublished = await repos.consultantGovernance.listPublishedPublicConsultantDossiers();
  const relatedConsultants = sortConsultants(
    allPublished
      .map(resolveLivePublicDto)
      .filter(
        (item) =>
          item.id !== dto.id &&
          (item.primarySpecialitySlug === dto.primarySpecialitySlug ||
            item.additionalSpecialitySlugs.includes(dto.primarySpecialitySlug)),
      ),
    'display_order',
  ).slice(0, 3);

  const scheduleRules = dossier.schedules
    .filter((s) => s.isActive && s.approvalStatus === 'approved')
    .map(mapScheduleEntityToPublicRule);

  const scheduleExceptions = dossier.exceptions
    .filter((e) => e.isActive && e.approvalStatus === 'approved')
    .map(mapExceptionEntityToPublicException);

  return {
    consultant: dto,
    scheduleRules,
    scheduleExceptions,
    relatedConsultants,
  };
}

export function mergeSpecialityGovernanceToContentRecord(
  gov: AdminSpecialityGovernanceDTO,
  base: SpecialityContentRecord | undefined,
): SpecialityContentRecord {
  const fallbackName = gov.name;
  const fallbackSummary = gov.summary;
  const pubStatus: SpecialityContentRecord['publicationStatus'] =
    gov.publicationStatus === 'published'
      ? 'published'
      : 'unpublished';
  return {
    id: gov.id,
    slug: gov.slug,
    order: gov.displayOrder,
    name: fallbackName,
    alternativeTerms: base?.alternativeTerms ?? { en: [], te: [] },
    headline: gov.headline ?? base?.headline ?? fallbackName,
    shortDescription: fallbackSummary,
    introduction:
      gov.introduction.length > 0
        ? [...gov.introduction]
        : base?.introduction ?? [fallbackSummary],
    generalConsultationInfo: base?.generalConsultationInfo ?? {
      en: 'Monday to Saturday — contact reception on 077998 10077 to confirm consultation sessions.',
      te: 'సోమవారం నుండి శనివారం వరకు — సంప్రదింపు సమయాల కోసం 077998 10077 వద్ద రిసెప్షన్‌ను సంప్రదించండి.',
    },
    reasonsToConsult: base?.reasonsToConsult ?? [],
    approvedHospitalServices:
      gov.approvedServices.length > 0
        ? [...gov.approvedServices]
        : base?.approvedHospitalServices ?? [],
    relatedTreatmentSlugs: base?.relatedTreatmentSlugs ?? [],
    relatedSpecialitySlugs: base?.relatedSpecialitySlugs ?? [],
    heroImageAssetId:
      gov.heroImageAssetId ?? base?.heroImageAssetId ?? 'img-hospital-exterior',
    supportingImageAssetIds: base?.supportingImageAssetIds ?? [],
    preparationNotes: base?.preparationNotes ?? [],
    faqs:
      gov.faqs.length > 0
        ? gov.faqs.map((f) => ({
          id: f.id,
          question: f.question,
          answer: f.answer,
        }))
        : base?.faqs ?? [],
    requiresEmergencyCrisisNote: base?.requiresEmergencyCrisisNote,
    editorialLayoutVariant: base?.editorialLayoutVariant ?? 'primary_care',
    seo: {
      title: gov.seo.title ?? base?.seo.title ?? fallbackName,
      description:
        gov.seo.description ?? base?.seo.description ?? fallbackSummary,
    },
    contentSource: base?.contentSource ?? 'hospital_governance_registry',
    verificationStatus: gov.verificationStatus,
    medicalReviewStatus: gov.medicalReviewStatus,
    reviewerReference: gov.reviewedByStaffId ?? base?.reviewerReference ?? null,
    lastReviewedAt: gov.lastReviewedAtIso ?? base?.lastReviewedAt ?? null,
    publicationStatus: pubStatus,
  };
}

export async function readPublicSpecialitiesFromUow(
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<SpecialityContentRecord>> {
  const govRows = await uow
    .getReadRepositories()
    .consultantGovernance.listSpecialitiesGovernance();

  if (govRows.length === 0) {
    return getPublishedSpecialities();
  }

  const baseBySlug = new Map(
    SPECIALITY_CONTENT_REPOSITORY.map((item) => [item.slug, item]),
  );

  return govRows
    .filter((g) => g.isActive && g.publicationStatus === 'published')
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((g) => mergeSpecialityGovernanceToContentRecord(g, baseBySlug.get(g.slug)));
}

export async function listPublicConsultantsLive(): Promise<{
  readonly consultants: ReadonlyArray<ConsultantPublicDTO>;
  readonly scheduleRules: ReadonlyArray<ConsultantScheduleRule>;
}> {
  const env = getServerEnv();
  if (!env.DATABASE_URL) {
    return {
      consultants: listPublishedConsultants(),
      scheduleRules: CONSULTANT_SCHEDULE_RULES,
    };
  }
  try {
    return await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      return readPublicConsultantsFromUow(uow);
    });
  } catch {
    return {
      consultants: listPublishedConsultants(),
      scheduleRules: CONSULTANT_SCHEDULE_RULES,
    };
  }
}

export async function getPublicConsultantDetailLive(slug: string): Promise<{
  readonly consultant: ConsultantPublicDTO;
  readonly scheduleRules: ReadonlyArray<ConsultantScheduleRule>;
  readonly scheduleExceptions: ReadonlyArray<ConsultantScheduleException>;
  readonly relatedConsultants: ReadonlyArray<ConsultantPublicDTO>;
} | null> {
  const env = getServerEnv();
  if (!env.DATABASE_URL) {
    const c = getPublishedConsultantBySlug(slug);
    if (!c) return null;
    const all = listPublishedConsultants();
    return {
      consultant: c,
      scheduleRules: getApprovedSchedulesForConsultant(c.id),
      scheduleExceptions: getApprovedExceptionsForConsultant(c.id),
      relatedConsultants: all
        .filter(
          (item) =>
            item.id !== c.id &&
            item.primarySpecialitySlug === c.primarySpecialitySlug,
        )
        .slice(0, 3),
    };
  }
  try {
    return await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      const res = await readPublicConsultantBySlugFromUow(uow, slug);
      if (res) return res;
      return null;
    });
  } catch {
    const c = getPublishedConsultantBySlug(slug);
    if (!c) return null;
    return {
      consultant: c,
      scheduleRules: CONSULTANT_SCHEDULE_RULES.filter((r) => r.consultantId === c.id),
      scheduleExceptions: CONSULTANT_SCHEDULE_EXCEPTIONS.filter(
        (e) => e.consultantId === c.id,
      ),
      relatedConsultants: [],
    };
  }
}

export async function listPublicSpecialitiesLive(): Promise<
  ReadonlyArray<SpecialityContentRecord>
> {
  const env = getServerEnv();
  if (!env.DATABASE_URL) {
    return getPublishedSpecialities();
  }
  try {
    return await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      return readPublicSpecialitiesFromUow(uow);
    });
  } catch {
    return getPublishedSpecialities();
  }
}

export async function getPublicSpecialityBySlugLive(
  slug: SpecialitySlug,
): Promise<{
  readonly record: SpecialityContentRecord;
  readonly consultants: ReadonlyArray<ConsultantPublicDTO>;
} | null> {
  const env = getServerEnv();
  if (!env.DATABASE_URL) {
    const record = getPublishedSpecialityBySlug(slug);
    if (!record) return null;
    const consultants = listPublishedConsultants().filter(
      (c) =>
        c.primarySpecialitySlug === slug ||
        c.additionalSpecialitySlugs.includes(slug),
    );
    return { record, consultants };
  }
  try {
    return await withRequestDatabase(async (db) => {
      const uow = new PostgresUnitOfWorkManager(db);
      const [specs, { consultants }] = await Promise.all([
        readPublicSpecialitiesFromUow(uow),
        readPublicConsultantsFromUow(uow, { specialitySlug: slug }),
      ]);
      const record = specs.find((s) => s.slug === slug);
      if (!record) return null;
      return { record, consultants };
    });
  } catch {
    const record = getPublishedSpecialityBySlug(slug);
    if (!record) return null;
    return { record, consultants: [] };
  }
}
