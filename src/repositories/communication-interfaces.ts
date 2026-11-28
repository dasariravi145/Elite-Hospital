import type { NotificationOutboxEntity } from '@/domain/appointments/types';
import type {
  CanonicalHospitalEventName,
  CommunicationBudgetCounterEntity,
  CommunicationChannelType,
  CommunicationPurpose,
  CommunicationSuppressionEntity,
  CommunicationTemplateEntity,
  DeliveryAttemptEntity,
  DeliveryReceiptEntity,
  ExternalPatientChannel,
  NotificationLifecycleStatus,
  NotificationRecordEntity,
  ReminderJobStatus,
  ScheduledAppointmentReminderEntity,
  SuppressionReason,
  TemplateApprovalStatus,
} from '@/domain/communications/types';
import type { PaginationParams } from '@/repositories/interfaces';
import type { Locale } from '@/types/i18n';

export interface CommunicationRepository {
  // Outbox leasing & status progression
  claimPendingOutboxBatch(input: {
    readonly now: Date;
    readonly limit: number;
    readonly workerId: string;
    readonly leaseSeconds: number;
  }): Promise<ReadonlyArray<NotificationOutboxEntity>>;
  findOutboxById(outboxId: string): Promise<NotificationOutboxEntity | null>;
  markOutboxSent(outboxId: string, now: Date): Promise<void>;
  scheduleOutboxRetry(input: {
    readonly outboxId: string;
    readonly attemptCount: number;
    readonly nextRetryAt: Date;
    readonly sanitizedErrorCode: string;
    readonly now: Date;
  }): Promise<void>;
  markOutboxDeadLetter(input: {
    readonly outboxId: string;
    readonly attemptCount: number;
    readonly sanitizedErrorCode: string;
    readonly now: Date;
  }): Promise<void>;
  countOutboxByStatus(): Promise<Readonly<Record<string, number>>>;

