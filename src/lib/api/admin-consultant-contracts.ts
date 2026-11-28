import type {
  AdminConsultantDossierDTO,
  AdminConsultantListItemDTO,
  AdminSpecialityGovernanceDTO,
  ConsolidatedScheduleCalendarDTO,
  ConsultantConsultationFeeEntity,
  ConsultantLeaveReasonCategory,
  ConsultantLeaveRequestEntity,
  ConsultantLeaveStatus,
  ConsultantOperationalStatus,
  ConsultantQualificationGovernanceEntity,
  ConsultantRegistrationVerificationState,
  ConsultantSchedulingMode,
  ConsultationCapacityRuleEntity,
  ManagedMediaAssetEntity,
  ScheduleConflictTaskEntity,
} from '@/domain/admin/consultant-types';
import type {
  AppointmentEntity,
  ConsultantScheduleEntity,
  ConsultationTypeCode,
  HospitalClosureEntity,
  HospitalSettingsRecord,
  PublicationState,
  ScheduleExceptionEntity,
  ScheduleExceptionType,
} from '@/domain/appointments/types';
import type { ClientRequestOptions } from '@/lib/api/client-contracts';
import type { VerificationStatus } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';
import { adminFetch } from './admin-client-contracts';

export async function fetchAdminConsultants(
  params?: {
    readonly search?: string;
    readonly specialityId?: string;
    readonly verificationStatus?: VerificationStatus;
    readonly publicationStatus?: PublicationState;
    readonly operationalStatus?: ConsultantOperationalStatus;
    readonly sortBy?: 'display_order' | 'name_asc' | 'updated_desc';
    readonly limit?: number;
    readonly offset?: number;
  },
  options?: ClientRequestOptions,
) {
  const sp = new URLSearchParams();
  if (params?.search) sp.set('search', params.search);
  if (params?.specialityId) sp.set('specialityId', params.specialityId);
  if (params?.verificationStatus) sp.set('verificationStatus', params.verificationStatus);
  if (params?.publicationStatus) sp.set('publicationStatus', params.publicationStatus);
  if (params?.operationalStatus) sp.set('operationalStatus', params.operationalStatus);
  if (params?.sortBy) sp.set('sortBy', params.sortBy);
  if (params?.limit) sp.set('limit', String(params.limit));
  if (params?.offset) sp.set('offset', String(params.offset));
  const qs = sp.toString();
  return adminFetch<{
    readonly items: ReadonlyArray<AdminConsultantListItemDTO>;
    readonly totalCount: number;
  }>(`/api/v1/admin/consultants${qs ? `?${qs}` : ''}`, { method: 'GET' }, options);
}

export async function fetchAdminConsultantDossier(
  consultantId: string,
  options?: ClientRequestOptions,
) {
  return adminFetch<AdminConsultantDossierDTO>(
    `/api/v1/admin/consultants/${encodeURIComponent(consultantId)}`,
    { method: 'GET' },
    options,
  );
}

