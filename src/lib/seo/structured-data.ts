import { getPublicEnv } from '@/config/env';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { SPECIALITIES_REGISTRY, getSpecialityBySlug } from '@/content/specialities';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { Locale } from '@/types/i18n';
import type {
  CentralFaqRecord,
  HealthArticlePublicDTO,
  JobVacancyPublicDTO,
} from '@/types/public-pages';
import type { TreatmentPublicDTO } from '@/types/treatments';

/**
 * Safely serializes JSON-LD payloads for inline `<script type="application/ld+json">` tags
 * by escaping `<`, `>`, `&`, and Unicode line separators to prevent script-tag injection.
 */
export function serializeStructuredDataJsonLd(payload: unknown): string {
  return JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function buildWebSiteStructuredData(): Record<string, unknown> {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');

  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: HOSPITAL_CONFIG.brandName,
    alternateName: HOSPITAL_CONFIG.teluguName,
    inLanguage: ['en-IN', 'te-IN'],
    ...(baseUrl
      ? {
          '@id': `${baseUrl}/#website`,
          url: baseUrl,
          publisher: { '@id': `${baseUrl}/#hospital` },
        }
      : {}),
  };
}

export function buildWebPageStructuredData(input: {
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly locale?: Locale;
}): Record<string, unknown> {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  const normalizedPath = input.path === '/' ? '' : input.path;

  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: input.title,
    description: input.description,
    inLanguage: input.locale === 'te' ? 'te-IN' : 'en-IN',
    ...(baseUrl
      ? {
          url: `${baseUrl}${normalizedPath}`,
          isPartOf: { '@id': `${baseUrl}/#website` },
          about: { '@id': `${baseUrl}/#hospital` },
        }
      : {}),
  };
}

/**
 * Conditionally builds FAQPage structured data strictly from published FAQs.
 * Returns null if no approved FAQs exist.
 */
export function buildFaqPageStructuredData(
  faqs: ReadonlyArray<Pick<CentralFaqRecord, 'question' | 'answer' | 'publicationStatus'>>,
  locale: Locale = 'en',
): Record<string, unknown> | null {
  const eligible = faqs.filter(
    (faq) =>
      faq.publicationStatus === 'published' &&
      faq.question[locale]?.trim() &&
      faq.answer[locale]?.trim(),
  );

  if (eligible.length === 0) {
    return null;
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: eligible.map((faq) => ({
      '@type': 'Question',
      name: faq.question[locale],
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer[locale],
      },
    })),
  };
}

/**
 * Builds schema.org Hospital / MedicalOrganization structured data.
 *
 * Strictly excludes unverified ratings, review counts, certifications, awards,
 * and invented production domains. Aggregate ratings are omitted whenever
 * `verificationStatus !== 'verified'`.
 */
export function buildHospitalStructuredData(): Record<string, unknown> {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const siteUrl = NEXT_PUBLIC_SITE_URL;

  const baseSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['Hospital', 'MedicalOrganization'],
    name: HOSPITAL_CONFIG.brandName,
    alternateName: HOSPITAL_CONFIG.teluguName,
    slogan: HOSPITAL_CONFIG.tagline.en,
    telephone: HOSPITAL_CONFIG.contact.internationalDisplay,
    isAccessibleForFree: false,
    address: {
      '@type': 'PostalAddress',
      streetAddress: HOSPITAL_CONFIG.address.line1,
      addressLocality: HOSPITAL_CONFIG.address.city,
      addressRegion: HOSPITAL_CONFIG.address.state,
      postalCode: HOSPITAL_CONFIG.address.postalCode,
      addressCountry: 'IN',
    },
    areaServed: {
      '@type': 'City',
      name: 'Tirupati',
    },
    medicalSpecialty: SPECIALITIES_REGISTRY.map((speciality) => speciality.name.en),
  };

  if (HOSPITAL_CONFIG.opdSchedule.verification.verificationStatus === 'verified') {
    baseSchema.openingHoursSpecification = [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
        ],
        opens: '09:30',
        closes: '13:30',
      },
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
        ],
        opens: '16:00',
        closes: '19:30',
      },
    ];
  }

  if (siteUrl) {
    baseSchema.url = siteUrl;
    baseSchema['@id'] = `${siteUrl.replace(/\/$/, '')}/#hospital`;
  }

  // Only emit AggregateRating when hospital management formally verifies the source
  if (
    HOSPITAL_CONFIG.suppliedListings.googleRating.verification.verificationStatus ===
      'verified' &&
    HOSPITAL_CONFIG.suppliedListings.googleReviewCount.verification.verificationStatus ===
      'verified'
  ) {
    baseSchema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: HOSPITAL_CONFIG.suppliedListings.googleRating.value,
      reviewCount: HOSPITAL_CONFIG.suppliedListings.googleReviewCount.value,
      bestRating: 5,
      worstRating: 1,
    };
  }

  return baseSchema;
}

