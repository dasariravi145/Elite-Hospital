import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { stripDangerousHtml } from '@/lib/security/sanitize-rich-text';
import type { SpecialitySlug } from '@/types/hospital';
import type {
  CentralFaqRecord,
  ConsentCategoryConfig,
  ConsentPreferencesState,
  HealthArticlePublicDTO,
  HealthArticleRecord,
  InsuranceProviderPublicDTO,
  InsuranceProviderRecord,
  JobVacancyPublicDTO,
  JobVacancyRecord,
  LegalDocumentRecord,
} from '@/types/public-pages';

const APPROVED_SPECIALITY_SLUGS: ReadonlySet<SpecialitySlug> = new Set(
  SPECIALITIES_REGISTRY.map((item) => item.slug),
);

/* ── Insurance Publication Policy ─────────────────────────────────────────── */

export function isInsuranceProviderPubliclyVisible(
  provider: InsuranceProviderRecord,
): boolean {
  return (
    provider.publicationStatus === 'published' &&
    provider.verificationStatus === 'verified'
  );
}

export function toInsuranceProviderPublicDTO(
  provider: InsuranceProviderRecord,
): InsuranceProviderPublicDTO | null {
  if (!isInsuranceProviderPubliclyVisible(provider)) {
    return null;
  }

  const logoAsset = provider.approvedLogoAssetId
    ? getImageAssetById(provider.approvedLogoAssetId)
    : undefined;

  return {
    id: provider.id,
    slug: provider.slug,
    name: provider.name,
    approvedLogoAssetId:
      logoAsset && isImageAssetRenderable(logoAsset)
        ? provider.approvedLogoAssetId
        : undefined,
    tpaInfo: provider.tpaInfo,
    schemeCategory: provider.schemeCategory,
    cashlessEligibilityNote: provider.cashlessEligibilityNote,
    reimbursementNote: provider.reimbursementNote,
    effectiveFrom: provider.effectiveFrom,
    effectiveTo: provider.effectiveTo,
  };
}

export function getPublishedInsuranceProviders(
  records: ReadonlyArray<InsuranceProviderRecord>,
): ReadonlyArray<InsuranceProviderPublicDTO> {
  return records
    .map(toInsuranceProviderPublicDTO)
    .filter((dto): dto is InsuranceProviderPublicDTO => dto !== null);
}

/* ── Health Library Article Publication Policy ────────────────────────────── */

export function isHealthArticleClinicallyReviewed(
  article: HealthArticleRecord,
): boolean {
  return (
    article.clinicalReviewStatus === 'approved' &&
    typeof article.medicalReviewerReference === 'string' &&
    article.medicalReviewerReference.trim().length > 0 &&
    Boolean(article.lastMedicallyReviewedAt)
  );
}

export function isHealthArticlePublished(article: HealthArticleRecord): boolean {
  return (
    article.publicationStatus === 'published' &&
    isHealthArticleClinicallyReviewed(article)
  );
}

export function toHealthArticlePublicDTO(
  article: HealthArticleRecord,
): HealthArticlePublicDTO | null {
  if (!isHealthArticlePublished(article)) {
    return null;
  }

  const featuredAsset = article.featuredImageAssetId
    ? getImageAssetById(article.featuredImageAssetId)
    : undefined;

  return {
    id: article.id,
    slug: article.slug,
    title: {
      en: stripDangerousHtml(article.title.en),
      te: stripDangerousHtml(article.title.te),
    },
    shortDescription: {
      en: stripDangerousHtml(article.shortDescription.en),
      te: stripDangerousHtml(article.shortDescription.te),
    },
    topicCategory: article.topicCategory,
    sections: article.sections.map((section) => ({
      id: section.id,
      heading: {
        en: stripDangerousHtml(section.heading.en),
        te: stripDangerousHtml(section.heading.te),
      },
      paragraphs: section.paragraphs.map((p) => ({
        en: stripDangerousHtml(p.en),
        te: stripDangerousHtml(p.te),
      })),
      bulletPoints: section.bulletPoints?.map((b) => ({
        en: stripDangerousHtml(b.en),
        te: stripDangerousHtml(b.te),
      })),
    })),
    relatedSpecialitySlugs: article.relatedSpecialitySlugs.filter((slug) =>
      APPROVED_SPECIALITY_SLUGS.has(slug),
    ),
    relatedTreatmentSlugs: article.relatedTreatmentSlugs,
    authorDisplayName: article.authorDisplayName,
    authorRole: article.authorRole,
    medicalReviewerPublicName: article.medicalReviewerPublicName,
    sourceReferences: article.sourceReferences,
    featuredImageAssetId:
      featuredAsset && isImageAssetRenderable(featuredAsset)
        ? article.featuredImageAssetId
        : undefined,
    estimatedReadingMinutes: article.estimatedReadingMinutes,
    publishedAt: article.publishedAt,
    lastMedicallyReviewedAt: article.lastMedicallyReviewedAt,
    updatedAt: article.updatedAt,
    seo: article.seo,
  };
}

