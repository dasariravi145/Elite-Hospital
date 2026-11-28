'use client';

import Link from 'next/link';
import { ArrowRight, CheckCircle2, Info, Phone, ShieldCheck } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { getSpecialityBySlug } from '@/content/specialities';
import {
  TREATMENT_MEDICAL_SAFETY_NOTICE,
  UNAVAILABLE_TREATMENT_PRICE_NOTICE,
} from '@/content/treatment-details';
import { formatTreatmentPriceMinorUnits } from '@/features/treatments/treatment-publication-policy';
import { useLanguage } from '@/hooks/use-language';
import { cn } from '@/lib/cn';
import {
  buildMedicalProcedureStructuredData,
  serializeStructuredDataJsonLd,
} from '@/lib/seo/structured-data';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { TreatmentPublicDTO } from '@/types/treatments';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { ConsultantDirectoryCard } from '@/components/doctors/consultant-directory-card';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { MedicalImage } from '@/components/medical/medical-image';
import { SpecialityIcon } from '@/components/medical/speciality-icon';
import { EditorialReveal, ImageReveal } from '@/components/shared/motion-primitives';
import { TreatmentConsultationPanel } from '@/components/treatments/treatment-consultation-panel';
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

export interface TreatmentDetailViewProps {
  treatment: TreatmentPublicDTO;
  relatedTreatments: ReadonlyArray<TreatmentPublicDTO>;
  verifiedConsultants: ReadonlyArray<ConsultantPublicDTO>;
}

