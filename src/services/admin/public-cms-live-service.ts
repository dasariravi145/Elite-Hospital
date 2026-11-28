import 'server-only';
import { getServerEnv } from '@/config/env';
import { JOB_VACANCIES_REPOSITORY } from '@/content/careers';
import { getApprovedGalleryAssets } from '@/content/gallery';
import { HEALTH_ARTICLES_REPOSITORY } from '@/content/health-library';
import { APPROVED_PATIENT_EXPERIENCES } from '@/content/homepage';
import { getImageAssetById } from '@/content/images';
import {
  ACCESSIBILITY_DOCUMENT,
  PRIVACY_POLICY_DOCUMENT,
  TERMS_CONDITIONS_DOCUMENT,
} from '@/content/legal';
import { withRequestDatabase } from '@/database/client';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import type {
  CmsContentPageEntity,
  CmsHealthArticleEntity,
  CmsSeoMetadataEntity,
  HospitalAnnouncementEntity,
  HospitalFacilityEntity,
  HospitalFactEntity,
  StructuredContentBlock,
} from '@/domain/admin/cms-types';
import { listPublishedCentralFaqs } from '@/features/faqs/faq-search';
import { getPublishedHealthArticles } from '@/features/public/publication-policies';
import { stripDangerousHtml } from '@/lib/security/sanitize-rich-text';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import { listPublishedTreatments } from '@/services/treatment-service';
import type { HospitalImageAsset, PatientExperienceRecord } from '@/types/hospital';
import type { LocalizedText } from '@/types/i18n';
import type {
  CentralFaqRecord,
  HealthArticlePublicDTO,
  JobVacancyPublicDTO,
  LegalDocumentRecord,
} from '@/types/public-pages';
import type { TreatmentCategorySlug, TreatmentPublicDTO } from '@/types/treatments';

export interface PublicCmsPageSnapshot {
  readonly pageKey: string;
  readonly slug: string;
  readonly title: LocalizedText;
  readonly summary: LocalizedText | null;
  readonly blocks: ReadonlyArray<StructuredContentBlock>;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly publishedAtIso: string | null;
}

export async function readPublicCmsPageFromUow(
  uow: UnitOfWorkManager,
  pageKey: string,
): Promise<PublicCmsPageSnapshot | null> {
  const page: CmsContentPageEntity | null = await uow
    .getReadRepositories()
    .cmsContent.findContentPageByKey(pageKey);
  if (
    !page ||
    page.status !== 'PUBLISHED' ||
    (page.requiresClinicalReview &&
      page.clinicalReviewStatus !== 'approved' &&
      (!page.publishedBlocks || page.publishedBlocks.length === 0))
  ) {
    return null;
  }
  return {
    pageKey: page.pageKey,
    slug: page.slug,
    title: page.title,
    summary: page.summary,
    // Strictly serve approved published blocks/payload — never draft content.
    blocks: page.publishedBlocks ?? [],
    payload: page.publishedPayload ?? {},
    publishedAtIso: page.publishedAt ? page.publishedAt.toISOString() : null,
  };
}

export async function getPublicCmsPageLive(
  pageKey: string,
): Promise<PublicCmsPageSnapshot | null> {
  if (!getServerEnv().DATABASE_URL) return null;
  try {
    return await withRequestDatabase(async (db) =>
      readPublicCmsPageFromUow(new PostgresUnitOfWorkManager(db), pageKey),
    );
  } catch {
    return null;
  }
}

