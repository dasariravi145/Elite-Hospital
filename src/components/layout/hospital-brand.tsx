import Image from 'next/image';
import Link from 'next/link';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';

export interface HospitalBrandProps {
  locale?: Locale;
  theme?: 'light' | 'dark';
  compact?: boolean;
  showTagline?: boolean;
  hideTaglineBelowXl?: boolean;
  className?: string;
}

/**
 * Renders the authentic Elite Hospital logo if supplied and verified.
 * When unavailable, renders a refined text-only Elite Hospital wordmark without
 * fabricating a clinical crest or emblem.
 */
export function HospitalBrand({
  locale = 'en',
  theme = 'light',
  compact = false,
  showTagline = true,
  hideTaglineBelowXl = false,
  className,
}: HospitalBrandProps) {
  const { brandAsset, brandName, teluguName, tagline } = HOSPITAL_CONFIG;
  const hasVerifiedLogo =
    Boolean(brandAsset.logoSrc) &&
    brandAsset.verification.verificationStatus === 'verified';

  const isDark = theme === 'dark';

  return (
    <Link
      href="/"
      data-logo-status={hasVerifiedLogo ? 'verified' : 'pending_verification'}
      className={cn(
        'group inline-flex min-h-[44px] items-center gap-3 rounded-editorial py-1 focus-visible:outline-none focus-visible:ring-2',
        isDark
          ? 'focus-visible:ring-gold-brand'
          : 'focus-visible:ring-emerald-brand',
        className,
      )}
    >
      {hasVerifiedLogo && brandAsset.logoSrc ? (
        <Image
          src={brandAsset.logoSrc}
          alt={brandAsset.alt[locale]}
          width={brandAsset.width}
          height={brandAsset.height}
          priority
          className={cn(
            'h-auto w-auto shrink-0 object-contain',
            compact ? 'max-h-9' : 'max-h-11',
          )}
        />
      ) : (
        <span
          className={cn(
            'flex flex-col border-l-2 border-gold-brand pl-3',
            hideTaglineBelowXl && 'lg:max-w-[165px] xl:max-w-[240px] 2xl:max-w-none',
          )}
        >
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span
              className={cn(
                'font-heading font-bold tracking-tight',
                compact
                  ? 'text-body font-bold'
                  : hideTaglineBelowXl
                    ? 'text-body xl:text-title-sm'
                    : 'text-title-sm',
                isDark ? 'text-clinical-white' : 'text-navy-brand',
              )}
            >
              {brandName}
            </span>
            <span
              lang="te"
              className={cn(
                'font-telugu text-caption font-semibold',
                isDark ? 'text-gold-brand' : 'text-emerald-brand',
              )}
            >
              {teluguName}
            </span>
          </span>

          {showTagline && (
            <span
              className={cn(
                'font-editorial text-caption italic leading-snug',
                hideTaglineBelowXl && 'hidden xl:inline',
                isDark ? 'text-ivory-brand/80' : 'text-ink-secondary',
              )}
            >
              {tagline[locale]}
            </span>
          )}
        </span>
      )}
    </Link>
  );
}
