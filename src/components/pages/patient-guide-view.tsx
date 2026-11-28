'use client';

import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Phone,
  Pill,
  ReceiptText,
  Scan,
} from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { listPublishedCentralFaqs } from '@/features/faqs/faq-search';
import {
  ADMISSION_ENQUIRY_POINTS,
  FIRST_VISIT_JOURNEY_STEPS,
  PATIENT_VISIT_CHECKLIST_ITEMS,
} from '@/content/patient-guide';
import { useLanguage } from '@/hooks/use-language';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { MedicalImage } from '@/components/medical/medical-image';
import { OpdScheduleBlock } from '@/components/medical/opd-schedule-block';
import { EmergencyContact } from '@/components/shared/emergency-contact';
import { EditorialReveal, ImageReveal } from '@/components/shared/motion-primitives';
import { EditorialAccordion } from '@/components/ui/accordion';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { FeatureNavigation } from '@/components/ui/filter-controls';
import { SectionHeading } from '@/components/ui/section-heading';

export function PatientGuidePageView() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const heroAsset = getImageAssetById('img-patient-guide-assistance');
  const hasHeroImage = Boolean(heroAsset && isImageAssetRenderable(heroAsset));

  const guideFaqs = listPublishedCentralFaqs().filter((faq) =>
    ['consultations-appointments', 'general-hospital', 'admission-discharge'].includes(
      faq.category,
    ),
  );

  const tocItems = [
    { id: 'first-visit', label: isTelugu ? 'మొదటి సందర్శన' : 'First Visit Steps', href: '#first-visit' },
    { id: 'checklist', label: isTelugu ? 'సందర్శన జాబితా' : 'Visit Checklist', href: '#checklist' },
    { id: 'opd-timings', label: isTelugu ? 'ఓపీడీ వేళలు' : 'OPD Timings', href: '#opd-timings' },
    { id: 'admission-support', label: isTelugu ? 'అడ్మిషన్ & బీమా' : 'Admission & Billing', href: '#admission-support' },
    { id: 'campus-support', label: isTelugu ? 'ఫార్మసీ, ఎక్స్-రే & యాక్సెస్' : 'Services & Access', href: '#campus-support' },
    { id: 'guide-faqs', label: isTelugu ? 'ప్రశ్నలు' : 'FAQs', href: '#guide-faqs' },
  ];

  return (
    <>
      {/* 01: Editorial Hero + Accessible In-Page Table of Contents */}
      <section
        aria-labelledby="patient-guide-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-12 pt-6 sm:pb-16 sm:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.publicPages.patientGuide,
                href: '/patient-guide',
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
                    {isTelugu
                      ? 'రోగులు మరియు సందర్శకుల సమాచారం'
                      : 'PATIENT AND VISITOR INFORMATION'}
                  </span>
                </div>

                <h1
                  id="patient-guide-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu
                    ? 'మీ సందర్శనకు ముందు అవసరమైనవన్నీ.'
                    : 'Everything you need before your visit.'}
                </h1>

                <p className="max-w-reading text-body-lg text-ink-secondary">
                  {isTelugu
                    ? 'ఎలైట్ హాస్పిటల్ లో వైద్య సంప్రదింపు, ఆసుపత్రిలో చేరిక లేదా సందర్శనకు సిద్ధం కావడానికి ఉపయోగపడే ఆచరణాత్మక సమాచారాన్ని ఇక్కడ తెలుసుకోండి.'
                    : 'Find practical information to help you prepare for a consultation, hospital admission or visit to Elite Hospital.'}
                </p>

                <div className="flex flex-wrap gap-3 pt-2">
                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                  >
                    <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>
                      {dict.common.speakToTeam}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                    </span>
                  </a>

                  <Link
                    href="/specialities"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <span>{dict.navigation.viewAllSpecialities}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </EditorialReveal>

            {hasHeroImage && heroAsset && (
              <ImageReveal className="lg:col-span-6">
                <MedicalImage
                  asset={heroAsset}
                  locale={locale}
                  priority
                  sizes="(max-width: 1024px) 100vw, 48vw"
                />
              </ImageReveal>
            )}
          </div>

          <div className="mt-10">
            <FeatureNavigation
              items={tocItems}
              label={isTelugu ? 'పేజీ విభాగాలు' : 'Patient guide contents'}
            />
          </div>
        </Container>
      </section>

      {/* 02 & 03: Planning Your First Visit — 6-Step Journey */}
      <EditorialSection id="first-visit" surface="white">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'మొదటి సందర్శన మార్గదర్శి' : 'FIRST VISIT JOURNEY'}
              title={
                isTelugu
                  ? 'మీ వైద్య సంప్రదింపు ప్రణాళిక 6 దశలలో'
                  : 'Planning your consultation step by step'
              }
              subtitle={
                isTelugu
                  ? 'ఇవి సాధారణ సందర్శన సూచనలు మాత్రమే; అపాయింట్‌మెంట్‌లు ఆసుపత్రి రిసెప్షన్ నిర్ధారణ తర్వాతే ఖరారవుతాయి.'
                  : 'General visit guidance for patients and families. Requested appointments require reception confirmation.'
              }
            />
            <SignatureEditorialLine width="sm" />
          </div>

          <div className="lg:col-span-7">
            <ol className="divide-y divide-border-hairline border-y border-border-hairline">
              {FIRST_VISIT_JOURNEY_STEPS.map((step) => (
                <li key={step.stepNumber} className="flex items-start gap-5 py-5">
                  <span className="shrink-0 pt-1 font-heading text-caption font-semibold uppercase tracking-[0.08em] text-gold-ink">
                    {step.stepNumber}
                  </span>
                  <div className="space-y-1.5">
                    <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
                      {step.title[locale]}
                    </h2>
                    <p className="text-body-sm text-ink-secondary">{step.detail[locale]}</p>
                    {step.actionHref && step.actionLabel && (
                      <Link
                        href={step.actionHref}
                        className="inline-flex items-center gap-1 text-caption font-semibold text-emerald-brand hover:underline"
                      >
                        <span>{step.actionLabel[locale]}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </EditorialSection>

      {/* 04 & 05: Appointment Checklist (No Aadhaar required) & General OPD Timings */}
      <EditorialSection id="checklist" surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-6">
            <ClinicalInfoFrame
              tone="white"
              eyebrow={isTelugu ? 'సందర్శన జాబితా' : 'PREPARATION CHECKLIST'}
              title={
                isTelugu
                  ? 'మీ సంప్రదింపుకు ఏమి తీసుకురావాలి'
                  : 'General items to carry for your visit'
              }
            >
              <ul className="space-y-3 text-body-sm text-ink-secondary">
                {PATIENT_VISIT_CHECKLIST_ITEMS.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <ClipboardCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                      aria-hidden="true"
                    />
                    <span>{item[locale]}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-border-hairline pt-3 text-caption text-ink-muted">
                {isTelugu
                  ? 'ఇవి సాధారణ సూచనలు మాత్రమే. వైద్యుల ప్రత్యక్ష సూచన లేకుండా ఆహారం లేదా మందులను మార్చుకోవద్దు; ఆన్‌లైన్‌లో వైద్య నివేదికలు అప్‌లోడ్ చేయబడవు.'
                  : 'General preparation suggestions rather than mandatory policy rules. Do not fast or adjust medicines unless advised by your doctor.'}
              </p>
            </ClinicalInfoFrame>
          </div>

          <div id="opd-timings" className="space-y-4 lg:col-span-6">
            <OpdScheduleBlock locale={locale} />
            <p className="px-1 text-caption text-ink-muted">
              {isTelugu
                ? 'గమనిక: సాధారణ ఓపీడీ వేళలు వైద్యుల వ్యక్తిగత సమయాలు లేదా అత్యవసర విభాగ వేళలను సూచించవు.'
                : 'General OPD hours do not establish individual specialist availability or separate emergency department hours.'}
            </p>
          </div>
        </div>
      </EditorialSection>

      {/* 06–08: Admission, Patient Attendants & Insurance/Billing */}
      <EditorialSection id="admission-support" surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <ClinicalInfoFrame
            tone="ivory"
            eyebrow={isTelugu ? 'ఆసుపత్రిలో చేరిక' : 'HOSPITAL ADMISSION & ATTENDANTS'}
            title={
              isTelugu
                ? 'అడ్మిషన్ మరియు సహాయకుల విచారణలు'
                : 'Admission and attendant guidance'
            }
          >
            <ul className="space-y-2.5 text-body-sm text-ink-secondary">
              {ADMISSION_ENQUIRY_POINTS.map((point, index) => (
                <li key={index} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                    aria-hidden="true"
                  />
                  <span>{point[locale]}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/admission"
              className="mt-5 inline-flex min-h-[40px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
            >
              <span>
                {isTelugu ? 'అడ్మిషన్ సమాచారం చూడండి' : 'Open Hospital Admission Information'}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </ClinicalInfoFrame>

          <ClinicalInfoFrame
            tone="ivory"
            eyebrow={isTelugu ? 'ఆరోగ్య బీమా & బిల్లింగ్' : 'INSURANCE & BILLING'}
            title={
              isTelugu
                ? 'బీమా పత్రాలు మరియు బిల్లింగ్ విచారణ'
                : 'Insurance and billing assistance'
            }
          >
            <p className="text-body-sm text-ink-secondary">
              {isTelugu
                ? `ఆమోదించబడిన బీమా సంస్థలు, క్యాష్‌లెస్ విధానం మరియు డిశ్చార్జ్ బిల్లింగ్ వివరాల కోసం ఆసుపత్రికి వచ్చే ముందు ${HOSPITAL_CONFIG.contact.primaryDisplay} వద్ద రిసెప్షన్‌ను సంప్రదించండి.`
                : `Insurance partnerships and cashless eligibility are confirmed directly by reception rather than assumed online. Call ${HOSPITAL_CONFIG.contact.primaryDisplay} for billing desk enquiries prior to planned admission.`}
            </p>
            <Link
              href="/insurance"
              className="mt-5 inline-flex min-h-[40px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
            >
              <ReceiptText className="h-4 w-4" aria-hidden="true" />
              <span>
                {isTelugu ? 'ఆరోగ్య బీమా & బిల్లింగ్ పేజీ చూడండి' : 'View Insurance & Billing Enquiries'}
              </span>
            </Link>
          </ClinicalInfoFrame>
        </div>
      </EditorialSection>

      {/* 09–11: Pharmacy, X-ray, Accessibility & Emergency Access */}
      <EditorialSection id="campus-support" surface="ivory" withTopDivider>
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <ClinicalInfoFrame tone="white" title={isTelugu ? 'ఫార్మసీ సేవలు' : 'On-Campus Pharmacy'}>
              <p className="text-body-sm text-ink-secondary">
                {isTelugu
                  ? 'ప్రాంగణంలో ఫార్మసీ సేవలు జాబితాలో ఉన్నాయి (తాత్కాలికం). పని వేళల కోసం రిసెప్షన్‌కు కాల్ చేయండి.'
                  : 'Listed on campus (provisional). Call reception to confirm dispensing hours.'}
              </p>
              <Link
                href="/facilities#pharmacy"
                className="mt-3 inline-flex items-center gap-1.5 text-caption font-semibold text-emerald-brand hover:underline"
              >
                <Pill className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isTelugu ? 'సౌకర్యాలు చూడండి' : 'View Facilities'}</span>
              </Link>
            </ClinicalInfoFrame>

            <ClinicalInfoFrame tone="white" title={isTelugu ? 'ఎక్స్-రే సేవలు' : 'X-ray Services'}>
              <p className="text-body-sm text-ink-secondary">
                {isTelugu
                  ? 'ఎక్స్-రే సేవలు ఆసుపత్రి జాబితాలో ఉన్నాయి (తాత్కాలికం). రిఫరల్ వివరాల కోసం రిసెప్షన్‌ను సంప్రదించండి.'
                  : 'Listed diagnostic imaging service (provisional). Confirm referral notes with reception.'}
              </p>
              <Link
                href="/facilities#x-ray"
                className="mt-3 inline-flex items-center gap-1.5 text-caption font-semibold text-emerald-brand hover:underline"
              >
                <Scan className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isTelugu ? 'ఎక్స్-రే సమాచారం' : 'X-ray Details'}</span>
              </Link>
            </ClinicalInfoFrame>

            <ClinicalInfoFrame tone="white" title={isTelugu ? 'అందరికీ అందుబాటు' : 'Accessibility Support'}>
              <p className="text-body-sm text-ink-secondary">
                {isTelugu
                  ? 'వెబ్‌సైట్ మరియు క్యాంపస్ ప్రాంగణ సహాయ సమాచారం కోసం మా యాక్సెసిబిలిటీ పేజీని చూడండి.'
                  : 'Review digital WCAG 2.2 AA design goals or call reception ahead of travel for campus assistance enquiries.'}
              </p>
              <Link
                href="/accessibility"
                className="mt-3 inline-flex items-center gap-1.5 text-caption font-semibold text-emerald-brand hover:underline"
              >
                <span>{dict.publicPages.accessibility}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </ClinicalInfoFrame>
          </div>

          <EmergencyContact locale={locale} showEmergencyRouteAction />
        </div>
      </EditorialSection>

      {/* 12–14: FAQs, Contact & Consultation CTA */}
      <EditorialSection id="guide-faqs" surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'సందేహాలు' : 'PATIENT GUIDE FAQS'}
              title={
                isTelugu ? 'సందర్శకుల సాధారణ ప్రశ్నలు' : 'Common visit preparation questions'
              }
            />
          </div>
          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={[guideFaqs[0]?.id ?? 'faq-opd-timings-central']}
              items={guideFaqs.map((faq) => ({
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
          <div className="space-y-3 lg:col-span-5">
            <ConsultationCta variant="contextual" />
            <Link
              href="/appointments/status"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
            >
              <span>
                {isTelugu
                  ? 'ఇప్పటికే ఉన్న అపాయింట్మెంట్ స్థితిని తనిఖీ చేయండి'
                  : 'Already submitted a request? Track Appointment'}
              </span>
              <ArrowRight className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
