import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_FAQS } from '@/content/homepage';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { LISTED_PROCEDURES } from '@/content/treatments';
import { buildRouteMetadata } from '@/lib/seo/metadata';
import { homepageConsultationPreferenceSchema } from '@/validation/appointment';
import HomePage from '@/app/(public)/page';
import { GlobalOverlayProvider } from '@/components/shared/global-overlay-provider';
import { LanguageProvider } from '@/hooks/use-language';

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

async function renderHomepage(locale: 'en' | 'te' = 'en'): Promise<string> {
  const pageElement = await HomePage();
  return renderToStaticMarkup(
    <LanguageProvider initialLocale={locale}>
      <GlobalOverlayProvider>{pageElement}</GlobalOverlayProvider>
    </LanguageProvider>,
  )
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&');
}

describe('Elite Hospital homepage implementation', () => {
  it('renders all planned sections with a single H1 and authentic brand identity', async () => {
    const html = await renderHomepage('en');

    const h1Matches = html.match(/<h1\b/g) ?? [];
    expect(h1Matches).toHaveLength(1);

    expect(html).toContain('MULTISPECIALITY CARE IN TIRUPATI');
    expect(html).toContain('Good care begins with understanding you.');
    expect(html).toContain('How can we help you today?');
    expect(html).toContain('Find the right care for your needs.');
    expect(html).toContain('Medical care, with a personal touch.');
    expect(html).toContain('Meet the people behind your care.');
    expect(html).toContain('Understand your treatment options.');
    expect(html).toContain('Care and support under one roof.');
    expect(html).toContain('Your next consultation starts here.');
    expect(html).toContain('Experiences shared by our patients.');
    expect(html).toContain('Need help planning your hospital visit?');
    expect(html).toContain('Information for everyday health.');
    expect(html).toContain('Before your visit.');
    expect(html).toContain('Visit Elite Hospital in Tirupati.');
    expect(html).toContain('Let us help you plan your visit.');
  });

  it('includes all 8 specialities, all 8 listed procedures, and supplied hospital facts', async () => {
    const html = await renderHomepage('en');

    for (const speciality of SPECIALITIES_REGISTRY) {
      expect(html).toContain(speciality.name.en);
    }

    for (const procedure of LISTED_PROCEDURES) {
      expect(html).toContain(procedure.name.en);
    }

    expect(html).not.toContain('100 Hospital Beds');
    expect(html).not.toContain('4.7/5');
    expect(html).not.toContain('599 supplied');
    expect(html).not.toContain('599 reviews');
    expect(html).not.toContain('ICU Beds');
    expect(html).not.toContain('Provisional ICU count');
    expect(html).not.toContain('intensive care monitoring');
    expect(html).not.toContain('Scroll glides cleanly');
    expect(html).not.toContain('editorial dissolve');
    expect(html).toContain('077998 10077');
    expect(html).toContain('112');
    expect(html).toContain('href="/virtual-tour?mode=cinematic"');
    expect(html).toContain('href="/virtual-tour?mode=interactive"');
    expect(html).toContain('Watch Cinematic Film');
    const normalizedHtml = html.replace(/%2F/gi, '/');
    expect(normalizedHtml).toContain('opening/frame-001.webp');
    expect(normalizedHtml).toContain('arrival/frame-024.webp');
    expect(normalizedHtml).not.toContain('/images/architectural-preview/');
    expect(html).not.toContain('WebGLRenderer');
    expect(html).not.toContain('JCPC+HM');
    expect(html.toLowerCase()).not.toContain('24-hour emergency');
    expect(html).toContain(HOSPITAL_CONFIG.contact.telHref);
    expect(html).toContain(HOSPITAL_CONFIG.address.directionsUrl);
  });

  it('provides accessible speciality index, FAQ accordion, and honest unavailable route triggers', async () => {
    const html = await renderHomepage('en');

    expect(html).toContain('role="listbox"');
    expect(html).toContain('role="option"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('href="/appointments"');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('role="region"');

    for (const faq of HOMEPAGE_FAQS) {
      expect(html).toContain(faq.question.en);
    }
  });

  it('prevents unverified doctor profiles, missing-image leaks, fictional equipment, and AI clichés', async () => {
    const html = await renderHomepage('en');
    const lower = html.toLowerCase();

    expect(html).toContain('Illustrative');
    expect(html).not.toContain('/images/hospital/');
    expect(lower).not.toContain('missing image');
    expect(lower).not.toContain('placeholder');
    expect(lower).not.toContain('mri');
    expect(lower).not.toContain('ct scan');
    expect(lower).not.toContain('robotic surgery');
    expect(lower).not.toContain('revolutionising');
    expect(lower).not.toContain('cutting-edge');
    expect(lower).not.toContain('world-class');
    expect(lower).not.toContain('seamless');
    expect(lower).not.toContain('transformative');
    expect(lower).not.toContain('911');
  });

  it('supports Telugu rendering across key homepage sections', async () => {
    const teHtml = await renderHomepage('te');

    expect(teHtml).toContain('తిరుపతిలో మల్టీస్పెషాలిటీ వైద్య సేవలు');
    expect(teHtml).toContain('ఈరోజు మేము మీకు ఎలా సహాయపడగలము?');
    expect(teHtml).toContain('మీ సందర్శనకు ముందు తెలుసుకోవలసినవి.');
  });

  it('validates consultation preference inputs for Monday to Saturday IST only', () => {
    expect(
      homepageConsultationPreferenceSchema.safeParse({
        specialitySlug: 'orthopaedics',
        preferredDate: '2026-11-30', // Monday
        preferredSession: 'morning',
      }).success,
    ).toBe(true);

    expect(
      homepageConsultationPreferenceSchema.safeParse({
        specialitySlug: 'orthopaedics',
        preferredDate: '2026-11-29', // Sunday
        preferredSession: 'morning',
      }).success,
    ).toBe(false);
  });

  it('generates accurate, non-exaggerated homepage SEO metadata', () => {
    const meta = buildRouteMetadata({ routeKey: 'home' });

    expect(meta.title).toBe(
      'Elite Hospital Tirupati | Multispeciality Care & Doctor Consultations',
    );
    expect(String(meta.description)).toContain("Reddy and Reddy's Colony, Tirupati");
    expect(String(meta.title).toLowerCase()).not.toContain('best hospital');
    expect(String(meta.title).toLowerCase()).not.toContain('no. 1');
  });
});
