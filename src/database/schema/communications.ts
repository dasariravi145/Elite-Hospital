import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type { CanonicalHospitalEventName } from '@/domain/communications/types';
import { staffAccounts } from './admin-auth';
import { appointments } from './appointments';
import {
  communicationChannelTypeEnum,
  communicationPurposeEnum,
  localeEnum,
  notificationLifecycleStatusEnum,
  reminderJobStatusEnum,
  suppressionReasonEnum,
  templateApprovalStatusEnum,
} from './enums';
import { notificationOutbox, patients } from './privacy-foundation';

/**
 * Approved versioned communication templates (EN/TE) governed strictly by hospital policy.
 * Routine notifications may only send messages rendered from an APPROVED template.
 */
export const communicationTemplates = pgTable(
  'communication_templates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    templateKey: varchar('template_key', { length: 100 }).notNull(),
    purpose: communicationPurposeEnum('purpose').notNull(),
    channel: communicationChannelTypeEnum('channel').notNull(),
    locale: localeEnum('locale').notNull(),
    version: integer('version').notNull().default(1),
    approvalStatus: templateApprovalStatusEnum('approval_status')
      .notNull()
      .default('DRAFT'),
    externalTemplateName: varchar('external_template_name', { length: 120 }),
    dltTemplateId: varchar('dlt_template_id', { length: 80 }),
    subjectTemplate: varchar('subject_template', { length: 240 }),
    bodyTemplate: text('body_template').notNull(),
    allowedVariables: jsonb('allowed_variables')
      .$type<string[]>()
      .notNull()
      .default([]),
    approvedByStaffId: uuid('approved_by_staff_id').references(() => staffAccounts.id, {
      onDelete: 'set null',
    }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('comm_templates_key_chan_loc_ver_uidx').on(
      table.templateKey,
      table.channel,
      table.locale,
      table.version,
    ),
    index('comm_templates_lookup_idx').on(
      table.purpose,
      table.channel,
      table.locale,
      table.approvalStatus,
    ),
    check('comm_templates_version_chk', sql`${table.version} >= 1`),
  ],
);

/**
 * Auditable record of each external or internal notification dispatch keyed idempotently
 * per event/aggregate/revision/channel/purpose. Stores masked destinations only.
 */
export const communicationNotificationRecords = pgTable(
  'communication_notification_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    outboxId: uuid('outbox_id').references(() => notificationOutbox.id, {
      onDelete: 'set null',
    }),
    idempotencyKey: varchar('idempotency_key', { length: 180 }).notNull(),
    eventName: varchar('event_name', { length: 80 })
      .$type<CanonicalHospitalEventName>()
      .notNull(),
    aggregateType: varchar('aggregate_type', { length: 48 })
      .$type<'appointment' | 'enquiry' | 'consultant' | 'communication_notification'>()
      .notNull(),
    aggregateId: uuid('aggregate_id').notNull(),
    aggregateRevision: integer('aggregate_revision'),
    patientId: uuid('patient_id').references(() => patients.id, {
      onDelete: 'set null',
    }),
    purpose: communicationPurposeEnum('purpose').notNull(),
    channel: communicationChannelTypeEnum('channel').notNull(),
    locale: localeEnum('locale').notNull().default('en'),
    recipientMasked: varchar('recipient_masked', { length: 160 }).notNull(),
    templateKey: varchar('template_key', { length: 100 }),
    templateVersion: integer('template_version'),
    lifecycleStatus: notificationLifecycleStatusEnum('lifecycle_status')
      .notNull()
      .default('PENDING'),
    providerName: varchar('provider_name', { length: 80 }),
    providerMessageId: varchar('provider_message_id', { length: 160 }),
    correlationId: varchar('correlation_id', { length: 80 }).notNull(),
    attemptCount: integer('attempt_count').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(3),
    nextRetryAt: timestamp('next_retry_at', { withTimezone: true }),
    estimatedCostInr: numeric('estimated_cost_inr', { precision: 10, scale: 4 })
      .notNull()
      .default('0'),
    actualCostInr: numeric('actual_cost_inr', { precision: 10, scale: 4 }),
    sanitizedErrorCode: varchar('sanitized_error_code', { length: 100 }),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true }),
    lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('comm_records_idempotency_uidx').on(table.idempotencyKey),
    index('comm_records_status_retry_idx').on(
      table.lifecycleStatus,
      table.nextRetryAt,
    ),
    index('comm_records_aggregate_idx').on(table.aggregateType, table.aggregateId),
    index('comm_records_provider_msg_idx').on(
      table.providerName,
      table.providerMessageId,
    ),
    index('comm_records_created_idx').on(table.createdAt),
    check('comm_records_attempt_chk', sql`${table.attemptCount} >= 0`),
    check('comm_records_max_attempts_chk', sql`${table.maxAttempts} >= 1`),
  ],
);

export const communicationDeliveryAttempts = pgTable(
  'communication_delivery_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    notificationRecordId: uuid('notification_record_id')
      .notNull()
      .references(() => communicationNotificationRecords.id, { onDelete: 'cascade' }),
    attemptNumber: integer('attempt_number').notNull(),
    channel: communicationChannelTypeEnum('channel').notNull(),
    providerName: varchar('provider_name', { length: 80 }).notNull(),
    outcomeStatus: notificationLifecycleStatusEnum('outcome_status').notNull(),
    providerMessageId: varchar('provider_message_id', { length: 160 }),
    isTransientFailure: boolean('is_transient_failure').notNull().default(false),
    httpStatusCode: integer('http_status_code'),
    sanitizedErrorCode: varchar('sanitized_error_code', { length: 100 }),
    estimatedCostInr: numeric('estimated_cost_inr', { precision: 10, scale: 4 })
      .notNull()
      .default('0'),
    correlationId: varchar('correlation_id', { length: 80 }).notNull(),
    durationMs: integer('duration_ms'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('comm_attempts_record_num_uidx').on(
      table.notificationRecordId,
      table.attemptNumber,
    ),
    index('comm_attempts_created_idx').on(table.createdAt),
  ],
);

