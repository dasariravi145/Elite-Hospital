import { z } from 'zod';

const booleanFlagSchema = z
  .enum(['true', 'false'])
  .default('false')
  .transform((val) => val === 'true');

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_ENV: z
    .enum(['development', 'staging', 'production'])
    .default('development'),
  NEXT_PUBLIC_SITE_URL: z
    .string()
    .url()
    .optional(),
  NEXT_PUBLIC_DEFAULT_LOCALE: z.enum(['en', 'te']).default('en'),
});

const serverEnvSchema = publicEnvSchema.extend({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1).optional(),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),
  DATABASE_CONNECTION_TIMEOUT_MS: z.coerce.number().int().min(500).max(30000).default(5000),
  DATABASE_QUERY_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(8000),
  ENABLE_APPOINTMENT_REQUESTS: booleanFlagSchema,
  ENABLE_PATIENT_VERIFICATION: booleanFlagSchema,
  ENABLE_PATIENT_STATUS_LOOKUP: booleanFlagSchema,
  ENABLE_SELF_SERVICE_CANCELLATION: booleanFlagSchema,
  ENABLE_RESCHEDULE_REQUESTS: booleanFlagSchema,
  ENABLE_GENERAL_ENQUIRIES: booleanFlagSchema,
  ENABLE_SMS_NOTIFICATIONS: booleanFlagSchema,
  ENABLE_TURNSTILE_CHALLENGE: booleanFlagSchema,
  APPOINTMENT_BOOKING_WINDOW_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  FIELD_ENCRYPTION_KEY_ID: z.string().min(1).optional(),
  OTP_HMAC_SECRET: z.string().min(32).optional(),
  PATIENT_SESSION_SECRET: z.string().min(32).optional(),
  TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
  TRUSTED_PROXY_PLATFORM: z.enum(['cloudflare', 'none']).default('none'),
  AUTH_SECRET: z.string().min(16).optional(),
  AUTH_URL: z.string().url().optional(),
  CSRF_SECRET: z.string().min(16).optional(),
  STAFF_PASSWORD_PBKDF2_ITERATIONS: z.coerce.number().int().min(10_000).max(100_000).default(100_000),
  STAFF_PASSWORD_MIN_LENGTH: z.coerce.number().int().min(10).max(64).default(12),
  STAFF_MFA_ENCRYPTION_KEY: z.string().min(32).optional(),
  STAFF_SESSION_IDLE_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
  STAFF_SESSION_ABSOLUTE_HOURS: z.coerce.number().int().min(1).max(24).default(8),
  STAFF_RECENT_AUTH_MINUTES: z.coerce.number().int().min(1).max(30).default(10),
  STAFF_MAX_CONCURRENT_SESSIONS: z.coerce.number().int().min(1).max(20).default(5),
  ENABLE_INITIAL_ADMIN_BOOTSTRAP: booleanFlagSchema,
  ADMIN_BOOTSTRAP_TOKEN: z.string().min(32).optional(),
  ENABLE_EXTERNAL_AI: booleanFlagSchema,
  ENABLE_WHATSAPP_NOTIFICATIONS: booleanFlagSchema,
  ENABLE_EMAIL_NOTIFICATIONS: booleanFlagSchema,
  ENABLE_N8N_WEBHOOKS: booleanFlagSchema,
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  AI_CHAT_ENABLED: booleanFlagSchema,
  AI_CHAT_PROVIDER: z
    .enum(['disabled', 'gemini', 'deterministic_test'])
    .default('disabled'),
  GEMINI_CHAT_MODEL: z.string().trim().min(1).default('gemini-2.5-flash'),
  AI_CHAT_MAX_INPUT_TOKENS: z.coerce.number().int().min(100).max(4000).default(600),
  AI_CHAT_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(64).max(1024).default(350),
  AI_CHAT_MAX_CONTEXT_TOKENS: z.coerce.number().int().min(500).max(6000).default(2200),
  AI_CHAT_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(12000),
  AI_CHAT_MAX_RETRIES: z.coerce.number().int().min(0).max(3).default(2),
  AI_CHAT_DAILY_REQUEST_LIMIT: z.coerce.number().int().min(1).max(100000).default(1000),
  AI_CHAT_SESSION_REQUEST_LIMIT: z.coerce.number().int().min(1).max(100).default(20),
  AI_CHAT_MONTHLY_COST_LIMIT_INR: z.coerce.number().min(0).max(100000).default(1000),
  AI_CHAT_ESTIMATED_INPUT_INR_PER_1M_TOKENS: z.coerce.number().min(0).max(50000).default(0),
  AI_CHAT_ESTIMATED_OUTPUT_INR_PER_1M_TOKENS: z.coerce.number().min(0).max(50000).default(0),
  AI_CHAT_STREAMING_ENABLED: booleanFlagSchema,
  AI_CHAT_HISTORY_ENABLED: booleanFlagSchema,
  AI_CHAT_RETENTION_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  AI_EMBEDDING_PROVIDER: z
    .enum(['disabled', 'gemini', 'deterministic_test'])
    .default('disabled'),
  AI_EMBEDDING_ENABLED: booleanFlagSchema,
  GEMINI_EMBEDDING_MODEL: z.string().trim().min(1).default('gemini-embedding-001'),
  AI_EMBEDDING_DIMENSIONS: z.coerce.number().int().min(128).max(3072).default(768),
  AI_EMBEDDING_BATCH_SIZE: z.coerce.number().int().min(1).max(100).default(20),
  AI_EMBEDDING_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
  AI_EMBEDDING_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(3),
  AI_DAILY_EMBEDDING_BUDGET: z.coerce.number().int().min(1).max(500000).default(5000),
  AI_MONTHLY_COST_LIMIT_INR: z.coerce.number().min(0).max(100000).default(500),
  AI_ACTIVE_INDEX_VERSION: z.string().trim().min(1).max(64).default('kb-idx-v1'),
  N8N_BASE_URL: z.string().url().optional(),
  N8N_WEBHOOK_BASE_URL: z.string().url().optional(),
  N8N_WEBHOOK_SIGNING_SECRET: z.string().min(16).optional(),
  N8N_CALLBACK_SIGNING_SECRET: z.string().min(16).optional(),
  N8N_INBOUND_API_KEY: z.string().min(16).optional(),
  N8N_INTERNAL_CRON_SECRET: z.string().min(16).optional(),
  COMMUNICATIONS_ENABLED: booleanFlagSchema,
  N8N_AUTOMATION_ENABLED: booleanFlagSchema,
  WHATSAPP_ENABLED: booleanFlagSchema,
  WHATSAPP_ACCESS_TOKEN: z.string().min(1).optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().min(1).optional(),
  WHATSAPP_APP_SECRET: z.string().min(1).optional(),
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().min(1).optional(),
  WHATSAPP_API_VERSION: z.string().default('v21.0'),
  EMAIL_ENABLED: booleanFlagSchema,
  EMAIL_FROM_ADDRESS: z.string().email().optional(),
  EMAIL_REPLY_TO_ADDRESS: z.string().email().optional(),
  SMS_ENABLED: booleanFlagSchema,
  SMS_PROVIDER: z
    .enum(['disabled', 'msg91', 'kaleyra', 'twilio', 'test'])
    .default('disabled'),
  SMS_PROVIDER_API_KEY: z.string().min(1).optional(),
  SMS_SENDER_ID: z.string().max(16).optional(),
  SMS_DLT_ENTITY_ID: z.string().max(64).optional(),
  COMMUNICATION_DAILY_LIMIT: z.coerce.number().int().min(1).max(100000).default(1000),
  COMMUNICATION_MONTHLY_COST_LIMIT_INR: z.coerce.number().min(0).max(500000).default(1500),
  COMMUNICATION_WHATSAPP_ESTIMATED_INR: z.coerce.number().min(0).max(100).default(0),
  COMMUNICATION_SMS_SEGMENT_ESTIMATED_INR: z.coerce.number().min(0).max(100).default(0),
  COMMUNICATION_EMAIL_ESTIMATED_INR: z.coerce.number().min(0).max(100).default(0),
  APPOINTMENT_REMINDERS_ENABLED: booleanFlagSchema,
  APPOINTMENT_REMINDER_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  APPOINTMENT_SECOND_REMINDER_ENABLED: booleanFlagSchema,
  APPOINTMENT_SECOND_REMINDER_HOURS: z.coerce.number().int().min(1).max(48).default(2),
  COMMUNICATION_MAX_RETRIES: z.coerce.number().int().min(0).max(10).default(3),
  META_WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  META_WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  META_WHATSAPP_API_VERSION: z.string().default('v21.0'),
  META_WHATSAPP_VERIFY_TOKEN: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM_EMAIL: z.string().email().optional(),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET_NAME: z.string().default('elite-hospital-media'),
  R2_PUBLIC_MEDIA_BASE_URL: z.string().url().optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Safe public environment configuration accessible on both client and server.
 */
