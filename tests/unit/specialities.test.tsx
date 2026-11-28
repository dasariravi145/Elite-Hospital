import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { isRouteAvailable } from '@/config/navigation';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import {
  MEDICAL_SAFETY_NOTICE,
  SPECIALITY_CONTENT_REPOSITORY,
  getPublishedSpecialities,
  getPublishedSpecialityBySlug,
  isSpecialityPublished,
} from '@/content/speciality-details';
import { searchApprovedSpecialities, normalizeSpecialitySearchQuery } from '@/features/specialities/speciality-search';
import { buildRouteMetadata, buildSpecialityMetadata } from '@/lib/seo/metadata';
import type { SpecialitySlug } from '@/types/hospital';
import type { SpecialityContentRecord } from '@/types/specialities';
import sitemap from '@/app/sitemap';
import SpecialitiesPage from '@/app/(public)/specialities/page';
import SpecialityDetailPage, {
  generateMetadata as generateSpecialityMetadata,
  generateStaticParams,
} from '@/app/(public)/specialities/[slug]/page';
import { GlobalOverlayProvider } from '@/components/shared/global-overlay-provider';
import { LanguageProvider } from '@/hooks/use-language';

const mockNotFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});

vi.mock('next/navigation', () => ({
  usePathname: () => '/specialities',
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
  ).replace(/&#x27;/g, "'");
}

const EXPECTED_SLUGS: ReadonlyArray<SpecialitySlug> = [
  'orthopaedics',
  'gynaecology-and-obstetrics',
  'general-medicine',
  'dermatology',
  'endocrinology',
  'physiotherapy',
  'psychiatry',
  'rheumatology',
];

describe('Medical Specialities Directory (/specialities)', () => {
  it('renders single H1, editorial hero, 01–08 non-ranking index, OPD hours, and FAQs', async () => {
    const html = renderPage(await SpecialitiesPage());

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Find the right care for your needs.');
    expect(html).toContain(
      'Directory numbers indicate navigation sequence only and do not imply clinical quality rankings.',
    );
    expect(html).toContain(MEDICAL_SAFETY_NOTICE.en);
    expect(html).toContain(HOSPITAL_CONFIG.contact.primaryDisplay);
    expect(html).toContain(HOSPITAL_CONFIG.contact.telHref);
    expect(html).toContain('9:30 AM – 1:30 PM');
    expect(html).toContain('4:00 PM – 7:30 PM');
    expect(html).toContain('Monday to Saturday');

    for (const indexLabel of ['01', '02', '03', '04', '05', '06', '07', '08']) {
      expect(html).toContain(`>${indexLabel}<`);
    }

    for (const speciality of SPECIALITIES_REGISTRY) {
      expect(html).toContain(speciality.name.en);
      expect(html).toContain(`href="/specialities/${speciality.slug}"`);
    }

    // Accessible FAQ accordion controls
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('aria-controls=');
    expect(html).toContain('role="region"');
  });

  it('supports Telugu rendering and avoids fictional doctors or broken image fallbacks', async () => {
    const teHtml = renderPage(await SpecialitiesPage(), 'te');
    expect(teHtml).toContain('మీ అవసరాలకు తగిన వైద్య విభాగాన్ని కనుగొనండి.');
    expect(teHtml).toContain(MEDICAL_SAFETY_NOTICE.te);
    expect(teHtml).toContain('ఎముకలు మరియు కీళ్ల వైద్యం');
    expect(teHtml).toContain('చర్మ వైద్యం');

    const enHtml = renderPage(await SpecialitiesPage());
    expect(enHtml).toContain('Consultant availability confirmed by reception');
    expect(enHtml).not.toContain('Dr. ');
    expect(enHtml).toContain('<img');
    expect(enHtml).toContain('/images/specialities/');
    expect(enHtml).toContain('Illustrative');
    expect(enHtml.toLowerCase()).not.toContain('missing image');
    expect(enHtml.toLowerCase()).not.toMatch(/placeholder\s*(?:image|text|only)/);
  });
});

describe('Speciality data repository & central publication policy', () => {
  it('exposes the exact 8 supplied specialities and excludes unpublished or unapproved entries', () => {
    const published = getPublishedSpecialities();
    expect(published).toHaveLength(8);
    expect(published.map((item) => item.slug)).toEqual(EXPECTED_SLUGS);

    const baseOrtho = SPECIALITY_CONTENT_REPOSITORY.find(
      (item) => item.slug === 'orthopaedics',
    );
    expect(baseOrtho).toBeDefined();
    if (!baseOrtho) {
      return;
    }

    const unpublishedClone: SpecialityContentRecord = {
      ...baseOrtho,
      publicationStatus: 'unpublished',
    };
    const unapprovedClone: SpecialityContentRecord = {
      ...baseOrtho,
      slug: 'cardiology' as SpecialitySlug,
      publicationStatus: 'published',
    };

    expect(isSpecialityPublished(baseOrtho)).toBe(true);
    expect(isSpecialityPublished(unpublishedClone)).toBe(false);
    expect(isSpecialityPublished(unapprovedClone)).toBe(false);

    const filtered = getPublishedSpecialities([unpublishedClone, unapprovedClone]);
    expect(filtered).toHaveLength(0);
    expect(
      getPublishedSpecialityBySlug('orthopaedics', [unpublishedClone]),
    ).toBeUndefined();
    expect(getPublishedSpecialityBySlug('cardiology')).toBeUndefined();
  });
});

describe('Deterministic English & Telugu speciality search', () => {
  it('normalizes whitespace/case and matches approved English and Telugu terms safely', () => {
    expect(normalizeSpecialitySearchQuery('  Bone   AND   joint  ')).toBe(
      'bone and joint',
    );
    expect(searchApprovedSpecialities('')).toHaveLength(8);
    expect(searchApprovedSpecialities('   ')).toHaveLength(8);

    const expectedMatches: ReadonlyArray<{ query: string; slug: SpecialitySlug }> = [
      { query: 'Orthopaedics', slug: 'orthopaedics' },
      { query: 'Bone and joint', slug: 'orthopaedics' },
      { query: 'Skin', slug: 'dermatology' },
      { query: 'Physiotherapy', slug: 'physiotherapy' },
      { query: "Women's health", slug: 'gynaecology-and-obstetrics' },
      { query: 'General Medicine', slug: 'general-medicine' },
      { query: 'చర్మ', slug: 'dermatology' },
      { query: 'ఎముకలు', slug: 'orthopaedics' },
    ];

    for (const testCase of expectedMatches) {
      const results = searchApprovedSpecialities(testCase.query);
      expect(results.map((item) => item.slug)).toContain(testCase.slug);
    }

    // Does not diagnose symptoms or fabricate results for unoffered departments
    expect(searchApprovedSpecialities('cardiology')).toHaveLength(0);
    expect(searchApprovedSpecialities('chest pain emergency')).toHaveLength(0);
  });
});

describe('Dynamic Speciality Detail Pages (/specialities/[slug])', () => {
  it('pre-generates static params for all 8 approved specialities and rejects unknown slugs', async () => {
    const params = generateStaticParams();
    expect(params).toHaveLength(8);
    expect(params.map((item) => item.slug)).toEqual(EXPECTED_SLUGS);

    await expect(
      SpecialityDetailPage({ params: Promise.resolve({ slug: 'cardiology' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockNotFound).toHaveBeenCalledTimes(1);

    const invalidMeta = await generateSpecialityMetadata({
      params: Promise.resolve({ slug: 'cardiology' }),
    });
    expect(invalidMeta.robots).toEqual({ index: false, follow: false });
  });

  it('renders all 8 speciality pages safely in English & Telugu without fictional claims or booking confirmations', async () => {
    for (const slug of EXPECTED_SLUGS) {
      const record = getPublishedSpecialityBySlug(slug);
      expect(record).toBeDefined();
      if (!record) {
        continue;
      }

      const element = await SpecialityDetailPage({
        params: Promise.resolve({ slug }),
      });

      const enHtml = renderPage(element, 'en');
      expect(enHtml.match(/<h1\b/g) ?? []).toHaveLength(1);
      expect(enHtml).toContain(record.name.en);
      expect(enHtml).toContain(record.headline.en);
      expect(enHtml).toContain(MEDICAL_SAFETY_NOTICE.en);
      expect(enHtml).toContain('Consultant availability is confirmed directly with reception');
      expect(enHtml).toContain(HOSPITAL_CONFIG.contact.primaryDisplay);
      expect(enHtml).toContain('9:30 AM – 1:30 PM');
      expect(enHtml).toContain('4:00 PM – 7:30 PM');
      expect(enHtml).toContain('aria-expanded=');
      expect(enHtml).not.toContain('Appointment Confirmed');
      expect(enHtml).not.toContain('Slot Reserved');
      expect(enHtml).not.toContain('Dr. ');
      expect(enHtml).toContain('<img');
      expect(enHtml).toContain('/images/specialities/');
      expect(enHtml).toContain('Illustrative');
      expect(enHtml.toLowerCase()).not.toContain('missing image');
      expect(enHtml.toLowerCase()).not.toMatch(/placeholder\s*(?:image|text|only)/);

      for (const relatedSlug of record.relatedSpecialitySlugs) {
        expect(enHtml).toContain(`href="/specialities/${relatedSlug}"`);
      }

      const teHtml = renderPage(element, 'te');
      expect(teHtml).toContain(record.name.te);
      expect(teHtml).toContain(record.headline.te);
      expect(teHtml).toContain(MEDICAL_SAFETY_NOTICE.te);
    }
  });

  it('enforces conservative clinical associations and speciality-specific safety content', async () => {
    const dermElement = await SpecialityDetailPage({
      params: Promise.resolve({ slug: 'dermatology' }),
    });
    const dermHtml = renderPage(dermElement);
    expect(dermHtml.toLowerCase()).not.toContain('skin grafting');
    expect(dermHtml.toLowerCase()).not.toContain('plastic surgery');
    expect(dermHtml.toLowerCase()).not.toContain('cosmetic laser');

    const endoElement = await SpecialityDetailPage({
      params: Promise.resolve({ slug: 'endocrinology' }),
    });
    const endoHtml = renderPage(endoElement);
    expect(endoHtml.toLowerCase()).not.toContain('bariatric surgery');

    const rheumElement = await SpecialityDetailPage({
      params: Promise.resolve({ slug: 'rheumatology' }),
    });
    const rheumHtml = renderPage(rheumElement);
    expect(rheumHtml.toLowerCase()).not.toContain('biologic infusion');
    expect(rheumHtml.toLowerCase()).not.toContain('ai diagnosis');

    const orthoElement = await SpecialityDetailPage({
      params: Promise.resolve({ slug: 'orthopaedics' }),
    });
    const orthoHtml = renderPage(orthoElement);
    expect(orthoHtml).toContain('Hip Replacement');
    expect(orthoHtml).toContain('Knee Replacement');
    expect(orthoHtml).toContain('Joint Replacement');

    const gynElement = await SpecialityDetailPage({
      params: Promise.resolve({ slug: 'gynaecology-and-obstetrics' }),
    });
    const gynHtml = renderPage(gynElement);
    expect(gynHtml).toContain('Caesarean Delivery');

    const physioElement = await SpecialityDetailPage({
      params: Promise.resolve({ slug: 'physiotherapy' }),
    });
    const physioHtml = renderPage(physioElement);
    expect(physioHtml).toContain('Physical Therapy');

    const psychElement = await SpecialityDetailPage({
      params: Promise.resolve({ slug: 'psychiatry' }),
    });
    const psychHtml = renderPage(psychElement);
    expect(psychHtml).toContain('112');
    expect(psychHtml).toContain(HOSPITAL_CONFIG.contact.telHref);
  });
});

describe('Route availability, SEO metadata & sitemap coverage', () => {
  it('activates speciality routes and generates ethical, non-exaggerated metadata', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://elitehospital.example');
    expect(isRouteAvailable('specialities')).toBe(true);
    expect(isRouteAvailable('specialityDetail')).toBe(true);

    const directoryMeta = buildRouteMetadata({ routeKey: 'specialities' });
    expect(directoryMeta.title).toBe('Medical Specialities | Elite Hospital Tirupati');

    for (const record of getPublishedSpecialities()) {
      const meta = buildSpecialityMetadata(record);
      const titleLower = String(meta.title).toLowerCase();

      expect(meta.alternates?.canonical).toBe(`/specialities/${record.slug}`);
      expect(meta.robots).toEqual({ index: true, follow: true });
      expect(titleLower).not.toContain('best ');
      expect(titleLower).not.toContain('no. 1');
      expect(titleLower).not.toContain('guaranteed');
    }

    const firstRecord = getPublishedSpecialities()[0];
    if (firstRecord) {
      const unpublishedMeta = buildSpecialityMetadata({
        ...firstRecord,
        publicationStatus: 'unpublished',
      });
      expect(unpublishedMeta.robots).toEqual({
        index: false,
        follow: false,
        nocache: true,
      });
    }
  });

  it('includes published /specialities and /specialities/[slug] URLs in sitemap only when site URL is configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    expect(await sitemap()).toEqual([]);

    vi.stubEnv('NEXT_PUBLIC_APP_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://elitehospital.example');
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls).toContain('https://elitehospital.example/specialities');
    expect(urls).toContain('https://elitehospital.example/doctors');
    expect(urls).toContain('https://elitehospital.example/treatments');
    for (const slug of EXPECTED_SLUGS) {
      expect(urls).toContain(`https://elitehospital.example/specialities/${slug}`);
    }
    expect(urls).toContain('https://elitehospital.example/appointments');
    expect(urls).not.toContain('https://elitehospital.example/appointments/status');
  });
});
