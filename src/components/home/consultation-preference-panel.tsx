'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Calendar, Clock, Phone } from 'lucide-react';
import Link from 'next/link';
import { Controller, useForm } from 'react-hook-form';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { HOMEPAGE_COPY } from '@/content/homepage';
import { SPECIALITIES_REGISTRY, getSpecialityBySlug } from '@/content/specialities';
import { buildSafeAppointmentHandoffHref } from '@/features/appointments/idempotency';
import { useLanguage } from '@/hooks/use-language';
import {
  homepageConsultationPreferenceSchema,
  type HomepageConsultationPreferencePayload,
} from '@/validation/appointment';
import { NavigationAction } from '@/components/layout/navigation-action';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { DateSelect } from '@/components/ui/date-picker';
import { FormField } from '@/components/ui/input';
import { SectionHeading } from '@/components/ui/section-heading';
import { Select } from '@/components/ui/select';

/**
 * Section 10: Signature emerald consultation planning section.
 * Captures non-sensitive scheduling preferences (speciality, date, session)
 * without collecting Aadhaar/symptoms or simulating backend booking confirmation.
 */
export function ConsultationPreferencePanel() {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const [submittedPreference, setSubmittedPreference] =
    useState<HomepageConsultationPreferencePayload | null>(null);

  const {
    register,
    control,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<HomepageConsultationPreferencePayload>({
    resolver: zodResolver(homepageConsultationPreferenceSchema),
    defaultValues: {
      specialitySlug: 'orthopaedics',
      preferredDate: '',
      preferredSession: 'morning',
    },
  });

  const watchedSpeciality = watch('specialitySlug');
  const watchedDate = watch('preferredDate');
  const watchedSession = watch('preferredSession');

  const handoffHref = buildSafeAppointmentHandoffHref({
    specialitySlug: watchedSpeciality,
    preferredDate: watchedDate || undefined,
    preferredSession: watchedSession,
  });

  const onSubmit = (data: HomepageConsultationPreferencePayload) => {
    setSubmittedPreference(data);
  };

  const selectedSpecialityRecord = submittedPreference
    ? getSpecialityBySlug(submittedPreference.specialitySlug)
    : undefined;

  return (
    <section
      id="plan-your-visit"
      aria-labelledby="consultation-plan-heading"
      className="border-b border-emerald-deep bg-emerald-brand py-14 text-clinical-white sm:py-20 lg:py-24"
    >
      <Container>
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-14">
          {/* Left editorial details & OPD hours */}
          <div className="lg:col-span-5">
            <SectionHeading
              headingId="consultation-plan-heading"
              tone="light"
              eyebrow={HOMEPAGE_COPY.booking.eyebrow[locale]}
              title={HOMEPAGE_COPY.booking.heading[locale]}
              subtitle={HOMEPAGE_COPY.booking.subtitle[locale]}
            />

            <div className="mt-8 rounded-panel border border-ivory-brand/20 bg-emerald-deep/60 p-6">
              <div className="flex items-center gap-2.5 text-body-sm font-semibold text-gold-brand">
                <Clock className="h-4 w-4" aria-hidden="true" />
                <span>{dict.opd.heading}</span>
              </div>

              <p className="mt-3 text-body font-semibold text-clinical-white">
                {HOSPITAL_CONFIG.opdSchedule.operatingDays[locale]}
              </p>

              <ul className="mt-2 space-y-1.5 text-body-sm text-ivory-brand/90">
                {HOSPITAL_CONFIG.opdSchedule.sessions.map((session) => (
                  <li key={session.id}>
                    <span className="font-medium text-clinical-white">
                      {session.label[locale]}:{' '}
                    </span>
                    <span>{session.displayRange[locale]}</span>
                  </li>
                ))}
              </ul>

              <p className="mt-4 border-t border-ivory-brand/15 pt-3 text-caption text-ivory-brand/80">
                {dict.opd.consultantDisclaimer}
              </p>
            </div>
          </div>

          {/* Right compact consultation preference form */}
          <div className="lg:col-span-7">
            <div className="rounded-panel border border-border-hairline bg-clinical-white p-6 text-ink-primary shadow-elevated sm:p-8">
              <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
                <FormField
                  label={isTelugu ? 'వైద్య విభాగం' : 'Medical Speciality'}
                  required
                  error={errors.specialitySlug?.message}
                >
                  {(fieldProps) => (
                    <Select
                      {...fieldProps}
                      {...register('specialitySlug')}
                      hasError={Boolean(errors.specialitySlug)}
                      options={SPECIALITIES_REGISTRY.map((spec) => ({
                        value: spec.slug,
                        label: spec.name[locale],
                      }))}
                    />
                  )}
                </FormField>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FormField
                    label={isTelugu ? 'కోరుకున్న తేదీ' : 'Preferred Visit Date'}
                    required
                    hint={
                      isTelugu
                        ? 'సోమవారం నుండి శనివారం (IST)'
                        : 'Monday to Saturday (IST)'
                    }
                    error={errors.preferredDate?.message}
                  >
                    {(fieldProps) => (
                      <Controller
                        control={control}
                        name="preferredDate"
                        render={({ field }) => (
                          <DateSelect
                            id={fieldProps.id}
                            aria-invalid={fieldProps['aria-invalid']}
                            aria-describedby={fieldProps['aria-describedby']}
                            hasError={Boolean(errors.preferredDate)}
                            value={field.value}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            name={field.name}
                          />
                        )}
                      />
                    )}
                  </FormField>

                  <FormField
                    label={isTelugu ? 'ఓపీడీ సమయం' : 'Preferred Session'}
                    required
                    error={errors.preferredSession?.message}
                  >
                    {(fieldProps) => (
                      <Select
                        {...fieldProps}
                        {...register('preferredSession')}
                        hasError={Boolean(errors.preferredSession)}
                        options={HOSPITAL_CONFIG.opdSchedule.sessions.map((session) => ({
                          value: session.id,
                          label: `${session.label[locale]} (${session.displayRange[locale]})`,
                        }))}
                      />
                    )}
                  </FormField>
                </div>

                <p className="text-caption text-ink-muted">
                  {isTelugu
                    ? 'ఈ ప్రాథమిక ఎంపికలో వ్యక్తిగత ఆరోగ్య వివరాలు లేదా ఆధార్ సంఖ్య అవసరం లేదు.'
                    : 'No medical records, symptoms, or Aadhaar numbers are collected here. Selecting preferences does not reserve a slot automatically.'}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    leftIcon={<Calendar className="h-4 w-4 text-gold-brand" />}
                  >
                    {isTelugu
                      ? 'సంప్రదింపు సమాచారాన్ని తనిఖీ చేయండి'
                      : 'Continue Consultation Request'}
                  </Button>

                  <NavigationAction
                    routeKey="appointments"
                    href={handoffHref}
                    label={dict.common.bookConsultation}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-editorial border border-border-hairline px-4 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                  >
                    <span>
                      {isTelugu ? 'పూర్తి బుకింగ్ పేజీ' : 'Appointment Details'}
                    </span>
                  </NavigationAction>
                </div>
              </form>

              {submittedPreference && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mt-6 rounded-editorial border border-emerald-brand/25 bg-sage-brand/60 p-5"
                >
                  <p className="font-heading text-body font-semibold text-navy-brand">
                    {isTelugu
                      ? 'మీ సందర్శన ప్రాధాన్యత నమోదైంది — రిసెప్షన్ నిర్ధారణ అవసరం'
                      : 'Preferences ready — complete your appointment request'}
                  </p>
                  <p className="mt-1.5 text-body-sm text-ink-secondary">
                    {isTelugu
                      ? `ఎంచుకున్న విభాగం: ${selectedSpecialityRecord?.name.te ?? submittedPreference.specialitySlug} · తేదీ: ${submittedPreference.preferredDate}. మీ అభ్యర్థనను పంపడానికి లేదా రిసెప్షన్‌కు కాల్ చేయడానికి క్రింది బటన్‌ను ఎంచుకోండి.`
                      : `Selected department: ${selectedSpecialityRecord?.name.en ?? submittedPreference.specialitySlug} on ${submittedPreference.preferredDate} (${submittedPreference.preferredSession} OPD). Selecting preferences does not confirm a slot; continue below to submit a full request or call reception.`}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Link
                      href={buildSafeAppointmentHandoffHref({
                        specialitySlug: submittedPreference.specialitySlug,
                        preferredDate: submittedPreference.preferredDate,
                        preferredSession: submittedPreference.preferredSession,
                      })}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                    >
                      <span>
                        {isTelugu
                          ? 'అపాయింట్మెంట్ అభ్యర్థనను కొనసాగించండి'
                          : 'Continue to Appointment Request'}
                      </span>
                      <ArrowRight className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                    </Link>

                    <a
                      href={HOSPITAL_CONFIG.contact.telHref}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                    >
                      <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                      <span>
                        {dict.common.callHospital}: {HOSPITAL_CONFIG.contact.primaryDisplay}
                      </span>
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
