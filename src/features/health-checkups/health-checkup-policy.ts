import { HEALTH_CHECKUP_PACKAGES_REPOSITORY } from '@/content/health-checkups';
import { formatINR } from '@/lib/formatting';
import type {
  HealthCheckupPackageRecord,
  HealthCheckupPublicDTO,
} from '@/types/health-checkups';

/**
 * Enforces strict verification, clinical review, active availability, and publication checks
 * before allowing any preventive health checkup package onto public pages or search results.
 */
export function isHealthCheckupPackagePublished(
  record: HealthCheckupPackageRecord,
): boolean {
  if (record.publicationStatus !== 'published') {
    return false;
  }
  if (record.verificationStatus !== 'approved') {
    return false;
  }
  if (record.clinicalReviewStatus !== 'approved') {
    return false;
  }
  if (!record.reviewerReference) {
    return false;
  }
  if (record.availabilityStatus !== 'available') {
    return false;
  }
  return true;
}

export function formatHealthCheckupPriceMinorUnits(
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

export function toHealthCheckupPublicDTO(
  record: HealthCheckupPackageRecord,
): HealthCheckupPublicDTO | null {
  if (!isHealthCheckupPackagePublished(record)) {
    return null;
  }

  const hasApprovedPrice =
    typeof record.priceMinorUnits === 'number' && record.priceMinorUnits > 0;

  return {
    id: record.id,
    slug: record.slug,
    name: record.name,
    description: record.description,
    includedConsultations: record.includedConsultations,
    includedTests: record.includedTests,
    excludedServices: record.excludedServices,
    eligibilityInfo: record.eligibilityInfo,
    preparationInstructions: record.preparationInstructions,
    approvedPriceMinorUnits: hasApprovedPrice ? record.priceMinorUnits : undefined,
    currency: 'INR',
    effectiveDate: record.effectiveDate,
    lastReviewedAt: record.lastReviewedAt,
  };
}

export function getPublishedHealthCheckupPackages(
  records: ReadonlyArray<HealthCheckupPackageRecord> = HEALTH_CHECKUP_PACKAGES_REPOSITORY,
): ReadonlyArray<HealthCheckupPublicDTO> {
  return records
    .map(toHealthCheckupPublicDTO)
    .filter((dto): dto is HealthCheckupPublicDTO => dto !== null);
}
