import type { NotificationOutboxEntity } from '@/domain/appointments/types';
import type {
  CommunicationBudgetCounterEntity,
  CommunicationChannelType,
  CommunicationSuppressionEntity,
  CommunicationTemplateEntity,
  DeliveryAttemptEntity,
  DeliveryReceiptEntity,
  NotificationRecordEntity,
  ScheduledAppointmentReminderEntity,
} from '@/domain/communications/types';
import { DomainError } from '@/domain/errors';
import type { CommunicationRepository } from '@/repositories/communication-interfaces';
import { buildSeedCommunicationTemplates } from '@/services/communications/approved-template-catalog';

export interface InMemoryCommunicationDbState {
  templates: CommunicationTemplateEntity[];
  notificationRecords: NotificationRecordEntity[];
  deliveryAttempts: DeliveryAttemptEntity[];
  deliveryReceipts: DeliveryReceiptEntity[];
  scheduledReminders: ScheduledAppointmentReminderEntity[];
  budgetCounters: CommunicationBudgetCounterEntity[];
  suppressions: CommunicationSuppressionEntity[];
  webhookNonces: Array<{
    readonly nonceKey: string;
    readonly source: string;
    readonly expiresAt: Date;
  }>;
}

export function createDefaultInMemoryCommunicationState(): InMemoryCommunicationDbState {
  return {
    templates: buildSeedCommunicationTemplates(),
    notificationRecords: [],
    deliveryAttempts: [],
    deliveryReceipts: [],
    scheduledReminders: [],
    budgetCounters: [],
    suppressions: [],
    webhookNonces: [],
  };
}

