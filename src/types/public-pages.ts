import type {
  PatientExperienceRecord,
  SpecialitySlug,
  VerificationStatus,
} from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';

export type PublicPublicationStatus = 'unpublished' | 'published' | 'archived';

/* ── Insurance Domain ─────────────────────────────────────────────────────── */

export type InsuranceSchemeCategory =
  | 'private_insurance'
  | 'tpa'
  | 'government_scheme'
  | 'corporate';

export interface InsuranceProviderRecord {
  id: string;
  slug: string;
  name: LocalizedText;
  approvedLogoAssetId?: string;
  tpaInfo?: LocalizedText;
  schemeCategory: InsuranceSchemeCategory;
  cashlessEligibilityNote: LocalizedText;
  reimbursementNote: LocalizedText;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  verificationStatus: VerificationStatus;
  publicationStatus: PublicPublicationStatus;
  lastVerifiedAt: string | null;
}

export interface InsuranceProviderPublicDTO {
  id: string;
  slug: string;
  name: LocalizedText;
  approvedLogoAssetId?: string;
  tpaInfo?: LocalizedText;
  schemeCategory: InsuranceSchemeCategory;
  cashlessEligibilityNote: LocalizedText;
  reimbursementNote: LocalizedText;
  effectiveFrom: string | null;
  effectiveTo: string | null;
}

/* ── Health Library Domain ────────────────────────────────────────────────── */

export type HealthArticlePublicationStatus =
  | 'draft'
  | 'editorial_review'
  | 'clinical_review'
  | 'approved'
  | 'published'
  | 'unpublished'
  | 'archived';

export type HealthArticleClinicalReviewStatus =
  | 'draft'
  | 'pending_review'
  | 'approved';

export type HealthArticleTopicCategory =
  | 'first-visit-preparation'
  | 'bone-and-joint-care'
  | 'womens-health'
  | 'general-health'
  | 'rehabilitation'
  | 'hospital-processes';

export interface HealthArticleSection {
  id: string;
  heading: LocalizedText;
  paragraphs: ReadonlyArray<LocalizedText>;
  bulletPoints?: ReadonlyArray<LocalizedText>;
}

export interface HealthArticleRecord {
  id: string;
  slug: string;
  title: LocalizedText;
  shortDescription: LocalizedText;
  topicCategory: HealthArticleTopicCategory;
  sections: ReadonlyArray<HealthArticleSection>;
  relatedSpecialitySlugs: ReadonlyArray<SpecialitySlug>;
  relatedTreatmentSlugs: ReadonlyArray<string>;
  authorDisplayName?: string;
  authorRole?: string;
  medicalReviewerReference: string | null;
  medicalReviewerPublicName?: string;
  sourceReferences: ReadonlyArray<string>;
  featuredImageAssetId?: string;
  estimatedReadingMinutes: number;
  clinicalReviewStatus: HealthArticleClinicalReviewStatus;
  publicationStatus: HealthArticlePublicationStatus;
  publishedAt: string | null;
  lastMedicallyReviewedAt: string | null;
  updatedAt: string;
  seo: {
    title: LocalizedText;
    description: LocalizedText;
  };
}

export interface HealthArticlePublicDTO {
  id: string;
  slug: string;
  title: LocalizedText;
  shortDescription: LocalizedText;
  topicCategory: HealthArticleTopicCategory;
  sections: ReadonlyArray<HealthArticleSection>;
  relatedSpecialitySlugs: ReadonlyArray<SpecialitySlug>;
  relatedTreatmentSlugs: ReadonlyArray<string>;
  authorDisplayName?: string;
  authorRole?: string;
  medicalReviewerPublicName?: string;
  sourceReferences: ReadonlyArray<string>;
  featuredImageAssetId?: string;
  estimatedReadingMinutes: number;
  publishedAt: string | null;
  lastMedicallyReviewedAt: string | null;
  updatedAt: string;
  seo: {
    title: LocalizedText;
    description: LocalizedText;
  };
}

/* ── Careers Domain ───────────────────────────────────────────────────────── */

export type EmploymentType =
  | 'full_time'
  | 'part_time'
  | 'consultant'
  | 'contract';

