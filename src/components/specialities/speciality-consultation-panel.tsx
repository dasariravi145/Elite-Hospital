'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Calendar, Clock, Phone } from 'lucide-react';
import Link from 'next/link';
import { Controller, useForm } from 'react-hook-form';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { SPECIALITIES_REGISTRY, getSpecialityBySlug } from '@/content/specialities';
import { buildSafeAppointmentHandoffHref } from '@/features/appointments/idempotency';
import { useLanguage } from '@/hooks/use-language';
import type { SpecialitySlug } from '@/types/hospital';
import {
  homepageConsultationPreferenceSchema,
  type HomepageConsultationPreferencePayload,
} from '@/validation/appointment';
import { NavigationAction } from '@/components/layout/navigation-action';
import { Button } from '@/components/ui/button';
import { DateSelect } from '@/components/ui/date-picker';
import { FormField } from '@/components/ui/input';
import { SectionHeading } from '@/components/ui/section-heading';
import { Select } from '@/components/ui/select';

export interface SpecialityConsultationPanelProps {
  initialSpecialitySlug: SpecialitySlug;
}

/**
 * Contextual Signature Emerald consultation planning panel for speciality detail pages.
 * Displays general OPD hours alongside preference validation without simulating
 * slot reservation or collecting medical details.
 */
export function SpecialityConsultationPanel({
  initialSpecialitySlug,
}: SpecialityConsultationPanelProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const [submittedPreference, setSubmittedPreference] =
    useState<HomepageConsultationPreferencePayload | null>(null);

  const initialSpeciality = getSpecialityBySlug(initialSpecialitySlug);

  const {
    register,
    control,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<HomepageConsultationPreferencePayload>({
    resolver: zodResolver(homepageConsultationPreferenceSchema),
    defaultValues: {
      specialitySlug: initialSpecialitySlug,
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

  const selectedRecord = submittedPreference
    ? getSpecialityBySlug(submittedPreference.specialitySlug)
    : initialSpeciality;

  return (
    <div className="grid grid-cols-1 gap-10 rounded-panel border border-emerald-deep bg-emerald-brand p-6 text-clinical-white sm:p-10 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-5">
        <SectionHeading
          tone="light"
          eyebrow={isTelugu ? 'సంప్రదింపు ప్రణాళిక' : 'PLAN YOUR CONSULTATION'}
          title={
            initialSpeciality
              ? isTelugu
                ? `${initialSpeciality.name.te} సంప్రదింపు అభ్యర్థన`
                : `Arrange a ${initialSpeciality.name.en} consultation`
              : isTelugu
                ? 'వైద్య సంప్రదింపును ఏర్పాటు చేసుకోండి'
                : 'Your next consultation starts here.'
          }
          subtitle={
            isTelugu
              ? 'మీకు అనుకూలమైన తేదీ మరియు ఓపీడీ సమయాన్ని ఎంచుకోండి. రిసెప్షన్ వైద్యుల అందుబాటును నిర్ధారిస్తుంది.'
              : 'Choose your preferred consultation date and OPD session. Our reception desk confirms consultant availability.'
          }
        />

        <div className="mt-6 rounded-panel border border-ivory-brand/20 bg-emerald-deep/65 p-5">
          <div className="flex items-center gap-2 text-body-sm font-semibold text-gold-brand">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>{dict.opd.heading}</span>
          </div>
          <p className="mt-2 text-body font-semibold text-clinical-white">
            {HOSPITAL_CONFIG.opdSchedule.operatingDays[locale]}
          </p>
          <ul className="mt-1.5 space-y-1 text-body-sm text-ivory-brand/90">
            {HOSPITAL_CONFIG.opdSchedule.sessions.map((session) => (
              <li key={session.id}>
                {session.label[locale]}: {session.displayRange[locale]}
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-ivory-brand/15 pt-2.5 text-caption text-ivory-brand/80">
            {dict.opd.consultantDisclaimer}
          </p>
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-panel border border-border-hairline bg-clinical-white p-6 text-ink-primary sm:p-8">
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
                label={isTelugu ? 'కోరుకున్న తేదీ' : 'Preferred Consultation Date'}
                required
                hint={isTelugu ? 'సోమవారం నుండి శనివారం (IST)' : 'Monday to Saturday (IST)'}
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
                ? 'ఆధార్ సంఖ్య లేదా వైద్య నివేదికలు ఇక్కడ నమోదు చేయవద్దు.'
                : 'Do not enter symptoms, Aadhaar numbers, or medical reports here. Selecting preferences does not reserve a slot.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                leftIcon={<Calendar className="h-4 w-4 text-gold-brand" />}
              >
                {isTelugu
                  ? 'సంప్రదింపు ప్రాధాన్యత తనిఖీ'
                  : 'Review Consultation Preference'}
              </Button>

              <NavigationAction
                routeKey="appointments"
                href={handoffHref}
                label={dict.common.bookConsultation}
                className="inline-flex min-h-[48px] items-center justify-center rounded-editorial border border-border-hairline px-4 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
              >
                <span>{dict.common.bookConsultation}</span>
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
                  ? 'రిసెప్షన్ నిర్ధారణ అవసరం'
                  : 'Reception confirmation required'}
              </p>
              <p className="mt-1.5 text-body-sm text-ink-secondary">
                {isTelugu
                  ? `${selectedRecord?.name.te ?? submittedPreference.specialitySlug} · ${submittedPreference.preferredDate}. మీ అపాయింట్మెంట్ అభ్యర్థనను కొనసాగించడానికి లేదా రిసెప్షన్‌కు కాల్ చేయడానికి క్రింది బటన్‌ను ఎంచుకోండి.`
                  : `Selected ${selectedRecord?.name.en ?? submittedPreference.specialitySlug} for ${submittedPreference.preferredDate} (${submittedPreference.preferredSession} OPD). Continue below to complete an appointment request for hospital review.`}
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
  );
}