export async function readPublicHospitalFactsFromUow(
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<HospitalFactEntity>> {
  const rows = await uow.getReadRepositories().cmsContent.listHospitalFacts();
  return rows.filter((f) => f.isPubliclyVisible);
}

export async function listPublicHospitalFactsLive(): Promise<
  ReadonlyArray<HospitalFactEntity>
> {
  if (!getServerEnv().DATABASE_URL) return [];
  try {
    return await withRequestDatabase(async (db) =>
      readPublicHospitalFactsFromUow(new PostgresUnitOfWorkManager(db)),
    );
  } catch {
    return [];
  }
}

export async function readPublicTreatmentsFromUow(
  uow: UnitOfWorkManager,
  now: Date = new Date(),
): Promise<ReadonlyArray<TreatmentPublicDTO>> {
  const baseList = listPublishedTreatments();
  const dbRows = await uow.getReadRepositories().cmsContent.listCmsTreatments();
  if (dbRows.length === 0) {
    return baseList;
  }

  const baseBySlug = new Map(baseList.map((item) => [item.slug, item]));
  const dbBySlug = new Map(dbRows.map((row) => [row.slug, row]));
  const results: TreatmentPublicDTO[] = [];

  for (const base of baseList) {
    const dbRow = dbBySlug.get(base.slug);
    if (!dbRow) {
      results.push(base);
      continue;
    }
    const isExpired =
      dbRow.reverificationDueAt !== null && dbRow.reverificationDueAt < now;
    if (
      dbRow.status !== 'PUBLISHED' ||
      dbRow.clinicalReviewStatus !== 'approved' ||
      isExpired
    ) {
      continue;
    }
    results.push({
      ...base,
      name: dbRow.name,
      shortDescription: dbRow.summary,
      assessmentAndConsultation: dbRow.consultationInfo
        ? [dbRow.consultationInfo]
        : base.assessmentAndConsultation,
      relatedSpecialitySlugs:
        dbRow.relatedSpecialitySlugs.length > 0
          ? dbRow.relatedSpecialitySlugs
          : base.relatedSpecialitySlugs,
      relatedConsultantIds: dbRow.relatedConsultantIds,
      primaryImageAssetId: dbRow.illustrativeMediaAssetKey ?? base.primaryImageAssetId,
      faqs: dbRow.faqs.length > 0 ? dbRow.faqs : base.faqs,
      seo: {
        title: dbRow.seoTitle ?? base.seo.title,
        description: dbRow.seoDescription ?? base.seo.description,
      },
      isClinicallyReviewed: true,
      lastReviewedAt: dbRow.lastReviewedAt
        ? dbRow.lastReviewedAt.toISOString().slice(0, 10)
        : base.lastReviewedAt,
    });
  }

  for (const dbRow of dbRows) {
    if (baseBySlug.has(dbRow.slug)) continue;
    const isExpired =
      dbRow.reverificationDueAt !== null && dbRow.reverificationDueAt < now;
    if (
      dbRow.status !== 'PUBLISHED' ||
      dbRow.clinicalReviewStatus !== 'approved' ||
      isExpired
    ) {
      continue;
    }
    results.push({
      id: dbRow.id,
      slug: dbRow.slug,
      order: results.length + 1,
      name: dbRow.name,
      alternativeTerms: { en: [], te: [] },
      categorySlug: 'bone-joint' as TreatmentCategorySlug,
      headline: dbRow.name,
      shortDescription: dbRow.summary,
      introduction: [dbRow.summary],
      reasonsForAssessment: [],
      assessmentAndConsultation: dbRow.consultationInfo
        ? [dbRow.consultationInfo]
        : [],
      generalPreparation: [],
      generalRecovery: [],
      generalRisksAndLimitations: [],
      approvedHospitalServiceInfo: [],
      relatedSpecialitySlugs: dbRow.relatedSpecialitySlugs,
      relatedConsultantIds: dbRow.relatedConsultantIds,
      relatedTreatmentSlugs: [],
      primaryImageAssetId: dbRow.illustrativeMediaAssetKey ?? 'img-treatment-joint-care',
      supportingImageAssetIds: [],
      faqs: dbRow.faqs,
      editorialVariant: 'orthopaedic_joint',
      seo: {
        title: dbRow.seoTitle ?? dbRow.name,
        description: dbRow.seoDescription ?? dbRow.summary,
      },
      isClinicallyReviewed: true,
      isHospitalServiceConfirmed: false,
      lastReviewedAt: dbRow.lastReviewedAt
        ? dbRow.lastReviewedAt.toISOString().slice(0, 10)
        : null,
    });
  }

  return results.sort((a, b) => a.order - b.order);
}

export async function listPublicTreatmentsLive(): Promise<
  ReadonlyArray<TreatmentPublicDTO>
> {
  if (!getServerEnv().DATABASE_URL) {
    return listPublishedTreatments();
  }
  try {
    return await withRequestDatabase(async (db) =>
      readPublicTreatmentsFromUow(new PostgresUnitOfWorkManager(db)),
    );
  } catch {
    return listPublishedTreatments();
  }
}

export async function getPublicTreatmentDetailLive(slug: string): Promise<{
  readonly treatment: TreatmentPublicDTO;
  readonly relatedTreatments: ReadonlyArray<TreatmentPublicDTO>;
} | null> {
  const list = await listPublicTreatmentsLive();
  const treatment = list.find((item) => item.slug === slug);
  if (!treatment) return null;
  const relatedTreatments = treatment.relatedTreatmentSlugs
    .map((relSlug) => list.find((item) => item.slug === relSlug))
    .filter((item): item is TreatmentPublicDTO => Boolean(item));
  return { treatment, relatedTreatments };
}

function mapCmsArticleToPublicDto(
  row: CmsHealthArticleEntity,
): HealthArticlePublicDTO {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    shortDescription: row.summary,
    topicCategory: row.topicCategory,
    sections: row.sections.map((s) => ({
      id: s.id,
      heading: s.heading,
      paragraphs: s.paragraphs,
    })),
    relatedSpecialitySlugs: row.relatedSpecialitySlugs,
    relatedTreatmentSlugs: row.relatedTreatmentSlugs,
    featuredImageAssetId: row.featuredMediaAssetKey ?? undefined,
    authorDisplayName: row.authorDisplayName ?? undefined,
    authorRole: row.authorRole ?? undefined,
    medicalReviewerPublicName: row.medicalReviewerPublicName ?? undefined,
    lastMedicallyReviewedAt: row.clinicalReviewedAt
      ? row.clinicalReviewedAt.toISOString().slice(0, 10)
      : null,
    estimatedReadingMinutes: row.estimatedReadingMinutes,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString().slice(0, 10) : null,
    updatedAt: row.updatedAt.toISOString().slice(0, 10),
    sourceReferences: row.sourceReferences,
    seo: {
      title: row.seoTitle ?? row.title,
      description: row.seoDescription ?? row.summary,
    },
  };
}

