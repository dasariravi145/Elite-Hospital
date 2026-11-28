import { z } from 'zod';
import { CMS_BLOCK_TYPES, CONTENT_LIFECYCLE_STATUSES } from '@/domain/admin/cms-types';
import { containsAadhaarNumber, sanitizedTextSchema } from './common';

export const optionalSafeTextSchema = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .refine((value) => !containsAadhaarNumber(value), {
      message: 'Please do not enter Aadhaar or government ID numbers in CMS content.',
    });

export const cmsLocalizedDraftSchema = z.object({
  en: sanitizedTextSchema(12000),
  te: optionalSafeTextSchema(12000),
});

export const cmsLocalizedStrictSchema = z.object({
  en: sanitizedTextSchema(12000),
  te: sanitizedTextSchema(12000),
});

export const cmsStructuredBlockSchema = z.object({
  id: z.string().trim().min(1).max(80),
  type: z.enum(CMS_BLOCK_TYPES),
  order: z.number().int().min(0).max(500),
  isVisible: z.boolean(),
  title: cmsLocalizedDraftSchema.optional(),
  body: cmsLocalizedDraftSchema.optional(),
  items: z.array(cmsLocalizedDraftSchema).max(40).optional(),
  mediaAssetKey: z.string().trim().max(120).nullable().optional(),
  galleryAlbumId: z.string().trim().max(80).nullable().optional(),
  linkHref: z.string().trim().max(500).nullable().optional(),
  linkLabel: cmsLocalizedDraftSchema.optional(),
  faqCategory: z
    .enum([
      'general-hospital',
      'consultations-appointments',
      'doctors-specialities',
      'hospital-facilities',
      'admission-discharge',
      'insurance-billing',
      'health-checkups',
      'online-consultation',
      'emergency-assistance',
      'website-privacy',
    ])
    .optional(),
  noticeTone: z.enum(['info', 'clinical_caution', 'operational']).optional(),
});

export const cmsSpecialitySlugSchema = z.enum([
  'orthopaedics',
  'gynaecology-and-obstetrics',
  'general-medicine',
  'dermatology',
  'endocrinology',
  'physiotherapy',
  'psychiatry',
  'rheumatology',
]);

export const saveCmsPageDraftBodySchema = z.object({
  pageId: z.string().uuid().optional(),
  expectedVersion: z.number().int().min(1).optional(),
  pageKey: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(1).max(160),
  title: cmsLocalizedDraftSchema,
  summary: cmsLocalizedDraftSchema.nullable().optional(),
  requiresClinicalReview: z.boolean().optional(),
  draftBlocks: z.array(cmsStructuredBlockSchema).max(60),
  draftPayload: z.record(z.string(), z.unknown()).optional(),
  changeSummary: optionalSafeTextSchema(300).default('Draft updated'),
  knowledgeEligible: z.boolean().optional(),
  submitForReview: z.boolean().optional(),
});

export const reviewCmsPageBodySchema = z.object({
  expectedVersion: z.number().int().min(1),
  approvalKind: z.enum(['editorial', 'clinical', 'translation']),
  decision: z.enum(['APPROVE', 'REJECT', 'CHANGES_REQUESTED']),
  reviewNotes: optionalSafeTextSchema(1000).nullable().optional(),
  reverificationDueAtIso: z.string().trim().max(64).nullable().optional(),
});

export const publishCmsPageBodySchema = z.object({
  expectedVersion: z.number().int().min(1),
  action: z.enum(['PUBLISH', 'SCHEDULE', 'UNPUBLISH', 'ARCHIVE']),
  scheduledPublishAtIso: z.string().trim().max(64).nullable().optional(),
});

export const restoreCmsRevisionBodySchema = z.object({
  expectedVersion: z.number().int().min(1),
  revisionId: z.string().uuid(),
});

