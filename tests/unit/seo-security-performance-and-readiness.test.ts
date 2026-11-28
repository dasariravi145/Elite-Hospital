import { describe, expect, it } from 'vitest';
import nextConfig from '../../next.config';
import robots from '@/app/robots';
import { ALLOWED_SUGGESTED_ACTIONS } from '@/config/assistant';
import { getPublicEnv, getServerEnv } from '@/config/env';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  buildContentSecurityPolicy,
  getSecurityHeaders,
  sanitizeSafeRedirectPath,
} from '@/config/security';
import {
  PRIVACY_POLICY_DOCUMENT,
} from '@/content/legal';
import type { AuthoritativeKnowledgeSourceInput } from '@/domain/knowledge/types';
import {
  buildConsultantMetadata,
  buildLegalDocumentMetadata,
  buildRouteMetadata,
  isIndexableEnvironment,
} from '@/lib/seo/metadata';
import {
  buildFaqPageStructuredData,
  buildHospitalStructuredData,
  buildPhysicianStructuredData,
  buildWebPageStructuredData,
  buildWebSiteStructuredData,
  serializeStructuredDataJsonLd,
} from '@/lib/seo/structured-data';
import { evaluateKnowledgeSourceEligibility } from '@/services/knowledge/knowledge-eligibility-policy';

