'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import {
  addCalendarDaysIso,
  isBookingDateWithinHospitalWindow,
} from '@/features/appointments/booking-validation';
import { cn } from '@/lib/cn';
import { getHospitalWeekday } from '@/lib/date-time/hospital-time';
import { formatHospitalDate } from '@/lib/formatting';
import type { Locale } from '@/types/i18n';
import { DateSelect } from '@/components/ui/date-picker';
import { FormField } from '@/components/ui/input';

export interface AppointmentDateSelectorProps {
  readonly selectedDate: string;
  readonly serverTodayIst: string;
  readonly bookingWindowDays: number;
  readonly locale: Locale;
  readonly errorMessage?: string;
  readonly onSelectDate: (isoDate: string) => void;
}

const WEEKDAY_HEADERS: ReadonlyArray<{ readonly en: string; readonly te: string; readonly isSun?: boolean }> = [
  { en: 'Mon', te: 'సోమ' },
  { en: 'Tue', te: 'మంగళ' },
  { en: 'Wed', te: 'బుధ' },
  { en: 'Thu', te: 'గురు' },
  { en: 'Fri', te: 'శుక్ర' },
  { en: 'Sat', te: 'శని' },
  { en: 'Sun', te: 'ఆది', isSun: true },
];

function parseYearMonth(isoDate: string): { year: number; month: number } {
  const parts = isoDate.split('-');
  const year = Number(parts[0]) || 2026;
  const month = Number(parts[1]) || 1;
  return { year, month };
}

