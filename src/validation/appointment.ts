import { z } from 'zod';
import { APPOINTMENT_REQUEST_SOURCES } from '@/domain/appointments/types';
import { isOpdOperatingDay } from '@/lib/formatting';
import {
  containsAadhaarNumber,
  indianPhoneSchema,
  isoDateSchema,
  localeSchema,
  sanitizedTextSchema,
  time24Schema,
} from '@/validation/common';

export const specialitySlugSchema = z.enum([
  'orthopaedics',
  'gynaecology-and-obstetrics',
  'general-medicine',
  'dermatology',
  'endocrinology',
  'physiotherapy',
  'psychiatry',
  'rheumatology',
]);

export const appointmentRequestSchema = z.object({
  patientFullName: sanitizedTextSchema(100),
  patientPhone: indianPhoneSchema,
  patientEmail: z.string().trim().email().max(150).optional().or(z.literal('')),
  patientAge: z.coerce.number().int().min(0).max(120).optional(),
  specialitySlug: specialitySlugSchema,
  preferredConsultantId: z.string().uuid().optional(),
  preferredDate: isoDateSchema.refine((date) => isOpdOperatingDay(date), {
    message: 'OPD consultations are scheduled Monday to Saturday (IST).',
  }),
  preferredSession: z.enum(['morning', 'evening']),
  slotId: z.string().uuid().optional(),
  visitReasonSummary: z
    .string()
    .trim()
    .max(300)
    .refine((value) => !containsAadhaarNumber(value), {
      message: 'Please do not include Aadhaar numbers or sensitive ID documents.',
    })
    .optional(),
  notificationPreference: z.object({
    primaryChannel: z.enum(['whatsapp', 'email', 'sms', 'phone_call']),
    allowWhatsappUpdates: z.boolean(),
    allowEmailUpdates: z.boolean(),
    preferredLanguage: localeSchema,
  }),
  consent: z.object({
    privacyPolicyAccepted: z.literal(true, {
      errorMap: () => ({
        message: 'Consent to the privacy notice is required to submit a request.',
      }),
    }),
    appointmentContactConsent: z.literal(true, {
      errorMap: () => ({
        message: 'Permission for hospital reception to contact you is required.',
      }),
    }),
    preferredLanguage: localeSchema,
    consentVersion: z.string().min(1).max(32),
  }),
});

export const appointmentStatusLookupSchema = z.object({
  referenceCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^EH-\d{8}-[A-Z0-9]{4,8}$/, 'Invalid appointment reference format.'),
  phoneLastFourDigits: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'Enter the last 4 digits of the registered mobile number.'),
});

export const receptionActionSchema = z.object({
  appointmentId: z.string().uuid(),
  action: z.enum([
    'confirm',
    'reschedule',
    'cancel',
    'check_in',
    'complete',
    'mark_no_show',
  ]),
  slotId: z.string().uuid().optional(),
  scheduledTime: time24Schema.optional(),
  notes: z.string().trim().max(400).optional(),
});

export const homepageConsultationPreferenceSchema = z.object({
  specialitySlug: specialitySlugSchema,
  preferredDate: isoDateSchema.refine((date) => isOpdOperatingDay(date), {
    message: 'Regular OPD consultations operate Monday to Saturday (IST).',
  }),
  preferredSession: z.enum(['morning', 'evening']),
});

export type HomepageConsultationPreferencePayload = z.infer<
  typeof homepageConsultationPreferenceSchema
>;
export type AppointmentRequestPayload = z.infer<typeof appointmentRequestSchema>;
export type AppointmentStatusLookupPayload = z.infer<
  typeof appointmentStatusLookupSchema
>;
export type ReceptionActionPayload = z.infer<typeof receptionActionSchema>;

/**
 * Canonical Prompt 10 server-side appointment booking creation input schema.
 * Enforces minimal contact fields, local ISO date format, Aadhaar exclusion,
 * unbundled communication opt-ins, and client idempotency keys.
 */
export const appointmentBookingServiceInputSchema = z.object({
  idempotencyKey: z.string().trim().min(16).max(128),
  patientFullName: sanitizedTextSchema(120),
  patientPhone: indianPhoneSchema,
  patientEmail: z.string().trim().email().max(160).optional().or(z.literal('')),
  isRepresentedPatient: z.boolean().default(false),
  representativeName: sanitizedTextSchema(120).optional(),
  representativeRelationship: z.enum(['parent', 'guardian', 'family_carer', 'authorised_representative']).optional(),
  specialitySlug: specialitySlugSchema,
  requestedConsultantId: z.string().uuid().optional().nullable(),
  consultationType: z.enum(['in_person', 'follow_up', 'online']).default('in_person'),
  requestSource: z
    .enum(APPOINTMENT_REQUEST_SOURCES)
    .default('public_web'),
  preferredDate: isoDateSchema,
  preferredSession: z.enum(['MORNING', 'EVENING', 'ANY_APPROVED_SESSION']),
  preferredLanguage: localeSchema.default('en'),
  privacyAcknowledged: z.literal(true, {
    errorMap: () => ({
      message: 'Acknowledgement of the approved privacy policy notice is required.',
    }),
  }),
  privacyPolicyVersionTag: z.string().trim().min(1).max(40),
  communicationPreferences: z
    .object({
      allowPhoneCalls: z.boolean().default(true),
      allowSms: z.boolean().default(false),
      allowEmail: z.boolean().default(false),
      allowWhatsappTransactional: z.boolean().default(false),
      /** Explicitly separate from appointment processing; defaults strictly false. */
      allowMarketingCommunications: z.boolean().default(false),
    })
    .default({
      allowPhoneCalls: true,
      allowSms: false,
      allowEmail: false,
      allowWhatsappTransactional: false,
      allowMarketingCommunications: false,
    }),
});

export type AppointmentBookingServiceInput = z.infer<
  typeof appointmentBookingServiceInputSchema
>;
