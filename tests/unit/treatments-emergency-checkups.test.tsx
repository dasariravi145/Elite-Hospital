import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  EMERGENCY_SERVICE_CONFIG,
  isAmbulanceConfirmed,
  isDedicatedEmergencyConfirmed,
} from '@/config/emergency';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { isRouteAvailable } from '@/config/navigation';
import {
  HEALTH_CHECKUP_FAQS,
  HEALTH_CHECKUP_PACKAGES_REPOSITORY,
} from '@/content/health-checkups';
import {
  SHARED_TREATMENT_DIRECTORY_FAQS,
  TREATMENT_CONTENT_REPOSITORY,
  TREATMENT_MEDICAL_SAFETY_NOTICE,
  UNAVAILABLE_TREATMENT_PRICE_NOTICE,
} from '@/content/treatment-details';
import {
  formatHealthCheckupPriceMinorUnits,
  getPublishedHealthCheckupPackages,
  isHealthCheckupPackagePublished,
} from '@/features/health-checkups/health-checkup-policy';
import {
  formatTreatmentPriceMinorUnits,
  isHospitalServiceConfirmed,
  isTreatmentClinicallyReviewed,
  isTreatmentPublished,
} from '@/features/treatments/treatment-publication-policy';
import {
  filterTreatments,
  normalizeTreatmentSearchQuery,
  searchApprovedTreatments,
} from '@/features/treatments/treatment-search';
import { buildRouteMetadata, buildTreatmentMetadata } from '@/lib/seo/metadata';
import { buildMedicalProcedureStructuredData } from '@/lib/seo/structured-data';
import {
  getPublishedTreatmentBySlug,
  getPublishedTreatmentsForSpeciality,
  getVerifiedConsultantsForTreatment,
  listPublishedTreatments,
} from '@/services/treatment-service';
import type { HealthCheckupPackageRecord } from '@/types/health-checkups';
import type { TreatmentContentRecord } from '@/types/treatments';
import sitemap from '@/app/sitemap';
import HomePage from '@/app/(public)/page';
import EmergencyPage from '@/app/(public)/emergency/page';
import HealthCheckupsPage from '@/app/(public)/health-checkups/page';
import SpecialityDetailPage from '@/app/(public)/specialities/[slug]/page';
import TreatmentsPage from '@/app/(public)/treatments/page';
import TreatmentDetailPage, {
  generateMetadata as generateTreatmentMetadata,
  generateStaticParams,
} from '@/app/(public)/treatments/[slug]/page';
import { HealthCheckupsPageView } from '@/components/pages/health-checkups-page-view';
import { GlobalOverlayProvider } from '@/components/shared/global-overlay-provider';
import { LanguageProvider } from '@/hooks/use-language';

const mockNotFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});

