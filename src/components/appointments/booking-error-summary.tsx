import { AlertCircle } from 'lucide-react';
import type { BookingStep, BookingStepErrorItem } from '@/features/appointments/booking-state';
import type { Locale } from '@/types/i18n';

export interface BookingErrorSummaryProps {
  readonly errors: ReadonlyArray<BookingStepErrorItem>;
  readonly title?: string | null;
  readonly description?: string | null;
  readonly locale: Locale;
  readonly onNavigateToStep?: (step: BookingStep) => void;
}

/**
 * Accessible validation & error announcement region readable without relying on colour alone.
 */
export function BookingErrorSummary({
  errors,
  title,
  description,
  locale,
  onNavigateToStep,
}: BookingErrorSummaryProps) {
  if (errors.length === 0 && !description) {
    return null;
  }

  const isTe = locale === 'te';
  const resolvedTitle =
    title ??
    (isTe ? 'దయచేసి క్రింది వివరాలను సరిచూడండి' : 'Please review the highlighted items');

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="rounded-panel border border-emergency-red/35 bg-emergency-soft p-4 text-navy-brand sm:p-5"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-emergency-red" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-heading text-body-sm font-semibold text-emergency-red">
            {resolvedTitle}
          </p>
          {description && <p className="text-body-sm text-ink-secondary">{description}</p>}

          {errors.length > 0 && (
            <ul className="list-disc space-y-1 pl-4 text-body-sm text-navy-brand">
              {errors.map((err, idx) => (
                <li key={`${err.field}-${idx}`}>
                  <span>{err.message}</span>
                  {onNavigateToStep && (
                    <button
                      type="button"
                      onClick={() => onNavigateToStep(err.targetStep)}
                      className="ml-2 inline font-semibold text-emerald-brand underline underline-offset-4 hover:text-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
                    >
                      {isTe ? `(దశ 0${err.targetStep}కు వెళ్లండి)` : `(Edit Step 0${err.targetStep})`}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
