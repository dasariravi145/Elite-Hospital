'use client';

import { HOSPITAL_CONFIG } from '@/config/hospital';
import { useLanguage } from '@/hooks/use-language';

export function FooterTimings() {
  const { locale, dict } = useLanguage();
  const { opdSchedule } = HOSPITAL_CONFIG;

  return (
    <div>
      <h2 className="font-heading text-body-sm font-semibold uppercase tracking-[0.1em] text-gold-brand">
        {dict.footer.hoursHeading}
      </h2>

      <p className="mt-4 text-body-sm font-semibold text-clinical-white">
        {opdSchedule.operatingDays[locale]}
      </p>

      {opdSchedule.verification.verificationStatus === 'verified' ? (
        <ul className="mt-2 space-y-1.5 text-body-sm text-ivory-brand/90">
          {opdSchedule.sessions.map((session) => (
            <li key={session.id}>
              <span className="font-medium text-clinical-white">
                {session.id === 'morning'
                  ? locale === 'te'
                    ? 'ఉదయం: '
                    : 'Morning: '
                  : locale === 'te'
                    ? 'సాయంత్రం: '
                    : 'Evening: '}
              </span>
              <span>{session.displayRange[locale]}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-body-sm text-ivory-brand/90">
          {locale === 'te'
            ? 'సంప్రదింపు వేళల కోసం 077998 10077 వద్ద రిసెప్షన్‌లో నిర్ధారించుకోండి.'
            : 'Please confirm current OPD timings with reception on 077998 10077.'}
        </p>
      )}

      <p className="mt-3 text-caption text-ivory-brand/75">
        {dict.opd.consultantDisclaimer}
      </p>

      <p className="mt-1.5 text-caption text-gold-brand/90">
        {opdSchedule.verification.verificationStatus === 'provisional'
          ? dict.common.provisionalBadge
          : dict.common.verifiedBadge}
      </p>
    </div>
  );
}
