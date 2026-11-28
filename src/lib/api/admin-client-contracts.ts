import type {
  AdminDashboardSummaryDTO,
  AuthenticatedStaffContext,
  SanitizedStaffSessionSummaryDTO,
  StaffAccountStatus,
  StaffDirectoryItemDTO,
} from '@/domain/admin/types';
import {
  ApiClientError,
  type ApiEnvelopeSuccess,
  type ClientRequestOptions,
} from '@/lib/api/client-contracts';
import type { DomainErrorCode } from '@/domain/errors';
import type { Locale, LocalizedText } from '@/types/i18n';

export async function adminFetch<T>(
  url: string,
  init: RequestInit,
  options?: ClientRequestOptions,
): Promise<ApiEnvelopeSuccess<T>> {
  const timeoutMs = options?.timeoutMs ?? 12_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const forwardAbort = () => controller.abort();
  if (options?.signal) {
    if (options.signal.aborted) {
      clearTimeout(timer);
      throw new ApiClientError({
        code: 'REQUEST_TIMEOUT',
        message: 'Request cancelled.',
        httpStatus: 0,
      });
    }
    options.signal.addEventListener('abort', forwardAbort, { once: true });
  }

  const fetchFn = options?.fetchImpl ?? fetch;

  try {
    const response = await fetchFn(url, {
      ...init,
      credentials: 'same-origin',
      signal: controller.signal,
    });

    const parsed = (await response.json().catch(() => null)) as {
      success?: boolean;
      data?: T;
      correlationId?: string;
      error?: {
        code?: DomainErrorCode;
        message?: string;
        fieldErrors?: ReadonlyArray<{ field: string; message: string }>;
      };
    } | null;

    if (!parsed || typeof parsed !== 'object') {
      throw new ApiClientError({
        code: 'INVALID_RESPONSE',
        message: 'Unexpected response from hospital administration server.',
        httpStatus: response.status,
      });
    }

    if (!response.ok || parsed.success !== true) {
      throw new ApiClientError({
        code: parsed.error?.code ?? 'INTERNAL_ERROR',
        message:
          parsed.error?.message ??
          'Unable to complete administrative action right now.',
        httpStatus: response.status,
        correlationId: parsed.correlationId,
        fieldErrors: parsed.error?.fieldErrors,
      });
    }

    return parsed as ApiEnvelopeSuccess<T>;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError({
        code: 'REQUEST_TIMEOUT',
        message: 'Administration server request timed out.',
        httpStatus: 0,
      });
    }
    throw new ApiClientError({
      code: 'NETWORK_ERROR',
      message: 'Network connection error while contacting administration services.',
      httpStatus: 0,
    });
  } finally {
    clearTimeout(timer);
    if (options?.signal) {
      options.signal.removeEventListener('abort', forwardAbort);
    }
  }
}

export async function loginAdminStaff(
  payload: { readonly loginIdentifier: string; readonly password: string; readonly locale?: Locale },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<
    | { readonly status: 'authenticated'; readonly expiresAtIso: string }
    | {
        readonly status: 'mfa_verification_required' | 'mfa_enrolment_required';
        readonly pendingExpiresAtIso: string;
      }
  >(
    '/api/v1/admin/auth/login',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function verifyAdminMfaTotp(
  code: string,
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{ readonly verified: true; readonly expiresAtIso: string }>(
    '/api/v1/admin/auth/mfa/verify',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    },
    options,
  );
  return res.data;
}

export async function verifyAdminMfaRecoveryCode(
  code: string,
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{
    readonly verified: true;
    readonly expiresAtIso: string;
    readonly remainingRecoveryCodes?: number;
  }>(
    '/api/v1/admin/auth/mfa/recovery',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    },
    options,
  );
  return res.data;
}

export async function enrolAdminMfa(options?: ClientRequestOptions) {
  const res = await adminFetch<{
    readonly manualEntryKey: string;
    readonly otpauthUri: string;
    readonly issuer: string;
  }>('/api/v1/admin/auth/mfa/enrol', { method: 'POST' }, options);
  return res.data;
}

