import type { LocalizedText } from '@/types/i18n';

export type VerificationStatus = 'provisional' | 'verified' | 'pending_review';

export interface VerificationMetadata {
  sourceReference: string;
  verificationStatus: VerificationStatus;
  lastVerifiedAt: string | null;
  verificationNote?: string;
}

export interface VerifiableField<T> {
  value: T;
  verification: VerificationMetadata;
}

export interface OpdSessionTiming {
  id: 'morning' | 'evening';
  label: LocalizedText;
  startTime24: string;
  endTime24: string;
  displayRange: LocalizedText;
}

export interface BrandAssetConfig {
  logoSrc: string | null;
  width: number;
  height: number;
  alt: LocalizedText;
  verification: VerificationMetadata;
}

export interface HospitalProfile {
  brandName: string;
  teluguName: string;
  tagline: LocalizedText;
  timezone: 'Asia/Kolkata';
  currency: 'INR';
  brandAsset: BrandAssetConfig;
  address: {
    line1: string;
    locality: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    /** Only published when independently confirmed in approved hospital documentation. */
    plusCode: string | null;
    plusCodeVerified: boolean;
    directionsUrl: string;
    formatted: LocalizedText;
    verification: VerificationMetadata;
  };
  contact: {
    primaryDisplay: string;
    internationalDisplay: string;
    telHref: string;
    nationalEmergencyNumber: string;
    emergencyServiceAvailable24Hours: VerifiableField<boolean>;
    verification: VerificationMetadata;
  };
  capacity: {
    totalHospitalBeds: VerifiableField<number>;
    icuBeds: VerifiableField<number>;
  };
  opdSchedule: {
    operatingDays: LocalizedText;
    operatingDayIndices: ReadonlyArray<number>;
    sessions: ReadonlyArray<OpdSessionTiming>;
    verification: VerificationMetadata;
  };
  suppliedListings: {
    googleRating: VerifiableField<number>;
    googleReviewCount: VerifiableField<number>;
  };
}

export type SpecialitySlug =
  | 'orthopaedics'
  | 'gynaecology-and-obstetrics'
  | 'general-medicine'
  | 'dermatology'
  | 'endocrinology'
  | 'physiotherapy'
  | 'psychiatry'
  | 'rheumatology';

export interface SpecialityRecord {
  slug: SpecialitySlug;
  order: number;
  name: LocalizedText;
  summary: LocalizedText;
  relatedProcedures: ReadonlyArray<string>;
  verification: VerificationMetadata;
}

export type TreatmentCategory = 'procedure' | 'diagnostic_support';

export interface TreatmentOrServiceRecord {
  slug: string;
  category: TreatmentCategory;
  name: LocalizedText;
  summary: LocalizedText;
  specialitySlugs: ReadonlyArray<SpecialitySlug>;
  verification: VerificationMetadata;
}

export type ImageCategory =
  | 'hospital_exterior'
  | 'hospital_signage'
  | 'hospital_entrance'
  | 'reception_waiting'
  | 'patient_rooms'
  | 'icu_facilities'
  | 'medical_equipment'
  | 'medical_consultations'
  | 'hospital_team'
  | 'pharmacy'
  | 'radiology_xray'
  | 'orthopaedics'
  | 'gynaecology'
  | 'general_medicine'
  | 'dermatology'
  | 'physiotherapy'
  | 'psychiatry'
  | 'endocrinology'
  | 'rheumatology'
  | 'treatment_procedures'
  | 'consultant_portraits'
  | 'hospital_gallery';

export type ImageAssetStatus = 'missing_asset' | 'pending_review' | 'verified';
export type ImageSourceKind =
  | 'authentic_hospital'
  | 'licensed_medical_stock'
  | 'decorative_brand'
  | 'pending'
  | 'rejected';
export type ConsentStatus = 'not_applicable' | 'pending_consent' | 'signed_consent';
export type ImageFocalPoint = 'center' | 'top' | 'bottom' | 'left' | 'right';
export type ImageCropPreference =
  | 'landscape'
  | 'portrait'
  | 'square'
  | 'editorial_wide';

export interface ImageVariant {
  format: 'avif' | 'webp' | 'jpeg' | 'svg';
  width: number;
  height: number;
  src: string;
}

export interface HospitalImageAsset {
  id: string;
  category: ImageCategory;
  sourceKind: ImageSourceKind;
  title: LocalizedText;
  src: string | null;
  alt: LocalizedText;
  caption?: LocalizedText;
  width: number;
  height: number;
  aspectRatio: string;
  focalPoint: ImageFocalPoint;
  preferredCrop: ImageCropPreference;
  ownershipAndLicense: string;
  attributionRequirements?: string;
  verificationStatus: ImageAssetStatus;
  consentStatus: ConsentStatus;
  publicationApproved?: boolean;
  variants: ReadonlyArray<ImageVariant>;
  intendedDisplayLocation: string;
  purpose: string;
  priorityEligible: boolean;
  lastReviewDate: string | null;
  editorialFallbackTitle: LocalizedText;
  editorialFallbackSubtitle: LocalizedText;
  internalLaunchNote: string;
}

export interface ConsultantProfileRecord {
  id: string;
  slug: string;
  fullName: string;
  designation?: LocalizedText;
  qualifications?: string;
  registrationNumber?: string;
  specialitySlug: SpecialitySlug;
  languagesSpoken: ReadonlyArray<'en' | 'te'>;
  consultationScheduleSummary?: LocalizedText;
  consultationFeeInr?: number;
  portraitAssetId?: string;
  verification: VerificationMetadata;
  isTestFixture?: boolean;
}

export type ReviewPermissionStatus =
  | 'pending_permission'
  | 'approved_for_publication'
  | 'restricted';

export interface PatientExperienceRecord {
  id: string;
  excerpt: LocalizedText;
  reviewerDisplayName?: string;
  sourceLabel: string;
  reviewDate?: string;
  rating?: number;
  permissionStatus: ReviewPermissionStatus;
  verification: VerificationMetadata;
  isTestFixture?: boolean;
}
