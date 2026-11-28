'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { FAQ_CATEGORIES } from '@/content/faqs';
import { searchAndFilterFaqs } from '@/features/faqs/faq-search';
import { useLanguage } from '@/hooks/use-language';
import type { CentralFaqRecord, FaqCategorySlug } from '@/types/public-pages';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { EditorialReveal } from '@/components/shared/motion-primitives';
import { EditorialAccordion } from '@/components/ui/accordion';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { FilterControls, SearchField } from '@/components/ui/filter-controls';
import { SectionHeading } from '@/components/ui/section-heading';

export interface FaqPageViewProps {
  faqs: ReadonlyArray<CentralFaqRecord>;
}

export function FaqPageView({ faqs }: FaqPageViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FaqCategorySlug | 'all'>('all');

  const filteredFaqs = searchAndFilterFaqs(faqs, query, selectedCategory);

  const filterOptions = [
    {
      value: 'all',
      label: isTelugu ? 'అన్ని విభాగాలు' : 'All Categories',
      count: faqs.length,
    },
    ...FAQ_CATEGORIES.map((cat) => ({
      value: cat.slug,
      label: cat.label[locale],
      count: faqs.filter((item) => item.category === cat.slug).length,
    })),
  ];

  const accordionItems = filteredFaqs.map((faq) => ({
    id: faq.id,
    title: faq.question[locale],
    content: (
      <div className="space-y-3">
        <p className="text-body-sm leading-relaxed text-ink-secondary">{faq.answer[locale]}</p>
        <Link
          href={faq.relatedPagePath}
          className="inline-flex items-center gap-1 text-caption font-semibold text-emerald-brand hover:underline"
        >
          <span>{isTelugu ? 'సంబంధిత పేజీని చూడండి' : 'View related hospital page'}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    ),
  }));

  return (
    <>
      <section
        aria-labelledby="faq-page-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.publicPages.faq,
                href: '/faq',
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
                    {isTelugu ? 'తరచుగా అడిగే ప్రశ్నలు' : 'FREQUENTLY ASKED QUESTIONS'}
                  </span>
                </div>

                <h1
                  id="faq-page-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu
                    ? 'మీ ఆసుపత్రి సందేహాలకు సమాధానాలు.'
                    : 'Answers to your hospital questions.'}
                </h1>

                <p className="text-body-lg text-ink-secondary">
                  {isTelugu
                    ? 'ఆసుపత్రి చిరునామా, ఓపీడీ వేళలు, వైద్య సంప్రదింపులు, అడ్మిషన్, బీమా మరియు వెబ్‌సైట్ గోప్యతకు సంబంధించిన సమాచారాన్ని ఇక్కడ శోధించవచ్చు.'
                    : 'Search and browse practical answers across consultations, timings, admission guidance, insurance, health checkups, and privacy.'}
                </p>
              </div>
            </EditorialReveal>
          </div>
        </Container>
      </section>

      <EditorialSection surface="white">
        <div className="space-y-8">
          <SectionHeading
            headingId="faq-directory-heading"
            eyebrow={isTelugu ? 'సందేహాల శోధన' : 'Browse By Topic'}
            title={
              isTelugu
                ? 'ప్రశ్నలు మరియు వర్గ వారీగా వడపోత'
                : 'Search questions and filter by category'
            }
          />

          <div className="space-y-5 rounded-panel border border-border-hairline bg-ivory-brand p-5 sm:p-6">
            <SearchField
              label={isTelugu ? 'ప్రశ్నలను శోధించండి' : 'Search Hospital FAQs'}
              value={query}
              onChange={setQuery}
              placeholder={
                isTelugu
                  ? 'ఉదా: ఓపీడీ, అడ్మిషన్, ఆధార్, చిరునామా...'
                  : 'e.g. timings, insurance, location, appointment...'
              }
            />

            <FilterControls
              label={isTelugu ? 'ప్రశ్న వర్గాలు' : 'FAQ categories'}
              options={filterOptions}
              selectedValue={selectedCategory}
              onChange={(value) => setSelectedCategory(value as FaqCategorySlug | 'all')}
            />
          </div>

          <p aria-live="polite" className="text-body-sm font-medium text-ink-secondary">
            {isTelugu
              ? `${filteredFaqs.length} ప్రశ్నలు కనిపించాయి`
              : `${filteredFaqs.length} questions found`}
          </p>

          {accordionItems.length > 0 ? (
            <EditorialAccordion items={accordionItems} allowMultiple />
          ) : (
            <ClinicalInfoFrame tone="ivory">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-body-sm text-ink-secondary">
                  {isTelugu
                    ? 'మీ శోధనకు సరిపోయే ప్రశ్నలు కనుగొనబడలేదు. దయచేసి మరొక పదంతో ప్రయత్నించండి లేదా రిసెప్షన్‌కు కాల్ చేయండి.'
                    : 'No matching hospital FAQs were found for your search terms. Try a broader term or call hospital reception.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSelectedCategory('all');
                  }}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand"
                >
                  {isTelugu ? 'శోధనను క్లియర్ చేయండి' : 'Clear search'}
                </button>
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
              headingId="faq-reception-heading"
              eyebrow={isTelugu ? 'మరింత సహాయం' : 'Direct Assistance'}
              title={
                isTelugu
                  ? 'మీ ప్రశ్నకు సమాధానం దొరకలేదా?'
                  : 'Still have a question for Elite Hospital?'
              }
              subtitle={
                isTelugu
                  ? 'నేరుగా రిసెప్షన్ నంబర్‌కు కాల్ చేసి సమాచారం పొందండి.'
                  : 'Speak directly with our reception desk for hospital guidance, OPD schedules, or department enquiries.'}
            />
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={HOSPITAL_CONFIG.contact.telHref}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
              >
                <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                <span>
                  {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                </span>
              </a>
              <Link
                href="/appointments/status"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
              >
                <span>{isTelugu ? 'అపాయింట్మెంట్ స్థితి' : 'Track Appointment'}</span>
                <ArrowRight className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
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
