'use client';

import { ArrowRight, Calendar, MapPin, Phone, UserSearch } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_COPY } from '@/content/homepage';
import { getImageAssetById } from '@/content/images';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { MedicalImage } from '@/components/medical/medical-image';
import { EditorialReveal, ImageReveal } from '@/components/shared/motion-primitives';
import { Container } from '@/components/ui/container';
import { SignatureEditorialLine } from '@/components/ui/editorial';

/**
 * Section 02: Asymmetric (~44:56) editorial hero on Warm Ivory.
 * Prioritises clear patient headline, consultation CTA, doctor discovery,
 * and immediate hospital contact without marketing clutter.
 */
export function SignatureHero() {
  const { locale, dict } = useLanguage();
  const heroAsset = getImageAssetById('img-home-hero-consultation');

  return (
    <section
      aria-labelledby="homepage-hero-heading"
      className="border-b border-border-hairline bg-ivory-brand py-8 sm:py-12 lg:py-16"
    >
      <Container>
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left editorial column (~44% = 5 cols, padded cleanly) */}
          <EditorialReveal className="lg:col-span-5">
            <div className="flex flex-col gap-5">
              <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
                <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                <span>{HOMEPAGE_COPY.hero.eyebrow[locale]}</span>
              </div>

              <h1
                id="homepage-hero-heading"
                className="font-heading text-display font-semibold tracking-tight text-emerald-brand"
              >
                {HOMEPAGE_COPY.hero.headline[locale]}
              </h1>

              <p className="font-heading text-title-sm font-medium tracking-wide text-gold-ink">
                {HOSPITAL_CONFIG.tagline[locale]}
              </p>

              <p className="max-w-reading text-body-lg text-ink-secondary">
                {HOMEPAGE_COPY.hero.description[locale]}
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <NavigationAction
                  routeKey="appointments"
                  href="/appointments"
                  label={dict.common.bookConsultation}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
                >
                  <Calendar className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                  <span>{dict.common.bookConsultation}</span>
                </NavigationAction>

                <NavigationAction
                  routeKey="doctors"
                  href="/doctors"
                  label={dict.common.findDoctor}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-3 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
                >
                  <UserSearch className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                  <span>{dict.common.findDoctor}</span>
                </NavigationAction>
              </div>

              <div className="mt-2 flex flex-col gap-3 border-t border-border-hairline pt-5">
                <SignatureEditorialLine width="sm" />
                <div className="flex flex-wrap items-center justify-between gap-3 text-body-sm text-ink-secondary">
                  <span className="inline-flex items-center gap-2">
                    <MapPin
                      className="h-4 w-4 shrink-0 text-emerald-brand"
                      aria-hidden="true"
                    />
                    <span>{HOMEPAGE_COPY.hero.locationTag[locale]}</span>
                  </span>

                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-sm px-1 font-semibold text-emerald-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </EditorialReveal>

          {/* Right visual column (~56% = 7 cols) */}
          <ImageReveal className="space-y-3 lg:col-span-7">
            {heroAsset && (
              <MedicalImage
                asset={heroAsset}
                locale={locale}
                priority
                showCaption
                sizes="(max-width: 1024px) 100vw, 56vw"
              />
            )}
            <div className="rounded-editorial border border-border-hairline bg-clinical-white px-4 py-3 text-body-sm">
              <p className="font-heading font-semibold text-navy-brand">
                {locale === 'te' ? HOSPITAL_CONFIG.teluguName : 'Elite Hospital, Tirupati'}
              </p>
              <p className="text-caption text-ink-secondary">
                {HOSPITAL_CONFIG.address.formatted[locale]}
              </p>
            </div>
          </ImageReveal>
        </div>
      </Container>
    </section>
  );
}
