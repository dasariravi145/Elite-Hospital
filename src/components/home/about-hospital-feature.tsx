'use client';

import { ArrowRight, MapPin, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_COPY } from '@/content/homepage';
import { getImageAssetById } from '@/content/images';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { MedicalImage } from '@/components/medical/medical-image';
import { Container } from '@/components/ui/container';
import {
  SignatureEditorialLine,
  TextLedFeature,
} from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Section 06: Asymmetric editorial introduction for Elite Hospital, Tirupati.
 */
export function AboutHospitalFeature() {
  const { locale, dict } = useLanguage();
  const aboutAsset = getImageAssetById('img-appointments-welcome');

  return (
    <section
      id="about-elite-hospital"
      aria-labelledby="about-hospital-heading"
      className="border-b border-border-hairline bg-ivory-brand py-8 sm:py-12 lg:py-16"
    >
      <Container>
        <TextLedFeature
          content={
            <div className="flex flex-col gap-5">
              <SectionHeading
                headingId="about-hospital-heading"
                eyebrow={HOMEPAGE_COPY.about.eyebrow[locale]}
                title={HOMEPAGE_COPY.about.heading[locale]}
              />

              <SignatureEditorialLine width="sm" />

              <div className="space-y-4 text-body text-ink-secondary">
                {HOMEPAGE_COPY.about.paragraphs.map((paragraph, index) => (
                  <p key={index}>{paragraph[locale]}</p>
                ))}
              </div>

              <div className="flex items-start gap-2.5 text-body-sm text-ink-muted">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                  aria-hidden="true"
                />
                <span>{HOSPITAL_CONFIG.address.formatted[locale]}</span>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <NavigationAction
                  routeKey="about"
                  href="/about"
                  label={
                    locale === 'te' ? 'ఎలైట్ హాస్పిటల్ గురించి' : 'About Elite Hospital'
                  }
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
                >
                  <span>
                    {locale === 'te' ? 'ఎలైట్ హాస్పిటల్ గురించి' : 'About Elite Hospital'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </NavigationAction>

                <a
                  href={HOSPITAL_CONFIG.contact.telHref}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
                >
                  <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                  <span>
                    {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                  </span>
                </a>
              </div>
            </div>
          }
          media={
            aboutAsset ? (
              <MedicalImage
                asset={aboutAsset}
                locale={locale}
                sizes="(max-width: 1024px) 100vw, 52vw"
              />
            ) : null
          }
        />
      </Container>
    </section>
  );
}