export type JobVacancyActiveStatus = 'open' | 'closed' | 'on_hold';

export interface JobVacancyRecord {
  id: string;
  slug: string;
  title: LocalizedText;
  department: LocalizedText;
  employmentType: EmploymentType;
  location: LocalizedText;
  description: LocalizedText;
  qualificationRequirements: ReadonlyArray<LocalizedText>;
  experienceRequirements?: LocalizedText;
  applicationInstructions: LocalizedText;
  applicationDeadline: string | null;
  recruitmentContactPhone?: string;
  publicationStatus: PublicPublicationStatus;
  vacancyStatus: JobVacancyActiveStatus;
  createdAt: string;
  updatedAt: string;
}

export interface JobVacancyPublicDTO {
  id: string;
  slug: string;
  title: LocalizedText;
  department: LocalizedText;
  employmentType: EmploymentType;
  location: LocalizedText;
  description: LocalizedText;
  qualificationRequirements: ReadonlyArray<LocalizedText>;
  experienceRequirements?: LocalizedText;
  applicationInstructions: LocalizedText;
  applicationDeadline: string | null;
  recruitmentContactPhone?: string;
}

/* ── Central FAQ Domain ───────────────────────────────────────────────────── */

export type FaqCategorySlug =
  | 'general-hospital'
  | 'consultations-appointments'
  | 'doctors-specialities'
  | 'hospital-facilities'
  | 'admission-discharge'
  | 'insurance-billing'
  | 'health-checkups'
  | 'online-consultation'
  | 'emergency-assistance'
  | 'website-privacy';

export interface CentralFaqRecord {
  id: string;
  order: number;
  category: FaqCategorySlug;
  relatedPagePath: string;
  question: LocalizedText;
  answer: LocalizedText;
  sourceReference: string;
  verificationStatus: VerificationStatus;
  clinicalReviewRequired: boolean;
  clinicalReviewApproved: boolean;
  publicationStatus: PublicPublicationStatus;
  lastReviewedAt: string | null;
}

/* ── Legal & Consent Architecture ─────────────────────────────────────────── */

export type LegalDocumentType =
  | 'privacy-policy'
  | 'terms-and-conditions'
  | 'accessibility';

export type LegalApprovalState = 'draft' | 'pending_review' | 'approved';

export interface LegalDocumentSection {
  id: string;
  heading: LocalizedText;
  paragraphs: ReadonlyArray<LocalizedText>;
  bullets?: ReadonlyArray<LocalizedText>;
}

export interface LegalDocumentRecord {
  id: string;
  documentType: LegalDocumentType;
  version: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  draftStatus: 'draft' | 'final';
  legalReviewStatus: LegalApprovalState;
  hospitalApprovalStatus: LegalApprovalState;
  effectiveDate: string | null;
  publishedAt: string | null;
  updatedAt: string;
  reviewerReference: string | null;
  sections: ReadonlyArray<LegalDocumentSection>;
}

export interface ConsentCategoryConfig {
  key: 'essential' | 'preferences' | 'analytics';
  required: boolean;
  defaultEnabled: boolean;
  activeInCurrentPhase: boolean;
  label: LocalizedText;
  description: LocalizedText;
}

export interface ConsentPreferencesState {
  version: string;
  essential: true;
  preferences: boolean;
  analytics: false;
  updatedAt: string | null;
}

/* ── Approved Knowledge Interface (Future RAG Integration) ────────────────── */

export type ApprovedKnowledgeCategory =
  | 'hospital_contact'
  | 'opd_timings'
  | 'specialities'
  | 'consultants'
  | 'treatments'
  | 'facilities'
  | 'patient_guidance'
  | 'insurance'
  | 'faqs'
  | 'health_articles'
  | 'emergency_info';

export interface ApprovedKnowledgeRecord {
  id: string;
  category: ApprovedKnowledgeCategory;
  sourceReference: string;
  sourcePath: string;
  locale: 'en' | 'te';
  title: string;
  content: string;
  verificationStatus: VerificationStatus;
  publicationStatus: 'published';
  lastReviewedAt: string | null;
  contentVersion: string;
}

export type LegacyPatientExperience = PatientExperienceRecord;
