import 'server-only';
import { getServerEnv } from '@/config/env';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import type {
  AdminDashboardSummaryDTO,
  AuthenticatedStaffContext,
  DashboardMetricAvailability,
} from '@/domain/admin/types';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock, toHospitalIsoDate } from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import { createDefaultNotificationProviderRegistry } from '@/services/notifications/provider-abstraction';
import type { LocalizedText } from '@/types/i18n';
import {
  hasStaffPermission,
  requireRecentStaffAuthentication,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from './staff-authorisation-service';

/**
 * Retrieves genuine operational counts scoped strictly to caller permissions and distinguishes
 * zero counts from `unavailable` or `permission_restricted`. Never invents analytics or exposes PII.
 */
export async function getAdminDashboardSummary(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly correlationId: string;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AdminDashboardSummaryDTO> {
  const now = (input.clock ?? systemClock).now();
  const todayIst = toHospitalIsoDate(now);
  const env = getServerEnv();
  const providerChannels =
    createDefaultNotificationProviderRegistry(env).getOperationalVerificationChannels();
  const repos = uow.getReadRepositories();

  let rawMetrics: Awaited<ReturnType<typeof repos.adminQueries.getDashboardMetrics>> | null =
    null;
  let dbConnected = true;

  try {
    rawMetrics = await repos.adminQueries.getDashboardMetrics(todayIst);
  } catch {
    dbConnected = false;
  }

  let settings = null;
  if (dbConnected) {
    try {
      settings = await repos.hospitalSettings.getByHospitalKey(
        'elite-hospital-tirupati',
      );
    } catch {
      settings = null;
    }
  }

  let recentAudits: AdminDashboardSummaryDTO['recentAuditActivity'] = [];
  if (dbConnected && hasStaffPermission(input.caller, 'audit.read')) {
    try {
      const audits = await repos.auditEvents.querySanitizedEvents({
        pagination: { limit: 8, offset: 0 },
      });
      recentAudits = audits.items.map((a) => ({
        id: a.id,
        action: a.action,
        resourceType: a.resourceType,
        outcome: a.outcome,
        correlationId: a.correlationId,
        createdAtIso: a.createdAt.toISOString(),
      }));
    } catch {
      recentAudits = [];
    }
  }

  const projectMetric = (
    allowed: boolean,
    extractor: (
      m: NonNullable<typeof rawMetrics>,
    ) => number,
  ): DashboardMetricAvailability<number> => {
    if (!allowed) {
      return { state: 'permission_restricted' };
    }
    if (!rawMetrics || !dbConnected) {
      return { state: 'unavailable' };
    }
    return { state: 'available', value: extractor(rawMetrics) };
  };

  const canReadAppointments =
    hasStaffPermission(input.caller, 'appointments.read') ||
    hasStaffPermission(input.caller, 'appointments.read_assigned');

  return {
    hospitalCurrentDateIso: todayIst,
    schedulingTimezone: 'Asia/Kolkata',
    metrics: {
      awaitingReviewAppointments: projectMetric(
        hasStaffPermission(input.caller, 'appointments.read'),
        (m) => m.awaitingReviewAppointments,
      ),
      confirmedAppointmentsToday: projectMetric(
        canReadAppointments,
        (m) => m.confirmedAppointmentsToday,
      ),
      pendingRescheduleRequests: projectMetric(
        hasStaffPermission(input.caller, 'appointments.read'),
        (m) => m.pendingRescheduleRequests,
      ),
      pendingCancellationRequests: projectMetric(
        hasStaffPermission(input.caller, 'appointments.read'),
        (m) => m.pendingCancellationRequests,
      ),
      openEnquiries: projectMetric(
        hasStaffPermission(input.caller, 'enquiries.read'),
        (m) => m.openEnquiries,
      ),
      activeVerifiedConsultants: projectMetric(
        hasStaffPermission(input.caller, 'consultants.read'),
        (m) => m.activeVerifiedConsultants,
      ),
    },
    serviceAvailability: {
      databaseConnected: dbConnected,
      appointmentRequestsEnabled: Boolean(
        env.ENABLE_APPOINTMENT_REQUESTS &&
          settings?.appointmentRequestsEnabled,
      ),
      onlineConsultationEnabled: Boolean(settings?.onlineConsultationEnabled),
      patientVerificationOperational: Boolean(
        env.ENABLE_PATIENT_VERIFICATION &&
          env.OTP_HMAC_SECRET &&
          providerChannels.length > 0,
      ),
      emailProviderConfigured: Boolean(
        env.ENABLE_EMAIL_NOTIFICATIONS && env.RESEND_API_KEY,
      ),
    },
    recentAuditActivity: recentAudits,
  };
}

export async function listRolesAndPermissionsMatrix(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
) {
  requireStaffPermission(input.caller, 'roles.read', input.correlationId);
  const repos = uow.getReadRepositories();
  const [rolesWithPermissions, permissionsCatalog] = await Promise.all([
    repos.roles.listAllWithPermissions(),
    repos.roles.listPermissionsCatalog(),
  ]);

  return {
    roles: rolesWithPermissions.map((entry) => ({
      id: entry.role.id,
      code: entry.role.code,
      nameEn: entry.role.nameEn,
      nameTe: entry.role.nameTe,
      descriptionEn: entry.role.descriptionEn,
      descriptionTe: entry.role.descriptionTe,
      isSystemRole: entry.role.isSystemRole,
      isApprovedForUse: entry.role.isApprovedForUse,
      mfaRequired: entry.role.mfaRequired,
      permissions: entry.permissions,
      activeStaffCount: hasStaffPermission(input.caller, 'staff.read')
        ? entry.activeStaffCount
        : null,
    })),
    permissionsCatalog: permissionsCatalog.map((p) => ({
      code: p.code,
      moduleGroup: p.moduleGroup,
      descriptionEn: p.descriptionEn,
      descriptionTe: p.descriptionTe,
      requiresClinicalAuthority: p.requiresClinicalAuthority,
      requiresLegalAuthority: p.requiresLegalAuthority,
    })),
  };
}

export async function queryAuditLogsForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly actorId?: string;
    readonly action?: string;
    readonly resourceType?: string;
    readonly outcome?: 'success' | 'denied' | 'error';
    readonly correlationIdFilter?: string;
    readonly dateFromIso?: string;
    readonly dateToIso?: string;
    readonly limit?: number;
    readonly offset?: number;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
) {
  requireStaffPermission(input.caller, 'audit.read', input.correlationId);

  const dateFrom = input.dateFromIso ? new Date(`${input.dateFromIso}T00:00:00.000Z`) : undefined;
  const dateTo = input.dateToIso ? new Date(`${input.dateToIso}T23:59:59.999Z`) : undefined;

  const res = await uow.getReadRepositories().auditEvents.querySanitizedEvents({
    actorId: input.actorId,
    action: input.action,
    resourceType: input.resourceType,
    outcome: input.outcome,
    correlationId: input.correlationIdFilter,
    dateFrom: dateFrom && !Number.isNaN(dateFrom.getTime()) ? dateFrom : undefined,
    dateTo: dateTo && !Number.isNaN(dateTo.getTime()) ? dateTo : undefined,
    pagination: {
      limit: Math.max(1, Math.min(input.limit ?? 25, 100)),
      offset: Math.max(0, input.offset ?? 0),
    },
  });

  return {
    items: res.items.map((evt) => ({
      id: evt.id,
      actorType: evt.actorType,
      actorId: evt.actorId,
      action: evt.action,
      resourceType: evt.resourceType,
      resourceId: evt.resourceId,
      outcome: evt.outcome,
      correlationId: evt.correlationId,
      sanitizedMetadata: evt.sanitizedChangeMetadata,
      createdAtIso: evt.createdAt.toISOString(),
    })),
    totalCount: res.totalCount,
  };
}

/**
 * Returns ONLY non-secret hospital operational settings, never exposing secrets,
 * database credentials, or external API keys.
 */
export async function getHospitalSettingsFoundation(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
) {
  requireStaffPermission(input.caller, 'settings.read', input.correlationId);
  const env = getServerEnv();
  const repos = uow.getReadRepositories();
  const [settingsRow, bootstrapLock] = await Promise.all([
    repos.hospitalSettings.getByHospitalKey('elite-hospital-tirupati'),
    repos.systemBootstrapLocks.findByKey('initial_super_admin'),
  ]);

  const verificationChannels =
    createDefaultNotificationProviderRegistry(env).getOperationalVerificationChannels();

  return {
    hospitalIdentity: {
      brandName: settingsRow?.hospitalName ?? HOSPITAL_CONFIG.brandName,
      teluguName: settingsRow?.teluguName ?? HOSPITAL_CONFIG.teluguName,
      generalTelephoneDisplay:
        settingsRow?.generalTelephoneDisplay ?? HOSPITAL_CONFIG.contact.primaryDisplay,
      approvedAddressEn:
        settingsRow?.approvedAddress.en ?? HOSPITAL_CONFIG.address.formatted.en,
      approvedAddressTe:
        settingsRow?.approvedAddress.te ?? HOSPITAL_CONFIG.address.formatted.te,
      schedulingTimezone: HOSPITAL_CONFIG.timezone,
      verificationStatus: settingsRow?.verificationStatus ?? 'provisional',
    },
    opdConfiguration: {
      generalOpeningInfo:
        settingsRow?.generalOpeningInfo ?? HOSPITAL_CONFIG.opdSchedule.operatingDays,
      generalOpdInfo: settingsRow?.generalOpdInfo ?? {
        en: '9:30 AM – 1:30 PM | 4:00 PM – 7:30 PM',
        te: '9:30 AM – 1:30 PM | 4:00 PM – 7:30 PM',
      },
      bookingWindowDays:
        settingsRow?.bookingWindowDays ?? env.APPOINTMENT_BOOKING_WINDOW_DAYS,
      appointmentRequestsEnabled:
        settingsRow?.appointmentRequestsEnabled ?? false,
      onlineConsultationEnabled: settingsRow?.onlineConsultationEnabled ?? false,
      settingsVersion: settingsRow?.version ?? null,
    },
    securityAndFeatureFlags: {
      canEditSettings: hasStaffPermission(input.caller, 'settings.manage'),
      environment: env.NEXT_PUBLIC_APP_ENV,
      appointmentRequestsEnvEnabled: env.ENABLE_APPOINTMENT_REQUESTS,
      patientVerificationEnabled: env.ENABLE_PATIENT_VERIFICATION,
      patientStatusLookupEnabled: env.ENABLE_PATIENT_STATUS_LOOKUP,
      selfServiceCancellationEnabled: env.ENABLE_SELF_SERVICE_CANCELLATION,
      rescheduleRequestsEnabled: env.ENABLE_RESCHEDULE_REQUESTS,
      generalEnquiriesEnabled: env.ENABLE_GENERAL_ENQUIRIES,
      externalAiEnabled: env.ENABLE_EXTERNAL_AI,
      n8nWebhooksEnabled: env.ENABLE_N8N_WEBHOOKS,
      operationalVerificationChannels: verificationChannels,
      staffIdleTimeoutMinutes: env.STAFF_SESSION_IDLE_MINUTES,
      staffAbsoluteSessionHours: env.STAFF_SESSION_ABSOLUTE_HOURS,
      staffMinPasswordLength: env.STAFF_PASSWORD_MIN_LENGTH,
      mfaKeyConfigured: Boolean(env.STAFF_MFA_ENCRYPTION_KEY),
      initialBootstrapLocked: Boolean(bootstrapLock),
    },
  };
}

export async function updateHospitalSettingsFoundation(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly expectedVersion: number;
    readonly appointmentRequestsEnabled?: boolean;
    readonly onlineConsultationEnabled?: boolean;
    readonly bookingWindowDays?: number;
    readonly generalOpeningInfo?: LocalizedText;
    readonly generalOpdInfo?: LocalizedText;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
) {
  requireStaffPermission(input.caller, 'settings.manage', input.correlationId);
  requireRecentStaffAuthentication(input.caller, {
    correlationId: input.correlationId,
    clock: input.clock,
  });

  if (
    input.bookingWindowDays !== undefined &&
    (input.bookingWindowDays < 1 || input.bookingWindowDays > 180)
  ) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Booking window must be between 1 and 180 days.',
    });
  }

  return uow.inTransaction(
    { correlationId: input.correlationId, isolationLevel: 'read committed' },
    async (repos) => {
      const updated = await repos.adminQueries.updateHospitalSettings({
        hospitalKey: 'elite-hospital-tirupati',
        expectedVersion: input.expectedVersion,
        appointmentRequestsEnabled: input.appointmentRequestsEnabled,
        onlineConsultationEnabled: input.onlineConsultationEnabled,
        bookingWindowDays: input.bookingWindowDays,
        generalOpeningInfo: input.generalOpeningInfo,
        generalOpdInfo: input.generalOpdInfo,
      });

      await repos.auditEvents.append({
        actorType: resolveAuditActorTypeFromRoles(input.caller.roles),
        actorId: input.caller.staff.id,
        action: 'hospital_settings.updated',
        resourceType: 'hospital_settings',
        resourceId: updated.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          version: updated.version,
          appointmentRequestsEnabled: updated.appointmentRequestsEnabled,
          onlineConsultationEnabled: updated.onlineConsultationEnabled,
          bookingWindowDays: updated.bookingWindowDays,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return updated;
    },
  );
}

/**
 * Permission-aware deterministic database search across enabled internal scopes.
 * Never performs unrestricted patient phone/name scans and never queries external AI.
 */
export async function executeAuthorisedAdminSearch(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly query: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
) {
  const q = input.query.trim();
  if (q.length < 2) {
    return {
      query: q,
      appointments: [],
      consultants: [],
      specialities: [],
      staff: [],
      enquiries: [],
    };
  }

  const repos = uow.getReadRepositories();

  const canReadAllAppts = hasStaffPermission(input.caller, 'appointments.read');
  const canReadOwnAppts =
    hasStaffPermission(input.caller, 'appointments.read_assigned') &&
    Boolean(input.caller.staff.linkedConsultantId);

  const [appointments, consultants, specialities, staffRes, enquiries] =
    await Promise.all([
      canReadAllAppts
        ? repos.adminQueries.searchAuthorisedAppointments({ query: q, limit: 5 })
        : canReadOwnAppts
          ? repos.adminQueries.searchAuthorisedAppointments({
              query: q,
              assignedConsultantIdFilter:
                input.caller.staff.linkedConsultantId ?? undefined,
              limit: 5,
            })
          : Promise.resolve([]),
      hasStaffPermission(input.caller, 'consultants.read')
        ? repos.adminQueries.searchConsultants({ query: q, limit: 5 })
        : Promise.resolve([]),
      hasStaffPermission(input.caller, 'content.read')
        ? repos.adminQueries.searchSpecialities({ query: q, limit: 5 })
        : Promise.resolve([]),
      hasStaffPermission(input.caller, 'staff.read')
        ? repos.staffAccounts.listDirectory({
            search: q,
            pagination: { limit: 5, offset: 0 },
          })
        : Promise.resolve({ items: [], totalCount: 0 }),
      hasStaffPermission(input.caller, 'enquiries.read')
        ? repos.adminQueries.searchEnquiries({ query: q, limit: 5 })
        : Promise.resolve([]),
    ]);

  return {
    query: q,
    appointments: appointments.map((a) => ({
      id: a.id,
      referenceCode: a.referenceCode,
      status: a.status,
      preferredDate: a.preferredDate,
    })),
    consultants,
    specialities,
    staff: staffRes.items.map((item) => ({
      id: item.account.id,
      fullName: item.account.fullName,
      workEmail: item.account.workEmail,
      accountStatus: item.account.accountStatus,
    })),
    enquiries,
  };
}