export const saveHospitalFactBodySchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('save'),
    factId: z.string().uuid().optional(),
    expectedVersion: z.number().int().min(1).optional(),
    factKey: z.string().trim().min(2).max(80),
    category: z.enum([
      'identity',
      'address',
      'contact',
      'capacity',
      'facilities',
      'opd_timings',
      'emergency_boundary',
    ]),
    label: cmsLocalizedDraftSchema,
    value: cmsLocalizedDraftSchema,
    sourceReference: sanitizedTextSchema(300),
    isPubliclyVisible: z.boolean(),
  }),
  z.object({
    mode: z.literal('verify'),
    factId: z.string().uuid(),
    expectedVersion: z.number().int().min(1),
    verificationStatus: z.enum(['provisional', 'verified', 'pending_review']),
    reverificationDueAtIso: z.string().trim().max(64).nullable().optional(),
    isPubliclyVisible: z.boolean(),
  }),
]);

export const saveCmsTreatmentBodySchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('save'),
    treatmentId: z.string().uuid().optional(),
    expectedVersion: z.number().int().min(1).optional(),
    slug: z.string().trim().min(2).max(120),
    name: cmsLocalizedDraftSchema,
    summary: cmsLocalizedDraftSchema,
    consultationInfo: cmsLocalizedDraftSchema.nullable().optional(),
    relatedSpecialitySlugs: z.array(cmsSpecialitySlugSchema).max(8).optional(),
    relatedConsultantIds: z.array(z.string().trim().max(80)).max(24).optional(),
    illustrativeMediaAssetKey: z.string().trim().max(120).nullable().optional(),
    faqs: z
      .array(
        z.object({
          id: z.string().trim().min(1).max(80),
          question: cmsLocalizedDraftSchema,
          answer: cmsLocalizedDraftSchema,
        }),
      )
      .max(20)
      .optional(),
    seoTitle: cmsLocalizedDraftSchema.nullable().optional(),
    seoDescription: cmsLocalizedDraftSchema.nullable().optional(),
  }),
  z.object({
    mode: z.literal('lifecycle'),
    treatmentId: z.string().uuid(),
    expectedVersion: z.number().int().min(1),
    action: z.enum(['CLINICAL_APPROVE', 'CLINICAL_REJECT', 'PUBLISH', 'UNPUBLISH']),
    reverificationDueAtIso: z.string().trim().max(64).nullable().optional(),
  }),
]);

export const saveCmsFacilityBodySchema = z.object({
  facilityId: z.string().uuid().optional(),
  expectedVersion: z.number().int().min(1).optional(),
  slug: z.string().trim().min(2).max(120),
  category: z.enum([
    'wards',
    'waiting_area',
    'reception_entrance',
    'icu',
    'diagnostics_xray',
    'pharmacy',
    'other_verified',
  ]),
  name: cmsLocalizedDraftSchema,
  description: cmsLocalizedDraftSchema,
  mediaAssetKey: z.string().trim().max(120).nullable().optional(),
  displayOrder: z.number().int().min(0).max(9999).optional(),
  publish: z.boolean().optional(),
});

export const saveMediaAssetBodySchema = z.object({
  assetId: z.string().uuid().optional(),
  expectedVersion: z.number().int().min(1).optional(),
  assetKey: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(80),
  mimeType: z.string().trim().min(3).max(80),
  byteSize: z.number().int().min(1).max(15_000_000),
  width: z.number().int().min(1).max(12000),
  height: z.number().int().min(1).max(12000),
  altEn: sanitizedTextSchema(300),
  altTe: optionalSafeTextSchema(300),
  captionEn: optionalSafeTextSchema(400).nullable().optional(),
  captionTe: optionalSafeTextSchema(400).nullable().optional(),
  provenance: sanitizedTextSchema(300),
  consentApproved: z.boolean(),
  publicationEligible: z.boolean(),
  isIdentifiablePatientPresent: z.boolean().default(false),
  sha256Checksum: z.string().trim().max(128).nullable().optional(),
  headerBytesBase64: z.string().trim().max(256).nullable().optional(),
});

