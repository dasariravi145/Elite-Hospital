import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  DEV_ONLY_CONSULTANT_FIXTURE,
  DEV_ONLY_PATIENT_EXPERIENCE_FIXTURE,
} from '@/content/dev-fixtures';
import { IMAGE_PLACEMENT_PLAN } from '@/content/image-placements';
import {
  HOSPITAL_IMAGE_REGISTRY,
  getImageAssetById,
  isImageAssetRenderable,
} from '@/content/images';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { isDesignPreviewEnabled } from '@/lib/dev-preview';
import { getMotionDuration } from '@/lib/motion';
import type {
  ConsultantProfileRecord,
  HospitalImageAsset,
  PatientExperienceRecord,
} from '@/types/hospital';
import { LanguageProvider } from '@/hooks/use-language';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import {
  ConsultantProfileCard,
  isConsultantPubliclyVisible,
} from '@/components/medical/consultant-profile';
import { HospitalStatisticsStrip } from '@/components/medical/hospital-statistics-strip';
import {
  AccessibleGalleryDialog,
  ImageGallery,
} from '@/components/medical/image-gallery';
import {
  ImageFallback,
  MedicalImage,
  PortraitImage,
} from '@/components/medical/medical-image';
import {
  PatientExperienceQuote,
  isPatientExperiencePubliclyVisible,
} from '@/components/medical/patient-experience-quote';
import { SpecialityFeature } from '@/components/medical/speciality-feature';
import { GlobalOverlayProvider } from '@/components/shared/global-overlay-provider';
import { EditorialAccordion } from '@/components/ui/accordion';
import { FilterControls, SearchField } from '@/components/ui/filter-controls';
import { AccessibleTabs } from '@/components/ui/tabs';
import { Typography } from '@/components/ui/typography';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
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

function renderUi(node: ReactNode, locale: 'en' | 'te' = 'en'): string {
  return renderToStaticMarkup(
    <LanguageProvider initialLocale={locale}>
      <GlobalOverlayProvider>{node}</GlobalOverlayProvider>
    </LanguageProvider>,
  );
}

describe('Image registry, placement plan, and fallback safety', () => {
  it('registers 39 audited image placements with unique IDs and valid page placement references', () => {
    expect(HOSPITAL_IMAGE_REGISTRY).toHaveLength(39);
    const ids = new Set(HOSPITAL_IMAGE_REGISTRY.map((a) => a.id));
    expect(ids.size).toBe(HOSPITAL_IMAGE_REGISTRY.length);

    for (const placements of Object.values(IMAGE_PLACEMENT_PLAN)) {
      for (const item of placements) {
        expect(getImageAssetById(item.assetId)).toBeDefined();
      }
    }
  });

  it('blocks rendering unverified, pending-consent, or rejected assets', () => {
    const baseAsset = HOSPITAL_IMAGE_REGISTRY[0];
    expect(baseAsset).toBeDefined();
    if (!baseAsset) {
      return;
    }
    expect(isImageAssetRenderable(baseAsset)).toBe(false);

    const rejectedAsset: HospitalImageAsset = {
      ...baseAsset,
      src: '/images/test.webp',
      verificationStatus: 'verified',
      sourceKind: 'rejected',
      consentStatus: 'not_applicable',
    };
    expect(isImageAssetRenderable(rejectedAsset)).toBe(false);

    const pendingConsentAsset: HospitalImageAsset = {
      ...baseAsset,
      src: '/images/team.webp',
      verificationStatus: 'verified',
      sourceKind: 'authentic_hospital',
      consentStatus: 'pending_consent',
    };
    expect(isImageAssetRenderable(pendingConsentAsset)).toBe(false);

    const approvedAsset: HospitalImageAsset = {
      ...baseAsset,
      src: '/images/exterior.webp',
      verificationStatus: 'verified',
      sourceKind: 'authentic_hospital',
      consentStatus: 'not_applicable',
    };
    expect(isImageAssetRenderable(approvedAsset)).toBe(true);
  });

  it('renders dignified architectural fallbacks without exposing internal asset status strings', () => {
    const exterior = getImageAssetById('img-hospital-exterior');
    const portrait = getImageAssetById('img-consultant-portrait-template');
    expect(exterior).toBeDefined();
    expect(portrait).toBeDefined();
    if (!exterior || !portrait) {
      return;
    }

    const exteriorHtml = renderUi(<MedicalImage asset={exterior} />);
    const portraitHtml = renderUi(<PortraitImage asset={portrait} />);
    const fallbackHtml = renderUi(<ImageFallback asset={exterior} />);

    expect(exteriorHtml).not.toContain('<img');
    expect(exteriorHtml.toLowerCase()).not.toContain('missing image');
    expect(exteriorHtml.toLowerCase()).not.toContain('placeholder');
    expect(exteriorHtml).toContain('Elite Hospital, Tirupati');
    expect(portraitHtml).not.toContain('<img');
    expect(fallbackHtml).toContain('data-fallback-card="true"');
  });
});

