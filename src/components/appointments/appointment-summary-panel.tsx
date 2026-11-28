'use client';

import { Calendar, Clock, Phone, ShieldAlert, Stethoscope, User } from 'lucide-react';
import Link from 'next/link';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import type { AppointmentBookingState } from '@/features/appointments/booking-state';
import type { PublicSpecialityClientItem } from '@/lib/api/client-contracts';
import { formatHospitalDate } from '@/lib/formatting';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { Locale } from '@/types/i18n';

export interface AppointmentSummaryPanelProps {
  readonly state: AppointmentBookingState;
  readonly specialities: ReadonlyArray<PublicSpecialityClientItem>;
  readonly selectedConsultant: ConsultantPublicDTO | null;
  readonly locale: Locale;
}

/**
 * Contextual appointment preference summary panel + reception telephone help +
 * non-blocked emergency helpline access. Explicitly labels selections as preferences
 * (not confirmed slots) and never renders invented fees, references, or timers.
 */
export function AppointmentSummaryPanel({
  state,
  specialities,
  selectedConsultant,
  locale,
}: AppointmentSummaryPanelProps) {
  const isTe = locale === 'te';
  const matchedSpec = specialities.find((s) => s.slug === state.specialitySlug);
  const specLabel = matchedSpec
    ? isTe
      ? matchedSpec.nameTe
      : matchedSpec.nameEn
    : isTe
      ? 'ఇంకా ఎంచుకోలేదు'
      : 'Not yet selected';

  const consultantLabel = state.requestedConsultantId
    ? selectedConsultant?.displayName ??
      (isTe ? 'వైద్యుడిని ఎంచుకున్నారు' : 'Selected verified consultant')
    : isTe
      ? 'నిర్దిష్ట వైద్యుడి ఎంపిక లేదు (రిసెప్షన్ సమన్వయం)'
      : 'No specific consultant preference';

  const sessionCopy = APPOINTMENT_BOOKING_COPY.step2.sessions[state.preferredSession];
  const consultationTypeLabel =
    APPOINTMENT_BOOKING_COPY.step1.consultationTypes[state.consultationType].label[locale];

  return (
    <aside
      aria-label={isTe ? 'అభ్యర్థన సారాంశం మరియు సహాయం' : 'Request preferences and assistance'}
      className="space-y-5 lg:sticky lg:top-24"
    >
      <div className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial sm:p-6">
        <div className="border-b border-border-hairline pb-3">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-gold-ink">
            {isTe ? 'అభ్యర్థన ప్రాధాన్యతలు' : 'APPOINTMENT PREFERENCES'}
          </p>
          <h2 className="mt-1 font-heading text-title-sm font-semibold text-navy-brand">
            {isTe ? 'మీ ప్రస్తుత ఎంపికలు' : 'Summary so far'}
          </h2>
          <p className="mt-1 text-caption text-ink-muted">
            {isTe
              ? 'ఇవి మీ ప్రాధాన్యతలు మాత్రమే — ఆసుపత్రి నిర్ధారణతో అపాయింట్మెంట్ ఖరారవుతుంది.'
              : 'Request preferences only — subject to hospital review and confirmation.'}
          </p>
        </div>

        <dl className="mt-4 space-y-3.5 text-body-sm">
          <div className="flex items-start gap-2.5">
            <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
            <div>
              <dt className="text-caption font-medium text-ink-muted">
                {isTe ? 'వైద్య విభాగం' : 'Medical Speciality'}
              </dt>
              <dd className="font-semibold text-navy-brand">{specLabel}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <User className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
            <div>
              <dt className="text-caption font-medium text-ink-muted">
                {isTe ? 'వైద్యుల ఎంపిక' : 'Consultant Preference'}
              </dt>
              <dd className="font-semibold text-navy-brand">{consultantLabel}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
            <div>
              <dt className="text-caption font-medium text-ink-muted">
                {APPOINTMENT_BOOKING_COPY.step1.consultationTypeHeading[locale]}
              </dt>
              <dd className="font-semibold text-navy-brand">{consultationTypeLabel}</dd>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
            <div>
              <dt className="text-caption font-medium text-ink-muted">
                {isTe ? 'కోరుకున్న తేదీ & సమయం (IST)' : 'Preferred Date & Session (IST)'}
              </dt>
              <dd className="font-semibold text-navy-brand">
                {state.preferredDate
                  ? `${formatHospitalDate(state.preferredDate, locale)} · ${sessionCopy.label[locale]}`
                  : isTe
                    ? 'దశ 02 లో ఎంచుకోవాల్సి ఉంది'
                    : 'Selected in Step 02'}
              </dd>
            </div>
          </div>
        </dl>
      </div>

      {/* Reception Telephone Assistance */}
      <div className="rounded-panel border border-emerald-brand/20 bg-sage-brand/45 p-5">
        <h3 className="font-heading text-body font-semibold text-navy-brand">
          {APPOINTMENT_BOOKING_COPY.reception.heading[locale]}
        </h3>
        <p className="mt-1.5 text-caption text-ink-secondary">
          {APPOINTMENT_BOOKING_COPY.reception.assistanceCopy[locale]}
        </p>
        <p className="mt-2 text-caption font-medium text-navy-brand">
          {HOSPITAL_CONFIG.opdSchedule.operatingDays[locale]} ·{' '}
          {HOSPITAL_CONFIG.opdSchedule.sessions
            .map((s) => s.displayRange[locale])
            .join(' / ')}
        </p>
        <a
          href={HOSPITAL_CONFIG.contact.telHref}
          className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-editorial bg-emerald-brand px-4 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
        >
          <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
          <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
        </a>
      </div>

      {/* Persistent Emergency Access Notice */}
      <div
        role="note"
        className="rounded-panel border border-emergency-red/30 bg-emergency-soft p-4 text-caption text-navy-brand"
      >
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-emergency-red" aria-hidden="true" />
          <div className="space-y-1.5">
            <p className="font-semibold text-emergency-red">
              {isTe ? 'వైద్య అత్యవసర సహాయం' : 'Urgent Medical Assistance'}
            </p>
            <p className="text-ink-secondary">{APPOINTMENT_BOOKING_COPY.emergency.notice[locale]}</p>
            <div className="flex flex-wrap items-center gap-3 pt-1 font-semibold">
              <a
                href="tel:112"
                className="inline-flex min-h-[36px] items-center rounded-editorial bg-emergency-red px-3 py-1 text-clinical-white hover:bg-emergency-red/90"
              >
                {isTe ? '112 కు కాల్ చేయండి' : 'Call 112'}
              </a>
              <Link href="/emergency" className="text-emergency-red underline underline-offset-4">
                {isTe ? 'అత్యవసర పేజీ' : 'Emergency Info'}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
