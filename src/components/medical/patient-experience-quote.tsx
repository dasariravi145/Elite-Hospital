import { cn } from '@/lib/cn';
import type { PatientExperienceRecord } from '@/types/hospital';
import type { Locale } from '@/types/i18n';

export interface PatientExperienceQuoteProps {
  review: PatientExperienceRecord;
  locale?: Locale;
  /**
   * Must remain `false` on public pages. Only permitted in private non-production
   * design system inspection.
   */
  allowDevPreviewFixture?: boolean;
  className?: string;
}

export function isPatientExperiencePubliclyVisible(
  review: PatientExperienceRecord,
  allowDevPreviewFixture = false,
): boolean {
  const isProd = process.env.NODE_ENV === 'production';

  if (review.isTestFixture) {
    return !isProd && allowDevPreviewFixture;
  }

  return (
    review.verification.verificationStatus === 'verified' &&
    review.permissionStatus === 'approved_for_publication'
  );
}

/**
 * Editorial blockquote component for approved patient experiences.
 * Never renders unverified reviews, unpermitted quotes, or implied clinical guarantees.
 */
export function PatientExperienceQuote({
  review,
  locale = 'en',
  allowDevPreviewFixture = false,
  className,
}: PatientExperienceQuoteProps) {
  if (!isPatientExperiencePubliclyVisible(review, allowDevPreviewFixture)) {
    return null;
  }

  const isTelugu = locale === 'te';

  return (
    <figure
      className={cn(
        'rounded-panel border border-border-hairline bg-ivory-elevated p-6 sm:p-8',
        className,
      )}
    >
      {review.isTestFixture && (
        <p className="mb-3 text-caption font-semibold text-gold-ink">
          TEST FIXTURE ONLY — Sample review layout, not a published patient quote
        </p>
      )}

      <blockquote className="border-l-2 border-gold-brand pl-5">
        <p className="font-editorial text-title-sm italic leading-relaxed text-navy-brand">
          “{review.excerpt[locale]}”
        </p>
      </blockquote>

      <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-hairline pt-3 text-caption text-ink-muted">
        <span className="font-semibold text-navy-brand">
          {review.reviewerDisplayName ??
            (isTelugu ? 'రోగి కుటుంబ సభ్యులు' : 'Verified Patient Family')}
        </span>
        <span>
          {review.sourceLabel}
          {review.reviewDate ? ` · ${review.reviewDate}` : ''}
        </span>
      </figcaption>

      <p className="mt-2 text-caption text-ink-muted">
        {isTelugu
          ? 'వ్యక్తిగత అనుభవాలు చికిత్సా ఫలితాలకు హామీనివ్వవు.'
          : 'Individual experiences do not imply guaranteed clinical outcomes.'}
      </p>
    </figure>
  );
}
