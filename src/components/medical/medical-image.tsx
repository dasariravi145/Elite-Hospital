'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Building2, Stethoscope, UserRound } from 'lucide-react';
import {
  isDecorativeOrIllustrativeAsset,
  isImageAssetRenderable,
} from '@/content/images';
import { cn } from '@/lib/cn';
import type { HospitalImageAsset, ImageFocalPoint } from '@/types/hospital';
import type { Locale } from '@/types/i18n';

const FOCAL_POINT_CLASS: Record<ImageFocalPoint, string> = {
  center: 'object-center',
  top: 'object-top',
  bottom: 'object-bottom',
  left: 'object-left',
  right: 'object-right',
};

export interface ImageFallbackProps {
  asset: HospitalImageAsset;
  locale?: Locale;
  variant?: 'editorial' | 'portrait' | 'facility';
  decorative?: boolean;
  className?: string;
}

/**
 * Dignified editorial fallback displayed whenever an asset is unverified,
 * awaiting consent, or unavailable. Never exposes internal asset-status jargon
 * ("missing asset", "placeholder") to patients.
 */
export function ImageFallback({
  asset,
  locale = 'en',
  variant = 'editorial',
  decorative = false,
  className,
}: ImageFallbackProps) {
  const Icon =
    variant === 'portrait'
      ? UserRound
      : variant === 'facility'
        ? Stethoscope
        : Building2;

  return (
    <figure
      data-fallback-card="true"
      className={cn(
        'relative flex flex-col gap-3 rounded-panel border border-border-hairline border-l-4 border-l-emerald-brand bg-clinical-white p-5 shadow-editorial sm:p-6',
        className,
      )}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : asset.alt[locale]}
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-editorial bg-sage-brand text-emerald-brand">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-caption font-semibold uppercase tracking-[0.1em] text-gold-ink">
          {asset.title[locale]}
        </span>
      </div>

      <figcaption className="space-y-1">
        <p className="font-heading text-title-sm font-semibold text-navy-brand">
          {asset.editorialFallbackTitle[locale]}
        </p>
        <p className="text-body-sm text-ink-secondary">
          {asset.editorialFallbackSubtitle[locale]}
        </p>
      </figcaption>
    </figure>
  );
}

export interface MedicalImageProps {
  asset: HospitalImageAsset;
  locale?: Locale;
  variant?: 'editorial' | 'portrait' | 'facility';
  priority?: boolean;
  sizes?: string;
  decorative?: boolean;
  showCaption?: boolean;
  className?: string;
}

/**
 * Core responsive image component powered by Next.js Image.
 * Enforces verification, non-rejected source, and consent checks before rendering `<img>`,
 * and automatically drops back to `ImageFallback` on runtime load failure.
 */
export function MedicalImage({
  asset,
  locale = 'en',
  variant = 'editorial',
  priority = false,
  sizes = '(max-width: 768px) 100vw, 50vw',
  decorative = false,
  showCaption = false,
  className,
}: MedicalImageProps) {
  const [hasLoadError, setHasLoadError] = useState(false);

  const canRenderPhoto = isImageAssetRenderable(asset) && !hasLoadError;

  if (!canRenderPhoto || !asset.src) {
    return (
      <ImageFallback
        asset={asset}
        locale={locale}
        variant={variant}
        decorative={decorative}
        className={className}
      />
    );
  }

  const shouldPrioritize = Boolean(priority && asset.priorityEligible);

  const shouldShowCaption =
    !decorative &&
    Boolean(asset.caption) &&
    (showCaption || isDecorativeOrIllustrativeAsset(asset));

  return (
    <figure className={cn('flex flex-col gap-2.5', className)}>
      <div
        className="relative overflow-hidden rounded-panel border border-border-hairline bg-ivory-elevated"
        style={{ aspectRatio: `${asset.width} / ${asset.height}` }}
      >
        <Image
          src={asset.src}
          alt={decorative ? '' : asset.alt[locale]}
          aria-hidden={decorative || undefined}
          width={asset.width}
          height={asset.height}
          sizes={sizes}
          priority={shouldPrioritize}
          loading={shouldPrioritize ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setHasLoadError(true)}
          className={cn(
            'h-full w-full object-cover',
            FOCAL_POINT_CLASS[asset.focalPoint],
          )}
        />
      </div>

      {shouldShowCaption && asset.caption && (
        <figcaption className="text-caption text-ink-muted">
          {asset.caption[locale]}
        </figcaption>
      )}
    </figure>
  );
}

export function EditorialImage(props: Omit<MedicalImageProps, 'variant'>) {
  return <MedicalImage {...props} variant="editorial" />;
}

export function ImageWithCaption(
  props: Omit<MedicalImageProps, 'showCaption'>,
) {
  return <MedicalImage {...props} showCaption />;
}

export function PortraitImage(props: Omit<MedicalImageProps, 'variant'>) {
  return (
    <MedicalImage
      {...props}
      variant="portrait"
      sizes={props.sizes ?? '(max-width: 640px) 80vw, 320px'}
    />
  );
}

export function DoctorPortraitImage(props: Omit<MedicalImageProps, 'variant'>) {
  return <PortraitImage {...props} />;
}

export function FacilityImage(props: Omit<MedicalImageProps, 'variant'>) {
  return <MedicalImage {...props} variant="facility" />;
}

export interface ImageComparisonLayoutProps {
  primaryAsset: HospitalImageAsset;
  secondaryAsset: HospitalImageAsset;
  locale?: Locale;
  className?: string;
}

export function ImageComparisonLayout({
  primaryAsset,
  secondaryAsset,
  locale = 'en',
  className,
}: ImageComparisonLayoutProps) {
  return (
    <div className={cn('grid grid-cols-1 gap-6 lg:grid-cols-12', className)}>
      <div className="lg:col-span-7">
        <ImageWithCaption asset={primaryAsset} locale={locale} />
      </div>
      <div className="lg:col-span-5">
        <ImageWithCaption asset={secondaryAsset} locale={locale} />
      </div>
    </div>
  );
}
