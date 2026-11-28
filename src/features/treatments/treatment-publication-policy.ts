import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { formatINR } from '@/lib/formatting';
import type { SpecialitySlug } from '@/types/hospital';
import type {
  PublicTreatmentPriceDTO,
  TreatmentContentRecord,
  TreatmentPublicDTO,
} from '@/types/treatments';

const APPROVED_TREATMENT_SLUGS: ReadonlySet<string> = new Set([
  'hip-replacement',
  'knee-replacement',
  'joint-replacement',
  'bariatric-surgery',
  'caesarean-delivery',
  'plastic-surgery',
  'skin-grafting',
  'physical-therapy',
]);

const APPROVED_SPECIALITY_SLUGS: ReadonlySet<SpecialitySlug> = new Set(
  SPECIALITIES_REGISTRY.map((spec) => spec.slug),
);

/**
 * Central Treatment Publication Policy.
 * Separates publication status from clinical review and hospital-level confirmation.
 * Excludes draft, unpublished, archived, or unrecognised entries from all public views.
 */
export function isTreatmentPublished(record: TreatmentContentRecord): boolean {
  if (record.publicationStatus !== 'published') {
    return false;
  }
  if (record.clinicalReviewStatus === 'draft') {
    return false;
  }
  if (record.hospitalVerificationStatus === 'draft') {
    return false;
  }
  return APPROVED_TREATMENT_SLUGS.has(record.slug);
}

/**
 * Checks whether a treatment record has formally completed documented clinical review
 * by an identifiable approved reviewer reference. Never invents clinical reviewers.
 */
export function isTreatmentClinicallyReviewed(record: TreatmentContentRecord): boolean {
  return (
    record.clinicalReviewStatus === 'approved' &&
    typeof record.reviewerReference === 'string' &&
    record.reviewerReference.trim().length > 0
  );
}

/**
 * Checks whether Elite Hospital has formally verified operational service availability.
 */
export function isHospitalServiceConfirmed(record: TreatmentContentRecord): boolean {
  return record.hospitalVerificationStatus === 'approved';
}

export function isTreatmentFullyConfirmed(record: TreatmentContentRecord): boolean {
  return (
    isTreatmentPublished(record) &&
    isTreatmentClinicallyReviewed(record) &&
    isHospitalServiceConfirmed(record)
  );
}

/**
 * Formats approved treatment prices stored in INR minor units (paise).
 * Returns null when price is unavailable or <= 0 so unknown prices never show as ₹0.
 */
export function formatTreatmentPriceMinorUnits(
  amountMinorUnits?: number | null,
): string | null {
  if (typeof amountMinorUnits !== 'number' || !Number.isFinite(amountMinorUnits)) {
    return null;
  }
  if (amountMinorUnits <= 0) {
    return null;
  }
  const wholeRupees = Math.round(amountMinorUnits / 100);
  if (wholeRupees <= 0) {
    return null;
  }
  return formatINR(wholeRupees);
}

/**
 * Maps internal treatment content records to privacy- & governance-safe public DTOs,
 * concealing internal reviewer refs, drafts, and unapproved service prices.
 */
export function toTreatmentPublicDTO(
  record: TreatmentContentRecord,
): TreatmentPublicDTO | null {
  if (!isTreatmentPublished(record)) {
    return null;
  }

  const clinicallyReviewed = isTreatmentClinicallyReviewed(record);
  const hospitalServiceConfirmed = isHospitalServiceConfirmed(record);

  const hasApprovedPrice =
    hospitalServiceConfirmed &&
    record.priceInfo.verificationStatus === 'approved' &&
    typeof record.priceInfo.amountMinorUnits === 'number' &&
    record.priceInfo.amountMinorUnits > 0;

  const approvedPrice: PublicTreatmentPriceDTO | undefined = hasApprovedPrice
    ? {
        amountMinorUnits: record.priceInfo.amountMinorUnits as number,
        currency: 'INR',
        effectiveDate: record.priceInfo.effectiveDate,
        includedServices: record.priceInfo.includedServices,
        excludedServices: record.priceInfo.excludedServices,
      }
    : undefined;

  return {
    id: record.id,
    slug: record.slug,
    order: record.order,
    name: record.name,
    alternativeTerms: record.alternativeTerms,
    categorySlug: record.categorySlug,
    headline: record.headline,
    shortDescription: record.shortDescription,
    introduction: record.introduction,
    reasonsForAssessment: record.reasonsForAssessment,
    assessmentAndConsultation: record.assessmentAndConsultation,
    generalPreparation: record.generalPreparation,
    generalRecovery: record.generalRecovery,
    generalRisksAndLimitations: record.generalRisksAndLimitations,
    approvedHospitalServiceInfo: record.approvedHospitalServiceInfo,
    relatedSpecialitySlugs: record.relatedSpecialitySlugs.filter((slug) =>
      APPROVED_SPECIALITY_SLUGS.has(slug),
    ),
    relatedConsultantIds: hospitalServiceConfirmed ? record.relatedConsultantIds : [],
    relatedTreatmentSlugs: record.relatedTreatmentSlugs.filter((slug) =>
      APPROVED_TREATMENT_SLUGS.has(slug),
    ),
    approvedPrice,
    primaryImageAssetId: record.primaryImageAssetId,
    supportingImageAssetIds: record.supportingImageAssetIds,
    faqs: record.faqs,
    editorialVariant: record.editorialVariant,
    seo: record.seo,
    isClinicallyReviewed: clinicallyReviewed,
    isHospitalServiceConfirmed: hospitalServiceConfirmed,
    lastReviewedAt: clinicallyReviewed ? record.lastReviewedAt : null,
  };
}
