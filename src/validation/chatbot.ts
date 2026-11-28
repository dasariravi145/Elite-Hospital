import { z } from 'zod';
import { containsAadhaarNumber, localeSchema } from '@/validation/common';

export const assistantQuerySchema = z.object({
  sessionId: z.string().trim().min(8).max(128),
  locale: localeSchema,
  message: z
    .string()
    .trim()
    .min(1, 'Please enter your question.')
    .max(600, 'Please keep your question under 600 characters.')
    .refine((value) => !containsAadhaarNumber(value), {
      message: 'Please do not enter Aadhaar or government ID numbers.',
    }),
});

export type AssistantQueryPayload = z.infer<typeof assistantQuerySchema>;