describe('Consultant visibility, statistics strip, and review gating', () => {
  it('excludes unverified consultants and dev fixtures from public rendering', () => {
    expect(isConsultantPubliclyVisible(DEV_ONLY_CONSULTANT_FIXTURE)).toBe(false);
    expect(
      renderUi(<ConsultantProfileCard consultant={DEV_ONLY_CONSULTANT_FIXTURE} />),
    ).toBe('');

    const devPreviewHtml = renderUi(
      <ConsultantProfileCard
        consultant={DEV_ONLY_CONSULTANT_FIXTURE}
        allowDevPreviewFixture
      />,
    );
    expect(devPreviewHtml).toContain('TEST FIXTURE ONLY');

    const verifiedDoc: ConsultantProfileRecord = {
      ...DEV_ONLY_CONSULTANT_FIXTURE,
      isTestFixture: false,
      verification: {
        sourceReference: 'Hospital management roster',
        verificationStatus: 'verified',
        lastVerifiedAt: '2026-11-25',
      },
    };
    expect(isConsultantPubliclyVisible(verifiedDoc)).toBe(true);
  });

  it('excludes unverified or unpermitted patient experiences from public pages', () => {
    expect(
      isPatientExperiencePubliclyVisible(DEV_ONLY_PATIENT_EXPERIENCE_FIXTURE),
    ).toBe(false);
    expect(
      renderUi(<PatientExperienceQuote review={DEV_ONLY_PATIENT_EXPERIENCE_FIXTURE} />),
    ).toBe('');

    const approvedQuote: PatientExperienceRecord = {
      ...DEV_ONLY_PATIENT_EXPERIENCE_FIXTURE,
      isTestFixture: false,
      permissionStatus: 'approved_for_publication',
      verification: {
        sourceReference: 'Signed patient feedback consent',
        verificationStatus: 'verified',
        lastVerifiedAt: '2026-11-25',
      },
    };
    const quoteHtml = renderUi(<PatientExperienceQuote review={approvedQuote} />);
    expect(quoteHtml).toContain('Individual experiences do not imply guaranteed clinical outcomes.');
  });

  it('renders hospital statistics exclusively from central configuration and suppresses unconfirmed figures', () => {
    const html = renderUi(<HospitalStatisticsStrip includeSuppliedGoogleListing />);
    expect(html).toContain('Tirupati');
    expect(html).toContain('8');
    expect(html).toContain('077998 10077');
    expect(html).toContain('112');
    expect(html).not.toContain('Hospital Beds');
    expect(html).not.toContain('ICU Beds');
    expect(html).not.toContain('24/7');
    expect(html).not.toContain('4.7/5');
    expect(html).not.toContain('599 supplied');
  });
});

