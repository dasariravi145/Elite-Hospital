'use client';

import { useState } from 'react';
import { CalendarPlus, Clock, MapPin, Navigation, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { buildConfirmedAppointmentIcs } from '@/features/appointments/calendar-export';
import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import type { PatientAppointmentStatusDTO } from '@/lib/api/client-contracts';
import { formatHospitalDate } from '@/lib/formatting';
import type { Locale } from '@/types/i18n';
import { Button } from '@/components/ui/button';

export interface ConfirmedAppointmentPanelProps {
  readonly appointment: PatientAppointmentStatusDTO;
  readonly locale: Locale;
}

function formatIstTimeRange(startIso: string, endIso: string, locale: Locale): string {
  const fmt = new Intl.DateTimeFormat(locale === 'te' ? 'te-IN' : 'en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${fmt.format(new Date(startIso))} – ${fmt.format(new Date(endIso))} IST`;
}

/**
 * Displayed ONLY when backend appointment status is genuinely `CONFIRMED`.
 * Never fabricates confirmation times or promises zero waiting time.
 * Provides optional neutral `.ics` download gated strictly on confirmed timestamps.
 */
export function ConfirmedAppointmentPanel({
  appointment,
  locale,
}: ConfirmedAppointmentPanelProps) {
  const isTe = locale === 'te';
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  if (appointment.status !== 'CONFIRMED') {
    return null;
  }

  const hasConfirmedWindow = Boolean(
    appointment.confirmedStartAtIso && appointment.confirmedEndAtIso,
  );

  const handleDownloadIcs = () => {
    const built = buildConfirmedAppointmentIcs(appointment);
    if (!built.ok) {
      setDownloadNote(built.reason);
      return;
    }

    try {
      const blob = new Blob([built.icsContent], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = built.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDownloadNote(
        isTe
          ? 'క్యాలెండర్ ఫైల్ (.ics) డౌన్‌లోడ్ చేయబడింది.'
          : 'Neutral calendar file (.ics) prepared for download.',
      );
    } catch {
      setDownloadNote(
        isTe
          ? 'క్యాలెండర్ ఫైల్ డౌన్‌లోడ్ సాధ్యం కాలేదు.'
          : 'Could not trigger calendar file download in this browser.',
      );
    }
  };

  return (
    <section
      aria-labelledby="confirmed-consultation-heading"
      className="space-y-5 rounded-panel border border-emerald-brand/35 bg-sage-brand/35 p-5 sm:p-7"
    >
      <div className="border-b border-emerald-brand/20 pb-3">
        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-gold-ink">
          {isTe ? 'నిర్ధారించబడిన సంప్రదింపు వివరాలు' : 'CONFIRMED CONSULTATION'}
        </p>
        <h3
          id="confirmed-consultation-heading"
          className="mt-1 font-heading text-title-sm font-semibold text-navy-brand"
        >
          {appointment.specialityName}
          {appointment.confirmedConsultantDisplayName
            ? ` · ${appointment.confirmedConsultantDisplayName}`
            : ''}
        </h3>
      </div>

      <dl className="grid grid-cols-1 gap-4 text-body-sm sm:grid-cols-2">
        <div className="flex items-start gap-2.5">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
          <div>
            <dt className="text-caption font-medium text-ink-muted">
              {isTe ? 'నిర్ధారించబడిన తేదీ & సమయం (IST)' : 'Confirmed Date & Timing (IST)'}
            </dt>
            <dd className="mt-0.5 font-semibold text-navy-brand">
              {hasConfirmedWindow
                ? `${formatHospitalDate(appointment.confirmedStartAtIso!, locale)} · ${formatIstTimeRange(
                    appointment.confirmedStartAtIso!,
                    appointment.confirmedEndAtIso!,
                    locale,
                  )}`
                : isTe
                  ? `${formatHospitalDate(appointment.preferredDate, locale)} — రిసెప్షన్‌తో ఖచ్చితమైన సమయాన్ని ధృవీకరించండి`
                  : `${formatHospitalDate(appointment.preferredDate, locale)} — Confirm exact timing with reception`}
            </dd>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
          <div>
            <dt className="text-caption font-medium text-ink-muted">
              {isTe ? 'ఆసుపత్రి చిరునామా' : 'Hospital Location'}
            </dt>
            <dd className="mt-0.5 text-navy-brand">
              {HOSPITAL_CONFIG.address.formatted[locale]}
            </dd>
          </div>
        </div>
      </dl>

      <p className="text-caption text-ink-secondary">
        {isTe
          ? 'క్లినికల్ అవసరాలను బట్టి ఓపీడీ వేచి ఉండే సమయాలు మారవచ్చు.'
          : 'This confirmation is for an outpatient consultation enquiry and does not establish inpatient admission or guarantee immediate zero-wait consultation.'}
      </p>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <a
          href={HOSPITAL_CONFIG.address.directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
        >
          <Navigation className="h-4 w-4 text-gold-brand" aria-hidden="true" />
          <span>{isTe ? 'దారి చూడండి' : 'Get Directions'}</span>
        </a>

        <a
          href={HOSPITAL_CONFIG.contact.telHref}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand"
        >
          <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
          <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
        </a>

        {hasConfirmedWindow && (
          <Button
            variant="outline"
            size="md"
            onClick={handleDownloadIcs}
            leftIcon={<CalendarPlus className="h-4 w-4 text-emerald-brand" />}
          >
            {APPOINTMENT_TRACKING_COPY.dashboard.calendarExportButton[locale]}
          </Button>
        )}
      </div>

      {hasConfirmedWindow && (
        <p className="text-caption text-ink-muted">
          {APPOINTMENT_TRACKING_COPY.dashboard.calendarExportNote[locale]}
          {downloadNote ? ` (${downloadNote})` : ''}
        </p>
      )}
    </section>
  );
}
