import type {
  AdminAppointmentDetailDTO,
  AdminAppointmentListItemDTO,
  AdminCalendarEventDTO,
  AdminCalendarScheduleSummaryDTO,
  AdminEnquiryDetailDTO,
  AdminEnquiryListItemDTO,
  AppointmentLifecycleStatus,
  AppointmentOperationalNoteCategory,
  AppointmentOperationalReportDTO,
  AppointmentQueueStatus,
  AppointmentRequestSource,
  ConsultationSessionPreference,
  ConsultationTypeCode,
  EnquiryCategoryCode,
  EnquiryResponseChannel,
  EnquiryStatusCode,
  PatientChangeRequestStatus,
  PatientChangeRequestType,
  PublicAppointmentDTO,
  ReceptionAssistedRequestSource,
} from '@/domain/appointments/types';
import type { ClientRequestOptions } from '@/lib/api/client-contracts';
import type { SpecialitySlug } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';
import { adminFetch } from './admin-client-contracts';

export async function fetchAdminAppointmentsDirectory(
  params?: {
    readonly search?: string;
    readonly status?: AppointmentLifecycleStatus;
    readonly requestSource?: AppointmentRequestSource;
    readonly specialityId?: string;
    readonly consultantId?: string;
    readonly preferredDate?: string;
    readonly session?: ConsultationSessionPreference;
    readonly onlyPendingChangeRequests?: boolean;
    readonly onlyUnassigned?: boolean;
    readonly limit?: number;
    readonly offset?: number;
  },
  options?: ClientRequestOptions,
) {
  const sp = new URLSearchParams();
  if (params?.search) sp.set('search', params.search);
  if (params?.status) sp.set('status', params.status);
  if (params?.requestSource) sp.set('requestSource', params.requestSource);
  if (params?.specialityId) sp.set('specialityId', params.specialityId);
  if (params?.consultantId) sp.set('consultantId', params.consultantId);
  if (params?.preferredDate) sp.set('preferredDate', params.preferredDate);
  if (params?.session) sp.set('session', params.session);
  if (params?.onlyPendingChangeRequests) sp.set('onlyPendingChangeRequests', 'true');
  if (params?.onlyUnassigned) sp.set('onlyUnassigned', 'true');
  if (params?.limit) sp.set('limit', String(params.limit));
  if (params?.offset !== undefined) sp.set('offset', String(params.offset));

  const res = await adminFetch<{
    readonly items: ReadonlyArray<AdminAppointmentListItemDTO>;
    readonly totalCount: number;
    readonly specialities: ReadonlyArray<{
      readonly id: string;
      readonly slug: string;
      readonly name: LocalizedText;
    }>;
    readonly consultants: ReadonlyArray<{
      readonly id: string;
      readonly displayName: string;
      readonly primarySpecialityId: string;
      readonly additionalSpecialityIds: ReadonlyArray<string>;
    }>;
    readonly scopeMode: 'full' | 'consultant_scoped';
  }>(`/api/v1/admin/appointments?${sp.toString()}`, { method: 'GET' }, options);

  return res.data;
}

