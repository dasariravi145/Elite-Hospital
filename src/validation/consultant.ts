import { z } from 'zod';
import { isOpdOperatingDay } from '@/lib/formatting';
import { specialitySlugSchema } from '@/validation/appointment';
import { isoDateSchema } from '@/validation/common';

export const consultantSlugParamSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid consultant profile slug format.');

export const consultantConsultationTypeSchema = z.enum([
  'in_person',
  'follow_up',
  'online',
]);

export const consultantSortSchema = z.enum([
  'display_order',
  'name_asc',
  'name_desc',
]);

export const consultantSearchQuerySchema = z
  .string()
  .trim()
  .max(120)
  .transform((value) => value.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim());

export const consultantAvailabilityCheckSchema = z.object({
  consultantId: z.string().uuid(),
  specialitySlug: specialitySlugSchema,
  preferredDate: isoDateSchema.refine((date) => isOpdOperatingDay(date), {
    message: 'Regular hospital OPD consultations operate Monday to Saturday (IST).',
  }),
  preferredSession: z.enum(['morning', 'evening']),
  consultationType: consultantConsultationTypeSchema.default('in_person'),
});

/**
 * Validates public appointment booking handoff state/parameters without permitting
 * patient PII (names, phone numbers, symptoms, Aadhaar) in URLs.
 */
export const appointmentHandoffSchema = z
  .object({
    consultantId: z.string().uuid(),
    specialitySlug: specialitySlugSchema,
    preferredDate: isoDateSchema.optional(),
    preferredSession: z.enum(['morning', 'evening']).optional(),
    consultationType: consultantConsultationTypeSchema.optional(),
  })
  .strict();

export type ConsultantAvailabilityCheckInput = z.infer<
  typeof consultantAvailabilityCheckSchema
>;
export type AppointmentHandoffInput = z.infer<typeof appointmentHandoffSchema>;
