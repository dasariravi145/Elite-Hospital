'use client';

import { ArrowRight, Phone, UserSearch } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_COPY } from '@/content/homepage';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { useLanguage } from '@/hooks/use-language';
import { listPublishedConsultants } from '@/services/consultant-service';
import type { ConsultantPublicDTO } from '@/types/consultants';
import { ConsultantDirectoryCard } from '@/components/doctors/consultant-directory-card';
import { NavigationAction } from '@/components/layout/navigation-action';
import { SpecialityIcon } from '@/components/medical/speciality-icon';
import { Container } from '@/components/ui/container';
import { ClinicalInfoFrame } from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Section 07: Consultant discovery section.
 * Displays verified consultant profiles from the central repository only when approved
 * and published records exist. Otherwise renders reception enquiry guidance without
 * inventing doctor names or rosters.
 */
export interface ConsultantDiscoverySectionProps {
  readonly consultants?: ReadonlyArray<ConsultantPublicDTO>;
}

export function ConsultantDiscoverySection({
  consultants,
}: ConsultantDiscoverySectionProps = {}) {
  const { locale, dict } = useLanguage();
  const visibleConsultants = consultants ?? listPublishedConsultants();

  return (
    <section
      id="consultants-discovery"
      aria-labelledby="consultants-heading"
      className="border-b border-border-hairline bg-clinical-white py-8 sm:py-12 lg:py-16"
    >
      <Container>
        <SectionHeading
          headingId="consultants-heading"
          eyebrow={HOMEPAGE_COPY.consultants.eyebrow[locale]}
          title={HOMEPAGE_COPY.consultants.heading[locale]}
          subtitle={HOMEPAGE_COPY.consultants.subtitle[locale]}
          actions={
            <NavigationAction
              routeKey="doctors"
              href="/doctors"
              label={dict.common.findDoctor}
              className="inline-flex min-h-[44px] items-center gap-2 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline"
            >
              <span>{dict.common.findDoctor}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </NavigationAction>
          }
        />

        {visibleConsultants.length > 0 ? (
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleConsultants.map((consultant) => (
              <ConsultantDirectoryCard
                key={consultant.id}
                consultant={consultant}
                locale={locale}
              />
            ))}
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <ClinicalInfoFrame
                eyebrow={
                  locale === 'te'
                    ? 'విభాగాల వారీగా సంప్రదింపు'
                    : 'DEPARTMENT CONSULTATION ENQUIRY'
                }
                title={HOMEPAGE_COPY.consultants.unverifiedNoticeTitle[locale]}
                tone="ivory"
              >
                <p className="text-body-sm text-ink-secondary">
                  {HOMEPAGE_COPY.consultants.unverifiedNoticeBody[locale]}
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
                  >
                    <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>
                      {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                    </span>
                  </a>

                  <NavigationAction
                    routeKey="doctors"
                    href="/doctors"
                    label={dict.common.findDoctor}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <UserSearch className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                    <span>{dict.common.findDoctor}</span>
                  </NavigationAction>
                </div>
              </ClinicalInfoFrame>
            </div>

            <div className="lg:col-span-7">
              <p className="mb-3 text-caption font-semibold uppercase tracking-[0.1em] text-ink-muted">
                {locale === 'te'
                  ? 'వైద్య విభాగాన్ని ఎంచుకొని విచారించండి'
                  : 'Enquire by Medical Speciality'}
              </p>
              <ul className="grid grid-cols-1 gap-x-6 border-y border-border-hairline sm:grid-cols-2">
                {SPECIALITIES_REGISTRY.map((speciality) => (
                  <li
                    key={speciality.slug}
                    className="border-b border-border-hairline/70 last:border-b-0"
                  >
                    <NavigationAction
                      routeKey="specialityDetail"
                      href={`/specialities/${speciality.slug}`}
                      label={speciality.name[locale]}
                      className="group flex min-h-[54px] w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                    >
                      <span className="flex items-center gap-3">
                        <SpecialityIcon
                          slug={speciality.slug}
                          className="h-4 w-4 text-emerald-brand"
                        />
                        <span className="font-heading text-body-sm font-semibold text-navy-brand group-hover:text-emerald-brand">
                          {speciality.name[locale]}
                        </span>
                      </span>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-ink-muted group-hover:text-emerald-brand"
                        aria-hidden="true"
                      />
                    </NavigationAction>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Container>
    </section>
  );
}
