import type { VerificationStatus } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';

export type HealthCheckupAvailabilityStatus =
  | 'unavailable'
  | 'pending_confirmation'
  | 'available';

export type HealthCheckupVerificationStatus =
  | 'draft'
  | 'pending_verification'
  | 'approved';

export type HealthCheckupClinicalReviewStatus =
  | 'draft'
  | 'pending_clinical_review'
  | 'approved';

export type HealthCheckupPublicationStatus = 'unpublished' | 'published' | 'archived';

export interface HealthCheckupPackageRecord {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  includedConsultations: ReadonlyArray<LocalizedText>;
  includedTests: ReadonlyArray<LocalizedText>;
  excludedServices: ReadonlyArray<LocalizedText>;
  eligibilityInfo: LocalizedText;
  preparationInstructions: ReadonlyArray<LocalizedText>;
  /** Price stored in INR integer minor units (paise). */
  priceMinorUnits?: number;
  currency: 'INR';
  effectiveDate: string | null;
  availabilityStatus: HealthCheckupAvailabilityStatus;
  verificationStatus: HealthCheckupVerificationStatus;
  clinicalReviewStatus: HealthCheckupClinicalReviewStatus;
  publicationStatus: HealthCheckupPublicationStatus;
  displayVerificationBadge: VerificationStatus;
  reviewerReference: string | null;
  lastReviewedAt: string | null;
}

export interface HealthCheckupPublicDTO {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  includedConsultations: ReadonlyArray<LocalizedText>;
  includedTests: ReadonlyArray<LocalizedText>;
  excludedServices: ReadonlyArray<LocalizedText>;
  eligibilityInfo: LocalizedText;
  preparationInstructions: ReadonlyArray<LocalizedText>;
  approvedPriceMinorUnits?: number;
  currency: 'INR';
  effectiveDate: string | null;
  lastReviewedAt: string | null;
}
