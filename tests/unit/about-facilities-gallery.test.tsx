import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { isRouteAvailable } from '@/config/navigation';
import {
  filterGalleryAssetsByCategory,
  getApprovedGalleryAssets,
  getPopulatedGalleryCategories,
  isGalleryPhotoApproved,
} from '@/content/gallery';
import { getImageAssetById } from '@/content/images';
import { FACILITIES_PAGE_CONTENT } from '@/content/pages';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import type { HospitalImageAsset } from '@/types/hospital';
import AboutPage from '@/app/(public)/about/page';
import FacilitiesPage from '@/app/(public)/facilities/page';
import GalleryPage from '@/app/(public)/gallery/page';
import { EditorialGalleryView } from '@/components/pages/gallery-page-view';
import { AccessibleGalleryDialog } from '@/components/medical/image-gallery';
import { GlobalOverlayProvider } from '@/components/shared/global-overlay-provider';
import { LanguageProvider } from '@/hooks/use-language';

vi.mock('next/navigation', () => ({
  usePathname: () => '/about',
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

function renderPage(node: ReactNode, locale: 'en' | 'te' = 'en'): string {
  return renderToStaticMarkup(
    <LanguageProvider initialLocale={locale}>
      <GlobalOverlayProvider>{node}</GlobalOverlayProvider>
    </LanguageProvider>,
  )
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&');
}

describe('About Elite Hospital (/about)', () => {
  it('renders single H1, brand statement, principles, statistics, and cross-page links', async () => {
    const html = renderPage(await AboutPage());

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Medical care, with a personal touch.');
    expect(html).toContain('Getting to know Elite Hospital.');
    expect(html).toContain('Caring Hands. Curing Hearts.');
    expect(html).toContain('Care begins with the individual.');
    expect(html).toContain('Respectful patient communication');
    expect(html).not.toContain('4.7/5');
    expect(html).not.toContain('599 supplied');
    expect(html).not.toContain('599 reviews');
    expect(html).toContain('077998 10077');
    expect(html).toContain('112');
    expect(html).toContain('href="/facilities"');
    expect(html).toContain('href="/gallery"');

    for (const speciality of SPECIALITIES_REGISTRY) {
      expect(html).toContain(speciality.name.en);
    }
  });

  it('supports Telugu rendering and excludes unverified history or missing-image leaks', async () => {
    const teHtml = renderPage(await AboutPage(), 'te');
    expect(teHtml).toContain('ఎలైట్ హాస్పిటల్ గురించి తెలుసుకోండి.');
    expect(teHtml).toContain('ఆప్యాయమైన సంరక్షణ. ఆరోగ్యానికి అండ.');

    const enHtml = renderPage(await AboutPage());
    expect(enHtml).toContain('Illustrative compassionate OPD examination scene');
    expect(enHtml).not.toContain('/images/hospital/');
    expect(enHtml.toLowerCase()).not.toContain('missing image');
    expect(enHtml.toLowerCase()).not.toContain('placeholder');
  });
});

describe('Hospital Facilities (/facilities)', () => {
  it('renders capacity, admission guidance, ICU notice, Pharmacy, X-ray, Emergency, and FAQs', async () => {
    const html = renderPage(await FacilitiesPage());

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Care and support under one roof.');
    expect(html).toContain('Planning a hospital admission.');
    expect(html).toContain('Intensive care information.');
    expect(html).toContain('Pharmacy Enquiries');
    expect(html).toContain('Imaging Enquiries');
    expect(html).toContain('Confirm via Desk');
    expect(html).not.toContain('>100<');
    expect(html).not.toContain('>10<');
    expect(html).toContain('Before you arrive.');
    expect(html).toContain(HOSPITAL_CONFIG.contact.telHref);
    expect(html).toContain('112');
    expect(html).toContain('href="/gallery"');
    expect(html).toContain('href="/about"');

    for (const faq of FACILITIES_PAGE_CONTENT.faqs) {
      expect(html).toContain(faq.question.en);
    }
  });

  it('never fabricates unverified diagnostics, room categories, or amenities', async () => {
    const html = renderPage(await FacilitiesPage());
    const lower = html.toLowerCase();

    expect(lower).not.toMatch(/\bmri\b/);
    expect(lower).not.toContain('ct scan');
    expect(lower).not.toContain('ultrasound');
    expect(lower).not.toContain('ventilator');
    expect(lower).not.toContain('nicu');
    expect(lower).not.toContain('deluxe');
    expect(lower).not.toContain('wi-fi');
    expect(lower).not.toContain('ambulance');
  });
});

describe('Authentic Photo Gallery (/gallery) & consent/publication enforcement', () => {
  it('renders honest empty state with campus visit details when no approved photos exist', async () => {
    const html = renderPage(await GalleryPage());

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('A closer look at Elite Hospital.');
    expect(html).toContain('Verified hospital photography is currently being curated');
    expect(html).toContain('Plot No. 10-14-576/6');
    expect(html).toContain(HOSPITAL_CONFIG.contact.telHref);
    expect(html).toContain(HOSPITAL_CONFIG.address.directionsUrl);
    expect(html).not.toContain('All Photos');
    expect(html).not.toContain('<img');
  });

  it('enforces authentic sourceKind, signed consent, and publicationApproved gates', () => {
    const baseExterior = getImageAssetById('img-hospital-exterior');
    const baseTeam = getImageAssetById('img-hospital-team');
    expect(baseExterior).toBeDefined();
    expect(baseTeam).toBeDefined();
    if (!baseExterior || !baseTeam) {
      return;
    }

    const stockAsset: HospitalImageAsset = {
      ...baseExterior,
      src: '/images/stock-sample.webp',
      sourceKind: 'licensed_medical_stock',
      verificationStatus: 'verified',
      consentStatus: 'not_applicable',
      publicationApproved: true,
    };

    const unconsentedTeamAsset: HospitalImageAsset = {
      ...baseTeam,
      src: '/images/team-sample.webp',
      sourceKind: 'authentic_hospital',
      verificationStatus: 'verified',
      consentStatus: 'pending_consent',
      publicationApproved: true,
    };

    const unpublishedAuthenticAsset: HospitalImageAsset = {
      ...baseExterior,
      src: '/images/exterior-draft.webp',
      sourceKind: 'authentic_hospital',
      verificationStatus: 'verified',
      consentStatus: 'not_applicable',
      publicationApproved: false,
    };

    const approvedExterior: HospitalImageAsset = {
      ...baseExterior,
      src: '/images/elite-exterior.webp',
      sourceKind: 'authentic_hospital',
      verificationStatus: 'verified',
      consentStatus: 'not_applicable',
      publicationApproved: true,
    };

    const approvedTeam: HospitalImageAsset = {
      ...baseTeam,
      src: '/images/elite-team.webp',
      sourceKind: 'authentic_hospital',
      verificationStatus: 'verified',
      consentStatus: 'signed_consent',
      publicationApproved: true,
    };

    expect(isGalleryPhotoApproved(stockAsset)).toBe(false);
    expect(isGalleryPhotoApproved(unconsentedTeamAsset)).toBe(false);
    expect(isGalleryPhotoApproved(unpublishedAuthenticAsset)).toBe(false);
    expect(isGalleryPhotoApproved(approvedExterior)).toBe(true);
    expect(isGalleryPhotoApproved(approvedTeam)).toBe(true);

    const approved = getApprovedGalleryAssets([
      stockAsset,
      unconsentedTeamAsset,
      unpublishedAuthenticAsset,
      approvedExterior,
      approvedTeam,
    ]);
    expect(approved).toHaveLength(2);

    // Populated category calculation hides empty categories
    const categories = getPopulatedGalleryCategories(approved);
    expect(categories.map((c) => c.key)).toEqual([
      'all',
      'hospital_exterior',
      'hospital_team',
    ]);
    expect(filterGalleryAssetsByCategory(approved, 'hospital_exterior')).toHaveLength(1);

    const populatedGalleryHtml = renderPage(
      <EditorialGalleryView
        assets={[
          stockAsset,
          unconsentedTeamAsset,
          approvedExterior,
          approvedTeam,
        ]}
      />,
    );
    expect(populatedGalleryHtml).toContain('All Photos');
    expect(populatedGalleryHtml).toContain('Hospital Exterior');
    expect(populatedGalleryHtml).toContain('Hospital Team');
    expect(populatedGalleryHtml).not.toContain('Medical Equipment');
    expect(populatedGalleryHtml).toContain('elite-exterior.webp');
    expect(populatedGalleryHtml).not.toContain('stock-sample.webp');
    expect(populatedGalleryHtml).not.toContain('team-sample.webp');
  });

  it('renders accessible gallery dialog controls with captions and image position', () => {
    const exterior = getImageAssetById('img-hospital-exterior');
    const entrance = getImageAssetById('img-hospital-entrance');
    expect(exterior).toBeDefined();
    expect(entrance).toBeDefined();
    if (!exterior || !entrance) {
      return;
    }

    const dialogHtml = renderPage(
      <AccessibleGalleryDialog
        assets={[exterior, entrance]}
        activeIndex={0}
        onClose={() => {}}
        onSelectIndex={() => {}}
      />,
    );

    expect(dialogHtml).toContain('role="dialog"');
    expect(dialogHtml).toContain('aria-modal="true"');
    expect(dialogHtml).toContain('Image 1 of 2');
    expect(dialogHtml).toContain('Previous');
    expect(dialogHtml).toContain('Next');
    expect(dialogHtml).toContain('1 / 2');
  });
});

describe('Route availability & SEO metadata for About, Facilities, and Gallery', () => {
  it('activates /about, /facilities, and /gallery routes with accurate non-exaggerated metadata', () => {
    expect(isRouteAvailable('about')).toBe(true);
    expect(isRouteAvailable('facilities')).toBe(true);
    expect(isRouteAvailable('gallery')).toBe(true);

    const aboutMeta = buildRouteMetadata({ routeKey: 'about' });
    const facilitiesMeta = buildRouteMetadata({ routeKey: 'facilities' });
    const galleryMeta = buildRouteMetadata({ routeKey: 'gallery' });

    expect(aboutMeta.title).toBe('About Elite Hospital | Tirupati, Andhra Pradesh');
    expect(facilitiesMeta.title).toBe('Hospital Facilities | Elite Hospital Tirupati');
    expect(galleryMeta.title).toBe('Hospital Photo Gallery | Elite Hospital Tirupati');

    for (const meta of [aboutMeta, facilitiesMeta, galleryMeta]) {
      const lowerTitle = String(meta.title).toLowerCase();
      expect(lowerTitle).not.toContain('best hospital');
      expect(lowerTitle).not.toContain('no. 1');
      expect(lowerTitle).not.toContain('guaranteed');
    }
  });
});