describe('Accessible interactive primitives, CTAs, motion, and dev preview gate', () => {
  it('renders accessible accordion, tabs, filter controls, and search field attributes', () => {
    const accordionHtml = renderUi(
      <EditorialAccordion
        defaultOpenIds={['q1']}
        items={[
          { id: 'q1', title: 'OPD Hours', content: 'Monday to Saturday' },
          { id: 'q2', title: 'Emergency', content: 'Call 077998 10077' },
        ]}
      />,
    );
    expect(accordionHtml).toContain('aria-expanded="true"');
    expect(accordionHtml).toContain('aria-expanded="false"');
    expect(accordionHtml).toContain('role="region"');

    const tabsHtml = renderUi(
      <AccessibleTabs
        label="Department tabs"
        items={[
          { id: 't1', label: 'Overview', content: 'Overview panel' },
          { id: 't2', label: 'OPD', content: 'OPD panel' },
        ]}
      />,
    );
    expect(tabsHtml).toContain('role="tablist"');
    expect(tabsHtml).toContain('role="tab"');
    expect(tabsHtml).toContain('aria-selected="true"');
    expect(tabsHtml).toContain('role="tabpanel"');

    const filterHtml = renderUi(
      <>
        <FilterControls
          label="Speciality filter"
          options={[{ value: 'all', label: 'All', count: 8 }]}
          selectedValue="all"
          onChange={() => {}}
        />
        <SearchField
          label="Search departments"
          value=""
          onChange={() => {}}
          resultCountMessage="8 results"
        />
      </>,
    );
    expect(filterHtml).toContain('aria-pressed="true"');
    expect(filterHtml).toContain('type="search"');
    expect(filterHtml).toContain('aria-live="polite"');
  });

  it('renders honest empty gallery state when verifiedOnly has no approved images and accessible dialog when open', () => {
    const emptyGalleryHtml = renderUi(
      <ImageGallery assets={HOSPITAL_IMAGE_REGISTRY.slice(0, 2)} verifiedOnly />,
    );
    expect(emptyGalleryHtml).toContain('Hospital gallery photographs are being prepared');

    const dialogHtml = renderUi(
      <AccessibleGalleryDialog
        assets={HOSPITAL_IMAGE_REGISTRY.slice(0, 2)}
        activeIndex={0}
        onClose={() => {}}
        onSelectIndex={() => {}}
      />,
    );
    expect(dialogHtml).toContain('role="dialog"');
    expect(dialogHtml).toContain('aria-modal="true"');
    expect(dialogHtml).toContain('1 / 2');
  });

  it('renders speciality variants, typography variants, and consultation CTAs safely', () => {
    const ortho = SPECIALITIES_REGISTRY[0];
    expect(ortho).toBeDefined();
    if (!ortho) {
      return;
    }
    const detailedHtml = renderUi(
      <SpecialityFeature speciality={ortho} variant="detailed" />,
    );
    const compactHtml = renderUi(
      <SpecialityFeature speciality={ortho} variant="compact" />,
    );
    const receptionCta = renderUi(<ConsultationCta variant="reception" />);
    const typeHtml = renderUi(<Typography variant="telugu">ఎలైట్ హాస్పిటల్</Typography>);

    expect(detailedHtml).toContain('Orthopaedics');
    expect(detailedHtml).toContain('href="/appointments"');
    expect(compactHtml).toContain('Orthopaedics');
    expect(receptionCta).toContain('tel:+917799810077');
    expect(typeHtml).toContain('font-telugu');
  });

  it('enforces zero animation duration under reduced motion and disables preview in production', () => {
    expect(getMotionDuration(true, 'editorial')).toBe(0);
    expect(getMotionDuration(false, 'editorial')).toBeGreaterThan(0);

    vi.stubEnv('NODE_ENV', 'production');
    expect(isDesignPreviewEnabled()).toBe(false);
    vi.unstubAllEnvs();
  });
});