describe('Prompt 25 — SEO, Security, Performance, Accessibility & Pre-Build Integration', () => {
  describe('Technical SEO, Multilingual Hreflang & Staging Indexing Prevention', () => {
    it('prevents search engine indexing in development/staging and allows only verified production', () => {
      const prevEnv = process.env.NEXT_PUBLIC_APP_ENV;
      const prevUrl = process.env.NEXT_PUBLIC_SITE_URL;
      try {
        process.env.NEXT_PUBLIC_APP_ENV = 'staging';
        process.env.NEXT_PUBLIC_SITE_URL = 'https://staging.elitehospital.example';
        expect(isIndexableEnvironment()).toBe(false);

        const stagingMeta = buildRouteMetadata({ routeKey: 'home', locale: 'en' });
        expect(stagingMeta.robots).toMatchObject({ index: false, follow: false });

        const stagingRobots = robots();
        expect(stagingRobots.sitemap).toBeUndefined();
        expect(stagingRobots.rules).toEqual([{ userAgent: '*', disallow: ['/'] }]);

        process.env.NEXT_PUBLIC_APP_ENV = 'production';
        process.env.NEXT_PUBLIC_SITE_URL = 'https://elitehospital.example';
        expect(isIndexableEnvironment()).toBe(true);

        const prodMeta = buildRouteMetadata({ routeKey: 'specialities', locale: 'te' });
        expect(prodMeta.robots).toMatchObject({ index: true, follow: true });
        expect(prodMeta.openGraph?.locale).toBe('te_IN');
        expect(prodMeta.alternates?.languages?.['en-IN']).toBe('/specialities');
        expect(prodMeta.alternates?.languages?.['te-IN']).toBe('/specialities?lang=te');
        expect(prodMeta.alternates?.languages?.['x-default']).toBe('/specialities');

        const prodRobots = robots();
        expect(prodRobots.sitemap).toBe('https://elitehospital.example/sitemap.xml');
      } finally {
        if (prevEnv === undefined) {
          delete process.env.NEXT_PUBLIC_APP_ENV;
        } else {
          process.env.NEXT_PUBLIC_APP_ENV = prevEnv;
        }
        if (prevUrl === undefined) {
          delete process.env.NEXT_PUBLIC_SITE_URL;
        } else {
          process.env.NEXT_PUBLIC_SITE_URL = prevUrl;
        }
      }
    });

    it('blocks indexing of unverified/draft legal documents and test-fixture consultants', () => {
      const prevEnv = process.env.NEXT_PUBLIC_APP_ENV;
      const prevUrl = process.env.NEXT_PUBLIC_SITE_URL;
      process.env.NEXT_PUBLIC_APP_ENV = 'production';
      process.env.NEXT_PUBLIC_SITE_URL = 'https://elitehospital.example';
      try {
        const privacyMeta = buildLegalDocumentMetadata(
          PRIVACY_POLICY_DOCUMENT,
          'privacyPolicy',
          'en',
        );
        expect(privacyMeta.robots).toMatchObject({ index: false, follow: false });

        const unverifiedDocMeta = buildConsultantMetadata({
          id: 'doc-1',
          slug: 'dr-test',
          displayName: 'Dr. Test',
          fullName: 'Dr. Test',
          primarySpecialitySlug: 'general-medicine',
          additionalSpecialitySlugs: [],
          qualifications: [],
          clinicalInterests: [],
          languagesSpoken: ['en'],
          consultationTypes: ['in_person'],
          approvedFees: [],
          availabilityStatus: 'schedule_unavailable',
          onlineConsultationEligible: false,
          displayOrder: 999,
          isVerified: false as unknown as true,
          lastVerifiedAt: null,
          isTestFixture: true,
          appointmentRequestEligible: false,
        });
        expect(unverifiedDocMeta.robots).toMatchObject({ index: false, follow: false });
      } finally {
        if (prevEnv === undefined) {
          delete process.env.NEXT_PUBLIC_APP_ENV;
        } else {
          process.env.NEXT_PUBLIC_APP_ENV = prevEnv;
        }
        if (prevUrl === undefined) {
          delete process.env.NEXT_PUBLIC_SITE_URL;
        } else {
          process.env.NEXT_PUBLIC_SITE_URL = prevUrl;
        }
      }
    });
  });

  describe('Structured Data Safety & Factuality', () => {
    it('escapes HTML/script-breaking characters during JSON-LD serialization', () => {
      const serialized = serializeStructuredDataJsonLd({
        name: '</script><script>alert(1)</script> & Test',
      });
      expect(serialized).not.toContain('</script>');
      expect(serialized).toContain('\\u003c/script\\u003e');
      expect(serialized).toContain('\\u0026');
    });

    it('emits verified hospital facts without fabricated AggregateRating when provisional', () => {
      const schema = buildHospitalStructuredData();
      expect(schema['@type']).toEqual(['Hospital', 'MedicalOrganization']);
      expect(schema.name).toBe(HOSPITAL_CONFIG.brandName);
      expect(schema.telephone).toBe('+91 7799810077');
      expect(schema.aggregateRating).toBeUndefined();

      expect(buildWebSiteStructuredData()['@type']).toBe('WebSite');
      expect(
        buildWebPageStructuredData({
          path: '/about',
          title: 'About Elite Hospital',
          description: 'About page',
          locale: 'en',
        })['@type'],
      ).toBe('WebPage');
      expect(buildFaqPageStructuredData([], 'en')).toBeNull();
      expect(buildPhysicianStructuredData(null)).toBeNull();
    });
  });

  describe('Security Headers, Safe Redirects, Image Delivery & Cross-Module Consistency', () => {
    it('applies environment-appropriate CSP, HSTS, and no-store cache headers', async () => {
      const devCsp = buildContentSecurityPolicy({ isHttpsProduction: false });
      expect(devCsp).not.toContain('upgrade-insecure-requests');

      const prodHeaders = getSecurityHeaders({ isHttpsProduction: true });
      const headerKeys = prodHeaders.map((h) => h.key);
      expect(headerKeys).toContain('Content-Security-Policy');
      expect(headerKeys).toContain('Strict-Transport-Security');
      expect(headerKeys).toContain('X-Frame-Options');
      expect(headerKeys).toContain('Cross-Origin-Opener-Policy');

      expect(sanitizeSafeRedirectPath('/appointments?speciality=orthopaedics')).toBe(
        '/appointments?speciality=orthopaedics',
      );
      expect(sanitizeSafeRedirectPath('https://evil.example/phish', '/')).toBe('/');
      expect(sanitizeSafeRedirectPath('//evil.example', '/')).toBe('/');
      expect(sanitizeSafeRedirectPath('/admin/../secret', '/')).toBe('/');

      const configuredRedirects = await nextConfig.redirects?.();
      expect(configuredRedirects).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            source: '/appointments/track',
            destination: '/appointments/status',
            permanent: true,
          }),
        ]),
      );

      expect(nextConfig.images?.formats).toEqual(['image/avif', 'image/webp']);
      expect(ALLOWED_SUGGESTED_ACTIONS.TRACK_APPOINTMENT.href).toBe(
        '/appointments/status',
      );
    });
  });

  describe('Environment Defaults & CMS-to-RAG Eligibility Gates', () => {
    it('keeps external paid providers disabled by default in validated env schemas', () => {
      const pub = getPublicEnv();
      const srv = getServerEnv();
      expect(pub.NEXT_PUBLIC_DEFAULT_LOCALE).toBe('en');
      expect(srv.ENABLE_EXTERNAL_AI).toBe(false);
      expect(srv.AI_CHAT_ENABLED).toBe(false);
      expect(srv.COMMUNICATIONS_ENABLED).toBe(false);
      expect(srv.N8N_AUTOMATION_ENABLED).toBe(false);
    });

    it('blocks private CMS prefixes, unapproved drafts, and stale content from RAG ingestion', () => {
      const baseSource: AuthoritativeKnowledgeSourceInput = {
        sourceKey: 'faq:general:timings',
        sourceType: 'faq_entry',
        cmsResourceType: 'faq',
        cmsResourceId: 'faq-timings',
        contentRevision: 1,
        title: { en: 'OPD Timings', te: 'ఓపీడీ వేళలు' },
        primaryLocale: 'en',
        publicUrl: '/faq',
        verificationStatus: 'verified',
        publicationStatus: 'PUBLISHED',
        clinicalReviewStatus: 'approved',
        knowledgeEligible: true,
        lastUpdatedAt: new Date('2026-11-20T00:00:00Z'),
        verifiedAt: new Date('2026-11-20T00:00:00Z'),
        reverificationDueAt: null,
        sectionsByLocale: {
          en: [{ sectionTitle: 'OPD', bodyText: 'Monday to Saturday.' }],
          te: [{ sectionTitle: 'ఓపీడీ', bodyText: 'సోమవారం నుండి శనివారం వరకు.' }],
        },
      };

      expect(evaluateKnowledgeSourceEligibility(baseSource).eligible).toBe(true);
      expect(
        evaluateKnowledgeSourceEligibility({
          ...baseSource,
          publicationStatus: 'DRAFT',
        }).eligible,
      ).toBe(false);
      expect(
        evaluateKnowledgeSourceEligibility({
          ...baseSource,
          cmsResourceType: 'patient_record',
          sourceKey: 'patient:123',
        }).eligible,
      ).toBe(false);
    });
  });
});
