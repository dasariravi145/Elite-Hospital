import type { ServerEnv } from '@/config/env';
import type { AppointmentEntity } from '@/domain/appointments/types';
import type { ScheduledAppointmentReminderEntity } from '@/domain/communications/types';
import type { CommunicationRepository } from '@/repositories/communication-interfaces';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { CommunicationProviderRegistry } from './communication-providers';
import { orchestrateHospitalNotification } from './notification-orchestrator-service';

export interface ReminderProcessingSummary {
  readonly enabled: boolean;
  readonly checkedCount: number;
  readonly triggeredCount: number;
  readonly cancelledOrExpiredCount: number;
  readonly skippedCount: number;
}

/**
 * Schedules future confirmation reminder jobs (default 24h prior in Asia/Kolkata; optional
 * disabled-by-default 2h reminder). Cancels prior pending reminders on revision changes and
 * skips redundant reminders if confirmed too close to consultation start time.
 */
export async function scheduleAppointmentReminders(input: {
  readonly appointment: AppointmentEntity;
  readonly env: Pick<
    ServerEnv,
    | 'APPOINTMENT_REMINDERS_ENABLED'
    | 'APPOINTMENT_REMINDER_HOURS'
    | 'APPOINTMENT_SECOND_REMINDER_ENABLED'
    | 'APPOINTMENT_SECOND_REMINDER_HOURS'
  >;
  readonly communicationRepo: CommunicationRepository;
  readonly correlationId: string;
  readonly now?: Date;
}): Promise<ReadonlyArray<ScheduledAppointmentReminderEntity>> {
  const now = input.now ?? new Date();

  await input.communicationRepo.cancelPendingRemindersForAppointment({
    appointmentId: input.appointment.id,
    reason: `superseded_at_revision_${input.appointment.version}`,
    now,
  });

  if (
    !input.env.APPOINTMENT_REMINDERS_ENABLED ||
    input.appointment.status !== 'CONFIRMED' ||
    !input.appointment.confirmedStartAt
  ) {
    return [];
  }

  const confirmedAtMs = input.appointment.confirmedStartAt.getTime();
  if (confirmedAtMs <= now.getTime()) {
    return [];
  }

  const created: ScheduledAppointmentReminderEntity[] = [];

  const primaryScheduledMs =
    confirmedAtMs - input.env.APPOINTMENT_REMINDER_HOURS * 3600_000;
  // Avoid redundant immediate reminder when booked inside or close to the reminder window
  if (primaryScheduledMs > now.getTime()) {
    const row = await input.communicationRepo.upsertScheduledReminder({
      appointmentId: input.appointment.id,
      reminderKind: '24h',
      expectedAppointmentRevision: input.appointment.version,
      scheduledFor: new Date(primaryScheduledMs),
      idempotencyKey: `reminder:${input.appointment.id}:v${input.appointment.version}:24h`,
      correlationId: input.correlationId,
    });
    created.push(row);
  }

  if (input.env.APPOINTMENT_SECOND_REMINDER_ENABLED) {
    const secondScheduledMs =
      confirmedAtMs - input.env.APPOINTMENT_SECOND_REMINDER_HOURS * 3600_000;
    if (secondScheduledMs > now.getTime()) {
      const row = await input.communicationRepo.upsertScheduledReminder({
        appointmentId: input.appointment.id,
        reminderKind: '2h',
        expectedAppointmentRevision: input.appointment.version,
        scheduledFor: new Date(secondScheduledMs),
        idempotencyKey: `reminder:${input.appointment.id}:v${input.appointment.version}:2h`,
        correlationId: input.correlationId,
      });
      created.push(row);
    }
  }

  return created;
}

/**
 * Processes due appointment reminders with authoritative appointment status and revision
 * validation right before sending, guaranteeing cancelled/rescheduled patients never
 * receive stale consultation reminders.
 */