function buildMonthCalendarCells(
  year: number,
  month: number,
): ReadonlyArray<{ readonly isoDate: string; readonly dayNum: number } | null> {
  const firstDayIso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`;
  const firstWeekday = getHospitalWeekday(firstDayIso) ?? 1; // 1=Mon .. 7=Sun
  const leadingBlanks = firstWeekday - 1;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const cells: Array<{ readonly isoDate: string; readonly dayNum: number } | null> = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const isoDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ isoDate, dayNum: day });
  }
  return cells;
}

function formatMonthHeading(year: number, month: number, locale: Locale): string {
  const dt = new Date(Date.UTC(year, month - 1, 15, 6, 0, 0));
  return new Intl.DateTimeFormat(locale === 'te' ? 'te-IN' : 'en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

/**
 * Accessible hospital-local (Asia/Kolkata) calendar grid paired with direct date entry.
 * Uses authoritative serverTodayIst and bookingWindowDays bounds, disables Sundays (OPD closed),
 * and never disables valid dates based on unknown consultant schedules.
 */
export function AppointmentDateSelector({
  selectedDate,
  serverTodayIst,
  bookingWindowDays,
  locale,
  errorMessage,
  onSelectDate,
}: AppointmentDateSelectorProps) {
  const isTe = locale === 'te';
  const maxAllowedIso = useMemo(
    () => addCalendarDaysIso(serverTodayIst, Math.max(1, bookingWindowDays)),
    [serverTodayIst, bookingWindowDays],
  );

  const initialMonth = parseYearMonth(selectedDate || serverTodayIst);
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(initialMonth);

  const cells = useMemo(
    () => buildMonthCalendarCells(viewMonth.year, viewMonth.month),
    [viewMonth.year, viewMonth.month],
  );

  const todayYm = parseYearMonth(serverTodayIst);
  const maxYm = parseYearMonth(maxAllowedIso);

  const canGoPrevMonth =
    viewMonth.year > todayYm.year ||
    (viewMonth.year === todayYm.year && viewMonth.month > todayYm.month);
  const canGoNextMonth =
    viewMonth.year < maxYm.year ||
    (viewMonth.year === maxYm.year && viewMonth.month < maxYm.month);

  const handleStepMonth = (delta: -1 | 1) => {
    setViewMonth((prev) => {
      const next = prev.month + delta;
      if (next < 1) {
        return { year: prev.year - 1, month: 12 };
      }
      if (next > 12) {
        return { year: prev.year + 1, month: 1 };
      }
      return { year: prev.year, month: next };
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
          {APPOINTMENT_BOOKING_COPY.step2.dateHeading[locale]}
        </h3>
        <p className="mt-1 text-body-sm text-ink-secondary">
          {APPOINTMENT_BOOKING_COPY.step2.dateNotice[locale]}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Interactive Accessible Month Calendar Grid */}
        <div className="rounded-panel border border-border-hairline bg-clinical-white p-4 sm:p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={!canGoPrevMonth}
              onClick={() => handleStepMonth(-1)}
              aria-label={isTe ? 'మునుపటి నెల' : 'Previous month'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-editorial border border-border-hairline bg-ivory-elevated text-navy-brand transition-colors hover:border-emerald-brand disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <span className="font-heading text-body font-semibold text-navy-brand">
              {formatMonthHeading(viewMonth.year, viewMonth.month, locale)}
            </span>

            <button
              type="button"
              disabled={!canGoNextMonth}
              onClick={() => handleStepMonth(1)}
              aria-label={isTe ? 'తదుపరి నెల' : 'Next month'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-editorial border border-border-hairline bg-ivory-elevated text-navy-brand transition-colors hover:border-emerald-brand disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div
            role="grid"
            aria-label={formatMonthHeading(viewMonth.year, viewMonth.month, locale)}
            className="grid grid-cols-7 gap-1.5 text-center"
          >
            {WEEKDAY_HEADERS.map((wd) => (
              <div
                key={wd.en}
                className={cn(
                  'py-1.5 text-caption font-semibold',
                  wd.isSun ? 'text-ink-muted' : 'text-navy-brand',
                )}
              >
                {wd[locale]}
              </div>
            ))}

            {cells.map((cell, idx) => {
              if (!cell) {
                return <div key={`blank-${idx}`} aria-hidden="true" />;
              }

              const weekday = getHospitalWeekday(cell.isoDate);
              const isSunday = weekday === 7;
              const inWindow = isBookingDateWithinHospitalWindow(
                cell.isoDate,
                serverTodayIst,
                bookingWindowDays,
              );
              const isSelectable = inWindow && !isSunday;
              const isSelected = selectedDate === cell.isoDate;
              const isTodayIst = cell.isoDate === serverTodayIst;

              const ariaDateLabel = `${formatHospitalDate(cell.isoDate, locale)}${
                isSunday
                  ? isTe
                    ? ' — ఆదివారం ఓపీడీ మూసివేయబడింది'
                    : ' — Sunday OPD closed'
                  : ''
              }`;

              return (
                <button
                  key={cell.isoDate}
                  type="button"
                  disabled={!isSelectable}
                  aria-label={ariaDateLabel}
                  aria-pressed={isSelected}
                  onClick={() => onSelectDate(cell.isoDate)}
                  className={cn(
                    'flex h-10 min-w-[36px] flex-col items-center justify-center rounded-editorial text-body-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
                    isSelected
                      ? 'bg-emerald-brand font-semibold text-clinical-white'
                      : isSelectable
                        ? 'border border-transparent bg-ivory-elevated text-navy-brand hover:border-emerald-brand hover:bg-sage-brand/45'
                        : 'cursor-not-allowed bg-transparent text-ink-muted/45 line-through',
                    isTodayIst && !isSelected && 'border-gold-brand font-semibold',
                  )}
                >
                  <span>{cell.dayNum}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-hairline pt-3 text-caption text-ink-muted">
            <span>
              {isTe
                ? `ఆసుపత్రి తేదీ (IST): ${serverTodayIst}`
                : `Hospital Today (IST): ${serverTodayIst}`}
            </span>
            <span>
              {isTe
                ? `అందుబాటు పరిమితి: ${bookingWindowDays} రోజులు`
                : `Window: Next ${bookingWindowDays} days`}
            </span>
          </div>
        </div>

        {/* Synchronized Direct Date Field + Selected Readout */}
        <div className="space-y-4 lg:col-span-5">
          <FormField
            id="booking-preferred-date-input"
            label={isTe ? 'తేదీని నేరుగా ఎంచుకోండి (IST)' : 'Or Enter Consultation Date (IST)'}
            required
            hint={
              isTe
                ? `${serverTodayIst} నుండి ${maxAllowedIso} మధ్య సోమ–శని తేదీని ఎంచుకోండి.`
                : `Choose Monday–Saturday between ${serverTodayIst} and ${maxAllowedIso}.`
            }
            error={errorMessage}
          >
            {(fieldProps) => (
              <DateSelect
                id={fieldProps.id}
                aria-invalid={fieldProps['aria-invalid']}
                aria-describedby={fieldProps['aria-describedby']}
                min={serverTodayIst}
                max={maxAllowedIso}
                value={selectedDate}
                hasError={Boolean(errorMessage)}
                onChange={(e) => {
                  const val = e.target.value;
                  onSelectDate(val);
                  if (val.length === 10) {
                    const parsed = parseYearMonth(val);
                    setViewMonth(parsed);
                  }
                }}
              />
            )}
          </FormField>

          {selectedDate && (
            <div className="rounded-editorial border border-emerald-brand/25 bg-sage-brand/45 px-4 py-3 text-body-sm">
              <p className="text-caption font-semibold uppercase tracking-[0.08em] text-emerald-brand">
                {isTe ? 'ఎంచుకున్న తేదీ' : 'Selected Date'}
              </p>
              <p className="mt-0.5 font-heading font-semibold text-navy-brand">
                {formatHospitalDate(selectedDate, locale)}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
