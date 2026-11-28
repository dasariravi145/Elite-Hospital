import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { type ServerEnv, getServerEnv } from '@/config/env';
import type {
  AppointmentEntity,
  CommunicationPreferencesEntity,
  PatientContactEntity,
} from '@/domain/appointments/types';
import {
  processDueAppointmentReminders,
  scheduleAppointmentReminders,
} from '@/services/communications/appointment-reminder-service';
import { CommunicationProviderRegistry } from '@/services/communications/communication-providers';
import {
  TEST_ORTHO_SPEC_ID,
  TEST_PRIVACY_VERSION_ID,
  TEST_VERIFIED_CONSULTANT_ID,
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

function buildReminderEnv(overrides?: Partial<ServerEnv>): ServerEnv {
  return {
    ...getServerEnv(),
    COMMUNICATIONS_ENABLED: true,
    WHATSAPP_ENABLED: true,
    EMAIL_ENABLED: true,
    SMS_ENABLED: false,
    APPOINTMENT_REMINDERS_ENABLED: true,
    APPOINTMENT_REMINDER_HOURS: 24,
    APPOINTMENT_SECOND_REMINDER_ENABLED: false,
    APPOINTMENT_SECOND_REMINDER_HOURS: 2,
    COMMUNICATION_DAILY_LIMIT: 50,
    COMMUNICATION_MONTHLY_COST_LIMIT_INR: 500,
    ...overrides,
  };
}

function seedConfirmedAppointment(startAt: Date): AppointmentEntity {
  return {
    id: '66666666-6666-4666-8666-666666666666',
    referenceCode: 'EH-2026-6666',
    patientId: 'pat-rem-1',
    specialityId: TEST_ORTHO_SPEC_ID,
    requestedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
    assignedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
    consultationType: 'in_person',
    requestSource: 'WEBSITE',
    preferredDate: '2026-12-03',
    preferredSession: 'MORNING',
    confirmedStartAt: startAt,
    confirmedEndAt: new Date(startAt.getTime() + 15 * 60_000),
    status: 'CONFIRMED',
    privacyAcknowledgementId: TEST_PRIVACY_VERSION_ID,
    receptionVerifiedBy: null,
    patientFacingMessage: { en: 'Confirmed', te: 'నిర్ధారించబడింది' },
    preferredLanguage: 'en',
    createdAt: new Date('2026-11-26T00:00:00.000Z'),
    updatedAt: new Date('2026-11-26T00:00:00.000Z'),
    confirmedAt: new Date('2026-11-26T00:00:00.000Z'),
    cancelledAt: null,
    completedAt: null,
    retentionExpiresAt: null,
    version: 3,
  };
}

describe('Prompt 21 — Appointment Reminders (IST) & n8n Workflow Definitions', () => {
  it('schedules 24h reminder while skipping disabled 2h reminder and redundant last-minute reminders', async () => {
    const state = createDefaultTestDbState();
    const uow = createInMemoryAppointmentUnitOfWork(state);
    const commRepo = uow.getReadRepositories().communications;
    const now = new Date('2026-11-26T05:00:00.000Z');
    const farAppointment = seedConfirmedAppointment(
      new Date('2026-11-28T05:00:00.000Z'), // 48 hours ahead
    );

    const scheduled = await scheduleAppointmentReminders({
      appointment: farAppointment,
      env: buildReminderEnv(),
      communicationRepo: commRepo,
      correlationId: 'corr-rem-sched',
      now,
    });

    expect(scheduled).toHaveLength(1);
    expect(scheduled[0]?.reminderKind).toBe('24h');
    expect(scheduled[0]?.timezone).toBe('Asia/Kolkata');
    expect(scheduled[0]?.scheduledFor.toISOString()).toBe('2026-11-27T05:00:00.000Z');

    // Appointment confirmed only 6 hours before consultation skips 24h reminder cleanly
    const nearAppointment = seedConfirmedAppointment(
      new Date('2026-11-26T11:00:00.000Z'),
    );
    const nearScheduled = await scheduleAppointmentReminders({
      appointment: nearAppointment,
      env: buildReminderEnv(),
      communicationRepo: commRepo,
      correlationId: 'corr-rem-near',
      now,
    });
    expect(nearScheduled).toHaveLength(0);
  });

  it('revalidates live CONFIRMED status & revision before sending and cancels reminders on cancellation', async () => {
    const state = createDefaultTestDbState();
    const patient: PatientContactEntity = {
      id: 'pat-rem-1',
      fullName: 'Padma Kumari',
      phoneE164: '+919876543211',
      phoneLast4: '3211',
      email: 'padma@example.com',
      preferredLanguage: 'te',
      isRepresentedPatient: false,
      representativeName: null,
      representativeRelationship: null,
      anonymizedAt: null,
      retentionExpiresAt: null,
      createdAt: new Date('2026-11-26T00:00:00.000Z'),
      updatedAt: new Date('2026-11-26T00:00:00.000Z'),
      version: 1,
    };
    const prefs: CommunicationPreferencesEntity = {
      id: 'pref-rem-1',
      patientId: patient.id,
      allowPhoneCalls: true,
      allowSms: false,
      allowEmail: true,
      allowWhatsappTransactional: true,
      allowMarketingCommunications: false,
      preferredLanguage: 'te',
      consentVersion: 'v1',
      updatedAt: new Date('2026-11-26T00:00:00.000Z'),
      version: 1,
    };
    const confirmedAppt = seedConfirmedAppointment(
      new Date('2026-11-28T05:00:00.000Z'),
    );
    state.patients.push(patient);
    state.communicationPreferences.push(prefs);
    state.appointments.push(confirmedAppt);

    const uow = createInMemoryAppointmentUnitOfWork(state);
    await uow.inTransaction({ correlationId: 'corr-rem-create' }, (repos) =>
      scheduleAppointmentReminders({
        appointment: confirmedAppt,
        env: buildReminderEnv(),
        communicationRepo: repos.communications,
        correlationId: 'corr-rem-create',
        now: new Date('2026-11-26T05:00:00.000Z'),
      }),
    );

    // Mutate appointment status to CANCELLED before due reminder runs
    await uow.inTransaction({ correlationId: 'corr-rem-cancel' }, (repos) =>
      repos.appointments.updateWithOptimisticLock({
        appointmentId: confirmedAppt.id,
        expectedVersion: confirmedAppt.version,
        patch: { status: 'CANCELLED', cancelledAt: new Date('2026-11-26T12:00:00.000Z') },
      }),
    );

    const sendSpy = vi.fn();
    const providers = new CommunicationProviderRegistry({
      whatsapp: {
        channel: 'whatsapp',
        providerName: 'meta-whatsapp-cloud',
        isConfigured: true,
        isEnabled: true,
        send: sendSpy,
      },
    });

    const summary = await processDueAppointmentReminders({
      env: buildReminderEnv(),
      uow,
      providers,
      now: new Date('2026-11-27T05:05:00.000Z'),
      correlationId: 'corr-rem-run-cancelled',
    });

    expect(summary.cancelledOrExpiredCount).toBe(1);
    expect(summary.triggeredCount).toBe(0);
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('validates all 6 exported n8n workflow JSONs are inactive, privacy-hardened, and free of hardcoded secrets', async () => {
    const workflowsDir = path.resolve(process.cwd(), 'automation/n8n/workflows');
    const files = (await fs.readdir(workflowsDir)).filter((f) => f.endsWith('.json'));
    expect(files.sort()).toEqual([
      '01-hospital-event-ingress.json',
      '02-appointment-notification.json',
      '03-appointment-reminder-dispatch.json',
      '04-enquiry-and-staff-notification.json',
      '05-provider-delivery-status.json',
      '06-communication-failure-and-retry.json',
    ]);

    const secretPatterns = [
      /re_[A-Za-z0-9]{16,}/,
      /EAAG[A-Za-z0-9]{16,}/,
      /AIza[A-Za-z0-9_-]{20,}/,
      /postgres(?:ql)?:\/\/[^/\s]+:[^@\s]+@/,
    ];

    for (const file of files) {
      const raw = await fs.readFile(path.join(workflowsDir, file), 'utf8');
      for (const pattern of secretPatterns) {
        expect(raw).not.toMatch(pattern);
      }

      const parsed = JSON.parse(raw) as {
        readonly name?: string;
        readonly active?: boolean;
        readonly nodes?: ReadonlyArray<{ readonly name: string; readonly type: string }>;
        readonly connections?: Record<string, unknown>;
        readonly settings?: {
          readonly saveDataSuccessExecution?: string;
          readonly saveExecutionProgress?: boolean;
          readonly saveManualExecutions?: boolean;
        };
      };

      expect(parsed.name).toBeTruthy();
      expect(parsed.active).toBe(false);
      expect(Array.isArray(parsed.nodes)).toBe(true);
      expect(parsed.nodes!.length).toBeGreaterThanOrEqual(2);
      expect(parsed.connections && typeof parsed.connections).toBe('object');
      expect(parsed.settings?.saveDataSuccessExecution).toBe('none');
      expect(parsed.settings?.saveExecutionProgress).toBe(false);
      expect(parsed.settings?.saveManualExecutions).toBe(false);

      if (file === '01-hospital-event-ingress.json') {
        expect(raw).toContain('AppointmentVerificationRequested');
        expect(raw).toContain('OTP events are prohibited');
      }
    }
  });
});
