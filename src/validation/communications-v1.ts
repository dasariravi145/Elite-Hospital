import { z } from 'zod';
import {
  CANONICAL_HOSPITAL_EVENT_NAMES,
  NOTIFICATION_LIFECYCLE_STATUSES,
  SUPPRESSION_REASONS,
  TEMPLATE_APPROVAL_STATUSES,
} from '@/domain/communications/types';

export const outboxDispatchRequestSchema = z
  .object({
    batchSize: z.number().int().min(1).max(50).optional(),
    workerId: z.string().trim().min(3).max(80).optional(),
  })
  .strict();

export const reminderProcessRequestSchema = z
  .object({
    limit: z.number().int().min(1).max(100).optional(),
  })
  .strict();

export const executeNotificationEnvelopeSchema = z
  .object({
    eventId: z.string().uuid(),
    eventName: z.enum(CANONICAL_HOSPITAL_EVENT_NAMES),
    eventVersion: z.number().int().min(1).max(100),
    occurredAt: z.string().min(10).max(64),
    correlationId: z.string().trim().min(8).max(80),
    aggregateType: z.enum([
      'appointment',
      'enquiry',
      'consultant',
      'communication_notification',
    ]),
    aggregateId: z.string().uuid(),
    idempotencyKey: z.string().trim().min(4).max(180),
    languagePreference: z.enum(['en', 'te']).default('en'),
    referenceData: z
      .object({
        appointmentReferenceCode: z.string().max(40).optional(),
        enquiryReferenceCode: z.string().max(40).optional(),
        expectedAppointmentRevision: z.number().int().min(1).optional(),
        appointmentStatus: z.string().max(40).optional(),
        reminderType: z.enum(['24h', '2h']).optional(),
        failedOutboxId: z.string().uuid().optional(),
        staffAlertScope: z.enum(['reception', 'admin']).optional(),
      })
      .passthrough()
      .default({}),
  })
  .strict();

export const internalDeliveryCallbackSchema = z
  .object({
    providerName: z.string().trim().min(2).max(80),
    providerMessageId: z.string().trim().min(2).max(160),
    providerEventKey: z.string().trim().min(2).max(180),
    channel: z.enum(['whatsapp', 'email', 'sms']),
    reportedStatus: z.enum(NOTIFICATION_LIFECYCLE_STATUSES),
    rawStatusLabel: z.string().trim().min(1).max(80),
    occurredAtIso: z.string().min(10).max(64),
    suppressionDestination: z.string().trim().max(255).nullable().optional(),
    suppressionReason: z.enum(SUPPRESSION_REASONS).nullable().optional(),
  })
  .strict();

export const whatsAppWebhookPayloadSchema = z
  .object({
    object: z.string().optional(),
    entry: z
      .array(
        z
          .object({
            id: z.string().optional(),
            changes: z
              .array(
                z
                  .object({
                    field: z.string().optional(),
                    value: z
                      .object({
                        statuses: z
                          .array(
                            z
                              .object({
                                id: z.string().min(1).max(160),
                                status: z.string().min(1).max(40),
                                timestamp: z.string().min(1).max(32),
                                recipient_id: z.string().max(40).optional(),
                              })
                              .passthrough(),
                          )
                          .optional(),
                        messages: z
                          .array(
                            z
                              .object({
                                id: z.string().min(1).max(160),
                                from: z.string().min(6).max(40),
                                timestamp: z.string().min(1).max(32),
                                text: z
                                  .object({
                                    body: z.string().max(200),
                                  })
                                  .optional(),
                              })
                              .passthrough(),
                          )
                          .optional(),
                      })
                      .passthrough(),
                  })
                  .passthrough(),
              )
              .optional(),
          })
          .passthrough(),
      )
      .default([]),
  })
  .passthrough();

export const resendWebhookPayloadSchema = z
  .object({
    type: z.enum([
      'email.sent',
      'email.delivered',
      'email.delivery_delayed',
      'email.complained',
      'email.bounced',
    ]),
    created_at: z.string().min(10).max(64),
    data: z
      .object({
        email_id: z.string().min(1).max(160),
        to: z.array(z.string().max(254)).max(20).optional(),
      })
      .passthrough(),
  })
  .passthrough();

export const smsWebhookCallbackSchema = z
  .object({
    messageId: z.string().trim().min(1).max(160),
    eventKey: z.string().trim().min(1).max(180),
    status: z.enum(['accepted', 'delivered', 'failed', 'undeliverable', 'opt_out']),
    occurredAt: z.string().min(10).max(64),
    destination: z.string().trim().max(40).optional(),
    reasonCode: z.string().trim().max(80).optional(),
  })
  .strict();

export const adminNotificationRetrySchema = z
  .object({
    notificationRecordId: z.string().uuid(),
  })
  .strict();

export const adminTemplateStatusUpdateSchema = z
  .object({
    templateId: z.string().uuid(),
    approvalStatus: z.enum(TEMPLATE_APPROVAL_STATUSES),
  })
  .strict();
