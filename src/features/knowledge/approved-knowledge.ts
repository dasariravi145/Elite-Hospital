import { HOSPITAL_CONFIG } from '@/config/hospital';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { stripDangerousHtml } from '@/lib/security/sanitize-rich-text';
import { listPublishedConsultants } from '@/services/consultant-service';
import { listPublishedTreatments } from '@/services/treatment-service';
import type {
  ApprovedKnowledgeRecord,
  CentralFaqRecord,
  HealthArticleRecord,
  InsuranceProviderRecord,
} from '@/types/public-pages';
import {
  isCentralFaqPublished,
  isHealthArticlePublished,
  isInsuranceProviderPubliclyVisible,
} from '@/features/public/publication-policies';

export interface ApprovedKnowledgeBuildInput {
  faqs?: ReadonlyArray<CentralFaqRecord>;
  articles?: ReadonlyArray<HealthArticleRecord>;
  insuranceProviders?: ReadonlyArray<InsuranceProviderRecord>;
}

/**
 * Central Approved Public Knowledge Interface prepared for Prompts 18–22 RAG indexing.
 * Strictly emits ONLY published, verification-aware public data and excludes:
 * - Patient data, appointment records, and enquiry submissions
 * - Private consultant phone/email/document references
 * - Draft/unapproved health articles and draft legal documents
 */
export function buildApprovedPublicKnowledgeRecords(
  input: ApprovedKnowledgeBuildInput = {},
): ReadonlyArray<ApprovedKnowledgeRecord> {
  const records: ApprovedKnowledgeRecord[] = [];
  const version = 'public-knowledge-v1';

  records.push({
    id: 'kb-hospital-contact-en',
    category: 'hospital_contact',
    sourceReference: 'HOSPITAL_CONFIG.contact & HOSPITAL_CONFIG.address',
    sourcePath: '/contact',
    locale: 'en',
    title: 'Elite Hospital Tirupati Contact & Address',
    content: `${HOSPITAL_CONFIG.brandName}, ${HOSPITAL_CONFIG.address.formatted.en} General hospital contact: ${HOSPITAL_CONFIG.contact.primaryDisplay}.`,
    verificationStatus: HOSPITAL_CONFIG.address.verification.verificationStatus,
    publicationStatus: 'published',
    lastReviewedAt: HOSPITAL_CONFIG.address.verification.lastVerifiedAt,
    contentVersion: version,
  });

  records.push({
    id: 'kb-hospital-opd-en',
    category: 'opd_timings',
    sourceReference: 'HOSPITAL_CONFIG.opdSchedule',
    sourcePath: '/patient-guide',
    locale: 'en',
    title: 'General Hospital OPD Timings',
    content: `Monday to Saturday: Morning 9:30 AM – 1:30 PM, Evening 4:00 PM – 7:30 PM (IST, provisional). Individual consultant availability may vary.`,
    verificationStatus: HOSPITAL_CONFIG.opdSchedule.verification.verificationStatus,
    publicationStatus: 'published',
    lastReviewedAt: HOSPITAL_CONFIG.opdSchedule.verification.lastVerifiedAt,
    contentVersion: version,
  });

  records.push({
    id: 'kb-emergency-info-en',
    category: 'emergency_info',
    sourceReference: 'EMERGENCY_SERVICE_CONFIG',
    sourcePath: '/emergency',
    locale: 'en',
    title: 'Emergency Assistance Guidance',
    content:
      'For life-threatening emergencies in India, dial 112 immediately. 077998 10077 is Elite Hospital general telephone contact; dedicated 24-hour emergency department hours and ambulance dispatch are not separately confirmed.',
    verificationStatus: 'pending_review',
    publicationStatus: 'published',
    lastReviewedAt: null,
    contentVersion: version,
  });

  for (const spec of SPECIALITIES_REGISTRY) {
    records.push({
      id: `kb-spec-${spec.slug}`,
      category: 'specialities',
      sourceReference: `SPECIALITIES_REGISTRY.${spec.slug}`,
      sourcePath: `/specialities/${spec.slug}`,
      locale: 'en',
      title: spec.name.en,
      content: `${spec.name.en}: ${spec.summary.en}`,
      verificationStatus: spec.verification.verificationStatus,
      publicationStatus: 'published',
      lastReviewedAt: spec.verification.lastVerifiedAt,
      contentVersion: version,
    });
  }

  for (const consultant of listPublishedConsultants()) {
    records.push({
      id: `kb-doc-${consultant.id}`,
      category: 'consultants',
      sourceReference: `CONSULTANT_CONTENT_REPOSITORY.${consultant.slug}`,
      sourcePath: `/doctors/${consultant.slug}`,
      locale: 'en',
      title: consultant.displayName,
      content: `${consultant.displayName} — ${consultant.designation?.en ?? consultant.primarySpecialitySlug}.`,
      verificationStatus: 'verified',
      publicationStatus: 'published',
      lastReviewedAt: consultant.lastVerifiedAt,
      contentVersion: version,
    });
  }

  for (const treatment of listPublishedTreatments()) {
    records.push({
      id: `kb-tr-${treatment.id}`,
      category: 'treatments',
      sourceReference: `TREATMENT_CONTENT_REPOSITORY.${treatment.slug}`,
      sourcePath: `/treatments/${treatment.slug}`,
      locale: 'en',
      title: treatment.name.en,
      content: `${treatment.name.en}: ${treatment.shortDescription.en}`,
      verificationStatus: treatment.isHospitalServiceConfirmed ? 'verified' : 'provisional',
      publicationStatus: 'published',
      lastReviewedAt: treatment.lastReviewedAt,
      contentVersion: version,
    });
  }

  for (const provider of input.insuranceProviders ?? []) {
    if (!isInsuranceProviderPubliclyVisible(provider)) {
      continue;
    }
    records.push({
      id: `kb-ins-${provider.id}`,
      category: 'insurance',
      sourceReference: `INSURANCE_PROVIDERS_REPOSITORY.${provider.slug}`,
      sourcePath: '/insurance',
      locale: 'en',
      title: provider.name.en,
      content: `${provider.name.en}: ${provider.cashlessEligibilityNote.en}`,
      verificationStatus: provider.verificationStatus,
      publicationStatus: 'published',
      lastReviewedAt: provider.lastVerifiedAt,
      contentVersion: version,
    });
  }

  for (const article of input.articles ?? []) {
    if (!isHealthArticlePublished(article)) {
      continue;
    }
    records.push({
      id: `kb-art-${article.id}`,
      category: 'health_articles',
      sourceReference: `HEALTH_ARTICLES_REPOSITORY.${article.slug}`,
      sourcePath: `/health-library/${article.slug}`,
      locale: 'en',
      title: stripDangerousHtml(article.title.en),
      content: stripDangerousHtml(article.shortDescription.en),
      verificationStatus: 'verified',
      publicationStatus: 'published',
      lastReviewedAt: article.lastMedicallyReviewedAt,
      contentVersion: version,
    });
  }

  for (const faq of input.faqs ?? []) {
    if (!isCentralFaqPublished(faq)) {
      continue;
    }
    records.push({
      id: `kb-faq-${faq.id}`,
      category: 'faqs',
      sourceReference: `CENTRAL_FAQ_REPOSITORY.${faq.id}`,
      sourcePath: faq.relatedPagePath,
      locale: 'en',
      title: stripDangerousHtml(faq.question.en),
      content: stripDangerousHtml(faq.answer.en),
      verificationStatus: faq.verificationStatus,
      publicationStatus: 'published',
      lastReviewedAt: faq.lastReviewedAt,
      contentVersion: version,
    });
  }

  return records;
}
