'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Clock, FileCheck2, Phone, ShieldAlert } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  DRAFT_HEALTH_LIBRARY_TOPICS,
  HEALTH_ARTICLE_CATEGORIES,
  searchApprovedHealthArticles,
} from '@/content/health-library';
import { useLanguage } from '@/hooks/use-language';
import type {
  HealthArticlePublicDTO,
  HealthArticleTopicCategory,
} from '@/types/public-pages';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { EditorialReveal } from '@/components/shared/motion-primitives';
import { VerificationBadge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { FilterControls, SearchField } from '@/components/ui/filter-controls';
import { SectionHeading } from '@/components/ui/section-heading';

export interface HealthLibraryPageViewProps {
  approvedArticles: ReadonlyArray<HealthArticlePublicDTO>;
}

export function HealthLibraryPageView({
  approvedArticles,
}: HealthLibraryPageViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    HealthArticleTopicCategory | 'all'
  >('all');

  const filteredArticles = searchApprovedHealthArticles(
    approvedArticles,
    query,
    selectedCategory,
  );

  const categoryOptions = [
    {
      value: 'all',
      label: isTelugu ? 'అన్ని అంశాలు' : 'All Topics',
      count: approvedArticles.length,
    },
    ...HEALTH_ARTICLE_CATEGORIES.map((category) => ({
      value: category.slug,
      label: category.label[locale],
      count: approvedArticles.filter((a) => a.topicCategory === category.slug)
        .length,
    })),
  ];

  const categoryLabelMap = new Map(
    HEALTH_ARTICLE_CATEGORIES.map((item) => [item.slug, item.label[locale]]),
  );

  return (
    <>
      <section
        aria-labelledby="health-library-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.publicPages.healthLibrary,
                href: '/health-library',
                isImplemented: true,
              },
            ]}
          />

          <div className="max-w-reading">
            <EditorialReveal>
              <div className="flex flex-col gap-5">
                <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
                  <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                  <span>{isTelugu ? 'ఆరోగ్య విజ్ఞాన విభాగం' : 'HEALTH LIBRARY'}</span>
                </div>

                <h1
                  id="health-library-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu
                    ? 'మీ తదుపరి ఆసుపత్రి సందర్శన కోసం సమాచారం.'
                    : 'Information for your next hospital visit.'}
                </h1>

                <p className="text-body-lg text-ink-secondary">
                  {isTelugu
                    ? 'వైద్య నిపుణులచే సమీక్షించబడిన మరియు ఆసుపత్రి యాజమాన్యం ఆమోదించిన ఆరోగ్య అవగాహన వ్యాసాలు మాత్రమే ఈ విభాగంలో ప్రచురించబడతాయి.'
                    : 'Only health awareness articles authored and formally reviewed by qualified clinicians are published in this library. Educational guides never diagnose conditions or replace an in-person consultation.'}
                </p>

                <div className="flex flex-wrap gap-3 pt-1">
                  <Link
                    href="/patient-guide"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                  >
                    <span>{dict.publicPages.patientGuide}</span>
                    <ArrowRight className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/specialities"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <span>{dict.doctors.medicalSpeciality}</span>
                  </Link>
                  <Link
                    href="/treatments"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <span>{dict.treatments.directoryTitle}</span>
                  </Link>
                </div>
              </div>
            </EditorialReveal>
          </div>
        </Container>
      </section>

      <EditorialSection surface="white">
        <div className="space-y-8">
          <SectionHeading
            headingId="articles-directory-heading"
            eyebrow={isTelugu ? 'ప్రచురణ విధానం' : 'Editorial Publication Standard'}
            title={
              approvedArticles.length > 0
                ? isTelugu
                  ? 'వైద్యపరంగా సమీక్షించిన ఆరోగ్య వ్యాసాలు'
                  : 'Clinically reviewed patient information'
                : isTelugu
                  ? 'ఆరోగ్య వ్యాసాలు క్లినికల్ సమీక్షలో ఉన్నాయి'
                  : 'Health articles awaiting clinician review'
            }
          />

          <div
            role="note"
            className="flex items-start gap-3 rounded-panel border border-border-hairline bg-sage-brand/35 p-5"
          >
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand"
              aria-hidden="true"
            />
            <p className="text-body-sm text-ink-secondary">
              {isTelugu
                ? 'ఆరోగ్య విజ్ఞాన వ్యాసాలు సాధారణ అవగాహన కోసం మాత్రమే. అత్యవసర లక్షణాలు ఉంటే దయచేసి 112 కు కాల్ చేయండి లేదా వెంటనే ఆసుపత్రిని సందర్శించండి.'
                : 'Health library content supports general patient understanding and never substitutes for individual diagnosis. For urgent medical distress, call 112 immediately or attend urgent hospital care.'}
            </p>
          </div>

          {approvedArticles.length > 0 ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 rounded-panel border border-border-hairline bg-ivory-brand p-5 lg:grid-cols-12 lg:items-end">
                <div className="lg:col-span-5">
                  <SearchField
                    label={isTelugu ? 'వ్యాసాలను శోధించండి' : 'Search Health Articles'}
                    value={query}
                    onChange={setQuery}
                    placeholder={
                      isTelugu
                        ? 'అంశం లేదా శీర్షిక ద్వారా శోధించండి...'
                        : 'Search by topic or keyword...'
                    }
                  />
                </div>
                <div className="lg:col-span-7">
                  <FilterControls
                    label={isTelugu ? 'వ్యాస విభాగాలు' : 'Filter by category'}
                    options={categoryOptions}
                    selectedValue={selectedCategory}
                    onChange={(value) =>
                      setSelectedCategory(value as HealthArticleTopicCategory | 'all')
                    }
                  />
                </div>
              </div>

              <p aria-live="polite" className="text-body-sm font-medium text-ink-secondary">
                {isTelugu
                  ? `${filteredArticles.length} వ్యాసాలు కనిపించాయి`
                  : `${filteredArticles.length} approved articles shown`}
              </p>

              {filteredArticles.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {filteredArticles.map((article) => (
                    <article
                      key={article.id}
                      className="flex flex-col justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-6"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-ink-muted">
                          <span className="font-semibold uppercase tracking-wider text-gold-ink">
                            {categoryLabelMap.get(article.topicCategory) ??
                              article.topicCategory}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {`${article.estimatedReadingMinutes} ${isTelugu ? 'నిమిషాలు' : 'min read'}`}
                            </span>
                          </span>
                        </div>

                        <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                          <Link
                            href={`/health-library/${article.slug}`}
                            className="hover:text-emerald-brand hover:underline"
                          >
                            {article.title[locale]}
                          </Link>
                        </h3>

                        <p className="text-body-sm text-ink-secondary">
                          {article.shortDescription[locale]}
                        </p>
                      </div>

                      <div className="space-y-2 border-t border-border-hairline pt-4 text-caption text-ink-muted">
                        {article.authorDisplayName && (
                          <p>
                            {isTelugu ? 'రచయిత: ' : 'Authored by: '}
                            <span className="font-medium text-navy-brand">
                              {article.authorDisplayName}
                            </span>
                          </p>
                        )}
                        {article.medicalReviewerPublicName && (
                          <p className="inline-flex items-center gap-1.5">
                            <FileCheck2
                              className="h-3.5 w-3.5 text-emerald-brand"
                              aria-hidden="true"
                            />
                            <span>
                              {isTelugu ? 'వైద్య సమీక్ష: ' : 'Clinically reviewed: '}
                              {article.medicalReviewerPublicName}
                            </span>
                          </p>
                        )}
                        <div className="pt-1">
                          <Link
                            href={`/health-library/${article.slug}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
                          >
                            <span>{isTelugu ? 'వ్యాసం చదవండి' : 'Read guide'}</span>
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <ClinicalInfoFrame tone="ivory">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-body-sm text-ink-secondary">
                      {isTelugu
                        ? 'మీ శోధనకు సరిపోయే ప్రచురించబడిన వ్యాసాలు లేవు.'
                        : 'No published articles match your current filter.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setSelectedCategory('all');
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand"
                    >
                      {isTelugu ? 'ఫిల్టర్‌లను క్లియర్ చేయండి' : 'Clear filters'}
                    </button>
                  </div>
                </ClinicalInfoFrame>
              )}
            </div>
          ) : (
            <div className="space-y-8">
              <ClinicalInfoFrame
                eyebrow={isTelugu ? 'ప్రచురణ స్థితి' : 'Editorial Publication Governance'}
                title={
                  isTelugu
                    ? 'వైద్యులచే సమీక్షించబడిన కథనాలు ఇంకా ప్రచురించబడలేదు'
                    : 'No clinician-reviewed articles are currently published'
                }
                tone="ivory"
              >
                <div className="space-y-4 text-body-sm text-ink-secondary">
                  <p>
                    {isTelugu
                      ? 'ప్రతి ఆరోగ్య కథనం ప్రచురణకు ముందు వైద్య నిపుణులచే సమీక్షించబడుతుంది. ఈలోగా, మీరు రోగుల మార్గదర్శి, ప్రత్యేక విభాగాలు మరియు చికిత్సా సమాచార పేజీలను చూడవచ్చు.'
                      : 'Health Library articles are released only after formal editorial review and clinical sign-off by a qualified clinician. Meanwhile, practical visit guidance is available across our Patient Guide, Specialities, Treatments, and FAQs.'}
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <Link
                      href="/patient-guide"
                      className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-emerald-brand hover:underline"
                    >
                      <span>{dict.publicPages.patientGuide}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/faq"
                      className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-emerald-brand hover:underline"
                    >
                      <span>{dict.publicPages.faq}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/contact"
                      className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-emerald-brand hover:underline"
                    >
                      <span>{dict.publicPages.contact}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </ClinicalInfoFrame>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                    {isTelugu
                      ? 'సమీక్షలో ఉన్న ప్రణాళికాబద్ధమైన విషయాలు (ప్రచురించబడలేదు)'
                      : 'Planned Editorial Topics (Draft Backlog — Not Yet Published)'}
                  </h3>
                  <VerificationBadge
                    status="provisional"
                    provisionalLabel={isTelugu ? 'సమీక్ష పెండింగ్' : 'Pending Clinical Review'}
                    verifiedLabel={dict.common.verifiedBadge}
                  />
                </div>

                <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {DRAFT_HEALTH_LIBRARY_TOPICS.map((topic) => (
                    <li
                      key={topic.slug}
                      className="flex items-start gap-3 rounded-panel border border-border-hairline bg-clinical-white p-5"
                    >
                      <BookOpen
                        className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink"
                        aria-hidden="true"
                      />
                      <div className="space-y-1">
                        <p className="text-caption font-semibold uppercase tracking-wider text-ink-muted">
                          {categoryLabelMap.get(topic.topicCategory) ?? topic.topicCategory}
                        </p>
                        <p className="text-body-sm font-medium text-navy-brand">
                          {topic.title[locale]}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </EditorialSection>

      <EditorialSection surface="ivory" withTopDivider>
        <SignatureEditorialLine />
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <SectionHeading
              headingId="health-library-support-heading"
              eyebrow={isTelugu ? 'వ్యక్తిగత వైద్య సలహా' : 'Speak With The Hospital'}
              title={
                isTelugu
                  ? 'వైద్య ప్రశ్నల కోసం రిసెప్షన్‌ను సంప్రదించండి'
                  : 'Discuss specific concerns during a consultation'
              }
              subtitle={
                isTelugu
                  ? 'మీ ఆరోగ్య పరిస్థితికి సంబంధించిన వివరాల కోసం రిసెప్షన్ నంబర్‌కు కాల్ చేసి సరైన వైద్య విభాగాన్ని తెలుసుకోండి.'
                  : 'Website health topics cannot assess individual symptoms. Call reception to arrange an in-person consultation with the relevant department.'
              }
            />
            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
            >
              <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
              <span>
                {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
              </span>
            </a>
          </div>
          <div className="lg:col-span-6">
            <HospitalContactPanel locale={locale} />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
