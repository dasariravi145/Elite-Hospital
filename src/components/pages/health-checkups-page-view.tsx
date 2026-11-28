'use client';

import Link from 'next/link';
import { ArrowRight, CheckCircle2, Phone, Stethoscope } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  HEALTH_CHECKUP_FAQS,
  PREVENTIVE_HEALTH_PRINCIPLES,
} from '@/content/health-checkups';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { getSpecialityBySlug } from '@/content/specialities';
import { formatHealthCheckupPriceMinorUnits } from '@/features/health-checkups/health-checkup-policy';
import { useLanguage } from '@/hooks/use-language';
import type { HealthCheckupPublicDTO } from '@/types/health-checkups';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { HealthCheckupEnquiryPanel } from '@/components/health-checkups/health-checkup-enquiry-panel';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { MedicalImage } from '@/components/medical/medical-image';
import { EditorialReveal, ImageReveal } from '@/components/shared/motion-primitives';
import { EditorialAccordion } from '@/components/ui/accordion';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

export interface HealthCheckupsPageViewProps {
  approvedPackages: ReadonlyArray<HealthCheckupPublicDTO>;
}

export function HealthCheckupsPageView({
  approvedPackages,
}: HealthCheckupsPageViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const heroAsset = getImageAssetById('img-health-checkup-screening');
  const preventiveSupportAsset = getImageAssetById('img-health-checkup-glucose');
  const hasPreventiveSupportImage = Boolean(
    preventiveSupportAsset && isImageAssetRenderable(preventiveSupportAsset),
  );
  const generalMedicine = getSpecialityBySlug('general-medicine');

  return (
    <>
      {/* 01: Soft Sage & Warm Ivory Preventive Healthcare Hero */}
      <section
        aria-labelledby="health-checkups-hero-heading"
        className="border-b border-border-hairline bg-sage-brand/40 pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.treatments.healthCheckups,
                href: '/health-checkups',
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
                    {isTelugu ? 'ఆరోగ్య పరీక్షల విచారణలు' : 'HEALTH CHECKUP ENQUIRIES'}
                  </span>
                </div>

                <h1
                  id="health-checkups-hero-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu ? 'మీ ఆరోగ్యానికి సమయం కేటాయించండి.' : 'Make time for your health.'}
                </h1>

                <p className="max-w-reading text-body-lg text-ink-secondary">
                  {isTelugu
                    ? 'సాధారణ ఆరోగ్య సంప్రదింపులు మరియు ప్రస్తుతం అందుబాటులో ఉన్న ఆరోగ్య పరీక్ష సేవల గురించి మా ఆసుపత్రి బృందంతో మాట్లాడండి.'
                    : 'Speak to the hospital team about general health consultations and any currently available health checkup services.'}
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <a
                    href="#health-checkup-enquiry"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                  >
                    <span>
                      {isTelugu
                        ? 'ఆరోగ్య పరీక్షల గురించి విచారించండి'
                        : 'Enquire About Health Checkups'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>

                  <Link
                    href="/specialities/general-medicine"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-3 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <span>
                      {isTelugu ? 'జనరల్ మెడిసిన్ చూడండి' : 'Explore General Medicine'}
                    </span>
                  </Link>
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

      {/* 02: General Preventive Health Information */}
      <EditorialSection surface="white">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'ముందస్తు ఆరోగ్య సంరక్షణ' : 'PREVENTIVE CARE GUIDANCE'}
              title={
                isTelugu
                  ? 'వ్యక్తిగత ఆరోగ్య అవసరాలపై డాక్టర్ సలహా'
                  : 'Start with a medical consultation'
              }
              subtitle={
                isTelugu
                  ? 'ఆరోగ్య పరీక్షల ఎంపిక వ్యక్తిగత వైద్య చరిత్ర మరియు వైద్యుల పరీక్షపై ఆధారపడి ఉంటుంది.'
                  : 'Preventive checks are best guided by an individual conversation with a doctor rather than one-size-fits-all test lists.'
              }
            />
            <SignatureEditorialLine width="sm" />
            {hasPreventiveSupportImage && preventiveSupportAsset && (
              <MedicalImage
                asset={preventiveSupportAsset}
                locale={locale}
                sizes="(max-width: 1024px) 100vw, 40vw"
              />
            )}
          </div>

          <div className="lg:col-span-7">
            <ul className="divide-y divide-border-hairline border-y border-border-hairline">
              {PREVENTIVE_HEALTH_PRINCIPLES.map((item) => (
                <li key={item.id} className="py-5">
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      className="mt-1 h-4 w-4 shrink-0 text-emerald-brand"
                      aria-hidden="true"
                    />
                    <div>
                      <h2 className="font-heading text-body font-semibold text-navy-brand">
                        {item.title[locale]}
                      </h2>
                      <p className="mt-1 text-body-sm text-ink-secondary">
                        {item.detail[locale]}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </EditorialSection>

      {/* 03 & 04: Approved Health Checkup Packages OR Intentional Empty Enquiry Experience */}
      <EditorialSection surface="ivory" withTopDivider>
        {approvedPackages.length > 0 ? (
          <div className="space-y-6">
            <SectionHeading
              eyebrow={isTelugu ? 'ఆమోదించబడిన ప్యాకేజీలు' : 'APPROVED PACKAGES'}
              title={
                isTelugu
                  ? 'ప్రస్తుతం ఆమోదించబడిన ఆరోగ్య పరీక్ష సేవలు'
                  : 'Verified health checkup options'
              }
            />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {approvedPackages.map((pkg) => {
                const formattedPrice = formatHealthCheckupPriceMinorUnits(
                  pkg.approvedPriceMinorUnits,
                );
                return (
                  <article
                    key={pkg.id}
                    className="flex flex-col justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-6"
                  >
                    <div className="space-y-3">
                      <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                        {pkg.name[locale]}
                      </h3>
                      <p className="text-body-sm text-ink-secondary">{pkg.description[locale]}</p>
                      <p className="text-body-sm font-semibold text-emerald-brand">
                        {formattedPrice ??
                          (isTelugu
                            ? 'ఛార్జీల వివరాలకు ఆసుపత్రిని సంప్రదించండి'
                            : 'Contact hospital reception for charges')}
                      </p>
                    </div>
                    <a
                      href="#health-checkup-enquiry"
                      className="inline-flex min-h-[44px] items-center gap-2 text-body-sm font-semibold text-emerald-brand hover:underline"
                    >
                      <span>{isTelugu ? 'విచారించండి' : 'Enquire about this option'}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 rounded-panel border border-border-hairline bg-clinical-white p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-7">
              <SignatureEditorialLine width="sm" />
              <h2 className="font-heading text-title-lg font-semibold text-navy-brand">
                {isTelugu
                  ? 'ప్రస్తుతం అందుబాటులో ఉన్న సేవలను తెలుసుకోండి.'
                  : 'Find out what is available.'}
              </h2>
              <p className="max-w-reading text-body text-ink-secondary">
                {isTelugu
                  ? 'ప్రస్తుత ఆరోగ్య పరీక్షల సమాచారం, వైద్య సంప్రదింపు అవసరాలు మరియు రుసుము వివరాల కోసం దయచేసి ఎలైట్ హాస్పిటల్‌ను సంప్రదించండి.'
                  : 'Please contact Elite Hospital for current health checkup information, consultation requirements and applicable charges.'}
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href={HOSPITAL_CONFIG.contact.telHref}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                >
                  <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                  <span>
                    {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                  </span>
                </a>

                <Link
                  href="/specialities/general-medicine"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                >
                  <span>
                    {isTelugu ? 'జనరల్ మెడిసిన్ విభాగం' : 'General Medicine Information'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {generalMedicine && (
              <div className="lg:col-span-5">
                <ClinicalInfoFrame
                  tone="sage"
                  eyebrow={isTelugu ? 'సంబంధిత విభాగం' : 'PRIMARY CONSULTATION'}
                  title={generalMedicine.name[locale]}
                >
                  <p className="text-body-sm text-ink-secondary">
                    {generalMedicine.summary[locale]}
                  </p>
                  <Link
                    href="/specialities/general-medicine"
                    className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
                  >
                    <Stethoscope className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isTelugu ? 'విభాగం వివరాలు చూడండి' : 'Explore General Medicine'}
                    </span>
                  </Link>
                </ClinicalInfoFrame>
              </div>
            )}
          </div>
        )}
      </EditorialSection>

      {/* 05 & 08: Enquiry Planner */}
      <EditorialSection id="health-checkup-enquiry" surface="white" withTopDivider>
        <HealthCheckupEnquiryPanel approvedPackages={approvedPackages} />
      </EditorialSection>

      {/* 07: Health Checkup FAQs */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'సందేహాలు' : 'HEALTH CHECKUP FAQS'}
              title={
                isTelugu
                  ? 'ఆరోగ్య పరీక్షల విచారణలపై ప్రశ్నలు'
                  : 'Questions about health checkup enquiries'
              }
            />
          </div>
          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={['hc-available']}
              items={HEALTH_CHECKUP_FAQS.map((faq) => ({
                id: faq.id,
                title: faq.question[locale],
                content: faq.answer[locale],
              }))}
            />
          </div>
        </div>
      </EditorialSection>

      {/* 08: Hospital Contact & CTA */}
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