export const saveGalleryAlbumBodySchema = z.object({
  albumId: z.string().uuid().optional(),
  expectedVersion: z.number().int().min(1).optional(),
  slug: z.string().trim().min(2).max(120),
  title: cmsLocalizedDraftSchema,
  description: cmsLocalizedDraftSchema.nullable().optional(),
  coverMediaAssetKey: z.string().trim().max(120).nullable().optional(),
  status: z.enum(CONTENT_LIFECYCLE_STATUSES),
  displayOrder: z.number().int().min(0).max(9999).optional(),
  items: z
    .array(
      z.object({
        mediaAssetKey: z.string().trim().min(2).max(120),
        caption: cmsLocalizedDraftSchema.nullable().optional(),
        altText: cmsLocalizedDraftSchema,
        displayOrder: z.number().int().min(0).max(999),
      }),
    )
    .max(50)
    .optional(),
});

export const saveHealthArticleBodySchema = z.object({
  articleId: z.string().uuid().optional(),
  expectedVersion: z.number().int().min(1).optional(),
  slug: z.string().trim().min(2).max(140),
  title: cmsLocalizedDraftSchema,
  summary: cmsLocalizedDraftSchema,
  topicCategory: z.enum([
    'bone-and-joint-care',
    'womens-health',
    'general-health',
    'rehabilitation',
    'first-visit-preparation',
    'hospital-processes',
  ]),
  sections: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        heading: cmsLocalizedDraftSchema,
        paragraphs: z.array(cmsLocalizedDraftSchema).min(1).max(20),
      }),
    )
    .min(1)
    .max(20),
  relatedSpecialitySlugs: z.array(cmsSpecialitySlugSchema).max(8).optional(),
  relatedTreatmentSlugs: z.array(z.string().trim().max(120)).max(12).optional(),
  featuredMediaAssetKey: z.string().trim().max(120).nullable().optional(),
  authorDisplayName: optionalSafeTextSchema(120).nullable().optional(),
  authorRole: optionalSafeTextSchema(120).nullable().optional(),
  sourceReferences: z.array(sanitizedTextSchema(300)).max(20).optional(),
  estimatedReadingMinutes: z.number().int().min(1).max(60).optional(),
  seoTitle: cmsLocalizedDraftSchema.nullable().optional(),
  seoDescription: cmsLocalizedDraftSchema.nullable().optional(),
  submitForClinicalReview: z.boolean().optional(),
});

export const reviewOrPublishHealthArticleBodySchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('clinical_review'),
    expectedVersion: z.number().int().min(1),
    decision: z.enum(['approve', 'reject']),
    reviewerPublicName: optionalSafeTextSchema(120).nullable().optional(),
    reverificationDueAtIso: z.string().trim().max(64).nullable().optional(),
  }),
  z.object({
    mode: z.literal('lifecycle'),
    expectedVersion: z.number().int().min(1),
    action: z.enum(['PUBLISH', 'UNPUBLISH', 'ARCHIVE']),
  }),
]);

export const saveAnnouncementBodySchema = z.object({
  announcementId: z.string().uuid().optional(),
  expectedVersion: z.number().int().min(1).optional(),
  title: cmsLocalizedDraftSchema,
  message: cmsLocalizedDraftSchema,
  category: z.enum([
    'opd_schedule_update',
    'holiday_notice',
    'consultant_notice',
    'hospital_event',
    'health_camp',
    'operational_change',
    'general_notice',
  ]),
  applicablePages: z.array(z.string().trim().max(120)).max(30),
  startsAtIso: z.string().trim().min(8).max(64),
  expiresAtIso: z.string().trim().max(64).nullable().optional(),
  priority: z.number().int().min(1).max(100).optional(),
  publish: z.boolean().optional(),
});

export const saveFaqBodySchema = z.object({
  faqId: z.string().uuid().optional(),
  expectedVersion: z.number().int().min(1).optional(),
  categorySlug: z.enum([
    'general-hospital',
    'consultations-appointments',
    'doctors-specialities',
    'hospital-facilities',
    'admission-discharge',
    'insurance-billing',
    'health-checkups',
    'online-consultation',
    'emergency-assistance',
    'website-privacy',
  ]),
  relatedPagePath: z.string().trim().min(1).max(120),
  question: cmsLocalizedDraftSchema,
  answer: cmsLocalizedDraftSchema,
  displayOrder: z.number().int().min(0).max(9999).optional(),
  clinicalReviewRequired: z.boolean(),
  knowledgeEligible: z.boolean().optional(),
  approveClinically: z.boolean().optional(),
  publish: z.boolean().optional(),
});