export const communicationDeliveryReceipts = pgTable(
  'communication_delivery_receipts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    notificationRecordId: uuid('notification_record_id').references(
      () => communicationNotificationRecords.id,
      { onDelete: 'set null' },
    ),
    providerName: varchar('provider_name', { length: 80 }).notNull(),
    providerMessageId: varchar('provider_message_id', { length: 160 }).notNull(),
    providerEventKey: varchar('provider_event_key', { length: 180 }).notNull(),
    channel: varchar('channel', { length: 24 })
      .$type<'whatsapp' | 'email' | 'sms'>()
      .notNull(),
    reportedStatus: notificationLifecycleStatusEnum('reported_status').notNull(),
    rawStatusLabel: varchar('raw_status_label', { length: 80 }).notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    appliedToRecord: boolean('applied_to_record').notNull().default(false),
    ignoredReason: varchar('ignored_reason', { length: 100 }),
    correlationId: varchar('correlation_id', { length: 80 }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('comm_receipts_provider_event_uidx').on(
      table.providerName,
      table.providerEventKey,
    ),
    index('comm_receipts_provider_msg_idx').on(
      table.providerName,
      table.providerMessageId,
    ),
  ],
);

export const scheduledAppointmentReminders = pgTable(
  'scheduled_appointment_reminders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    appointmentId: uuid('appointment_id')
      .notNull()
      .references(() => appointments.id, { onDelete: 'restrict' }),
    reminderKind: varchar('reminder_kind', { length: 16 })
      .$type<'24h' | '2h'>()
      .notNull(),
    expectedAppointmentRevision: integer('expected_appointment_revision').notNull(),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true }).notNull(),
    timezone: varchar('timezone', { length: 32 })
      .$type<'Asia/Kolkata'>()
      .notNull()
      .default('Asia/Kolkata'),
    status: reminderJobStatusEnum('status').notNull().default('SCHEDULED'),
    idempotencyKey: varchar('idempotency_key', { length: 180 }).notNull(),
    notificationRecordId: uuid('notification_record_id').references(
      () => communicationNotificationRecords.id,
      { onDelete: 'set null' },
    ),
    correlationId: varchar('correlation_id', { length: 80 }).notNull(),
    cancelledReason: varchar('cancelled_reason', { length: 120 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('sched_reminders_idempotency_uidx').on(table.idempotencyKey),
    index('sched_reminders_due_idx').on(table.status, table.scheduledFor),
    index('sched_reminders_appt_idx').on(table.appointmentId, table.status),
  ],
);

export const communicationBudgetCounters = pgTable(
  'communication_budget_counters',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    periodScope: varchar('period_scope', { length: 24 })
      .$type<'daily_ist' | 'monthly_ist'>()
      .notNull(),
    periodKey: varchar('period_key', { length: 16 }).notNull(),
    channel: varchar('channel', { length: 24 })
      .$type<'whatsapp' | 'email' | 'sms' | 'internal_staff' | 'all'>()
      .notNull(),
    reservedCount: integer('reserved_count').notNull().default(0),
    sentCount: integer('sent_count').notNull().default(0),
    failedCount: integer('failed_count').notNull().default(0),
    reservedCostInr: numeric('reserved_cost_inr', { precision: 12, scale: 4 })
      .notNull()
      .default('0'),
    actualCostInr: numeric('actual_cost_inr', { precision: 12, scale: 4 })
      .notNull()
      .default('0'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('comm_budget_scope_key_chan_uidx').on(
      table.periodScope,
      table.periodKey,
      table.channel,
    ),
    check('comm_budget_reserved_cnt_chk', sql`${table.reservedCount} >= 0`),
    check('comm_budget_sent_cnt_chk', sql`${table.sentCount} >= 0`),
    check('comm_budget_failed_cnt_chk', sql`${table.failedCount} >= 0`),
  ],
);

export const communicationSuppressions = pgTable(
  'communication_suppressions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    channel: varchar('channel', { length: 24 })
      .$type<'whatsapp' | 'email' | 'sms'>()
      .notNull(),
    destinationHash: varchar('destination_hash', { length: 128 }).notNull(),
    destinationMasked: varchar('destination_masked', { length: 160 }).notNull(),
    reason: suppressionReasonEnum('reason').notNull(),
    active: boolean('active').notNull().default(true),
    sourceEventKey: varchar('source_event_key', { length: 180 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    liftedAt: timestamp('lifted_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('comm_suppressions_chan_hash_uidx').on(
      table.channel,
      table.destinationHash,
    ),
    index('comm_suppressions_active_idx').on(table.channel, table.active),
  ],
);

export const communicationWebhookNonces = pgTable(
  'communication_webhook_nonces',
  {
    nonceKey: varchar('nonce_key', { length: 180 }).primaryKey(),
    source: varchar('source', { length: 48 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('comm_webhook_nonces_exp_idx').on(table.expiresAt)],
);
