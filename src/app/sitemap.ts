import type { MetadataRoute } from 'next';
import { getPublicEnv } from '@/config/env';
import { APP_ROUTES } from '@/config/routes';
import { isLegalDocumentApprovedForProduction } from '@/features/public/publication-policies';
import {
  getPublicLegalDocumentLive,
  listPublicHealthArticlesLive,
  listPublicSitemapSeoRulesLive,
  listPublicTreatmentsLive,
} from '@/services/admin/public-cms-live-service';
import {
  listPublicConsultantsLive,
  listPublicSpecialitiesLive,
} from '@/services/admin/public-content-invalidation-service';

/**
 * Generates sitemap entries strictly for verified, indexable, published routes
 * and CMS entities when NEXT_PUBLIC_SITE_URL is configured cleanly.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { NEXT_PUBLIC_APP_ENV, NEXT_PUBLIC_SITE_URL } = getPublicEnv();
  if (NEXT_PUBLIC_APP_ENV !== 'production' || !NEXT_PUBLIC_SITE_URL) {
    return [];
  }

  const baseUrl = NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');

  const [
    specialities,
    { consultants },
    treatments,
    articles,
    seoRules,
    privacyDoc,
    termsDoc,
  ] = await Promise.all([
    listPublicSpecialitiesLive(),
    listPublicConsultantsLive(),
    listPublicTreatmentsLive(),
    listPublicHealthArticlesLive(),
    listPublicSitemapSeoRulesLive(),
    getPublicLegalDocumentLive('privacy-policy'),
    getPublicLegalDocumentLive('terms-and-conditions'),
  ]);

  const excludedPaths = new Set(
    seoRules
      .filter((r) => !r.indexable || !r.includeInSitemap)
      .map((r) => r.routePath),
  );
  if (!isLegalDocumentApprovedForProduction(privacyDoc)) {
    excludedPaths.add('/privacy-policy');
  }
  if (!isLegalDocumentApprovedForProduction(termsDoc)) {
    excludedPaths.add('/terms-and-conditions');
  }

  const staticRoutes = APP_ROUTES.filter(
    (route) =>
      route.boundary === 'public' &&
      route.status === 'implemented' &&
      route.indexable &&
      !route.path.includes('[') &&
      !excludedPaths.has(route.path),
  ).map((route) => route.path);

  const specialityRoutes = specialities
    .map((spec) => `/specialities/${spec.slug}`)
    .filter((p) => !excludedPaths.has(p));

  const doctorRoutes = consultants
    .filter((doc) => doc.isVerified && !doc.isTestFixture)
    .map((doc) => `/doctors/${doc.slug}`)
    .filter((p) => !excludedPaths.has(p));

  const treatmentRoutes = treatments
    .map((treatment) => `/treatments/${treatment.slug}`)
    .filter((p) => !excludedPaths.has(p));

  const articleRoutes = articles
    .map((article) => `/health-library/${article.slug}`)
    .filter((p) => !excludedPaths.has(p));

  const allPaths = Array.from(
    new Set([
      ...staticRoutes,
      ...specialityRoutes,
      ...doctorRoutes,
      ...treatmentRoutes,
      ...articleRoutes,
    ]),
  );

  const articleLastModByPath = new Map<string, Date>();
  for (const article of articles) {
    const rawDate = article.lastMedicallyReviewedAt ?? article.publishedAt;
    if (rawDate) {
      const parsed = new Date(rawDate);
      if (!Number.isNaN(parsed.getTime())) {
        articleLastModByPath.set(`/health-library/${article.slug}`, parsed);
      }
    }
  }

  return allPaths.map((path) => {
    const normalizedPath = path === '/' ? '' : path;
    const url = `${baseUrl}${normalizedPath}`;
    const teUrl = path === '/' ? `${baseUrl}/?lang=te` : `${url}?lang=te`;
    const realLastModified = articleLastModByPath.get(path);

    return {
      url,
      ...(realLastModified ? { lastModified: realLastModified } : {}),
      changeFrequency: path === '/' ? 'daily' : 'weekly',
      priority: path === '/' ? 1.0 : 0.7,
      alternates: {
        languages: {
          'en-IN': url,
          'te-IN': teUrl,
        },
      },
    };
  });
}
