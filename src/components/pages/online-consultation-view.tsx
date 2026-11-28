'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, Info, Phone, VideoOff } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { buildSafeAppointmentHandoffHref } from '@/features/appointments/idempotency';
import { useLanguage } from '@/hooks/use-language';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import { ConsultantDirectoryCard } from '@/components/doctors/consultant-directory-card';
import { GeneralEnquiryForm } from '@/components/enquiries/general-enquiry-form';
import { HospitalContactPanel } from '@/components/medical/hospital-info-panels';
import { EditorialReveal } from '@/components/shared/motion-primitives';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import {
  ClinicalInfoFrame,
  EditorialSection,
  SignatureEditorialLine,
} from '@/components/ui/editorial';
import { SectionHeading } from '@/components/ui/section-heading';

export interface OnlineConsultationPageViewProps {
  eligibleConsultants: ReadonlyArray<ConsultantPublicDTO>;
}

export function OnlineConsultationPageView({
  eligibleConsultants,
}: OnlineConsultationPageViewProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const [preferredDate, setPreferredDate] = useState('');
  const [preferredSession, setPreferredSession] = useState<'morning' | 'evening'>('morning');
  const [preferredDepartment, setPreferredDepartment] = useState('');

  return (
    <>
      <section
        aria-labelledby="online-consultation-heading"
        className="border-b border-border-hairline bg-ivory-brand pb-8 pt-5 sm:pb-12 sm:pt-6 lg:pb-14 lg:pt-8"
      >
        <Container>
          <Breadcrumbs
            className="mb-8"
            includeStructuredData
            items={[
              { label: isTelugu ? 'హోమ్' : 'Home', href: '/', isImplemented: true },
              {
                label: dict.publicPages.onlineConsultation,
                href: '/online-consultation',
                isImplemented: true,
              },
            ]}
          />

          <div className="max-w-reading">
            <EditorialReveal>
              <div className="flex flex-col gap-5">
                <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
                  <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
                  <span>
                    {isTelugu
                      ? 'ఆన్‌లైన్ వైద్య సంప్రదింపుల విచారణలు'
                      : 'ONLINE CONSULTATION ENQUIRIES'}
                  </span>
                </div>

                <h1
                  id="online-consultation-heading"
                  className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
                >
                  {isTelugu
                    ? 'ఆన్‌లైన్ సంప్రదింపు ఎంపికల గురించి తెలుసుకోండి.'
                    : 'Enquire about consultation options.'}
                </h1>

                <p className="text-body-lg text-ink-secondary">
                  {isTelugu
                    ? 'రిమోట్ లేదా ఫాలో-అప్ సంప్రదింపుల లభ్యత అనేది సంబంధిత వైద్య నిపుణులు మరియు రోగి ఆరోగ్య పరిస్థితిపై ఆధారపడి ఉంటుంది. దయచేసి రిసెప్షన్‌కు కాల్ చేసి వివరాలను ధృవీకరించుకోండి.'
                    : 'Whether a follow-up or remote consultation enquiry is appropriate depends on the clinical concern and the consultant’s availability. Please confirm directly with reception.'}
                </p>
              </div>
            </EditorialReveal>
          </div>
        </Container>
      </section>

      <EditorialSection surface="white">
        <div className="space-y-8">
          <SectionHeading
            headingId="teleconsult-scope-heading"
            eyebrow={isTelugu ? 'స్పష్టమైన పరిమితులు' : 'Service Scope Notice'}
            title={
              isTelugu
                ? 'ప్రస్తుత వెబ్‌సైట్ విడుదలలో ఆన్‌లైన్ సంప్రదింపు విధానం'
                : 'Current remote consultation guidance'
            }
          />

          <ClinicalInfoFrame tone="ivory">
            <div className="flex items-start gap-3">
              <VideoOff
                className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand"
                aria-hidden="true"
              />
              <div className="space-y-2 text-body-sm text-ink-secondary">
                <p className="font-semibold text-navy-brand">
                  {isTelugu
                    ? 'లైవ్ వీడియో కాల్స్ లేదా ఆన్‌లైన్ ప్రిస్క్రిప్షన్‌లు ప్రస్తుతం పోర్టల్‌లో అందుబాటులో లేవు.'
                    : 'Live video consultations, remote prescribing, and online payments are not hosted on this website.'}
                </p>
                <p>
                  {isTelugu
                    ? 'అత్యవసర వైద్య పరిస్థితులలో ఆన్‌లైన్ లేదా ఫోన్ విచారణలపై ఆధారపడకండి — వెంటనే 112 కు కాల్ చేయండి లేదా ఆసుపత్రికి వెళ్లండి.'
                    : 'Never use remote consultation enquiries for acute chest pain, breathing distress, trauma, or urgent symptoms. Call 112 immediately for emergencies.'}
                </p>
              </div>
            </div>
          </ClinicalInfoFrame>

          {/* Honest Enquiry-Only Preference Helper */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="rounded-panel border border-border-hairline bg-ivory-brand p-6 lg:col-span-6">
              <div className="flex items-center gap-2 text-body-sm font-semibold text-navy-brand">
                <Calendar className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                <span>
                  {isTelugu
                    ? 'విచారణ ప్రాధాన్యత గమనిక (అపాయింట్‌మెంట్ నిర్ధారణ కాదు)'
                    : 'Prepare Your Enquiry Details (Enquiry Preference Only)'}
                </span>
              </div>
              <p className="mt-2 text-caption text-ink-muted">
                {isTelugu
                  ? 'ఈ ఎంపిక కేవలం మీ కాల్ వివరాల సిద్ధత కోసం మాత్రమే. ఇది లైవ్ స్లాట్ లేదా రిజర్వేషన్‌ను చూపదు.'
                  : 'Selecting a date and session helps you prepare when calling reception. It does not confirm a live tele-consultation slot.'}
              </p>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="online-enquiry-date"
                    className="text-caption font-semibold text-navy-brand"
                  >
                    {isTelugu ? 'ఇష్టమైన తేదీ' : 'Preferred Date'}
                  </label>
                  <input
                    id="online-enquiry-date"
                    type="date"
                    value={preferredDate}
                    onChange={(event) => setPreferredDate(event.target.value)}
                    className="min-h-[44px] rounded-editorial border border-border-hairline bg-clinical-white px-3 py-2 text-body-sm text-navy-brand"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="online-enquiry-session"
                    className="text-caption font-semibold text-navy-brand"
                  >
                    {isTelugu ? 'సమయ విభాగం' : 'OPD Session'}
                  </label>
                  <select
                    id="online-enquiry-session"
                    value={preferredSession}
                    onChange={(event) =>
                      setPreferredSession(event.target.value as 'morning' | 'evening')
                    }
                    className="min-h-[44px] rounded-editorial border border-border-hairline bg-clinical-white px-3 py-2 text-body-sm text-navy-brand"
                  >
                    <option value="morning">
                      {isTelugu ? 'ఉదయం (9:30 AM – 1:30 PM)' : 'Morning (9:30 AM – 1:30 PM)'}
                    </option>
                    <option value="evening">
                      {isTelugu ? 'సాయంత్రం (4:00 PM – 7:30 PM)' : 'Evening (4:00 PM – 7:30 PM)'}
                    </option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label
                    htmlFor="online-enquiry-dept"
                    className="text-caption font-semibold text-navy-brand"
                  >
                    {isTelugu ? 'వైద్య విభాగం (ఐచ్ఛికం)' : 'Speciality (Optional)'}
                  </label>
                  <select
                    id="online-enquiry-dept"
                    value={preferredDepartment}
                    onChange={(event) => setPreferredDepartment(event.target.value)}
                    className="min-h-[44px] rounded-editorial border border-border-hairline bg-clinical-white px-3 py-2 text-body-sm text-navy-brand"
                  >
                    <option value="">
                      {isTelugu ? 'రిసెప్షన్ సహాయంతో ఎంచుకోండి' : 'Not sure — discuss with reception'}
                    </option>
                    {SPECIALITIES_REGISTRY.map((spec) => (
                      <option key={spec.slug} value={spec.slug}>
                        {spec.name[locale]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3 border-t border-border-hairline pt-4">
                <a
                  href={HOSPITAL_CONFIG.contact.telHref}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                >
                  <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                  <span>
                    {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                  </span>
                </a>
                <Link
                  href={buildSafeAppointmentHandoffHref({
                    specialitySlug: (preferredDepartment || undefined) as
                      | SpecialitySlug
                      | undefined,
                    preferredDate: preferredDate || undefined,
                    preferredSession,
                    consultationType: eligibleConsultants.length > 0 ? 'online' : undefined,
                  })}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                >
                  <span>{dict.common.bookAppointment}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-6">
              <div className="rounded-panel border border-border-hairline bg-clinical-white p-6">
                <h3 className="mb-3 font-heading text-body font-semibold text-navy-brand">
                  {isTelugu
                    ? 'ఆన్‌లైన్ సంప్రదింపు గురించి సాధారణ విచారణ పంపండి'
                    : 'Send an online consultation enquiry'}
                </h3>
                <GeneralEnquiryForm
                  defaultCategory="online_consultation_information"
                  allowedCategories={[
                    'online_consultation_information',
                    'consultation_information',
                  ]}
                />
              </div>
              <HospitalContactPanel locale={locale} />
              <div className="flex items-start gap-2.5 rounded-panel border border-border-hairline bg-sage-brand/30 p-4 text-caption text-ink-secondary">
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                  aria-hidden="true"
                />
                <span>
                  {preferredDate
                    ? isTelugu
                      ? `మీరు ఎంచుకున్న ప్రాధాన్యత: ${preferredDate} (${preferredSession}). దయచేసి లభ్యత కోసం రిసెప్షన్‌కు కాల్ చేయండి.`
                      : `Selected enquiry preference: ${preferredDate} (${preferredSession} session). Call reception to confirm availability.`
                    : isTelugu
                      ? 'ప్రత్యక్ష ఆసుపత్రి సందర్శన కోసం రోగుల మార్గదర్శి మరియు వైద్యుల జాబితాను చూడండి.'
                      : 'Most initial clinical assessments require an in-person hospital visit. Browse Doctors or Patient Guide for preparation details.'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </EditorialSection>

      <EditorialSection surface="ivory" withTopDivider>
        <SignatureEditorialLine />
        <div className="mt-10 space-y-6">
          <SectionHeading
            headingId="online-consultants-heading"
            eyebrow={isTelugu ? 'వైద్య నిపుణుల అర్హత' : 'Consultant Eligibility'}
            title={
              isTelugu
                ? 'ఆన్‌లైన్ సంప్రదింపు విచారణల కోసం అర్హులైన వైద్యులు'
                : 'Consultants eligible for online consultation enquiries'
            }
          />

          {eligibleConsultants.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {eligibleConsultants.map((consultant) => (
                <ConsultantDirectoryCard
                  key={consultant.id}
                  consultant={consultant}
                  locale={locale}
                />
              ))}
            </div>
          ) : (
            <ClinicalInfoFrame tone="white">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="max-w-reading text-body-sm text-ink-secondary">
                  {isTelugu
                    ? 'ఆన్‌లైన్ లేదా రిమోట్ సంప్రదింపుల కోసం వైద్యుల అర్హత జాబితా ఇంకా ధృవీకరించబడలేదు. దయచేసి రిసెప్షన్ నంబర్‌కు కాల్ చేసి తెలుసుకోండి.'
                    : 'No verified consultants are currently listed for remote consultation enquiries pending hospital confirmation. View the general Doctors directory or call reception.'}
                </p>
                <Link
                  href="/doctors"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 font-semibold text-emerald-brand hover:underline"
                >
                  <span>{dict.doctors.findDoctor}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </ClinicalInfoFrame>
          )}
        </div>
      </EditorialSection>
    </>
  );
}