export async function readPublicHealthArticlesFromUow(
  uow: UnitOfWorkManager,
  now: Date = new Date(),
): Promise<ReadonlyArray<HealthArticlePublicDTO>> {
  const baseArticles = getPublishedHealthArticles(HEALTH_ARTICLES_REPOSITORY);
  const dbRows = await uow.getReadRepositories().cmsContent.listCmsHealthArticles();
  if (dbRows.length === 0) {
    return baseArticles;
  }

  const dbBySlug = new Map(dbRows.map((r) => [r.slug, r]));
  const baseSlugs = new Set(baseArticles.map((b) => b.slug));
  const combined: HealthArticlePublicDTO[] = [];

  for (const base of baseArticles) {
    const dbRow = dbBySlug.get(base.slug);
    if (!dbRow) {
      combined.push(base);
      continue;
    }
    const expired =
      dbRow.reverificationDueAt !== null && dbRow.reverificationDueAt < now;
    if (
      dbRow.status === 'PUBLISHED' &&
      dbRow.clinicalReviewStatus === 'approved' &&
      Boolean(dbRow.medicalReviewerStaffId) &&
      !expired
    ) {
      combined.push(mapCmsArticleToPublicDto(dbRow));
    }
  }

  for (const dbRow of dbRows) {
    if (baseSlugs.has(dbRow.slug)) continue;
    const expired =
      dbRow.reverificationDueAt !== null && dbRow.reverificationDueAt < now;
    if (
      dbRow.status === 'PUBLISHED' &&
      dbRow.clinicalReviewStatus === 'approved' &&
      Boolean(dbRow.medicalReviewerStaffId) &&
      !expired
    ) {
      combined.push(mapCmsArticleToPublicDto(dbRow));
    }
  }

  return combined;
}

export async function listPublicHealthArticlesLive(): Promise<
  ReadonlyArray<HealthArticlePublicDTO>
> {
  if (!getServerEnv().DATABASE_URL) {
    return getPublishedHealthArticles(HEALTH_ARTICLES_REPOSITORY);
  }
  try {
    return await withRequestDatabase(async (db) =>
      readPublicHealthArticlesFromUow(new PostgresUnitOfWorkManager(db)),
    );
  } catch {
    return getPublishedHealthArticles(HEALTH_ARTICLES_REPOSITORY);
  }
}

export async function getPublicHealthArticleBySlugLive(slug: string): Promise<{
  readonly article: HealthArticlePublicDTO;
  readonly relatedArticles: ReadonlyArray<HealthArticlePublicDTO>;
} | null> {
  const articles = await listPublicHealthArticlesLive();
  const article = articles.find((a) => a.slug === slug);
  if (!article) return null;
  const relatedArticles = articles
    .filter((a) => a.slug !== article.slug)
    .slice(0, 2);
  return { article, relatedArticles };
}

