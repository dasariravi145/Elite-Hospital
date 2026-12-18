import type { ReactNode } from 'react';
import { Building2, Clock, MapPin, Navigation, Phone, ShieldCheck } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { getDictionary } from '@/locales';
import type { Locale } from '@/types/i18n';
import { EmergencyContact } from '@/components/shared/emergency-contact';
import { MedicalIconWrapper } from '@/components/medical/medical-icon-wrapper';
import { VerificationBadge } from '@/components/ui/badge';
import { ClinicalInfoFrame } from '@/components/ui/editorial';

export function MedicalInformationPanel({
  title,
  eyebrow,
  children,
  className,
}: {
  title: string;
  eyebrow?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <ClinicalInfoFrame title={title} eyebrow={eyebrow} tone="white" className={className}>
      {children}
    </ClinicalInfoFrame>
  );
}

export function HospitalFacilityFeature({
  title,
  description,
  locale = 'en',
}: {
  title: string;
  description: string;
  locale?: Locale;
}) {
  const dict = getDictionary(locale);

  return (
    <div className="flex flex-col gap-3 rounded-panel border border-border-hairline bg-clinical-white p-6">
      <div className="flex items-center justify-between gap-3">
        <MedicalIconWrapper tone="sage">
          <Building2 className="h-5 w-5" />
        </MedicalIconWrapper>
        <VerificationBadge
          status="provisional"
          provisionalLabel={dict.common.provisionalBadge}
          verifiedLabel={dict.common.verifiedBadge}
        />
      </div>
      <h3 className="font-heading text-title-sm font-semibold text-navy-brand">{title}</h3>
      <p className="text-body-sm text-ink-secondary">{description}</p>
    </div>
  );
}

export function PatientGuidancePanel({
  title,
  points,
  locale = 'en',
}: {
  title: string;
  points: ReadonlyArray<string>;
  locale?: Locale;
}) {
  return (
    <ClinicalInfoFrame
      eyebrow={locale === 'te' ? 'రోగుల మార్గదర్శి' : 'Patient Guidance'}
      title={title}
      tone="ivory"
    >
      <ul className="space-y-3 text-body-sm text-ink-secondary">
        {points.map((point, index) => (
          <li key={index} className="flex items-start gap-2.5">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
              aria-hidden="true"
            />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </ClinicalInfoFrame>
  );
}

export function HospitalContactPanel({ locale = 'en' }: { locale?: Locale }) {
  const dict = getDictionary(locale);

  return (
    <ClinicalInfoFrame
      eyebrow={dict.footer.addressHeading}
      title={`${HOSPITAL_CONFIG.brandName}, ${HOSPITAL_CONFIG.address.city}`}
      tone="white"
    >
      <div className="space-y-4 text-body-sm text-ink-secondary">
        <div className="flex items-start gap-3">
          <MapPin className="mt-1 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
          <div>
            <p className="font-medium text-navy-brand">
              {HOSPITAL_CONFIG.address.formatted[locale]}
            </p>
            {HOSPITAL_CONFIG.address.plusCodeVerified &&
              HOSPITAL_CONFIG.address.plusCode && (
                <p className="mt-1 text-caption text-ink-muted">
                  Plus Code: {HOSPITAL_CONFIG.address.plusCode}
                </p>
              )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Clock className="h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
          <p>
            {HOSPITAL_CONFIG.opdSchedule.operatingDays[locale]} ·{' '}
            {HOSPITAL_CONFIG.opdSchedule.verification.verificationStatus ===
            'verified'
              ? HOSPITAL_CONFIG.opdSchedule.sessions
                  .map((s) => s.displayRange[locale])
                  .join(' & ')
              : locale === 'te'
                ? 'వేళలను రిసెప్షన్‌లో నిర్ధారించుకోండి'
                : 'Confirm timings with reception'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <a
            href={HOSPITAL_CONFIG.contact.telHref}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2.5 font-semibold text-clinical-white hover:bg-emerald-deep"
          >
            <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
            <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
          </a>

          <a
            href={HOSPITAL_CONFIG.address.directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline px-4 py-2.5 font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
          >
            <Navigation className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
            <span>{dict.common.getDirections}</span>
          </a>
        </div>
      </div>
    </ClinicalInfoFrame>
  );
}

export function EmergencyInformationPanel({ locale = 'en' }: { locale?: Locale }) {
  return <EmergencyContact locale={locale} />;
}
