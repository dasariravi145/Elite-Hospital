import Link from 'next/link';
import { ArrowRight, Calendar, Clock, Languages, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getSpecialityBySlug } from '@/content/specialities';
import { getConsultantLanguageLabel } from '@/features/consultants/consultant-publication-policy';
import { cn } from '@/lib/cn';
import { createAppointmentBookingHandoffUrl } from '@/services/consultant-service';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { Locale } from '@/types/i18n';
import { ConsultantPortrait } from '@/components/doctors/consultant-portrait';
import { NavigationAction } from '@/components/layout/navigation-action';
import { StatusIndicator } from '@/components/ui/badge';

export interface ConsultantDirectoryCardProps {
  consultant: ConsultantPublicDTO;
  locale?: Locale;
  className?: string;
}

/**
 * Editorial consultant listing card displaying strictly approved summary information:
 * portrait/monogram, verified status, speciality, name, designation, qualifications,
 * concise schedule info, profile navigation, and consultation action.
 */
export function ConsultantDirectoryCard({
  consultant,
  locale = 'en',
  className,
}: ConsultantDirectoryCardProps) {
  const isTelugu = locale === 'te';
  const primarySpec = getSpecialityBySlug(consultant.primarySpecialitySlug);
  const qualificationsLine =
    consultant.qualificationsSummary ??
    (consultant.qualifications.length > 0
      ? consultant.qualifications.map((item) => item.degreeName).join(', ')
      : undefined);

  const appointmentHref =
    createAppointmentBookingHandoffUrl({
      consultantId: consultant.id,
      specialitySlug: consultant.primarySpecialitySlug,
    }) ?? '/appointments';

  return (
    <article
      className={cn(
        'flex flex-col overflow-hidden rounded-panel border border-border-hairline bg-clinical-white shadow-editorial transition-colors hover:border-emerald-brand/35',
        className,
      )}
    >
      {consultant.isTestFixture && (
        <div className="border-b border-gold-brand/40 bg-gold-brand/15 px-4 py-2 text-caption font-semibold text-gold-ink">
          TEST FIXTURE ONLY — Excluded from public hospital pages
        </div>
      )}

      <div className="p-5 pb-0">
        <ConsultantPortrait consultant={consultant} locale={locale} />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={`/specialities/${consultant.primarySpecialitySlug}`}
            className="text-caption font-semibold uppercase tracking-[0.1em] text-gold-ink hover:text-emerald-brand hover:underline"
          >
            {primarySpec ? primarySpec.name[locale] : consultant.primarySpecialitySlug}
          </Link>

          {consultant.isVerified && !consultant.isTestFixture && (
            <StatusIndicator
              label={isTelugu ? 'ధృవీకరించబడింది' : 'Verified'}
              tone="emerald"
            />
          )}
        </div>

        <div>
          <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
            <Link
              href={`/doctors/${consultant.slug}`}
              className="rounded-sm hover:text-emerald-brand hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              {consultant.displayName}
            </Link>
          </h3>

          {consultant.designation && (
            <p className="mt-1 text-body-sm font-medium text-ink-secondary">
              {consultant.designation[locale]}
            </p>
          )}
        </div>

        {qualificationsLine && (
          <p className="text-caption text-ink-muted">{qualificationsLine}</p>
        )}

        <dl className="mt-1 space-y-2 border-t border-border-hairline pt-3 text-caption text-ink-secondary">
          <div className="flex items-start gap-2">
            <Languages
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-brand"
              aria-hidden="true"
            />
            <dt className="sr-only">
              {isTelugu ? 'మాట్లాడే భాషలు' : 'Languages Spoken'}
            </dt>
            <dd>
              {consultant.languagesSpoken
                .map((lang) => getConsultantLanguageLabel(lang, locale))
                .join(' · ')}
            </dd>
          </div>

          <div className="flex items-start gap-2">
            <Clock
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-brand"
              aria-hidden="true"
            />
            <dt className="sr-only">
              {isTelugu ? 'సంప్రదింపు వేళలు' : 'Consultation Timings'}
            </dt>
            <dd>
              {consultant.generalConsultationSchedule
                ? consultant.generalConsultationSchedule[locale]
                : isTelugu
                  ? 'సంప్రదింపు సమయాలు రిసెప్షన్ ద్వారా నిర్ధారించబడతాయి'
                  : 'Timings confirmed with hospital reception'}
            </dd>
          </div>
        </dl>

        <div className="mt-auto flex flex-col gap-2.5 pt-3">
          <Link
            href={`/doctors/${consultant.slug}`}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-4 py-2 text-body-sm font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            <span>{isTelugu ? 'ప్రొఫైల్ చూడండి' : 'View Profile'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          {consultant.appointmentRequestEligible ? (
            <NavigationAction
              routeKey="appointments"
              href={appointmentHref}
              label={`${consultant.displayName} — ${isTelugu ? 'అపాయింట్‌మెంట్ అభ్యర్థన' : 'Request an Appointment'}`}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-editorial bg-emerald-brand px-4 py-2 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <Calendar className="h-4 w-4 text-gold-brand" aria-hidden="true" />
              <span>
                {isTelugu ? 'అపాయింట్‌మెంట్ అభ్యర్థించండి' : 'Request an Appointment'}
              </span>
            </NavigationAction>
          ) : (
            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-editorial border border-emerald-brand/25 bg-sage-brand/45 px-4 py-2 text-body-sm font-semibold text-emerald-brand hover:bg-sage-brand"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>
                {isTelugu
                  ? `రిసెప్షన్: ${HOSPITAL_CONFIG.contact.primaryDisplay}`
                  : `Call Reception: ${HOSPITAL_CONFIG.contact.primaryDisplay}`}
              </span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