vi.mock('next/navigation', () => ({
  usePathname: () => '/treatments',
  notFound: () => mockNotFound(),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({
    src,
    alt,
    priority: _priority,
    onError: _onError,
    ...props
  }: {
    src: string;
    alt: string;
    priority?: boolean;
    onError?: () => void;
    [key: string]: unknown;
  }) => <img src={src} alt={alt} {...props} />,
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

function renderPage(node: ReactNode, locale: 'en' | 'te' = 'en'): string {
  return renderToStaticMarkup(
    <LanguageProvider initialLocale={locale}>
      <GlobalOverlayProvider>{node}</GlobalOverlayProvider>
    </LanguageProvider>,
  )
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&');
}

const EXPECTED_TREATMENT_SLUGS = [
  'hip-replacement',
  'knee-replacement',
  'joint-replacement',
  'bariatric-surgery',
  'caesarean-delivery',
  'plastic-surgery',
  'skin-grafting',
  'physical-therapy',
] as const;

describe('Treatments Directory (/treatments) & Search/Category Filtering', () => {
  it('renders /treatments with single H1, 01–08 non-ranking index, safety notice, and FAQs', async () => {
    const html = renderPage(await TreatmentsPage());

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('TREATMENTS AND PROCEDURES');
    expect(html).toContain('Understand your treatment options.');
    expect(html).toContain('Index numbers indicate reading order only');
    expect(html).toContain(TREATMENT_MEDICAL_SAFETY_NOTICE.en);
    expect(html).toContain(HOSPITAL_CONFIG.contact.primaryDisplay);

    for (const indexLabel of ['01', '02', '03', '04', '05', '06', '07', '08']) {
      expect(html).toContain(`>${indexLabel}<`);
    }

    for (const slug of EXPECTED_TREATMENT_SLUGS) {
      expect(html).toContain(`href="/treatments/${slug}"`);
    }

    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('role="region"');
    for (const faq of SHARED_TREATMENT_DIRECTORY_FAQS) {
      expect(html).toContain(faq.question.en);
    }

    expect(html).toContain('<img');
    expect(html).toContain('/images/treatments/');
    expect(html).toContain('Illustrative');
    expect(html.toLowerCase()).not.toContain('missing image');
    expect(html.toLowerCase()).not.toMatch(/placeholder\s*(?:image|text|only)/);
  });

  it('supports patient-friendly Telugu treatment labels and draft translation disclaimer', async () => {
    const teHtml = renderPage(await TreatmentsPage(), 'te');
    expect(teHtml).toContain('మీ చికిత్సా ఎంపికలను అర్థం చేసుకోండి.');
    expect(teHtml).toContain('తుంటి కీలు మార్పిడి');
    expect(teHtml).toContain('మోకాలి కీలు మార్పిడి');
    expect(teHtml).toContain('కీలు మార్పిడి');
    expect(teHtml).toContain('అధిక బరువు తగ్గించేందుకు చేసే శస్త్రచికిత్స');
    expect(teHtml).toContain('సిజేరియన్ ప్రసవం');
    expect(teHtml).toContain('ప్లాస్టిక్ సర్జరీ');
    expect(teHtml).toContain('చర్మ మార్పిడి');
    expect(teHtml).toContain('ఫిజియోథెరపీ');
    expect(teHtml).toContain('ప్రాథమిక అనువాదాలు');
  });

  it('performs deterministic English/Telugu search and category filtering without external AI', () => {
    const published = listPublishedTreatments();
    expect(published).toHaveLength(8);

    expect(normalizeTreatmentSearchQuery('  Hip   Replacement  ')).toBe('hip replacement');
    expect(searchApprovedTreatments(published, 'knee').map((t) => t.slug)).toContain(
      'knee-replacement',
    );
    expect(searchApprovedTreatments(published, 'సిజేరియన్').map((t) => t.slug)).toEqual([
      'caesarean-delivery',
    ]);
    expect(searchApprovedTreatments(published, 'xyzunknownsymptom')).toHaveLength(0);

    expect(
      filterTreatments(published, { categorySlug: 'bone-joint' }).map((t) => t.slug),
    ).toEqual(['hip-replacement', 'knee-replacement', 'joint-replacement']);
    expect(
      filterTreatments(published, { categorySlug: 'reconstructive' }).map((t) => t.slug),
    ).toEqual(['plastic-surgery', 'skin-grafting']);
  });
});

describe('Treatment Verification Policy, Pricing & Eight Procedure Pages (/treatments/[slug])', () => {
  it('excludes draft, unpublished, archived, and unapproved treatment slugs cleanly', async () => {
    const params = await generateStaticParams();
    expect(params.map((item) => item.slug)).toEqual([...EXPECTED_TREATMENT_SLUGS]);

    expect(getPublishedTreatmentBySlug('cardiac-bypass')).toBeUndefined();
    expect(getPublishedTreatmentBySlug('../admin')).toBeUndefined();

    await expect(
      TreatmentDetailPage({ params: Promise.resolve({ slug: 'cardiac-bypass' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockNotFound).toHaveBeenCalledTimes(1);

    const missingMeta = await generateTreatmentMetadata({
      params: Promise.resolve({ slug: 'cardiac-bypass' }),
    });
    expect(missingMeta.robots).toEqual({
      index: false,
      follow: false,
      nocache: true,
    });

    const baseHip = TREATMENT_CONTENT_REPOSITORY[0];
    expect(baseHip).toBeDefined();
    if (!baseHip) {
      return;
    }

    const unpublished: TreatmentContentRecord = { ...baseHip, publicationStatus: 'unpublished' };
    const archived: TreatmentContentRecord = { ...baseHip, publicationStatus: 'archived' };
    const draftClinical: TreatmentContentRecord = {
      ...baseHip,
      clinicalReviewStatus: 'draft',
    };
    const draftHospital: TreatmentContentRecord = {
      ...baseHip,
      hospitalVerificationStatus: 'draft',
    };

    expect(isTreatmentPublished(unpublished)).toBe(false);
    expect(isTreatmentPublished(archived)).toBe(false);
    expect(isTreatmentPublished(draftClinical)).toBe(false);
    expect(isTreatmentPublished(draftHospital)).toBe(false);
    expect(isTreatmentClinicallyReviewed(baseHip)).toBe(false);
    expect(isHospitalServiceConfirmed(baseHip)).toBe(false);

    const reviewedWithRef: TreatmentContentRecord = {
      ...baseHip,
      clinicalReviewStatus: 'approved',
      reviewerReference: 'clinical-board-ref-01',
    };
    expect(isTreatmentClinicallyReviewed(reviewedWithRef)).toBe(true);
  });

  it('formats approved minor-unit treatment prices cleanly and hides unknown/zero charges', () => {
    expect(formatTreatmentPriceMinorUnits(250000)).toBe('₹2,500');
    expect(formatTreatmentPriceMinorUnits(0)).toBeNull();
    expect(formatTreatmentPriceMinorUnits(undefined)).toBeNull();
  });

  it('renders all 8 procedure pages safely without exaggerated clinical claims or unassigned links', async () => {
    for (const slug of EXPECTED_TREATMENT_SLUGS) {
      const dto = getPublishedTreatmentBySlug(slug);
      expect(dto).toBeDefined();
      if (!dto) {
        continue;
      }

      const element = await TreatmentDetailPage({
        params: Promise.resolve({ slug }),
      });
      const html = renderPage(element);
      const lower = html.toLowerCase();

      expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
      expect(html).toContain(dto.headline.en);
      expect(html).toContain(TREATMENT_MEDICAL_SAFETY_NOTICE.en);
      expect(html).toContain(UNAVAILABLE_TREATMENT_PRICE_NOTICE.en);
      expect(html).toContain('Consultant availability is confirmed directly with reception');
      expect(html).not.toContain('₹0');
      expect(html).toContain('<img');
      expect(html).toMatch(/\/images\/(?:treatments|specialities)\/[a-z0-9-]+\.webp/);
      expect(html).toContain('Illustrative');
      expect(html).not.toContain('Appointment Confirmed');
      expect(html).not.toContain('Dr. ');

      // Strictly prohibited exaggerated claims across all 8 procedure guides
      expect(lower).not.toContain('robotic');
      expect(lower).not.toContain('computer-assisted');
      expect(lower).not.toContain('painless');
      expect(lower).not.toContain('scar-free');
      expect(lower).not.toContain('neonatal icu');
      expect(lower).not.toContain('cosmetic breast');
      expect(lower).not.toContain('rhinoplasty');
      expect(lower).not.toContain('liposuction');
      expect(lower).not.toContain('hair transplantation');
      expect(lower).not.toContain('guaranteed weight loss');
      expect(lower).not.toContain('diabetes reversal');
      expect(lower).not.toContain('burn centre');
      expect(lower).not.toContain('sports rehabilitation');
      expect(lower).not.toContain('home physiotherapy');
      expect(getVerifiedConsultantsForTreatment(dto)).toEqual([]);
    }

    // Verify unassigned procedures do not claim department links without confirmation
    expect(getPublishedTreatmentBySlug('bariatric-surgery')?.relatedSpecialitySlugs).toEqual([]);
    expect(getPublishedTreatmentBySlug('plastic-surgery')?.relatedSpecialitySlugs).toEqual([]);
    expect(getPublishedTreatmentBySlug('skin-grafting')?.relatedSpecialitySlugs).toEqual([]);
    expect(getPublishedTreatmentsForSpeciality('dermatology')).toEqual([]);

    const jointHtml = renderPage(
      await TreatmentDetailPage({ params: Promise.resolve({ slug: 'joint-replacement' }) }),
    ).toLowerCase();
    expect(jointHtml).not.toContain('shoulder');
    expect(jointHtml).not.toContain('elbow');
    expect(jointHtml).not.toContain('ankle');
  });
});

describe('Emergency Verification Policy & Emergency Page (/emergency)', () => {
  it('keeps national 112, general hospital phone, ED hours, and ambulance state strictly separated', async () => {
    expect(HOSPITAL_CONFIG.address.plusCodeVerified).toBe(false);
    expect(HOSPITAL_CONFIG.address.plusCode).toBeNull();
    expect(HOSPITAL_CONFIG.contact.emergencyServiceAvailable24Hours.value).toBe(false);
    expect(isDedicatedEmergencyConfirmed()).toBe(false);
    expect(isAmbulanceConfirmed()).toBe(false);
    expect(EMERGENCY_SERVICE_CONFIG.dedicatedEmergencyTelephone.value).toBeNull();
    expect(EMERGENCY_SERVICE_CONFIG.ambulanceAvailability.status).toBe('unknown');

    const html = renderPage(await EmergencyPage());
    const lower = html.toLowerCase();

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Need urgent medical assistance?');
    expect(html).toContain('href="tel:112"');
    expect(html).toContain(HOSPITAL_CONFIG.contact.telHref);
    expect(html).toContain(HOSPITAL_CONFIG.address.directionsUrl);
    expect(html).toContain('General Hospital Phone');
    expect(html).toContain('Not separately confirmed');
    expect(html).toContain('Not confirmed');
    expect(lower).not.toContain('jcpc+hm');
    expect(lower).not.toContain('24-hour emergency department available');
    expect(lower).not.toContain('trauma centre');
    expect(html).not.toContain('<img');
  });
});

describe('Health Checkups Governance & Page (/health-checkups)', () => {
  it('enforces verification rules and prevents fictional health checkup packages', async () => {
    expect(HEALTH_CHECKUP_PACKAGES_REPOSITORY).toEqual([]);
    expect(getPublishedHealthCheckupPackages()).toEqual([]);
    expect(formatHealthCheckupPriceMinorUnits(0)).toBeNull();
    expect(formatHealthCheckupPriceMinorUnits(150000)).toBe('₹1,500');

    const draftPkg: HealthCheckupPackageRecord = {
      id: 'pkg-01',
      slug: 'sample-package',
      name: { en: 'Sample Package', te: 'నమూనా ప్యాకేజీ' },
      description: { en: 'Test', te: 'టెస్ట్' },
      includedConsultations: [],
      includedTests: [],
      excludedServices: [],
      eligibilityInfo: { en: 'Adults', te: 'పెద్దలు' },
      preparationInstructions: [],
      priceMinorUnits: 120000,
      currency: 'INR',
      effectiveDate: '2026-11-25',
      availabilityStatus: 'pending_confirmation',
      verificationStatus: 'approved',
      clinicalReviewStatus: 'approved',
      publicationStatus: 'published',
      displayVerificationBadge: 'verified',
      reviewerReference: 'doc-ref-01',
      lastReviewedAt: '2026-11-25',
    };
    expect(isHealthCheckupPackagePublished(draftPkg)).toBe(false);
    expect(
      isHealthCheckupPackagePublished({ ...draftPkg, availabilityStatus: 'available' }),
    ).toBe(true);

    const html = renderPage(await HealthCheckupsPage());
    const lower = html.toLowerCase();

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Make time for your health.');
    expect(html).toContain('Find out what is available.');
    expect(html).toContain(
      'Please contact Elite Hospital for current health checkup information, consultation requirements and applicable charges.',
    );
    expect(html).toContain('href="/specialities/general-medicine"');
    expect(lower).not.toContain('basic health package');
    expect(lower).not.toContain('executive health package');
    expect(lower).not.toContain('full body checkup');
    expect(lower).not.toContain('senior citizen package');
    expect(lower).not.toContain('diabetes package');

    for (const faq of HEALTH_CHECKUP_FAQS) {
      expect(html).toContain(faq.question.en);
    }

    // Verified package fixture renders cleanly only inside isolated view test
    const approved = getPublishedHealthCheckupPackages([
      { ...draftPkg, availabilityStatus: 'available' },
    ]);
    const populatedHtml = renderPage(
      <HealthCheckupsPageView approvedPackages={approved} />,
    );
    expect(populatedHtml).toContain('Sample Package');
    expect(populatedHtml).toContain('₹1,200');
  });
});

describe('Route availability, SEO metadata, structured data, sitemap & cross-page links', () => {
  it('activates /treatments, /treatments/[slug], /emergency, /health-checkups and updates sitemap', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://elitehospital.example');
    expect(isRouteAvailable('treatments')).toBe(true);
    expect(isRouteAvailable('treatmentDetail')).toBe(true);
    expect(isRouteAvailable('emergency')).toBe(true);
    expect(isRouteAvailable('healthCheckups')).toBe(true);

    expect(buildRouteMetadata({ routeKey: 'treatments' }).title).toBe(
      'Treatments and Procedures | Elite Hospital Tirupati',
    );
    expect(buildRouteMetadata({ routeKey: 'emergency' }).title).toBe(
      'Emergency Assistance Information | Elite Hospital Tirupati',
    );
    expect(buildRouteMetadata({ routeKey: 'healthCheckups' }).title).toBe(
      'Health Checkup Enquiries | Elite Hospital Tirupati',
    );

    const hipDto = getPublishedTreatmentBySlug('hip-replacement');
    expect(hipDto).toBeDefined();
    if (hipDto) {
      const meta = buildTreatmentMetadata(hipDto);
      expect(meta.alternates?.canonical).toBe('/treatments/hip-replacement');
      expect(buildMedicalProcedureStructuredData(hipDto)?.['@type']).toBe(
        'MedicalProcedure',
      );
    }
    expect(buildTreatmentMetadata(null).robots).toEqual({
      index: false,
      follow: false,
      nocache: true,
    });

    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://elitehospital.example');
    const entries = await sitemap();
    const urls = entries.map((item) => item.url);
    expect(urls).toContain('https://elitehospital.example/treatments');
    expect(urls).toContain('https://elitehospital.example/emergency');
    expect(urls).toContain('https://elitehospital.example/health-checkups');
    for (const slug of EXPECTED_TREATMENT_SLUGS) {
      expect(urls).toContain(`https://elitehospital.example/treatments/${slug}`);
    }
    expect(urls).toContain('https://elitehospital.example/appointments');
  });

  it('integrates central treatment repository into homepage and speciality detail pages', async () => {
    const homeHtml = renderPage(await HomePage());
    expect(homeHtml).toContain('href="/treatments"');
    expect(homeHtml).toContain('href="/treatments/hip-replacement"');
    expect(homeHtml).not.toContain('JCPC+HM');

    const orthoHtml = renderPage(
      await SpecialityDetailPage({ params: Promise.resolve({ slug: 'orthopaedics' }) }),
    );
    expect(orthoHtml).toContain('href="/treatments/hip-replacement"');
    expect(orthoHtml).toContain('href="/treatments/knee-replacement"');
  });
});
