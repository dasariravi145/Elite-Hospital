import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import type { PatientAppointmentStatusDTO } from '@/lib/api/client-contracts';
import { formatHospitalDate } from '@/lib/formatting';
import type { Locale } from '@/types/i18n';

export interface AppointmentSummaryAndPrepProps {
  readonly appointment: PatientAppointmentStatusDTO;
  readonly locale: Locale;
}

/**
 * Displays authorized appointment preferences vs confirmed consultant assignment,
 * avoiding sensitive contact details, internal IDs, or fabricated fees/instructions,
 * alongside general Patient Guide preparation suggestions.
 */
export function AppointmentSummaryAndPrep({
  appointment,
  locale,
}: AppointmentSummaryAndPrepProps) {
  const isTe = locale === 'te';

  return (
    <div className="space-y-6">
      {/* Structured Preferences vs Hospital-Confirmed Assignment */}
      <section
        aria-labelledby="appointment-summary-details-heading"
        className="rounded-panel border border-border-hairline bg-clinical-white p-5 sm:p-6"
      >
        <h3
          id="appointment-summary-details-heading"
          className="font-heading text-title-sm font-semibold text-navy-brand"
        >
          {isTe ? 'అపాయింట్మెంట్ సమాచార సారాంశం' : 'Appointment Information Summary'}
        </h3>

        <dl className="mt-4 grid grid-cols-1 gap-4 text-body-sm sm:grid-cols-2">
          <div>
            <dt className="text-caption font-medium text-ink-muted">
              {isTe ? 'వైద్య విభాగం' : 'Requested Speciality'}
            </dt>
            <dd className="mt-0.5 font-semibold text-navy-brand">
              {appointment.specialityName}
            </dd>
          </div>

          <div>
            <dt className="text-caption font-medium text-ink-muted">
              {APPOINTMENT_BOOKING_COPY.step1.consultationTypeHeading[locale]}
            </dt>
            <dd className="mt-0.5 font-semibold text-navy-brand">
              {APPOINTMENT_BOOKING_COPY.step1.consultationTypes[appointment.consultationType].label[locale]}
            </dd>
          </div>

          <div>
            <dt className="text-caption font-medium text-ink-muted">
              {isTe ? 'మీరు కోరిన తేదీ & సమయం (ప్రాధాన్యత)' : 'Requested Date & Session (Preference)'}
            </dt>
            <dd className="mt-0.5 font-semibold text-navy-brand">
              {formatHospitalDate(appointment.preferredDate, locale)} ·{' '}
              {APPOINTMENT_BOOKING_COPY.step2.sessions[appointment.preferredSession].label[locale]}
            </dd>
          </div>

          <div>
            <dt className="text-caption font-medium text-ink-muted">
              {isTe ? 'మీరు ఎంచుకున్న వైద్యులు' : 'Requested Consultant Preference'}
            </dt>
            <dd className="mt-0.5 font-semibold text-navy-brand">
              {appointment.requestedConsultantDisplayName ??
                APPOINTMENT_BOOKING_COPY.step1.noPreferenceTitle[locale]}
            </dd>
          </div>

          {appointment.confirmedConsultantDisplayName && (
            <div className="sm:col-span-2 rounded-editorial border border-emerald-brand/20 bg-sage-brand/30 p-3">
              <dt className="text-caption font-semibold uppercase tracking-[0.06em] text-emerald-brand">
                {isTe ? 'ఆసుపత్రి కేటాయించిన వైద్యులు' : 'Hospital-Confirmed Consultant'}
              </dt>
              <dd className="mt-0.5 font-semibold text-navy-brand">
                {appointment.confirmedConsultantDisplayName}
              </dd>
            </div>
          )}
        </dl>
      </section>

      {/* Visit Preparation Guidance (Safe, Non-Clinical, Integrated with Patient Guide) */}
      <section
        aria-labelledby="visit-preparation-heading"
        className="rounded-panel border border-border-hairline bg-ivory-elevated p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="visit-preparation-heading"
            className="font-heading text-body font-semibold text-navy-brand"
          >
            {APPOINTMENT_TRACKING_COPY.dashboard.preparationHeading[locale]}
          </h3>

          <Link
            href="/patient-guide"
            className="inline-flex items-center gap-1 text-caption font-semibold text-emerald-brand hover:underline"
          >
            <span>{isTe ? 'పూర్తి రోగుల మార్గదర్శి' : 'View Patient Guide'}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <ul className="mt-3 space-y-2 text-body-sm text-ink-secondary">
          {APPOINTMENT_TRACKING_COPY.dashboard.preparationItems.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                aria-hidden="true"
              />
              <span>{item[locale]}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
