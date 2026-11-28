'use client';

import { ArrowRight, Calendar, Phone, Stethoscope } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { buildSafeAppointmentHandoffHref } from '@/features/appointments/idempotency';
import { useLanguage } from '@/hooks/use-language';
import { cn } from '@/lib/cn';
import type { ConsultationType } from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import { NavigationAction } from '@/components/layout/navigation-action';

export type ConsultationCtaVariant =
  | 'primary'
  | 'contextual'
  | 'consultant'
  | 'reception'
  | 'mobile';

export interface ConsultationCtaProps {
  variant?: ConsultationCtaVariant;
  contextLabel?: string;
  consultantName?: string;
  specialitySlug?: SpecialitySlug;
  consultantId?: string;
  preferredDate?: string;
  preferredSession?: 'morning' | 'evening';
  consultationType?: ConsultationType;
  showReceptionPhone?: boolean;
  className?: string;
}

/**
 * Coordinated consultation CTA family using Signature Emerald (#103D39) for
 * appointment actions and direct hospital reception calling without simulated
 * availability or urgency timers. Passes only strictly non-PII routing identifiers.
 */
export function ConsultationCta({
  variant = 'primary',
  contextLabel,
  consultantName,
  specialitySlug,
  consultantId,
  preferredDate,
  preferredSession,
  consultationType,
  showReceptionPhone = true,
  className,
}: ConsultationCtaProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';
  const targetHref = buildSafeAppointmentHandoffHref({
    specialitySlug,
    consultantId,
    preferredDate,
    preferredSession,
    consultationType,
  });

  if (variant === 'mobile') {
    return (
      <div className={cn('flex flex-col gap-2.5 sm:flex-row', className)}>
        <NavigationAction
          routeKey="appointments"
          href={targetHref}
          label={dict.common.bookConsultation}
          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-editorial bg-emerald-brand px-5 py-3 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
        >
          <Calendar className="h-4 w-4 text-gold-brand" aria-hidden="true" />
          <span>{dict.common.bookConsultation}</span>
        </NavigationAction>
      </div>
    );
  }

  if (variant === 'reception') {
    return (
      <div
        className={cn(
          'flex flex-col gap-4 rounded-panel border border-border-hairline bg-sage-brand/45 p-6 sm:flex-row sm:items-center sm:justify-between',
          className,
        )}
      >
        <div>
          <p className="font-heading text-body font-semibold text-navy-brand">
            {isTelugu
              ? 'ఏ విభాగాన్ని సంప్రదించాలో సహాయం కావాలా?'
              : 'Need guidance choosing the right department?'}
          </p>
          <p className="mt-1 text-body-sm text-ink-secondary">
            {isTelugu
              ? 'సోమవారం నుండి శనివారం వరకు మా రిసెప్షన్ బృందం మీకు సహాయం చేస్తుంది.'
              : 'Speak to our reception team Monday to Saturday for OPD scheduling assistance.'}
          </p>
        </div>

        <a
          href={HOSPITAL_CONFIG.contact.telHref}
          className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
        >
          <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
          <span>
            {dict.common.speakToTeam}: {HOSPITAL_CONFIG.contact.primaryDisplay}
          </span>
        </a>
      </div>
    );
  }

  const actionLabel =
    variant === 'consultant' && consultantName
      ? isTelugu
        ? `${consultantName} — అపాయింట్‌మెంట్ అభ్యర్థన`
        : `Request Appointment with ${consultantName}`
      : variant === 'contextual' && contextLabel
        ? isTelugu
          ? `${contextLabel} సంప్రదింపు బుక్ చేయండి`
          : `Book ${contextLabel} Consultation`
        : dict.common.bookConsultation;

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-3',
        variant === 'contextual' &&
          'rounded-panel border border-border-hairline bg-ivory-elevated p-6',
        className,
      )}
    >
      {variant === 'contextual' && (
        <div className="mr-auto flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-editorial bg-sage-brand text-emerald-brand">
            <Stethoscope className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-heading text-body font-semibold text-navy-brand">
              {isTelugu ? 'వైద్య సంప్రదింపు అభ్యర్థన' : 'Plan Your Visit'}
            </p>
            <p className="text-body-sm text-ink-secondary">
              {isTelugu
                ? 'రిసెప్షన్ నిర్ధారణతో ఓపీడీ సమయం కేటాయించబడుతుంది.'
                : 'OPD consultation requests are verified and confirmed by reception.'}
            </p>
          </div>
        </div>
      )}

      <NavigationAction
        routeKey="appointments"
        href={targetHref}
        label={actionLabel}
        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-editorial bg-emerald-brand px-6 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
      >
        <Calendar className="h-4 w-4 text-gold-brand" aria-hidden="true" />
        <span>{actionLabel}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </NavigationAction>

      {showReceptionPhone && (
        <a
          href={HOSPITAL_CONFIG.contact.telHref}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
        >
          <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
          <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
        </a>
      )}
    </div>
  );
}
