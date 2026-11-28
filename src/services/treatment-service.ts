import { TREATMENT_CONTENT_REPOSITORY } from '@/content/treatment-details';
import { toTreatmentPublicDTO } from '@/features/treatments/treatment-publication-policy';
import { listPublishedConsultants } from '@/services/consultant-service';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import type { TreatmentContentRecord, TreatmentPublicDTO } from '@/types/treatments';
import { treatmentSlugParamSchema } from '@/validation/treatment';

export function listPublishedTreatments(
  repository: ReadonlyArray<TreatmentContentRecord> = TREATMENT_CONTENT_REPOSITORY,
): ReadonlyArray<TreatmentPublicDTO> {
  return repository
    .map(toTreatmentPublicDTO)
    .filter((dto): dto is TreatmentPublicDTO => dto !== null)
    .sort((a, b) => a.order - b.order);
}

export function getPublishedTreatmentBySlug(
  rawSlug: string,
  repository: ReadonlyArray<TreatmentContentRecord> = TREATMENT_CONTENT_REPOSITORY,
): TreatmentPublicDTO | undefined {
  const parsed = treatmentSlugParamSchema.safeParse(rawSlug);
  if (!parsed.success) {
    return undefined;
  }
  return listPublishedTreatments(repository).find((item) => item.slug === parsed.data);
}

export function getPublishedTreatmentsForSpeciality(
  specialitySlug: SpecialitySlug,
  repository: ReadonlyArray<TreatmentContentRecord> = TREATMENT_CONTENT_REPOSITORY,
): ReadonlyArray<TreatmentPublicDTO> {
  return listPublishedTreatments(repository).filter((treatment) =>
    treatment.relatedSpecialitySlugs.includes(specialitySlug),
  );
}

export function getRelatedTreatments(
  treatment: TreatmentPublicDTO,
  repository: ReadonlyArray<TreatmentContentRecord> = TREATMENT_CONTENT_REPOSITORY,
): ReadonlyArray<TreatmentPublicDTO> {
  const published = listPublishedTreatments(repository);
  return treatment.relatedTreatmentSlugs
    .map((slug) => published.find((item) => item.slug === slug))
    .filter((item): item is TreatmentPublicDTO => Boolean(item));
}

/**
 * Resolves published consultants explicitly assigned to this procedure.
 * Never infers procedure expertise solely from speciality association.
 */
export function getVerifiedConsultantsForTreatment(
  treatment: TreatmentPublicDTO,
): ReadonlyArray<ConsultantPublicDTO> {
  if (!treatment.isHospitalServiceConfirmed || treatment.relatedConsultantIds.length === 0) {
    return [];
  }
  const idSet = new Set(treatment.relatedConsultantIds);
  return listPublishedConsultants().filter((doc) => idSet.has(doc.id));
}
