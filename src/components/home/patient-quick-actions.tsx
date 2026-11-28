'use client';

import { ArrowRight, Calendar, Compass, Phone, UserSearch } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_COPY } from '@/content/homepage';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { MedicalIconWrapper } from '@/components/medical/medical-icon-wrapper';
import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Section 04: Editorial patient quick-action navigation pathways.
 */
export function PatientQuickActions() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  return (
    <section
      aria-labelledby="quick-actions-heading"
      className="border-b border-border-hairline bg-ivory-elevated py-12 sm:py-16"
    >
      <Container>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-4">
            <SectionHeading
              headingId="quick-actions-heading"
              eyebrow={isTelugu ? 'రోగుల సహాయం' : 'PATIENT PATHWAYS'}
              title={HOMEPAGE_COPY.quickActions.heading[locale]}
              subtitle={HOMEPAGE_COPY.quickActions.subtitle[locale]}
            />
          </div>

          <div className="lg:col-span-8">
            <ul className="divide-y divide-border-hairline border-y border-border-hairline bg-clinical-white px-5 sm:px-7">
              <li>
                <NavigationAction
                  routeKey="appointments"
                  href="/appointments"
                  label={dict.common.bookConsultation}
                  className="group flex min-h-[72px] w-full items-center justify-between gap-4 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                >
                  <span className="flex items-center gap-4">
                    <MedicalIconWrapper tone="sage">
                      <Calendar className="h-5 w-5" />
                    </MedicalIconWrapper>
                    <span>
                      <span className="block font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                        {dict.common.bookConsultation}
                      </span>
                      <span className="block text-body-sm text-ink-secondary">
                        {isTelugu
                          ? 'మీ వైద్య విభాగం మరియు సమయాన్ని ఎంచుకోండి'
                          : 'Select your preferred speciality and OPD session'}
                      </span>
                    </span>
                  </span>
                  <ArrowRight
                    className="h-5 w-5 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-brand"
                    aria-hidden="true"
                  />
                </NavigationAction>
              </li>

              <li>
                <NavigationAction
                  routeKey="doctors"
                  href="/doctors"
                  label={dict.common.findDoctor}
                  className="group flex min-h-[72px] w-full items-center justify-between gap-4 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                >
                  <span className="flex items-center gap-4">
                    <MedicalIconWrapper tone="ivory">
                      <UserSearch className="h-5 w-5" />
                    </MedicalIconWrapper>
                    <span>
                      <span className="block font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                        {dict.common.findDoctor}
                      </span>
                      <span className="block text-body-sm text-ink-secondary">
                        {isTelugu
                          ? 'విభాగం వారీగా సంప్రదింపు వేళలను విచారించండి'
                          : 'Enquire about consultant schedules by department'}
                      </span>
                    </span>
                  </span>
                  <ArrowRight
                    className="h-5 w-5 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-brand"
                    aria-hidden="true"
                  />
                </NavigationAction>
              </li>

              <li>
                <a
                  href="#specialities-care-index"
                  className="group flex min-h-[72px] w-full items-center justify-between gap-4 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                >
                  <span className="flex items-center gap-4">
                    <MedicalIconWrapper tone="sage">
                      <Compass className="h-5 w-5" />
                    </MedicalIconWrapper>
                    <span>
                      <span className="block font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                        {dict.navigation.viewAllSpecialities}
                      </span>
                      <span className="block text-body-sm text-ink-secondary">
                        {isTelugu
                          ? 'జాబితా చేసిన ఎనిమిది వైద్య విభాగాలను చూడండి'
                          : 'Browse the eight medical departments listed at Elite Hospital'}
                      </span>
                    </span>
                  </span>
                  <ArrowRight
                    className="h-5 w-5 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-brand"
                    aria-hidden="true"
                  />
                </a>
              </li>

              <li>
                <a
                  href={HOSPITAL_CONFIG.contact.telHref}
                  className="group flex min-h-[72px] w-full items-center justify-between gap-4 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                >
                  <span className="flex items-center gap-4">
                    <MedicalIconWrapper tone="emerald">
                      <Phone className="h-5 w-5" />
                    </MedicalIconWrapper>
                    <span>
                      <span className="block font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                        {dict.common.speakToTeam} ({HOSPITAL_CONFIG.contact.primaryDisplay})
                      </span>
                      <span className="block text-body-sm text-ink-secondary">
                        {isTelugu
                          ? 'ఓపీడీ వేళలు మరియు అపాయింట్‌మెంట్ సహాయం కోసం రిసెప్షన్‌కు కాల్ చేయండి'
                          : 'Call reception directly for OPD timings and visit assistance'}
                      </span>
                    </span>
                  </span>
                  <ArrowRight
                    className="h-5 w-5 shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-brand"
                    aria-hidden="true"
                  />
                </a>
              </li>
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
