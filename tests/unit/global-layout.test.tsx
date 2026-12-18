import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { LanguageProvider } from '@/hooks/use-language';
import { GlobalOverlayProvider } from '@/components/shared/global-overlay-provider';
import { HospitalUtilityBar } from '@/components/layout/hospital-utility-bar';
import { HospitalBrand } from '@/components/layout/hospital-brand';
import { DesktopHeader } from '@/components/layout/desktop-header';
import { SpecialitiesMegaMenu } from '@/components/layout/menus/specialities-mega-menu';
import { TreatmentsMenu } from '@/components/layout/menus/treatments-menu';
import { PatientGuideMenu } from '@/components/layout/menus/patient-guide-menu';
import { MobileHeader } from '@/components/layout/mobile-header';
import { MobileNavigation } from '@/components/layout/mobile-navigation';
import { MobileQuickActions } from '@/components/layout/mobile-quick-actions';
import { EmergencyContact } from '@/components/shared/emergency-contact';
import { SignatureFooter } from '@/components/layout/signature-footer';
import { ChatbotIntegrationSlot } from '@/components/chatbot/chatbot-integration-slot';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { AdminShell } from '@/components/layout/admin-shell';
import { LanguageSwitcher } from '@/components/ui/language-switcher';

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

function renderWithProviders(element: ReactNode, locale: 'en' | 'te' = 'en'): string {
  return renderToStaticMarkup(
    <LanguageProvider initialLocale={locale}>
      <GlobalOverlayProvider>{element}</GlobalOverlayProvider>
    </LanguageProvider>,
  );
}

