import { z } from 'zod';
import { CONVERSATION_LIMITS_CONFIG } from '@/config/assistant';
import {
  ASSISTANT_ANSWER_TYPES,
  ASSISTANT_INTENT_CODES,
  FEEDBACK_RATING_CATEGORIES,
} from '@/domain/assistant/types';
import { localeSchema } from '@/validation/common';

const opaqueSessionTokenSchema = z
  .string()
  .trim()
  .min(32, 'Invalid session token.')
  .max(128, 'Invalid session token.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Invalid session token format.');

export const chatSessionCreateBodySchema = z
  .object({
    preferredLocale: localeSchema.default('en'),
  })
  .strict();

export const chatMessageBodySchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1, 'Please enter a message.')
      .max(
        CONVERSATION_LIMITS_CONFIG.maxMessageChars,
        `Messages must not exceed ${CONVERSATION_LIMITS_CONFIG.maxMessageChars} characters.`,
      ),
    sessionToken: opaqueSessionTokenSchema.optional(),
    preferredLocale: localeSchema.optional(),
    stream: z.boolean().optional(),
  })
  .strict();

export const chatSessionEndBodySchema = z
  .object({
    sessionToken: opaqueSessionTokenSchema,
  })
  .strict();

export const chatFeedbackBodySchema = z
  .object({
    responseId: z
      .string()
      .trim()
      .min(8)
      .max(80)
      .regex(/^[A-Za-z0-9_-]+$/, 'Invalid responseId.'),
    sessionToken: opaqueSessionTokenSchema,
    locale: localeSchema.default('en'),
    ratingCategory: z.enum(FEEDBACK_RATING_CATEGORIES),
    intent: z.enum(ASSISTANT_INTENT_CODES).default('UNKNOWN'),
    answerType: z.enum(ASSISTANT_ANSWER_TYPES).default('KNOWLEDGE_GROUNDED'),
  })
  .strict();