export function getPublishedHealthArticles(
  records: ReadonlyArray<HealthArticleRecord>,
): ReadonlyArray<HealthArticlePublicDTO> {
  return records
    .map(toHealthArticlePublicDTO)
    .filter((dto): dto is HealthArticlePublicDTO => dto !== null);
}

/* ── Careers Publication Policy ───────────────────────────────────────────── */

export function isJobVacancyPublished(vacancy: JobVacancyRecord): boolean {
  return (
    vacancy.publicationStatus === 'published' &&
    vacancy.vacancyStatus === 'open'
  );
}

export function toJobVacancyPublicDTO(
  vacancy: JobVacancyRecord,
): JobVacancyPublicDTO | null {
  if (!isJobVacancyPublished(vacancy)) {
    return null;
  }

  return {
    id: vacancy.id,
    slug: vacancy.slug,
    title: vacancy.title,
    department: vacancy.department,
    employmentType: vacancy.employmentType,
    location: vacancy.location,
    description: vacancy.description,
    qualificationRequirements: vacancy.qualificationRequirements,
    experienceRequirements: vacancy.experienceRequirements,
    applicationInstructions: vacancy.applicationInstructions,
    applicationDeadline: vacancy.applicationDeadline,
    recruitmentContactPhone: vacancy.recruitmentContactPhone,
  };
}

export function getPublishedJobVacancies(
  records: ReadonlyArray<JobVacancyRecord>,
): ReadonlyArray<JobVacancyPublicDTO> {
  return records
    .map(toJobVacancyPublicDTO)
    .filter((dto): dto is JobVacancyPublicDTO => dto !== null);
}

/* ── FAQ Governance ───────────────────────────────────────────────────────── */

export function isCentralFaqPublished(faq: CentralFaqRecord): boolean {
  if (faq.publicationStatus !== 'published') {
    return false;
  }
  if (faq.clinicalReviewRequired && !faq.clinicalReviewApproved) {
    return false;
  }
  return true;
}

/* ── Legal & Consent Policies ─────────────────────────────────────────────── */

export function isLegalDocumentApprovedForProduction(
  doc: LegalDocumentRecord,
): boolean {
  return (
    doc.draftStatus === 'final' &&
    doc.legalReviewStatus === 'approved' &&
    doc.hospitalApprovalStatus === 'approved' &&
    Boolean(doc.effectiveDate) &&
    typeof doc.reviewerReference === 'string' &&
    doc.reviewerReference.trim().length > 0
  );
}

export const CONSENT_COOKIE_CATEGORIES: ReadonlyArray<ConsentCategoryConfig> = [
  {
    key: 'essential',
    required: true,
    defaultEnabled: true,
    activeInCurrentPhase: true,
    label: {
      en: 'Essential Functional Cookies',
      te: 'అవసరమైన ఫంక్షనల్ కుకీలు',
    },
    description: {
      en: 'Strictly necessary for security headers, CSRF protection, and selected display language (EN/తెలుగు).',
      te: 'వెబ్‌సైట్ భద్రత మరియు మీరు ఎంచుకున్న భాష (తెలుగు/English) కోసం మాత్రమే ఉపయోగించబడతాయి.',
    },
  },
  {
    key: 'preferences',
    required: false,
    defaultEnabled: false,
    activeInCurrentPhase: false,
    label: {
      en: 'Optional Preferences (Inactive)',
      te: 'ఐచ్ఛిక ప్రాధాన్యతలు (ప్రస్తుతం నిష్క్రియం)',
    },
    description: {
      en: 'Reserved for future opt-in accessibility or interface convenience preferences.',
      te: 'భవిష్యత్ ప్రాధాన్యతల కోసం కేటాయించబడింది; ప్రస్తుతం ఏ సమాచారం సేకరించబడదు.',
    },
  },
  {
    key: 'analytics',
    required: false,
    defaultEnabled: false,
    activeInCurrentPhase: false,
    label: {
      en: 'Optional Analytics (Inactive)',
      te: 'ఐచ్ఛిక అనలిటిక్స్ (ప్రస్తుతం నిష్క్రియం)',
    },
    description: {
      en: 'No optional analytics or marketing cookies are loaded in the current release.',
      te: 'ప్రస్తుత దశలో ఎలాంటి అనలిటిక్స్ లేదా మార్కెటింగ్ ట్రాకింగ్ కుకీలు లోడ్ చేయబడవు.',
    },
  },
];

export const DEFAULT_CONSENT_PREFERENCES: ConsentPreferencesState = {
  version: 'draft-v1.0',
  essential: true,
  preferences: false,
  analytics: false,
  updatedAt: null,
};
