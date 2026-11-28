import type {
  AppointmentLifecycleStatus,
  AvailabilityEvaluationState,
  ConsultationSessionPreference,
  ConsultationTypeCode,
  EnquiryCategoryCode,
  EnquiryStatusCode,
  PublicAppointmentDTO,
  VerificationChannel,
} from '@/domain/appointments/types';
import type { DomainErrorCode } from '@/domain/errors';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import type { Locale } from '@/types/i18n';

export interface ApiClientFieldError {
  readonly field: string;
  readonly message: string;
}

export class ApiClientError extends Error {
  readonly code: DomainErrorCode | 'NETWORK_ERROR' | 'REQUEST_TIMEOUT' | 'INVALID_RESPONSE';
  readonly httpStatus: number;
  readonly correlationId?: string;
  readonly fieldErrors?: ReadonlyArray<ApiClientFieldError>;

  constructor(params: {
    readonly code:
      | DomainErrorCode
      | 'NETWORK_ERROR'
      | 'REQUEST_TIMEOUT'
      | 'INVALID_RESPONSE';
    readonly message: string;
    readonly httpStatus: number;
    readonly correlationId?: string;
    readonly fieldErrors?: ReadonlyArray<ApiClientFieldError>;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.code = params.code;
    this.httpStatus = params.httpStatus;
    this.correlationId = params.correlationId;
    this.fieldErrors = params.fieldErrors;
  }
}

export interface ApiEnvelopeSuccess<T> {
  readonly success: true;
  readonly data: T;
  readonly correlationId: string;
  readonly pagination?: {
    readonly limit: number;
    readonly offset: number;
    readonly count: number;
  };
}

export interface PublicSpecialityClientItem {
  readonly id: string;
  readonly slug: SpecialitySlug;
  readonly nameEn: string;
  readonly nameTe: string;
  readonly shortDescriptionEn: string;
  readonly shortDescriptionTe: string;
  readonly appointmentRequestEligible: boolean;
}

export interface PublicBookingConfigurationDTO {
  readonly appointmentRequestsEnabled: boolean;
  readonly onlineConsultationEnabled: boolean;
  readonly patientVerificationEnabled: boolean;
  readonly patientStatusLookupEnabled: boolean;
  readonly selfServiceCancellationEnabled: boolean;
  readonly rescheduleRequestsEnabled: boolean;
  readonly generalEnquiriesEnabled: boolean;
  readonly operationalVerificationChannels?: ReadonlyArray<'sms' | 'email' | 'whatsapp'>;
  readonly otpPolicy?: {
    readonly codeLength: number;
    readonly expirySeconds: number;
    readonly maxAttempts: number;
    readonly resendCooldownSeconds: number;
  };
  readonly supportedConsultationTypes: ReadonlyArray<ConsultationTypeCode>;
  readonly supportedPreferredSessions: ReadonlyArray<ConsultationSessionPreference>;
  readonly bookingWindowDays: number;
  readonly schedulingTimezone: 'Asia/Kolkata';
  readonly hospitalCurrentDateIso?: string;
  readonly generalOpdTimings?: {
    readonly operatingDays: string;
    readonly sessions: ReadonlyArray<{
      readonly id: string;
      readonly label: string;
      readonly displayRange: string;
    }>;
  };
  readonly requiredPrivacyPolicyVersionTag: string | null;
  readonly approvedCommunicationOptions: ReadonlyArray<string>;
  readonly receptionContact: {
    readonly phoneDisplay: string;
    readonly phoneHref: string;
  };
}

export interface AvailabilityClientResponseDTO {
  readonly state: AvailabilityEvaluationState;
  readonly canAcceptRequest: boolean;
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  readonly consultationType: ConsultationTypeCode;
  readonly generalHospitalOpdNotice: string;
  readonly matchedScheduleWindow?: {
    readonly sessionId: string;
    readonly startTime24: string;
    readonly endTime24: string;
    readonly slotDurationMinutes: number;
    readonly hasApprovedCapacityLimit: boolean;
  } | null;
  readonly reservationDisclaimer: string;
}

export interface ClientRequestOptions {
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
}

async function performApiFetch<T>(
  url: string,
  init: RequestInit,
  options?: ClientRequestOptions,
): Promise<ApiEnvelopeSuccess<T>> {
  const timeoutMs = options?.timeoutMs ?? 10_000;
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

  const forwardAbort = () => controller.abort();
  if (options?.signal) {
    if (options.signal.aborted) {
      clearTimeout(timeoutHandle);
      throw new ApiClientError({
        code: 'REQUEST_TIMEOUT',
        message: 'Request cancelled by caller.',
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

    let parsed: unknown;
    try {
      parsed = await response.json();
    } catch {
      throw new ApiClientError({
        code: 'INVALID_RESPONSE',
        message: 'Hospital server returned an unreadable response.',
        httpStatus: response.status,
      });
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new ApiClientError({
        code: 'INVALID_RESPONSE',
        message: 'Unexpected response format from API.',
        httpStatus: response.status,
      });
    }

    const envelope = parsed as {
      success?: boolean;
      data?: T;
      correlationId?: string;
      pagination?: ApiEnvelopeSuccess<T>['pagination'];
      error?: {
        code?: DomainErrorCode;
        message?: string;
        fieldErrors?: ReadonlyArray<ApiClientFieldError>;
      };
    };

    if (!response.ok || envelope.success !== true) {
      throw new ApiClientError({
        code: envelope.error?.code ?? 'INTERNAL_ERROR',
        message:
          envelope.error?.message ??
          'Unable to process request right now. Please call 077998 10077.',
        httpStatus: response.status,
        correlationId: envelope.correlationId,
        fieldErrors: envelope.error?.fieldErrors,
      });
    }

    return envelope as ApiEnvelopeSuccess<T>;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiClientError({
        code: 'REQUEST_TIMEOUT',
        message: 'Request timed out. Please try again or call 077998 10077.',
        httpStatus: 0,
      });
    }
    throw new ApiClientError({
      code: 'NETWORK_ERROR',
      message: 'Network connection error. Please try again.',
      httpStatus: 0,
    });
  } finally {
    clearTimeout(timeoutHandle);
    options?.signal?.removeEventListener('abort', forwardAbort);
  }
}

export async function fetchSpecialities(
  options?: ClientRequestOptions,
): Promise<ReadonlyArray<PublicSpecialityClientItem>> {
  const res = await performApiFetch<ReadonlyArray<PublicSpecialityClientItem>>(
    '/api/v1/specialities',
    { method: 'GET' },
    options,
  );
  return res.data;
}

export async function fetchConsultants(
  filters?: {
    readonly speciality?: SpecialitySlug;
    readonly consultationType?: ConsultationTypeCode;
    readonly language?: Locale;
    readonly search?: string;
    readonly limit?: number;
    readonly offset?: number;
  },
  options?: ClientRequestOptions,
): Promise<ApiEnvelopeSuccess<ReadonlyArray<ConsultantPublicDTO>>> {
  const params = new URLSearchParams();
  if (filters?.speciality) params.set('speciality', filters.speciality);
  if (filters?.consultationType) params.set('consultationType', filters.consultationType);
  if (filters?.language) params.set('language', filters.language);
  if (filters?.search) params.set('search', filters.search);
  if (typeof filters?.limit === 'number') params.set('limit', String(filters.limit));
  if (typeof filters?.offset === 'number') params.set('offset', String(filters.offset));
  const qs = params.toString();

  return performApiFetch<ReadonlyArray<ConsultantPublicDTO>>(
    `/api/v1/consultants${qs ? `?${qs}` : ''}`,
    { method: 'GET' },
    options,
  );
}

export async function fetchBookingConfiguration(
  options?: ClientRequestOptions,
): Promise<PublicBookingConfigurationDTO> {
  const res = await performApiFetch<PublicBookingConfigurationDTO>(
    '/api/v1/appointments/configuration',
    { method: 'GET' },
    options,
  );
  return res.data;
}

export async function fetchConsultationAvailability(
  query: {
    readonly specialitySlug: SpecialitySlug;
    readonly consultantId?: string;
    readonly preferredDate: string;
    readonly preferredSession?: ConsultationSessionPreference;
    readonly consultationType?: ConsultationTypeCode;
  },
  options?: ClientRequestOptions,
): Promise<AvailabilityClientResponseDTO> {
  const params = new URLSearchParams({
    specialitySlug: query.specialitySlug,
    preferredDate: query.preferredDate,
  });
  if (query.consultantId) params.set('consultantId', query.consultantId);
  if (query.preferredSession) params.set('preferredSession', query.preferredSession);
  if (query.consultationType) params.set('consultationType', query.consultationType);

  const res = await performApiFetch<AvailabilityClientResponseDTO>(
    `/api/v1/appointments/availability?${params.toString()}`,
    { method: 'GET' },
    options,
  );
  return res.data;
}

export async function submitAppointmentRequest(
  payload: Record<string, unknown>,
  idempotencyKey: string,
  options?: ClientRequestOptions,
): Promise<{
  readonly appointment: PublicAppointmentDTO;
  readonly acknowledgement: string;
}> {
  const res = await performApiFetch<{
    readonly appointment: PublicAppointmentDTO;
    readonly acknowledgement: string;
  }>(
    '/api/v1/appointments',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export interface VerificationChallengeClientResponseDTO {
  readonly accepted: true;
  readonly challengeId: string;
  readonly expiresInSeconds: number;
  readonly resendCooldownSeconds: number;
  readonly maxAttempts: number;
  readonly message: string;
}

export interface PatientAppointmentStatusDTO {
  readonly referenceCode: string;
  readonly status: AppointmentLifecycleStatus;
  readonly statusTranslationKey: string;
  readonly statusHeadline: string;
  readonly specialitySlug: string;
  readonly specialityName: string;
  readonly requestedConsultantDisplayName: string | null;
  readonly confirmedConsultantDisplayName: string | null;
  readonly consultationType: ConsultationTypeCode;
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  readonly confirmedDateIso: string | null;
  readonly confirmedStartAtIso: string | null;
  readonly confirmedEndAtIso: string | null;
  readonly statusHistory: ReadonlyArray<{
    readonly status: AppointmentLifecycleStatus;
    readonly occurredAtIso: string;
    readonly message: string;
  }>;
  readonly pendingRescheduleProposal: {
    readonly proposalId: string;
    readonly proposedConsultantDisplayName: string | null;
    readonly proposedDate: string;
    readonly proposedSession: 'morning' | 'evening';
    readonly proposedStartAtIso: string;
    readonly proposedEndAtIso: string;
    readonly expiresAtIso: string;
    readonly expectedAppointmentVersion: number;
  } | null;
  readonly pendingChangeRequests: ReadonlyArray<{
    readonly requestId: string;
    readonly requestType: 'CANCELLATION_REQUEST' | 'RESCHEDULE_REQUEST';
    readonly status: string;
    readonly requestedAlternativeDate: string | null;
    readonly requestedAlternativeSession: ConsultationSessionPreference | null;
    readonly createdAtIso: string;
  }>;
  readonly changeRequests: ReadonlyArray<{
    readonly requestId: string;
    readonly requestType: 'CANCELLATION_REQUEST' | 'RESCHEDULE_REQUEST';
    readonly status: string;
    readonly requestedAlternativeDate: string | null;
    readonly requestedAlternativeSession: ConsultationSessionPreference | null;
    readonly createdAtIso: string;
  }>;
  readonly managementEligibility: {
    readonly canRequestCancellation: boolean;
    readonly cancellationEffect: 'immediate' | 'review_required' | 'unavailable';
    readonly canRequestReschedule: boolean;
    readonly canRespondToRescheduleProposal: boolean;
  };
  readonly nextStepGuidance: string;
}

export async function requestAppointmentVerification(
  payload: {
    readonly referenceCode: string;
    readonly channel: VerificationChannel;
    readonly locale?: Locale;
    readonly _hp?: string;
  },
  options?: ClientRequestOptions,
): Promise<VerificationChallengeClientResponseDTO> {
  const res = await performApiFetch<VerificationChallengeClientResponseDTO>(
    '/api/v1/appointments/verification/request',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function confirmAppointmentVerification(
  payload: {
    readonly challengeId: string;
    readonly referenceCode: string;
    readonly otpCode: string;
    readonly locale?: Locale;
  },
  options?: ClientRequestOptions,
): Promise<{ readonly verified: true; readonly referenceCode: string; readonly sessionExpiresAtIso: string }> {
  const res = await performApiFetch<{
    readonly verified: true;
    readonly referenceCode: string;
    readonly sessionExpiresAtIso: string;
  }>(
    '/api/v1/appointments/verification/confirm',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function fetchVerifiedAppointmentStatus(
  payload: { readonly referenceCode: string; readonly locale?: Locale },
  options?: ClientRequestOptions,
): Promise<PatientAppointmentStatusDTO> {
  const res = await performApiFetch<PatientAppointmentStatusDTO>(
    '/api/v1/appointments/status',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function terminatePatientSession(
  options?: ClientRequestOptions,
): Promise<{ readonly terminated: true }> {
  const res = await performApiFetch<{ readonly terminated: true }>(
    '/api/v1/appointments/session/logout',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    options,
  );
  return res.data;
}

export async function submitCancellationRequest(
  payload: {
    readonly referenceCode: string;
    readonly reasonCategory: string;
    readonly locale?: Locale;
  },
  idempotencyKey: string,
  options?: ClientRequestOptions,
) {
  const res = await performApiFetch<{
    readonly resolution: string;
    readonly appointmentStatus: AppointmentLifecycleStatus;
    readonly message: string;
  }>(
    '/api/v1/appointments/cancellation-request',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function submitRescheduleRequest(
  payload: {
    readonly referenceCode: string;
    readonly preferredAlternativeDate: string;
    readonly preferredAlternativeSession: ConsultationSessionPreference;
    readonly locale?: Locale;
  },
  idempotencyKey: string,
  options?: ClientRequestOptions,
) {
  const res = await performApiFetch<{
    readonly changeRequestId: string;
    readonly appointmentStatus: AppointmentLifecycleStatus;
    readonly message: string;
  }>(
    '/api/v1/appointments/reschedule-request',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function respondToRescheduleProposal(
  payload: {
    readonly referenceCode: string;
    readonly proposalId: string;
    readonly decision: 'accept' | 'decline';
    readonly expectedAppointmentVersion: number;
    readonly locale?: Locale;
  },
  idempotencyKey: string,
  options?: ClientRequestOptions,
) {
  const res = await performApiFetch<{
    readonly proposalId: string;
    readonly decision: 'accept' | 'decline';
    readonly appointmentStatus: AppointmentLifecycleStatus;
    readonly message: string;
  }>(
    '/api/v1/appointments/reschedule-response',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}

export async function submitGeneralEnquiry(
  payload: {
    readonly contactName: string;
    readonly telephone: string;
    readonly email?: string;
    readonly category: EnquiryCategoryCode;
    readonly messageBody?: string;
    readonly preferredLanguage?: Locale;
    readonly privacyAcknowledged: true;
    readonly privacyPolicyVersionTag: string;
    readonly _hp?: string;
    readonly challengeToken?: string;
  },
  idempotencyKey: string,
  options?: ClientRequestOptions,
): Promise<{
  readonly enquiry: {
    readonly referenceCode: string;
    readonly category: EnquiryCategoryCode;
    readonly status: EnquiryStatusCode;
    readonly createdAtIso: string;
  };
  readonly acknowledgement: string;
}> {
  const res = await performApiFetch<{
    readonly enquiry: {
      readonly referenceCode: string;
      readonly category: EnquiryCategoryCode;
      readonly status: EnquiryStatusCode;
      readonly createdAtIso: string;
    };
    readonly acknowledgement: string;
  }>(
    '/api/v1/enquiries',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    },
    options,
  );
  return res.data;
}
