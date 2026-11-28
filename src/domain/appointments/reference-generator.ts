import { isValidIsoCalendarDate } from '@/lib/date-time/hospital-time';

/** Crockford-inspired uppercase alphanumeric alphabet omitting ambiguous chars (0, O, 1, I). */
const REFERENCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RANDOM_SUFFIX_LENGTH = 8;

function generateSafeRandomCode(
  length: number,
  getRandomBytes?: (size: number) => Uint8Array,
): string {
  const randomBytes = new Uint8Array(length);
  if (getRandomBytes) {
    randomBytes.set(getRandomBytes(length).subarray(0, length));
  } else {
    crypto.getRandomValues(randomBytes);
  }

  let output = '';
  for (let i = 0; i < length; i += 1) {
    const byte = randomBytes[i] ?? 0;
    output += REFERENCE_ALPHABET[byte % REFERENCE_ALPHABET.length] ?? 'A';
  }
  return output;
}

/**
 * Generates an opaque patient-friendly public reference code (`EH-YYYYMMDD-XXXXXXXX`)
 * using CSPRNG entropy on the server without embedding PII or sequential DB IDs.
 */
export function generateAppointmentReference(
  localDateIso: string,
  getRandomBytes?: (size: number) => Uint8Array,
): string {
  if (!isValidIsoCalendarDate(localDateIso)) {
    throw new Error(`Cannot build appointment reference for invalid date: ${localDateIso}`);
  }
  const datePart = localDateIso.replace(/-/g, '');
  const randomPart = generateSafeRandomCode(RANDOM_SUFFIX_LENGTH, getRandomBytes);
  return `EH-${datePart}-${randomPart}`;
}

/**
 * Generates an opaque non-sequential enquiry reference (`ENQ-YYYYMMDD-XXXXXXXX`).
 */
export function generateEnquiryReference(
  localDateIso: string,
  getRandomBytes?: (size: number) => Uint8Array,
): string {
  if (!isValidIsoCalendarDate(localDateIso)) {
    throw new Error(`Cannot build enquiry reference for invalid date: ${localDateIso}`);
  }
  const datePart = localDateIso.replace(/-/g, '');
  const randomPart = generateSafeRandomCode(RANDOM_SUFFIX_LENGTH, getRandomBytes);
  return `ENQ-${datePart}-${randomPart}`;
}
