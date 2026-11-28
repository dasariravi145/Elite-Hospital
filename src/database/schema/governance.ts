import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  vector,
} from 'drizzle-orm/pg-core';
import {
  actorTypeEnum,
  auditOutcomeEnum,
  localeEnum,
  verificationStatusEnum,
} from './enums';
import { staffUsers } from './privacy-foundation';

/**
 * Append-oriented audit event store capturing state transitions, allocations,
 * privacy acknowledgements, and token events with redacted metadata only.
 */
export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorType: actorTypeEnum('actor_type').notNull(),
    actorId: uuid('actor_id'),
    action: varchar('action', { length: 100 }).notNull(),
    resourceType: varchar('resource_type', { length: 64 }).notNull(),
    resourceId: varchar('resource_id', { length: 80 }),
    correlationId: varchar('correlation_id', { length: 80 }).notNull(),
    sanitizedChangeMetadata: jsonb('sanitized_change_metadata')
      .$type<Record<string, string | number | boolean | null>>()
      .notNull(),
    outcome: auditOutcomeEnum('outcome').notNull(),
    ipHash: varchar('ip_hash', { length: 128 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('audit_events_resource_idx').on(table.resourceType, table.resourceId),
    index('audit_events_created_idx').on(table.createdAt),
    index('audit_events_correlation_idx').on(table.correlationId),
  ],
);

/** Legacy baseline governance/content tables retained cleanly for schema continuity. */
export const knowledgeDocuments = pgTable(
  'knowledge_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: varchar('slug', { length: 120 }).notNull().unique(),
    titleEn: varchar('title_en', { length: 200 }).notNull(),
    titleTe: varchar('title_te', { length: 240 }),
    contentEn: text('content_en').notNull(),
    contentTe: text('content_te'),
    category: varchar('category', { length: 64 }).notNull(),
    sourceReference: varchar('source_reference', { length: 240 }).notNull(),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('pending_review'),
    isApprovedForAssistant: boolean('is_approved_for_assistant')
      .notNull()
      .default(false),
    embedding: vector('embedding', { dimensions: 768 }),
    lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('knowledge_docs_approved_idx').on(table.isApprovedForAssistant)],
);

export const mediaAssets = pgTable('media_assets', {
  id: uuid('id').defaultRandom().primaryKey(),
  assetKey: varchar('asset_key', { length: 80 }).notNull().unique(),
  category: varchar('category', { length: 64 }).notNull(),
  objectKey: varchar('object_key', { length: 255 }),
  altEn: varchar('alt_en', { length: 240 }).notNull(),
  altTe: varchar('alt_te', { length: 280 }).notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  ownershipAndLicense: text('ownership_and_license').notNull(),
  consentStatus: varchar('consent_status', { length: 32 }).notNull(),
  verificationStatus: verificationStatusEnum('verification_status')
    .notNull()
    .default('pending_review'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorUserId: uuid('actor_user_id').references(() => staffUsers.id, {
      onDelete: 'set null',
    }),
    actorRole: varchar('actor_role', { length: 40 }).notNull(),
    action: varchar('action', { length: 100 }).notNull(),
    resourceType: varchar('resource_type', { length: 64 }).notNull(),
    resourceId: varchar('resource_id', { length: 80 }),
    outcome: varchar('outcome', { length: 24 }).notNull(),
    redactedMetadata: jsonb('redacted_metadata')
      .$type<Record<string, string | number | boolean | null>>()
      .notNull(),
    ipHash: varchar('ip_hash', { length: 128 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('audit_logs_created_idx').on(table.createdAt)],
);

export const chatbotUsageLogs = pgTable('chatbot_usage_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionIdHash: varchar('session_id_hash', { length: 128 }).notNull(),
  locale: localeEnum('locale').notNull(),
  intent: varchar('intent', { length: 64 }).notNull(),
  resolutionMode: varchar('resolution_mode', { length: 32 }).notNull(),
  tokenCountEstimate: integer('token_count_estimate').notNull().default(0),
  latencyMs: integer('latency_ms').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
