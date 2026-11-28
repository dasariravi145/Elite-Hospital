'use client';

import Link from 'next/link';
import { ArrowRight, MapPin, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { ABOUT_PAGE_CONTENT } from '@/content/pages';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { useLanguage } from '@/hooks/use-language';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { FinalConsultationCTA } from '@/components/home/final-consultation-cta';
import { NavigationAction } from '@/components/layout/navigation-action';
import {
  HospitalContactPanel,
  PatientGuidancePanel,
} from '@/components/medical/hospital-info-panels';
import { HospitalStatisticsStrip } from '@/components/medical/hospital-statistics-strip';
import { MedicalImage } from '@/components/medical/medical-image';
import { SpecialityIcon } from '@/components/medical/speciality-icon';
import { EditorialReveal, ImageReveal } from '@/components/shared/motion-primitives';
import { VerificationBadge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { EditorialStatement, SectionHeading } from '@/components/ui/section-heading';

export function AboutPageView() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const heroAsset = getImageAssetById('img-about-hero-assistance');
  const receptionAsset = getImageAssetById('img-reception-waiting');
  const compassionateCareAsset = getImageAssetById('img-spec-general-medicine-support');
  const hasCompassionateCareImage = Boolean(
    compassionateCareAsset && isImageAssetRenderable(compassionateCareAsset),
  );

  return (
    <>
      {/* 01 & 02: Architectural Editorial Hero & Authentic Exterior Slot */}
      <section
        aria-labelledby="about-page-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              {
                label: isTelugu ? 'హోమ్' : 'Home',
                href: '/',
                isImplemented: true,
              },
              {
                label: ABOUT_PAGE_CONTENT.breadcrumbLabel[locale],
                href: '/about',
                isImplemented: true,
              },
            ]}
          />

          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-12">
            <EditorialReveal className="lg:col-span-5">
              <div className="flex flex-col gap-5">
                <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
                  <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                  <span>{ABOUT_PAGE_CONTENT.hero.eyebrow[locale]}</span>
                </div>

                <h1
                  id="about-page-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {ABOUT_PAGE_CONTENT.hero.headline[locale]}
                </h1>

                <p className="max-w-reading text-body-lg text-ink-secondary">
                  {ABOUT_PAGE_CONTENT.hero.summary[locale]}
                </p>

                <div className="flex items-start gap-2.5 text-body-sm text-ink-muted">
                  <MapPin
                    className="mt-1 h-4 w-4 shrink-0 text-emerald-brand"
                    aria-hidden="true"
                  />
                  <span>{HOSPITAL_CONFIG.address.formatted[locale]}</span>
                </div>

                <ConsultationCta variant="primary" showReceptionPhone className="pt-2" />
              </div>
            </EditorialReveal>

            <ImageReveal className="space-y-3 lg:col-span-7">
              {heroAsset && (
                <MedicalImage
                  asset={heroAsset}
                  locale={locale}
                  priority
                  showCaption
                  sizes="(max-width: 1024px) 100vw, 56vw"
                />
              )}
              <div className="rounded-editorial border border-border-hairline bg-clinical-white px-4 py-3 text-body-sm">
                <p className="font-heading font-semibold text-navy-brand">
                  {isTelugu ? HOSPITAL_CONFIG.teluguName : 'Elite Hospital, Tirupati'}
                </p>
                <p className="text-caption text-ink-secondary">
                  {HOSPITAL_CONFIG.address.formatted[locale]}
                </p>
              </div>
            </ImageReveal>
          </div>
        </Container>
      </section>

      {/* 03: Getting to Know Elite Hospital */}
      <EditorialSection surface="white" withTopDivider={false}>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={ABOUT_PAGE_CONTENT.introduction.eyebrow[locale]}
              title={ABOUT_PAGE_CONTENT.introduction.heading[locale]}
            />
            <div className="mt-4">
              <VerificationBadge
                status="provisional"
                provisionalLabel={dict.common.provisionalBadge}
                verifiedLabel={dict.common.verifiedBadge}
              />
            </div>
          </div>

          <div className="space-y-5 lg:col-span-7">
            {ABOUT_PAGE_CONTENT.introduction.paragraphs.map((paragraph, index) => (
              <p key={index} className="max-w-reading text-body-lg text-ink-secondary">
                {paragraph[locale]}
              </p>
            ))}
            <p className="border-t border-border-hairline pt-4 text-caption text-ink-muted">
              {ABOUT_PAGE_CONTENT.introduction.draftNote[locale]}
            </p>
          </div>
        </div>
      </EditorialSection>

      {/* 04: Signature Brand Statement ("Caring Hands. Curing Hearts.") */}
      <EditorialSection surface="emerald">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-caption font-semibold uppercase tracking-[0.16em] text-gold-brand">
            {ABOUT_PAGE_CONTENT.brandStatement.eyebrow[locale]}
          </p>

          <p className="mt-4 font-editorial text-title-lg font-medium italic text-clinical-white">
            “{HOSPITAL_CONFIG.tagline[locale]}”
          </p>

          <SignatureEditorialLine width="sm" className="mx-auto my-6" />

          <p className="text-body-lg text-ivory-brand/90">
            {ABOUT_PAGE_CONTENT.brandStatement.supporting[locale]}
          </p>
        </div>
      </EditorialSection>

      {/* 05: Proposed Patient Care Communication Principles */}
      <EditorialSection surface="ivory">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-6 lg:col-span-5">
            <SectionHeading
              eyebrow={ABOUT_PAGE_CONTENT.principles.eyebrow[locale]}
              title={ABOUT_PAGE_CONTENT.principles.heading[locale]}
            />
            <p className="text-body-sm text-ink-muted">
              {ABOUT_PAGE_CONTENT.principles.note[locale]}
            </p>
            {hasCompassionateCareImage && compassionateCareAsset && (
              <MedicalImage
                asset={compassionateCareAsset}
                locale={locale}
                sizes="(max-width: 1024px) 100vw, 40vw"
              />
            )}
          </div>

          <div className="lg:col-span-7">
            <ol className="divide-y divide-border-hairline border-y border-border-hairline">
              {ABOUT_PAGE_CONTENT.principles.items.map((principle) => (
                <li key={principle.number} className="flex items-start gap-5 py-6">
                  <span className="font-heading text-body-sm font-semibold tabular-nums text-gold-ink">
                    {principle.number}
                  </span>
                  <div>
                    <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                      {principle.title[locale]}
                    </h3>
                    <p className="mt-1.5 max-w-reading text-body-sm text-ink-secondary">
                      {principle.description[locale]}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </EditorialSection>

      {/* 06: Hospital Information & Statistics */}
      <EditorialSection surface="white" withTopDivider>
        <div className="space-y-6">
          <SectionHeading
            eyebrow={isTelugu ? 'ఆసుపత్రి గణాంకాలు' : 'HOSPITAL PROFILE'}
            title={
              isTelugu
                ? 'జాబితా చేయబడిన సామర్థ్యం మరియు వివరాలు'
                : 'Supplied hospital figures and verification status'
            }
          />
          <HospitalStatisticsStrip locale={locale} includeSuppliedGoogleListing />
        </div>
      </EditorialSection>

      {/* 07: Compact Medical Specialities Overview */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="flex flex-col gap-8">
          <SectionHeading
            eyebrow={isTelugu ? 'వైద్య విభాగాలు' : 'MEDICAL SPECIALITIES'}
            title={
              isTelugu
                ? 'ఎలైట్ హాస్పిటల్ లో జాబితా చేసిన 8 విభాగాలు'
                : 'Eight listed medical departments'
            }
            subtitle={
              isTelugu
                ? 'సంబంధిత విభాగంలో వైద్యుల అందుబాటు కోసం రిసెప్షన్‌కు కాల్ చేయండి.'
                : 'Contact our reception team for current specialist OPD schedules across these departments.'
            }
            actions={
              <NavigationAction
                routeKey="specialities"
                href="/specialities"
                label={dict.navigation.viewAllSpecialities}
                className="inline-flex min-h-[44px] items-center gap-2 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline"
              >
                <span>{dict.navigation.viewAllSpecialities}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </NavigationAction>
            }
          />

          <ul className="grid grid-cols-1 gap-x-8 border-t border-border-hairline sm:grid-cols-2 lg:grid-cols-4">
            {SPECIALITIES_REGISTRY.map((spec) => (
              <li key={spec.slug} className="border-b border-border-hairline py-4">
                <NavigationAction
                  routeKey="specialityDetail"
                  href={`/specialities/${spec.slug}`}
                  label={spec.name[locale]}
                  className="group flex min-h-[44px] items-center gap-3 text-left font-heading text-body-sm font-semibold text-navy-brand hover:text-emerald-brand"
                >
                  <SpecialityIcon
                    slug={spec.slug}
                    className="h-4 w-4 shrink-0 text-emerald-brand"
                  />
                  <span>{spec.name[locale]}</span>
                </NavigationAction>
              </li>
            ))}
          </ul>
        </div>
      </EditorialSection>

      {/* 08: Hospital Environment & Cross-Links to /facilities and /gallery */}
      <EditorialSection surface="white" withTopDivider>
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            {receptionAsset && (
              <MedicalImage
                asset={receptionAsset}
                locale={locale}
                sizes="(max-width: 1024px) 100vw, 48vw"
              />
            )}
          </div>

          <div className="space-y-5 lg:col-span-6">
            <SectionHeading
              eyebrow={isTelugu ? 'ఆసుపత్రి సదుపాయాలు' : 'ENVIRONMENT & SUPPORT'}
              title={
                isTelugu
                  ? 'సౌకర్యాలు మరియు ప్రాంగణ చిత్రాలను చూడండి'
                  : 'Explore facilities and authentic campus spaces'
              }
              subtitle={
                isTelugu
                  ? 'పడకల సామర్థ్యం, ఐసీయూ, ఫార్మసీ, ఎక్స్-రే మరియు ఆసుపత్రి ఫోటో గ్యాలరీ వివరాలు.'
                  : 'Review listed bed capacity, ICU guidance, pharmacy and X-ray support, or visit our photo gallery.'
              }
            />

            <EditorialStatement
              quote={
                isTelugu
                  ? 'సంప్రదింపు లేదా అడ్మిషన్ ప్రణాళికకు ముందు రిసెప్షన్ సహాయం అందుబాటులో ఉంటుంది.'
                  : 'Speak directly with reception before your visit to confirm schedules and documentation.'
              }
            />

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/facilities"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep"
              >
                <span>
                  {isTelugu ? 'ఆసుపత్రి సౌకర్యాలు చూడండి' : 'Explore Hospital Facilities'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <Link
                href="/gallery"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
              >
                <span>
                  {isTelugu ? 'ఆసుపత్రి చిత్రమాలిక' : 'Hospital Photo Gallery'}
                </span>
              </Link>
            </div>
          </div>
        </div>
      </EditorialSection>

      {/* 09 & 10: Patient Guidance & Contact */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <PatientGuidancePanel
            locale={locale}
            title={
              isTelugu
                ? 'సంప్రదింపు సహాయం'
                : 'Reception & Patient Consultation Assistance'
            }
            points={[
              isTelugu
                ? `ఓపీడీ మరియు వైద్యుల అందుబాటు కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
                : `Call ${HOSPITAL_CONFIG.contact.primaryDisplay} Monday to Saturday to confirm specialist OPD timings.`,
              isTelugu
                ? 'మీ మునుపటి వైద్య చీటీలు మరియు పరీక్ష నివేదికలను తీసుకురండి.'
                : 'Bring prior medical records and current medication notes where relevant.',
              isTelugu
                ? 'అత్యవసర పరిస్థితుల్లో ఆసుపత్రిని లేదా 112 ను వెంటనే సంప్రదించండి.'
                : 'For urgent medical assistance, call the hospital directly or dial India’s 112 emergency number.',
            ]}
          />

          <HospitalContactPanel locale={locale} />
        </div>

        <div className="mt-6 flex items-center gap-2 text-body-sm text-ink-muted">
          <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
          <span>{dict.foundationNotice.receptionCta}</span>
        </div>
      </EditorialSection>

      {/* 11: Final Signature CTA */}
      <FinalConsultationCTA />
    </>
  );
}