describe('Elite Hospital global layout & accessible UI rendering', () => {
  it('renders text-only wordmark fallback when authentic logo is unavailable', () => {
    const html = renderWithProviders(<HospitalBrand />);
    expect(html).toContain('data-logo-status="pending_verification"');
    expect(html).toContain('Elite Hospital');
    expect(html).toContain('Caring Hands. Curing Hearts.');
    expect(html).not.toContain('<img');
  });

  it('renders utility bar with Tirupati directions, hospital tel link, and flag-free language selector', () => {
    const html = renderWithProviders(<HospitalUtilityBar />);
    expect(html).toContain('Tirupati, Andhra Pradesh');
    expect(html).toContain(HOSPITAL_CONFIG.contact.telHref);
    expect(html).toContain('https://www.google.com/maps/search/');
    expect(html).toContain('తెలుగు');
    expect(html).not.toMatch(/🇮🇳|🇺🇸|🇬🇧/);
  });

  it('renders desktop header and multi-column specialities, treatments, and patient guide menus', () => {
    const headerHtml = renderWithProviders(<DesktopHeader />);
    expect(headerHtml).toContain('Book a Consultation');
    expect(headerHtml).toContain('aria-haspopup="true"');
    expect(headerHtml).toContain('aria-expanded="false"');

    const megaMenuHtml = renderWithProviders(
      <SpecialitiesMegaMenu id="menu-spec" onClose={() => {}} />,
    );
    expect(megaMenuHtml).toContain('Find the right care.');
    expect(megaMenuHtml).toContain('Orthopaedics');
    expect(megaMenuHtml).toContain('Rheumatology');

    const treatmentsHtml = renderWithProviders(
      <TreatmentsMenu id="menu-treat" onClose={() => {}} />,
    );
    expect(treatmentsHtml).toContain('Hip Replacement');
    expect(treatmentsHtml).toContain('Pharmacy');
    expect(treatmentsHtml).toContain('X-ray');

    const guideHtml = renderWithProviders(
      <PatientGuideMenu id="menu-guide" onClose={() => {}} />,
    );
    expect(guideHtml).toContain('Hospital Admission Guidance');
    expect(guideHtml).toContain('Insurance and Billing Enquiries');
  });

  it('renders mobile header, open drawer modal, and 3-action quick bar with tel & directions links', () => {
    const mobileHeaderHtml = renderWithProviders(<MobileHeader />);
    expect(mobileHeaderHtml).toContain('aria-controls="mobile-navigation-drawer"');
    expect(mobileHeaderHtml).toContain(HOSPITAL_CONFIG.contact.telHref);

    const openDrawerHtml = renderWithProviders(
      <MobileNavigation
        id="mobile-navigation-drawer"
        open
        onClose={() => {}}
        restoreFocusRef={{ current: null }}
      />,
    );
    expect(openDrawerHtml).toContain('role="dialog"');
    expect(openDrawerHtml).toContain('aria-modal="true"');
    expect(openDrawerHtml).toContain('Need urgent medical assistance?');

    const quickBarHtml = renderWithProviders(<MobileQuickActions />);
    expect(quickBarHtml).toContain('Call Hospital');
    expect(quickBarHtml).toContain('Book Appointment');
    expect(quickBarHtml).toContain('Get Directions');
    expect(quickBarHtml).toContain(HOSPITAL_CONFIG.contact.telHref);
    expect(quickBarHtml).toContain('https://www.google.com/maps/search/');
  });

  it('renders emergency contact with 112 reference and no login barrier', () => {
    const html = renderWithProviders(<EmergencyContact />);
    expect(html).toContain('Need urgent medical assistance?');
    expect(html).toContain('Call Elite Hospital');
    expect(html).toContain('077998 10077');
    expect(html).toContain('112');
  });

  it('supports bilingual English and Telugu language selection cleanly', () => {
    const enSwitcher = renderWithProviders(<LanguageSwitcher />, 'en');
    const teSwitcher = renderWithProviders(<LanguageSwitcher />, 'te');

    expect(enSwitcher).toContain('aria-pressed="true"');
    expect(teSwitcher).toContain('lang="te"');

    const teFooter = renderWithProviders(<SignatureFooter />, 'te');
    expect(teFooter).toContain('ఎలైట్ హాస్పిటల్');
    expect(teFooter).toContain('మీకు అవసరమైన ప్రతి క్షణం మేమున్నాము.');
  });

  it('renders signature footer with verified address, OPD hours, dynamic year, and no fictional socials', () => {
    const html = renderWithProviders(<SignatureFooter />);
    const year = String(new Date().getFullYear());

    expect(html).toContain('Here when you need us.');
    expect(html).toContain('Plot No. 10-14-576/6');
    expect(html).toContain('Monday to Saturday');
    expect(html).toContain('confirm current OPD timings with reception');
    expect(html).not.toContain('9:30 AM – 1:30 PM');
    expect(html).toContain(year);
    expect(html).not.toContain('facebook.com');
    expect(html).not.toContain('instagram.com');
  });

  it('suppresses breadcrumbs on homepage and renders accessible breadcrumbs for internal pages', () => {
    const homeBreadcrumbs = renderToStaticMarkup(
      <Breadcrumbs isHomepage items={[{ label: 'Home', href: '/' }]} />,
    );
    expect(homeBreadcrumbs).toBe('');

    const innerBreadcrumbs = renderToStaticMarkup(
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/', isImplemented: true },
          { label: 'Specialities', isImplemented: false },
          { label: 'Orthopaedics' },
        ]}
      />,
    );
    expect(innerBreadcrumbs).toContain('aria-label="Breadcrumb"');
    expect(innerBreadcrumbs).toContain('aria-current="page"');
    expect(innerBreadcrumbs).toContain('Orthopaedics');
  });

  it('hides feature-flagged chatbot launcher when disabled and isolates admin shell from public nav', () => {
    const disabledChatbot = renderToStaticMarkup(<ChatbotIntegrationSlot enabled={false} />);
    expect(disabledChatbot).toBe('');

    const enabledChatbot = renderToStaticMarkup(<ChatbotIntegrationSlot enabled />);
    expect(enabledChatbot).toContain('data-slot="elite-care-assistant"');

    const adminHtml = renderToStaticMarkup(
      <AdminShell>
        <div>Admin Content</div>
      </AdminShell>,
    );
    expect(adminHtml).toContain('Protected Administrative Workspace');
    expect(adminHtml).not.toContain('Here when you need us.');
    expect(adminHtml).not.toContain('data-slot="elite-care-assistant"');
  });
});
