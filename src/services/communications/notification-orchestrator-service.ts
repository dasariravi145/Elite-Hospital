import type { ServerEnv } from '@/config/env';
import type {
  AppointmentEntity,
  NotificationOutboxEntity,
} from '@/domain/appointments/types';
import type {
  CanonicalHospitalEventName,
  CommunicationChannelType,
  ExternalPatientChannel,
  NotificationLifecycleStatus,
  NotificationRecordEntity,
  SuppressionReason,
} from '@/domain/communications/types';
import type { RepositoryRegistry, UnitOfWorkManager } from '@/repositories/interfaces';
import type { Locale } from '@/types/i18n';
import {
  mapEventToCommunicationPurpose,
  normalizeCanonicalHospitalEventName,
  resolveAndRenderApprovedTemplate,
} from './approved-template-service';
import {
  scheduleAppointmentReminders,
} from './appointment-reminder-service';
import {
  type ChannelOperationalFlags,
  evaluateChannelEligibility,
  maskCommunicationDestination,
  normalizeIndianPhoneE164,
  sha256Hex,
} from './channel-selection-policy';
import {
  type CommunicationCostPolicy,
  buildCostPolicyFromEnv,
  reserveBudgetForMessage,
} from './communication-budget-service';
import type { CommunicationProviderRegistry } from './communication-providers';

const TERMINAL_OR_NON_RETRYABLE_STATUSES = new Set<NotificationLifecycleStatus>([
  'DELIVERED',
  'PROVIDER_ACCEPTED',
  'DELIVERY_UNKNOWN',
  'CANCELLED',
  'SUPPRESSED',
  'EXPIRED',
]);

const LIFECYCLE_PROGRESS_RANK: Readonly<Record<NotificationLifecycleStatus, number>> = {
  PENDING: 1,
  SCHEDULED: 2,
  PROCESSING: 3,
  RETRY_SCHEDULED: 4,
  DELIVERY_UNKNOWN: 4,
  FAILED: 5,
  PROVIDER_ACCEPTED: 6,
  DELIVERED: 10,
  CANCELLED: 10,
  SUPPRESSED: 10,
  EXPIRED: 10,
};

export interface OrchestrateNotificationInput {
  readonly outboxId?: string | null;
  readonly idempotencyKey: string;
  readonly eventName: CanonicalHospitalEventName | string;
  readonly aggregateType:
  | 'appointment'
  | 'enquiry'
  | 'consultant'
  | 'communication_notification';
  readonly aggregateId: string;
  readonly expectedRevision?: number | null;
  readonly correlationId: string;
  readonly preferredLanguage?: Locale;
  readonly payload?: Readonly<Record<string, unknown>>;
  readonly forceRetryRecordId?: string;
}

export interface OrchestrateNotificationOutcome {
  readonly status:
  | 'dispatched'
  | 'delivered'
  | 'already_handled'
  | 'suppressed_or_cancelled'
  | 'retry_scheduled'
  | 'failed'
  | 'delivery_unknown';
  readonly notificationRecordId: string | null;
  readonly channel: CommunicationChannelType | null;
  readonly lifecycleStatus: NotificationLifecycleStatus;
  readonly reasonCode?: string | null;
}