export const savePatientExperienceBodySchema = z.object({
  experienceId: z.string().uuid().optional(),
  expectedVersion: z.number().int().min(1).optional(),
  displayNameOrInitials: sanitizedTextSchema(80),
  excerpt: cmsLocalizedDraftSchema,
  sourceLabel: sanitizedTextSchema(120),
  originalReviewDateIso: z.string().trim().max(32).nullable().optional(),
  consentApproved: z.boolean(),
  isSnapshotMetricOnly: z.boolean().default(false),
  verificationStatus: z.enum(['provisional', 'verified', 'pending_review']),
  displayOrder: z.number().int().min(0).max(9999).optional(),
  status: z.enum(CONTENT_LIFECYCLE_STATUSES),
});

export const saveCareerOpeningBodySchema = z.object({
  careerId: z.string().uuid().optional(),
  expectedVersion: z.number().int().min(1).optional(),
  slug: z.string().trim().min(2).max(120),
  title: cmsLocalizedDraftSchema,
  department: cmsLocalizedDraftSchema,
  employmentType: z.enum(['full_time', 'part_time', 'consultant', 'contract']),
  location: cmsLocalizedDraftSchema,
  description: cmsLocalizedDraftSchema,
  qualificationRequirements: z.array(cmsLocalizedDraftSchema).max(20),
  experienceRequirements: cmsLocalizedDraftSchema.nullable().optional(),
  applicationInstructions: cmsLocalizedDraftSchema,
  opensAtIso: z.string().trim().max(32).nullable().optional(),
  closesAtIso: z.string().trim().max(32).nullable().optional(),
  vacancyStatus: z.enum(['open', 'closed', 'on_hold']),
  status: z.enum(CONTENT_LIFECYCLE_STATUSES),
});

export const createLegalDocumentBodySchema = z.object({
  documentType: z.enum([
    'privacy-policy',
    'terms-and-conditions',
    'accessibility',
    'appointment-request-terms',
    'communication-preferences',
    'cookie-information',
    'medical-disclaimer',
  ]),
  versionTag: z.string().trim().min(2).max(60),
  title: cmsLocalizedDraftSchema,
  subtitle: cmsLocalizedDraftSchema,
  sections: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(80),
        heading: cmsLocalizedDraftSchema,
        paragraphs: z.array(cmsLocalizedDraftSchema).min(1).max(20),
        bullets: z.array(cmsLocalizedDraftSchema).max(30).optional(),
      }),
    )
    .min(1)
    .max(30),
});

export const reviewOrPublishLegalBodySchema = z.object({
  legalId: z.string().uuid(),
  expectedVersion: z.number().int().min(1),
  action: z.enum(['SUBMIT', 'LEGAL_APPROVE', 'LEGAL_REJECT', 'PUBLISH', 'UNPUBLISH']),
  effectiveAtIso: z.string().trim().max(64).nullable().optional(),
});

export const saveSeoOrRedirectBodySchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('seo'),
    seoId: z.string().uuid().optional(),
    expectedVersion: z.number().int().min(1).optional(),
    routePath: z.string().trim().min(1).max(160),
    pageTitle: cmsLocalizedDraftSchema,
    metaDescription: cmsLocalizedDraftSchema,
    canonicalUrl: z.string().trim().max(300).nullable().optional(),
    ogTitle: cmsLocalizedDraftSchema.nullable().optional(),
    ogDescription: cmsLocalizedDraftSchema.nullable().optional(),
    ogImageAssetKey: z.string().trim().max(120).nullable().optional(),
    indexable: z.boolean(),
    includeInSitemap: z.boolean(),
    status: z.enum(CONTENT_LIFECYCLE_STATUSES),
  }),
  z.object({
    mode: z.literal('redirect'),
    sourcePath: z.string().trim().min(2).max(160),
    destinationPath: z.string().trim().min(1).max(200),
    statusCode: z.union([z.literal(301), z.literal(302)]),
  }),
]);