export async function createAdminConsultant(
  payload: Record<string, unknown>,
  options?: ClientRequestOptions,
) {
  return adminFetch<AdminConsultantDossierDTO>(
    '/api/v1/admin/consultants',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function patchAdminConsultant(
  consultantId: string,
  payload: Record<string, unknown>,
  options?: ClientRequestOptions,
) {
  return adminFetch<unknown>(
    `/api/v1/admin/consultants/${encodeURIComponent(consultantId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function verifyAdminConsultantRegistration(
  consultantId: string,
  payload: {
    readonly expectedVersion: number;
    readonly registrationVerificationState: ConsultantRegistrationVerificationState;
    readonly registrationNumber: string | null;
    readonly registrationAuthority: string | null;
    readonly verificationSource: string;
    readonly internalVerificationNotes: string | null;
    readonly registrationDisplayApproved: boolean;
    readonly reverificationDueAtIso?: string | null;
  },
  options?: ClientRequestOptions,
) {
  return adminFetch<AdminConsultantDossierDTO>(
    `/api/v1/admin/consultants/${encodeURIComponent(consultantId)}/verify`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function postAdminConsultantQualification(
  consultantId: string,
  payload: {
    readonly degreeName: string;
    readonly institution?: string | null;
    readonly completionYear?: number | null;
    readonly trainingNote?: LocalizedText | null;
    readonly displayOrder?: number;
  },
  options?: ClientRequestOptions,
) {
  return adminFetch<ConsultantQualificationGovernanceEntity>(
    `/api/v1/admin/consultants/${encodeURIComponent(consultantId)}/qualifications`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function patchAdminConsultantQualifications(
  consultantId: string,
  payload: Record<string, unknown>,
  options?: ClientRequestOptions,
) {
  return adminFetch<unknown>(
    `/api/v1/admin/consultants/${encodeURIComponent(consultantId)}/qualifications`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function deleteAdminConsultantQualification(
  consultantId: string,
  qualificationId: string,
  options?: ClientRequestOptions,
) {
  return adminFetch<{ readonly deleted: boolean }>(
    `/api/v1/admin/consultants/${encodeURIComponent(consultantId)}/qualifications?qualificationId=${encodeURIComponent(qualificationId)}`,
    { method: 'DELETE' },
    options,
  );
}

export async function postAdminConsultantFee(
  consultantId: string,
  payload: {
    readonly feeId?: string;
    readonly expectedVersion?: number;
    readonly consultationType: ConsultationTypeCode;
    readonly amountMinorUnits: number;
    readonly effectiveStartDate: string;
    readonly effectiveEndDate?: string | null;
  },
  options?: ClientRequestOptions,
) {
  return adminFetch<ConsultantConsultationFeeEntity>(
    `/api/v1/admin/consultants/${encodeURIComponent(consultantId)}/fees`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function patchApproveConsultantFee(
  consultantId: string,
  payload: {
    readonly feeId: string;
    readonly expectedVersion: number;
    readonly decision: 'approve' | 'reject';
    readonly approvedForPublic: boolean;
  },
  options?: ClientRequestOptions,
) {
  return adminFetch<ConsultantConsultationFeeEntity>(
    `/api/v1/admin/consultants/${encodeURIComponent(consultantId)}/fees`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function postConsultantPublicationAction(
  consultantId: string,
  action: 'publish' | 'unpublish' | 'archive',
  expectedVersion: number,
  options?: ClientRequestOptions,
) {
  return adminFetch<unknown>(
    `/api/v1/admin/consultants/${encodeURIComponent(consultantId)}/${action}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedVersion }),
    },
    options,
  );
}

export async function fetchAdminSpecialities(options?: ClientRequestOptions) {
  return adminFetch<ReadonlyArray<AdminSpecialityGovernanceDTO>>(
    '/api/v1/admin/specialities',
    { method: 'GET' },
    options,
  );
}

export async function fetchAdminSpecialityDetail(
  specialityId: string,
  options?: ClientRequestOptions,
) {
  return adminFetch<AdminSpecialityGovernanceDTO>(
    `/api/v1/admin/specialities/${encodeURIComponent(specialityId)}`,
    { method: 'GET' },
    options,
  );
}

