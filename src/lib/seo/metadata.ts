import type { Metadata } from 'next';
import { getPublicEnv } from '@/config/env';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getRouteDefinition } from '@/config/routes';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { getSpecialityBySlug } from '@/content/specialities';
import { isSpecialityPublished } from '@/content/speciality-details';
import { isLegalDocumentApprovedForProduction } from '@/features/public/publication-policies';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { Locale } from '@/types/i18n';
import type { HealthArticlePublicDTO, LegalDocumentRecord } from '@/types/public-pages';
import type { SpecialityContentRecord } from '@/types/specialities';
import type { TreatmentPublicDTO } from '@/types/treatments';

export const CORE_SEO_KEYWORDS: ReadonlyArray<string> = [
  'Elite Hospital Tirupati',
  'ఎలైట్ హాస్పిటల్ తిరుపతి',
  'Multispeciality Hospital in Tirupati',
  'Doctor consultation in Tirupati',
  'Hospital appointment booking in Tirupati',
  'Orthopaedic consultation in Tirupati',
  'Emergency hospital in Tirupati',
  "Reddy and Reddy's Colony Tirupati hospital",
];

function resolveMetadataBase(): URL | undefined {
  const { NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  if (!NEXT_PUBLIC_SITE_URL) {
    return undefined;
  }

  try {
    return new URL(NEXT_PUBLIC_SITE_URL);
  } catch {
    return undefined;
  }
}

export interface RouteMetadataOptions {
  routeKey: string;
  locale?: Locale;
  titleOverride?: string;
  descriptionOverride?: string;
  canonicalPath?: string;
  hasTranslatedVersion?: boolean;
}

export function isIndexableEnvironment(): boolean {
  const { NEXT_PUBLIC_APP_ENV, NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  return NEXT_PUBLIC_APP_ENV === 'production' && Boolean(NEXT_PUBLIC_SITE_URL);
}

/**
 * Generates consistent, privacy-safe Next.js route metadata.
 * Non-indexable routes (such as /admin and /appointments/status) and staging/dev environments
 * automatically emit noindex.
 */
export function buildRouteMetadata({
  routeKey,
  locale = 'en',
  titleOverride,
  descriptionOverride,
  canonicalPath,
  hasTranslatedVersion = true,
}: RouteMetadataOptions): Metadata {
  const route = getRouteDefinition(routeKey);
  const metadataBase = resolveMetadataBase();
  const isProdIndexableEnv = isIndexableEnvironment();

  const title =
    titleOverride ??
    (route ? route.title[locale] : `${HOSPITAL_CONFIG.brandName}, Tirupati`);
  const description =
    descriptionOverride ??
    (route ? route.description[locale] : HOSPITAL_CONFIG.address.formatted[locale]);

  const indexable = isProdIndexableEnv && (route ? route.indexable : false);
  const resolvedPath = canonicalPath ?? route?.path;
  const hasBilingualIndexableRoute =
    indexable &&
    Boolean(metadataBase) &&
    Boolean(resolvedPath) &&
    !resolvedPath?.includes('[');

  const teluguHref =
    resolvedPath === '/' ? '/?lang=te' : `${resolvedPath}?lang=te`;

  return {
    metadataBase,
    title,
    description,
    keywords: indexable ? [...CORE_SEO_KEYWORDS] : undefined,
    applicationName: HOSPITAL_CONFIG.brandName,
    alternates: hasBilingualIndexableRoute && resolvedPath
      ? {
          canonical: locale === 'te' && hasTranslatedVersion ? teluguHref : resolvedPath,
          ...(hasTranslatedVersion
            ? {
                languages: {
                  'en-IN': resolvedPath,
                  'te-IN': teluguHref,
                  'x-default': resolvedPath,
                },
              }
            : {}),
        }
      : undefined,
    openGraph: indexable
      ? {
          type: 'website',
          siteName: HOSPITAL_CONFIG.brandName,
          title,
          description,
          locale: locale === 'te' ? 'te_IN' : 'en_IN',
          alternateLocale: locale === 'te' ? ['en_IN'] : ['te_IN'],
        }
      : undefined,
    twitter: indexable
      ? {
          card: 'summary',
          title,
          description,
        }
      : undefined,
    robots: indexable
      ? {
          index: true,
          follow: true,
        }
      : {
          index: false,
          follow: false,
          nocache: true,
          googleBot: {
            index: false,
            follow: false,
            noimageindex: true,
          },
        },
  };
}

/**
 * Generates dynamic SEO metadata for published medical speciality pages.
 * Automatically blocks indexing if a speciality record is unpublished.
 */
export function buildSpecialityMetadata(
  record: SpecialityContentRecord,
  locale: Locale = 'en',
): Metadata {
  const published = isSpecialityPublished(record);

  if (!published) {
    return {
      title: HOSPITAL_CONFIG.brandName,
      robots: {
        index: false,
        follow: false,
        nocache: true,
      },
    };
  }

  return buildRouteMetadata({
    routeKey: 'specialityDetail',
    locale,
    titleOverride: record.seo.title[locale],
    descriptionOverride: record.seo.description[locale],
    canonicalPath: `/specialities/${record.slug}`,
  });
}

/**
 * Generates dynamic, privacy-safe SEO metadata for verified, published consultants.
 * Automatically returns `noindex` for missing, test-fixture, or unverified profiles.
 */
export function buildConsultantMetadata(
  consultant: ConsultantPublicDTO | null | undefined,
  locale: Locale = 'en',
): Metadata {
  if (!consultant || !consultant.isVerified || consultant.isTestFixture) {
    return {
      title: HOSPITAL_CONFIG.brandName,
      robots: {
        index: false,
        follow: false,
        nocache: true,
      },
    };
  }

  const speciality = getSpecialityBySlug(consultant.primarySpecialitySlug);
  const specialityLabel = speciality ? speciality.name[locale] : consultant.primarySpecialitySlug;
  const designationLabel = consultant.designation?.[locale];

  const title = `${consultant.displayName} — ${specialityLabel} | ${HOSPITAL_CONFIG.brandName} ${HOSPITAL_CONFIG.address.city}`;
  const description =
    locale === 'te'
      ? `తిరుపతి ఎలైట్ హాస్పిటల్ లో ${consultant.displayName} (${specialityLabel}) సంప్రదింపు వివరాలు.`
      : `${consultant.displayName}${designationLabel ? `, ${designationLabel}` : ''} in ${specialityLabel} at ${HOSPITAL_CONFIG.brandName}, ${HOSPITAL_CONFIG.address.city}. Contact reception on ${HOSPITAL_CONFIG.contact.primaryDisplay} for consultation timings.`;

  const base = buildRouteMetadata({
    routeKey: 'doctorDetail',
    locale,
    titleOverride: title,
    descriptionOverride: description,
    canonicalPath: `/doctors/${consultant.slug}`,
  });

  const portraitAsset = consultant.portraitAssetId
    ? getImageAssetById(consultant.portraitAssetId)
    : undefined;
  const renderablePortraitUrl =
    portraitAsset && isImageAssetRenderable(portraitAsset) && portraitAsset.src
      ? portraitAsset.src
      : undefined;

  if (!renderablePortraitUrl || !base.openGraph) {
    return base;
  }

  return {
    ...base,
    openGraph: {
      ...base.openGraph,
      images: [
        {
          url: renderablePortraitUrl,
          width: portraitAsset?.width,
          height: portraitAsset?.height,
          alt: consultant.displayName,
        },
      ],
    },
  };
}

/**
 * Generates ethical SEO metadata for published treatment and procedure guides.
 * Excludes unpublished, draft, or invalid entries via `noindex`.
 */
export function buildTreatmentMetadata(
  treatment: TreatmentPublicDTO | null | undefined,
  locale: Locale = 'en',
): Metadata {
  if (!treatment) {
    return {
      title: HOSPITAL_CONFIG.brandName,
      robots: {
        index: false,
        follow: false,
        nocache: true,
      },
    };
  }

  return buildRouteMetadata({
    routeKey: 'treatmentDetail',
    locale,
    titleOverride: treatment.seo.title[locale],
    descriptionOverride: treatment.seo.description[locale],
    canonicalPath: `/treatments/${treatment.slug}`,
  });
}

/**
 * Generates metadata for clinically reviewed, published Health Library articles.
 */
export function buildHealthArticleMetadata(
  article: HealthArticlePublicDTO | null | undefined,
  locale: Locale = 'en',
): Metadata {
  if (!article) {
    return {
      title: HOSPITAL_CONFIG.brandName,
      robots: { index: false, follow: false, nocache: true },
    };
  }

  return buildRouteMetadata({
    routeKey: 'healthLibraryArticle',
    locale,
    titleOverride: article.seo.title[locale],
    descriptionOverride: article.seo.description[locale],
    canonicalPath: `/health-library/${article.slug}`,
  });
}

/**
 * Enforces noindex on legal draft documents (Privacy Policy, Terms) until both legal
 * review and hospital management approval are explicitly marked approved.
 */
export function buildLegalDocumentMetadata(
  doc: LegalDocumentRecord,
  routeKey: string,
  locale: Locale = 'en',
): Metadata {
  if (doc.documentType === 'accessibility') {
    return buildRouteMetadata({ routeKey, locale });
  }

  const approved = isLegalDocumentApprovedForProduction(doc);
  if (!approved) {
    return {
      title: `${doc.title[locale]} | ${HOSPITAL_CONFIG.brandName}`,
      description: doc.subtitle[locale],
      robots: {
        index: false,
        follow: false,
        nocache: true,
      },
    };
  }

  return buildRouteMetadata({
    routeKey,
    locale,
    titleOverride: `${doc.title[locale]} | ${HOSPITAL_CONFIG.brandName}`,
  });
}
