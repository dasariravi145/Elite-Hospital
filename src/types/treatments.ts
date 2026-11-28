import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';

export type TreatmentPublicationStatus = 'unpublished' | 'published' | 'archived';

export type TreatmentHospitalVerificationStatus =
  | 'draft'
  | 'pending_hospital_verification'
  | 'approved';

export type TreatmentClinicalReviewStatus =
  | 'draft'
  | 'pending_clinical_review'
  | 'approved';

export type TreatmentCategorySlug =
  | 'bone-joint'
  | 'womens-health'
  | 'weight-related-surgery'
  | 'reconstructive'
  | 'rehabilitation';

export type TreatmentPriceStatus = 'unavailable' | 'pending_approval' | 'approved';

export type TreatmentEditorialLayoutVariant =
  | 'orthopaedic_joint'
  | 'maternal_obstetric'
  | 'metabolic_surgical'
  | 'reconstructive_care'
  | 'rehabilitation_therapy';

export interface TreatmentPriceInfo {
  /** Consultation or procedure fee stored in INR integer minor units (paise). */
  amountMinorUnits?: number;
  currency: 'INR';
  verificationStatus: TreatmentPriceStatus;
  effectiveDate: string | null;
  includedServices?: ReadonlyArray<LocalizedText>;
  excludedServices?: ReadonlyArray<LocalizedText>;
}

export interface TreatmentFaqItem {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
}

export interface TreatmentCategoryMeta {
  slug: TreatmentCategorySlug;
  label: LocalizedText;
  description: LocalizedText;
}

export interface TreatmentContentRecord {
  id: string;
  slug: string;
  order: number;
  name: LocalizedText;
  alternativeTerms: {
    en: ReadonlyArray<string>;
    te: ReadonlyArray<string>;
  };
  categorySlug: TreatmentCategorySlug;
  headline: LocalizedText;
  shortDescription: LocalizedText;
  introduction: ReadonlyArray<LocalizedText>;
  reasonsForAssessment: ReadonlyArray<LocalizedText>;
  assessmentAndConsultation: ReadonlyArray<LocalizedText>;
  generalPreparation: ReadonlyArray<LocalizedText>;
  generalRecovery: ReadonlyArray<LocalizedText>;
  generalRisksAndLimitations: ReadonlyArray<LocalizedText>;
  approvedHospitalServiceInfo: ReadonlyArray<LocalizedText>;
  relatedSpecialitySlugs: ReadonlyArray<SpecialitySlug>;
  relatedConsultantIds: ReadonlyArray<string>;
  relatedTreatmentSlugs: ReadonlyArray<string>;
  priceInfo: TreatmentPriceInfo;
  primaryImageAssetId: string;
  supportingImageAssetIds: ReadonlyArray<string>;
  faqs: ReadonlyArray<TreatmentFaqItem>;
  editorialVariant: TreatmentEditorialLayoutVariant;
  seo: {
    title: LocalizedText;
    description: LocalizedText;
  };
  contentSource: string;
  verificationStatus: VerificationStatus;
  hospitalVerificationStatus: TreatmentHospitalVerificationStatus;
  clinicalReviewStatus: TreatmentClinicalReviewStatus;
  publicationStatus: TreatmentPublicationStatus;
  reviewerReference: string | null;
  lastReviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicTreatmentPriceDTO {
  amountMinorUnits: number;
  currency: 'INR';
  effectiveDate: string | null;
  includedServices?: ReadonlyArray<LocalizedText>;
  excludedServices?: ReadonlyArray<LocalizedText>;
}

export interface TreatmentPublicDTO {
  id: string;
  slug: string;
  order: number;
  name: LocalizedText;
  alternativeTerms: {
    en: ReadonlyArray<string>;
    te: ReadonlyArray<string>;
  };
  categorySlug: TreatmentCategorySlug;
  headline: LocalizedText;
  shortDescription: LocalizedText;
  introduction: ReadonlyArray<LocalizedText>;
  reasonsForAssessment: ReadonlyArray<LocalizedText>;
  assessmentAndConsultation: ReadonlyArray<LocalizedText>;
  generalPreparation: ReadonlyArray<LocalizedText>;
  generalRecovery: ReadonlyArray<LocalizedText>;
  generalRisksAndLimitations: ReadonlyArray<LocalizedText>;
  approvedHospitalServiceInfo: ReadonlyArray<LocalizedText>;
  relatedSpecialitySlugs: ReadonlyArray<SpecialitySlug>;
  relatedConsultantIds: ReadonlyArray<string>;
  relatedTreatmentSlugs: ReadonlyArray<string>;
  approvedPrice?: PublicTreatmentPriceDTO;
  primaryImageAssetId: string;
  supportingImageAssetIds: ReadonlyArray<string>;
  faqs: ReadonlyArray<TreatmentFaqItem>;
  editorialVariant: TreatmentEditorialLayoutVariant;
  seo: {
    title: LocalizedText;
    description: LocalizedText;
  };
  isClinicallyReviewed: boolean;
  isHospitalServiceConfirmed: boolean;
  lastReviewedAt: string | null;
}
