'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BedDouble,
  ClipboardCheck,
  HeartPulse,
  Phone,
  Pill,
  Scan,
} from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getApprovedGalleryAssets } from '@/content/gallery';
import { getImageAssetById } from '@/content/images';
import { FACILITIES_PAGE_CONTENT } from '@/content/pages';
import { useLanguage } from '@/hooks/use-language';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import {
  HospitalContactPanel,
  PatientGuidancePanel,
} from '@/components/medical/hospital-info-panels';
import { MedicalIconWrapper } from '@/components/medical/medical-icon-wrapper';
import { FacilityImage, MedicalImage } from '@/components/medical/medical-image';
import { EmergencyContact } from '@/components/shared/emergency-contact';
import { EditorialAccordion } from '@/components/ui/accordion';
import { VerificationBadge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { FeatureNavigation } from '@/components/ui/filter-controls';
import { SectionHeading } from '@/components/ui/section-heading';

export function FacilitiesPageView() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const roomAsset = getImageAssetById('img-patient-rooms');
  const approvedGalleryPhotos = getApprovedGalleryAssets().slice(0, 3);

  const sectionAnchors = [
    {
      id: 'capacity',
      label: isTelugu ? 'పడకల సామర్థ్యం' : 'Bed Capacity',
      href: '#capacity',
    },
    {
      id: 'inpatient',
      label: isTelugu ? 'ఇన్‌పేషెంట్ సేవలు' : 'Inpatient Care',
      href: '#inpatient',
    },
    {
      id: 'icu',
      label: isTelugu ? 'ఐసీయూ సమాచారం' : 'Intensive Care',
      href: '#icu',
    },
    {
      id: 'pharmacy',
      label: isTelugu ? 'ఫార్మసీ' : 'Pharmacy',
      href: '#pharmacy',
    },
    {
      id: 'xray',
      label: isTelugu ? 'ఎక్స్-రే' : 'X-ray',
      href: '#x-ray',
    },
    {
      id: 'emergency',
      label: isTelugu ? 'అత్యవసర సహాయం' : 'Emergency',
      href: '#emergency',
    },
    {
      id: 'faqs',
      label: isTelugu ? 'ప్రశ్నలు' : 'FAQs',
      href: '#facilities-faq',
    },
  ];

  return (
    <>
      {/* 01 & 02: Distinct Soft-Sage/White Facilities Hero with Section Jump Nav */}
      <section
        aria-labelledby="facilities-page-heading"
        className="border-b border-border-hairline bg-sage-brand/35 pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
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
                label: FACILITIES_PAGE_CONTENT.breadcrumbLabel[locale],
                href: '/facilities',
                isImplemented: true,
              },
            ]}
          />

          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col gap-5 lg:col-span-6">
              <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
                <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                <span>{FACILITIES_PAGE_CONTENT.hero.eyebrow[locale]}</span>
              </div>

              <h1
                id="facilities-page-heading"
                className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
              >
                {FACILITIES_PAGE_CONTENT.hero.headline[locale]}
              </h1>

              <p className="max-w-reading text-body-lg text-ink-secondary">
                {FACILITIES_PAGE_CONTENT.hero.summary[locale]}
              </p>

              <div className="pt-2">
                <a
                  href={HOSPITAL_CONFIG.contact.telHref}
                  className="inline-flex min-h-[48px] items-center gap-2.5 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep"
                >
                  <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                  <span>
                    {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                  </span>
                </a>
              </div>
            </div>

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

          <div className="mt-10">
            <FeatureNavigation
              items={sectionAnchors}
              label={isTelugu ? 'సౌకర్యాల విభాగాలు' : 'Facilities sections'}
            />
          </div>
        </Container>
      </section>

      {/* 03: Hospital Capacity Overview */}
      <EditorialSection id="capacity" surface="white">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-5">
            <SectionHeading
              eyebrow={FACILITIES_PAGE_CONTENT.capacity.eyebrow[locale]}
              title={FACILITIES_PAGE_CONTENT.capacity.heading[locale]}
            />
            <p className="text-body-sm text-ink-secondary">
              {FACILITIES_PAGE_CONTENT.capacity.disclaimer[locale]}
            </p>
            <VerificationBadge
              status="provisional"
              provisionalLabel={dict.common.provisionalBadge}
              verifiedLabel={dict.common.verifiedBadge}
            />
          </div>

          <div className="lg:col-span-7">
            <dl className="grid grid-cols-1 divide-y divide-border-hairline rounded-panel border border-border-hairline bg-ivory-elevated sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="p-6 sm:p-8">
                <div className="flex items-center gap-3">
                  <MedicalIconWrapper tone="sage">
                    <BedDouble className="h-5 w-5" />
                  </MedicalIconWrapper>
                  <dt className="font-heading text-body font-semibold text-navy-brand">
                    {isTelugu ? 'మొత్తం ఆసుపత్రి పడకలు' : 'Total Hospital Beds'}
                  </dt>
                </div>
                <dd className="mt-4 font-heading text-title-lg font-semibold text-emerald-brand">
                  {HOSPITAL_CONFIG.capacity.totalHospitalBeds.verification
                    .verificationStatus === 'verified'
                    ? HOSPITAL_CONFIG.capacity.totalHospitalBeds.value
                    : isTelugu
                      ? 'రిసెప్షన్‌లో నిర్ధారించండి'
                      : 'Confirm via Desk'}
                </dd>
                <p className="mt-1.5 text-caption text-ink-muted">
                  {isTelugu
                    ? 'ప్రస్తుత లభ్యత కోసం రిసెప్షన్‌ను సంప్రదించండి.'
                    : 'Live bed availability must be confirmed with reception.'}
                </p>
              </div>

              <div className="p-6 sm:p-8">
                <div className="flex items-center gap-3">
                  <MedicalIconWrapper tone="ivory">
                    <HeartPulse className="h-5 w-5" />
                  </MedicalIconWrapper>
                  <dt className="font-heading text-body font-semibold text-navy-brand">
                    {isTelugu ? 'ఐసీయూ పడకలు' : 'Intensive Care (ICU) Beds'}
                  </dt>
                </div>
                <dd className="mt-4 font-heading text-title-lg font-semibold text-navy-brand">
                  {HOSPITAL_CONFIG.capacity.icuBeds.verification
                    .verificationStatus === 'verified'
                    ? HOSPITAL_CONFIG.capacity.icuBeds.value
                    : isTelugu
                      ? 'రిసెప్షన్‌లో నిర్ధారించండి'
                      : 'Confirm via Desk'}
                </dd>
                <p className="mt-1.5 text-caption text-ink-muted">
                  {isTelugu
                    ? 'ఐసీయూ లభ్యతను ముందే నిర్ధారించుకోవాలి.'
                    : 'ICU admission requires direct hospital confirmation.'}
                </p>
              </div>
            </dl>
          </div>
        </div>
      </EditorialSection>

      {/* 04: Inpatient Admission Information */}
      <EditorialSection id="inpatient" surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            <SectionHeading
              eyebrow={FACILITIES_PAGE_CONTENT.inpatient.eyebrow[locale]}
              title={FACILITIES_PAGE_CONTENT.inpatient.heading[locale]}
              subtitle={FACILITIES_PAGE_CONTENT.inpatient.intro[locale]}
            />

            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
            >
              <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
              <span>
                {isTelugu ? 'అడ్మిషన్ విచారణ: ' : 'Admission Desk: '}
                {HOSPITAL_CONFIG.contact.primaryDisplay}
              </span>
            </a>
          </div>

          <div className="lg:col-span-7">
            <ClinicalInfoFrame
              tone="white"
              title={
                isTelugu
                  ? 'రిసెప్షన్‌లో అడగగల అంశాలు'
                  : 'Enquiries our reception team assists with'
              }
            >
              <ul className="divide-y divide-border-hairline">
                {FACILITIES_PAGE_CONTENT.inpatient.enquiryTopics.map((topic, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-3 py-3.5 text-body-sm text-ink-secondary"
                  >
                    <ClipboardCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                      aria-hidden="true"
                    />
                    <span>{topic[locale]}</span>
                  </li>
                ))}
              </ul>
            </ClinicalInfoFrame>
          </div>
        </div>
      </EditorialSection>

      {/* 05: Intensive Care Information */}
      <EditorialSection id="icu" surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <SectionHeading
              eyebrow={FACILITIES_PAGE_CONTENT.icu.eyebrow[locale]}
              title={FACILITIES_PAGE_CONTENT.icu.heading[locale]}
            />
            <SignatureEditorialLine width="sm" />
            <p className="max-w-reading text-body text-ink-secondary">
              {FACILITIES_PAGE_CONTENT.icu.body[locale]}
            </p>
          </div>

          <div className="lg:col-span-5">
            <ClinicalInfoFrame tone="sage">
              <p className="font-heading text-body font-semibold text-navy-brand">
                {isTelugu
                  ? 'తక్షణ ఐసీయూ & అడ్మిషన్ నిర్ధారణ'
                  : 'Direct ICU Availability Confirmation'}
              </p>
              <p className="mt-2 text-body-sm text-ink-secondary">
                {isTelugu
                  ? 'దయచేసి రోగిని తరలించే ముందు ఆసుపత్రి ఫోన్ నంబర్ ద్వారా ప్రస్తుత ఐసీయూ పరిస్థితిని నిర్ధారించుకోండి.'
                  : 'Please call the hospital directly before patient transfer so staff can verify current ICU capacity and clinical readiness.'}
              </p>
              <a
                href={HOSPITAL_CONFIG.contact.telHref}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
              >
                <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
              </a>
            </ClinicalInfoFrame>
          </div>
        </div>
      </EditorialSection>

      {/* 06 & 07: Pharmacy & X-ray Support Services */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <article id="pharmacy" className="scroll-mt-24">
            <ClinicalInfoFrame tone="white" className="h-full">
              <div className="flex items-center justify-between gap-3 border-b border-border-hairline pb-4">
                <div className="flex items-center gap-3">
                  <MedicalIconWrapper tone="sage">
                    <Pill className="h-5 w-5" />
                  </MedicalIconWrapper>
                  <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                    {FACILITIES_PAGE_CONTENT.pharmacy.heading[locale]}
                  </h2>
                </div>
                <VerificationBadge
                  status="provisional"
                  provisionalLabel={isTelugu ? 'తాత్కాలికం' : 'Provisional'}
                />
              </div>

              <p className="mt-4 text-body-sm text-ink-secondary">
                {FACILITIES_PAGE_CONTENT.pharmacy.intro[locale]}
              </p>

              <ul className="mt-4 space-y-2 border-t border-border-hairline pt-4 text-body-sm text-ink-secondary">
                {FACILITIES_PAGE_CONTENT.pharmacy.topics.map((topic, index) => (
                  <li key={index}>• {topic[locale]}</li>
                ))}
              </ul>
            </ClinicalInfoFrame>
          </article>

          <article id="x-ray" className="scroll-mt-24">
            <ClinicalInfoFrame tone="white" className="h-full">
              <div className="flex items-center justify-between gap-3 border-b border-border-hairline pb-4">
                <div className="flex items-center gap-3">
                  <MedicalIconWrapper tone="ivory">
                    <Scan className="h-5 w-5" />
                  </MedicalIconWrapper>
                  <h2 className="font-heading text-title-md font-semibold text-navy-brand">
                    {FACILITIES_PAGE_CONTENT.xray.heading[locale]}
                  </h2>
                </div>
                <VerificationBadge
                  status="provisional"
                  provisionalLabel={isTelugu ? 'తాత్కాలికం' : 'Provisional'}
                />
              </div>

              <p className="mt-4 text-body-sm text-ink-secondary">
                {FACILITIES_PAGE_CONTENT.xray.intro[locale]}
              </p>

              <ul className="mt-4 space-y-2 border-t border-border-hairline pt-4 text-body-sm text-ink-secondary">
                {FACILITIES_PAGE_CONTENT.xray.topics.map((topic, index) => (
                  <li key={index}>• {topic[locale]}</li>
                ))}
              </ul>
            </ClinicalInfoFrame>
          </article>
        </div>
      </EditorialSection>

      {/* 08: Emergency Assistance */}
      <EditorialSection id="emergency" surface="white" withTopDivider>
        <div className="space-y-5">
          <SectionHeading
            eyebrow={isTelugu ? 'అత్యవసర సహాయం' : 'EMERGENCY GUIDANCE'}
            title={dict.common.emergencyPromptHeading}
            subtitle={
              isTelugu
                ? 'అత్యవసర సహాయం కోసం లాగిన్ లేదా అపాయింట్‌మెంట్ బుకింగ్ అవసరం లేదు.'
                : 'Emergency access requires no sign-in, chatbot interaction, or prior online booking.'
            }
          />
          <EmergencyContact locale={locale} showEmergencyRouteAction />
        </div>
      </EditorialSection>

      {/* 09 & 10: Patient & Attendant Visit Guidance + Facilities Gallery Preview */}
      <EditorialSection id="visit-guidance" surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-7">
            <PatientGuidancePanel
              locale={locale}
              title={FACILITIES_PAGE_CONTENT.visitGuidance.heading[locale]}
              points={FACILITIES_PAGE_CONTENT.visitGuidance.points.map(
                (item) => item[locale],
              )}
            />
            <p className="mt-3 text-caption text-ink-muted">
              {FACILITIES_PAGE_CONTENT.visitGuidance.disclaimer[locale]}
            </p>
          </div>

          <div className="lg:col-span-5">
            <ClinicalInfoFrame
              tone="white"
              eyebrow={isTelugu ? 'చిత్రమాలిక' : 'CAMPUS PHOTOGRAPHY'}
              title={
                isTelugu ? 'ఆసుపత్రి ఫోటో గ్యాలరీ' : 'Hospital Photo Gallery'
              }
            >
              {approvedGalleryPhotos.length > 0 ? (
                <div className="grid grid-cols-1 gap-4">
                  {approvedGalleryPhotos.map((asset) => (
                    <MedicalImage
                      key={asset.id}
                      asset={asset}
                      locale={locale}
                      showCaption
                    />
                  ))}
                </div>
              ) : (
                <p className="text-body-sm text-ink-secondary">
                  {isTelugu
                    ? 'ఆసుపత్రి యాజమాన్యం ఆమోదించిన అసలైన ప్రాంగణ ఛాయాచిత్రాలు చిత్రమాలిక పేజీలో ప్రచురించబడతాయి.'
                    : 'Only verified photographs of real Elite Hospital spaces are published in our gallery once management approval is completed.'}
                </p>
              )}

              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/gallery"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-4 py-2 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                >
                  <span>
                    {isTelugu ? 'చిత్రమాలిక చూడండి' : 'Visit Photo Gallery'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/about"
                  className="inline-flex min-h-[44px] items-center gap-2 px-2 py-2 text-body-sm font-semibold text-emerald-brand hover:underline"
                >
                  <span>
                    {isTelugu ? 'ఆసుపత్రి గురించి' : 'About Elite Hospital'}
                  </span>
                </Link>
              </div>
            </ClinicalInfoFrame>
          </div>
        </div>
      </EditorialSection>

      {/* 11: Facilities-Related FAQs */}
      <EditorialSection id="facilities-faq" surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'సౌకర్యాల ప్రశ్నలు' : 'FACILITIES FAQS'}
              title={
                isTelugu
                  ? 'సదుపాయాలు మరియు అడ్మిషన్ సందేహాలు'
                  : 'Common questions about facilities and admission'
              }
              subtitle={
                isTelugu
                  ? 'అదనపు వివరాల కోసం రిసెప్షన్ 077998 10077 ను సంప్రదించండి.'
                  : `For items awaiting formal confirmation, please call reception at ${HOSPITAL_CONFIG.contact.primaryDisplay}.`
              }
            />
          </div>

          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={['fac-admission']}
              items={FACILITIES_PAGE_CONTENT.faqs.map((faq) => ({
                id: faq.id,
                title: faq.question[locale],
                content: faq.answer[locale],
              }))}
            />
          </div>
        </div>
      </EditorialSection>

      {/* 12: Contact & Consultation CTA */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <HospitalContactPanel locale={locale} />
          </div>
          <div className="space-y-5 lg:col-span-6">
            <SectionHeading
              title={
                isTelugu
                  ? 'సందర్శన లేదా సంప్రదింపు ఏర్పాటు చేసుకోండి'
                  : 'Plan your hospital visit'
              }
              subtitle={
                isTelugu
                  ? 'ఓపీడీ సమయాలు, అడ్మిషన్ లేదా ఫార్మసీ సమాచారం కోసం రిసెప్షన్‌తో మాట్లాడండి.'
                  : 'Reach our reception team for OPD consultation timings or facility enquiries.'
              }
            />
            <ConsultationCta variant="primary" showReceptionPhone />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