export function TreatmentDetailView({
  treatment,
  relatedTreatments,
  verifiedConsultants,
}: TreatmentDetailViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const heroAsset = getImageAssetById(treatment.primaryImageAssetId);
  const supportingAsset = treatment.supportingImageAssetIds
    .map((id) => getImageAssetById(id))
    .find(
      (asset): asset is NonNullable<typeof asset> =>
        Boolean(asset && asset.id !== heroAsset?.id && isImageAssetRenderable(asset)),
    );
  const linkedSpecialities = treatment.relatedSpecialitySlugs
    .map((slug) => getSpecialityBySlug(slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const procedureJsonLd = buildMedicalProcedureStructuredData(treatment);
  const isCalmTone =
    treatment.editorialVariant === 'maternal_obstetric' ||
    treatment.editorialVariant === 'rehabilitation_therapy';
  const formattedPrice = treatment.approvedPrice
    ? formatTreatmentPriceMinorUnits(treatment.approvedPrice.amountMinorUnits)
    : null;

  return (
    <>
      {procedureJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeStructuredDataJsonLd(procedureJsonLd),
          }}
        />
      )}

      {/* 01 & 02: Breadcrumbs & Differentiated Procedure Hero */}
      <section
        aria-labelledby="treatment-detail-heading"
        className={cn(
          'border-b border-border-hairline pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8',
          isCalmTone ? 'bg-sage-brand/35' : 'bg-ivory-brand',
        )}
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
              {
                label: treatment.name[locale],
                href: `/treatments/${treatment.slug}`,
                isImplemented: true,
              },
            ]}
          />

          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-12">
            <EditorialReveal
              className={
                treatment.editorialVariant === 'rehabilitation_therapy'
                  ? 'lg:order-2 lg:col-span-6'
                  : 'lg:col-span-6'
              }
            >
              <div className="flex flex-col gap-5">
                <VerificationBadge
                  status={treatment.isHospitalServiceConfirmed ? 'verified' : 'provisional'}
                  provisionalLabel={dict.common.provisionalBadge}
                  verifiedLabel={dict.common.verifiedBadge}
                />

                <p className="text-caption font-semibold uppercase tracking-[0.12em] text-gold-ink">
                  {treatment.name[locale]}
                </p>

                <h1
                  id="treatment-detail-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {treatment.headline[locale]}
                </h1>

                <p className="max-w-reading text-body-lg text-ink-secondary">
                  {treatment.shortDescription[locale]}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <a
                    href="#treatment-consultation-panel"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                  >
                    <span>{dict.common.bookConsultation}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>

                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-3 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                    <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
                  </a>
                </div>
              </div>
            </EditorialReveal>

            <ImageReveal
              className={
                treatment.editorialVariant === 'rehabilitation_therapy'
                  ? 'lg:order-1 lg:col-span-6'
                  : 'lg:col-span-6'
              }
            >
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

      {/* 03 & 09: General Procedure Overview & Hospital Listing / Billing Policy */}
      <EditorialSection surface="white">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-7">
            <SectionHeading
              eyebrow={isTelugu ? 'సాధారణ అవగాహన' : 'EDUCATIONAL OVERVIEW'}
              title={treatment.name[locale]}
            />
            <SignatureEditorialLine width="sm" />
            <div className="space-y-4 text-body text-ink-secondary">
              {treatment.introduction.map((paragraph, index) => (
                <p key={index} className="max-w-reading">
                  {paragraph[locale]}
                </p>
              ))}
            </div>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <ClinicalInfoFrame
              tone="ivory"
              eyebrow={isTelugu ? 'ఆసుపత్రి సేవా స్థితి' : 'ELITE HOSPITAL LISTING'}
              title={
                isTelugu
                  ? 'ధృవీకరణ మరియు బిల్లింగ్ సమాచారం'
                  : 'Service verification & billing status'
              }
            >
              <ul className="space-y-2.5 text-body-sm text-navy-brand">
                {treatment.approvedHospitalServiceInfo.map((line, index) => (
                  <li key={index} className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                      aria-hidden="true"
                    />
                    <span>{line[locale]}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 border-t border-border-hairline pt-4 text-body-sm">
                <p className="text-caption font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  {isTelugu ? 'చికిత్స & బిల్లింగ్' : 'Cost & Billing Information'}
                </p>
                {formattedPrice ? (
                  <p className="mt-1 font-heading font-semibold text-emerald-brand">
                    {formattedPrice}
                  </p>
                ) : (
                  <p className="mt-1 text-ink-secondary">
                    {UNAVAILABLE_TREATMENT_PRICE_NOTICE[locale]}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-start gap-2.5 border-t border-border-hairline pt-4 text-caption text-ink-muted">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink" aria-hidden="true" />
                <div className="space-y-1">
                  <p>{TREATMENT_MEDICAL_SAFETY_NOTICE[locale]}</p>
                  {!treatment.isClinicallyReviewed && (
                    <p>
                      {isTelugu
                        ? 'ఈ సమాచారం అధికారిక క్లినికల్ సమీక్ష మరియు ఆసుపత్రి నిర్ధారణ దశలో ఉంది.'
                        : 'Educational draft awaiting formal clinical review and operational service confirmation.'}
                    </p>
                  )}
                </div>
              </div>
            </ClinicalInfoFrame>
          </div>
        </div>
      </EditorialSection>

      {/* 04 & 05: Reasons & Assessment */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-6">
            <SectionHeading
              eyebrow={isTelugu ? 'సంప్రదింపు అంశాలు' : 'ASSESSMENT TOPICS'}
              title={
                isTelugu
                  ? 'వైద్యులు ఈ విధానాన్ని ఎప్పుడు చర్చిస్తారు'
                  : 'Reasons a doctor may discuss this procedure'
              }
            />
            <ul className="divide-y divide-border-hairline border-y border-border-hairline bg-clinical-white px-5">
              {treatment.reasonsForAssessment.map((reason, index) => (
                <li key={index} className="flex items-start gap-3 py-4 text-body-sm text-navy-brand">
                  <span className="font-heading text-caption font-semibold text-gold-ink">
                    {(index + 1).toString().padStart(2, '0')}
                  </span>
                  <span>{reason[locale]}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-6 lg:col-span-6">
            <ClinicalInfoFrame
              tone="white"
              eyebrow={isTelugu ? 'వైద్య పరీక్ష' : 'CLINICAL ASSESSMENT'}
              title={
                isTelugu
                  ? 'వ్యక్తిగత సంప్రదింపు మరియు అర్హత'
                  : 'Medical assessment and consultation'
              }
            >
              <div className="space-y-3 text-body-sm text-ink-secondary">
                {treatment.assessmentAndConsultation.map((paragraph, index) => (
                  <p key={index}>{paragraph[locale]}</p>
                ))}
              </div>
            </ClinicalInfoFrame>

            {supportingAsset && (
              <MedicalImage
                asset={supportingAsset}
                locale={locale}
                sizes="(max-width: 1024px) 100vw, 48vw"
              />
            )}
          </div>
        </div>
      </EditorialSection>

      {/* 06–08: Preparation, Recovery & Risks */}
      <EditorialSection surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <ClinicalInfoFrame
            tone="ivory"
            eyebrow={isTelugu ? 'సన్నద్ధత' : 'GENERAL PREPARATION'}
            title={isTelugu ? 'సాధారణ సన్నద్ధత అంశాలు' : 'Preparation considerations'}
          >
            <ul className="space-y-2.5 text-body-sm text-ink-secondary">
              {treatment.generalPreparation.map((note, index) => (
                <li key={index} className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
                  <span>{note[locale]}</span>
                </li>
              ))}
            </ul>
          </ClinicalInfoFrame>

          <ClinicalInfoFrame
            tone="ivory"
            eyebrow={isTelugu ? 'కోలుకోవడం' : 'GENERAL RECOVERY'}
            title={isTelugu ? 'కోలుకునే ప్రక్రియలో తేడాలు' : 'Recovery considerations'}
          >
            <ul className="space-y-2.5 text-body-sm text-ink-secondary">
              {treatment.generalRecovery.map((note, index) => (
                <li key={index}>{note[locale]}</li>
              ))}
            </ul>
          </ClinicalInfoFrame>

          <ClinicalInfoFrame
            tone="ivory"
            eyebrow={isTelugu ? 'పరిమితులు' : 'RISKS & LIMITATIONS'}
            title={isTelugu ? 'సాధారణ ప్రమాదాలు & జాగ్రత్తలు' : 'Risks and limitations'}
          >
            <ul className="space-y-2.5 text-body-sm text-ink-secondary">
              {treatment.generalRisksAndLimitations.map((note, index) => (
                <li key={index}>{note[locale]}</li>
              ))}
            </ul>
          </ClinicalInfoFrame>
        </div>
      </EditorialSection>

      {/* 10 & 11: Linked Medical Specialities (Omitted when unassigned) & Verified Consultants */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="space-y-10">
          {linkedSpecialities.length > 0 && (
            <div className="space-y-5">
              <SectionHeading
                eyebrow={isTelugu ? 'సంబంధిత విభాగాలు' : 'RELATED SPECIALITIES'}
                title={
                  isTelugu
                    ? 'సంబంధిత వైద్య విభాగాలు (తాత్కాలికం)'
                    : 'Provisionally linked hospital specialities'
                }
              />
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {linkedSpecialities.map((spec) => (
                  <div
                    key={spec.slug}
                    className="flex flex-col justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-6"
                  >
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-editorial bg-sage-brand text-emerald-brand">
                        <SpecialityIcon slug={spec.slug} className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                          {spec.name[locale]}
                        </h3>
                        <p className="text-body-sm text-ink-secondary">{spec.summary[locale]}</p>
                      </div>
                    </div>

                    <Link
                      href={`/specialities/${spec.slug}`}
                      className="inline-flex min-h-[40px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
                    >
                      <span>{spec.name[locale]}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-5">
            <SectionHeading
              eyebrow={isTelugu ? 'వైద్య నిపుణులు' : 'VERIFIED CONSULTANTS'}
              title={
                isTelugu
                  ? 'నిపుణుల సంప్రదింపు అందుబాటు'
                  : 'Consultant consultation information'
              }
            />

            {verifiedConsultants.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {verifiedConsultants.map((doc) => (
                  <ConsultantDirectoryCard key={doc.id} consultant={doc} locale={locale} />
                ))}
              </div>
            ) : (
              <ClinicalInfoFrame tone="white">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-reading">
                    <p className="font-heading text-body font-semibold text-navy-brand">
                      {isTelugu
                        ? 'వైద్య నిపుణుల అందుబాటు రిసెప్షన్ ద్వారా నిర్ధారించబడుతుంది'
                        : 'Consultant availability is confirmed directly with reception'}
                    </p>
                    <p className="mt-1 text-body-sm text-ink-secondary">
                      {isTelugu
                        ? `నిర్దిష్ట వైద్యుల సమయాలు మరియు చికిత్స అర్హత కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
                        : `Procedure availability and specialist rosters require confirmation by hospital management. Call ${HOSPITAL_CONFIG.contact.primaryDisplay} for consultation guidance.`}
                    </p>
                  </div>

                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                  >
                    <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
                  </a>
                </div>
              </ClinicalInfoFrame>
            )}
          </div>
        </div>
      </EditorialSection>

      {/* 13: Contextual Treatment Consultation Panel */}
      <EditorialSection id="treatment-consultation-panel" surface="white" withTopDivider>
        <TreatmentConsultationPanel treatment={treatment} />
      </EditorialSection>

      {/* 12: Treatment FAQs */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'తరచుగా అడిగే ప్రశ్నలు' : 'PROCEDURE FAQS'}
              title={
                isTelugu
                  ? `${treatment.name.te} — సాధారణ ప్రశ్నలు`
                  : `Questions about ${treatment.name.en}`
              }
            />
          </div>
          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={[treatment.faqs[0]?.id ?? 'tr-discuss']}
              items={treatment.faqs.map((faq) => ({
                id: faq.id,
                title: faq.question[locale],
                content: faq.answer[locale],
              }))}
            />
          </div>
        </div>
      </EditorialSection>

      {/* 14: Related Procedures */}
      {relatedTreatments.length > 0 && (
        <EditorialSection surface="white" withTopDivider>
          <div className="space-y-6">
            <SectionHeading
              eyebrow={isTelugu ? 'సంబంధిత చికిత్సలు' : 'RELATED PROCEDURES'}
              title={
                isTelugu ? 'ఇతర సంబంధిత చికిత్సా మార్గదర్శకాలు' : 'Related treatment guides'
              }
            />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {relatedTreatments.map((related) => (
                <article
                  key={related.slug}
                  className="flex flex-col justify-between gap-4 border-l-2 border-emerald-brand/30 bg-ivory-elevated p-6"
                >
                  <div>
                    <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                      {related.name[locale]}
                    </h3>
                    <p className="mt-2 text-body-sm text-ink-secondary">
                      {related.shortDescription[locale]}
                    </p>
                  </div>
                  <Link
                    href={`/treatments/${related.slug}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
                  >
                    <span>
                      {isTelugu ? 'వివరాలు చూడండి' : `Read ${related.name.en} Guide`}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </EditorialSection>
      )}

      {/* 15: Hospital Contact */}
      <EditorialSection
        surface={relatedTreatments.length > 0 ? 'ivory' : 'white'}
        withTopDivider
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <HospitalContactPanel locale={locale} />
          </div>
          <div className="lg:col-span-5">
            <ConsultationCta
              variant="contextual"
              contextLabel={treatment.name[locale]}
            />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
