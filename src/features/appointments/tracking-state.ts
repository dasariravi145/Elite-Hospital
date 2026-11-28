import type {
  ConsultationSessionPreference,
  VerificationChannel,
} from '@/domain/appointments/types';
import { generateBookingIdempotencyKey } from '@/features/appointments/idempotency';
import type { PatientAppointmentStatusDTO } from '@/lib/api/client-contracts';

export type TrackingViewStage =
  | 'reference_entry'
  | 'otp_verify'
  | 'authorised_dashboard'
  | 'session_expired';

export interface ActiveVerificationChallengeMeta {
  readonly challengeId: string;
  readonly channel: VerificationChannel;
  readonly expiresAtEpochMs: number;
  readonly resendAllowedAtEpochMs: number;
  readonly maxAttempts: number;
  readonly genericNotice: string;
}

export interface TrackingMutationBanner {
  readonly outcome: 'idle' | 'submitting' | 'succeeded' | 'uncertain' | 'error';
  readonly message: string | null;
  readonly idempotencyKey: string;
}

export interface AppointmentTrackingState {
  readonly stage: TrackingViewStage;
  readonly referenceCodeInput: string;
  readonly selectedChannel: VerificationChannel;
  readonly referenceHoneypot: string;
  readonly challenge: ActiveVerificationChallengeMeta | null;
  readonly otpCodeInput: string;
  readonly requestInProgress: boolean;
  readonly confirmInProgress: boolean;
  readonly statusRefreshing: boolean;
  readonly errorBanner: {
    readonly title: string;
    readonly message: string;
  } | null;
  readonly sessionExpiresAtIso: string | null;
  readonly appointmentStatus: PatientAppointmentStatusDTO | null;
  // Sub-panel controls inside authorised dashboard
  readonly activeManagementPanel: 'none' | 'cancel' | 'reschedule';
  readonly cancellationReasonCategory:
    | 'schedule_conflict'
    | 'no_longer_needed'
    | 'visiting_other_day'
    | 'other';
  readonly rescheduleAlternativeDate: string;
  readonly rescheduleAlternativeSession: ConsultationSessionPreference;
  readonly cancellationMutation: TrackingMutationBanner;
  readonly rescheduleMutation: TrackingMutationBanner;
  readonly proposalMutation: TrackingMutationBanner;
  readonly lastActionBanner: {
    readonly tone: 'success' | 'info';
    readonly message: string;
  } | null;
}

/**
 * Normalizes user-typed or pasted appointment references safely:
 * strips surrounding whitespace, collapses accidental inner spaces, and uppercases.
 */
export function normalizeAppointmentReferenceInput(raw: string): string {
  return raw.trim().replace(/\s+/g, '').toUpperCase();
}

const REFERENCE_FORMAT_RE = /^EH-\d{8}-[A-Z0-9]{4,10}$/;

export function isValidAppointmentReferenceFormat(normalizedRef: string): boolean {
  return REFERENCE_FORMAT_RE.test(normalizedRef);
}

/**
 * Pure volatile in-memory handoff holding a freshly created reference ONLY across
 * an immediate single-page navigation from `/appointments` -> `/appointments/status`.
 * Never uses URL query params, localStorage, or sessionStorage.
 */
let transientInMemoryReferenceHandoff: string | null = null;

export function setTransientReferenceHandoff(referenceCode: string): void {
  const normalized = normalizeAppointmentReferenceInput(referenceCode);
  transientInMemoryReferenceHandoff = isValidAppointmentReferenceFormat(normalized)
    ? normalized
    : null;
}

export function consumeTransientReferenceHandoff(): string | null {
  const value = transientInMemoryReferenceHandoff;
  transientInMemoryReferenceHandoff = null;
  return value;
}

export function createInitialTrackingState(
  prefilledReference?: string | null,
): AppointmentTrackingState {
  const normalized = prefilledReference
    ? normalizeAppointmentReferenceInput(prefilledReference)
    : '';
  return {
    stage: 'reference_entry',
    referenceCodeInput: isValidAppointmentReferenceFormat(normalized) ? normalized : '',
    selectedChannel: 'sms',
    referenceHoneypot: '',
    challenge: null,
    otpCodeInput: '',
    requestInProgress: false,
    confirmInProgress: false,
    statusRefreshing: false,
    errorBanner: null,
    sessionExpiresAtIso: null,
    appointmentStatus: null,
    activeManagementPanel: 'none',
    cancellationReasonCategory: 'schedule_conflict',
    rescheduleAlternativeDate: '',
    rescheduleAlternativeSession: 'MORNING',
    cancellationMutation: {
      outcome: 'idle',
      message: null,
      idempotencyKey: generateBookingIdempotencyKey(),
    },
    rescheduleMutation: {
      outcome: 'idle',
      message: null,
      idempotencyKey: generateBookingIdempotencyKey(),
    },
    proposalMutation: {
      outcome: 'idle',
      message: null,
      idempotencyKey: generateBookingIdempotencyKey(),
    },
    lastActionBanner: null,
  };
}