export async function createReceptionAssistedAppointmentApi(
  payload: {
    readonly idempotencyKey: string;
    readonly patientFullName: string;
    readonly patientPhone: string;
    readonly patientEmail?: string;
    readonly isRepresentedPatient: boolean;
    readonly representativeName?: string;
    readonly representativeRelationship?:
      | 'parent'
      | 'guardian'
      | 'family_carer'
      | 'authorised_representative';
    readonly specialitySlug: SpecialitySlug;
    readonly requestedConsultantId?: string | null;
    readonly consultationType: ConsultationTypeCode;
    readonly requestSource: ReceptionAssistedRequestSource;
    readonly preferredDate: string;
    readonly preferredSession: ConsultationSessionPreference;
    readonly preferredLanguage: Locale;
    readonly privacyAcknowledged: true;
    readonly privacyPolicyVersionTag: string;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{ readonly appointment: PublicAppointmentDTO }>(
    '/api/v1/admin/appointments',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data.appointment;
}

export async function fetchAdminAppointmentDetail(
  appointmentId: string,
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<AdminAppointmentDetailDTO>(
    `/api/v1/admin/appointments/${encodeURIComponent(appointmentId)}`,
    { method: 'GET' },
    options,
  );
  return res.data;
}

export async function patchAdminAppointmentAction(
  appointmentId: string,
  payload:
    | { readonly action: 'move_to_review'; readonly expectedVersion: number }
    | {
        readonly action: 'assign_consultant';
        readonly expectedVersion: number;
        readonly consultantId: string;
      }
    | {
        readonly action: 'correct_patient_contact';
        readonly expectedPatientVersion: number;
        readonly fullName?: string;
        readonly phone?: string;
        readonly email?: string | null;
        readonly preferredLanguage?: Locale;
      },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<AdminAppointmentDetailDTO>(
    `/api/v1/admin/appointments/${encodeURIComponent(appointmentId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function confirmAdminAppointmentApi(
  appointmentId: string,
  payload: {
    readonly expectedVersion: number;
    readonly consultantId: string;
    readonly confirmedDate: string;
    readonly sessionId: 'morning' | 'evening';
    readonly allocationMode: 'exact_slot' | 'session_capacity';
    readonly startTime24?: string;
    readonly endTime24?: string;
    readonly documentedReceptionConfirmation?: boolean;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<AdminAppointmentDetailDTO>(
    `/api/v1/admin/appointments/${encodeURIComponent(appointmentId)}/confirm`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function rescheduleAdminAppointmentApi(
  appointmentId: string,
  payload:
    | {
        readonly mode: 'propose';
        readonly expectedAppointmentVersion: number;
        readonly proposedConsultantId: string;
        readonly proposedDate: string;
        readonly proposedSession: 'morning' | 'evening';
        readonly allocationMode: 'exact_slot' | 'session_capacity';
        readonly startTime24?: string;
        readonly endTime24?: string;
        readonly reasonCode?: string | null;
      }
    | {
        readonly mode: 'withdraw';
        readonly expectedAppointmentVersion: number;
        readonly proposalId: string;
        readonly expectedProposalVersion: number;
      }
    | {
        readonly mode: 'finalize';
        readonly expectedAppointmentVersion: number;
        readonly proposalId?: string;
        readonly newConsultantId?: string;
        readonly newDate?: string;
        readonly newSession?: 'morning' | 'evening';
        readonly allocationMode?: 'exact_slot' | 'session_capacity';
        readonly startTime24?: string;
        readonly endTime24?: string;
      },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<AdminAppointmentDetailDTO>(
    `/api/v1/admin/appointments/${encodeURIComponent(appointmentId)}/reschedule`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function cancelAdminAppointmentApi(
  appointmentId: string,
  payload: {
    readonly expectedVersion: number;
    readonly outcome: 'CANCELLED' | 'DECLINED';
    readonly reasonCode?: string | null;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<AdminAppointmentDetailDTO>(
    `/api/v1/admin/appointments/${encodeURIComponent(appointmentId)}/cancel`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function checkInAdminAppointmentApi(
  appointmentId: string,
  payload: {
    readonly action: 'check_in' | 'call_queue';
    readonly expectedVersion: number;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<AdminAppointmentDetailDTO>(
    `/api/v1/admin/appointments/${encodeURIComponent(appointmentId)}/check-in`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function completeAdminAppointmentApi(
  appointmentId: string,
  payload: {
    readonly outcome: 'COMPLETED' | 'NO_SHOW';
    readonly expectedVersion: number;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<AdminAppointmentDetailDTO>(
    `/api/v1/admin/appointments/${encodeURIComponent(appointmentId)}/complete`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function addAdminAppointmentNoteApi(
  appointmentId: string,
  payload: {
    readonly noteCategory: AppointmentOperationalNoteCategory;
    readonly noteText: string;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{
    readonly note: AdminAppointmentDetailDTO['operationalNotes'][number];
  }>(
    `/api/v1/admin/appointments/${encodeURIComponent(appointmentId)}/notes`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data.note;
}

export async function fetchAdminCalendarWindow(
  params: {
    readonly dateIso: string;
    readonly viewMode: 'day' | 'week' | 'month';
    readonly specialityId?: string;
    readonly consultantId?: string;
  },
  options?: ClientRequestOptions,
) {
  const sp = new URLSearchParams({
    dateIso: params.dateIso,
    viewMode: params.viewMode,
  });
  if (params.specialityId) sp.set('specialityId', params.specialityId);
  if (params.consultantId) sp.set('consultantId', params.consultantId);

  const res = await adminFetch<{
    readonly viewMode: 'day' | 'week' | 'month';
    readonly dateFromIso: string;
    readonly dateToIso: string;
    readonly dates: ReadonlyArray<string>;
    readonly events: ReadonlyArray<AdminCalendarEventDTO>;
    readonly scheduleSummaries: ReadonlyArray<AdminCalendarScheduleSummaryDTO>;
    readonly specialities: ReadonlyArray<{
      readonly id: string;
      readonly slug: string;
      readonly name: LocalizedText;
    }>;
    readonly consultants: ReadonlyArray<{
      readonly id: string;
      readonly displayName: string;
    }>;
  }>(`/api/v1/admin/appointments/calendar?${sp.toString()}`, { method: 'GET' }, options);

  return res.data;
}

export async function fetchAdminChangeRequests(
  params?: {
    readonly requestType?: PatientChangeRequestType;
    readonly status?: PatientChangeRequestStatus;
    readonly limit?: number;
    readonly offset?: number;
  },
  options?: ClientRequestOptions,
) {
  const sp = new URLSearchParams();
  if (params?.requestType) sp.set('requestType', params.requestType);
  if (params?.status) sp.set('status', params.status);
  if (params?.limit) sp.set('limit', String(params.limit));
  if (params?.offset !== undefined) sp.set('offset', String(params.offset));

  const res = await adminFetch<{
    readonly totalCount: number;
    readonly items: ReadonlyArray<{
      readonly id: string;
      readonly appointmentId: string;
      readonly referenceCode: string;
      readonly appointmentStatus: AppointmentLifecycleStatus;
      readonly requestType: PatientChangeRequestType;
      readonly status: PatientChangeRequestStatus;
      readonly requestedAlternativeDate: string | null;
      readonly requestedAlternativeSession: ConsultationSessionPreference | null;
      readonly patientName: string;
      readonly maskedPhone: string;
      readonly specialityName: LocalizedText | null;
      readonly consultantDisplayName: string | null;
      readonly currentPreferredDate: string;
      readonly currentConfirmedStartAtIso: string | null;
      readonly createdAtIso: string;
      readonly reviewedAtIso: string | null;
      readonly changeRequestVersion: number;
      readonly appointmentVersion: number;
    }>;
  }>(`/api/v1/admin/appointments/change-requests?${sp.toString()}`, { method: 'GET' }, options);
  return res.data;
}

export async function reviewAdminChangeRequestApi(
  changeRequestId: string,
  payload: {
    readonly expectedChangeRequestVersion: number;
    readonly expectedAppointmentVersion: number;
    readonly decision: 'approve' | 'decline';
    readonly reasonCode?: string | null;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{ readonly changeRequest: unknown }>(
    `/api/v1/admin/appointments/change-requests/${encodeURIComponent(changeRequestId)}/review`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function fetchAdminDailyQueue(
  params?: {
    readonly queueDateIst?: string;
    readonly sessionId?: 'morning' | 'evening';
    readonly consultantId?: string;
    readonly queueStatus?: AppointmentQueueStatus;
  },
  options?: ClientRequestOptions,
) {
  const sp = new URLSearchParams();
  if (params?.queueDateIst) sp.set('queueDateIst', params.queueDateIst);
  if (params?.sessionId) sp.set('sessionId', params.sessionId);
  if (params?.consultantId) sp.set('consultantId', params.consultantId);
  if (params?.queueStatus) sp.set('queueStatus', params.queueStatus);

  const res = await adminFetch<{
    readonly queueDateIst: string;
    readonly queueRows: ReadonlyArray<{
      readonly queueEntryId: string;
      readonly queueVersion: number;
      readonly queueNumber: number;
      readonly queueStatus: AppointmentQueueStatus;
      readonly sessionId: 'morning' | 'evening';
      readonly checkedInAtIso: string;
      readonly calledAtIso: string | null;
      readonly completedAtIso: string | null;
      readonly appointmentId: string;
      readonly appointmentVersion: number;
      readonly appointmentStatus: AppointmentLifecycleStatus;
      readonly referenceCode: string;
      readonly patientName: string;
      readonly maskedPhone: string;
      readonly specialityName: LocalizedText | null;
      readonly consultantId: string | null;
      readonly consultantDisplayName: string | null;
      readonly confirmedStartAtIso: string | null;
      readonly confirmedEndAtIso: string | null;
    }>;
    readonly awaitingCheckIn: ReadonlyArray<AdminAppointmentListItemDTO>;
    readonly consultants: ReadonlyArray<{
      readonly id: string;
      readonly displayName: string;
    }>;
  }>(`/api/v1/admin/appointments/queue?${sp.toString()}`, { method: 'GET' }, options);

  return res.data;
}

export async function fetchAdminEnquiriesDirectory(
  params?: {
    readonly status?: EnquiryStatusCode;
    readonly category?: EnquiryCategoryCode;
    readonly assignedStaffId?: string;
    readonly search?: string;
    readonly limit?: number;
    readonly offset?: number;
  },
  options?: ClientRequestOptions,
) {
  const sp = new URLSearchParams();
  if (params?.status) sp.set('status', params.status);
  if (params?.category) sp.set('category', params.category);
  if (params?.assignedStaffId) sp.set('assignedStaffId', params.assignedStaffId);
  if (params?.search) sp.set('search', params.search);
  if (params?.limit) sp.set('limit', String(params.limit));
  if (params?.offset !== undefined) sp.set('offset', String(params.offset));

  const res = await adminFetch<{
    readonly items: ReadonlyArray<AdminEnquiryListItemDTO>;
    readonly totalCount: number;
    readonly assignableStaff: ReadonlyArray<{
      readonly id: string;
      readonly fullName: string;
      readonly roleCodes: ReadonlyArray<string>;
    }>;
  }>(`/api/v1/admin/enquiries?${sp.toString()}`, { method: 'GET' }, options);

  return res.data;
}

export async function patchAdminEnquiryAction(
  enquiryId: string,
  payload:
    | {
        readonly action: 'assign';
        readonly expectedVersion: number;
        readonly assigneeStaffId: string | null;
      }
    | {
        readonly action: 'transition_status';
        readonly expectedVersion: number;
        readonly nextStatus: EnquiryStatusCode;
        readonly reasonCode?: string | null;
      },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{ readonly enquiry: AdminEnquiryDetailDTO }>(
    `/api/v1/admin/enquiries/${encodeURIComponent(enquiryId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data.enquiry;
}

export async function recordAdminEnquiryResponseApi(
  enquiryId: string,
  payload: {
    readonly expectedVersion: number;
    readonly responseChannel: EnquiryResponseChannel;
    readonly responseSummary: string;
    readonly markResponded: boolean;
    readonly queueOutboxReply?: boolean;
  },
  options?: ClientRequestOptions,
) {
  const res = await adminFetch<{ readonly enquiry: AdminEnquiryDetailDTO }>(
    `/api/v1/admin/enquiries/${encodeURIComponent(enquiryId)}/responses`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data.enquiry;
}

export async function fetchAdminAppointmentReport(
  params?: { readonly dateFromIso?: string; readonly dateToIso?: string },
  options?: ClientRequestOptions,
) {
  const sp = new URLSearchParams();
  if (params?.dateFromIso) sp.set('dateFromIso', params.dateFromIso);
  if (params?.dateToIso) sp.set('dateToIso', params.dateToIso);

  const res = await adminFetch<AppointmentOperationalReportDTO>(
    `/api/v1/admin/reports/appointments?${sp.toString()}`,
    { method: 'GET' },
    options,
  );
  return res.data;
}