export async function processDueAppointmentReminders(input: {
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly providers: CommunicationProviderRegistry;
  readonly limit?: number;
  readonly now?: Date;
  readonly correlationId: string;
}): Promise<ReminderProcessingSummary> {
  const now = input.now ?? new Date();
  if (!input.env.COMMUNICATIONS_ENABLED || !input.env.APPOINTMENT_REMINDERS_ENABLED) {
    return {
      enabled: false,
      checkedCount: 0,
      triggeredCount: 0,
      cancelledOrExpiredCount: 0,
      skippedCount: 0,
    };
  }

  const limit = Math.max(1, Math.min(input.limit ?? 25, 100));
  const dueJobs = await input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => repos.communications.listDueScheduledReminders(now, limit),
  );

  let triggeredCount = 0;
  let cancelledOrExpiredCount = 0;
  let skippedCount = 0;

  for (const job of dueJobs) {
    const claimResult = await input.uow.inTransaction(
      { correlationId: input.correlationId },
      async (repos) => {
        const claimed = await repos.communications.claimScheduledReminder(job.id, now);
        if (!claimed) {
          return { action: 'already_claimed' as const };
        }

        const appointment = await repos.appointments.findById(claimed.appointmentId);
        if (!appointment) {
          await repos.communications.markReminderOutcome({
            reminderId: claimed.id,
            status: 'CANCELLED',
            notificationRecordId: null,
            cancelledReason: 'appointment_not_found',
            processedAt: now,
          });
          return { action: 'cancelled' as const };
        }

        if (appointment.status !== 'CONFIRMED') {
          await repos.communications.markReminderOutcome({
            reminderId: claimed.id,
            status: 'CANCELLED',
            notificationRecordId: null,
            cancelledReason: `status_${appointment.status.toLowerCase()}`,
            processedAt: now,
          });
          return { action: 'cancelled' as const };
        }

        if (appointment.version !== claimed.expectedAppointmentRevision) {
          await repos.communications.markReminderOutcome({
            reminderId: claimed.id,
            status: 'CANCELLED',
            notificationRecordId: null,
            cancelledReason: 'appointment_revision_changed',
            processedAt: now,
          });
          return { action: 'cancelled' as const };
        }

        if (
          appointment.confirmedStartAt &&
          appointment.confirmedStartAt.getTime() <= now.getTime()
        ) {
          await repos.communications.markReminderOutcome({
            reminderId: claimed.id,
            status: 'EXPIRED',
            notificationRecordId: null,
            cancelledReason: 'consultation_time_already_passed',
            processedAt: now,
          });
          return { action: 'cancelled' as const };
        }

        return { action: 'dispatch' as const, claimed, appointment };
      },
    );

    if (claimResult.action === 'already_claimed') {
      continue;
    }

    if (claimResult.action === 'cancelled') {
      cancelledOrExpiredCount += 1;
      continue;
    }

    const outcome = await orchestrateHospitalNotification({
      request: {
        outboxId: null,
        idempotencyKey: `AppointmentReminderDue:${claimResult.claimed.idempotencyKey}`,
        eventName: 'AppointmentReminderDue',
        aggregateType: 'appointment',
        aggregateId: claimResult.appointment.id,
        expectedRevision: claimResult.claimed.expectedAppointmentRevision,
        correlationId: input.correlationId,
        preferredLanguage: claimResult.appointment.preferredLanguage,
        payload: {
          reminderType: claimResult.claimed.reminderKind,
          expectedAppointmentRevision: claimResult.claimed.expectedAppointmentRevision,
        },
      },
      env: input.env,
      uow: input.uow,
      providers: input.providers,
      now,
    });

    await input.uow.inTransaction(
      { correlationId: input.correlationId },
      async (repos) => {
        if (
          outcome.status === 'dispatched' ||
          outcome.status === 'delivered' ||
          outcome.status === 'already_handled'
        ) {
          await repos.communications.markReminderOutcome({
            reminderId: claimResult.claimed.id,
            status: 'TRIGGERED',
            notificationRecordId: outcome.notificationRecordId,
            cancelledReason: null,
            processedAt: now,
          });
          triggeredCount += 1;
          return;
        }

        await repos.communications.markReminderOutcome({
          reminderId: claimResult.claimed.id,
          status:
            outcome.lifecycleStatus === 'CANCELLED' ? 'CANCELLED' : 'SKIPPED',
          notificationRecordId: outcome.notificationRecordId,
          cancelledReason: outcome.reasonCode ?? 'ineligible_or_failed',
          processedAt: now,
        });
        skippedCount += 1;
      },
    );
  }

  return {
    enabled: true,
    checkedCount: dueJobs.length,
    triggeredCount,
    cancelledOrExpiredCount,
    skippedCount,
  };
}
