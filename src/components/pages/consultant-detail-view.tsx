'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Languages,
  Phone,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { DOCTOR_DIRECTORY_FAQS } from '@/content/consultants';
import { getSpecialityBySlug } from '@/content/specialities';
import {
  formatConsultationFeeMinorUnits,
  getConsultantLanguageLabel,
} from '@/features/consultants/consultant-publication-policy';
import { useLanguage } from '@/hooks/use-language';
import {
  buildPhysicianStructuredData,
  serializeStructuredDataJsonLd,
} from '@/lib/seo/structured-data';
import type {
  ConsultantPublicDTO,
  ConsultantScheduleException,
  ConsultantScheduleRule,
  ConsultationType,
} from '@/types/consultants';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { ConsultantAvailabilityPanel } from '@/components/doctors/consultant-availability-panel';
import { ConsultantDirectoryCard } from '@/components/doctors/consultant-directory-card';
import { ConsultantPortrait } from '@/components/doctors/consultant-portrait';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { EditorialReveal } from '@/components/shared/motion-primitives';
import { EditorialAccordion } from '@/components/ui/accordion';
import { StatusIndicator } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

const CONSULTATION_TYPE_DISPLAY: Record<ConsultationType, { en: string; te: string }> = {
  in_person: {
    en: 'In-person Consultation (Tirupati Campus)',
    te: 'ప్రత్యక్ష వైద్య సంప్రదింపు (తిరుపతి ఆసుపత్రి)',
  },
  follow_up: {
    en: 'Follow-up Consultation',
    te: 'తదుపరి సమీక్ష సంప్రదింపు',
  },
  online: {
    en: 'Online Consultation (Approved Service)',
    te: 'ఆన్‌లైన్ సంప్రదింపు',
  },
};

export interface ConsultantDetailViewProps {
  consultant: ConsultantPublicDTO;
  scheduleRules: ReadonlyArray<ConsultantScheduleRule>;
  scheduleExceptions: ReadonlyArray<ConsultantScheduleException>;
  relatedConsultants: ReadonlyArray<ConsultantPublicDTO>;
}

