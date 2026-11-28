import { getImageAssetById, isImageAssetRenderable } from '@/content/images';
import { getSpecialityBySlug } from '@/content/specialities';
import { cn } from '@/lib/cn';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { Locale } from '@/types/i18n';
import { PortraitImage } from '@/components/medical/medical-image';

export function extractConsultantInitials(displayName: string): string {
  const cleaned = displayName
    .replace(/^(Dr\.?|Prof\.?)\s+/i, '')
    .replace(/\s*\([^)]*\)/g, '')
    .trim();
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return 'EH';
  }
  const first = tokens[0]?.[0] ?? 'E';
  const last = tokens.length > 1 ? (tokens[tokens.length - 1]?.[0] ?? '') : '';
  return `${first}${last}`.toUpperCase();
}

export interface ConsultantPortraitProps {
  consultant: Pick<
    ConsultantPublicDTO,
    'displayName' | 'primarySpecialitySlug' | 'portraitAssetId'
  >;
  locale?: Locale;
  priority?: boolean;
  showCaption?: boolean;
  className?: string;
}

/**
 * Renders verified, consent-approved consultant portraits at consistent 4:5 proportions,
 * or falls back cleanly to a dignified neutral architectural monogram frame using the
 * consultant's approved name and initials without exposing internal asset jargon.
 */
export function ConsultantPortrait({
  consultant,
  locale = 'en',
  priority = false,
  showCaption = false,
  className,
}: ConsultantPortraitProps) {
  const portraitAsset = consultant.portraitAssetId
    ? getImageAssetById(consultant.portraitAssetId)
    : undefined;

  if (portraitAsset && isImageAssetRenderable(portraitAsset) && portraitAsset.src) {
    return (
      <PortraitImage
        asset={portraitAsset}
        locale={locale}
        priority={priority}
        showCaption={showCaption}
        className={className}
      />
    );
  }

  const initials = extractConsultantInitials(consultant.displayName);
  const speciality = getSpecialityBySlug(consultant.primarySpecialitySlug);

  return (
    <figure
      className={cn(
        'flex flex-col justify-between overflow-hidden rounded-panel border border-border-hairline bg-ivory-elevated p-6',
        className,
      )}
      style={{ aspectRatio: '4 / 5' }}
      aria-label={`${consultant.displayName} — ${speciality ? speciality.name[locale] : ''}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="h-px flex-1 bg-gold-brand/45" aria-hidden="true" />
        <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-gold-ink">
          Elite Hospital
        </span>
      </div>

      <div className="my-auto flex flex-col items-center py-6 text-center">
        <span
          aria-hidden="true"
          className="flex h-20 w-20 items-center justify-center rounded-full border border-emerald-brand/25 bg-clinical-white font-heading text-title-md font-semibold text-emerald-brand shadow-subtle"
        >
          {initials}
        </span>
      </div>

      <figcaption className="border-t border-border-hairline/80 pt-3">
        <p className="font-heading text-body-sm font-semibold text-navy-brand">
          {consultant.displayName}
        </p>
        <p className="mt-0.5 text-caption text-ink-secondary">
          {speciality ? speciality.name[locale] : 'Elite Hospital, Tirupati'}
        </p>
      </figcaption>
    </figure>
  );
}
