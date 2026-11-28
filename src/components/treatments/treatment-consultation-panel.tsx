'use client';

import { useState } from 'react';
import { ArrowRight, Calendar, Clock, Phone } from 'lucide-react';
import Link from 'next/link';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getSpecialityBySlug } from '@/content/specialities';
import { buildSafeAppointmentHandoffHref } from '@/features/appointments/idempotency';
import { useLanguage } from '@/hooks/use-language';
import { getTodayIstIsoDate } from '@/lib/formatting';
import type { TreatmentPublicDTO } from '@/types/treatments';
import { treatmentConsultationPreferenceSchema } from '@/validation/treatment';
import { NavigationAction } from '@/components/layout/navigation-action';
import { Button } from '@/components/ui/button';
import { DateSelect } from '@/components/ui/date-picker';
import { FormField } from '@/components/ui/input';
import { SectionHeading } from '@/components/ui/section-heading';
import { Select } from '@/components/ui/select';

export interface TreatmentConsultationPanelProps {
  treatment: TreatmentPublicDTO;
}

/**
 * Contextual Signature Emerald consultation enquiry panel for procedure detail pages.
 * Does NOT schedule surgery, reserve slots, or collect symptoms/medical reports.
 */
export function TreatmentConsultationPanel({
  treatment,
}: TreatmentConsultationPanelProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const firstRelatedSpeciality = treatment.relatedSpecialitySlugs[0]
    ? getSpecialityBySlug(treatment.relatedSpecialitySlugs[0])
    : undefined;

  const [preferredDate, setPreferredDate] = useState(() => getTodayIstIsoDate());
  const [preferredSession, setPreferredSession] = useState<'morning' | 'evening'>('morning');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const handoffHref = buildSafeAppointmentHandoffHref({
    specialitySlug: firstRelatedSpeciality?.slug,
    preferredDate: preferredDate || undefined,
    preferredSession,
  });

  const handleReviewSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = treatmentConsultationPreferenceSchema.safeParse({
      treatmentSlug: treatment.slug,
      relatedSpecialitySlug: firstRelatedSpeciality?.slug,
      preferredDate,
      preferredSession,
    });

    if (!parsed.success) {
      setValidationError(
        parsed.error.issues[0]?.message ?? 'Select a Monday to Saturday consultation date (IST).',
      );
      setSubmittedNotice(false);
      return;
    }

    setValidationError(null);
    setSubmittedNotice(true);
  };

  return (
    <div className="grid grid-cols-1 gap-8 rounded-panel border border-emerald-deep bg-emerald-brand p-6 text-clinical-white sm:p-10 lg:grid-cols-12 lg:items-start">
      <div className="space-y-5 lg:col-span-5">
        <SectionHeading
          tone="light"
          eyebrow={isTelugu ? 'వైద్య సంప్రదింపు ప్రణాళిక' : 'CONSULTATION PLANNING'}
          title={
            isTelugu
              ? `${treatment.name.te} గురించి సంప్రదించండి`
              : `Arrange a consultation about ${treatment.name.en}`
          }
          subtitle={
            isTelugu
              ? 'ఇక్కడ తేదీని ఎంచుకోవడం ద్వారా కేవలం ఓపీడీ సంప్రదింపు ప్రాధాన్యత మాత్రమే తనిఖీ చేయబడుతుంది; దీనితో శస్త్రచికిత్స షెడ్యూల్ కాదు.'
              : 'Requesting a consultation allows you to speak with a qualified doctor. Selecting a preferred visit window here does not schedule surgery or reserve a slot.'
          }
        />

        <div className="rounded-panel border border-ivory-brand/20 bg-emerald-deep/65 p-5">
          <div className="flex items-center gap-2 text-body-sm font-semibold text-gold-brand">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>{dict.doctors.generalOpdTimings}</span>
          </div>
          <p className="mt-2 text-body-sm font-semibold text-clinical-white">
            {HOSPITAL_CONFIG.opdSchedule.operatingDays[locale]}
          </p>
          <ul className="mt-1 space-y-1 text-caption text-ivory-brand/90">
            {HOSPITAL_CONFIG.opdSchedule.sessions.map((session) => (
              <li key={session.id}>
                {session.label[locale]}: {session.displayRange[locale]}
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-ivory-brand/15 pt-2.5 text-caption text-ivory-brand/85">
            {isTelugu
              ? 'ప్రతి వైద్యుని వ్యక్తిగత వేళలు మారవచ్చు. సందర్శనకు ముందు రిసెప్షన్‌తో నిర్ధారించుకోండి.'
              : 'Individual consultant timings may vary. Confirm specialist availability with reception before travelling.'}
          </p>
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-panel border border-border-hairline bg-clinical-white p-6 text-ink-primary sm:p-8">
          <form onSubmit={handleReviewSubmit} noValidate className="space-y-5">
            {firstRelatedSpeciality && (
              <div className="rounded-editorial border border-border-hairline bg-ivory-elevated px-4 py-3 text-body-sm">
                <span className="font-medium text-ink-muted">
                  {isTelugu ? 'సంబంధిత విభాగం (తాత్కాలికం): ' : 'Linked Department (Provisional): '}
                </span>
                <span className="font-semibold text-navy-brand">
                  {firstRelatedSpeciality.name[locale]}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FormField
                label={isTelugu ? 'కోరుకున్న సందర్శన తేదీ (IST)' : 'Preferred Consultation Date (IST)'}
                hint={isTelugu ? 'సోమవారం నుండి శనివారం' : 'Monday to Saturday'}
                error={validationError ?? undefined}
              >
                {(fieldProps) => (
                  <DateSelect
                    id={fieldProps.id}
                    value={preferredDate}
                    hasError={Boolean(validationError)}
                    onChange={(event) => {
                      setPreferredDate(event.target.value);
                      setSubmittedNotice(false);
                    }}
                  />
                )}
              </FormField>

              <FormField label={isTelugu ? 'ఓపీడీ సమయం' : 'Preferred Session'}>
                {(fieldProps) => (
                  <Select
                    id={fieldProps.id}
                    value={preferredSession}
                    onChange={(event) => {
                      setPreferredSession(event.target.value as 'morning' | 'evening');
                      setSubmittedNotice(false);
                    }}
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
                ? 'దయచేసి వ్యాధి లక్షణాలు, వైద్య నివేదికలు లేదా ఆధార్ సంఖ్యలను ఇక్కడ నమోదు చేయవద్దు.'
                : 'Do not submit symptoms, medical records, or personal ID numbers here.'}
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
                  : 'Check Consultation Enquiry'}
              </Button>

              <NavigationAction
                routeKey="appointments"
                href={handoffHref}
                label={dict.common.bookConsultation}
                className="inline-flex min-h-[48px] items-center justify-center rounded-editorial border border-border-hairline px-4 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
              >
                <span>{dict.common.bookConsultation}</span>
              </NavigationAction>

              <a
                href={HOSPITAL_CONFIG.contact.telHref}
                className="inline-flex min-h-[48px] items-center gap-2 text-body-sm font-semibold text-emerald-brand hover:underline"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
              </a>
            </div>
          </form>

          {submittedNotice && (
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
                  ? `${treatment.name.te} సంప్రదింపు కోసం ${preferredDate} (${preferredSession}) ప్రాధాన్యత సిద్ధంగా ఉంది. దయచేసి అపాయింట్మెంట్ అభ్యర్థనను పంపండి లేదా ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి.`
                  : `You selected an OPD consultation enquiry about ${treatment.name.en} for ${preferredDate} (${preferredSession} OPD). No appointment or surgery is reserved automatically; continue below to request a consultation or call ${HOSPITAL_CONFIG.contact.primaryDisplay}.`}
              </p>
              <Link
                href={handoffHref}
                className="mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-editorial bg-emerald-brand px-4 py-2 text-caption font-semibold text-clinical-white hover:bg-emerald-deep"
              >
                <span>
                  {isTelugu ? 'అపాయింట్మెంట్ అభ్యర్థనను కొనసాగించండి' : 'Continue to Appointment Request'}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-gold-brand" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