export function getPublicEnv(): PublicEnv {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV || undefined,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
    NEXT_PUBLIC_DEFAULT_LOCALE: process.env.NEXT_PUBLIC_DEFAULT_LOCALE || undefined,
  });
}

/**
 * Validates and returns server-only environment configuration.
 * Must never be called from Client Components.
 */
export function getServerEnv(): ServerEnv {
  if (typeof window !== 'undefined') {
    throw new Error('Server environment configuration cannot be accessed on the client.');
  }

  return serverEnvSchema.parse({
    ...process.env,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
    DATABASE_URL: process.env.DATABASE_URL || undefined,
    FIELD_ENCRYPTION_KEY_ID: process.env.FIELD_ENCRYPTION_KEY_ID || undefined,
    OTP_HMAC_SECRET: process.env.OTP_HMAC_SECRET || undefined,
    PATIENT_SESSION_SECRET: process.env.PATIENT_SESSION_SECRET || undefined,
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY || undefined,
    AUTH_SECRET: process.env.AUTH_SECRET || undefined,
    AUTH_URL: process.env.AUTH_URL || undefined,
    CSRF_SECRET: process.env.CSRF_SECRET || undefined,
    STAFF_MFA_ENCRYPTION_KEY: process.env.STAFF_MFA_ENCRYPTION_KEY || undefined,
    ADMIN_BOOTSTRAP_TOKEN: process.env.ADMIN_BOOTSTRAP_TOKEN || undefined,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || undefined,
    N8N_BASE_URL: process.env.N8N_BASE_URL || undefined,
    N8N_WEBHOOK_BASE_URL: process.env.N8N_WEBHOOK_BASE_URL || undefined,
    N8N_WEBHOOK_SIGNING_SECRET: process.env.N8N_WEBHOOK_SIGNING_SECRET || undefined,
    N8N_CALLBACK_SIGNING_SECRET: process.env.N8N_CALLBACK_SIGNING_SECRET || undefined,
    N8N_INBOUND_API_KEY: process.env.N8N_INBOUND_API_KEY || undefined,
    N8N_INTERNAL_CRON_SECRET: process.env.N8N_INTERNAL_CRON_SECRET || undefined,
    WHATSAPP_ACCESS_TOKEN: process.env.WHATSAPP_ACCESS_TOKEN || undefined,
    WHATSAPP_PHONE_NUMBER_ID: process.env.WHATSAPP_PHONE_NUMBER_ID || undefined,
    WHATSAPP_APP_SECRET: process.env.WHATSAPP_APP_SECRET || undefined,
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || undefined,
    EMAIL_FROM_ADDRESS: process.env.EMAIL_FROM_ADDRESS || undefined,
    EMAIL_REPLY_TO_ADDRESS: process.env.EMAIL_REPLY_TO_ADDRESS || undefined,
    SMS_PROVIDER_API_KEY: process.env.SMS_PROVIDER_API_KEY || undefined,
    SMS_SENDER_ID: process.env.SMS_SENDER_ID || undefined,
    SMS_DLT_ENTITY_ID: process.env.SMS_DLT_ENTITY_ID || undefined,
    META_WHATSAPP_PHONE_NUMBER_ID:
      process.env.META_WHATSAPP_PHONE_NUMBER_ID || undefined,
    META_WHATSAPP_ACCESS_TOKEN: process.env.META_WHATSAPP_ACCESS_TOKEN || undefined,
    META_WHATSAPP_VERIFY_TOKEN: process.env.META_WHATSAPP_VERIFY_TOKEN || undefined,
    RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL || undefined,
    R2_PUBLIC_MEDIA_BASE_URL: process.env.R2_PUBLIC_MEDIA_BASE_URL || undefined,
  });
}
