'use client';

import { forwardRef, type InputHTMLAttributes } from 'react';
import { Calendar } from 'lucide-react';
import { cn } from '@/lib/cn';
import { getTodayIstIsoDate, isOpdOperatingDay } from '@/lib/formatting';

export interface DateSelectProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  hasError?: boolean;
  restrictToOpdDays?: boolean;
  value?: string;
}

/**
 * Accessible native date control defaulting to Asia/Kolkata today minimum
 * and providing clear feedback when a non-OPD Sunday is entered.
 */
export const DateSelect = forwardRef<HTMLInputElement, DateSelectProps>(
  (
    {
      className,
      hasError = false,
      restrictToOpdDays = true,
      min,
      value,
      ...props
    },
    ref,
  ) => {
    const minIstDate = min ?? getTodayIstIsoDate();
    const isSundaySelected =
      restrictToOpdDays && typeof value === 'string' && value.length === 10
        ? !isOpdOperatingDay(value)
        : false;

    return (
      <div className="flex flex-col gap-1.5">
        <div className="relative">
          <input
            ref={ref}
            type="date"
            min={minIstDate}
            value={value}
            className={cn(
              'min-h-[46px] w-full rounded-editorial border bg-clinical-white pl-4 pr-11 py-2.5 text-body text-navy-brand transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-ivory-brand',
              hasError || isSundaySelected
                ? 'border-emergency-red focus-visible:ring-emergency-red'
                : 'border-border-hairline hover:border-emerald-brand/60',
              className,
            )}
            {...props}
          />
          <Calendar
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
        </div>
        {isSundaySelected && (
          <p role="status" className="text-caption font-medium text-emergency-red">
            Regular OPD consultations operate Monday to Saturday (IST). For Sunday urgent
            needs, please call 077998 10077.
          </p>
        )}
      </div>
    );
  },
);

DateSelect.displayName = 'DateSelect';
