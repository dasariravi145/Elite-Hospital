'use client';

import Link from 'next/link';
import { ArrowRight, Briefcase, MapPin, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { CAREERS_EMPTY_MESSAGE } from '@/content/careers';
import { useLanguage } from '@/hooks/use-language';
import {
  buildJobPostingStructuredData,
  serializeStructuredDataJsonLd,
} from '@/lib/seo/structured-data';
import type { JobVacancyPublicDTO } from '@/types/public-pages';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { EditorialReveal } from '@/components/shared/motion-primitives';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

export interface CareersPageViewProps {
  vacancies: ReadonlyArray<JobVacancyPublicDTO>;
}

export function CareersPageView({ vacancies }: CareersPageViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const jobSchemas = vacancies
    .map((vacancy) => buildJobPostingStructuredData(vacancy))
    .filter((item): item is Record<string, unknown> => item !== null);

  return (
    <>
      {jobSchemas.map((schema, index) => (
        <script
          key={`job-schema-${index}`}
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeStructuredDataJsonLd(schema),
          }}
        />
      ))}

      <section
        aria-labelledby="careers-page-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.publicPages.careers,
                href: '/careers',
                isImplemented: true,
              },
            ]}
          />

          <div className="max-w-reading">
            <EditorialReveal>
              <div className="flex flex-col gap-5">
                <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
                  <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                  <span>
                    {isTelugu ? 'ఎలైట్ హాస్పిటల్ లో ఉద్యోగాలు' : 'CAREERS AT ELITE HOSPITAL'}
                  </span>
                </div>

                <h1
                  id="careers-page-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu
                    ? 'ఎలైట్ హాస్పిటల్‌లో అవకాశాలను తెలుసుకోండి.'
                    : 'Explore opportunities at Elite Hospital.'}
                </h1>

                <p className="text-body-lg text-ink-secondary">
                  {isTelugu
                    ? 'ఎలైట్ హాస్పిటల్ తిరుపతిలో నర్సింగ్, పారామెడికల్, అడ్మినిస్ట్రేషన్ మరియు వైద్య విభాగాలకు సంబంధించిన ఉద్యోగ నియామక వివరాలను ఆసుపత్రి ద్వారా నేరుగా ధృవీకరించుకోవచ్చు.'
                    : 'Published hospital recruitment openings at Elite Hospital, Tirupati appear below when formally confirmed by hospital management.'}
                </p>
              </div>
            </EditorialReveal>
          </div>
        </Container>
      </section>

      <EditorialSection surface="white">
        <div className="space-y-8">
          <SectionHeading
            headingId="open-positions-heading"
            eyebrow={isTelugu ? 'ఉద్యోగ నియామకాలు' : 'Current Openings'}
            title={
              vacancies.length > 0
                ? isTelugu
                  ? 'ప్రస్తుత ఆసుపత్రి ఉద్యోగ అవకాశాలు'
                  : 'Verified open positions'
                : isTelugu
                  ? 'ప్రస్తుత ఉద్యోగ ఖాళీల సమాచారం'
                  : 'Vacancy information'
            }
          />

          {vacancies.length > 0 ? (
            <div className="space-y-6">
              {vacancies.map((vacancy) => (
                <article
                  key={vacancy.id}
                  className="rounded-panel border border-border-hairline bg-ivory-brand p-6 sm:p-8"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <p className="text-caption font-semibold uppercase tracking-wider text-gold-ink">
                        {vacancy.department[locale]}
                      </p>
                      <h3 className="font-heading text-heading-sm font-semibold text-navy-brand">
                        {vacancy.title[locale]}
                      </h3>
                      <p className="inline-flex items-center gap-1.5 text-caption text-ink-muted">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{vacancy.location[locale]}</span>
                      </p>
                    </div>
                    <span className="inline-flex items-center rounded-pill border border-emerald-brand/30 bg-emerald-brand/10 px-3 py-1 text-caption font-semibold text-emerald-brand">
                      {vacancy.employmentType.replace('_', ' ')}
                    </span>
                  </div>

                  <p className="mt-4 text-body-sm text-ink-secondary">
                    {vacancy.description[locale]}
                  </p>

                  {vacancy.qualificationRequirements.length > 0 && (
                    <ul className="mt-4 list-disc space-y-1 pl-5 text-body-sm text-ink-secondary">
                      {vacancy.qualificationRequirements.map((req, index) => (
                        <li key={index}>{req[locale]}</li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-5 border-t border-border-hairline pt-4 text-body-sm text-navy-brand">
                    <p className="font-semibold">
                      {isTelugu ? 'దరఖాస్తు విధానం:' : 'Application Guidance:'}
                    </p>
                    <p className="mt-1 text-ink-secondary">
                      {vacancy.applicationInstructions[locale]}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <ClinicalInfoFrame tone="ivory">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <Briefcase
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand"
                    aria-hidden="true"
                  />
                  <div className="space-y-2">
                    <p className="max-w-reading text-body-md font-medium text-navy-brand">
                      {CAREERS_EMPTY_MESSAGE[locale]}
                    </p>
                    <p className="text-body-sm text-ink-secondary">
                      {isTelugu
                        ? `నియామక విచారణల కోసం దయచేసి ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద ఆసుపత్రి రిసెప్షన్‌ను సంప్రదించండి.`
                        : `Call reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} for direct recruitment enquiries.`}
                    </p>
                  </div>
                </div>

                <a
                  href={HOSPITAL_CONFIG.contact.telHref}
                  className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                >
                  <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                  <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
                </a>
              </div>
            </ClinicalInfoFrame>
          )}
        </div>
      </EditorialSection>

      <EditorialSection surface="ivory" withTopDivider>
        <SignatureEditorialLine />
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <SectionHeading
              headingId="careers-contact-heading"
              eyebrow={isTelugu ? 'ఆసుపత్రి గురించి' : 'Hospital Overview'}
              title={
                isTelugu
                  ? 'ఎలైట్ హాస్పిటల్ మరియు వైద్య విభాగాల గురించి తెలుసుకోండి'
                  : 'Learn about Elite Hospital, Tirupati'
              }
            />
            <div className="flex flex-wrap gap-3">
              <Link
                href="/about"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
              >
                <span>{isTelugu ? 'ఎలైట్ హాస్పిటల్ గురించి' : 'About Elite Hospital'}</span>
                <ArrowRight className="h-4 w-4 text-gold-brand" aria-hidden="true" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
              >
                <span>{dict.publicPages.contact}</span>
              </Link>
            </div>
          </div>
          <div className="lg:col-span-6">
            <HospitalContactPanel locale={locale} />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
