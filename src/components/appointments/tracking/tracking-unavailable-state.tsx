import Link from 'next/link';
import { ArrowRight, BookOpen, Calendar, Info, Navigation, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import type { Locale } from '@/types/i18n';

export interface TrackingUnavailableStateProps {
  readonly locale: Locale;
}

/**
 * Fail-closed reception assistance screen displayed whenever verification
 * providers, status lookup feature flags, or approved legal policies are unavailable.
 */
export function TrackingUnavailableState({ locale }: TrackingUnavailableStateProps) {
  const isTe = locale === 'te';

  return (
    <div className="rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial sm:p-10">
      <div className="flex items-start gap-4">
        <span className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-editorial bg-sage-brand text-emerald-brand">
          <Info className="h-5 w-5" aria-hidden="true" />
        </span>

        <div className="max-w-reading space-y-4">
          <h2 className="font-heading text-title-lg font-semibold text-navy-brand">
            {APPOINTMENT_TRACKING_COPY.unavailable.heading[locale]}
          </h2>
          <p className="text-body text-ink-secondary">
            {APPOINTMENT_TRACKING_COPY.unavailable.body[locale]}
          </p>

          <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-4 text-body-sm text-ink-secondary">
            <p className="font-semibold text-navy-brand">
              {isTe ? 'సాధారణ ఓపీడీ రిసెప్షన్ వేళలు' : 'General Hospital Reception Timings'}
            </p>
            <p className="mt-1">
              {HOSPITAL_CONFIG.opdSchedule.operatingDays[locale]} ·{' '}
              {HOSPITAL_CONFIG.opdSchedule.sessions
                .map((s) => `${s.label[locale]}: ${s.displayRange[locale]}`)
                .join(' · ')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial bg-emerald-brand px-6 py-3 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
            >
              <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
              <span>
                {isTe ? 'ఎలైట్ హాస్పిటల్‌కు కాల్ చేయండి' : 'Call Elite Hospital'}:{' '}
                {HOSPITAL_CONFIG.contact.primaryDisplay}
              </span>
            </a>

            <Link
              href="/appointments"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
            >
              <Calendar className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
              <span>{isTe ? 'అపాయింట్మెంట్ బుకింగ్' : 'Return to Appointment Booking'}</span>
            </Link>

            <Link
              href="/patient-guide"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
            >
              <BookOpen className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
              <span>{isTe ? 'రోగుల మార్గదర్శి' : 'Patient Guide'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <a
              href={HOSPITAL_CONFIG.address.directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
            >
              <Navigation className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
              <span>{isTe ? 'దారి చూడండి' : 'Get Directions'}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
