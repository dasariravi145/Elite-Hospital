import Link from 'next/link';
import { Phone, ShieldAlert, ShieldCheck } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { APPOINTMENT_TRACKING_COPY } from '@/features/appointments/tracking-localisation';
import type { Locale } from '@/types/i18n';

export interface TrackingIntroProps {
  readonly locale: Locale;
}

/**
 * Compact editorial introduction for `/appointments/status` on Warm Ivory.
 */
export function TrackingIntro({ locale }: TrackingIntroProps) {
  const isTe = locale === 'te';

  return (
    <div className="space-y-5">
      <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
        <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
        <span>{APPOINTMENT_TRACKING_COPY.intro.eyebrow[locale]}</span>
      </div>

      <div className="max-w-reading space-y-3">
        <h1
          id="tracking-page-heading"
          className="font-heading text-display font-semibold tracking-tight text-navy-brand"
        >
          {APPOINTMENT_TRACKING_COPY.intro.headline[locale]}
        </h1>
        <p className="text-body-lg text-ink-secondary">
          {APPOINTMENT_TRACKING_COPY.intro.supportingCopy[locale]}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-hairline bg-clinical-white/85 px-4 py-3 text-body-sm">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <a
            href={HOSPITAL_CONFIG.contact.telHref}
            className="inline-flex min-h-[44px] items-center gap-2 font-semibold text-emerald-brand hover:underline"
          >
            <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {APPOINTMENT_TRACKING_COPY.labels.contactReception[locale]}:{' '}
              {HOSPITAL_CONFIG.contact.primaryDisplay}
            </span>
          </a>

          <span className="inline-flex items-center gap-1.5 text-caption text-ink-secondary">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
            <span>
              {isTe
                ? 'ధృవీకరించబడిన తర్వాతే అపాయింట్మెంట్ వివరాలు కనిపిస్తాయి'
                : 'Appointment details are shown only after one-time verification'}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-caption font-medium text-emergency-red">
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isTe ? 'అత్యవసర పరిస్థితులకు 112 కు కాల్ చేయండి' : 'Emergency? Call 112 immediately'}
            </span>
          </span>
          <Link href="/emergency" className="inline-flex min-h-[44px] items-center px-1 underline underline-offset-4 hover:text-navy-brand">
            {isTe ? 'అత్యవసర సమాచారం' : 'Emergency Info'}
          </Link>
        </div>
      </div>
    </div>
  );
}
