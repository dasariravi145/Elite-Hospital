'use client';

import Link from 'next/link';
import { ArrowRight, Info, MessageSquareHeart, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_COPY } from '@/content/homepage';
import { useLanguage } from '@/hooks/use-language';
import type { PatientExperienceRecord } from '@/types/hospital';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import {
  PatientExperienceQuote,
  isPatientExperiencePubliclyVisible,
} from '@/components/medical/patient-experience-quote';
import { EditorialReveal } from '@/components/shared/motion-primitives';
import { VerificationBadge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

export interface PatientExperiencesPageViewProps {
  experiences: ReadonlyArray<PatientExperienceRecord>;
}

export function PatientExperiencesPageView({
  experiences,
}: PatientExperiencesPageViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const visibleExperiences = experiences.filter((exp) =>
    isPatientExperiencePubliclyVisible(exp),
  );

  return (
    <>
      <section
        aria-labelledby="patient-experiences-page-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.publicPages.patientExperiences,
                href: '/patient-experiences',
                isImplemented: true,
              },
            ]}
          />

          <div className="max-w-reading">
            <EditorialReveal>
              <div className="flex flex-col gap-5">
                <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
                  <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                  <span>{isTelugu ? 'రోగుల అనుభవాలు' : 'PATIENT EXPERIENCES'}</span>
                </div>

                <h1
                  id="patient-experiences-page-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu
                    ? 'సంరక్షణ మరియు ఆసుపత్రి సందర్శనపై పంచుకున్న అనుభవాలు.'
                    : 'Shared perspectives on care and hospital visits.'}
                </h1>

                <p className="text-body-lg text-ink-secondary">
                  {isTelugu
                    ? 'ధృవీకరించబడిన మరియు ప్రచురణకు స్పష్టమైన అనుమతి ఉన్న రోగుల అనుభవాలు మాత్రమే ఈ పేజీలో ప్రదర్శించబడతాయి.'
                    : 'Only verified patient feedback shared with explicit publication permission is published on this website.'}
                </p>
              </div>
            </EditorialReveal>
          </div>
        </Container>
      </section>

      <EditorialSection surface="white">
        <div className="space-y-8">
          <SectionHeading
            headingId="experience-summary-heading"
            eyebrow={isTelugu ? 'రోగుల అభిప్రాయాలు' : 'Hospital Feedback Context'}
            title={
              isTelugu
                ? 'గూగుల్ లిస్టింగ్ సూచన మరియు పారదర్శకత'
                : 'Listing summary and publication standards'
            }
          />

          <div
            role="note"
            className="flex items-start gap-3 rounded-panel border border-border-hairline bg-sage-brand/35 p-5"
          >
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
            <p className="text-body-sm font-medium text-navy-brand">
              {isTelugu
                ? 'వ్యక్తిగత అనుభవాలు చికిత్సా ఫలితాలకు హామీనివ్వవు.'
                : 'Individual patient experiences do not imply guaranteed clinical outcomes.'}
            </p>
          </div>

          <ClinicalInfoFrame tone="ivory">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <VerificationBadge
                    status={
                      HOSPITAL_CONFIG.suppliedListings.googleRating.verification
                        .verificationStatus
                    }
                    provisionalLabel={dict.common.provisionalBadge}
                    verifiedLabel={dict.common.verifiedBadge}
                  />
                  <span className="text-caption font-semibold uppercase tracking-wider text-ink-muted">
                    {isTelugu ? 'తాత్కాలిక సమాచారం · లైవ్ ఫీడ్ కాదు' : 'Provisional · Not live feed'}
                  </span>
                </div>

                {HOSPITAL_CONFIG.suppliedListings.googleRating.verification
                  .verificationStatus === 'verified' ? (
                  <p className="font-heading text-heading-sm font-semibold text-navy-brand">
                    {`${HOSPITAL_CONFIG.suppliedListings.googleRating.value}/5 · ${HOSPITAL_CONFIG.suppliedListings.googleReviewCount.value} ${isTelugu ? 'ధృవీకరించిన సమీక్షలు' : 'verified reviews'}`}
                  </p>
                ) : (
                  <p className="font-heading text-heading-sm font-semibold text-navy-brand">
                    {isTelugu
                      ? 'ధృవీకరించిన రోగుల అభిప్రాయాలు అనుమతి తర్వాత ప్రచురించబడతాయి'
                      : 'Verified patient experiences published strictly after written consent'}
                  </p>
                )}

                <p className="max-w-reading text-body-sm text-ink-secondary">
                  {HOMEPAGE_COPY.experiences.pendingPermissionNote[locale]}
                </p>
              </div>
            </div>
          </ClinicalInfoFrame>

          {visibleExperiences.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {visibleExperiences.map((review) => (
                <PatientExperienceQuote
                  key={review.id}
                  review={review}
                  locale={locale}
                />
              ))}
            </div>
          ) : (
            <ClinicalInfoFrame tone="white">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <MessageSquareHeart
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand"
                    aria-hidden="true"
                  />
                  <div className="space-y-2">
                    <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
                      {isTelugu
                        ? 'వ్యక్తిగత సమీక్షల ఉల్లేఖనాలు ఇంకా ప్రచురించబడలేదు'
                        : 'No individual patient quotes are published yet'}
                    </h3>
                    <p className="max-w-reading text-body-sm text-ink-secondary">
                      {isTelugu
                        ? 'అభిప్రాయాలు లేదా సూచనలను పంచుకోవాలనుకునే రోగులు మరియు కుటుంబ సభ్యులు ఎలైట్ హాస్పిటల్ రిసెప్షన్ బృందాన్ని నేరుగా సంప్రదించవచ్చు.'
                        : 'Patients or families wishing to share feedback about a hospital visit are welcome to speak directly with Elite Hospital reception.'}
                    </p>
                  </div>
                </div>

                <a
                  href={HOSPITAL_CONFIG.contact.telHref}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                >
                  <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                  <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
                </a>
              </div>
            </ClinicalInfoFrame>
          )}
        </div>
      </EditorialSection>

      <EditorialSection surface="ivory" withTopDivider>
        <SignatureEditorialLine />
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <SectionHeading
              headingId="experiences-next-heading"
              eyebrow={isTelugu ? 'మరింత సమాచారం' : 'Explore Care Information'}
              title={
                isTelugu
                  ? 'వైద్య విభాగాలు మరియు సందర్శన వివరాలను చూడండి'
                  : 'Explore departments, consultants and patient guidance'
              }
            />
            <div className="flex flex-wrap gap-3">
              <Link
                href="/specialities"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
              >
                <span>{dict.doctors.medicalSpeciality}</span>
                <ArrowRight className="h-4 w-4 text-gold-brand" aria-hidden="true" />
              </Link>
              <Link
                href="/patient-guide"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
              >
                <span>{dict.publicPages.patientGuide}</span>
              </Link>
            </div>
          </div>
          <div className="lg:col-span-6">
            <HospitalContactPanel locale={locale} />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
