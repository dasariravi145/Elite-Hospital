'use client';

import { ArrowRight } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import {
  APPROVED_PATIENT_EXPERIENCES,
  HOMEPAGE_COPY,
} from '@/content/homepage';
import { useLanguage } from '@/hooks/use-language';
import { NavigationAction } from '@/components/layout/navigation-action';
import {
  PatientExperienceQuote,
  isPatientExperiencePubliclyVisible,
} from '@/components/medical/patient-experience-quote';
import { VerificationBadge } from '@/components/ui/badge';
import { Container } from '@/components/ui/container';
import { ClinicalInfoFrame } from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

/**
 * Section 11: Patient experiences section.
 * Displays individual review excerpts solely when formally verified and permitted
 * for publication. Otherwise suppresses unpermitted excerpts cleanly while showing
 * supplied provisional Google listing metadata with explicit verification context.
 */
import type { PatientExperienceRecord } from '@/types/hospital';

export function PatientExperienceSection({
  experiences = APPROVED_PATIENT_EXPERIENCES,
}: {
  experiences?: ReadonlyArray<PatientExperienceRecord>;
} = {}) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const visibleExperiences = experiences.filter((review) =>
    isPatientExperiencePubliclyVisible(review),
  );

  return (
    <section
      id="patient-experiences"
      aria-labelledby="patient-experiences-heading"
      className="border-b border-border-hairline bg-ivory-brand py-8 sm:py-12 lg:py-16"
    >
      <Container>
        <SectionHeading
          headingId="patient-experiences-heading"
          eyebrow={HOMEPAGE_COPY.experiences.eyebrow[locale]}
          title={HOMEPAGE_COPY.experiences.heading[locale]}
          actions={
            <NavigationAction
              routeKey="patientExperiences"
              href="/patient-experiences"
              label={isTelugu ? 'రోగుల అనుభవాలు' : 'Patient Experiences'}
              className="inline-flex min-h-[44px] items-center gap-2 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline"
            >
              <span>{isTelugu ? 'రోగుల అనుభవాలు' : 'Patient Experiences'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </NavigationAction>
          }
        />

        {visibleExperiences.length > 0 ? (
          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {visibleExperiences.map((review) => (
              <PatientExperienceQuote
                key={review.id}
                review={review}
                locale={locale}
              />
            ))}
          </div>
        ) : (
          <div className="mt-8">
            <ClinicalInfoFrame tone="white">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <VerificationBadge
                    status={
                      HOSPITAL_CONFIG.suppliedListings.googleRating.verification
                        .verificationStatus
                    }
                    provisionalLabel={dict.common.provisionalBadge}
                    verifiedLabel={dict.common.verifiedBadge}
                  />
                  {HOSPITAL_CONFIG.suppliedListings.googleRating.verification
                    .verificationStatus === 'verified' ? (
                    <p className="font-heading text-title-md font-semibold text-navy-brand">
                      {HOSPITAL_CONFIG.suppliedListings.googleRating.value}/5 ·{' '}
                      {HOSPITAL_CONFIG.suppliedListings.googleReviewCount.value}{' '}
                      {isTelugu ? 'ధృవీకరించిన సమీక్షలు' : 'verified reviews'}
                    </p>
                  ) : (
                    <p className="font-heading text-title-md font-semibold text-navy-brand">
                      {isTelugu
                        ? 'రోగుల అభిప్రాయాలు అనుమతి తర్వాత ప్రచురించబడతాయి'
                        : 'Patient experiences published strictly after consent'}
                    </p>
                  )}
                  <p className="max-w-reading text-body-sm text-ink-secondary">
                    {HOMEPAGE_COPY.experiences.pendingPermissionNote[locale]}
                  </p>
                </div>

                <p className="text-caption text-ink-muted sm:max-w-xs sm:text-right">
                  {isTelugu
                    ? 'వ్యక్తిగత అనుభవాలు చికిత్సా ఫలితాలకు హామీనివ్వవు.'
                    : 'Individual patient experiences do not imply guaranteed clinical outcomes.'}
                </p>
              </div>
            </ClinicalInfoFrame>
          </div>
        )}
      </Container>
    </section>
  );
}
