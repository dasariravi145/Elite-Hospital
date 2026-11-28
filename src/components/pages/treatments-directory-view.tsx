'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Phone, Search, Stethoscope } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById } from '@/content/images';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import {
  SHARED_TREATMENT_DIRECTORY_FAQS,
  TREATMENT_CATEGORIES,
  TREATMENT_MEDICAL_SAFETY_NOTICE,
} from '@/content/treatment-details';
import { filterTreatments } from '@/features/treatments/treatment-search';
import { useLanguage } from '@/hooks/use-language';
import { cn } from '@/lib/cn';
import type { TreatmentCategorySlug, TreatmentPublicDTO } from '@/types/treatments';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { MedicalImage } from '@/components/medical/medical-image';
import { SpecialityIcon } from '@/components/medical/speciality-icon';
import { EditorialReveal, ImageReveal } from '@/components/shared/motion-primitives';
import { EditorialAccordion } from '@/components/ui/accordion';
import { VerificationBadge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  ImageLedFeature,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { SearchField } from '@/components/ui/filter-controls';
import { SectionHeading } from '@/components/ui/section-heading';
import { EmptyState } from '@/components/ui/states';

export interface TreatmentsDirectoryViewProps {
  initialTreatments: ReadonlyArray<TreatmentPublicDTO>;
}

export function TreatmentsDirectoryView({
  initialTreatments,
}: TreatmentsDirectoryViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<TreatmentCategorySlug | 'all'>('all');

  const filteredTreatments = useMemo(
    () =>
      filterTreatments(initialTreatments, {
        query: searchQuery,
        categorySlug: selectedCategory,
      }),
    [initialTreatments, searchQuery, selectedCategory],
  );

  const heroAsset = getImageAssetById('img-treatment-joint-care');
  const featuredProcedure =
    initialTreatments.find((item) => item.slug === 'hip-replacement') ??
    initialTreatments[0];
  const featuredAsset = featuredProcedure
    ? getImageAssetById(featuredProcedure.primaryImageAssetId)
    : undefined;

  const resultMessage = isTelugu
    ? `${initialTreatments.length} విధానాలలో ${filteredTreatments.length} చూపబడుతున్నాయి`
    : `Showing ${filteredTreatments.length} of ${initialTreatments.length} listed procedures`;

  const hasActiveFilter = searchQuery.trim().length > 0 || selectedCategory !== 'all';

  return (
    <>
      {/* 01: Asymmetric Editorial Hero */}
      <section
        aria-labelledby="treatments-hero-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.treatments.directoryTitle,
                href: '/treatments',
                isImplemented: true,
              },
            ]}
          />

          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-12">
            <EditorialReveal className="lg:col-span-6">
              <div className="flex flex-col gap-5">
                <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
                  <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                  <span>{dict.treatments.heroEyebrow}</span>
                </div>

                <h1
                  id="treatments-hero-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {dict.treatments.heroHeadline}
                </h1>

                <p className="max-w-reading text-body-lg text-ink-secondary">
                  {isTelugu
                    ? 'ఎలైట్ హాస్పిటల్ లో జాబితా చేయబడిన చికిత్సా విధానాల గురించి సాధారణ సమాచారాన్ని తెలుసుకోండి మరియు సంప్రదింపు అవసరాలు, ప్రస్తుత లభ్యత కోసం ఆసుపత్రి బృందంతో మాట్లాడండి.'
                    : 'Explore the procedures listed for Elite Hospital and speak to the hospital team about consultation requirements, current service availability and the appropriate next steps.'}
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <a
                    href="#treatments-directory-list"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                  >
                    <span>{isTelugu ? 'చికిత్సలను చూడండి' : 'Explore Treatments'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>

                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-3 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                    <span>
                      {dict.common.speakToTeam}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                    </span>
                  </a>
                </div>
              </div>
            </EditorialReveal>

            <ImageReveal className="lg:col-span-6">
              {heroAsset && (
                <MedicalImage
                  asset={heroAsset}
                  locale={locale}
                  priority
                  sizes="(max-width: 1024px) 100vw, 48vw"
                />
              )}
            </ImageReveal>
          </div>
        </Container>
      </section>

      {/* 02–06: Search, Category Grouping Filters & Signature Numbered Treatment Index */}
      <EditorialSection id="treatments-directory-list" surface="white">
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-6">
              <SectionHeading
                eyebrow={isTelugu ? 'చికిత్సల సూచిక' : 'PROCEDURE INDEX'}
                title={
                  isTelugu
                    ? 'జాబితా చేయబడిన ఎనిమిది చికిత్సా విధానాలు'
                    : 'Listed Procedures & Educational Guides'
                }
                subtitle={
                  isTelugu
                    ? 'సంఖ్యలు జాబితా క్రమాన్ని మాత్రమే సూచిస్తాయి; ఇవి చికిత్స నాణ్యత శ్రేణిని సూచించవు.'
                    : 'Index numbers indicate reading order only and do not rank medical priority, quality, or frequency.'
                }
              />
            </div>

            <div className="lg:col-span-6">
              <SearchField
                label={
                  isTelugu
                    ? 'చికిత్స పేరు లేదా వర్గంతో వెతకండి'
                    : 'Search Treatments by Name or Grouping'
                }
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder={
                  isTelugu
                    ? 'ఉదా: మోకాలి కీలు, Caesarean, Physiotherapy…'
                    : 'Search Hip Replacement, Caesarean Delivery, Physical Therapy…'
                }
                resultCountMessage={resultMessage}
              />
            </div>
          </div>

          {/* Category Navigation Groupings */}
          <div className="space-y-3 border-y border-border-hairline py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-caption text-ink-muted">
                {isTelugu
                  ? 'వర్గాలు నావిగేషన్ సౌలభ్యం కోసం మాత్రమే; ఇవి అదనపు ఆసుపత్రి విభాగాలను సూచించవు.'
                  : 'Category groupings aid navigation only and do not establish separate confirmed hospital departments.'}
              </p>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                  }}
                  className="text-caption font-semibold text-emerald-brand hover:underline"
                >
                  {isTelugu ? 'ఫిల్టర్లను తొలగించండి' : 'Reset filters'}
                </button>
              )}
            </div>

            <div
              role="group"
              aria-label={isTelugu ? 'చికిత్స వర్గాలు' : 'Filter by treatment grouping'}
              className="flex flex-wrap gap-2"
            >
              <button
                type="button"
                aria-pressed={selectedCategory === 'all'}
                onClick={() => setSelectedCategory('all')}
                className={cn(
                  'inline-flex min-h-[44px] items-center rounded-pill border px-4 py-2 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
                  selectedCategory === 'all'
                    ? 'border-emerald-brand bg-emerald-brand text-clinical-white'
                    : 'border-border-hairline bg-ivory-elevated text-navy-brand hover:border-emerald-brand hover:text-emerald-brand',
                )}
              >
                {isTelugu ? 'అన్ని విధానాలు' : 'All Procedures'}
              </button>

              {TREATMENT_CATEGORIES.map((category) => {
                const isSelected = selectedCategory === category.slug;
                return (
                  <button
                    key={category.slug}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedCategory(category.slug)}
                    className={cn(
                      'inline-flex min-h-[44px] items-center rounded-pill border px-4 py-2 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
                      isSelected
                        ? 'border-emerald-brand bg-emerald-brand text-clinical-white'
                        : 'border-border-hairline bg-clinical-white text-navy-brand hover:border-emerald-brand hover:text-emerald-brand',
                    )}
                  >
                    {category.label[locale]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1 text-caption text-ink-muted">
            <p>{TREATMENT_MEDICAL_SAFETY_NOTICE[locale]}</p>
            {isTelugu && <p>{dict.treatments.translationDraftNote}</p>}
          </div>

          {filteredTreatments.length === 0 ? (
            <EmptyState
              title={
                isTelugu
                  ? 'మీ శోధనకు సరిపోయే చికిత్స కనబడలేదు'
                  : 'No matching treatment guides found'
              }
              description={
                isTelugu
                  ? `దయచేసి శోధనను తొలగించండి లేదా సంప్రదింపు సమాచారం కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
                  : `Try clearing your search or call hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} for guidance.`
              }
              action={
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="outline"
                    leftIcon={<Search className="h-4 w-4" />}
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('all');
                    }}
                  >
                    {isTelugu ? 'అన్ని చికిత్సలు చూపించు' : 'Show all listed procedures'}
                  </Button>
                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white"
                  >
                    <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
                  </a>
                </div>
              }
            />
          ) : (
            <ol className="divide-y divide-border-hairline border-y border-border-hairline">
              {filteredTreatments.map((item) => (
                <li key={item.slug} className="py-6">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
                    <div className="flex items-start gap-4 lg:col-span-5">
                      <span className="mt-1 font-heading text-body-sm font-semibold tabular-nums text-gold-ink">
                        {item.order.toString().padStart(2, '0')}
                      </span>
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-editorial bg-sage-brand text-emerald-brand">
                        <Stethoscope className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
                          <Link
                            href={`/treatments/${item.slug}`}
                            className="rounded-sm hover:text-emerald-brand hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                          >
                            {item.name[locale]}
                          </Link>
                        </h2>
                        <p className="mt-0.5 font-telugu text-caption text-ink-muted">
                          {locale === 'en' ? item.name.te : item.name.en}
                        </p>
                      </div>
                    </div>

                    <p className="text-body-sm text-ink-secondary lg:col-span-5">
                      {item.shortDescription[locale]}
                    </p>

                    <div className="flex items-center lg:col-span-2 lg:justify-end">
                      <Link
                        href={`/treatments/${item.slug}`}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-4 py-2 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand"
                      >
                        <span>{isTelugu ? 'వివరాలు' : 'Read Guide'}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </EditorialSection>

      {/* 05: Featured Educational Procedure Overview */}
      {featuredProcedure && featuredAsset && (
        <EditorialSection surface="ivory" withTopDivider>
          <ImageLedFeature
            media={<MedicalImage asset={featuredAsset} locale={locale} />}
            content={
              <div className="space-y-4">
                <VerificationBadge
                  status="provisional"
                  provisionalLabel={dict.common.provisionalBadge}
                />
                <SignatureEditorialLine width="sm" />
                <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                  {featuredProcedure.name[locale]} — {featuredProcedure.headline[locale]}
                </h2>
                <p className="text-body text-ink-secondary">
                  {featuredProcedure.introduction[0]?.[locale]}
                </p>
                <Link
                  href={`/treatments/${featuredProcedure.slug}`}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                >
                  <span>
                    {isTelugu
                      ? `${featuredProcedure.name.te} మార్గదర్శి చూడండి`
                      : `View ${featuredProcedure.name.en} Guide`}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            }
          />
        </EditorialSection>
      )}

      {/* 07–09: Consultation Process, Related Specialities & Consultant Assistance */}
      <EditorialSection surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-5 lg:col-span-6">
            <ClinicalInfoFrame
              tone="ivory"
              eyebrow={isTelugu ? 'సంప్రదింపు ప్రక్రియ' : 'CONSULTATION FIRST'}
              title={
                isTelugu
                  ? 'చికిత్సకు ముందు వైద్య సంప్రదింపు ఎందుకు ముఖ్యం?'
                  : 'Understanding the consultation process'
              }
            >
              <p className="text-body-sm text-ink-secondary">
                {isTelugu
                  ? 'ఏ చికిత్స లేదా శస్త్రచికిత్స అవసరమో కేవలం వైద్య నిపుణుల ప్రత్యక్ష పరీక్ష తర్వాతే నిర్ణయించబడుతుంది. ఆన్‌లైన్ సమాచారం వ్యక్తిగత వైద్య సలహాకు ప్రత్యామ్నాయం కాదు.'
                  : 'Every procedure requires an in-person doctor assessment to confirm clinical suitability, current hospital service availability, preparation needs, and individual risks.'}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/doctors"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                >
                  <span>{dict.common.findDoctor}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href={HOSPITAL_CONFIG.contact.telHref}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                >
                  <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                  <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
                </a>
              </div>
            </ClinicalInfoFrame>
          </div>

          <div className="space-y-4 lg:col-span-6">
            <SectionHeading
              eyebrow={isTelugu ? 'వైద్య విభాగాలు' : 'RELATED SPECIALITIES'}
              title={isTelugu ? 'సంబంధిత వైద్య విభాగాలు' : 'Browse hospital medical specialities'}
            />
            <ul className="grid grid-cols-1 gap-x-6 border-y border-border-hairline sm:grid-cols-2">
              {SPECIALITIES_REGISTRY.map((spec) => (
                <li
                  key={spec.slug}
                  className="border-b border-border-hairline/70 last:border-b-0"
                >
                  <Link
                    href={`/specialities/${spec.slug}`}
                    className="group flex min-h-[50px] items-center justify-between gap-2 py-2.5 text-body-sm font-semibold text-navy-brand hover:text-emerald-brand"
                  >
                    <span className="flex items-center gap-2.5">
                      <SpecialityIcon slug={spec.slug} className="h-4 w-4 text-emerald-brand" />
                      <span>{spec.name[locale]}</span>
                    </span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-ink-muted group-hover:text-emerald-brand"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </EditorialSection>

      {/* 10: Treatment Directory FAQs */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'సందేహాలు' : 'TREATMENT FAQS'}
              title={
                isTelugu
                  ? 'చికిత్సలు & బిల్లింగ్ గురించి ప్రశ్నలు'
                  : 'Questions about procedures and enquiries'
              }
            />
          </div>
          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={['tr-discuss']}
              items={SHARED_TREATMENT_DIRECTORY_FAQS.map((faq) => ({
                id: faq.id,
                title: faq.question[locale],
                content: faq.answer[locale],
              }))}
            />
          </div>
        </div>
      </EditorialSection>

      {/* 11: Contact & Consultation CTA */}
      <EditorialSection surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <HospitalContactPanel locale={locale} />
          </div>
          <div className="lg:col-span-5">
            <ConsultationCta variant="contextual" />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
