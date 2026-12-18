'use client';

import Link from 'next/link';
import { ArrowRight, BedDouble, ClipboardCheck, HeartPulse, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { ADMISSION_ENQUIRY_POINTS } from '@/content/patient-guide';
import { listPublishedCentralFaqs } from '@/features/faqs/faq-search';
import { useLanguage } from '@/hooks/use-language';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { FacilityImage, MedicalImage } from '@/components/medical/medical-image';
import { EditorialReveal } from '@/components/shared/motion-primitives';
import { EditorialAccordion } from '@/components/ui/accordion';
import { VerificationBadge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

export function AdmissionPageView() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const roomAsset = getImageAssetById('img-patient-rooms');
  const guidanceAsset = getImageAssetById('img-patient-guide-assistance');
  const hasGuidanceImage = Boolean(
    guidanceAsset && isImageAssetRenderable(guidanceAsset),
  );
  const admissionFaqs = listPublishedCentralFaqs().filter((faq) =>
    ['admission-discharge', 'insurance-billing'].includes(faq.category),
  );

  return (
    <>
      <section
        aria-labelledby="admission-page-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.publicPages.admission,
                href: '/admission',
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
                    {isTelugu ? 'ఇన్‌పేషెంట్ అడ్మిషన్' : 'HOSPITAL ADMISSION'}
                  </span>
                </div>

                <h1
                  id="admission-page-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu
                    ? 'ఆసుపత్రిలో చేరికకు సన్నద్ధం కావడం.'
                    : 'Preparing for a hospital admission.'}
                </h1>

                <p className="max-w-reading text-body-lg text-ink-secondary">
                  {isTelugu
                    ? 'పడకల ప్రస్తుత లభ్యత, అవసరమైన పత్రాలు మరియు బిల్లింగ్ వివరాల కోసం ఆసుపత్రిలో చేరే ముందు మా రిసెప్షన్ బృందాన్ని సంప్రదించండి.'
                    : 'Confirm live bed availability, admission documentation requirements, and attendant guidance directly with our Tirupati reception desk before arrival.'}
                </p>

                <div className="flex flex-wrap gap-3 pt-2">
                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                  >
                    <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>
                      {isTelugu ? 'అడ్మిషన్ విచారణ: ' : 'Call Reception: '}
                      {HOSPITAL_CONFIG.contact.primaryDisplay}
                    </span>
                  </a>

                  <Link
                    href="/insurance"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-3 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <span>{dict.publicPages.insurance}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </EditorialReveal>

            <div className="lg:col-span-6">
              {roomAsset && (
                <FacilityImage
                  asset={roomAsset}
                  locale={locale}
                  priority
                  sizes="(max-width: 1024px) 100vw, 48vw"
                />
              )}
            </div>
          </div>
        </Container>
      </section>

      {/* Supplied Capacity Strictly Distinguished from Current Live Availability */}
      <EditorialSection surface="white">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'సామర్థ్య సమాచారం' : 'CAPACITY VS LIVE AVAILABILITY'}
              title={
                isTelugu
                  ? 'పడకల సామర్థ్యం మరియు ప్రస్తుత లభ్యత'
                  : 'Supplied bed capacity overview'
              }
              subtitle={
                isTelugu
                  ? 'ఇవి మొత్తం ఆసుపత్రి సామర్థ్య సంఖ్యలు (తాత్కాలికం). ప్రస్తుత ఖాళీ పడకల లభ్యత ఆన్‌లైన్‌లో చూపబడదు; ఫోన్ ద్వారా నిర్ధారించుకోవాలి.'
                  : 'Supplied bed figures show total facility capacity (provisional), not current vacant rooms or guaranteed admission availability.'
              }
            />
            <VerificationBadge
              status="provisional"
              provisionalLabel={dict.common.provisionalBadge}
            />
          </div>

          <div className="lg:col-span-7">
            <dl className="grid grid-cols-1 divide-y divide-border-hairline rounded-panel border border-border-hairline bg-ivory-elevated sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="p-6 sm:p-8">
                <div className="flex items-center gap-3">
                  <BedDouble className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                  <dt className="font-heading text-body font-semibold text-navy-brand">
                    {isTelugu ? 'ఆసుపత్రి పడకల సామర్థ్యం' : 'Hospital Bed Capacity'}
                  </dt>
                </div>
                <dd className="mt-3 font-heading text-title-lg font-semibold text-emerald-brand">
                  {HOSPITAL_CONFIG.capacity.totalHospitalBeds.verification
                    .verificationStatus === 'verified'
                    ? HOSPITAL_CONFIG.capacity.totalHospitalBeds.value
                    : isTelugu
                      ? 'రిసెప్షన్‌లో నిర్ధారించండి'
                      : 'Confirm via Desk'}
                </dd>
                <p className="mt-1 text-caption text-ink-muted">
                  {isTelugu
                    ? `ప్రస్తుత లభ్యత కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి`
                    : `Call ${HOSPITAL_CONFIG.contact.primaryDisplay} for current availability`}
                </p>
              </div>

              <div className="p-6 sm:p-8">
                <div className="flex items-center gap-3">
                  <HeartPulse className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                  <dt className="font-heading text-body font-semibold text-navy-brand">
                    {isTelugu ? 'ఐసీయూ పడకల సామర్థ్యం' : 'ICU Bed Capacity'}
                  </dt>
                </div>
                <dd className="mt-3 font-heading text-title-lg font-semibold text-navy-brand">
                  {HOSPITAL_CONFIG.capacity.icuBeds.verification
                    .verificationStatus === 'verified'
                    ? HOSPITAL_CONFIG.capacity.icuBeds.value
                    : isTelugu
                      ? 'రిసెప్షన్‌లో నిర్ధారించండి'
                      : 'Confirm via Desk'}
                </dd>
                <p className="mt-1 text-caption text-ink-muted">
                  {isTelugu
                    ? 'రోగిని తరలించే ముందు ప్రత్యక్ష నిర్ధారణ అవసరం'
                    : 'Direct confirmation required before patient transfer'}
                </p>
              </div>
            </dl>
          </div>
        </div>
      </EditorialSection>

      {/* Admission, Documentation, Attendants & Discharge Enquiries */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'విచారణ మార్గదర్శి' : 'ADMISSION GUIDANCE'}
              title={
                isTelugu
                  ? 'చేరిక, సహాయకులు మరియు డిశ్చార్జ్ విచారణలు'
                  : 'What to confirm before admission'
              }
            />
            <SignatureEditorialLine width="sm" />
            <p className="text-body-sm text-ink-secondary">
              {isTelugu
                ? 'గదుల రకాలు, డిపాజిట్లు, సందర్శన వేళలు లేదా డిశ్చార్జ్ సమయాలను వెబ్‌సైట్‌లో అంచనా వేయబడవు; ప్రతి అంశాన్ని రిసెప్షన్‌తో నేరుగా నిర్ధారించుకోండి.'
                : 'Specific room categories, tariff estimates, visiting policies, and discharge formalities are confirmed directly by reception.'}
            </p>
            {hasGuidanceImage && guidanceAsset && (
              <div className="pt-2">
                <MedicalImage
                  asset={guidanceAsset}
                  locale={locale}
                  sizes="(max-width: 1024px) 100vw, 40vw"
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <ClinicalInfoFrame tone="white">
              <ul className="divide-y divide-border-hairline">
                {ADMISSION_ENQUIRY_POINTS.map((point, index) => (
                  <li key={index} className="flex items-start gap-3 py-4 text-body-sm text-navy-brand">
                    <ClipboardCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                      aria-hidden="true"
                    />
                    <span>{point[locale]}</span>
                  </li>
                ))}
              </ul>
            </ClinicalInfoFrame>
          </div>
        </div>
      </EditorialSection>

      <EditorialSection surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'సందేహాలు' : 'ADMISSION FAQS'}
              title={
                isTelugu ? 'అడ్మిషన్ & బీమా ప్రశ్నలు' : 'Questions about hospital admission'
              }
            />
          </div>
          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={[admissionFaqs[0]?.id ?? 'faq-admission-beds-central']}
              items={admissionFaqs.map((faq) => ({
                id: faq.id,
                title: faq.question[locale],
                content: faq.answer[locale],
              }))}
            />
          </div>
        </div>
      </EditorialSection>

      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <HospitalContactPanel locale={locale} />
          </div>
          <div className="lg:col-span-5">
            <ConsultationCta variant="reception" />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
