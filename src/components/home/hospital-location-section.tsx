'use client';

import { ArrowRight, Clock, MapPin, Navigation, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_COPY } from '@/content/homepage';
import { getImageAssetById } from '@/content/images';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { MedicalImage } from '@/components/medical/medical-image';
import { VerificationBadge } from '@/components/ui/badge';
import { Container } from '@/components/ui/container';
import { ClinicalInfoFrame } from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Section 15: Hospital location, Plus Code, directions link, and reception contact.
 * Avoids inventing coordinates or auto-loading heavy third-party map embeds.
 */
export function HospitalLocationSection() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const signageAsset = getImageAssetById('img-hospital-signage');

  return (
    <section
      id="hospital-location"
      aria-labelledby="location-heading"
      className="border-b border-border-hairline bg-ivory-brand py-8 sm:py-12 lg:py-16"
    >
      <Container>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-14">
          <div className="lg:col-span-6">
            <SectionHeading
              headingId="location-heading"
              eyebrow={HOMEPAGE_COPY.location.eyebrow[locale]}
              title={HOMEPAGE_COPY.location.heading[locale]}
            />

            <ClinicalInfoFrame tone="white" className="mt-7">
              <div className="space-y-4">
                <VerificationBadge
                  status={HOSPITAL_CONFIG.address.verification.verificationStatus}
                  provisionalLabel={dict.common.provisionalBadge}
                  verifiedLabel={dict.common.verifiedBadge}
                />

                <div className="flex items-start gap-3">
                  <MapPin
                    className="mt-1 h-5 w-5 shrink-0 text-emerald-brand"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-heading text-body font-semibold text-navy-brand">
                      {isTelugu
                        ? HOSPITAL_CONFIG.teluguName
                        : HOSPITAL_CONFIG.brandName}
                    </p>
                    <p className="mt-1 text-body-sm text-ink-secondary">
                      {HOSPITAL_CONFIG.address.formatted[locale]}
                    </p>
                    {HOSPITAL_CONFIG.address.plusCodeVerified &&
                      HOSPITAL_CONFIG.address.plusCode && (
                        <p className="mt-1 text-caption font-medium text-ink-muted">
                          Plus Code: {HOSPITAL_CONFIG.address.plusCode}
                        </p>
                      )}
                  </div>
                </div>

                <div className="flex items-start gap-3 border-t border-border-hairline pt-4">
                  <Clock
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand"
                    aria-hidden="true"
                  />
                  <div className="text-body-sm text-ink-secondary">
                    <p className="font-semibold text-navy-brand">
                      {HOSPITAL_CONFIG.opdSchedule.operatingDays[locale]}
                    </p>
                    <p className="mt-0.5">
                      {HOSPITAL_CONFIG.opdSchedule.verification.verificationStatus ===
                      'verified'
                        ? HOSPITAL_CONFIG.opdSchedule.sessions
                            .map((s) => `${s.label[locale]}: ${s.displayRange[locale]}`)
                            .join(' · ')
                        : isTelugu
                          ? 'సంప్రదింపు వేళల కోసం 077998 10077 లో రిసెప్షన్‌లో నిర్ధారించుకోండి.'
                          : `Please confirm current consultation timings with reception on ${HOSPITAL_CONFIG.contact.primaryDisplay}.`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-border-hairline pt-4">
                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
                  >
                    <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>
                      {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                    </span>
                  </a>

                  <a
                    href={HOSPITAL_CONFIG.address.directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-4 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <Navigation className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                    <span>{dict.common.getDirections}</span>
                  </a>

                  <NavigationAction
                    routeKey="contact"
                    href="/contact"
                    label={isTelugu ? 'రిసెప్షన్ సంప్రదింపు' : 'Contact Reception'}
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
                  >
                    <span>
                      {isTelugu ? 'రిసెప్షన్ సంప్రదింపు' : 'Contact Reception'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </NavigationAction>
                </div>
              </div>
            </ClinicalInfoFrame>
          </div>

          <div className="lg:col-span-6">
            {signageAsset && (
              <MedicalImage
                asset={signageAsset}
                locale={locale}
                sizes="(max-width: 1024px) 100vw, 48vw"
              />
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
