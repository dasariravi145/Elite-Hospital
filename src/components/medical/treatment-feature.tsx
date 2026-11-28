import { ArrowRight, Stethoscope } from 'lucide-react';
import { cn } from '@/lib/cn';
import { getDictionary } from '@/locales';
import type { TreatmentOrServiceRecord } from '@/types/hospital';
import type { Locale } from '@/types/i18n';
import { NavigationAction } from '@/components/layout/navigation-action';
import { MedicalIconWrapper } from '@/components/medical/medical-icon-wrapper';
import { VerificationBadge } from '@/components/ui/badge';

export interface TreatmentFeatureProps {
  item: TreatmentOrServiceRecord;
  locale?: Locale;
  className?: string;
}

export function TreatmentFeature({
  item,
  locale = 'en',
  className,
}: TreatmentFeatureProps) {
  const dict = getDictionary(locale);
  const isProcedure = item.category === 'procedure';
  const routeKey = isProcedure ? 'treatmentDetail' : 'facilities';
  const href = isProcedure ? `/treatments/${item.slug}` : `/facilities#${item.slug}`;

  return (
    <article
      className={cn(
        'flex flex-col gap-3 border-l-2 border-emerald-brand/25 bg-clinical-white p-6',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <MedicalIconWrapper tone="ivory">
            <Stethoscope className="h-4 w-4" />
          </MedicalIconWrapper>
          <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
            {item.name[locale]}
          </h3>
        </div>

        <VerificationBadge
          status={item.verification.verificationStatus}
          provisionalLabel={dict.common.provisionalBadge}
          verifiedLabel={dict.common.verifiedBadge}
        />
      </div>

      <p className="text-body-sm text-ink-secondary">{item.summary[locale]}</p>

      <div>
        <NavigationAction
          routeKey={routeKey}
          href={href}
          label={item.name[locale]}
          className="inline-flex min-h-[40px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
        >
          <span>
            {locale === 'te' ? 'సంప్రదింపు మార్గదర్శి' : 'Consultation information'}
          </span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </NavigationAction>
      </div>
    </article>
  );
}
