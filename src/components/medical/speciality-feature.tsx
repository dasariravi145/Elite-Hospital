import { ArrowRight } from 'lucide-react';
import { getImageAssetByCategory } from '@/content/images';
import { cn } from '@/lib/cn';
import { getDictionary } from '@/locales';
import type { ImageCategory, SpecialityRecord, SpecialitySlug } from '@/types/hospital';
import type { Locale } from '@/types/i18n';
import { ConsultationCta } from '@/components/appointments/consultation-cta';
import { NavigationAction } from '@/components/layout/navigation-action';
import { MedicalIconWrapper } from '@/components/medical/medical-icon-wrapper';
import { MedicalImage } from '@/components/medical/medical-image';
import { SpecialityIcon } from '@/components/medical/speciality-icon';
import { VerificationBadge } from '@/components/ui/badge';
import { ImageLedFeature, SignatureEditorialLine } from '@/components/ui/editorial';

const SLUG_TO_IMAGE_CATEGORY: Record<SpecialitySlug, ImageCategory> = {
  orthopaedics: 'orthopaedics',
  'gynaecology-and-obstetrics': 'gynaecology',
  'general-medicine': 'general_medicine',
  dermatology: 'dermatology',
  endocrinology: 'endocrinology',
  physiotherapy: 'physiotherapy',
  psychiatry: 'psychiatry',
  rheumatology: 'rheumatology',
};

export type SpecialityFeatureVariant =
  | 'index'
  | 'image-led'
  | 'compact'
  | 'detailed'
  | 'related';

export interface SpecialityFeatureProps {
  speciality: SpecialityRecord;
  variant?: SpecialityFeatureVariant;
  locale?: Locale;
  className?: string;
}

/**
 * Multi-variant editorial presentation for Elite Hospital's 8 specialities.
 * Uses central registry descriptions and verification status without inventing
 * consultant availability or repetitive uniform card grids.
 */
export function SpecialityFeature({
  speciality,
  variant = 'index',
  locale = 'en',
  className,
}: SpecialityFeatureProps) {
  const dict = getDictionary(locale);
  const asset = getImageAssetByCategory(SLUG_TO_IMAGE_CATEGORY[speciality.slug]);
  const detailHref = `/specialities/${speciality.slug}`;

  if (variant === 'compact') {
    return (
      <NavigationAction
        routeKey="specialityDetail"
        href={detailHref}
        label={speciality.name[locale]}
        className={cn(
          'group flex min-h-[52px] w-full items-center justify-between gap-3 border-b border-border-hairline py-3 text-left transition-colors hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
          className,
        )}
      >
        <span className="flex items-center gap-3">
          <SpecialityIcon slug={speciality.slug} className="h-4 w-4 text-emerald-brand" />
          <span className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
            {speciality.name[locale]}
          </span>
        </span>
        <ArrowRight
          className="h-4 w-4 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-brand"
          aria-hidden="true"
        />
      </NavigationAction>
    );
  }

  if (variant === 'related') {
    return (
      <div
        className={cn(
          'flex flex-col justify-between gap-3 border-t-2 border-emerald-brand/25 bg-ivory-elevated p-5',
          className,
        )}
      >
        <div className="flex items-start gap-3">
          <MedicalIconWrapper tone="sage">
            <SpecialityIcon slug={speciality.slug} className="h-5 w-5" />
          </MedicalIconWrapper>
          <div>
            <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
              {speciality.name[locale]}
            </h3>
            <p className="mt-1 text-body-sm text-ink-secondary">
              {speciality.summary[locale]}
            </p>
          </div>
        </div>
        <NavigationAction
          routeKey="specialityDetail"
          href={detailHref}
          label={speciality.name[locale]}
          className="inline-flex min-h-[36px] items-center gap-1.5 text-body-sm font-semibold text-emerald-brand hover:underline"
        >
          <span>{locale === 'te' ? 'వివరాలు చూడండి' : 'View department'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </NavigationAction>
      </div>
    );
  }

  if (variant === 'image-led' || variant === 'detailed') {
    return (
      <ImageLedFeature
        className={className}
        media={
          asset ? (
            <MedicalImage asset={asset} locale={locale} />
          ) : null
        }
        content={
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <MedicalIconWrapper tone="ivory">
                <SpecialityIcon slug={speciality.slug} className="h-5 w-5" />
              </MedicalIconWrapper>
              <VerificationBadge
                status={speciality.verification.verificationStatus}
                provisionalLabel={dict.common.provisionalBadge}
                verifiedLabel={dict.common.verifiedBadge}
              />
            </div>

            <SignatureEditorialLine width="sm" />

            <h3 className="font-heading text-title-md font-semibold text-navy-brand">
              {speciality.name[locale]}
            </h3>

            <p className="text-body text-ink-secondary">{speciality.summary[locale]}</p>

            {variant === 'detailed' ? (
              <ConsultationCta
                variant="contextual"
                contextLabel={speciality.name[locale]}
              />
            ) : (
              <div>
                <NavigationAction
                  routeKey="specialityDetail"
                  href={detailHref}
                  label={speciality.name[locale]}
                  className="inline-flex min-h-[44px] items-center gap-2 text-body-sm font-semibold text-emerald-brand underline-offset-4 hover:underline"
                >
                  <span>
                    {locale === 'te' ? 'విభాగం వివరాలు చూడండి' : 'Explore department'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </NavigationAction>
              </div>
            )}
          </div>
        }
      />
    );
  }

  // Default: Editorial index row
  return (
    <article
      className={cn(
        'flex flex-col gap-3 border-b border-border-hairline py-6 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex items-start gap-4">
        <MedicalIconWrapper tone="sage">
          <SpecialityIcon slug={speciality.slug} className="h-5 w-5" />
        </MedicalIconWrapper>
        <div>
          <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
            {speciality.order.toString().padStart(2, '0')}. {speciality.name[locale]}
          </h3>
          <p className="mt-1 max-w-reading text-body-sm text-ink-secondary">
            {speciality.summary[locale]}
          </p>
        </div>
      </div>

      <NavigationAction
        routeKey="specialityDetail"
        href={detailHref}
        label={speciality.name[locale]}
        className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
      >
        <span>{locale === 'te' ? 'సంప్రదింపు సమాచారం' : 'Department details'}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </NavigationAction>
    </article>
  );
}