export async function readPublicAnnouncementsFromUow(
  uow: UnitOfWorkManager,
  pagePath?: string,
  now: Date = new Date(),
): Promise<ReadonlyArray<HospitalAnnouncementEntity>> {
  const rows = await uow.getReadRepositories().cmsContent.listCmsAnnouncements();
  return rows
    .filter((item) => {
      if (item.status !== 'PUBLISHED') return false;
      if (item.startsAt > now) return false;
      if (item.expiresAt !== null && item.expiresAt <= now) return false;
      if (
        pagePath &&
        item.applicablePages.length > 0 &&
        !item.applicablePages.includes(pagePath) &&
        !item.applicablePages.includes('*')
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.priority - b.priority);
}

export async function listPublicAnnouncementsLive(
  pagePath?: string,
): Promise<ReadonlyArray<HospitalAnnouncementEntity>> {
  if (!getServerEnv().DATABASE_URL) return [];
  try {
    return await withRequestDatabase(async (db) =>
      readPublicAnnouncementsFromUow(new PostgresUnitOfWorkManager(db), pagePath),
    );
  } catch {
    return [];
  }
}

export async function readPublicFacilitiesFromUow(
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<HospitalFacilityEntity>> {
  const rows = await uow.getReadRepositories().cmsContent.listCmsFacilities();
  return rows
    .filter((f) => f.status === 'PUBLISHED')
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

export async function listPublicFacilitiesLive(): Promise<
  ReadonlyArray<HospitalFacilityEntity>
> {
  if (!getServerEnv().DATABASE_URL) return [];
  try {
    return await withRequestDatabase(async (db) =>
      readPublicFacilitiesFromUow(new PostgresUnitOfWorkManager(db)),
    );
  } catch {
    return [];
  }
}

export async function readPublicGalleryAssetsFromUow(
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<HospitalImageAsset>> {
  const cms = uow.getReadRepositories().cmsContent;
  const [albums, media] = await Promise.all([
    cms.listGalleryAlbums(),
    cms.listExtendedMediaAssets({ includeArchived: false }),
  ]);

  const approvedMediaByKey = new Map(
    media
      .filter(
        (m) =>
          m.publicationEligible &&
          m.consentApproved &&
          !m.isIdentifiablePatientPresent &&
          !m.archivedAt &&
          m.storageProviderStatus !== 'storage_unavailable' &&
          Boolean(m.objectKey),
      )
      .map((m) => [m.assetKey, m]),
  );

  const dynamicAssets: HospitalImageAsset[] = [];
  for (const album of albums.filter((a) => a.status === 'PUBLISHED')) {
    for (const item of album.items) {
      const m = approvedMediaByKey.get(item.mediaAssetKey);
      if (!m) continue;
      const baseAsset = getImageAssetById(m.assetKey);
      if (baseAsset) {
        dynamicAssets.push({
          ...baseAsset,
          alt: item.altText,
          caption: item.caption ?? baseAsset.caption,
        });
      }
    }
  }

  return dynamicAssets.length > 0 ? dynamicAssets : getApprovedGalleryAssets();
}

export async function listPublicGalleryAssetsLive(): Promise<
  ReadonlyArray<HospitalImageAsset>
> {
  if (!getServerEnv().DATABASE_URL) {
    return getApprovedGalleryAssets();
  }
  try {
    return await withRequestDatabase(async (db) =>
      readPublicGalleryAssetsFromUow(new PostgresUnitOfWorkManager(db)),
    );
  } catch {
    return getApprovedGalleryAssets();
  }
}

export async function readPublicFaqsFromUow(
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<CentralFaqRecord>> {
  const staticFaqs = listPublishedCentralFaqs();
  const dbRows = await uow.getReadRepositories().cmsContent.listCmsFaqs();
  if (dbRows.length === 0) {
    return staticFaqs;
  }

  const publishedDbFaqs = dbRows
    .filter(
      (f) =>
        f.status === 'PUBLISHED' &&
        (!f.clinicalReviewRequired || f.clinicalReviewApproved),
    )
    .map<CentralFaqRecord>((f) => ({
      id: f.id,
      order: f.displayOrder,
      category: f.categorySlug,
      relatedPagePath: f.relatedPagePath,
      question: f.question,
      answer: f.answer,
      sourceReference: 'Elite Hospital CMS',
      verificationStatus: f.clinicalReviewApproved ? 'verified' : 'provisional',
      clinicalReviewRequired: f.clinicalReviewRequired,
      clinicalReviewApproved: f.clinicalReviewApproved,
      publicationStatus: 'published',
      lastReviewedAt: f.lastReviewedAt
        ? f.lastReviewedAt.toISOString().slice(0, 10)
        : null,
    }));

  const seenIds = new Set(publishedDbFaqs.map((f) => f.id));
  const merged = [
    ...publishedDbFaqs,
    ...staticFaqs.filter((s) => !seenIds.has(s.id)),
  ];
  return merged.sort((a, b) => a.order - b.order);
}

export async function listPublicFaqsLive(): Promise<ReadonlyArray<CentralFaqRecord>> {
  if (!getServerEnv().DATABASE_URL) {
    return listPublishedCentralFaqs();
  }
  try {
    return await withRequestDatabase(async (db) =>
      readPublicFaqsFromUow(new PostgresUnitOfWorkManager(db)),
    );
  } catch {
    return listPublishedCentralFaqs();
  }
}

export async function readPublicPatientExperiencesFromUow(
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<PatientExperienceRecord>> {
  const rows = await uow.getReadRepositories().cmsContent.listCmsPatientExperiences();
  if (rows.length === 0) {
    return APPROVED_PATIENT_EXPERIENCES;
  }
  return rows
    .filter(
      (r) =>
        r.status === 'PUBLISHED' &&
        r.consentApproved &&
        r.verificationStatus === 'verified' &&
        !r.isSnapshotMetricOnly,
    )
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map<PatientExperienceRecord>((r) => ({
      id: r.id,
      excerpt: r.excerpt,
      reviewerDisplayName: r.displayNameOrInitials,
      sourceLabel: r.sourceLabel,
      reviewDate: r.originalReviewDateIso ?? undefined,
      permissionStatus: 'approved_for_publication',
      verification: {
        sourceReference: r.sourceLabel,
        verificationStatus: 'verified',
        lastVerifiedAt: r.updatedAt.toISOString().slice(0, 10),
      },
    }));
}

export async function listPublicPatientExperiencesLive(): Promise<
  ReadonlyArray<PatientExperienceRecord>
> {
  if (!getServerEnv().DATABASE_URL) {
    return APPROVED_PATIENT_EXPERIENCES;
  }
  try {
    return await withRequestDatabase(async (db) =>
      readPublicPatientExperiencesFromUow(new PostgresUnitOfWorkManager(db)),
    );
  } catch {
    return APPROVED_PATIENT_EXPERIENCES;
  }
}

const APPROVED_CAREER_VACANCIES: ReadonlyArray<JobVacancyPublicDTO> =
  JOB_VACANCIES_REPOSITORY.filter(
    (item) => item.publicationStatus === 'published' && item.vacancyStatus === 'open',
  ).map((item) => ({
    id: item.id,
    slug: item.slug,
    title: item.title,
    department: item.department,
    employmentType: item.employmentType,
    location: item.location,
    description: item.description,
    qualificationRequirements: item.qualificationRequirements,
    ...(item.experienceRequirements
      ? { experienceRequirements: item.experienceRequirements }
      : {}),
    applicationInstructions: item.applicationInstructions,
    applicationDeadline: item.applicationDeadline,
    ...(item.recruitmentContactPhone
      ? { recruitmentContactPhone: item.recruitmentContactPhone }
      : {}),
  }));

export async function readPublicCareerOpeningsFromUow(
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<JobVacancyPublicDTO>> {
  const rows = await uow.getReadRepositories().cmsContent.listCmsCareerOpenings();
  if (rows.length === 0) {
    return APPROVED_CAREER_VACANCIES;
  }
  return rows
    .filter((c) => c.status === 'PUBLISHED' && c.vacancyStatus === 'open')
    .map<JobVacancyPublicDTO>((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      department: c.department,
      employmentType: c.employmentType,
      location: c.location,
      description: c.description,
      qualificationRequirements: c.qualificationRequirements,
      ...(c.experienceRequirements
        ? { experienceRequirements: c.experienceRequirements }
        : {}),
      applicationInstructions: c.applicationInstructions,
      applicationDeadline: c.closesAtIso ? c.closesAtIso.slice(0, 10) : null,
    }));
}

export async function listPublicCareerOpeningsLive(): Promise<
  ReadonlyArray<JobVacancyPublicDTO>
> {
  if (!getServerEnv().DATABASE_URL) {
    return APPROVED_CAREER_VACANCIES;
  }
  try {
    return await withRequestDatabase(async (db) =>
      readPublicCareerOpeningsFromUow(new PostgresUnitOfWorkManager(db)),
    );
  } catch {
    return APPROVED_CAREER_VACANCIES;
  }
}

function getStaticLegalFallback(
  docType: 'privacy-policy' | 'terms-and-conditions' | 'accessibility',
): LegalDocumentRecord {
  if (docType === 'privacy-policy') return PRIVACY_POLICY_DOCUMENT;
  if (docType === 'terms-and-conditions') return TERMS_CONDITIONS_DOCUMENT;
  return ACCESSIBILITY_DOCUMENT;
}

export async function readPublicLegalDocumentFromUow(
  uow: UnitOfWorkManager,
  docType: 'privacy-policy' | 'terms-and-conditions' | 'accessibility',
): Promise<LegalDocumentRecord> {
  const rows = await uow.getReadRepositories().cmsContent.listCmsLegalDocuments();
  const published = rows
    .filter(
      (d) =>
        d.documentType === docType &&
        d.status === 'PUBLISHED' &&
        d.legalReviewStatus === 'approved',
    )
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0];

  if (!published) {
    return getStaticLegalFallback(docType);
  }

  return {
    id: published.id,
    documentType: docType,
    version: published.versionTag,
    title: published.title,
    subtitle: published.subtitle,
    draftStatus: 'final',
    legalReviewStatus: 'approved',
    hospitalApprovalStatus: 'approved',
    effectiveDate: published.effectiveAt
      ? published.effectiveAt.toISOString().slice(0, 10)
      : null,
    publishedAt: published.updatedAt.toISOString().slice(0, 10),
    updatedAt: published.updatedAt.toISOString().slice(0, 10),
    reviewerReference: published.reviewedByStaffId,
    sections: published.sections,
  };
}

export async function getPublicLegalDocumentLive(
  docType: 'privacy-policy' | 'terms-and-conditions' | 'accessibility',
): Promise<LegalDocumentRecord> {
  if (!getServerEnv().DATABASE_URL) {
    return getStaticLegalFallback(docType);
  }
  try {
    return await withRequestDatabase(async (db) =>
      readPublicLegalDocumentFromUow(new PostgresUnitOfWorkManager(db), docType),
    );
  } catch {
    return getStaticLegalFallback(docType);
  }
}

export async function readPublicSeoMetadataForPathFromUow(
  uow: UnitOfWorkManager,
  routePath: string,
): Promise<CmsSeoMetadataEntity | null> {
  const rows = await uow.getReadRepositories().cmsContent.listCmsSeoMetadata();
  const normalized = stripDangerousHtml(routePath);
  return (
    rows.find((r) => r.routePath === normalized && r.status === 'PUBLISHED') ?? null
  );
}

export async function getPublicSeoMetadataForPathLive(
  routePath: string,
): Promise<CmsSeoMetadataEntity | null> {
  if (!getServerEnv().DATABASE_URL) return null;
  try {
    return await withRequestDatabase(async (db) =>
      readPublicSeoMetadataForPathFromUow(new PostgresUnitOfWorkManager(db), routePath),
    );
  } catch {
    return null;
  }
}

export async function listPublicSitemapSeoRulesFromUow(
  uow: UnitOfWorkManager,
): Promise<ReadonlyArray<CmsSeoMetadataEntity>> {
  const rows = await uow.getReadRepositories().cmsContent.listCmsSeoMetadata();
  return rows.filter((r) => r.status === 'PUBLISHED');
}

export async function listPublicSitemapSeoRulesLive(): Promise<
  ReadonlyArray<CmsSeoMetadataEntity>
> {
  if (!getServerEnv().DATABASE_URL) return [];
  try {
    return await withRequestDatabase(async (db) =>
      listPublicSitemapSeoRulesFromUow(new PostgresUnitOfWorkManager(db)),
    );
  } catch {
    return [];
  }
}
