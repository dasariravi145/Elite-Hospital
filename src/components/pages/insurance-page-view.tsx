'use client';

import Link from 'next/link';
import { ArrowRight, CheckCircle2, Phone, ReceiptText } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { INSURANCE_ENQUIRY_TOPICS } from '@/content/insurance';
import { listPublishedCentralFaqs } from '@/features/faqs/faq-search';
import { useLanguage } from '@/hooks/use-language';
import type { InsuranceProviderPublicDTO } from '@/types/public-pages';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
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

export interface InsurancePageViewProps {
  approvedProviders: ReadonlyArray<InsuranceProviderPublicDTO>;
}

export function InsurancePageView({ approvedProviders }: InsurancePageViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const heroAsset = getImageAssetById('img-appointments-welcome');
  const hasHeroImage = Boolean(heroAsset && isImageAssetRenderable(heroAsset));

  const insuranceFaqs = listPublishedCentralFaqs().filter((faq) =>
    ['insurance-billing', 'admission-discharge'].includes(faq.category),
  );

  return (
    <>
      <section
        aria-labelledby="insurance-page-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.publicPages.insurance,
                href: '/insurance',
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
                    {isTelugu ? 'ఆరోగ్య బీమా మరియు బిల్లింగ్' : 'INSURANCE AND BILLING'}
                  </span>
                </div>

                <h1
                  id="insurance-page-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu
                    ? 'ఆసుపత్రి సందర్శనకు ముందు స్పష్టమైన సమాచారం.'
                    : 'Clarity before your hospital visit.'}
                </h1>

                <p className="max-w-reading text-body-lg text-ink-secondary">
                  {isTelugu
                    ? 'ఆరోగ్య బీమా పత్రాలు, చికిత్స బిల్లింగ్ లేదా అడ్మిషన్ ఖర్చుల గురించి సందేహాల కోసం దయచేసి ఎలైట్ హాస్పిటల్ రిసెప్షన్ బృందంతో మాట్లాడండి.'
                    : 'For questions about insurance documentation, treatment-related billing or hospital admission expenses, speak to the Elite Hospital reception team.'}
                </p>

                <div className="flex flex-wrap gap-3 pt-2">
                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                  >
                    <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>
                      {dict.common.speakToTeam}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                    </span>
                  </a>

                  <Link
                    href="/admission"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-3 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <span>{dict.publicPages.admission}</span>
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
        </Container>
      </section>

      {/* Approved Insurers (when verified) OR Honest Verification-Aware Notice */}
      <EditorialSection surface="white">
        {approvedProviders.length > 0 ? (
          <div className="space-y-6">
            <SectionHeading
              eyebrow={isTelugu ? 'ఆమోదించబడిన బీమా సంస్థలు' : 'APPROVED PROVIDERS'}
              title={
                isTelugu
                  ? 'ధృవీకరించబడిన ఆరోగ్య బీమా విభాగాలు'
                  : 'Confirmed insurance provider listings'
              }
            />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {approvedProviders.map((provider) => (
                <ClinicalInfoFrame
                  key={provider.id}
                  tone="ivory"
                  title={provider.name[locale]}
                >
                  <p className="text-body-sm text-ink-secondary">
                    {provider.cashlessEligibilityNote[locale]}
                  </p>
                  <p className="mt-2 text-caption text-ink-muted">
                    {provider.reimbursementNote[locale]}
                  </p>
                </ClinicalInfoFrame>
              ))}
            </div>
          </div>
        ) : (
          <ClinicalInfoFrame
            tone="sage"
            eyebrow={isTelugu ? 'సమాచార స్థితి' : 'BILLING DESK CONFIRMATION REQUIRED'}
            title={
              isTelugu
                ? 'బీమా ప్యానెల్‌లు మరియు క్యాష్‌లెస్ వివరాలను రిసెప్షన్‌లో నిర్ధారించుకోండి'
                : 'Insurance networks and cashless availability must be confirmed directly'
            }
          >
            <div className="space-y-3 text-body-sm text-ink-secondary">
              <p>
                {isTelugu
                  ? 'ఆమోదించబడిన ప్రైవేట్ బీమా సంస్థలు, TPA భాగస్వామ్యాలు లేదా ప్రభుత్వ ఆరోగ్య పథకాల జాబితా వెబ్‌సైట్‌లో ప్రచురించబడలేదు.'
                  : 'Confirmed insurance partnerships, TPA tie-ups, corporate panels, and government health schemes are not published online without written management approval.'}
              </p>
              <p>
                {isTelugu
                  ? `దయచేసి ఆన్‌లైన్‌లో బీమా పాలసీ నంబర్లు ఇవ్వకండి; బదులుగా ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
                  : `Do not share insurance policy numbers publicly. Call reception on ${HOSPITAL_CONFIG.contact.primaryDisplay} before admission for verified billing assistance.`}
              </p>
            </div>
          </ClinicalInfoFrame>
        )}
      </EditorialSection>

      {/* Structured Enquiry Topics */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="space-y-8">
          <SectionHeading
            eyebrow={isTelugu ? 'విచారణ అంశాలు' : 'WHAT TO ENQUIRE'}
            title={
              isTelugu
                ? 'రిసెప్షన్ మరియు బిల్లింగ్ విభాగ సహాయ అంశాలు'
                : 'Topics our billing and reception desk can assist with'
            }
          />
          <SignatureEditorialLine width="sm" />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {INSURANCE_ENQUIRY_TOPICS.map((topic) => (
              <div
                key={topic.id}
                className="flex flex-col gap-3 rounded-panel border border-border-hairline bg-clinical-white p-6"
              >
                <div className="flex items-center gap-3">
                  <ReceiptText className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                  <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
                    {topic.title[locale]}
                  </h2>
                </div>
                <p className="text-body-sm text-ink-secondary">{topic.description[locale]}</p>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2.5 text-caption text-ink-muted">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
            <span>
              {isTelugu
                ? 'ప్రయాణానికి ముందు అంచనా ఖర్చులు మరియు అవసరమైన పత్రాలను రిసెప్షన్ ద్వారా నిర్ధారించుకోవడం వలన అడ్మిషన్ సులభమవుతుంది.'
                : 'Checking billing documentation requirements beforehand helps make planned admission enquiries clearer for patients and attendants.'}
            </span>
          </div>
        </div>
      </EditorialSection>

      <EditorialSection surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'సందేహాలు' : 'BILLING & INSURANCE FAQS'}
              title={
                isTelugu ? 'బీమా & బిల్లింగ్ ప్రశ్నలు' : 'Common insurance and billing questions'
              }
            />
          </div>
          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={[insuranceFaqs[0]?.id ?? 'faq-insurance-central']}
              items={insuranceFaqs.map((faq) => ({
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