export function buildInMemoryCommunicationRepository(
  state: InMemoryCommunicationDbState,
  outbox: NotificationOutboxEntity[],
  nextId: () => string,
): CommunicationRepository {
  const ensureBudgetCounter = (
    periodScope: 'daily_ist' | 'monthly_ist',
    periodKey: string,
    channel: CommunicationChannelType | 'all',
    now: Date,
  ): CommunicationBudgetCounterEntity => {
    const existing = state.budgetCounters.find(
      (c) =>
        c.periodScope === periodScope &&
        c.periodKey === periodKey &&
        c.channel === channel,
    );
    if (existing) {
      return existing;
    }
    const created: CommunicationBudgetCounterEntity = {
      id: nextId(),
      periodScope,
      periodKey,
      channel,
      reservedCount: 0,
      sentCount: 0,
      failedCount: 0,
      reservedCostInr: 0,
      actualCostInr: 0,
      updatedAt: now,
    };
    state.budgetCounters.push(created);
    return created;
  };

  const updateBudgetRow = (
    row: CommunicationBudgetCounterEntity,
    patch: Partial<CommunicationBudgetCounterEntity>,
  ): CommunicationBudgetCounterEntity => {
    const idx = state.budgetCounters.findIndex((c) => c.id === row.id);
    const updated = { ...row, ...patch };
    if (idx >= 0) {
      state.budgetCounters[idx] = updated;
    }
    return updated;
  };

  return {
    async claimPendingOutboxBatch(input) {
      const due = outbox
        .filter((row) => {
          if (row.deliveryStatus === 'PENDING') {
            return true;
          }
          if (row.deliveryStatus === 'FAILED') {
            return !row.nextRetryAt || row.nextRetryAt.getTime() <= input.now.getTime();
          }
          if (row.deliveryStatus === 'PROCESSING') {
            return (
              Boolean(row.leaseExpiresAt) &&
              row.leaseExpiresAt!.getTime() <= input.now.getTime()
            );
          }
          return false;
        })
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .slice(0, Math.max(1, input.limit));

      const leaseExpiresAt = new Date(
        input.now.getTime() + Math.max(5, input.leaseSeconds) * 1000,
      );

      return due.map((row) => {
        const idx = outbox.findIndex((o) => o.id === row.id);
        const claimed: NotificationOutboxEntity = {
          ...row,
          deliveryStatus: 'PROCESSING',
          leaseOwner: input.workerId,
          leaseExpiresAt,
          processedAt: input.now,
        };
        if (idx >= 0) {
          outbox[idx] = claimed;
        }
        return claimed;
      });
    },

    async findOutboxById(outboxId) {
      return outbox.find((o) => o.id === outboxId) ?? null;
    },

    async markOutboxSent(outboxId, now) {
      const idx = outbox.findIndex((o) => o.id === outboxId);
      if (idx >= 0 && outbox[idx]) {
        outbox[idx] = {
          ...outbox[idx],
          deliveryStatus: 'SENT',
          leaseOwner: null,
          leaseExpiresAt: null,
          processedAt: now,
          sanitizedErrorCode: null,
        };
      }
    },

    async scheduleOutboxRetry(input) {
      const idx = outbox.findIndex((o) => o.id === input.outboxId);
      if (idx >= 0 && outbox[idx]) {
        outbox[idx] = {
          ...outbox[idx],
          deliveryStatus: 'FAILED',
          attemptCount: input.attemptCount,
          nextRetryAt: input.nextRetryAt,
          sanitizedErrorCode: input.sanitizedErrorCode.slice(0, 64),
          leaseOwner: null,
          leaseExpiresAt: null,
          processedAt: input.now,
        };
      }
    },

    async markOutboxDeadLetter(input) {
      const idx = outbox.findIndex((o) => o.id === input.outboxId);
      if (idx >= 0 && outbox[idx]) {
        outbox[idx] = {
          ...outbox[idx],
          deliveryStatus: 'DEAD_LETTER',
          attemptCount: input.attemptCount,
          nextRetryAt: null,
          sanitizedErrorCode: input.sanitizedErrorCode.slice(0, 64),
          leaseOwner: null,
          leaseExpiresAt: null,
          processedAt: input.now,
        };
      }
    },

    async countOutboxByStatus() {
      const out: Record<string, number> = {};
      for (const row of outbox) {
        out[row.deliveryStatus] = (out[row.deliveryStatus] ?? 0) + 1;
      }
      return out;
    },

    async findNotificationById(id) {
      return state.notificationRecords.find((r) => r.id === id) ?? null;
    },

    async findNotificationByIdempotencyKey(idempotencyKey) {
      return (
        state.notificationRecords.find((r) => r.idempotencyKey === idempotencyKey) ??
        null
      );
    },

    async findNotificationByProviderMessageId(providerName, providerMessageId) {
      return (
        state.notificationRecords.find(
          (r) =>
            r.providerName === providerName && r.providerMessageId === providerMessageId,
        ) ?? null
      );
    },

    async createNotificationRecord(input) {
      const existing = state.notificationRecords.find(
        (r) => r.idempotencyKey === input.idempotencyKey,
      );
      if (existing) {
        return { record: existing, created: false };
      }

      const now = new Date();
      const created: NotificationRecordEntity = {
        id: nextId(),
        outboxId: input.outboxId,
        idempotencyKey: input.idempotencyKey,
        eventName: input.eventName,
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        aggregateRevision: input.aggregateRevision,
        patientId: input.patientId,
        purpose: input.purpose,
        channel: input.channel,
        locale: input.locale,
        recipientMasked: input.recipientMasked,
        templateKey: input.templateKey,
        templateVersion: input.templateVersion,
        lifecycleStatus: input.lifecycleStatus,
        providerName: null,
        providerMessageId: null,
        correlationId: input.correlationId,
        attemptCount: 0,
        maxAttempts: Math.max(1, input.maxAttempts),
        nextRetryAt: null,
        estimatedCostInr: input.estimatedCostInr,
        actualCostInr: null,
        sanitizedErrorCode: null,
        scheduledFor: input.scheduledFor,
        lastAttemptAt: null,
        deliveredAt: null,
        createdAt: now,
        updatedAt: now,
      };
      state.notificationRecords.push(created);
      return { record: created, created: true };
    },

    async updateNotificationRecord(input) {
      const idx = state.notificationRecords.findIndex(
        (r) => r.id === input.notificationRecordId,
      );
      if (idx < 0) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Notification record not found for update.',
        });
      }
      const current = state.notificationRecords[idx]!;
      const updated: NotificationRecordEntity = {
        ...current,
        ...input.patch,
        updatedAt: new Date(),
      };
      state.notificationRecords[idx] = updated;
      return updated;
    },

    async listNotificationRecordsForAdmin(params) {
      const filtered = state.notificationRecords
        .filter((r) => {
          if (params.status && r.lifecycleStatus !== params.status) return false;
          if (params.channel && r.channel !== params.channel) return false;
          if (params.purpose && r.purpose !== params.purpose) return false;
          if (params.aggregateId && r.aggregateId !== params.aggregateId) return false;
          return true;
        })
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      return {
        items: filtered.slice(
          params.pagination.offset,
          params.pagination.offset + params.pagination.limit,
        ),
        totalCount: filtered.length,
      };
    },

    async countNotificationsByStatus() {
      const out: Record<string, number> = {};
      for (const r of state.notificationRecords) {
        out[r.lifecycleStatus] = (out[r.lifecycleStatus] ?? 0) + 1;
      }
      return out;
    },

    async appendDeliveryAttempt(input) {
      const created: DeliveryAttemptEntity = {
        id: nextId(),
        notificationRecordId: input.notificationRecordId,
        attemptNumber: input.attemptNumber,
        channel: input.channel,
        providerName: input.providerName,
        outcomeStatus: input.outcomeStatus,
        providerMessageId: input.providerMessageId,
        isTransientFailure: input.isTransientFailure,
        httpStatusCode: input.httpStatusCode,
        sanitizedErrorCode: input.sanitizedErrorCode,
        estimatedCostInr: input.estimatedCostInr,
        correlationId: input.correlationId,
        durationMs: input.durationMs,
        createdAt: new Date(),
      };
      state.deliveryAttempts.push(created);
      return created;
    },

    async listDeliveryAttemptsByNotification(notificationRecordId) {
      return state.deliveryAttempts
        .filter((a) => a.notificationRecordId === notificationRecordId)
        .sort((a, b) => a.attemptNumber - b.attemptNumber);
    },

    async recordDeliveryReceiptIdempotent(input) {
      const existing = state.deliveryReceipts.find(
        (r) =>
          r.providerName === input.providerName &&
          r.providerEventKey === input.providerEventKey,
      );
      if (existing) {
        return { receipt: existing, alreadyProcessed: true };
      }

      const created: DeliveryReceiptEntity = {
        id: nextId(),
        notificationRecordId: input.notificationRecordId,
        providerName: input.providerName,
        providerMessageId: input.providerMessageId,
        providerEventKey: input.providerEventKey,
        channel: input.channel,
        reportedStatus: input.reportedStatus,
        rawStatusLabel: input.rawStatusLabel,
        occurredAt: input.occurredAt,
        appliedToRecord: input.appliedToRecord,
        ignoredReason: input.ignoredReason,
        correlationId: input.correlationId,
        receivedAt: new Date(),
      };
      state.deliveryReceipts.push(created);
      return { receipt: created, alreadyProcessed: false };
    },

    async listTemplates(filter) {
      return state.templates
        .filter((t) => {
          if (filter?.purpose && t.purpose !== filter.purpose) return false;
          if (filter?.channel && t.channel !== filter.channel) return false;
          if (filter?.locale && t.locale !== filter.locale) return false;
          if (filter?.approvalStatus && t.approvalStatus !== filter.approvalStatus) {
            return false;
          }
          return true;
        })
        .sort((a, b) =>
          a.templateKey === b.templateKey
            ? b.version - a.version
            : a.templateKey.localeCompare(b.templateKey),
        );
    },

    async findTemplateById(id) {
      return state.templates.find((t) => t.id === id) ?? null;
    },

    async findApprovedTemplate(input) {
      const matches = state.templates
        .filter(
          (t) =>
            t.purpose === input.purpose &&
            t.channel === input.channel &&
            t.locale === input.locale &&
            t.approvalStatus === 'APPROVED',
        )
        .sort((a, b) => b.version - a.version);
      return matches[0] ?? null;
    },

    async upsertTemplate(input) {
      const idx = state.templates.findIndex(
        (t) =>
          t.templateKey === input.templateKey &&
          t.channel === input.channel &&
          t.locale === input.locale &&
          t.version === input.version,
      );
      const now = new Date();
      if (idx >= 0) {
        const updated: CommunicationTemplateEntity = {
          ...state.templates[idx]!,
          purpose: input.purpose,
          approvalStatus: input.approvalStatus,
          externalTemplateName: input.externalTemplateName,
          dltTemplateId: input.dltTemplateId,
          subjectTemplate: input.subjectTemplate,
          bodyTemplate: input.bodyTemplate,
          allowedVariables: [...input.allowedVariables],
          approvedByStaffId: input.approvedByStaffId,
          approvedAt: input.approvedAt,
          updatedAt: now,
        };
        state.templates[idx] = updated;
        return updated;
      }

      const created: CommunicationTemplateEntity = {
        id: nextId(),
        templateKey: input.templateKey,
        purpose: input.purpose,
        channel: input.channel,
        locale: input.locale,
        version: input.version,
        approvalStatus: input.approvalStatus,
        externalTemplateName: input.externalTemplateName,
        dltTemplateId: input.dltTemplateId,
        subjectTemplate: input.subjectTemplate,
        bodyTemplate: input.bodyTemplate,
        allowedVariables: [...input.allowedVariables],
        approvedByStaffId: input.approvedByStaffId,
        approvedAt: input.approvedAt,
        createdAt: now,
        updatedAt: now,
      };
      state.templates.push(created);
      return created;
    },

    async updateTemplateApprovalStatus(input) {
      const idx = state.templates.findIndex((t) => t.id === input.templateId);
      if (idx < 0) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Communication template not found.',
        });
      }
      const current = state.templates[idx]!;
      const updated: CommunicationTemplateEntity = {
        ...current,
        approvalStatus: input.approvalStatus,
        approvedByStaffId:
          input.approvalStatus === 'APPROVED' ? input.staffId : current.approvedByStaffId,
        approvedAt:
          input.approvalStatus === 'APPROVED' ? input.now : current.approvedAt,
        updatedAt: input.now,
      };
      state.templates[idx] = updated;
      return updated;
    },

    async upsertScheduledReminder(input) {
      const existing = state.scheduledReminders.find(
        (r) => r.idempotencyKey === input.idempotencyKey,
      );
      if (existing) {
        return existing;
      }
      const now = new Date();
      const created: ScheduledAppointmentReminderEntity = {
        id: nextId(),
        appointmentId: input.appointmentId,
        reminderKind: input.reminderKind,
        expectedAppointmentRevision: input.expectedAppointmentRevision,
        scheduledFor: input.scheduledFor,
        timezone: 'Asia/Kolkata',
        status: 'SCHEDULED',
        idempotencyKey: input.idempotencyKey,
        notificationRecordId: null,
        correlationId: input.correlationId,
        cancelledReason: null,
        createdAt: now,
        updatedAt: now,
        processedAt: null,
      };
      state.scheduledReminders.push(created);
      return created;
    },

    async listDueScheduledReminders(now, limit) {
      return state.scheduledReminders
        .filter(
          (r) =>
            r.status === 'SCHEDULED' && r.scheduledFor.getTime() <= now.getTime(),
        )
        .sort((a, b) => a.scheduledFor.getTime() - b.scheduledFor.getTime())
        .slice(0, Math.max(1, limit));
    },

    async claimScheduledReminder(reminderId, now) {
      const idx = state.scheduledReminders.findIndex(
        (r) => r.id === reminderId && r.status === 'SCHEDULED',
      );
      if (idx < 0) {
        return null;
      }
      const updated: ScheduledAppointmentReminderEntity = {
        ...state.scheduledReminders[idx]!,
        status: 'PROCESSING',
        updatedAt: now,
      };
      state.scheduledReminders[idx] = updated;
      return updated;
    },

    async markReminderOutcome(input) {
      const idx = state.scheduledReminders.findIndex(
        (r) => r.id === input.reminderId,
      );
      if (idx < 0) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          internalMessage: 'Scheduled reminder not found.',
        });
      }
      const updated: ScheduledAppointmentReminderEntity = {
        ...state.scheduledReminders[idx]!,
        status: input.status,
        notificationRecordId: input.notificationRecordId,
        cancelledReason: input.cancelledReason,
        processedAt: input.processedAt,
        updatedAt: input.processedAt,
      };
      state.scheduledReminders[idx] = updated;
      return updated;
    },

    async cancelPendingRemindersForAppointment(input) {
      let count = 0;
      state.scheduledReminders = state.scheduledReminders.map((r) => {
        if (
          r.appointmentId === input.appointmentId &&
          (r.status === 'SCHEDULED' || r.status === 'PROCESSING')
        ) {
          count += 1;
          return {
            ...r,
            status: 'CANCELLED',
            cancelledReason: input.reason.slice(0, 120),
            processedAt: input.now,
            updatedAt: input.now,
          };
        }
        return r;
      });
      return count;
    },

    async listRemindersForAppointment(appointmentId) {
      return state.scheduledReminders
        .filter((r) => r.appointmentId === appointmentId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },

    async getBudgetCounter(periodScope, periodKey, channel) {
      return (
        state.budgetCounters.find(
          (c) =>
            c.periodScope === periodScope &&
            c.periodKey === periodKey &&
            c.channel === channel,
        ) ?? null
      );
    },

    async reserveCommunicationBudget(input) {
      const dailyAll = ensureBudgetCounter('daily_ist', input.dailyKey, 'all', input.now);
      const monthlyAll = ensureBudgetCounter(
        'monthly_ist',
        input.monthlyKey,
        'all',
        input.now,
      );

      const safeDelta = Math.max(0, Math.trunc(input.countDelta));
      const safeCost = Math.max(0, input.estimatedCostInr);

      if (dailyAll.reservedCount + safeDelta > Math.max(0, Math.trunc(input.dailyLimit))) {
        return {
          allowed: false,
          reason: 'daily_limit_reached',
          dailyCount: dailyAll.reservedCount,
          monthlyCostInr: monthlyAll.reservedCostInr,
        };
      }

      if (monthlyAll.reservedCostInr + safeCost > Math.max(0, input.monthlyCostLimitInr)) {
        return {
          allowed: false,
          reason: 'monthly_cost_limit_reached',
          dailyCount: dailyAll.reservedCount,
          monthlyCostInr: monthlyAll.reservedCostInr,
        };
      }

      const updatedDaily = updateBudgetRow(dailyAll, {
        reservedCount: dailyAll.reservedCount + safeDelta,
        reservedCostInr: dailyAll.reservedCostInr + safeCost,
        updatedAt: input.now,
      });
      const updatedMonthly = updateBudgetRow(monthlyAll, {
        reservedCount: monthlyAll.reservedCount + safeDelta,
        reservedCostInr: monthlyAll.reservedCostInr + safeCost,
        updatedAt: input.now,
      });

      const dailyChan = ensureBudgetCounter(
        'daily_ist',
        input.dailyKey,
        input.channel,
        input.now,
      );
      updateBudgetRow(dailyChan, {
        reservedCount: dailyChan.reservedCount + safeDelta,
        reservedCostInr: dailyChan.reservedCostInr + safeCost,
        updatedAt: input.now,
      });

      const monthlyChan = ensureBudgetCounter(
        'monthly_ist',
        input.monthlyKey,
        input.channel,
        input.now,
      );
      updateBudgetRow(monthlyChan, {
        reservedCount: monthlyChan.reservedCount + safeDelta,
        reservedCostInr: monthlyChan.reservedCostInr + safeCost,
        updatedAt: input.now,
      });

      return {
        allowed: true,
        dailyCount: updatedDaily.reservedCount,
        monthlyCostInr: updatedMonthly.reservedCostInr,
      };
    },

    async reconcileBudgetOutcome(input) {
      const safeSent = Math.max(0, Math.trunc(input.sentDelta));
      const safeFailed = Math.max(0, Math.trunc(input.failedDelta));
      const safeActual = Math.max(0, input.actualCostInr);

      const targets: ReadonlyArray<{
        readonly scope: 'daily_ist' | 'monthly_ist';
        readonly key: string;
        readonly chan: CommunicationChannelType | 'all';
      }> = [
        { scope: 'daily_ist', key: input.dailyKey, chan: 'all' },
        { scope: 'monthly_ist', key: input.monthlyKey, chan: 'all' },
        { scope: 'daily_ist', key: input.dailyKey, chan: input.channel },
        { scope: 'monthly_ist', key: input.monthlyKey, chan: input.channel },
      ];

      for (const target of targets) {
        const row = ensureBudgetCounter(
          target.scope,
          target.key,
          target.chan,
          input.now,
        );
        updateBudgetRow(row, {
          sentCount: row.sentCount + safeSent,
          failedCount: row.failedCount + safeFailed,
          actualCostInr: row.actualCostInr + safeActual,
          updatedAt: input.now,
        });
      }
    },

    async isDestinationSuppressed(channel, destinationHash) {
      return state.suppressions.some(
        (s) =>
          s.channel === channel && s.destinationHash === destinationHash && s.active,
      );
    },

    async upsertSuppression(input) {
      const idx = state.suppressions.findIndex(
        (s) =>
          s.channel === input.channel && s.destinationHash === input.destinationHash,
      );
      if (idx >= 0) {
        const updated: CommunicationSuppressionEntity = {
          ...state.suppressions[idx]!,
          reason: input.reason,
          active: input.active,
          sourceEventKey: input.sourceEventKey,
          updatedAt: input.now,
          liftedAt: input.active ? null : input.now,
        };
        state.suppressions[idx] = updated;
        return updated;
      }

      const created: CommunicationSuppressionEntity = {
        id: nextId(),
        channel: input.channel,
        destinationHash: input.destinationHash,
        destinationMasked: input.destinationMasked,
        reason: input.reason,
        active: input.active,
        sourceEventKey: input.sourceEventKey,
        createdAt: input.now,
        updatedAt: input.now,
        liftedAt: input.active ? null : input.now,
      };
      state.suppressions.push(created);
      return created;
    },

    async listSuppressions(pagination) {
      return [...state.suppressions]
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(pagination.offset, pagination.offset + pagination.limit);
    },

    async consumeWebhookNonce(nonceKey, source, expiresAt, now) {
      state.webhookNonces = state.webhookNonces.filter(
        (n) => n.expiresAt.getTime() >= now.getTime(),
      );
      if (state.webhookNonces.some((n) => n.nonceKey === nonceKey)) {
        return false;
      }
      state.webhookNonces.push({ nonceKey, source, expiresAt });
      return true;
    },

    async listOutboxEventsForAdmin(params) {
      const filtered = outbox
        .filter((o) => {
          if (params.deliveryStatus && o.deliveryStatus !== params.deliveryStatus) {
            return false;
          }
          if (params.eventType && o.eventType !== params.eventType) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      return {
        items: filtered.slice(
          params.pagination.offset,
          params.pagination.offset + params.pagination.limit,
        ),
        totalCount: filtered.length,
      };
    },

    async listScheduledRemindersForAdmin(params) {
      const filtered = state.scheduledReminders
        .filter((r) => !params.status || r.status === params.status)
        .sort((a, b) => b.scheduledFor.getTime() - a.scheduledFor.getTime());
      return {
        items: filtered.slice(
          params.pagination.offset,
          params.pagination.offset + params.pagination.limit,
        ),
        totalCount: filtered.length,
      };
    },

    async listDeliveryReceiptsByNotification(notificationRecordId) {
      return state.deliveryReceipts
        .filter((r) => r.notificationRecordId === notificationRecordId)
        .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
    },

    async listMonthlyBudgetCounters(monthlyKey) {
      return state.budgetCounters.filter(
        (c) => c.periodScope === 'monthly_ist' && c.periodKey === monthlyKey,
      );
    },
  };
}
