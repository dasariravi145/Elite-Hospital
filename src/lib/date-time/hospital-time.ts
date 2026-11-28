import { HOSPITAL_TIMEZONE } from '@/lib/formatting';

export interface Clock {
  now(): Date;
}

export const systemClock: Clock = {
  now: () => new Date(),
};

export function createFixedClock(isoUtcString: string): Clock {
  const fixedMs = new Date(isoUtcString).getTime();
  if (Number.isNaN(fixedMs)) {
    throw new Error(`Invalid fixed clock ISO timestamp: ${isoUtcString}`);
  }
  return {
    now: () => new Date(fixedMs),
  };
}

export type IsoWeekdayMonToSun = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const IST_SHORT_DAY_TO_NUM: Record<string, IsoWeekdayMonToSun> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/**
 * Strictly validates that an input string is a real Gregorian calendar YYYY-MM-DD date
 * (rejecting invalid calendar dates like 2026-02-30 or 2026-13-01).
 */
export function isValidIsoCalendarDate(isoDate: string): boolean {
  const match = ISO_DATE_RE.exec(isoDate);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const probe = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function isValidTime24(value: string): boolean {
  return HHMM_RE.test(value);
}

export function compareTime24(a: string, b: string): number {
  if (!isValidTime24(a) || !isValidTime24(b)) {
    throw new Error(`Invalid 24-hour time string comparison: "${a}" vs "${b}".`);
  }
  return a.localeCompare(b);
}

/**
 * Resolves the YYYY-MM-DD local calendar date in Asia/Kolkata from an instant.
 */
export function toHospitalIsoDate(instant: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: HOSPITAL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

/**
 * Resolves ISO weekday (1=Monday .. 7=Sunday) strictly in Asia/Kolkata.
 */
export function getHospitalWeekday(isoDate: string): IsoWeekdayMonToSun | null {
  if (!isValidIsoCalendarDate(isoDate)) {
    return null;
  }
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const probe = new Date(
    Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr), 6, 0, 0),
  );
  const shortDay = new Intl.DateTimeFormat('en-US', {
    timeZone: HOSPITAL_TIMEZONE,
    weekday: 'short',
  }).format(probe);

  return IST_SHORT_DAY_TO_NUM[shortDay] ?? null;
}

/**
 * Converts a validated Asia/Kolkata calendar date + local HH:mm time to an exact UTC Date.
 * Uses explicit IST fixed offset (+05:30, India does not observe DST) rather than host TZ.
 */
export function hospitalLocalToUtcDate(isoDate: string, time24: string): Date {
  if (!isValidIsoCalendarDate(isoDate)) {
    throw new Error(`Invalid hospital calendar date: "${isoDate}".`);
  }
  const timeMatch = HHMM_RE.exec(time24);
  if (!timeMatch) {
    throw new Error(`Invalid hospital local time: "${time24}".`);
  }

  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  const istEpochAsUtc = Date.UTC(
    Number(yearStr),
    Number(monthStr) - 1,
    Number(dayStr),
    hour,
    minute,
    0,
    0,
  );
  return new Date(istEpochAsUtc - IST_OFFSET_MS);
}

/**
 * Adds signed calendar days to a YYYY-MM-DD date cleanly in calendar space.
 */
export function addCalendarDaysIso(isoDate: string, days: number): string {
  if (!isValidIsoCalendarDate(isoDate)) {
    throw new Error(`Invalid calendar date: "${isoDate}".`);
  }
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const d = new Date(Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr) + days));
  return d.toISOString().slice(0, 10);
}

export function isPastHospitalDate(isoDate: string, clock: Clock = systemClock): boolean {
  if (!isValidIsoCalendarDate(isoDate)) {
    return true;
  }
  const todayIst = toHospitalIsoDate(clock.now());
  return isoDate < todayIst;
}

export function isWithinHospitalBookingWindow(
  isoDate: string,
  maxAdvanceDays: number,
  clock: Clock = systemClock,
): boolean {
  if (!isValidIsoCalendarDate(isoDate) || maxAdvanceDays < 0) {
    return false;
  }
  const todayIst = toHospitalIsoDate(clock.now());
  const maxDateIst = addCalendarDaysIso(todayIst, maxAdvanceDays);
  return isoDate >= todayIst && isoDate <= maxDateIst;
}

/**
 * Resolves exact current HH:mm local time in Asia/Kolkata.
 */
export function getHospitalCurrentTime24(clock: Clock = systemClock): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: HOSPITAL_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(clock.now());

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour === '24' ? '00' : hour}:${minute}`;
}
