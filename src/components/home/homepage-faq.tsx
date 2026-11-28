'use client';

import { ArrowRight, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_COPY, HOMEPAGE_FAQS } from '@/content/homepage';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import { EditorialAccordion } from '@/components/ui/accordion';
import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Section 14: Accessible two-column FAQ section answering common patient questions
 * strictly from verified/supplied Elite Hospital information.
 */
export function HomepageFAQ() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  return (
    <section
      id="homepage-faq"
      aria-labelledby="faq-heading"
      className="border-b border-border-hairline bg-clinical-white py-8 sm:py-12 lg:py-16"
    >
      <Container>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-14">
          <div className="lg:col-span-5">
            <SectionHeading
              headingId="faq-heading"
              eyebrow={HOMEPAGE_COPY.faq.eyebrow[locale]}
              title={HOMEPAGE_COPY.faq.heading[locale]}
              subtitle={HOMEPAGE_COPY.faq.subtitle[locale]}
            />

            <div className="mt-7 flex flex-wrap items-center gap-3">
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
                routeKey="faq"
                href="/faq"
                label={isTelugu ? 'అన్ని ప్రశ్నలు' : 'All FAQs'}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-editorial border border-border-hairline px-4 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
              >
                <span>{isTelugu ? 'అన్ని ప్రశ్నలు' : 'All FAQs'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </NavigationAction>
            </div>
          </div>

          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={['faq-location']}
              items={HOMEPAGE_FAQS.map((item) => ({
                id: item.id,
                title: item.question[locale],
                content: item.answer[locale],
              }))}
            />
          </div>
        </div>
      </Container>
    </section>
  );
}
