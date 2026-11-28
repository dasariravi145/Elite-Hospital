'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Clock,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById } from '@/content/images';
import { listPublishedCentralFaqs } from '@/features/faqs/faq-search';
import { useLanguage } from '@/hooks/use-language';
import { ContactEnquiryPanel } from '@/components/contact/contact-enquiry-panel';
import { MedicalImage } from '@/components/medical/medical-image';
import { EmergencyContact } from '@/components/shared/emergency-contact';
import { EditorialReveal, ImageReveal } from '@/components/shared/motion-primitives';
import { EditorialAccordion } from '@/components/ui/accordion';
import { VerificationBadge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { ClinicalInfoFrame, EditorialSection } from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

export function ContactPageView() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const [mapPreviewExpanded, setMapPreviewExpanded] = useState(false);

  const exteriorAsset = getImageAssetById('img-hospital-exterior');
  const contactFaqs = listPublishedCentralFaqs().filter((faq) =>
    ['general-hospital', 'consultations-appointments', 'emergency-assistance'].includes(
      faq.category,
    ),
  );

  return (
    <>
      {/* 01: Split Architectural Contact Hero */}
      <section
        aria-labelledby="contact-page-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.publicPages.contact,
                href: '/contact',
                isImplemented: true,
              },
            ]}
          />

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-12">
            <EditorialReveal className="lg:col-span-6">
              <div className="flex flex-col gap-5">
                <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
                  <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                  <span>
                    {isTelugu ? 'ఎలైట్ హాస్పిటల్ సంప్రదింపు' : 'CONTACT ELITE HOSPITAL'}
                  </span>
                </div>

                <h1
                  id="contact-page-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu
                    ? 'మీ సందర్శన ప్రణాళికకు సహాయం చేయడానికి మేము సిద్ధంగా ఉన్నాము.'
                    : "We're here to help you plan your visit."}
                </h1>

                <VerificationBadge
                  status={HOSPITAL_CONFIG.address.verification.verificationStatus}
                  provisionalLabel={dict.common.provisionalBadge}
                />

                <div className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-6">
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-1 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
                    <div>
                      <p className="font-heading text-body font-semibold text-navy-brand">
                        {isTelugu ? HOSPITAL_CONFIG.teluguName : HOSPITAL_CONFIG.brandName}
                      </p>
                      <p className="mt-1 text-body-sm text-ink-secondary">
                        {HOSPITAL_CONFIG.address.formatted[locale]}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 border-t border-border-hairline pt-4">
                    <Phone className="mt-1 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
                    <div>
                      <p className="text-caption font-semibold uppercase tracking-[0.08em] text-ink-muted">
                        {isTelugu ? 'సాధారణ ఆసుపత్రి ఫోన్' : 'General Hospital Phone'}
                      </p>
                      <p className="mt-0.5 font-heading text-title-sm font-semibold text-navy-brand">
                        {HOSPITAL_CONFIG.contact.primaryDisplay} (
                        {HOSPITAL_CONFIG.contact.internationalDisplay})
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 border-t border-border-hairline pt-4">
                    <Clock className="mt-1 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
                    <div className="text-body-sm text-ink-secondary">
                      <p className="font-semibold text-navy-brand">
                        {HOSPITAL_CONFIG.opdSchedule.operatingDays[locale]}
                      </p>
                      <p className="mt-0.5">
                        {HOSPITAL_CONFIG.opdSchedule.sessions
                          .map((s) => `${s.label[locale]}: ${s.displayRange[locale]}`)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3.5 pt-1">
                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                  >
                    <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>
                      {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                    </span>
                  </a>

                  <a
                    href={HOSPITAL_CONFIG.address.directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-3 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <Navigation className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                    <span>{dict.common.getDirections}</span>
                  </a>
                </div>
              </div>
            </EditorialReveal>

            <div className="space-y-6 lg:col-span-6">
              <ImageReveal>
                {exteriorAsset && (
                  <MedicalImage
                    asset={exteriorAsset}
                    locale={locale}
                    priority
                    showCaption
                    sizes="(max-width: 1024px) 100vw, 48vw"
                  />
                )}
              </ImageReveal>

              {/* Privacy-First Click-to-Activate Directions Panel (No Auto Map Scripts) */}
              <ClinicalInfoFrame
                tone="white"
                headingAs="h2"
                eyebrow={isTelugu ? 'ఆసుపత్రి మార్గం' : 'CAMPUS DIRECTIONS'}
                title={
                  isTelugu
                    ? "రెడ్డి అండ్ రెడ్డిస్ కాలనీ, తిరుపతి"
                    : "Reddy and Reddy's Colony, Tirupati"
                }
              >
                <p className="text-body-sm text-ink-secondary">
                  {isTelugu
                    ? 'మీ గోప్యతను కాపాడటానికి థర్డ్-పార్టీ మ్యాప్ స్క్రిప్ట్‌లు ఆటోమేటిక్‌గా లోడ్ చేయబడవు. Google Maps లో దారి చూడటానికి క్రింది బటన్‌ను ఎంచుకోండి.'
                    : 'Third-party map embeds are not automatically loaded on this page to protect visitor privacy and performance.'}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setMapPreviewExpanded((prev) => !prev)}
                  >
                    {isTelugu ? 'చిరునామా వివరాలను చూడండి' : 'View Directions Steps'}
                  </Button>

                  <a
                    href={HOSPITAL_CONFIG.address.directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-4 py-2 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                  >
                    <Navigation className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>{dict.common.getDirections}</span>
                  </a>
                </div>

                {mapPreviewExpanded && (
                  <div className="mt-4 border-t border-border-hairline pt-3 text-caption text-ink-secondary">
                    <p>{HOSPITAL_CONFIG.address.formatted[locale]}</p>
                    <p className="mt-1">
                      {isTelugu
                        ? `సందేహాల కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
                        : `Need arrival help? Call ${HOSPITAL_CONFIG.contact.primaryDisplay}.`}
                    </p>
                  </div>
                )}
              </ClinicalInfoFrame>
            </div>
          </div>
        </Container>
      </section>

      {/* Enquiry Channels Directory */}
      <EditorialSection surface="white">
        <div className="space-y-8">
          <SectionHeading
            eyebrow={isTelugu ? 'విచారణ విభాగాలు' : 'DEPARTMENT ENQUIRIES'}
            title={
              isTelugu ? 'సంప్రదింపు మరియు విచారణ మార్గాలు' : 'How we can assist you by phone'
            }
          />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            <ClinicalInfoFrame tone="ivory" title={isTelugu ? 'సాధారణ & ఓపీడీ విచారణలు' : 'Consultation Enquiries'}>
              <p className="text-body-sm text-ink-secondary">
                {isTelugu
                  ? 'డాక్టర్ ఓపీడీ వేళలు మరియు విభాగాల సమాచారం.'
                  : 'Confirm speciality OPD timings and consultant availability.'}
              </p>
              <div className="mt-2 flex flex-wrap gap-3">
                <Link href="/doctors" className="inline-flex min-h-[44px] items-center gap-1 text-caption font-semibold text-emerald-brand hover:underline">
                  <span>{dict.common.findDoctor}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link href="/appointments/status" className="inline-flex min-h-[44px] items-center gap-1 text-caption font-semibold text-navy-brand hover:text-emerald-brand hover:underline">
                  <span>{isTelugu ? 'అపాయింట్మెంట్ స్థితి' : 'Track Appointment'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </ClinicalInfoFrame>

            <ClinicalInfoFrame tone="ivory" title={isTelugu ? 'అడ్మిషన్ విచారణలు' : 'Admission Enquiries'}>
              <p className="text-body-sm text-ink-secondary">
                {isTelugu
                  ? 'పడకల లభ్యత మరియు అడ్మిషన్ పత్రాల సమాచారం.'
                  : 'Verify inpatient room availability and admission procedures.'}
              </p>
              <Link href="/admission" className="mt-2 inline-flex min-h-[44px] items-center gap-1 text-caption font-semibold text-emerald-brand hover:underline">
                <span>{dict.publicPages.admission}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </ClinicalInfoFrame>

            <ClinicalInfoFrame tone="ivory" title={isTelugu ? 'బీమా & బిల్లింగ్' : 'Insurance Enquiries'}>
              <p className="text-body-sm text-ink-secondary">
                {isTelugu
                  ? 'బీమా పత్రాలు మరియు బిల్లింగ్ వివరాలు.'
                  : 'Check billing desk and insurance documentation enquiries.'}
              </p>
              <Link href="/insurance" className="mt-2 inline-flex min-h-[44px] items-center gap-1 text-caption font-semibold text-emerald-brand hover:underline">
                <span>{dict.publicPages.insurance}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </ClinicalInfoFrame>

            <ClinicalInfoFrame tone="ivory" title={isTelugu ? 'అత్యవసర సహాయం' : 'Emergency Guidance'}>
              <p className="text-body-sm text-ink-secondary">
                {isTelugu
                  ? 'ప్రాణాపాయ స్థితిలో 112 కు కాల్ చేయండి.'
                  : 'Call 112 immediately for life-threatening medical emergencies.'}
              </p>
              <Link href="/emergency" className="mt-2 inline-flex min-h-[44px] items-center gap-1 text-caption font-semibold text-emergency-red hover:underline">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dict.treatments.emergencyAssistance}</span>
              </Link>
            </ClinicalInfoFrame>
          </div>

          <EmergencyContact locale={locale} showEmergencyRouteAction />
        </div>
      </EditorialSection>

      {/* Contact Enquiry Interface */}
      <EditorialSection surface="ivory" withTopDivider>
        <ContactEnquiryPanel />
      </EditorialSection>

      {/* FAQs */}
      <EditorialSection surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'ప్రశ్నలు' : 'CONTACT FAQS'}
              title={
                isTelugu ? 'సంప్రదింపు & సందర్శన ప్రశ్నలు' : 'Questions before contacting us'
              }
            />
          </div>
          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={[contactFaqs[0]?.id ?? 'faq-location-central']}
              items={contactFaqs.map((faq) => ({
                id: faq.id,
                title: faq.question[locale],
                content: faq.answer[locale],
              }))}
            />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
