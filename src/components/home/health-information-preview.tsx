'use client';

import { ArrowRight, BookOpen } from 'lucide-react';
import {
  APPROVED_HEALTH_ARTICLES,
  HOMEPAGE_COPY,
  HOMEPAGE_PATIENT_VISIT_TIPS,
} from '@/content/homepage';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Section 13: Health information and patient visit guidance.
 * Publishes clinician-authored articles only when verified; otherwise provides
 * non-diagnostic practical visit preparation guidance.
 */
export function HealthInformationPreview() {
  const { locale } = useLanguage();
  const isTelugu = locale === 'te';
  const hasApprovedArticles = APPROVED_HEALTH_ARTICLES.length > 0;

  return (
    <section
      id="health-information"
      aria-labelledby="health-info-heading"
      className="border-b border-border-hairline bg-ivory-elevated py-8 sm:py-12 lg:py-16"
    >
      <Container>
        <SectionHeading
          headingId="health-info-heading"
          eyebrow={HOMEPAGE_COPY.healthInfo.eyebrow[locale]}
          title={HOMEPAGE_COPY.healthInfo.heading[locale]}
          subtitle={HOMEPAGE_COPY.healthInfo.subtitle[locale]}
          actions={
            <NavigationAction
              routeKey={hasApprovedArticles ? 'healthLibrary' : 'patientGuide'}
              href={hasApprovedArticles ? '/health-library' : '/patient-guide'}
              label={
                hasApprovedArticles
                  ? isTelugu
                    ? 'ఆరోగ్య విజ్ఞాన విభాగం'
                    : 'Health Library'
                  : isTelugu
                    ? 'రోగుల మార్గదర్శి'
                    : 'Patient Guide'
              }
              className="inline-flex min-h-[44px] items-center gap-2 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline"
            >
              <span>
                {hasApprovedArticles
                  ? isTelugu
                    ? 'ఆరోగ్య విజ్ఞాన విభాగం'
                    : 'Health Library'
                  : isTelugu
                    ? 'రోగుల మార్గదర్శి'
                    : 'Patient Guide'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </NavigationAction>
          }
        />

        {hasApprovedArticles ? (
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {APPROVED_HEALTH_ARTICLES.map((article) => (
              <article
                key={article.slug}
                className="border-t-2 border-emerald-brand/25 bg-clinical-white p-6"
              >
                <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                  {article.title[locale]}
                </h3>
                <p className="mt-2 text-body-sm text-ink-secondary">
                  {article.summary[locale]}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <ol className="mt-10 divide-y divide-border-hairline border-y border-border-hairline bg-clinical-white px-6 sm:px-8">
            {HOMEPAGE_PATIENT_VISIT_TIPS.map((tip, index) => (
              <li
                key={tip.id}
                className="flex flex-col gap-2 py-6 sm:flex-row sm:items-start sm:gap-6"
              >
                <span className="inline-flex items-center gap-2 text-caption font-semibold text-gold-ink sm:w-16 sm:shrink-0 sm:pt-1">
                  <BookOpen className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                  <span>{(index + 1).toString().padStart(2, '0')}</span>
                </span>
                <div>
                  <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                    {tip.title[locale]}
                  </h3>
                  <p className="mt-1.5 max-w-reading text-body-sm text-ink-secondary">
                    {tip.detail[locale]}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}

        {!hasApprovedArticles && (
          <div className="mt-5 flex justify-end">
            <NavigationAction
              routeKey="healthLibrary"
              href="/health-library"
              label={isTelugu ? 'ఆరోగ్య విజ్ఞాన విభాగం చూడండి' : 'Visit Health Library'}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-caption font-semibold text-emerald-brand underline-offset-4 hover:underline"
            >
              <span>
                {isTelugu ? 'ఆరోగ్య విజ్ఞాన విభాగం చూడండి' : 'Visit Health Library'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </NavigationAction>
          </div>
        )}
      </Container>
    </section>
  );
}
