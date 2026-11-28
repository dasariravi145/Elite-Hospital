import type { SpecialitySlug, VerificationStatus } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';

export type SpecialityPublicationStatus = 'published' | 'draft' | 'unpublished';
export type MedicalReviewStatus = 'pending_medical_review' | 'reviewed';

export type SpecialityEditorialVariant =
  | 'orthopaedics'
  | 'clinical_maternal'
  | 'primary_care'
  | 'sensory_skin'
  | 'metabolic'
  | 'rehabilitation'
  | 'calm_mental_health'
  | 'autoimmune';

export interface SpecialityFaqItem {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
}

export interface SpecialityContentRecord {
  id: string;
  slug: SpecialitySlug;
  order: number;
  name: LocalizedText;
  alternativeTerms: {
    en: ReadonlyArray<string>;
    te: ReadonlyArray<string>;
  };
  headline: LocalizedText;
  shortDescription: LocalizedText;
  introduction: ReadonlyArray<LocalizedText>;
  generalConsultationInfo: LocalizedText;
  reasonsToConsult: ReadonlyArray<LocalizedText>;
  approvedHospitalServices: ReadonlyArray<LocalizedText>;
  relatedTreatmentSlugs: ReadonlyArray<string>;
  relatedSpecialitySlugs: ReadonlyArray<SpecialitySlug>;
  heroImageAssetId: string;
  supportingImageAssetIds: ReadonlyArray<string>;
  preparationNotes: ReadonlyArray<LocalizedText>;
  faqs: ReadonlyArray<SpecialityFaqItem>;
  requiresEmergencyCrisisNote?: boolean;
  editorialLayoutVariant: SpecialityEditorialVariant;
  seo: {
    title: LocalizedText;
    description: LocalizedText;
  };
  contentSource: string;
  verificationStatus: VerificationStatus;
  medicalReviewStatus: MedicalReviewStatus;
  reviewerReference: string | null;
  lastReviewedAt: string | null;
  publicationStatus: SpecialityPublicationStatus;
}