function formatIstDate(date: Date | string): string {
  const parsed = typeof date === 'string' ? new Date(`${date}T00:00:00+05:30`) : date;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

function formatIstTimeWindow(startAt: Date | null, endAt: Date | null, fallbackSession: string): string {
  if (!startAt || !endAt) {
    if (fallbackSession === 'MORNING' || fallbackSession === 'morning') {
      return '9:30 AM – 1:30 PM IST';
    }
    if (fallbackSession === 'EVENING' || fallbackSession === 'evening') {
      return '4:00 PM – 7:30 PM IST';
    }
    return 'Approved OPD Hours IST';
  }
  const fmt = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${fmt.format(startAt)} – ${fmt.format(endAt)} IST`;
}

function formatSessionLabel(session: string, locale: Locale): string {
  const upper = session.toUpperCase();
  if (locale === 'te') {
    if (upper === 'MORNING') return 'ఉదయం సెషన్';
    if (upper === 'EVENING') return 'సాయంత్రం సెషన్';
    return 'ఆమోదించబడిన OPD సమయం';
  }
  if (upper === 'MORNING') return 'Morning Session';
  if (upper === 'EVENING') return 'Evening Session';
  return 'Approved OPD Session';
}

export function computeRetryBackoffDate(
  now: Date,
  attemptNumber: number,
  jitterSeed?: number,
): Date {
  const baseSeconds = 30 * Math.pow(2, Math.max(0, attemptNumber - 1));
  const cappedSeconds = Math.min(3600, baseSeconds);
  const jitter = Math.trunc((jitterSeed ?? 0.25) * 15);
  return new Date(now.getTime() + (cappedSeconds + jitter) * 1000);
}

function buildFlagsFromRuntime(
  env: ServerEnv,
  providers: CommunicationProviderRegistry,
): ChannelOperationalFlags {
  const wa = providers.get('whatsapp');
  const em = providers.get('email');
  const sms = providers.get('sms');
  return {
    communicationsEnabled: env.COMMUNICATIONS_ENABLED,
    whatsappEnabled: env.WHATSAPP_ENABLED,
    emailEnabled: env.EMAIL_ENABLED,
    smsEnabled: env.SMS_ENABLED,
    whatsappConfigured: wa.isConfigured,
    emailConfigured: em.isConfigured,
    smsConfigured: sms.isConfigured,
  };
}

function validateAuthoritativeAppointmentStateForEvent(
  eventName: CanonicalHospitalEventName,
  appointment: AppointmentEntity,
  expectedRevision?: number | null,
): string | null {
  if (
    expectedRevision !== undefined &&
    expectedRevision !== null &&
    appointment.version < expectedRevision
  ) {
    return 'stale_appointment_revision_ahead_in_event';
  }

  switch (eventName) {
    case 'AppointmentRequested':
      if (!['REQUESTED', 'UNDER_REVIEW'].includes(appointment.status)) {
        return `appointment_already_progressed_${appointment.status}`;
      }
      return null;
    case 'AppointmentConfirmed':
    case 'AppointmentRescheduled':
      if (!['CONFIRMED', 'CHECKED_IN'].includes(appointment.status)) {
        return `appointment_not_confirmed_${appointment.status}`;
      }
      return null;
    case 'AppointmentReminderDue':
      if (appointment.status !== 'CONFIRMED') {
        return `reminder_skipped_status_${appointment.status}`;
      }
      if (
        expectedRevision !== undefined &&
        expectedRevision !== null &&
        appointment.version !== expectedRevision
      ) {
        return 'reminder_cancelled_revision_changed';
      }
      return null;
    case 'AppointmentRescheduleProposed':
      if (appointment.status !== 'RESCHEDULE_PROPOSED') {
        return `proposal_no_longer_pending_${appointment.status}`;
      }
      return null;
    case 'AppointmentCancelled':
    case 'AppointmentDeclined':
      if (!['CANCELLED', 'DECLINED'].includes(appointment.status)) {
        return `appointment_not_cancelled_${appointment.status}`;
      }
      return null;
    default:
      return null;
  }
}

async function resolveAppointmentTemplateContext(
  repos: RepositoryRegistry,
  appointment: AppointmentEntity,
  eventName: CanonicalHospitalEventName,
  patientName: string,
  locale: Locale,
  publicSiteUrl: string,
): Promise<Record<string, string>> {
  const [speciality, assignedConsultant, requestedConsultant, hospitalSettings] =
    await Promise.all([
      repos.specialities.findById(appointment.specialityId),
      appointment.assignedConsultantId
        ? repos.consultants.findById(appointment.assignedConsultantId)
        : Promise.resolve(null),
      appointment.requestedConsultantId
        ? repos.consultants.findById(appointment.requestedConsultantId)
        : Promise.resolve(null),
      repos.hospitalSettings.getByHospitalKey('elite-hospital-tirupati'),
    ]);

  const consultant = assignedConsultant ?? requestedConsultant;
  const consultantName = consultant
    ? consultant.approvedTitle
      ? `${consultant.approvedTitle} ${consultant.fullName}`
      : consultant.fullName
    : locale === 'te'
      ? 'నియమించబడిన కన్సల్టెంట్'
      : 'Assigned Consultant';

  const specialityName =
    (locale === 'te' ? speciality?.name.te : speciality?.name.en) ??
    speciality?.name.en ??
    'General Consultation';

  const hospitalAddress =
    (locale === 'te'
      ? hospitalSettings?.approvedAddress.te
      : hospitalSettings?.approvedAddress.en) ??
    "Plot No. 10-14-576/6, Reddy and Reddy's Colony, Tirupati, AP 517501";

  const trackingUrl = `${publicSiteUrl.replace(/\/$/, '')}/${locale}/appointments/manage?ref=${encodeURIComponent(appointment.referenceCode)}`;

  const params: Record<string, string> = {
    patientName,
    referenceCode: appointment.referenceCode,
    specialityName,
    consultantName,
    requestedDate: formatIstDate(appointment.preferredDate),
    confirmedDate: formatIstDate(
      appointment.confirmedStartAt ?? appointment.preferredDate,
    ),
    sessionLabel: formatSessionLabel(appointment.preferredSession, locale),
    timeWindowIst: formatIstTimeWindow(
      appointment.confirmedStartAt,
      appointment.confirmedEndAt,
      appointment.preferredSession,
    ),
    hospitalAddress,
    trackingUrl,
    outcomeSummary:
      appointment.status === 'DECLINED'
        ? locale === 'te'
          ? 'అభ్యర్థన ఆమోదించబడలేదు'
          : 'Your appointment request could not be accommodated as requested'
        : locale === 'te'
          ? 'అపాయింట్‌మెంట్ రద్దు చేయబడింది'
          : 'Your appointment has been cancelled',
  };

  if (eventName === 'AppointmentRescheduleProposed') {
    const proposal = await repos.rescheduleProposals.findLatestPendingByAppointment(
      appointment.id,
    );
    if (proposal) {
      const propConsultant = await repos.consultants.findById(
        proposal.proposedConsultantId,
      );
      if (propConsultant) {
        params.consultantName = propConsultant.approvedTitle
          ? `${propConsultant.approvedTitle} ${propConsultant.fullName}`
          : propConsultant.fullName;
      }
      params.proposedDate = formatIstDate(proposal.proposedStartAt);
      params.timeWindowIst = formatIstTimeWindow(
        proposal.proposedStartAt,
        proposal.proposedEndAt,
        proposal.proposedSession,
      );
    } else {
      params.proposedDate = params.requestedDate!;
    }
  }

  return params;
}

/**
 * Authoritative notification orchestrator. Never trusts inbound event payloads to
 * override hospital DB state, consent, channel policy, approved templates, or budget caps.
 */
export async function orchestrateHospitalNotification(input: {
  readonly request: OrchestrateNotificationInput;
  readonly env: ServerEnv;
  readonly uow: UnitOfWorkManager;
  readonly providers: CommunicationProviderRegistry;
  readonly now?: Date;
  readonly jitterSeed?: number;
}): Promise<OrchestrateNotificationOutcome> {
  const now = input.now ?? new Date();
  const canonicalEvent = normalizeCanonicalHospitalEventName(input.request.eventName);
  if (!canonicalEvent) {
    return {
      status: 'suppressed_or_cancelled',
      notificationRecordId: null,
      channel: null,
      lifecycleStatus: 'CANCELLED',
      reasonCode: 'unsupported_event_type',
    };
  }

  // Verification OTPs MUST always go direct-to-provider via patient-verification-service,
  // never queued through async notification orchestrators or n8n workflows.
  if (canonicalEvent === 'AppointmentVerificationRequested') {
    return {
      status: 'suppressed_or_cancelled',
      notificationRecordId: null,
      channel: null,
      lifecycleStatus: 'CANCELLED',
      reasonCode: 'otp_isolated_direct_channel_only',
    };
  }

  const purpose = mapEventToCommunicationPurpose(canonicalEvent);
  const costPolicy: CommunicationCostPolicy = buildCostPolicyFromEnv(input.env);
  const flags = buildFlagsFromRuntime(input.env, input.providers);
  const maxAttempts = input.env.COMMUNICATION_MAX_RETRIES;

  // Step 1: Load authoritative state, validate eligibility/consent, resolve approved template,
  // reserve budget, and claim idempotent notification record inside DB transaction.
  type PreparedDispatchPlan =
    | {
      readonly mode: 'short_circuit';
      readonly outcome: OrchestrateNotificationOutcome;
    }
    | {
      readonly mode: 'send';
      readonly notificationRecord: NotificationRecordEntity;
      readonly attemptsToTry: ReadonlyArray<{
        readonly channel: CommunicationChannelType;
        readonly destination: string;
        readonly destinationMasked: string;
        readonly estimatedCostInr: number;
        readonly dailyKey: string;
        readonly monthlyKey: string;
        readonly rendered: ReturnType<typeof resolveAndRenderApprovedTemplate> extends Promise<
          infer R
        >
        ? R
        : never;
      }>;
    };

  const plan = await input.uow.inTransaction(
    { correlationId: input.request.correlationId },
    async (repos): Promise<PreparedDispatchPlan> => {
      if (input.request.forceRetryRecordId) {
        const existingRetry = await repos.communications.findNotificationById(
          input.request.forceRetryRecordId,
        );
        if (!existingRetry) {
          return {
            mode: 'short_circuit',
            outcome: {
              status: 'suppressed_or_cancelled',
              notificationRecordId: null,
              channel: null,
              lifecycleStatus: 'CANCELLED',
              reasonCode: 'notification_record_not_found',
            },
          };
        }
        if (existingRetry.lifecycleStatus === 'DELIVERED') {
          return {
            mode: 'short_circuit',
            outcome: {
              status: 'already_handled',
              notificationRecordId: existingRetry.id,
              channel: existingRetry.channel,
              lifecycleStatus: existingRetry.lifecycleStatus,
              reasonCode: 'already_delivered',
            },
          };
        }
      } else {
        const existing = await repos.communications.findNotificationByIdempotencyKey(
          input.request.idempotencyKey,
        );
        if (existing && TERMINAL_OR_NON_RETRYABLE_STATUSES.has(existing.lifecycleStatus)) {
          return {
            mode: 'short_circuit',
            outcome: {
              status: 'already_handled',
              notificationRecordId: existing.id,
              channel: existing.channel,
              lifecycleStatus: existing.lifecycleStatus,
              reasonCode: `existing_${existing.lifecycleStatus.toLowerCase()}`,
            },
          };
        }
      }

      let patientId: string | null = null;
      let isPatientAnonymized = false;
      let phoneE164: string | null = null;
      let email: string | null = null;
      let preferredLocale: Locale = input.request.preferredLanguage ?? 'en';
      let patientPrefs = null;
      let aggregateRevision: number | null = input.request.expectedRevision ?? null;
      let templateParams: Record<string, string> = {};

      if (
        purpose === 'staff_operational_alert' ||
        purpose === 'communication_failure_alert'
      ) {
        const refCode = String(
          input.request.payload?.referenceCode ?? input.request.aggregateId.slice(0, 8),
        );
        templateParams = {
          eventName: canonicalEvent,
          referenceCode: refCode,
          summaryTag: String(
            input.request.payload?.summaryTag ?? 'requires_staff_review',
          ),
          channel: String(input.request.payload?.channel ?? 'unknown'),
          errorCode: String(input.request.payload?.errorCode ?? 'delivery_failed'),
        };
      } else if (input.request.aggregateType === 'enquiry') {
        const enquiry = await repos.enquiries.findById(input.request.aggregateId);
        if (!enquiry) {
          return {
            mode: 'short_circuit',
            outcome: {
              status: 'suppressed_or_cancelled',
              notificationRecordId: null,
              channel: null,
              lifecycleStatus: 'CANCELLED',
              reasonCode: 'enquiry_not_found',
            },
          };
        }
        phoneE164 = enquiry.phoneE164;
        email = enquiry.email;
        preferredLocale = enquiry.preferredLanguage;
        aggregateRevision = enquiry.version;
        templateParams = {
          contactName: enquiry.contactName,
          referenceCode: enquiry.referenceCode,
          categoryLabel: enquiry.category.replace(/_/g, ' '),
        };
      } else {
        const appointment = await repos.appointments.findById(
          input.request.aggregateId,
        );
        if (!appointment) {
          return {
            mode: 'short_circuit',
            outcome: {
              status: 'suppressed_or_cancelled',
              notificationRecordId: null,
              channel: null,
              lifecycleStatus: 'CANCELLED',
              reasonCode: 'appointment_not_found',
            },
          };
        }

        const invalidReason = validateAuthoritativeAppointmentStateForEvent(
          canonicalEvent,
          appointment,
          input.request.expectedRevision,
        );
        if (invalidReason) {
          return {
            mode: 'short_circuit',
            outcome: {
              status: 'suppressed_or_cancelled',
              notificationRecordId: null,
              channel: null,
              lifecycleStatus: 'CANCELLED',
              reasonCode: invalidReason,
            },
          };
        }

        // Synchronize reminder schedule deterministically with authoritative lifecycle events
        if (
          canonicalEvent === 'AppointmentConfirmed' ||
          canonicalEvent === 'AppointmentRescheduled'
        ) {
          await scheduleAppointmentReminders({
            appointment,
            env: input.env,
            communicationRepo: repos.communications,
            correlationId: input.request.correlationId,
            now,
          });
        } else if (
          canonicalEvent === 'AppointmentCancelled' ||
          canonicalEvent === 'AppointmentDeclined' ||
          canonicalEvent === 'AppointmentRescheduleProposed'
        ) {
          await repos.communications.cancelPendingRemindersForAppointment({
            appointmentId: appointment.id,
            reason: canonicalEvent,
            now,
          });
        }

        const patient = await repos.patients.findById(appointment.patientId);
        if (!patient) {
          return {
            mode: 'short_circuit',
            outcome: {
              status: 'suppressed_or_cancelled',
              notificationRecordId: null,
              channel: null,
              lifecycleStatus: 'CANCELLED',
              reasonCode: 'patient_not_found',
            },
          };
        }

        patientId = patient.id;
        isPatientAnonymized = Boolean(patient.anonymizedAt);
        phoneE164 = patient.phoneE164;
        email = patient.email;
        patientPrefs = await repos.communicationPreferences.findByPatientId(patient.id);
        preferredLocale =
          patientPrefs?.preferredLanguage ?? appointment.preferredLanguage ?? 'en';
        aggregateRevision = appointment.version;
        templateParams = await resolveAppointmentTemplateContext(
          repos,
          appointment,
          canonicalEvent,
          patient.fullName,
          preferredLocale,
          input.env.NEXT_PUBLIC_SITE_URL ?? 'https://elitehospital.in',
        );
      }

      const eligibility = await evaluateChannelEligibility({
        communicationRepo: repos.communications,
        purpose,
        preferredLanguage: preferredLocale,
        isPatientAnonymized,
        phoneE164,
        email,
        preferences: patientPrefs,
        flags,
      });

      if (!eligibility.eligible || !eligibility.selectedChannel) {
        const finalStatus: NotificationLifecycleStatus = eligibility.suppressionHit
          ? 'SUPPRESSED'
          : 'CANCELLED';
        const { record } = await repos.communications.createNotificationRecord({
          outboxId: input.request.outboxId ?? null,
          idempotencyKey: input.request.idempotencyKey,
          eventName: canonicalEvent,
          aggregateType: input.request.aggregateType,
          aggregateId: input.request.aggregateId,
          aggregateRevision,
          patientId,
          purpose,
          channel: 'internal_staff',
          locale: eligibility.selectedLocale,
          recipientMasked: 'suppressed-or-ineligible',
          templateKey: null,
          templateVersion: null,
          lifecycleStatus: finalStatus,
          maxAttempts,
          estimatedCostInr: 0,
          correlationId: input.request.correlationId,
          scheduledFor: null,
        });

        await repos.communications.updateNotificationRecord({
          notificationRecordId: record.id,
          patch: {
            lifecycleStatus: finalStatus,
            sanitizedErrorCode: Object.values(eligibility.excludedReasons)[0] ?? 'ineligible',
          },
        });

        return {
          mode: 'short_circuit',
          outcome: {
            status: 'suppressed_or_cancelled',
            notificationRecordId: record.id,
            channel: null,
            lifecycleStatus: finalStatus,
            reasonCode: Object.values(eligibility.excludedReasons)[0] ?? 'ineligible',
          },
        };
      }

      // Single primary channel selected cleanly; fallback channels evaluated ONLY on definitive failure
      const orderedChannels = eligibility.candidateChannels;
      const primaryChannel = orderedChannels[0]!;
      const destinationForChannel = (chan: CommunicationChannelType): string => {
        if (chan === 'internal_staff') return 'reception-admin-desk';
        if (chan === 'email') return (email ?? '').trim().toLowerCase();
        return normalizeIndianPhoneE164(phoneE164) ?? '';
      };

      const primaryRendered = await resolveAndRenderApprovedTemplate({
        communicationRepo: repos.communications,
        purpose,
        channel: primaryChannel,
        locale: eligibility.selectedLocale,
        parameters: templateParams,
        correlationId: input.request.correlationId,
      });

      const budget = await reserveBudgetForMessage({
        communicationRepo: repos.communications,
        channel: primaryChannel,
        smsSegmentCount: primaryRendered.smsSegmentCount,
        policy: costPolicy,
        now,
      });

      const primaryMasked = maskCommunicationDestination(
        primaryChannel,
        destinationForChannel(primaryChannel),
      );

      const existingTargetRecord = input.request.forceRetryRecordId
        ? await repos.communications.findNotificationById(
          input.request.forceRetryRecordId,
        )
        : null;

      const createdOrExisting = existingTargetRecord
        ? { record: existingTargetRecord, created: false }
        : await repos.communications.createNotificationRecord({
          outboxId: input.request.outboxId ?? null,
          idempotencyKey: input.request.idempotencyKey,
          eventName: canonicalEvent,
          aggregateType: input.request.aggregateType,
          aggregateId: input.request.aggregateId,
          aggregateRevision,
          patientId,
          purpose,
          channel: primaryChannel,
          locale: primaryRendered.locale,
          recipientMasked: primaryMasked,
          templateKey: primaryRendered.templateKey,
          templateVersion: primaryRendered.templateVersion,
          lifecycleStatus: budget.allowed ? 'PROCESSING' : 'FAILED',
          maxAttempts,
          estimatedCostInr: budget.estimatedCostInr,
          correlationId: input.request.correlationId,
          scheduledFor: null,
        });

      const record = createdOrExisting.record;
      if (TERMINAL_OR_NON_RETRYABLE_STATUSES.has(record.lifecycleStatus)) {
        return {
          mode: 'short_circuit',
          outcome: {
            status: 'already_handled',
            notificationRecordId: record.id,
            channel: record.channel,
            lifecycleStatus: record.lifecycleStatus,
            reasonCode: 'concurrent_claim_already_handled',
          },
        };
      }

      if (!budget.allowed) {
        const failed = await repos.communications.updateNotificationRecord({
          notificationRecordId: record.id,
          patch: {
            lifecycleStatus: 'FAILED',
            sanitizedErrorCode: budget.reason ?? 'budget_limit_reached',
          },
        });
        await repos.outbox.enqueue({
          idempotencyKey: `CommunicationDeliveryFailed:${record.id}:budget`,
          eventType: 'CommunicationDeliveryFailed',
          aggregateType: 'communication_notification',
          aggregateId: record.id,
          channel: 'internal_desk',
          payload: {
            referenceCode: templateParams.referenceCode ?? record.aggregateId,
            channel: primaryChannel,
            errorCode: budget.reason ?? 'budget_limit_reached',
          },
          correlationId: input.request.correlationId,
        });
        return {
          mode: 'short_circuit',
          outcome: {
            status: 'failed',
            notificationRecordId: failed.id,
            channel: primaryChannel,
            lifecycleStatus: 'FAILED',
            reasonCode: budget.reason ?? 'budget_limit_reached',
          },
        };
      }

      // Prepare single primary channel dispatch (with optional fallback candidates if primary rejects definitively)
      const attemptsToTry: Array<{
        readonly channel: CommunicationChannelType;
        readonly destination: string;
        readonly destinationMasked: string;
        readonly estimatedCostInr: number;
        readonly dailyKey: string;
        readonly monthlyKey: string;
        readonly rendered: typeof primaryRendered;
      }> = [
          {
            channel: primaryChannel,
            destination: destinationForChannel(primaryChannel),
            destinationMasked: primaryMasked,
            estimatedCostInr: budget.estimatedCostInr,
            dailyKey: budget.dailyKey,
            monthlyKey: budget.monthlyKey,
            rendered: primaryRendered,
          },
        ];

      for (const fallbackChan of orderedChannels.slice(1)) {
        try {
          const fallbackRendered = await resolveAndRenderApprovedTemplate({
            communicationRepo: repos.communications,
            purpose,
            channel: fallbackChan,
            locale: eligibility.selectedLocale,
            parameters: templateParams,
            correlationId: input.request.correlationId,
          });
          attemptsToTry.push({
            channel: fallbackChan,
            destination: destinationForChannel(fallbackChan),
            destinationMasked: maskCommunicationDestination(
              fallbackChan,
              destinationForChannel(fallbackChan),
            ),
            estimatedCostInr: 0,
            dailyKey: budget.dailyKey,
            monthlyKey: budget.monthlyKey,
            rendered: fallbackRendered,
          });
        } catch {
          // Skip fallback channel cleanly if no approved template exists for that channel
        }
      }

      const claimed = await repos.communications.updateNotificationRecord({
        notificationRecordId: record.id,
        patch: {
          lifecycleStatus: 'PROCESSING',
          sanitizedErrorCode: null,
        },
      });

      return {
        mode: 'send',
        notificationRecord: claimed,
        attemptsToTry,
      };
    },
  );

  if (plan.mode === 'short_circuit') {
    return plan.outcome;
  }

  // Step 2: Execute outbound provider call(s) strictly OUTSIDE database transaction lock
  let record = plan.notificationRecord;
  let lastErrorCode: string | null = null;
  let hadUnknownTimeout = false;
  let hadTransientFailure = false;

  for (let i = 0; i < plan.attemptsToTry.length; i += 1) {
    const attemptSpec = plan.attemptsToTry[i]!;
    const provider = input.providers.get(attemptSpec.channel);

    // For fallback channels beyond primary, reserve budget before sending
    let attemptCost = attemptSpec.estimatedCostInr;
    if (i > 0) {
      const fallbackBudget = await input.uow.inTransaction(
        { correlationId: input.request.correlationId },
        async (repos) =>
          reserveBudgetForMessage({
            communicationRepo: repos.communications,
            channel: attemptSpec.channel,
            smsSegmentCount: attemptSpec.rendered.smsSegmentCount,
            policy: costPolicy,
            now,
          }),
      );
      if (!fallbackBudget.allowed) {
        lastErrorCode = fallbackBudget.reason ?? 'budget_limit_reached';
        break;
      }
      attemptCost = fallbackBudget.estimatedCostInr;
    }

    const sendResult = await provider.send({
      idempotencyKey: `${record.idempotencyKey}:${attemptSpec.channel}:a${record.attemptCount + i + 1}`,
      channel: attemptSpec.channel,
      destination: attemptSpec.destination,
      rendered: attemptSpec.rendered,
      correlationId: input.request.correlationId,
    });

    const nextAttemptNumber = record.attemptCount + 1;
    record = await input.uow.inTransaction(
      { correlationId: input.request.correlationId },
      async (repos) => {
        await repos.communications.appendDeliveryAttempt({
          notificationRecordId: record.id,
          attemptNumber: nextAttemptNumber,
          channel: attemptSpec.channel,
          providerName: sendResult.providerName,
          outcomeStatus: sendResult.lifecycleStatus,
          providerMessageId: sendResult.providerMessageId,
          isTransientFailure: sendResult.isTransientFailure,
          httpStatusCode: sendResult.httpStatusCode,
          sanitizedErrorCode: sendResult.sanitizedErrorCode,
          estimatedCostInr: sendResult.accepted ? attemptCost : 0,
          correlationId: input.request.correlationId,
          durationMs: sendResult.durationMs,
        });

        await repos.communications.reconcileBudgetOutcome({
          dailyKey: attemptSpec.dailyKey,
          monthlyKey: attemptSpec.monthlyKey,
          channel: attemptSpec.channel,
          sentDelta: sendResult.accepted ? 1 : 0,
          failedDelta: sendResult.accepted ? 0 : 1,
          actualCostInr: sendResult.accepted ? attemptCost : 0,
          now,
        });

        const updatedRecord = await repos.communications.updateNotificationRecord({
          notificationRecordId: record.id,
          patch: {
            channel: attemptSpec.channel,
            templateKey: attemptSpec.rendered.templateKey,
            templateVersion: attemptSpec.rendered.templateVersion,
            providerName: sendResult.providerName,
            providerMessageId: sendResult.providerMessageId,
            attemptCount: nextAttemptNumber,
            lastAttemptAt: now,
            actualCostInr: sendResult.accepted ? attemptCost : null,
            lifecycleStatus: sendResult.accepted
              ? sendResult.lifecycleStatus
              : sendResult.isUnknownTimeout
                ? 'DELIVERY_UNKNOWN'
                : 'FAILED',
            deliveredAt:
              sendResult.lifecycleStatus === 'DELIVERED' ? now : undefined,
            sanitizedErrorCode: sendResult.sanitizedErrorCode,
          },
        });

        if (sendResult.accepted) {
          await repos.auditEvents.append({
            actorType: 'system',
            actorId: null,
            action: 'communication.dispatched',
            resourceType: 'communication_notification',
            resourceId: record.id,
            correlationId: input.request.correlationId,
            sanitizedChangeMetadata: {
              channel: attemptSpec.channel,
              purpose,
              status: sendResult.lifecycleStatus,
              templateKey: attemptSpec.rendered.templateKey,
            },
            outcome: 'success',
          });
        }

        return updatedRecord;
      },
    );

    if (sendResult.accepted) {
      return {
        status: sendResult.lifecycleStatus === 'DELIVERED' ? 'delivered' : 'dispatched',
        notificationRecordId: record.id,
        channel: attemptSpec.channel,
        lifecycleStatus: sendResult.lifecycleStatus,
        reasonCode: null,
      };
    }

    lastErrorCode = sendResult.sanitizedErrorCode ?? 'provider_failed';
    hadUnknownTimeout = sendResult.isUnknownTimeout;
    hadTransientFailure = sendResult.isTransientFailure;

    // Crucial safety invariant: on DELIVERY_UNKNOWN (timeout), NEVER immediately dispatch
    // an automatic fallback notification onto another channel without status reconciliation.
    if (sendResult.isUnknownTimeout) {
      break;
    }
  }

  // Handle retry scheduling vs permanent failure + staff failure alert
  return input.uow.inTransaction(
    { correlationId: input.request.correlationId },
    async (repos) => {
      if (hadUnknownTimeout) {
        return {
          status: 'delivery_unknown',
          notificationRecordId: record.id,
          channel: record.channel,
          lifecycleStatus: 'DELIVERY_UNKNOWN',
          reasonCode: lastErrorCode,
        };
      }

      if (hadTransientFailure && record.attemptCount < record.maxAttempts) {
        const nextRetryAt = computeRetryBackoffDate(
          now,
          record.attemptCount,
          input.jitterSeed,
        );
        await repos.communications.updateNotificationRecord({
          notificationRecordId: record.id,
          patch: {
            lifecycleStatus: 'RETRY_SCHEDULED',
            nextRetryAt,
            sanitizedErrorCode: lastErrorCode,
          },
        });
        return {
          status: 'retry_scheduled',
          notificationRecordId: record.id,
          channel: record.channel,
          lifecycleStatus: 'RETRY_SCHEDULED',
          reasonCode: lastErrorCode,
        };
      }

      await repos.communications.updateNotificationRecord({
        notificationRecordId: record.id,
        patch: {
          lifecycleStatus: 'FAILED',
          nextRetryAt: null,
          sanitizedErrorCode: lastErrorCode,
        },
      });

      if (purpose !== 'communication_failure_alert') {
        await repos.outbox.enqueue({
          idempotencyKey: `CommunicationDeliveryFailed:${record.id}:a${record.attemptCount}`,
          eventType: 'CommunicationDeliveryFailed',
          aggregateType: 'communication_notification',
          aggregateId: record.id,
          channel: 'internal_desk',
          payload: {
            referenceCode: record.aggregateId,
            channel: record.channel,
            errorCode: lastErrorCode ?? 'delivery_failed',
          },
          correlationId: input.request.correlationId,
        });
      }

      return {
        status: 'failed',
        notificationRecordId: record.id,
        channel: record.channel,
        lifecycleStatus: 'FAILED',
        reasonCode: lastErrorCode,
      };
    },
  );
}

/**
 * Reconciles provider delivery webhook callbacks idempotently and safely rejects
 * stale/out-of-order status regressions (e.g. never overwriting DELIVERED with PROVIDER_ACCEPTED).
 */
export async function reconcileProviderDeliveryCallback(input: {
  readonly providerName: string;
  readonly providerMessageId: string;
  readonly providerEventKey: string;
  readonly channel: ExternalPatientChannel;
  readonly reportedStatus: NotificationLifecycleStatus;
  readonly rawStatusLabel: string;
  readonly occurredAt: Date;
  readonly suppressionDestination?: string | null;
  readonly suppressionReason?: SuppressionReason | null;
  readonly correlationId: string;
  readonly uow: UnitOfWorkManager;
  readonly now?: Date;
}): Promise<{
  readonly alreadyProcessed: boolean;
  readonly appliedToRecord: boolean;
  readonly ignoredReason: string | null;
  readonly notificationRecordId: string | null;
}> {
  const now = input.now ?? new Date();

  return input.uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      if (input.suppressionDestination && input.suppressionReason) {
        const destHash = await sha256Hex(input.suppressionDestination);
        await repos.communications.upsertSuppression({
          channel: input.channel,
          destinationHash: destHash,
          destinationMasked: maskCommunicationDestination(
            input.channel,
            input.suppressionDestination,
          ),
          reason: input.suppressionReason,
          active: true,
          sourceEventKey: input.providerEventKey,
          now,
        });
      }

      const record = await repos.communications.findNotificationByProviderMessageId(
        input.providerName,
        input.providerMessageId,
      );

      let appliedToRecord = false;
      let ignoredReason: string | null = null;

      if (!record) {
        ignoredReason = 'notification_record_not_found';
      } else {
        const currentRank = LIFECYCLE_PROGRESS_RANK[record.lifecycleStatus] ?? 0;
        const reportedRank = LIFECYCLE_PROGRESS_RANK[input.reportedStatus] ?? 0;

        if (
          record.lifecycleStatus === 'DELIVERED' ||
          reportedRank < currentRank ||
          (record.lastAttemptAt &&
            input.occurredAt.getTime() < record.lastAttemptAt.getTime() &&
            reportedRank <= currentRank)
        ) {
          ignoredReason = 'out_of_order_or_already_terminal';
        } else {
          appliedToRecord = true;
        }
      }

      const receiptResult = await repos.communications.recordDeliveryReceiptIdempotent({
        notificationRecordId: record?.id ?? null,
        providerName: input.providerName,
        providerMessageId: input.providerMessageId,
        providerEventKey: input.providerEventKey,
        channel: input.channel,
        reportedStatus: input.reportedStatus,
        rawStatusLabel: input.rawStatusLabel,
        occurredAt: input.occurredAt,
        appliedToRecord,
        ignoredReason,
        correlationId: input.correlationId,
      });

      if (receiptResult.alreadyProcessed) {
        return {
          alreadyProcessed: true,
          appliedToRecord: receiptResult.receipt.appliedToRecord,
          ignoredReason: receiptResult.receipt.ignoredReason,
          notificationRecordId: record?.id ?? null,
        };
      }

      if (record && appliedToRecord) {
        await repos.communications.updateNotificationRecord({
          notificationRecordId: record.id,
          patch: {
            lifecycleStatus: input.reportedStatus,
            deliveredAt: input.reportedStatus === 'DELIVERED' ? input.occurredAt : undefined,
            sanitizedErrorCode:
              input.reportedStatus === 'FAILED' ? input.rawStatusLabel : null,
          },
        });
      }

      return {
        alreadyProcessed: false,
        appliedToRecord,
        ignoredReason,
        notificationRecordId: record?.id ?? null,
      };
    },
  );
}

export function buildEnvelopeFromOutboxRow(
  row: NotificationOutboxEntity,
): Record<string, unknown> {
  return {
    eventId: row.id,
    eventName: normalizeCanonicalHospitalEventName(row.eventType) ?? row.eventType,
    eventVersion: row.eventVersion,
    occurredAt: row.createdAt.toISOString(),
    correlationId: row.correlationId,
    aggregateType: row.aggregateType,
    aggregateId: row.aggregateId,
    idempotencyKey: row.idempotencyKey,
    languagePreference:
      row.payload.preferredLanguage === 'te' ? 'te' : 'en',
    referenceData: row.payload,
  };
}