export async function patchAdminSpeciality(
  specialityId: string,
  payload: Record<string, unknown>,
  options?: ClientRequestOptions,
) {
  return adminFetch<AdminSpecialityGovernanceDTO>(
    `/api/v1/admin/specialities/${encodeURIComponent(specialityId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function postPublishSpeciality(
  specialityId: string,
  expectedVersion: number,
  publish: boolean,
  options?: ClientRequestOptions,
) {
  return adminFetch<AdminSpecialityGovernanceDTO>(
    `/api/v1/admin/specialities/${encodeURIComponent(specialityId)}/publish`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedVersion, publish }),
    },
    options,
  );
}

export async function fetchAdminMediaAssets(
  category?: string,
  options?: ClientRequestOptions,
) {
  const qs = category ? `?category=${encodeURIComponent(category)}` : '';
  return adminFetch<ReadonlyArray<ManagedMediaAssetEntity>>(
    `/api/v1/admin/media${qs}`,
    { method: 'GET' },
    options,
  );
}

export async function registerAdminMediaAsset(
  payload: {
    readonly assetKey: string;
    readonly objectKey?: string | null;
    readonly category: string;
    readonly mimeType: string;
    readonly byteSize: number;
    readonly width: number;
    readonly height: number;
    readonly altEn: string;
    readonly altTe: string;
    readonly provenance: string;
    readonly consentApproved: boolean;
    readonly publicationEligible: boolean;
  },
  options?: ClientRequestOptions,
) {
  return adminFetch<ManagedMediaAssetEntity>(
    '/api/v1/admin/media',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function fetchConsultantSchedules(
  consultantId: string,
  options?: ClientRequestOptions,
) {
  return adminFetch<{
    readonly schedules: ReadonlyArray<ConsultantScheduleEntity>;
    readonly capacityRules: ReadonlyArray<ConsultationCapacityRuleEntity>;
    readonly exceptions: ReadonlyArray<ScheduleExceptionEntity>;
  }>(
    `/api/v1/admin/consultants/${encodeURIComponent(consultantId)}/schedules`,
    { method: 'GET' },
    options,
  );
}

export async function postConsultantScheduleRule(
  consultantId: string,
  payload: Record<string, unknown>,
  options?: ClientRequestOptions,
) {
  return adminFetch<ConsultantScheduleEntity | ReadonlyArray<ConsultantScheduleEntity>>(
    `/api/v1/admin/consultants/${encodeURIComponent(consultantId)}/schedules`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function patchScheduleRule(
  ruleId: string,
  payload: Record<string, unknown>,
  options?: ClientRequestOptions,
) {
  return adminFetch<{
    readonly rule: ConsultantScheduleEntity;
    readonly conflictTask: ScheduleConflictTaskEntity | null;
  }>(
    `/api/v1/admin/schedules/${encodeURIComponent(ruleId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function fetchConsolidatedScheduleCalendar(
  params: {
    readonly dateFromIso: string;
    readonly dateToIso: string;
    readonly consultantId?: string;
    readonly specialityId?: string;
    readonly consultationType?: ConsultationTypeCode;
  },
  options?: ClientRequestOptions,
) {
  const sp = new URLSearchParams({
    dateFromIso: params.dateFromIso,
    dateToIso: params.dateToIso,
  });
  if (params.consultantId) sp.set('consultantId', params.consultantId);
  if (params.specialityId) sp.set('specialityId', params.specialityId);
  if (params.consultationType) sp.set('consultationType', params.consultationType);
  return adminFetch<ConsolidatedScheduleCalendarDTO>(
    `/api/v1/admin/schedules/calendar?${sp.toString()}`,
    { method: 'GET' },
    options,
  );
}

export async function fetchAdminLeaveRequests(
  params?: {
    readonly consultantId?: string;
    readonly status?: ConsultantLeaveStatus;
  },
  options?: ClientRequestOptions,
) {
  const sp = new URLSearchParams();
  if (params?.consultantId) sp.set('consultantId', params.consultantId);
  if (params?.status) sp.set('status', params.status);
  const qs = sp.toString();
  return adminFetch<ReadonlyArray<ConsultantLeaveRequestEntity>>(
    `/api/v1/admin/schedules/leave-requests${qs ? `?${qs}` : ''}`,
    { method: 'GET' },
    options,
  );
}

export async function submitAdminLeaveRequest(
  payload: {
    readonly consultantId: string;
    readonly leaveStartDate: string;
    readonly leaveEndDate: string;
    readonly isFullDay: boolean;
    readonly startTime24?: string | null;
    readonly endTime24?: string | null;
    readonly reasonCategory: ConsultantLeaveReasonCategory;
  },
  options?: ClientRequestOptions,
) {
  return adminFetch<ConsultantLeaveRequestEntity>(
    '/api/v1/admin/schedules/leave-requests',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function fetchLeaveImpactPreview(
  leaveId: string,
  options?: ClientRequestOptions,
) {
  return adminFetch<{
    readonly leave: ConsultantLeaveRequestEntity;
    readonly overlappingLeaveCount: number;
    readonly affectedScheduleCount: number;
    readonly affectedConfirmedAppointments: ReadonlyArray<AppointmentEntity>;
    readonly affectedPendingProposalCount: number;
  }>(
    `/api/v1/admin/schedules/leave-requests/${encodeURIComponent(leaveId)}/review`,
    { method: 'GET' },
    options,
  );
}

export async function postReviewLeaveRequest(
  leaveId: string,
  expectedVersion: number,
  decision: 'approve' | 'decline' | 'withdraw' | 'cancel',
  options?: ClientRequestOptions,
) {
  return adminFetch<{
    readonly leave: ConsultantLeaveRequestEntity;
    readonly conflictTasksCreated: ReadonlyArray<ScheduleConflictTaskEntity>;
  }>(
    `/api/v1/admin/schedules/leave-requests/${encodeURIComponent(leaveId)}/review`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedVersion, decision }),
    },
    options,
  );
}

export async function fetchScheduleExceptions(
  params?: { readonly consultantId?: string },
  options?: ClientRequestOptions,
) {
  const qs = params?.consultantId
    ? `?consultantId=${encodeURIComponent(params.consultantId)}`
    : '';
  return adminFetch<ReadonlyArray<ScheduleExceptionEntity>>(
    `/api/v1/admin/schedules/exceptions${qs}`,
    { method: 'GET' },
    options,
  );
}

export async function createScheduleException(
  payload: {
    readonly consultantId: string | null;
    readonly exceptionDate: string;
    readonly exceptionType: ScheduleExceptionType;
    readonly sessionScope: 'morning' | 'evening' | 'all';
    readonly overrideStartTime24?: string | null;
    readonly overrideEndTime24?: string | null;
    readonly replacementCapacity?: number | null;
    readonly internalReason?: string | null;
    readonly publicNote?: LocalizedText | null;
  },
  options?: ClientRequestOptions,
) {
  return adminFetch<{
    readonly exception: ScheduleExceptionEntity;
    readonly conflictTask: ScheduleConflictTaskEntity | null;
  }>(
    '/api/v1/admin/schedules/exceptions',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function fetchHospitalClosures(options?: ClientRequestOptions) {
  return adminFetch<ReadonlyArray<HospitalClosureEntity>>(
    '/api/v1/admin/schedules/closures',
    { method: 'GET' },
    options,
  );
}

export async function createHospitalClosure(
  payload: {
    readonly closureDate: string;
    readonly serviceScope: HospitalClosureEntity['serviceScope'];
    readonly specialityId?: string | null;
    readonly sessionId?: 'morning' | 'evening' | null;
    readonly publicInfo?: LocalizedText | null;
    readonly internalReason?: string | null;
  },
  options?: ClientRequestOptions,
) {
  return adminFetch<{
    readonly closure: HospitalClosureEntity;
    readonly conflictTask: ScheduleConflictTaskEntity | null;
  }>(
    '/api/v1/admin/schedules/closures',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function patchHospitalClosure(
  closureId: string,
  isActive: boolean,
  options?: ClientRequestOptions,
) {
  return adminFetch<HospitalClosureEntity>(
    '/api/v1/admin/schedules/closures',
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ closureId, isActive }),
    },
    options,
  );
}

export async function fetchScheduleConflictTasks(
  params?: {
    readonly resolutionStatus?: 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
  },
  options?: ClientRequestOptions,
) {
  const qs = params?.resolutionStatus
    ? `?resolutionStatus=${encodeURIComponent(params.resolutionStatus)}`
    : '';
  return adminFetch<ReadonlyArray<ScheduleConflictTaskEntity>>(
    `/api/v1/admin/schedules/conflicts${qs}`,
    { method: 'GET' },
    options,
  );
}

export async function patchScheduleConflictTask(
  payload: {
    readonly conflictId: string;
    readonly expectedVersion: number;
    readonly nextResolutionStatus: 'IN_REVIEW' | 'RESOLVED';
    readonly appointmentAction?: {
      readonly appointmentId: string;
      readonly expectedAppointmentVersion: number;
      readonly actionType: 'propose_reschedule' | 'cancel';
      readonly proposedConsultantId?: string;
      readonly proposedDate?: string;
      readonly proposedSession?: 'morning' | 'evening';
      readonly reasonCode?: string;
    };
  },
  options?: ClientRequestOptions,
) {
  return adminFetch<ScheduleConflictTaskEntity>(
    '/api/v1/admin/schedules/conflicts',
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export async function fetchScheduleCapacitySettings(
  consultantId?: string,
  options?: ClientRequestOptions,
) {
  const qs = consultantId ? `?consultantId=${encodeURIComponent(consultantId)}` : '';
  return adminFetch<{
    readonly hospitalSettings: HospitalSettingsRecord | null;
    readonly capacityRules: ReadonlyArray<ConsultationCapacityRuleEntity>;
  }>(`/api/v1/admin/schedules/capacity${qs}`, { method: 'GET' }, options);
}

export async function postCapacityOrOpdSettings(
  payload:
    | {
        readonly kind: 'capacity_rule';
        readonly ruleId?: string;
        readonly expectedVersion?: number;
        readonly consultantId: string;
        readonly consultationType: ConsultationTypeCode;
        readonly sessionId: 'morning' | 'evening';
        readonly specificDate?: string | null;
        readonly schedulingMode: ConsultantSchedulingMode;
        readonly maxConfirmedAppointments: number;
        readonly slotDurationMinutes?: number | null;
        readonly effectiveStartDate: string;
        readonly effectiveEndDate?: string | null;
        readonly isActive?: boolean;
      }
    | {
        readonly kind: 'hospital_opd';
        readonly expectedVersion: number;
        readonly appointmentRequestsEnabled?: boolean;
        readonly onlineConsultationEnabled?: boolean;
        readonly bookingWindowDays?: number;
        readonly generalOpeningInfo?: LocalizedText;
        readonly generalOpdInfo?: LocalizedText;
      },
  options?: ClientRequestOptions,
) {
  return adminFetch<unknown>(
    '/api/v1/admin/schedules/capacity',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
}

export type AdminContractsLocaleCompat = Locale;
