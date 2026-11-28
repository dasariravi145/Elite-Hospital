import { z } from 'zod';
import { isOpdOperatingDay } from '@/lib/formatting';
import { specialitySlugSchema } from '@/validation/appointment';
import { isoDateSchema } from '@/validation/common';

export const treatmentSlugParamSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid treatment slug format.');

export const treatmentSearchQuerySchema = z
  .string()
  .trim()
  .max(120)
  .transform((value) => value.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim());

export const treatmentConsultationPreferenceSchema = z.object({
  treatmentSlug: treatmentSlugParamSchema,
  relatedSpecialitySlug: specialitySlugSchema.optional(),
  preferredDate: isoDateSchema.refine((date) => isOpdOperatingDay(date), {
    message: 'Regular hospital OPD consultations operate Monday to Saturday (IST).',
  }),
  preferredSession: z.enum(['morning', 'evening']),
});

export type TreatmentConsultationPreferenceInput = z.infer<
  typeof treatmentConsultationPreferenceSchema
>;
