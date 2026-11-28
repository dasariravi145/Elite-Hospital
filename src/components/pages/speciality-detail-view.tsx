'use client';

import Link from 'next/link';
import { ArrowRight, CheckCircle2, Info, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import {
  MEDICAL_SAFETY_NOTICE,
  getPublishedSpecialityBySlug,
} from '@/content/speciality-details';
import { useLanguage } from '@/hooks/use-language';
import { cn } from '@/lib/cn';
import { getPublishedConsultantsBySpeciality } from '@/services/consultant-service';
import { getPublishedTreatmentsForSpeciality } from '@/services/treatment-service';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { SpecialityContentRecord } from '@/types/specialities';
import { ConsultantDirectoryCard } from '@/components/doctors/consultant-directory-card';
import { NavigationAction } from '@/components/layout/navigation-action';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { MedicalIconWrapper } from '@/components/medical/medical-icon-wrapper';
import { MedicalImage } from '@/components/medical/medical-image';
import { SpecialityIcon } from '@/components/medical/speciality-icon';
import { SpecialityConsultationPanel } from '@/components/specialities/speciality-consultation-panel';
import { EmergencyContact } from '@/components/shared/emergency-contact';
import { EditorialReveal, ImageReveal } from '@/components/shared/motion-primitives';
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

export interface SpecialityDetailViewProps {
  record: SpecialityContentRecord;
  consultants?: ReadonlyArray<ConsultantPublicDTO>;
}

export function SpecialityDetailView({
  record,
  consultants,
}: SpecialityDetailViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const heroAsset = getImageAssetById(record.heroImageAssetId);
  const supportingAsset = record.supportingImageAssetIds
    .map((id) => getImageAssetById(id))
    .find(
      (asset): asset is NonNullable<typeof asset> =>
        Boolean(asset && asset.id !== heroAsset?.id && isImageAssetRenderable(asset)),
    );
  const relatedTreatments = getPublishedTreatmentsForSpeciality(record.slug);
  const relatedSpecialities = record.relatedSpecialitySlugs
    .map((slug) => getPublishedSpecialityBySlug(slug))
    .filter((item): item is SpecialityContentRecord => Boolean(item));

  const verifiedDepartmentConsultants =
    consultants ?? getPublishedConsultantsBySpeciality(record.slug);

  // Differentiated hero surface tone across clinical categories so pages feel tailored
  const isCalmSanctuaryTone =
    record.editorialLayoutVariant === 'calm_mental_health' ||
    record.editorialLayoutVariant === 'clinical_maternal';

  const isRehabOrOrtho =
    record.editorialLayoutVariant === 'orthopaedics' ||
    record.editorialLayoutVariant === 'rehabilitation';

  return (
    <>
      {/* 01 & 02: Breadcrumbs & Tailored Speciality Hero */}
      <section
        aria-labelledby="speciality-detail-heading"
        className={cn(
          'border-b border-border-hairline pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8',
          isCalmSanctuaryTone ? 'bg-sage-brand/35' : 'bg-ivory-brand',
        )}
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: isTelugu ? 'వైద్య విభాగాలు' : 'Specialities',
                href: '/specialities',
                isImplemented: true,
              },
              {
                label: record.name[locale],
                href: `/specialities/${record.slug}`,
                isImplemented: true,
              },
            ]}
          />

          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-12">
            <EditorialReveal className={isRehabOrOrtho ? 'lg:col-span-5' : 'lg:col-span-6'}>
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center gap-3">
                  <MedicalIconWrapper tone="sage">
                    <SpecialityIcon slug={record.slug} className="h-5 w-5" />
                  </MedicalIconWrapper>
                  <VerificationBadge
                    status={record.verificationStatus}
                    provisionalLabel={dict.common.provisionalBadge}
                    verifiedLabel={dict.common.verifiedBadge}
                  />
                </div>

                <p className="text-caption font-semibold uppercase tracking-[0.12em] text-gold-ink">
                  {record.name[locale]}
                </p>

                <h1
                  id="speciality-detail-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {record.headline[locale]}
                </h1>

                <p className="max-w-reading text-body-lg text-ink-secondary">
                  {record.shortDescription[locale]}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <a
                    href="#speciality-consultation-panel"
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

            <ImageReveal className={isRehabOrOrtho ? 'lg:col-span-7' : 'lg:col-span-6'}>
              {heroAsset && (
                <MedicalImage
                  asset={heroAsset}
                  locale={locale}
                  priority
                  sizes="(max-width: 1024px) 100vw, 54vw"
                />
              )}
            </ImageReveal>
          </div>
        </Container>
      </section>

      {/* 03: Department Introduction & Medical Information Safety Notice */}
      <EditorialSection surface="white">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-7">
            <SectionHeading
              eyebrow={isTelugu ? 'విభాగ పరిచయం' : 'DEPARTMENT OVERVIEW'}
              title={record.name[locale]}
            />
            <SignatureEditorialLine width="sm" />
            <div className="space-y-4 text-body text-ink-secondary">
              {record.introduction.map((paragraph, index) => (
                <p key={index} className="max-w-reading">
                  {paragraph[locale]}
                </p>
              ))}
              <p className="max-w-reading text-body-sm text-ink-secondary">
                {record.generalConsultationInfo[locale]}
              </p>
            </div>
          </div>

          {/* 05: Clear distinction between General Information & Verified Hospital Services */}
          <div className="space-y-5 lg:col-span-5">
            <ClinicalInfoFrame
              tone="ivory"
              eyebrow={isTelugu ? 'ఆసుపత్రి సేవలు' : 'LISTED ELITE HOSPITAL SERVICES'}
              title={
                isTelugu
                  ? 'ధృవీకరణ మరియు జాబితా స్థితి'
                  : 'Service listings & medical notice'
              }
            >
              <ul className="space-y-2.5 text-body-sm text-navy-brand">
                {record.approvedHospitalServices.map((service, index) => (
                  <li key={index} className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                      aria-hidden="true"
                    />
                    <span>{service[locale]}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 flex items-start gap-2.5 border-t border-border-hairline pt-4 text-caption text-ink-muted">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink" aria-hidden="true" />
                <div>
                  <p>{MEDICAL_SAFETY_NOTICE[locale]}</p>
                  <p className="mt-1">
                    {record.medicalReviewStatus === 'pending_medical_review'
                      ? isTelugu
                        ? 'ఈ విద్యా సమాచారం వైద్య సమీక్ష మరియు ఆసుపత్రి ఆమోదానికి లోబడి ఉంది.'
                        : 'General educational draft awaiting formal medical review and hospital approval.'
                      : ''}
                  </p>
                </div>
              </div>
            </ClinicalInfoFrame>
          </div>
        </div>
      </EditorialSection>

      {/* Optional Crisis / Emergency Guidance prominently shown for Psychiatry */}
      {record.requiresEmergencyCrisisNote && (
        <EditorialSection surface="ivory" withTopDivider>
          <EmergencyContact locale={locale} showEmergencyRouteAction />
        </EditorialSection>
      )}

      {/* 04: General Reasons Patients Seek Consultation (Non-diagnostic) */}
      <EditorialSection
        surface={record.requiresEmergencyCrisisNote ? 'white' : 'ivory'}
        withTopDivider
      >
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'సంప్రదింపు అంశాలు' : 'CONSULTATION TOPICS'}
              title={
                isTelugu
                  ? 'రోగులు సాధారణంగా సంప్రదించే అంశాలు'
                  : 'Common reasons for consultation'
              }
              subtitle={
                isTelugu
                  ? 'ఇవి వ్యాధి నిర్ధారణ జాబితా కాదు; వైద్యుల సమీక్ష తర్వాతే వ్యక్తిగత సలహా లభిస్తుంది.'
                  : 'These general topics illustrate when patients enquire about this speciality and are not a diagnostic checklist.'
              }
            />
          </div>

          <div className="lg:col-span-7">
            <ul className="divide-y divide-border-hairline border-y border-border-hairline bg-clinical-white px-6">
              {record.reasonsToConsult.map((reason, index) => (
                <li
                  key={index}
                  className="flex items-start gap-3.5 py-4 text-body-sm text-navy-brand"
                >
                  <span className="font-heading text-caption font-semibold text-gold-ink">
                    {(index + 1).toString().padStart(2, '0')}
                  </span>
                  <span>{reason[locale]}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </EditorialSection>

      {/* 06: Related Listed Treatments (Rendered ONLY when clinically assigned) */}
      {relatedTreatments.length > 0 && (
        <EditorialSection surface="white" withTopDivider>
          <div className="space-y-6">
            <SectionHeading
              eyebrow={isTelugu ? 'సంబంధిత చికిత్సలు' : 'RELATED LISTED PROCEDURES'}
              title={
                isTelugu
                  ? 'ఈ విభాగానికి సంబంధించిన చికిత్సా జాబితా'
                  : 'Provisional procedures associated with this speciality'
              }
              subtitle={
                isTelugu
                  ? 'చికిత్సల అర్హత వ్యక్తిగత వైద్య పరీక్ష మరియు ఆసుపత్రి నిర్ధారణపై ఆధారపడి ఉంటుంది.'
                  : 'Procedure availability and clinical suitability require consultant assessment and hospital confirmation.'
              }
            />

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {relatedTreatments.map((treatment) => (
                <article
                  key={treatment.slug}
                  className="flex flex-col justify-between gap-4 border-l-2 border-emerald-brand/30 bg-ivory-elevated p-6"
                >
                  <div>
                    <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                      {treatment.name[locale]}
                    </h3>
                    <p className="mt-2 text-body-sm text-ink-secondary">
                      {treatment.shortDescription[locale]}
                    </p>
                  </div>
                  <NavigationAction
                    routeKey="treatmentDetail"
                    href={`/treatments/${treatment.slug}`}
                    label={treatment.name[locale]}
                    className="inline-flex min-h-[40px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
                  >
                    <span>
                      {isTelugu ? 'సంప్రదింపు సమాచారం' : 'Procedure consultation details'}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </NavigationAction>
                </article>
              ))}
            </div>
          </div>
        </EditorialSection>
      )}

      {/* 07: Speciality Consultants Integration */}
      <EditorialSection surface="ivory" withTopDivider>
        <div className="space-y-6">
          <SectionHeading
            eyebrow={isTelugu ? 'వైద్య నిపుణులు' : 'DEPARTMENT CONSULTANTS'}
            title={
              isTelugu
                ? `${record.name.te} నిపుణుల సంప్రదింపు వేళలు`
                : `${record.name.en} consultants`
            }
          />

          {verifiedDepartmentConsultants.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {verifiedDepartmentConsultants.map((doc) => (
                <ConsultantDirectoryCard
                  key={doc.id}
                  consultant={doc}
                  locale={locale}
                />
              ))}
            </div>
          ) : (
            <ClinicalInfoFrame tone="white">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="max-w-reading">
                  <p className="font-heading text-body font-semibold text-navy-brand">
                    {isTelugu
                      ? 'ప్రస్తుత వైద్యుల వేళలు రిసెప్షన్ ద్వారా నిర్ధారించబడతాయి'
                      : 'Consultant availability is confirmed directly with reception'}
                  </p>
                  <p className="mt-1.5 text-body-sm text-ink-secondary">
                    {isTelugu
                      ? 'ధృవీకరించబడిన వైద్యుల జాబితా త్వరలో ప్రచురించబడుతుంది. దయచేసి ఓపీడీ సమయాల కోసం రిసెప్షన్‌కు కాల్ చేయండి.'
                      : `Verified consultant profiles for ${record.name.en} are awaiting hospital management confirmation. Call ${HOSPITAL_CONFIG.contact.primaryDisplay} for current consultation timings.`}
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
      </EditorialSection>

      {/* 08: Preparing for a Consultation */}
      <EditorialSection surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-6 lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'సందర్శన సూచనలు' : 'VISIT PREPARATION'}
              title={isTelugu ? 'మీ సంప్రదింపుకు ముందు' : 'Before your consultation.'}
              subtitle={
                isTelugu
                  ? 'సాధారణ ఓపీడీ సంప్రదింపుకు ఉపయోగపడే సాధారణ సూచనలు.'
                  : 'General suggestions to help your visit run smoothly. Follow specific medical instructions only when advised directly by your doctor.'
              }
            />
            {supportingAsset && (
              <MedicalImage
                asset={supportingAsset}
                locale={locale}
                sizes="(max-width: 1024px) 100vw, 40vw"
              />
            )}
          </div>

          <div className="lg:col-span-7">
            <ul className="divide-y divide-border-hairline border-y border-border-hairline">
              {record.preparationNotes.map((note, index) => (
                <li
                  key={index}
                  className="flex items-start gap-3 py-4 text-body-sm text-ink-secondary"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                    aria-hidden="true"
                  />
                  <span>{note[locale]}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </EditorialSection>

      {/* 09: Contextual Speciality Consultation Panel */}
      <EditorialSection id="speciality-consultation-panel" surface="ivory" withTopDivider>
        <SpecialityConsultationPanel initialSpecialitySlug={record.slug} />
      </EditorialSection>

      {/* 10: Speciality FAQs */}
      <EditorialSection surface="white" withTopDivider>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'తరచుగా అడిగే ప్రశ్నలు' : 'DEPARTMENT FAQS'}
              title={
                isTelugu
                  ? `${record.name.te} — సాధారణ ప్రశ్నలు`
                  : `Questions about ${record.name.en}`
              }
            />
          </div>
          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={record.faqs[0] ? [record.faqs[0].id] : []}
              items={record.faqs.map((faq) => ({
                id: faq.id,
                title: faq.question[locale],
                content: faq.answer[locale],
              }))}
            />
          </div>
        </div>
      </EditorialSection>

      {/* 11: Related Specialities Cross-Navigation */}
      {relatedSpecialities.length > 0 && (
        <EditorialSection surface="ivory" withTopDivider>
          <div className="space-y-6">
            <SectionHeading
              eyebrow={isTelugu ? 'ఇతర విభాగాలు' : 'RELATED SPECIALITIES'}
              title={
                isTelugu
                  ? 'సంబంధిత వైద్య విభాగాలను చూడండి'
                  : 'Explore related medical departments'
              }
              subtitle={
                isTelugu
                  ? 'ప్రతి విభాగం ప్రత్యేక వైద్య సంరక్షణను అందిస్తుంది; ఇవి ఒకదానికి మరొకటి ప్రత్యామ్నాయం కాదు.'
                  : 'Each medical speciality addresses distinct clinical areas and is not interchangeable with another.'
              }
            />

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {relatedSpecialities.map((related) => (
                <div
                  key={related.slug}
                  className="flex flex-col justify-between gap-4 border-t-2 border-emerald-brand/25 bg-clinical-white p-6"
                >
                  <div>
                    <div className="flex items-center gap-3">
                      <MedicalIconWrapper tone="sage">
                        <SpecialityIcon slug={related.slug} className="h-5 w-5" />
                      </MedicalIconWrapper>
                      <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                        {related.name[locale]}
                      </h3>
                    </div>
                    <p className="mt-3 text-body-sm text-ink-secondary">
                      {related.shortDescription[locale]}
                    </p>
                  </div>

                  <Link
                    href={`/specialities/${related.slug}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
                  >
                    <span>
                      {isTelugu ? 'విభాగాన్ని చూడండి' : `View ${related.name.en}`}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </EditorialSection>
      )}

      {/* 12: Hospital Contact Panel */}
      <EditorialSection surface="white" withTopDivider>
        <HospitalContactPanel locale={locale} />
      </EditorialSection>
    </>
  );
}
