import { Clock } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { MedicalIconWrapper } from '@/components/medical/medical-icon-wrapper';
import { VerificationBadge } from '@/components/ui/badge';
import type { Locale } from '@/types/i18n';

export interface OpdScheduleBlockProps {
  locale?: Locale;
}

export function OpdScheduleBlock({ locale = 'en' }: OpdScheduleBlockProps) {
  const isTelugu = locale === 'te';
  const schedule = HOSPITAL_CONFIG.opdSchedule;

  return (
    <div className="rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-hairline pb-5">
        <div className="flex items-center gap-3.5">
          <MedicalIconWrapper tone="sage">
            <Clock className="h-5 w-5" />
          </MedicalIconWrapper>
          <div>
            <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
              {isTelugu ? 'ఓపీడీ వైద్య సంప్రదింపు వేళలు' : 'OPD Consultation Timings'}
            </h3>
            <p className="text-body-sm text-ink-secondary">
              {schedule.operatingDays[locale]}
            </p>
          </div>
        </div>

        <VerificationBadge
          status={schedule.verification.verificationStatus}
          provisionalLabel={
            isTelugu ? 'తాత్కాలిక సమాచారం' : 'Provisional — Pending Confirmation'
          }
          verifiedLabel={isTelugu ? 'ధృవీకరించబడింది' : 'Verified'}
        />
      </div>

      <dl className="mt-5 divide-y divide-border-hairline">
        {schedule.sessions.map((session) => (
          <div
            key={session.id}
            className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <dt className="text-body font-medium text-navy-brand">
              {session.label[locale]}
            </dt>
            <dd className="font-heading text-body font-semibold text-emerald-brand">
              {session.displayRange[locale]}
            </dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 text-caption text-ink-muted">
        {isTelugu
          ? 'అన్ని వేళలు భారత ప్రామాణిక సమయం (Asia/Kolkata) ప్రకారం ఉంటాయి. దయచేసి ఓపీడీకి ముందుగా 077998 10077 లో నిర్ధారించుకోండి.'
          : 'All timings follow Asia/Kolkata (IST). Please confirm specific consultant availability with reception at 077998 10077.'}
      </p>
    </div>
  );
}
