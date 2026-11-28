import { z } from 'zod';
import { normalizeIndianPhone } from '@/lib/formatting';

const AADHAAR_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;

/**
 * Rejects accidental submission of 12-digit Aadhaar identifiers in free-text fields
 * to enforce data minimisation during initial digital requests.
 */
export function containsAadhaarNumber(text: string): boolean {
  return AADHAAR_PATTERN.test(text);
}

export const sanitizedTextSchema = (maxLength: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maxLength)
    .refine((value) => !containsAadhaarNumber(value), {
      message: 'Please do not enter Aadhaar or government ID numbers in this form.',
    });

export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((value) => normalizeIndianPhone(value))
  .refine((value): value is string => value !== null, {
    message: 'Enter a valid 10-digit Indian mobile number (with or without +91).',
  });

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format.');

export const time24Schema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must use 24-hour HH:mm format.');

export const localeSchema = z.enum(['en', 'te']);