/**
 * Builds privacy-safe schema.org Physician structured data strictly from verified,
 * published consultant DTO fields. Omits unverified ratings, reviews, and private data.
 */
export function buildPhysicianStructuredData(
  consultant: ConsultantPublicDTO | null | undefined,
): Record<string, unknown> | null {
  if (!consultant || !consultant.isVerified || consultant.isTestFixture) {
    return null;
  }

  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');

  const specialityNames = [
    consultant.primarySpecialitySlug,
    ...consultant.additionalSpecialitySlugs,
  ]
    .map((slug) => getSpecialityBySlug(slug)?.name.en)
    .filter((name): name is string => Boolean(name));

  const physicianSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Physician',
    name: consultant.displayName,
    medicalSpecialty: specialityNames,
    knowsLanguage: [...consultant.languagesSpoken],
    worksFor: {
      '@type': 'Hospital',
      name: HOSPITAL_CONFIG.brandName,
      ...(baseUrl ? { '@id': `${baseUrl}/#hospital` } : {}),
    },
  };

  if (consultant.designation?.en) {
    physicianSchema.jobTitle = consultant.designation.en;
  }

  if (baseUrl) {
    physicianSchema.url = `${baseUrl}/doctors/${consultant.slug}`;
  }

  const portraitAsset = consultant.portraitAssetId
    ? getImageAssetById(consultant.portraitAssetId)
    : undefined;
  if (portraitAsset && isImageAssetRenderable(portraitAsset) && portraitAsset.src) {
    physicianSchema.image = portraitAsset.src;
  }

  if (consultant.qualifications.length > 0) {
    physicianSchema.hasCredential = consultant.qualifications.map((qualification) => ({
      '@type': 'EducationalOccupationalCredential',
      credentialCategory: 'degree',
      name: qualification.degreeName,
    }));
  }

  return physicianSchema;
}

/**
 * Builds conservative MedicalProcedure JSON-LD for published educational procedure guides.
 * Strictly omits unconfirmed hospital service guarantees, prices, and unapproved departments.
 */
export function buildMedicalProcedureStructuredData(
  treatment: TreatmentPublicDTO | null | undefined,
): Record<string, unknown> | null {
  if (!treatment) {
    return null;
  }

  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'MedicalProcedure',
    name: treatment.name.en,
    description: treatment.shortDescription.en,
    recognizingAuthority: {
      '@type': 'Hospital',
      name: HOSPITAL_CONFIG.brandName,
      ...(baseUrl ? { '@id': `${baseUrl}/#hospital` } : {}),
    },
  };

  if (baseUrl) {
    schema.url = `${baseUrl}/treatments/${treatment.slug}`;
  }

  if (treatment.relatedSpecialitySlugs.length > 0) {
    schema.relevantSpecialty = treatment.relatedSpecialitySlugs
      .map((slug) => getSpecialityBySlug(slug)?.name.en)
      .filter((name): name is string => Boolean(name));
  }

  return schema;
}

export function buildHealthArticleStructuredData(
  article: HealthArticlePublicDTO | null | undefined,
): Record<string, unknown> | null {
  if (!article) {
    return null;
  }

  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  const baseUrl = NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');

  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalWebPage',
    headline: article.title.en,
    description: article.shortDescription.en,
    datePublished: article.publishedAt ?? undefined,
    lastReviewed: article.lastMedicallyReviewedAt ?? undefined,
    ...(baseUrl ? { url: `${baseUrl}/health-library/${article.slug}` } : {}),
    publisher: {
      '@type': 'Hospital',
      name: HOSPITAL_CONFIG.brandName,
      ...(baseUrl ? { '@id': `${baseUrl}/#hospital` } : {}),
    },
  };
}

export function buildJobPostingStructuredData(
  vacancy: JobVacancyPublicDTO | null | undefined,
): Record<string, unknown> | null {
  if (!vacancy) {
    return null;
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: vacancy.title.en,
    description: vacancy.description.en,
    employmentType: vacancy.employmentType.toUpperCase(),
    hiringOrganization: {
      '@type': 'Hospital',
      name: HOSPITAL_CONFIG.brandName,
    },
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: HOSPITAL_CONFIG.address.city,
        addressRegion: HOSPITAL_CONFIG.address.state,
        postalCode: HOSPITAL_CONFIG.address.postalCode,
        addressCountry: 'IN',
      },
    },
  };
}
