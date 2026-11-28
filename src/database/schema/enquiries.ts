import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  actorTypeEnum,
  enquiryCategoryEnum,
  enquiryResponseChannelEnum,
  enquiryResponseDeliveryStatusEnum,
  enquiryStatusEnum,
  localeEnum,
} from './enums';
import { staffAccounts } from './admin-auth';
import { privacyAcknowledgements } from './privacy-foundation';

export const enquiries = pgTable(
  'enquiries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    referenceCode: varchar('reference_code', { length: 24 }).notNull().unique(),
    contactName: varchar('contact_name', { length: 120 }).notNull(),
    phoneE164: varchar('phone_e164', { length: 20 }).notNull(),
    email: varchar('email', { length: 160 }),
    category: enquiryCategoryEnum('category').notNull(),
    /** Limited non-medical enquiry message; excluded from telemetry logs and outbox payloads. */
    messageBody: varchar('message_body', { length: 400 }),
    preferredLanguage: localeEnum('preferred_language').notNull().default('en'),
    privacyAcknowledgementId: uuid('privacy_acknowledgement_id')
      .notNull()
      .references(() => privacyAcknowledgements.id, { onDelete: 'restrict' }),
    status: enquiryStatusEnum('status').notNull().default('RECEIVED'),
    assignedStaffId: uuid('assigned_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    retentionExpiresAt: timestamp('retention_expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    index('enquiries_status_created_idx').on(table.status, table.createdAt),
    check('enquiries_version_chk', sql`${table.version} >= 1`),
  ],
);

export const enquiryStatusHistory = pgTable(
  'enquiry_status_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    enquiryId: uuid('enquiry_id')
      .notNull()
      .references(() => enquiries.id, { onDelete: 'restrict' }),
    previousStatus: enquiryStatusEnum('previous_status'),
    newStatus: enquiryStatusEnum('new_status').notNull(),
    actorType: actorTypeEnum('actor_type').notNull(),
    actorId: uuid('actor_id'),
    reasonCode: text('reason_code'),
    correlationId: varchar('correlation_id', { length: 80 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('enquiry_history_enquiry_idx').on(table.enquiryId, table.createdAt)],
);

export const enquiryResponses = pgTable(
  'enquiry_responses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    enquiryId: uuid('enquiry_id')
      .notNull()
      .references(() => enquiries.id, { onDelete: 'restrict' }),
    responseChannel: enquiryResponseChannelEnum('response_channel').notNull(),
    responseSummary: varchar('response_summary', { length: 400 }).notNull(),
    deliveryStatus: enquiryResponseDeliveryStatusEnum('delivery_status')
      .notNull()
      .default('RECORDED'),
    recordedByStaffId: uuid('recorded_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('enquiry_responses_enquiry_created_idx').on(table.enquiryId, table.createdAt),
  ],
);
