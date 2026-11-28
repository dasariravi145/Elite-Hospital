'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Phone, Search } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById } from '@/content/images';
import {
  MEDICAL_SAFETY_NOTICE,
  getPublishedSpecialities,
} from '@/content/speciality-details';
import { searchApprovedSpecialities } from '@/features/specialities/speciality-search';
import { useLanguage } from '@/hooks/use-language';
import type { SpecialityContentRecord } from '@/types/specialities';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { NavigationAction } from '@/components/layout/navigation-action';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { MedicalIconWrapper } from '@/components/medical/medical-icon-wrapper';
import { MedicalImage } from '@/components/medical/medical-image';
import { OpdScheduleBlock } from '@/components/medical/opd-schedule-block';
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

export interface SpecialitiesDirectoryViewProps {
  readonly specialities?: ReadonlyArray<SpecialityContentRecord>;
}

export function SpecialitiesDirectoryView({
  specialities,
}: SpecialitiesDirectoryViewProps = {}) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const [searchQuery, setSearchQuery] = useState('');

  const allPublished = useMemo(
    () => specialities ?? getPublishedSpecialities(),
    [specialities],
  );
  const filteredSpecialities = useMemo(
    () => searchApprovedSpecialities(searchQuery, allPublished),
    [searchQuery, allPublished],
  );

  const heroAsset = getImageAssetById('img-spec-general-medicine');
  const orthoFeatured = allPublished.find((s) => s.slug === 'orthopaedics');
  const orthoAsset = orthoFeatured
    ? getImageAssetById(orthoFeatured.heroImageAssetId)
    : undefined;

  const resultMessage = isTelugu
    ? `${allPublished.length} విభాగాలలో ${filteredSpecialities.length} చూపబడుతున్నాయి`
    : `Showing ${filteredSpecialities.length} of ${allPublished.length} medical specialities`;

  const directoryFaqs = [
    {
      id: 'dir-choose',
      question: {
        en: 'Which department should I choose if I am unsure before my visit?',
        te: 'ఏ వైద్య విభాగాన్ని ఎంచుకోవాలో తెలియకపోతే ఏమి చేయాలి?',
      },
      answer: {
        en: `Please call Elite Hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} Monday to Saturday. Our staff can help guide your appointment request without diagnosing symptoms.`,
        te: `సోమవారం నుండి శనివారం వరకు ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌కు కాల్ చేసి సంప్రదింపు మార్గదర్శనం పొందవచ్చు.`,
      },
    },
    {
      id: 'dir-consultants',
      question: {
        en: 'How can I confirm consultant timings for a specific speciality?',
        te: 'నిర్దిష్ట విభాగంలోని వైద్యుల సమయాలను ఎలా నిర్ధారించుకోవాలి?',
      },
      answer: {
        en: `Verified consultant rosters are awaiting hospital management sign-off. Call ${HOSPITAL_CONFIG.contact.primaryDisplay} for current daily OPD consultant schedules.`,
        te: `ప్రస్తుత వైద్యుల ఓపీడీ వేళల కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`,
      },
    },
    {
      id: 'dir-opd',
      question: {
        en: 'What are the general hospital OPD timings?',
        te: 'సాధారణ ఆసుపత్రి ఓపీడీ వేళలు ఏమిటి?',
      },
      answer: {
        en: 'General OPD timings are Monday to Saturday: Morning 9:30 AM – 1:30 PM and Evening 4:00 PM – 7:30 PM (provisional).',
        te: 'సోమవారం నుండి శనివారం వరకు ఉదయం 9:30 – 1:30 మరియు సాయంత్రం 4:00 – 7:30 (తాత్కాలిక సమాచారం).',
      },
    },
  ];

  return (
    <>
      {/* 01: Asymmetric Specialities Hero */}
      <section
        aria-labelledby="specialities-hero-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: isTelugu ? 'వైద్య విభాగాలు' : 'Medical Specialities',
                href: '/specialities',
                isImplemented: true,
              },
            ]}
          />

          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-12">
            <EditorialReveal className="lg:col-span-6">
              <div className="flex flex-col gap-5">
                <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
                  <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                  <span>
                    {isTelugu ? 'మా వైద్య విభాగాలు' : 'OUR MEDICAL SPECIALITIES'}
                  </span>
                </div>

                <h1
                  id="specialities-hero-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu
                    ? 'మీ అవసరాలకు తగిన వైద్య విభాగాన్ని కనుగొనండి.'
                    : 'Find the right care for your needs.'}
                </h1>

                <p className="max-w-reading text-body-lg text-ink-secondary">
                  {isTelugu
                    ? 'తిరుపతి ఎలైట్ హాస్పిటల్ లో జాబితా చేయబడిన వైద్య విభాగాలను పరిశీలించండి. ఏ విభాగాన్ని సంప్రదించాలో సందేహం ఉంటే మా రిసెప్షన్ బృందం సహాయం చేస్తుంది.'
                    : 'Explore the medical specialities listed at Elite Hospital, Tirupati. If you are unsure which department to contact, our reception team can help you with consultation information.'}
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <a
                    href="#specialities-care-directory"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep"
                  >
                    <span>
                      {isTelugu ? 'వైద్య విభాగాలను చూడండి' : 'Explore Specialities'}
                    </span>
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

      {/* 02 & 03 & 05: Lightweight Deterministic Search & Signature Numbered Directory */}
      <EditorialSection id="specialities-care-directory" surface="white">
        <div className="flex flex-col gap-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-6">
              <SectionHeading
                eyebrow={isTelugu ? 'విభాగాల సూచిక' : 'CARE INDEX'}
                title={
                  isTelugu
                    ? 'జాబితా చేయబడిన ఎనిమిది వైద్య విభాగాలు'
                    : 'Listed Medical Specialities'
                }
                subtitle={
                  isTelugu
                    ? 'సంఖ్యలు విభాగాల జాబితా క్రమాన్ని మాత్రమే సూచిస్తాయి; వైద్య నాణ్యత శ్రేణిని కాదు.'
                    : 'Directory numbers indicate navigation sequence only and do not imply clinical quality rankings.'
                }
              />
            </div>

            <div className="lg:col-span-6">
              <SearchField
                label={
                  isTelugu
                    ? 'విభాగం పేరుతో వెతకండి (తెలుగు / English)'
                    : 'Filter Specialities by Name or Area'
                }
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder={
                  isTelugu
                    ? 'ఉదా: Orthopaedics, చర్మ వైద్యం, Women’s health…'
                    : "Search Orthopaedics, Skin, Women's health, Physiotherapy…"
                }
                resultCountMessage={resultMessage}
              />
            </div>
          </div>

          <p className="text-caption text-ink-muted">{MEDICAL_SAFETY_NOTICE[locale]}</p>

          {filteredSpecialities.length === 0 ? (
            <EmptyState
              title={
                isTelugu
                  ? 'మీ శోధనకు సరిపోయే విభాగం కనబడలేదు'
                  : 'No matching medical speciality found'
              }
              description={
                isTelugu
                  ? 'మరొక పదంతో వెతకండి లేదా తగిన విభాగ సమాచారం కోసం 077998 10077 లో రిసెప్షన్‌కు కాల్ చేయండి.'
                  : `Try clearing your search or call our reception desk at ${HOSPITAL_CONFIG.contact.primaryDisplay} for guidance on which department to contact.`
              }
              action={
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="outline"
                    leftIcon={<Search className="h-4 w-4" />}
                    onClick={() => setSearchQuery('')}
                  >
                    {isTelugu ? 'అన్ని విభాగాలను చూపించు' : 'Show all 8 specialities'}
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
              {filteredSpecialities.map((speciality) => (
                <li key={speciality.slug} className="py-6">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
                    <div className="flex items-start gap-4 lg:col-span-5">
                      <span className="mt-1 font-heading text-body-sm font-semibold tabular-nums text-gold-ink">
                        {speciality.order.toString().padStart(2, '0')}
                      </span>
                      <MedicalIconWrapper tone="sage">
                        <SpecialityIcon slug={speciality.slug} className="h-5 w-5" />
                      </MedicalIconWrapper>
                      <div>
                        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
                          <Link
                            href={`/specialities/${speciality.slug}`}
                            className="hover:text-emerald-brand hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand rounded-sm"
                          >
                            {speciality.name[locale]}
                          </Link>
                        </h2>
                        <p className="mt-0.5 font-telugu text-caption text-ink-muted">
                          {locale === 'en' ? speciality.name.te : speciality.name.en}
                        </p>
                      </div>
                    </div>

                    <p className="text-body-sm text-ink-secondary lg:col-span-5">
                      {speciality.shortDescription[locale]}
                    </p>

                    <div className="flex items-center lg:col-span-2 lg:justify-end">
                      <Link
                        href={`/specialities/${speciality.slug}`}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-4 py-2 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand"
                      >
                        <span>
                          {isTelugu ? 'వివరాలు' : 'Explore'}
                        </span>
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

      {/* 04: Asymmetric Featured Department Highlight */}
      {orthoFeatured && orthoAsset && (
        <EditorialSection surface="ivory" withTopDivider>
          <ImageLedFeature
            media={<MedicalImage asset={orthoAsset} locale={locale} />}
            content={
              <div className="space-y-4">
                <VerificationBadge
                  status={orthoFeatured.verificationStatus}
                  provisionalLabel={dict.common.provisionalBadge}
                  verifiedLabel={dict.common.verifiedBadge}
                />
                <SignatureEditorialLine width="sm" />
                <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                  {orthoFeatured.name[locale]} — {orthoFeatured.headline[locale]}
                </h2>
                <p className="text-body text-ink-secondary">
                  {orthoFeatured.introduction[0]?.[locale]}
                </p>
                <Link
                  href={`/specialities/${orthoFeatured.slug}`}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                >
                  <span>
                    {isTelugu ? 'ఆర్థోపెడిక్స్ విభాగం చూడండి' : 'View Orthopaedics Department'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            }
          />
        </EditorialSection>
      )}

      {/* 06 & 07 & 08: Reception Assistance, Consultant Readiness & General OPD Schedule */}
      <EditorialSection surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <div className="space-y-6 lg:col-span-6">
            <ClinicalInfoFrame
              tone="ivory"
              eyebrow={isTelugu ? 'వైద్య నిపుణుల వివరాలు' : 'CONSULTANT SCHEDULES'}
              title={
                isTelugu
                  ? 'ప్రస్తుత వైద్యుల సమయాల కోసం రిసెప్షన్‌కు కాల్ చేయండి'
                  : 'Consultant availability confirmed by reception'
              }
            >
              <p className="text-body-sm text-ink-secondary">
                {isTelugu
                  ? 'ధృవీకరించబడిన వైద్యుల ప్రొఫైల్‌లు తదుపరి దశలో ప్రచురించబడతాయి. ఈలోగా ఏ విభాగంలో వైద్యులు అందుబాటులో ఉన్నారో తెలుసుకోవడానికి 077998 10077 కు కాల్ చేయండి.'
                  : `Verified consultant directories are scheduled for upcoming release once management confirms rosters. Call reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} for current OPD consultant availability.`}
              </p>
              <div className="mt-5">
                <NavigationAction
                  routeKey="doctors"
                  href="/doctors"
                  label={dict.common.findDoctor}
                  className="inline-flex min-h-[44px] items-center gap-2 text-body-sm font-semibold text-emerald-brand hover:underline"
                >
                  <span>{dict.common.findDoctor}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </NavigationAction>
              </div>
            </ClinicalInfoFrame>

            <ConsultationCta variant="reception" />
          </div>

          <div className="lg:col-span-6">
            <OpdScheduleBlock locale={locale} />
          </div>
        </div>
      </EditorialSection>

      {/* 09: Specialities FAQs */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'సందేహాలు' : 'SPECIALITIES FAQ'}
              title={
                isTelugu
                  ? 'విభాగాల ఎంపిక & సంప్రదింపు ప్రశ్నలు'
                  : 'Questions about choosing a department'
              }
            />
          </div>
          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={['dir-choose']}
              items={directoryFaqs.map((faq) => ({
                id: faq.id,
                title: faq.question[locale],
                content: faq.answer[locale],
              }))}
            />
          </div>
        </div>
      </EditorialSection>

      {/* 10: Contact Panel */}
      <EditorialSection surface="white" withTopDivider>
        <HospitalContactPanel locale={locale} />
      </EditorialSection>
    </>
  );
}