export async function activateAdminMfa(code: string, options?: ClientRequestOptions) {
  const res = await adminFetch<{
    readonly activated: true;
    readonly recoveryCodes: ReadonlyArray<string>;
    readonly expiresAtIso: string;
  }>(
    '/api/v1/admin/auth/mfa/activate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    },
    options,
  );
  return res.data;
}

export async function regenerateAdminRecoveryCodes(
  currentPassword: string,
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{ readonly recoveryCodes: ReadonlyArray<string> }>(
    '/api/v1/admin/auth/mfa/recovery-codes',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword }),
    },
    options,
  );
  return res.data;
}

export async function logoutAdminStaff(options?: ClientRequestOptions) {
  const res = await adminFetch<{ readonly terminated: true }>(
    '/api/v1/admin/auth/logout',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    },
    options,
  );
  return res.data;
}

export async function fetchAdminSession(options?: ClientRequestOptions) {
  const res = await adminFetch<AuthenticatedStaffContext>(
    '/api/v1/admin/auth/session',
    { method: 'GET' },
    options,
  );
  return res.data;
}

export async function changeAdminPassword(
  payload: { readonly currentPassword: string; readonly newPassword: string },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{
    readonly passwordUpdated: true;
    readonly expiresAtIso: string;
    readonly revokedOtherSessionsCount: number;
  }>(
    '/api/v1/admin/auth/password/change',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function requestAdminPasswordRecovery(
  loginIdentifier: string,
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{ readonly accepted: true; readonly message: string }>(
    '/api/v1/admin/auth/password/recovery',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginIdentifier }),
    },
    options,
  );
  return res.data;
}