export function ConsultantDetailView({
  consultant,
  scheduleRules,
  scheduleExceptions,
  relatedConsultants,
}: ConsultantDetailViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const primarySpeciality = getSpecialityBySlug(consultant.primarySpecialitySlug);
  const additionalSpecialities = consultant.additionalSpecialitySlugs
    .map((slug) => getSpecialityBySlug(slug))
    .filter((item) => Boolean(item));

  const physicianSchema = buildPhysicianStructuredData(consultant);
  const hasVisibleBiography = Boolean(
    consultant.biography?.[locale] || typeof consultant.verifiedYearsOfExperience === 'number',
  );

  return (
    <>
      {physicianSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeStructuredDataJsonLd(physicianSchema),
          }}
        />
      )}

      {/* 01 & 02: Breadcrumbs & Editorial Consultant Portrait Hero */}
      <section
        aria-labelledby="consultant-profile-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.doctors.findDoctor,
                href: '/doctors',
                isImplemented: true,
              },
              {
                label: consultant.displayName,
                href: `/doctors/${consultant.slug}`,
                isImplemented: true,
              },
            ]}
          />

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <ConsultantPortrait consultant={consultant} locale={locale} priority showCaption />
            </div>

            <EditorialReveal className="lg:col-span-8">
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center gap-3">
                  {primarySpeciality && (
                    <Link
                      href={`/specialities/${primarySpeciality.slug}`}
                      className="text-caption font-semibold uppercase tracking-[0.12em] text-gold-ink hover:text-emerald-brand hover:underline"
                    >
                      {primarySpeciality.name[locale]}
                    </Link>
                  )}

                  {consultant.isVerified && !consultant.isTestFixture && (
                    <StatusIndicator
                      label={isTelugu ? 'ధృవీకరించబడింది' : 'Verified Profile'}
                      tone="emerald"
                    />
                  )}
                </div>

                <h1
                  id="consultant-profile-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {consultant.displayName}
                </h1>

                {consultant.designation && (
                  <p className="text-body-lg font-medium text-ink-secondary">
                    {consultant.designation[locale]}
                  </p>
                )}

                {consultant.qualificationsSummary && (
                  <p className="text-body-sm text-ink-muted">
                    {consultant.qualificationsSummary}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-4 border-y border-border-hairline py-4 sm:grid-cols-2">
                  <div>
                    <p className="text-caption font-semibold uppercase tracking-[0.08em] text-ink-muted">
                      {dict.doctors.languagesSpoken}
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-body-sm font-medium text-navy-brand">
                      <Languages className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                      <span>
                        {consultant.languagesSpoken
                          .map((code) => getConsultantLanguageLabel(code, locale))
                          .join(' · ')}
                      </span>
                    </p>
                  </div>

                  <div>
                    <p className="text-caption font-semibold uppercase tracking-[0.08em] text-ink-muted">
                      {dict.doctors.consultationTimings}
                    </p>
                    <p className="mt-1 text-body-sm font-medium text-navy-brand">
                      {consultant.generalConsultationSchedule
                        ? consultant.generalConsultationSchedule[locale]
                        : isTelugu
                          ? 'రిసెప్షన్ ద్వారా సమయాలు నిర్ధారించబడతాయి'
                          : 'Please confirm consultation timings with reception'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href="#consultant-availability-panel"
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                  >
                    <Calendar className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    <span>{dict.doctors.requestAppointment}</span>
                  </a>

                  <a
                    href={HOSPITAL_CONFIG.contact.telHref}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-3 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                    <span>
                      {dict.doctors.contactReception}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                    </span>
                  </a>
                </div>
              </div>
            </EditorialReveal>
          </div>
        </Container>
      </section>

      {/* 03–07: Biography, Qualifications, Registration, Clinical Interests & Consultation Fee */}
      <EditorialSection surface="white">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="space-y-8 lg:col-span-7">
            {hasVisibleBiography && (
              <div className="space-y-4">
                <SectionHeading
                  eyebrow={isTelugu ? 'వృత్తిపరమైన పరిచయం' : 'PROFESSIONAL OVERVIEW'}
                  title={dict.doctors.consultantProfile}
                />
                <SignatureEditorialLine width="sm" />
                {consultant.biography?.[locale] && (
                  <p className="max-w-reading text-body text-ink-secondary">
                    {consultant.biography[locale]}
                  </p>
                )}
                {typeof consultant.verifiedYearsOfExperience === 'number' && (
                  <p className="text-body-sm font-medium text-navy-brand">
                    {dict.doctors.professionalExperience}:{' '}
                    {isTelugu
                      ? `${consultant.verifiedYearsOfExperience} సంవత్సరాలు (ధృవీకరించబడింది)`
                      : `${consultant.verifiedYearsOfExperience} years (verified record)`}
                  </p>
                )}
              </div>
            )}

            {(consultant.qualifications.length > 0 || consultant.qualificationsSummary) && (
              <div className="space-y-4">
                <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
                  {dict.doctors.qualifications}
                </h2>
                {consultant.qualifications.length > 0 ? (
                  <ul className="divide-y divide-border-hairline border-y border-border-hairline">
                    {consultant.qualifications.map((item, idx) => (
                      <li key={idx} className="py-3.5">
                        <div className="flex items-start gap-3">
                          <Award
                            className="mt-1 h-4 w-4 shrink-0 text-emerald-brand"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-heading text-body-sm font-semibold text-navy-brand">
                              {item.degreeName}
                            </p>
                            {(item.institution || item.completionYear) && (
                              <p className="text-caption text-ink-secondary">
                                {[item.institution, item.completionYear]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}
                            {item.trainingNote && (
                              <p className="mt-0.5 text-caption text-ink-muted">
                                {item.trainingNote[locale]}
                              </p>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-body-sm text-ink-secondary">
                    {consultant.qualificationsSummary}
                  </p>
                )}
              </div>
            )}

            {consultant.clinicalInterests.length > 0 && (
              <div className="space-y-3">
                <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
                  {isTelugu ? 'వైద్య ఆసక్తి విభాగాలు' : 'Approved Areas of Clinical Focus'}
                </h2>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {consultant.clinicalInterests.map((interest, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-2.5 text-body-sm text-ink-secondary"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                        aria-hidden="true"
                      />
                      <span>{interest[locale]}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="space-y-6 lg:col-span-5">
            {consultant.registration && (
              <ClinicalInfoFrame
                tone="ivory"
                eyebrow={isTelugu ? 'వైద్య రిజిస్ట్రేషన్' : 'MEDICAL REGISTRATION'}
                title={isTelugu ? 'ధృవీకరించబడిన రిజిస్ట్రేషన్ వివరాలు' : 'Registration Information'}
              >
                <dl className="space-y-2.5 text-body-sm">
                  <div>
                    <dt className="text-caption text-ink-muted">
                      {isTelugu ? 'రిజిస్ట్రేషన్ సంఖ్య' : 'Registration Number'}
                    </dt>
                    <dd className="flex items-center gap-2 font-semibold text-navy-brand">
                      <ShieldCheck
                        className="h-4 w-4 text-emerald-brand"
                        aria-hidden="true"
                      />
                      <span>{consultant.registration.registrationNumber}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-caption text-ink-muted">
                      {isTelugu ? 'మండలి / అథారిటీ' : 'Registration Authority'}
                    </dt>
                    <dd className="text-navy-brand">
                      {consultant.registration.registrationAuthority}
                    </dd>
                  </div>
                  {consultant.registration.lastVerifiedAt && (
                    <div>
                      <dt className="text-caption text-ink-muted">
                        {isTelugu ? 'చివరిగా ధృవీకరించిన తేదీ' : 'Last Verified'}
                      </dt>
                      <dd className="text-caption text-ink-secondary">
                        {consultant.registration.lastVerifiedAt}
                      </dd>
                    </div>
                  )}
                </dl>
              </ClinicalInfoFrame>
            )}

            <ClinicalInfoFrame
              tone="ivory"
              eyebrow={isTelugu ? 'సంప్రదింపు వివరాలు' : 'CONSULTATION DETAILS'}
              title={dict.doctors.consultationFee}
            >
              <div className="space-y-4">
                <div>
                  <p className="text-caption font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    {isTelugu ? 'అందుబాటులో ఉన్న సంప్రదింపు రకాలు' : 'Approved Consultation Types'}
                  </p>
                  <ul className="mt-2 space-y-1.5 text-body-sm text-navy-brand">
                    {consultant.consultationTypes.map((type) => (
                      <li key={type} className="flex items-center gap-2">
                        <Stethoscope
                          className="h-4 w-4 text-emerald-brand"
                          aria-hidden="true"
                        />
                        <span>{CONSULTATION_TYPE_DISPLAY[type][locale]}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-border-hairline pt-4">
                  <p className="text-caption font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    {dict.doctors.consultationFee}
                  </p>
                  {consultant.approvedFees.length > 0 ? (
                    <ul className="mt-2 space-y-1.5 text-body-sm">
                      {consultant.approvedFees.map((fee, index) => {
                        const formatted = formatConsultationFeeMinorUnits(
                          fee.amountMinorUnits,
                        );
                        if (!formatted) {
                          return null;
                        }
                        return (
                          <li
                            key={index}
                            className="flex items-center justify-between font-semibold text-navy-brand"
                          >
                            <span>{CONSULTATION_TYPE_DISPLAY[fee.consultationType][locale]}</span>
                            <span className="text-emerald-brand">{formatted}</span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="mt-1.5 text-body-sm text-ink-secondary">
                      {isTelugu
                        ? 'సంప్రదింపు రుసుము వివరాల కోసం దయచేసి రిసెప్షన్‌ను సంప్రదించండి.'
                        : 'Please contact reception for consultation fee information.'}
                    </p>
                  )}
                </div>
              </div>
            </ClinicalInfoFrame>
          </div>
        </div>
      </EditorialSection>

      {/* 08–10: Consultant Availability & Appointment Handoff */}
      <EditorialSection id="consultant-availability-panel" surface="ivory" withTopDivider>
        <ConsultantAvailabilityPanel
          consultant={consultant}
          scheduleRules={scheduleRules}
          scheduleExceptions={scheduleExceptions}
        />
      </EditorialSection>

      {/* 11: Related Speciality Navigation */}
      {primarySpeciality && (
        <EditorialSection surface="white" withTopDivider>
          <div className="flex flex-col justify-between gap-6 rounded-panel border border-border-hairline bg-ivory-elevated p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="space-y-2">
              <p className="text-caption font-semibold uppercase tracking-[0.1em] text-gold-ink">
                {dict.doctors.medicalSpeciality}
              </p>
              <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
                {primarySpeciality.name[locale]}
              </h2>
              <p className="max-w-reading text-body-sm text-ink-secondary">
                {primarySpeciality.summary[locale]}
              </p>
              {additionalSpecialities.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {additionalSpecialities.map((extra) =>
                    extra ? (
                      <Link
                        key={extra.slug}
                        href={`/specialities/${extra.slug}`}
                        className="text-caption font-semibold text-emerald-brand hover:underline"
                      >
                        {extra.name[locale]}
                      </Link>
                    ) : null,
                  )}
                </div>
              )}
            </div>

            <Link
              href={`/specialities/${primarySpeciality.slug}`}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
            >
              <span>
                {isTelugu
                  ? `${primarySpeciality.name.te} చూడండి`
                  : `Explore ${primarySpeciality.name.en}`}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </EditorialSection>
      )}

      {/* 12: Related Verified Consultants (Hidden when empty) */}
      {relatedConsultants.length > 0 && (
        <EditorialSection surface="ivory" withTopDivider>
          <div className="space-y-6">
            <SectionHeading
              eyebrow={isTelugu ? 'సంబంధిత నిపుణులు' : 'DEPARTMENT CONSULTANTS'}
              title={
                isTelugu
                  ? `${primarySpeciality?.name.te ?? ''} విభాగంలోని ఇతర వైద్య నిపుణులు`
                  : `Other verified consultants in ${primarySpeciality?.name.en ?? 'this department'}`
              }
            />
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {relatedConsultants.map((doc) => (
                <ConsultantDirectoryCard key={doc.id} consultant={doc} locale={locale} />
              ))}
            </div>
          </div>
        </EditorialSection>
      )}

      {/* 13: Consultant FAQs */}
      <EditorialSection
        surface={relatedConsultants.length > 0 ? 'white' : 'ivory'}
        withTopDivider
      >
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={isTelugu ? 'సందేహాలు' : 'CONSULTATION FAQ'}
              title={
                isTelugu
                  ? 'సంప్రదింపు మరియు అపాయింట్‌మెంట్ వివరాలు'
                  : 'Consultation & timing guidance'
              }
            />
          </div>
          <div className="lg:col-span-7">
            <EditorialAccordion
              defaultOpenIds={['doc-timings']}
              items={DOCTOR_DIRECTORY_FAQS.slice(0, 5).map((faq) => ({
                id: faq.id,
                title: faq.question[locale],
                content: faq.answer[locale],
              }))}
            />
          </div>
        </div>
      </EditorialSection>

      {/* 14: Hospital Contact & CTA */}
      <EditorialSection
        surface={relatedConsultants.length > 0 ? 'ivory' : 'white'}
        withTopDivider
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <HospitalContactPanel locale={locale} />
          </div>
          <div className="lg:col-span-5">
            <ConsultationCta
              variant="consultant"
              consultantName={consultant.displayName}
              consultantId={consultant.id}
              specialitySlug={consultant.primarySpecialitySlug}
            />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
