import { Clock, Languages, ShieldCheck } from 'lucide-react';
import { getImageAssetById } from '@/content/images';
import { getSpecialityBySlug } from '@/content/specialities';
import { cn } from '@/lib/cn';
import { formatINR } from '@/lib/formatting';
import type { ConsultantProfileRecord } from '@/types/hospital';
import type { Locale } from '@/types/i18n';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { NavigationAction } from '@/components/layout/navigation-action';
import { PortraitImage } from '@/components/medical/medical-image';
import { StatusIndicator } from '@/components/ui/badge';

export interface ConsultantProfileProps {
  consultant: ConsultantProfileRecord;
  locale?: Locale;
  /**
   * Must remain `false` on all public hospital pages. Only permitted inside
   * the private non-production design preview to inspect component geometry.
   */
  allowDevPreviewFixture?: boolean;
  className?: string;
}

export function isConsultantPubliclyVisible(
  consultant: ConsultantProfileRecord,
  allowDevPreviewFixture = false,
): boolean {
  const isProd = process.env.NODE_ENV === 'production';

  if (consultant.isTestFixture) {
    return !isProd && allowDevPreviewFixture;
  }

  return consultant.verification.verificationStatus === 'verified';
}

export function ConsultantProfileCard({
  consultant,
  locale = 'en',
  allowDevPreviewFixture = false,
  className,
}: ConsultantProfileProps) {
  if (!isConsultantPubliclyVisible(consultant, allowDevPreviewFixture)) {
    return null;
  }

  const isTelugu = locale === 'te';
  const speciality = getSpecialityBySlug(consultant.specialitySlug);
  const portraitAsset =
    (consultant.portraitAssetId
      ? getImageAssetById(consultant.portraitAssetId)
      : undefined) ?? getImageAssetById('img-consultant-portrait-template');

  return (
    <article
      className={cn(
        'flex flex-col overflow-hidden rounded-panel border border-border-hairline bg-clinical-white shadow-editorial',
        className,
      )}
    >
      {consultant.isTestFixture && (
        <div className="border-b border-gold-brand/40 bg-gold-brand/15 px-4 py-2 text-caption font-semibold text-gold-ink">
          TEST FIXTURE ONLY — Not a real Elite Hospital consultant
        </div>
      )}

      {portraitAsset && (
        <div className="p-4 pb-0">
          <PortraitImage asset={portraitAsset} locale={locale} />
        </div>
      )}

      <div className="flex flex-1 flex-col gap-3 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-caption font-semibold uppercase tracking-[0.1em] text-gold-ink">
            {speciality ? speciality.name[locale] : consultant.specialitySlug}
          </span>
          {!consultant.isTestFixture && (
            <StatusIndicator
              label={isTelugu ? 'ధృవీకరించబడింది' : 'Verified'}
              tone="emerald"
            />
          )}
        </div>

        <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
          {consultant.fullName}
        </h3>

        {consultant.designation && (
          <p className="text-body-sm font-medium text-ink-secondary">
            {consultant.designation[locale]}
          </p>
        )}

        {consultant.qualifications && (
          <p className="text-caption text-ink-muted">{consultant.qualifications}</p>
        )}

        <dl className="mt-1 space-y-1.5 border-t border-border-hairline pt-3 text-caption text-ink-secondary">
          <div className="flex items-center gap-2">
            <Languages className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
            <dt className="sr-only">{isTelugu ? 'భాషలు' : 'Languages'}</dt>
            <dd>
              {consultant.languagesSpoken
                .map((lang) => (lang === 'te' ? 'తెలుగు' : 'English'))
                .join(' · ')}
            </dd>
          </div>

          {consultant.consultationScheduleSummary && (
            <div className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
              <dt className="sr-only">{isTelugu ? 'ఓపీడీ వేళలు' : 'OPD Schedule'}</dt>
              <dd>{consultant.consultationScheduleSummary[locale]}</dd>
            </div>
          )}

          {consultant.registrationNumber && (
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
              <dt className="sr-only">
                {isTelugu ? 'రిజిస్ట్రేషన్ సంఖ్య' : 'Registration'}
              </dt>
              <dd>{consultant.registrationNumber}</dd>
            </div>
          )}

          {typeof consultant.consultationFeeInr === 'number' && (
            <div className="pt-1 font-semibold text-navy-brand">
              {isTelugu ? 'సంప్రదింపు రుసుము: ' : 'OPD Consultation: '}
              {formatINR(consultant.consultationFeeInr)}
            </div>
          )}
        </dl>

        <div className="mt-auto flex flex-col gap-2 pt-3">
          <NavigationAction
            routeKey="doctorDetail"
            href={`/doctors/${consultant.slug}`}
            label={consultant.fullName}
            className="inline-flex min-h-[44px] items-center justify-center rounded-editorial border border-border-hairline bg-ivory-elevated px-4 py-2 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
          >
            <span>{isTelugu ? 'ప్రొఫైల్ చూడండి' : 'View profile'}</span>
          </NavigationAction>
        </div>
      </div>
    </article>
  );
}

export function ConsultantProfileFeature({
  consultant,
  locale = 'en',
  allowDevPreviewFixture = false,
  className,
}: ConsultantProfileProps) {
  if (!isConsultantPubliclyVisible(consultant, allowDevPreviewFixture)) {
    return null;
  }

  const speciality = getSpecialityBySlug(consultant.specialitySlug);
  const portraitAsset =
    (consultant.portraitAssetId
      ? getImageAssetById(consultant.portraitAssetId)
      : undefined) ?? getImageAssetById('img-consultant-portrait-template');

  return (
    <section
      className={cn(
        'grid grid-cols-1 gap-8 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial lg:grid-cols-12 lg:p-10',
        className,
      )}
    >
      <div className="lg:col-span-4">
        {portraitAsset && <PortraitImage asset={portraitAsset} locale={locale} />}
      </div>

      <div className="flex flex-col justify-center gap-4 lg:col-span-8">
        {consultant.isTestFixture && (
          <p className="text-caption font-semibold text-gold-ink">
            TEST FIXTURE ONLY — Excluded from public hospital production pages
          </p>
        )}

        <p className="text-caption font-semibold uppercase tracking-[0.12em] text-gold-ink">
          {speciality ? speciality.name[locale] : consultant.specialitySlug}
        </p>

        <h2 className="font-heading text-title-lg font-semibold text-navy-brand">
          {consultant.fullName}
        </h2>

        {consultant.designation && (
          <p className="text-body-lg text-ink-secondary">
            {consultant.designation[locale]}
          </p>
        )}

        {consultant.qualifications && (
          <p className="text-body-sm text-ink-muted">{consultant.qualifications}</p>
        )}

        <ConsultationCta
          variant="consultant"
          consultantName={consultant.fullName}
          className="pt-2"
        />
      </div>
    </section>
  );
}