export type AppointmentTrackingAction =
  | { type: 'SET_REFERENCE_INPUT'; value: string }
  | { type: 'SET_CHANNEL'; channel: VerificationChannel }
  | { type: 'SET_HONEYPOT'; value: string }
  | { type: 'REQUEST_OTP_STARTED' }
  | { type: 'REQUEST_OTP_SUCCEEDED'; challenge: ActiveVerificationChallengeMeta }
  | { type: 'REQUEST_OTP_FAILED'; title: string; message: string }
  | { type: 'SET_OTP_INPUT'; value: string }
  | { type: 'BACK_TO_REFERENCE_ENTRY' }
  | { type: 'CONFIRM_OTP_STARTED' }
  | {
      type: 'CONFIRM_OTP_SUCCEEDED';
      sessionExpiresAtIso: string;
      statusData: PatientAppointmentStatusDTO;
    }
  | { type: 'CONFIRM_OTP_FAILED'; title: string; message: string }
  | { type: 'REFRESH_STATUS_STARTED' }
  | { type: 'REFRESH_STATUS_SUCCEEDED'; statusData: PatientAppointmentStatusDTO }
  | { type: 'REFRESH_STATUS_FAILED'; title: string; message: string }
  | { type: 'SESSION_EXPIRED' }
  | { type: 'SESSION_TERMINATED' }
  | { type: 'SET_MANAGEMENT_PANEL'; panel: 'none' | 'cancel' | 'reschedule' }
  | {
      type: 'SET_CANCELLATION_REASON';
      reason: AppointmentTrackingState['cancellationReasonCategory'];
    }
  | { type: 'SET_RESCHEDULE_DATE'; isoDate: string }
  | { type: 'SET_RESCHEDULE_SESSION'; session: ConsultationSessionPreference }
  | { type: 'CANCELLATION_STARTED' }
  | {
      type: 'CANCELLATION_SUCCEEDED';
      message: string;
      statusData: PatientAppointmentStatusDTO;
    }
  | { type: 'CANCELLATION_FAILED'; outcome: 'uncertain' | 'error'; message: string }
  | { type: 'RESCHEDULE_STARTED' }
  | {
      type: 'RESCHEDULE_SUCCEEDED';
      message: string;
      statusData: PatientAppointmentStatusDTO;
    }
  | { type: 'RESCHEDULE_FAILED'; outcome: 'uncertain' | 'error'; message: string }
  | { type: 'PROPOSAL_STARTED' }
  | {
      type: 'PROPOSAL_SUCCEEDED';
      message: string;
      statusData: PatientAppointmentStatusDTO;
    }
  | { type: 'PROPOSAL_FAILED'; outcome: 'uncertain' | 'error'; message: string }
  | { type: 'CLEAR_ERROR' };

/**
 * Pure reducer preserving verified context safely, wiping OTP codes & private appointment
 * snapshots on expiry or logout, and retaining idempotency keys across ambiguous retries.
 */