export async function completeAdminPasswordReset(
  payload: { readonly token: string; readonly newPassword: string },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{ readonly resetCompleted: true }>(
    '/api/v1/admin/auth/password/reset',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function acceptAdminStaffInvitation(
  payload: { readonly token: string; readonly password: string },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<
    | { readonly outcome: 'activated'; readonly expiresAtIso: string }
    | { readonly outcome: 'mfa_enrolment_required'; readonly pendingExpiresAtIso: string }
  >(
    '/api/v1/admin/staff/invitations/accept',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function fetchAdminDashboardSummary(options?: ClientRequestOptions) {
  const res = await adminFetch<AdminDashboardSummaryDTO>(
    '/api/v1/admin/dashboard/summary',
    { method: 'GET' },
    options,
  );
  return res.data;
}

export async function fetchAdminStaffDirectory(
  params: {
    readonly search?: string;
    readonly status?: StaffAccountStatus | '';
    readonly role?: string;
    readonly limit?: number;
    readonly offset?: number;
  },
  options?: ClientRequestOptions,
) {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.status) qs.set('status', params.status);
  if (params.role) qs.set('role', params.role);
  if (params.limit !== undefined) qs.set('limit', String(params.limit));
  if (params.offset !== undefined) qs.set('offset', String(params.offset));

  const res = await adminFetch<{
    readonly items: ReadonlyArray<StaffDirectoryItemDTO>;
    readonly totalCount: number;
  }>(`/api/v1/admin/staff?${qs.toString()}`, { method: 'GET' }, options);
  return res.data;
}

export async function createAdminStaffInvitation(
  payload: {
    readonly fullName: string;
    readonly workEmail: string;
    readonly workPhone?: string | null;
    readonly roleCode: string;
    readonly linkedConsultantId?: string | null;
    readonly preferredLocale?: Locale;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{
    readonly staff: StaffDirectoryItemDTO;
    readonly invitationId: string;
    readonly expiresAtIso: string;
    readonly deliveryState: 'PENDING_MANUAL_HANDOFF' | 'DISPATCHED';
    readonly manualOnboardingPathWithFragment: string | null;
  }>(
    '/api/v1/admin/staff/invitations',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function transitionAdminStaffStatus(
  staffId: string,
  payload: {
    readonly nextStatus: StaffAccountStatus;
    readonly expectedVersion: number;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<StaffDirectoryItemDTO>(
    `/api/v1/admin/staff/${encodeURIComponent(staffId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'transition_status', ...payload }),
    },
    options,
  );
  return res.data;
}

export async function assignAdminStaffRoles(
  staffId: string,
  payload: {
    readonly roleCodes: ReadonlyArray<string>;
    readonly expectedVersion: number;
    readonly linkedConsultantId?: string | null;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<StaffDirectoryItemDTO>(
    `/api/v1/admin/staff/${encodeURIComponent(staffId)}/roles`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function issueAdminInternalResetToken(
  staffId: string,
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{
    readonly resetPathWithFragment: string;
    readonly expiresAtIso: string;
  }>(
    `/api/v1/admin/staff/${encodeURIComponent(staffId)}/recovery-token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    },
    options,
  );
  return res.data;
}

export async function revokeTargetStaffMfa(
  staffId: string,
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{ readonly mfaRevoked: true }>(
    `/api/v1/admin/staff/${encodeURIComponent(staffId)}/mfa-revoke`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    },
    options,
  );
  return res.data;
}

export async function fetchAdminSessions(
  staffId?: string,
  options?: ClientRequestOptions,
) {
  const qs = staffId ? `?staffId=${encodeURIComponent(staffId)}` : '';
  const res = await adminFetch<{
    readonly items: ReadonlyArray<SanitizedStaffSessionSummaryDTO>;
  }>(`/api/v1/admin/sessions${qs}`, { method: 'GET' }, options);
  return res.data;
}

export async function revokeAdminSessions(
  payload: {
    readonly scope: 'single_session' | 'other_own_sessions' | 'all_for_staff';
    readonly sessionId?: string;
    readonly targetStaffId?: string;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{ readonly revokedCount: number }>(
    '/api/v1/admin/sessions/revoke',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function fetchAdminAuditLogs(
  params: {
    readonly action?: string;
    readonly resourceType?: string;
    readonly outcome?: string;
    readonly correlationId?: string;
    readonly dateFrom?: string;
    readonly dateTo?: string;
    readonly limit?: number;
    readonly offset?: number;
  },
  options?: ClientRequestOptions,
) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v));
  }
  const res = await adminFetch<{
    readonly items: ReadonlyArray<{
      readonly id: string;
      readonly actorType: string;
      readonly actorId: string | null;
      readonly action: string;
      readonly resourceType: string;
      readonly resourceId: string | null;
      readonly outcome: 'success' | 'denied' | 'error';
      readonly correlationId: string;
      readonly sanitizedMetadata: Record<string, string | number | boolean | null>;
      readonly createdAtIso: string;
    }>;
    readonly totalCount: number;
  }>(`/api/v1/admin/audit-logs?${qs.toString()}`, { method: 'GET' }, options);
  return res.data;
}

export async function updateAdminOwnProfile(
  payload: {
    readonly fullName: string;
    readonly workPhone?: string | null;
    readonly preferredLocale: Locale;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<StaffDirectoryItemDTO>(
    '/api/v1/admin/profile',
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function patchAdminHospitalSettings(
  payload: {
    readonly expectedVersion: number;
    readonly appointmentRequestsEnabled?: boolean;
    readonly onlineConsultationEnabled?: boolean;
    readonly bookingWindowDays?: number;
    readonly generalOpeningInfo?: LocalizedText;
    readonly generalOpdInfo?: LocalizedText;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<unknown>(
    '/api/v1/admin/settings',
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function searchAdminWorkspace(
  query: string,
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{
    readonly query: string;
    readonly appointments: ReadonlyArray<{
      readonly id: string;
      readonly referenceCode: string;
      readonly status: string;
      readonly preferredDate: string;
    }>;
    readonly consultants: ReadonlyArray<{
      readonly id: string;
      readonly slug: string;
      readonly fullName: string;
      readonly verificationStatus: string;
      readonly publicationStatus: string;
    }>;
    readonly specialities: ReadonlyArray<{
      readonly id: string;
      readonly slug: string;
      readonly nameEn: string;
    }>;
    readonly staff: ReadonlyArray<{
      readonly id: string;
      readonly fullName: string;
      readonly workEmail: string;
      readonly accountStatus: StaffAccountStatus;
    }>;
    readonly enquiries: ReadonlyArray<{
      readonly id: string;
      readonly referenceCode: string;
      readonly category: string;
      readonly status: string;
    }>;
  }>(`/api/v1/admin/search?q=${encodeURIComponent(query)}`, { method: 'GET' }, options);
  return res.data;
}
