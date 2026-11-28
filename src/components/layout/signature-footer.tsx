'use client';

import Link from 'next/link';
import { Calendar, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  FOOTER_EXPLORE_LINKS,
  FOOTER_LEGAL_LINKS,
  FOOTER_PATIENT_ASSISTANCE_LINKS,
} from '@/config/navigation';
import { useLanguage } from '@/hooks/use-language';
import { Container } from '@/components/ui/container';
import { HospitalBrand } from '@/components/layout/hospital-brand';
import { NavigationAction } from '@/components/layout/navigation-action';
import { FooterContact } from '@/components/layout/footer/footer-contact';
import { FooterTimings } from '@/components/layout/footer/footer-timings';
import { FooterNavigation } from '@/components/layout/footer/footer-navigation';

/**
 * Editorial Signature Footer in Deep Medical Navy (#102A32) with warm ivory ink
 * and restrained Champagne Gold accents. Extra bottom padding on mobile ensures
 * fixed MobileQuickActions never obscures legal or staff links.
 */
export function SignatureFooter() {
  const { locale, dict } = useLanguage();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border-hairline bg-navy-brand pb-20 text-ivory-brand lg:pb-0">
      {/* Opening Reception & Consultation Band */}
      <div className="border-b border-ivory-brand/15 bg-emerald-brand">
        <Container className="flex flex-col gap-6 py-10 sm:py-12 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-reading">
            <h2 className="font-heading text-title-lg font-semibold text-clinical-white">
              {dict.footer.openingHeading}
            </h2>
            <p className="mt-2 text-body text-ivory-brand/90">
              {dict.footer.openingCopy}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5 shrink-0">
            <NavigationAction
              routeKey="appointments"
              href="/appointments"
              label={dict.common.bookConsultation}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-editorial bg-clinical-white px-6 py-3 text-body-sm font-semibold text-emerald-brand transition-colors hover:bg-ivory-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-brand"
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <span>{dict.common.bookConsultation}</span>
            </NavigationAction>

            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-editorial border border-gold-brand/60 bg-transparent px-6 py-3 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-clinical-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-brand"
            >
              <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
              <span>
                {dict.common.emergencyCallAction}: {HOSPITAL_CONFIG.contact.primaryDisplay}
              </span>
            </a>
          </div>
        </Container>
      </div>

      {/* Main Editorial Multi-Column Section */}
      <Container className="py-14 sm:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4">
            <HospitalBrand locale={locale} theme="dark" showTagline />
            <p className="mt-4 max-w-sm text-body-sm text-ivory-brand/85">
              {dict.footer.brandIntro}
            </p>
            <p className="mt-2 text-caption text-ivory-brand/70">
              {HOSPITAL_CONFIG.address.city}, {HOSPITAL_CONFIG.address.state},{' '}
              {HOSPITAL_CONFIG.address.country}
            </p>
            <p className="mt-4 border-t border-ivory-brand/15 pt-4 text-caption text-ivory-brand/75">
              {dict.footer.governanceCopy}
            </p>
          </div>

          {/* Explore Column */}
          <div className="lg:col-span-2">
            <FooterNavigation
              heading={dict.footer.exploreHeading}
              items={FOOTER_EXPLORE_LINKS}
            />
          </div>

          {/* Patient Assistance Column */}
          <div className="lg:col-span-2">
            <FooterNavigation
              heading={dict.footer.assistanceHeading}
              items={FOOTER_PATIENT_ASSISTANCE_LINKS}
            />
          </div>

          {/* Hospital Contact Column */}
          <div className="lg:col-span-2">
            <FooterContact />
          </div>

          {/* Consultation Timings Column */}
          <div className="lg:col-span-2">
            <FooterTimings />
          </div>
        </div>

        {/* Legal & Governance Footer Bar */}
        <div className="mt-12 flex flex-col gap-4 border-t border-ivory-brand/15 pt-6 text-caption text-ivory-brand/75 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {currentYear} {dict.footer.copyrightPrefix}.{' '}
            {HOSPITAL_CONFIG.address.city}, {HOSPITAL_CONFIG.address.state}.
          </p>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {FOOTER_LEGAL_LINKS.map((item) => (
              <NavigationAction
                key={item.key}
                routeKey={item.routeKey}
                href={item.href}
                label={item.label[locale]}
                className="inline-flex min-h-[32px] items-center hover:text-clinical-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand rounded-sm"
              />
            ))}

            <NavigationAction
              routeKey="accessibility"
              href="/accessibility"
              label={dict.footer.accessibilityLabel}
              className="inline-flex min-h-[32px] items-center hover:text-clinical-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand rounded-sm"
            />

            <Link
              href="/admin"
              className="inline-flex min-h-[32px] items-center hover:text-clinical-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand rounded-sm"
            >
              {locale === 'te' ? 'సిబ్బంది పోర్టల్' : 'Staff Portal'}
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
