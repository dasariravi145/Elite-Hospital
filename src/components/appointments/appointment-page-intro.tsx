import Link from 'next/link';
import { Phone, ShieldAlert, ShieldCheck } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import { MedicalImage } from '@/components/medical/medical-image';
import type { Locale } from '@/types/i18n';

export interface AppointmentPageIntroProps {
  readonly locale: Locale;
}

/**
 * Compact editorial introduction for `/appointments` on Warm Ivory.
 * Prioritises clear process expectations, reception telephone support,
 * privacy reassurance, and emergency helpline access without false claims
 * or a tall decorative hero obstructing the booking workspace.
 */
export function AppointmentPageIntro({ locale }: AppointmentPageIntroProps) {
  const isTe = locale === 'te';
  const welcomeAsset = getImageAssetById('img-appointments-welcome');
  const hasWelcomeImage = Boolean(
    welcomeAsset && isImageAssetRenderable(welcomeAsset),
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-12">
        {/* Left column: natural top alignment */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          <div className="inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em] text-gold-ink">
            <span className="h-px w-6 bg-gold-brand" aria-hidden="true" />
            <span>{APPOINTMENT_BOOKING_COPY.intro.eyebrow[locale]}</span>
          </div>

          <h1
            id="appointment-page-heading"
            className="font-heading text-inner-display font-semibold tracking-tight text-navy-brand"
          >
            {APPOINTMENT_BOOKING_COPY.intro.headline[locale]}
          </h1>

          <p className="max-w-reading text-body-lg text-ink-secondary">
            {APPOINTMENT_BOOKING_COPY.intro.supportingCopy[locale]}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1 text-body-sm">
            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
            >
              <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
              <span>
                {isTe ? 'రిసెప్షన్ సహాయం: ' : 'Call Reception: '}
                {HOSPITAL_CONFIG.contact.primaryDisplay}
              </span>
            </a>

            <Link
              href="/appointments/status"
              className="inline-flex min-h-[44px] items-center rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2.5 font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              {isTe ? 'అపాయింట్మెంట్ స్థితిని తనిఖీ చేయండి' : 'Check Request Status'}
            </Link>
          </div>
        </div>

        {/* Right column: aligned at top with patient assistance visual + 3-step summary */}
        <div className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-4 shadow-editorial sm:p-5 lg:col-span-5">
          {hasWelcomeImage && welcomeAsset && (
            <MedicalImage
              asset={welcomeAsset}
              locale={locale}
              priority
              sizes="(max-width: 1024px) 100vw, 40vw"
            />
          )}
          <ul className="space-y-2 text-body-sm text-ink-secondary">
            {APPOINTMENT_BOOKING_COPY.intro.processPoints.map((point, index) => (
              <li key={index}>{point[locale]}</li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border-hairline pt-3 text-caption">
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-brand">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{APPOINTMENT_BOOKING_COPY.intro.privacyNote[locale]}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-hairline bg-clinical-white/85 px-4 py-3 text-body-sm">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link
            href="/privacy-policy"
            className="inline-flex min-h-[44px] items-center rounded-sm font-medium text-navy-brand underline-offset-4 hover:text-emerald-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            {isTe ? 'గోప్యతా విధానం' : 'Privacy Information'}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-caption font-medium text-emergency-red">
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isTe
                ? 'అత్యవసర పరిస్థితులకు 112 కు కాల్ చేయండి'
                : 'Medical emergency? Call 112 immediately'}
            </span>
          </span>
          <Link
            href="/emergency"
            className="inline-flex min-h-[44px] items-center rounded-sm px-1 underline underline-offset-4 hover:text-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emergency-red"
          >
            {isTe ? 'అత్యవసర సహాయం' : 'Emergency Info'}
          </Link>
        </div>
      </div>
    </div>
  );
}
