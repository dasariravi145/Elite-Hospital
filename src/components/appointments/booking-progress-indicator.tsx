'use client';

import { Check } from 'lucide-react';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import type { BookingStep } from '@/features/appointments/booking-state';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';

export interface BookingProgressIndicatorProps {
  readonly currentStep: BookingStep;
  readonly completedSteps: ReadonlyArray<BookingStep>;
  readonly locale: Locale;
  readonly isLocked?: boolean;
  readonly onSelectStep: (step: BookingStep) => void;
}

const STEP_NUMBERS: ReadonlyArray<BookingStep> = [1, 2, 3, 4];

/**
 * Accessible four-step horizontal progress indicator.
 * Allows safe backward/revisit navigation without losing valid entered form state.
 */
export function BookingProgressIndicator({
  currentStep,
  completedSteps,
  locale,
  isLocked = false,
  onSelectStep,
}: BookingProgressIndicatorProps) {
  const isTe = locale === 'te';

  return (
    <nav
      aria-label={isTe ? 'అపాయింట్మెంట్ అభ్యర్థన దశలు' : 'Appointment request steps'}
      className="rounded-panel border border-border-hairline bg-clinical-white p-4 sm:p-5"
    >
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STEP_NUMBERS.map((stepNum) => {
          const isCurrent = currentStep === stepNum;
          const isCompleted = completedSteps.includes(stepNum);
          const canJump =
            !isLocked && (isCompleted || stepNum < currentStep || isCurrent);
          const copy = APPOINTMENT_BOOKING_COPY.steps[stepNum];

          return (
            <li key={stepNum} className="min-w-0">
              <button
                type="button"
                disabled={!canJump || isCurrent}
                aria-current={isCurrent ? 'step' : undefined}
                onClick={() => {
                  if (canJump && !isCurrent) {
                    onSelectStep(stepNum);
                  }
                }}
                className={cn(
                  'flex min-h-[54px] w-full items-center gap-3 rounded-editorial border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
                  isCurrent
                    ? 'border-emerald-brand bg-sage-brand/60 text-navy-brand'
                    : isCompleted
                      ? 'border-emerald-brand/30 bg-ivory-elevated text-navy-brand hover:border-emerald-brand'
                      : 'border-border-hairline bg-clinical-white text-ink-muted disabled:cursor-default',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-caption font-semibold',
                    isCurrent
                      ? 'bg-emerald-brand text-clinical-white'
                      : isCompleted
                        ? 'bg-emerald-brand/15 text-emerald-brand'
                        : 'border border-border-hairline bg-ivory-brand text-ink-muted',
                  )}
                >
                  {isCompleted && !isCurrent ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    `0${stepNum}`
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-gold-ink">
                    {isTe ? `దశ 0${stepNum}` : `Step 0${stepNum}`}
                  </span>
                  <span className="block truncate text-caption font-semibold text-navy-brand sm:text-body-sm">
                    {copy.shortTitle[locale]}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
