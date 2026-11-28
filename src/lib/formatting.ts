import type { Locale } from '@/types/i18n';

export const HOSPITAL_TIMEZONE = 'Asia/Kolkata';

const inrFormatterEn = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrFormatterTe = new Intl.NumberFormat('te-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const indianNumberFormatterEn = new Intl.NumberFormat('en-IN');
const indianNumberFormatterTe = new Intl.NumberFormat('te-IN');

/**
 * Formats an Indian Rupee amount cleanly without decimals when whole.
 */
export function formatINR(amount: number, locale: Locale = 'en'): string {
  return (locale === 'te' ? inrFormatterTe : inrFormatterEn).format(amount);
}

/**
 * Formats numeric counts using Indian digit grouping (`en-IN` / `te-IN`).
 */
export function formatIndianNumber(value: number, locale: Locale = 'en'): string {
  return (locale === 'te' ? indianNumberFormatterTe : indianNumberFormatterEn).format(value);
}

/**
 * Normalizes a 10-digit Indian mobile/contact number or +91 string into +91XXXXXXXXXX.
 * Returns null if the input does not match a valid Indian telephone format.
 */
export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, '');

  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }

  if (digits.length === 11 && /^0[6-9]\d{9}$/.test(digits)) {
    return `+91${digits.slice(1)}`;
  }

  if (digits.length === 12 && /^91[6-9]\d{9}$/.test(digits)) {
    return `+${digits}`;
  }

  return null;
}

/**
 * Formats a normalized Indian phone number for display (+91 XXXXX XXXXX).
 */
export function formatIndianPhoneDisplay(phone: string): string {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) {
    return phone;
  }
  const national = normalized.slice(3);
  return `+91 ${national.slice(0, 5)} ${national.slice(5)}`;
}

/**
 * Masks a telephone number cleanly for reception list tables (`******1234`).
 */
export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.length < 4) {
    return '****';
  }
  return `******${digits.slice(-4)}`;
}

/**
 * Formats a date in the hospital's local timezone (Asia/Kolkata).
 */
export function formatHospitalDate(
  date: Date | string,
  locale: Locale = 'en',
): string {
  const parsed = typeof date === 'string' ? new Date(date) : date;
  const intlLocale = locale === 'te' ? 'te-IN' : 'en-IN';

  return new Intl.DateTimeFormat(intlLocale, {
    timeZone: HOSPITAL_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

/**
 * Formats a 24-hour `HH:mm` time or instant into an accessible 12-hour IST string.
 */
export function formatHospitalTime(
  timeOrDate: string | Date,
  locale: Locale = 'en',
): string {
  const intlLocale = locale === 'te' ? 'te-IN' : 'en-IN';
  const parsed =
    typeof timeOrDate === 'string'
      ? /^\d{2}:\d{2}$/.test(timeOrDate)
        ? new Date(`2026-01-01T${timeOrDate}:00+05:30`)
        : new Date(timeOrDate)
      : timeOrDate;

  return new Intl.DateTimeFormat(intlLocale, {
    timeZone: HOSPITAL_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(parsed);
}

/**
 * Formats a localized weekday label in Asia/Kolkata.
 */
export function formatLocalizedWeekday(
  date: Date | string,
  locale: Locale = 'en',
): string {
  const parsed =
    typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? new Date(`${date}T06:00:00+05:30`)
      : typeof date === 'string'
        ? new Date(date)
        : date;
  const intlLocale = locale === 'te' ? 'te-IN' : 'en-IN';

  return new Intl.DateTimeFormat(intlLocale, {
    timeZone: HOSPITAL_TIMEZONE,
    weekday: 'long',
  }).format(parsed);
}

/**
 * Returns today's YYYY-MM-DD calendar date in Asia/Kolkata.
 */
export function getTodayIstIsoDate(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: HOSPITAL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

/**
 * Checks whether a YYYY-MM-DD date falls on an OPD operating day (Monday to Saturday)
 * in the hospital's local timezone.
 */
export function isOpdOperatingDay(isoDate: string): boolean {
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!year || !month || !day) {
    return false;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day, 6, 0, 0));
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: HOSPITAL_TIMEZONE,
    weekday: 'short',
  }).format(utcDate);

  return weekday !== 'Sun';
}