export function appointmentTrackingReducer(
  state: AppointmentTrackingState,
  action: AppointmentTrackingAction,
): AppointmentTrackingState {
  switch (action.type) {
    case 'SET_REFERENCE_INPUT':
      return { ...state, referenceCodeInput: action.value, errorBanner: null };

    case 'SET_CHANNEL':
      return { ...state, selectedChannel: action.channel, errorBanner: null };

    case 'SET_HONEYPOT':
      return { ...state, referenceHoneypot: action.value };

    case 'REQUEST_OTP_STARTED':
      return { ...state, requestInProgress: true, errorBanner: null };

    case 'REQUEST_OTP_SUCCEEDED':
      return {
        ...state,
        stage: 'otp_verify',
        challenge: action.challenge,
        otpCodeInput: '',
        requestInProgress: false,
        errorBanner: null,
      };

    case 'REQUEST_OTP_FAILED':
      return {
        ...state,
        requestInProgress: false,
        errorBanner: { title: action.title, message: action.message },
      };

    case 'SET_OTP_INPUT': {
      // Allow paste of codes with spaces/dashes by keeping digits up to 6 chars cleanly
      const digitsOnly = action.value.replace(/\D+/g, '').slice(0, 6);
      return { ...state, otpCodeInput: digitsOnly, errorBanner: null };
    }

    case 'BACK_TO_REFERENCE_ENTRY':
      return {
        ...state,
        stage: 'reference_entry',
        otpCodeInput: '',
        challenge: null,
        errorBanner: null,
      };

    case 'CONFIRM_OTP_STARTED':
      return { ...state, confirmInProgress: true, errorBanner: null };

    case 'CONFIRM_OTP_SUCCEEDED':
      return {
        ...state,
        stage: 'authorised_dashboard',
        otpCodeInput: '', // Scrub verified OTP immediately
        challenge: null,
        confirmInProgress: false,
        sessionExpiresAtIso: action.sessionExpiresAtIso,
        appointmentStatus: action.statusData,
        errorBanner: null,
        lastActionBanner: null,
        activeManagementPanel: 'none',
      };

    case 'CONFIRM_OTP_FAILED':
      return {
        ...state,
        confirmInProgress: false,
        errorBanner: { title: action.title, message: action.message },
      };

    case 'REFRESH_STATUS_STARTED':
      return { ...state, statusRefreshing: true, errorBanner: null };

    case 'REFRESH_STATUS_SUCCEEDED':
      return {
        ...state,
        statusRefreshing: false,
        appointmentStatus: action.statusData,
        errorBanner: null,
      };

    case 'REFRESH_STATUS_FAILED':
      return {
        ...state,
        statusRefreshing: false,
        errorBanner: { title: action.title, message: action.message },
      };

    case 'SESSION_EXPIRED':
      return {
        ...createInitialTrackingState(null),
        stage: 'session_expired',
        referenceCodeInput: state.referenceCodeInput,
        selectedChannel: state.selectedChannel,
      };

    case 'SESSION_TERMINATED':
      return createInitialTrackingState(null);

    case 'SET_MANAGEMENT_PANEL':
      return {
        ...state,
        activeManagementPanel: action.panel,
        errorBanner: null,
        cancellationMutation: {
          ...state.cancellationMutation,
          outcome: 'idle',
          message: null,
        },
        rescheduleMutation: {
          ...state.rescheduleMutation,
          outcome: 'idle',
          message: null,
        },
      };

    case 'SET_CANCELLATION_REASON':
      return {
        ...state,
        cancellationReasonCategory: action.reason,
        cancellationMutation: {
          outcome: 'idle',
          message: null,
          idempotencyKey: generateBookingIdempotencyKey(),
        },
      };

    case 'SET_RESCHEDULE_DATE':
      return {
        ...state,
        rescheduleAlternativeDate: action.isoDate,
        rescheduleMutation: {
          outcome: 'idle',
          message: null,
          idempotencyKey: generateBookingIdempotencyKey(),
        },
      };

    case 'SET_RESCHEDULE_SESSION':
      return {
        ...state,
        rescheduleAlternativeSession: action.session,
        rescheduleMutation: {
          outcome: 'idle',
          message: null,
          idempotencyKey: generateBookingIdempotencyKey(),
        },
      };

    case 'CANCELLATION_STARTED':
      return {
        ...state,
        cancellationMutation: {
          ...state.cancellationMutation,
          outcome: 'submitting',
          message: null,
        },
      };

    case 'CANCELLATION_SUCCEEDED':
      return {
        ...state,
        activeManagementPanel: 'none',
        appointmentStatus: action.statusData,
        cancellationMutation: {
          outcome: 'succeeded',
          message: action.message,
          idempotencyKey: generateBookingIdempotencyKey(),
        },
        lastActionBanner: { tone: 'success', message: action.message },
      };

    case 'CANCELLATION_FAILED':
      return {
        ...state,
        cancellationMutation: {
          ...state.cancellationMutation,
          outcome: action.outcome,
          message: action.message,
        },
      };

    case 'RESCHEDULE_STARTED':
      return {
        ...state,
        rescheduleMutation: {
          ...state.rescheduleMutation,
          outcome: 'submitting',
          message: null,
        },
      };

    case 'RESCHEDULE_SUCCEEDED':
      return {
        ...state,
        activeManagementPanel: 'none',
        appointmentStatus: action.statusData,
        rescheduleAlternativeDate: '',
        rescheduleMutation: {
          outcome: 'succeeded',
          message: action.message,
          idempotencyKey: generateBookingIdempotencyKey(),
        },
        lastActionBanner: { tone: 'success', message: action.message },
      };

    case 'RESCHEDULE_FAILED':
      return {
        ...state,
        rescheduleMutation: {
          ...state.rescheduleMutation,
          outcome: action.outcome,
          message: action.message,
        },
      };

    case 'PROPOSAL_STARTED':
      return {
        ...state,
        proposalMutation: {
          ...state.proposalMutation,
          outcome: 'submitting',
          message: null,
        },
      };

    case 'PROPOSAL_SUCCEEDED':
      return {
        ...state,
        appointmentStatus: action.statusData,
        proposalMutation: {
          outcome: 'succeeded',
          message: action.message,
          idempotencyKey: generateBookingIdempotencyKey(),
        },
        lastActionBanner: { tone: 'success', message: action.message },
      };

    case 'PROPOSAL_FAILED':
      return {
        ...state,
        proposalMutation: {
          ...state.proposalMutation,
          outcome: action.outcome,
          message: action.message,
        },
      };

    case 'CLEAR_ERROR':
      return { ...state, errorBanner: null };

    default:
      return state;
  }
}