  // Notification records
  findNotificationById(id: string): Promise<NotificationRecordEntity | null>;
  findNotificationByIdempotencyKey(
    idempotencyKey: string,
  ): Promise<NotificationRecordEntity | null>;
  findNotificationByProviderMessageId(
    providerName: string,
    providerMessageId: string,
  ): Promise<NotificationRecordEntity | null>;
  createNotificationRecord(input: {
    readonly outboxId: string | null;
    readonly idempotencyKey: string;
    readonly eventName: CanonicalHospitalEventName;
    readonly aggregateType: NotificationRecordEntity['aggregateType'];
    readonly aggregateId: string;
    readonly aggregateRevision: number | null;
    readonly patientId: string | null;
    readonly purpose: CommunicationPurpose;
    readonly channel: CommunicationChannelType;
    readonly locale: Locale;
    readonly recipientMasked: string;
    readonly templateKey: string | null;
    readonly templateVersion: number | null;
    readonly lifecycleStatus: NotificationLifecycleStatus;
    readonly maxAttempts: number;
    readonly estimatedCostInr: number;
    readonly correlationId: string;
    readonly scheduledFor: Date | null;
  }): Promise<{ readonly record: NotificationRecordEntity; readonly created: boolean }>;
  updateNotificationRecord(input: {
    readonly notificationRecordId: string;
    readonly patch: {
      readonly lifecycleStatus?: NotificationLifecycleStatus;
      readonly providerName?: string | null;
      readonly providerMessageId?: string | null;
      readonly attemptCount?: number;
      readonly nextRetryAt?: Date | null;
      readonly estimatedCostInr?: number;
      readonly actualCostInr?: number | null;
      readonly sanitizedErrorCode?: string | null;
      readonly lastAttemptAt?: Date | null;
      readonly deliveredAt?: Date | null;
      readonly channel?: CommunicationChannelType;
      readonly templateKey?: string | null;
      readonly templateVersion?: number | null;
    };
  }): Promise<NotificationRecordEntity>;
  listNotificationRecordsForAdmin(params: {
    readonly status?: NotificationLifecycleStatus;
    readonly channel?: CommunicationChannelType;
    readonly purpose?: CommunicationPurpose;
    readonly aggregateId?: string;
    readonly pagination: PaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<NotificationRecordEntity>;
    readonly totalCount: number;
  }>;
  countNotificationsByStatus(): Promise<Readonly<Record<string, number>>>;

  // Delivery attempts & receipts
  appendDeliveryAttempt(input: {
    readonly notificationRecordId: string;
    readonly attemptNumber: number;
    readonly channel: CommunicationChannelType;
    readonly providerName: string;
    readonly outcomeStatus: NotificationLifecycleStatus;
    readonly providerMessageId: string | null;
    readonly isTransientFailure: boolean;
    readonly httpStatusCode: number | null;
    readonly sanitizedErrorCode: string | null;
    readonly estimatedCostInr: number;
    readonly correlationId: string;
    readonly durationMs: number | null;
  }): Promise<DeliveryAttemptEntity>;
  listDeliveryAttemptsByNotification(
    notificationRecordId: string,
  ): Promise<ReadonlyArray<DeliveryAttemptEntity>>;
  recordDeliveryReceiptIdempotent(input: {
    readonly notificationRecordId: string | null;
    readonly providerName: string;
    readonly providerMessageId: string;
    readonly providerEventKey: string;
    readonly channel: ExternalPatientChannel;
    readonly reportedStatus: NotificationLifecycleStatus;
    readonly rawStatusLabel: string;
    readonly occurredAt: Date;
    readonly appliedToRecord: boolean;
    readonly ignoredReason: string | null;
    readonly correlationId: string;
  }): Promise<{ readonly receipt: DeliveryReceiptEntity; readonly alreadyProcessed: boolean }>;

  // Approved templates
  listTemplates(filter?: {
    readonly purpose?: CommunicationPurpose;
    readonly channel?: CommunicationChannelType;
    readonly locale?: Locale;
    readonly approvalStatus?: TemplateApprovalStatus;
  }): Promise<ReadonlyArray<CommunicationTemplateEntity>>;
  findTemplateById(id: string): Promise<CommunicationTemplateEntity | null>;
  findApprovedTemplate(input: {
    readonly purpose: CommunicationPurpose;
    readonly channel: CommunicationChannelType;
    readonly locale: Locale;
  }): Promise<CommunicationTemplateEntity | null>;
  upsertTemplate(input: {
    readonly templateKey: string;
    readonly purpose: CommunicationPurpose;
    readonly channel: CommunicationChannelType;
    readonly locale: Locale;
    readonly version: number;
    readonly approvalStatus: TemplateApprovalStatus;
    readonly externalTemplateName: string | null;
    readonly dltTemplateId: string | null;
    readonly subjectTemplate: string | null;
    readonly bodyTemplate: string;
    readonly allowedVariables: ReadonlyArray<string>;
    readonly approvedByStaffId: string | null;
    readonly approvedAt: Date | null;
  }): Promise<CommunicationTemplateEntity>;
  updateTemplateApprovalStatus(input: {
    readonly templateId: string;
    readonly approvalStatus: TemplateApprovalStatus;
    readonly staffId: string;
    readonly now: Date;
  }): Promise<CommunicationTemplateEntity>;

  // Scheduled reminders
  upsertScheduledReminder(input: {
    readonly appointmentId: string;
    readonly reminderKind: '24h' | '2h';
    readonly expectedAppointmentRevision: number;
    readonly scheduledFor: Date;
    readonly idempotencyKey: string;
    readonly correlationId: string;
  }): Promise<ScheduledAppointmentReminderEntity>;
  listDueScheduledReminders(
    now: Date,
    limit: number,
  ): Promise<ReadonlyArray<ScheduledAppointmentReminderEntity>>;
  claimScheduledReminder(
    reminderId: string,
    now: Date,
  ): Promise<ScheduledAppointmentReminderEntity | null>;
  markReminderOutcome(input: {
    readonly reminderId: string;
    readonly status: ReminderJobStatus;
    readonly notificationRecordId: string | null;
    readonly cancelledReason: string | null;
    readonly processedAt: Date;
  }): Promise<ScheduledAppointmentReminderEntity>;
  cancelPendingRemindersForAppointment(input: {
    readonly appointmentId: string;
    readonly reason: string;
    readonly now: Date;
  }): Promise<number>;
  listRemindersForAppointment(
    appointmentId: string,
  ): Promise<ReadonlyArray<ScheduledAppointmentReminderEntity>>;

  // Cost & budget tracking
  getBudgetCounter(
    periodScope: 'daily_ist' | 'monthly_ist',
    periodKey: string,
    channel: CommunicationChannelType | 'all',
  ): Promise<CommunicationBudgetCounterEntity | null>;
  reserveCommunicationBudget(input: {
    readonly dailyKey: string;
    readonly monthlyKey: string;
    readonly channel: CommunicationChannelType;
    readonly countDelta: number;
    readonly estimatedCostInr: number;
    readonly dailyLimit: number;
    readonly monthlyCostLimitInr: number;
    readonly now: Date;
  }): Promise<{
    readonly allowed: boolean;
    readonly reason?: 'daily_limit_reached' | 'monthly_cost_limit_reached';
    readonly dailyCount: number;
    readonly monthlyCostInr: number;
  }>;
  reconcileBudgetOutcome(input: {
    readonly dailyKey: string;
    readonly monthlyKey: string;
    readonly channel: CommunicationChannelType;
    readonly sentDelta: number;
    readonly failedDelta: number;
    readonly actualCostInr: number;
    readonly now: Date;
  }): Promise<void>;

  // Suppressions & replay protection
  isDestinationSuppressed(
    channel: ExternalPatientChannel,
    destinationHash: string,
  ): Promise<boolean>;
  upsertSuppression(input: {
    readonly channel: ExternalPatientChannel;
    readonly destinationHash: string;
    readonly destinationMasked: string;
    readonly reason: SuppressionReason;
    readonly active: boolean;
    readonly sourceEventKey: string | null;
    readonly now: Date;
  }): Promise<CommunicationSuppressionEntity>;
  listSuppressions(pagination: PaginationParams): Promise<ReadonlyArray<CommunicationSuppressionEntity>>;
  consumeWebhookNonce(
    nonceKey: string,
    source: string,
    expiresAt: Date,
    now: Date,
  ): Promise<boolean>;

  // Prompt 22 paginated administrative inspection helpers
  listOutboxEventsForAdmin(params: {
    readonly deliveryStatus?: NotificationOutboxEntity['deliveryStatus'];
    readonly eventType?: string;
    readonly pagination: PaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<NotificationOutboxEntity>;
    readonly totalCount: number;
  }>;
  listScheduledRemindersForAdmin(params: {
    readonly status?: ReminderJobStatus;
    readonly pagination: PaginationParams;
  }): Promise<{
    readonly items: ReadonlyArray<ScheduledAppointmentReminderEntity>;
    readonly totalCount: number;
  }>;
  listDeliveryReceiptsByNotification(
    notificationRecordId: string,
  ): Promise<ReadonlyArray<DeliveryReceiptEntity>>;
  listMonthlyBudgetCounters(
    monthlyKey: string,
  ): Promise<ReadonlyArray<CommunicationBudgetCounterEntity>>;
}
