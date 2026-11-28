import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import type { PatientAppointmentStatusDTO } from '@/lib/api/client-contracts';
import type { Locale } from '@/types/i18n';
import { renderStatusIcon } from '@/components/appointments/tracking/appointment-status-header';

export interface AppointmentStatusTimelineProps {
  readonly appointment: PatientAppointmentStatusDTO;
  readonly locale: Locale;
}

function formatIstTimestamp(isoString: string, locale: Locale): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat(locale === 'te' ? 'te-IN' : 'en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(dt);
}

/**
 * Editorial appointment lifecycle timeline rendering STRICTLY authentic status
 * milestones returned by the backend — never inventing future milestones, synthetic
 * timestamps, or concealed reception/administrative notes.
 */
export function AppointmentStatusTimeline({
  appointment,
  locale,
}: AppointmentStatusTimelineProps) {
  const isTe = locale === 'te';
  const hasHistory = appointment.statusHistory.length > 0;

  return (
    <section
      aria-labelledby="status-timeline-heading"
      className="rounded-panel border border-border-hairline bg-clinical-white p-5 sm:p-6"
    >
      <h3
        id="status-timeline-heading"
        className="font-heading text-title-sm font-semibold text-navy-brand"
      >
        {isTe ? 'అపాయింట్మెంట్ స్థితి క్రమం' : 'Appointment Progress Timeline'}
      </h3>

      {hasHistory ? (
        <ol className="mt-5 space-y-5 border-l-2 border-emerald-brand/25 pl-5">
          {appointment.statusHistory.map((item, idx) => {
            const label = APPOINTMENT_TRACKING_COPY.statuses[item.status].label[locale];
            return (
              <li key={`${item.status}-${item.occurredAtIso}-${idx}`} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[29px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-clinical-white"
                >
                  {renderStatusIcon(item.status)}
                </span>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-heading text-body-sm font-semibold text-navy-brand">
                      {label}
                    </p>
                    <time
                      dateTime={item.occurredAtIso}
                      className="text-caption font-medium text-ink-muted"
                    >
                      {formatIstTimestamp(item.occurredAtIso, locale)} IST
                    </time>
                  </div>
                  <p className="text-body-sm text-ink-secondary">{item.message}</p>
                </div>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="mt-4 flex items-start gap-3 rounded-editorial border border-border-hairline bg-ivory-elevated p-4">
          {renderStatusIcon(appointment.status)}
          <div>
            <p className="font-heading text-body-sm font-semibold text-navy-brand">
              {APPOINTMENT_TRACKING_COPY.statuses[appointment.status].label[locale]}
            </p>
            <p className="mt-0.5 text-caption text-ink-secondary">
              {APPOINTMENT_TRACKING_COPY.statuses[appointment.status].headline[locale]}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
