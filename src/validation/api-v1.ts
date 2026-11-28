import { z } from 'zod';
import {
  appointmentBookingServiceInputSchema,
  specialitySlugSchema,
} from '@/validation/appointment';
import {
  containsAadhaarNumber,
  indianPhoneSchema,
  isoDateSchema,
  localeSchema,
} from '@/validation/common';
import { ALL_ENQUIRY_CATEGORIES } from '@/validation/contact';

const APPOINTMENT_REFERENCE_RE = /^EH-\d{8}-[A-Z0-9]{4,10}$/;
const UNICODE_NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}\s.'-]{0,118}[\p{L}\p{M}.]$/u;
const SINGLE_LETTER_OR_WORD_UNICODE_RE = /^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u;
const SENSITIVE_CLINICAL_OR_ID_PATTERN =
  /\b(chest pain|difficulty breathing|prescription|symptom|diagnosis|medical report|dosage|x-ray report|policy number|uhid|insurance id|pan card|passport)\b/i;

/**
 * Supports English, Telugu, and international Unicode patient names while rejecting
 * control characters, raw HTML angle brackets, excessive digits, or Aadhaar numbers.
 */
export const unicodePatientNameSchema = z
  .string()
  .trim()
  .min(2, 'Please enter a valid full name (at least 2 characters).')
  .max(120, 'Name must not exceed 120 characters.')
  .refine(
    (value) =>
      UNICODE_NAME_RE.test(value) || SINGLE_LETTER_OR_WORD_UNICODE_RE.test(value),
    {
      message: 'Please enter a valid name without numbers or special symbols.',
    },
  )
  .refine((value) => !containsAadhaarNumber(value), {
    message: 'Do not include Aadhaar or government identity numbers.',
  });

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(16, 'Idempotency key must be at least 16 characters.')
  .max(128, 'Idempotency key must not exceed 128 characters.')
  .regex(/^[A-Za-z0-9._:-]+$/, 'Invalid Idempotency-Key format.');

export const appointmentReferenceSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(APPOINTMENT_REFERENCE_RE, 'Invalid appointment reference format.');

export const publicConsultantsQuerySchema = z
  .object({
    speciality: specialitySlugSchema.optional(),
    consultationType: z.enum(['in_person', 'follow_up', 'online']).optional(),
    language: z.enum(['en', 'te', 'hi', 'ta', 'kn']).optional(),
    search: z
      .string()
      .trim()
      .max(100)
      .transform((v) => v.replace(/[<>]/g, '').trim())
      .optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    offset: z.coerce.number().int().min(0).max(500).default(0),
  })
  .strict();

export const availabilityQuerySchema = z
  .object({
    specialitySlug: specialitySlugSchema,
    consultantId: z.string().uuid('Invalid consultant identifier.').optional(),
    preferredDate: isoDateSchema,
    preferredSession: z
      .enum(['MORNING', 'EVENING', 'ANY_APPROVED_SESSION'])
      .default('MORNING'),
    consultationType: z
      .enum(['in_person', 'follow_up', 'online'])
      .default('in_person'),
  })
  .strict();

/**
 * Strict `.strict()` appointment creation body rejecting client-tampered `status`,
 * `confirmedStartAt`, `actorId`, `fee`, medical notes, or Aadhaar/PAN numbers.
 */
export const createAppointmentApiBodySchema = appointmentBookingServiceInputSchema
  .extend({
    patientFullName: unicodePatientNameSchema,
    idempotencyKey: idempotencyKeySchema.optional(),
    _hp: z.string().max(120).optional(),
    challengeToken: z.string().max(2048).optional(),
  })
  .strict();

export const verificationRequestBodySchema = z
  .object({
    referenceCode: appointmentReferenceSchema,
    channel: z.enum(['sms', 'email', 'whatsapp']).default('sms'),
    locale: localeSchema.default('en'),
    _hp: z.string().max(120).optional(),
    challengeToken: z.string().max(2048).optional(),
  })
  .strict();

export const verificationConfirmBodySchema = z
  .object({
    challengeId: z.string().uuid('Invalid verification challenge identifier.'),
    referenceCode: appointmentReferenceSchema,
    otpCode: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Verification code must be a 6-digit number.'),
    locale: localeSchema.default('en'),
  })
  .strict();

export const appointmentStatusBodySchema = z
  .object({
    referenceCode: appointmentReferenceSchema,
    locale: localeSchema.default('en'),
  })
  .strict();

export const cancellationRequestBodySchema = z
  .object({
    referenceCode: appointmentReferenceSchema,
    expectedAppointmentVersion: z.coerce.number().int().min(1).optional(),
    reasonCategory: z
      .enum(['schedule_conflict', 'no_longer_needed', 'visiting_other_day', 'other'])
      .default('other'),
    idempotencyKey: idempotencyKeySchema.optional(),
    locale: localeSchema.default('en'),
  })
  .strict();

export const rescheduleRequestBodySchema = z
  .object({
    referenceCode: appointmentReferenceSchema,
    preferredAlternativeDate: isoDateSchema,
    preferredAlternativeSession: z.enum([
      'MORNING',
      'EVENING',
      'ANY_APPROVED_SESSION',
    ]),
    idempotencyKey: idempotencyKeySchema.optional(),
    locale: localeSchema.default('en'),
  })
  .strict();

export const rescheduleResponseBodySchema = z
  .object({
    referenceCode: appointmentReferenceSchema,
    proposalId: z.string().uuid('Invalid reschedule proposal identifier.'),
    decision: z.enum(['accept', 'decline']),
    expectedAppointmentVersion: z.coerce.number().int().min(1),
    idempotencyKey: idempotencyKeySchema.optional(),
    locale: localeSchema.default('en'),
  })
  .strict();

export const createEnquiryApiBodySchema = z
  .object({
    contactName: unicodePatientNameSchema,
    telephone: indianPhoneSchema,
    email: z
      .string()
      .trim()
      .email('Enter a valid email address.')
      .max(160)
      .optional()
      .or(z.literal('')),
    category: z.enum(ALL_ENQUIRY_CATEGORIES),
    messageBody: z
      .string()
      .trim()
      .max(400, 'Please keep general enquiry notes under 400 characters.')
      .refine((v) => !containsAadhaarNumber(v), {
        message: 'Do not enter Aadhaar or identity document numbers.',
      })
      .refine((v) => !SENSITIVE_CLINICAL_OR_ID_PATTERN.test(v), {
        message:
          'Do not include medical symptoms, prescriptions, or insurance policy numbers in enquiries.',
      })
      .optional()
      .or(z.literal('')),
    preferredLanguage: localeSchema.default('en'),
    privacyAcknowledged: z.literal(true, {
      errorMap: () => ({
        message: 'Privacy policy acknowledgement is required.',
      }),
    }),
    privacyPolicyVersionTag: z.string().trim().min(1).max(40),
    idempotencyKey: idempotencyKeySchema.optional(),
    _hp: z.string().max(120).optional(),
    challengeToken: z.string().max(2048).optional(),
  })
  .strict();
