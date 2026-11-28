import type {
  ConsultationSessionPreference,
  ConsultationTypeCode,
  PublicAppointmentDTO,
} from '@/domain/appointments/types';
import type {
  AvailabilityClientResponseDTO,
  PublicBookingConfigurationDTO,
} from '@/lib/api/client-contracts';
import { getHospitalWeekday, isValidIsoCalendarDate } from '@/lib/date-time/hospital-time';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import type { Locale } from '@/types/i18n';
import { specialitySlugSchema } from '@/validation/appointment';
import { consultantConsultationTypeSchema } from '@/validation/consultant';
import { isoDateSchema } from '@/validation/common';
import { generateBookingIdempotencyKey } from '@/features/appointments/idempotency';

export type BookingStep = 1 | 2 | 3 | 4;

export type BookingSubmissionOutcome =
  | 'idle'
  | 'submitting'
  | 'succeeded'
  | 'uncertain'
  | 'error';

export type RepresentativeRelationCode =
  | 'parent'
  | 'guardian'
  | 'family_carer'
  | 'authorised_representative';

export interface PatientContactDetailsState {
  readonly patientFullName: string;
  readonly patientPhone: string;
  readonly patientEmail: string;
  readonly isRepresentedPatient: boolean;
  readonly representativeName: string;
  readonly representativeRelationship: RepresentativeRelationCode;
  readonly preferredLanguage: Locale;
}

export interface CommunicationPreferenceState {
  readonly allowPhoneCalls: boolean;
  readonly allowSms: boolean;
  readonly allowEmail: boolean;
  readonly allowWhatsappTransactional: boolean;
  readonly allowMarketingCommunications: boolean;
}

export interface BookingStepErrorItem {
  readonly field: string;
  readonly message: string;
  readonly targetStep: BookingStep;
}

export interface AppointmentBookingState {
  readonly currentStep: BookingStep;
  readonly completedSteps: ReadonlyArray<BookingStep>;
  // Step 1
  readonly specialitySlug: SpecialitySlug | null;
  readonly requestedConsultantId: string | null;
  readonly consultationType: ConsultationTypeCode;
  // Step 2
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  // Step 3
  readonly patientDetails: PatientContactDetailsState;
  readonly communicationPreferences: CommunicationPreferenceState;
  readonly honeypot: string;
  // Step 4
  readonly privacyAcknowledged: boolean;
  // Submission & backend integration
  readonly idempotencyKey: string;
  readonly submissionOutcome: BookingSubmissionOutcome;
  readonly submissionErrorTitle: string | null;
  readonly submissionErrorMessage: string | null;
  readonly fieldErrors: ReadonlyArray<BookingStepErrorItem>;
  readonly confirmedRequestReceipt: {
    readonly appointment: PublicAppointmentDTO;
    readonly acknowledgement: string;
  } | null;
}

export interface InitialUrlPreselection {
  readonly speciality?: string;
  readonly consultant?: string;
  readonly date?: string;
  readonly session?: string;
  readonly type?: string;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseSafeUrlPreselection(
  raw: InitialUrlPreselection | undefined,
  serverTodayIst: string,
): {
  readonly specialitySlug: SpecialitySlug | null;
  readonly requestedConsultantId: string | null;
  readonly preferredDate: string;
  readonly preferredSession: ConsultationSessionPreference;
  readonly consultationType: ConsultationTypeCode;
} {
  const parsedSpec = raw?.speciality
    ? specialitySlugSchema.safeParse(raw.speciality.trim())
    : null;
  const specialitySlug = parsedSpec?.success ? parsedSpec.data : null;

  const requestedConsultantId =
    raw?.consultant && UUID_RE.test(raw.consultant.trim())
      ? raw.consultant.trim()
      : null;

  let preferredDate = '';
  if (
    raw?.date &&
    isoDateSchema.safeParse(raw.date.trim()).success &&
    isValidIsoCalendarDate(raw.date.trim()) &&
    raw.date.trim() >= serverTodayIst &&
    getHospitalWeekday(raw.date.trim()) !== 7
  ) {
    preferredDate = raw.date.trim();
  }

  let preferredSession: ConsultationSessionPreference = 'MORNING';
  if (raw?.session) {
    const normalized = raw.session.trim().toUpperCase();
    if (
      normalized === 'MORNING' ||
      normalized === 'EVENING' ||
      normalized === 'ANY_APPROVED_SESSION'
    ) {
      preferredSession = normalized;
    }
  }

  const parsedType = raw?.type
    ? consultantConsultationTypeSchema.safeParse(raw.type.trim())
    : null;
  const consultationType: ConsultationTypeCode = parsedType?.success
    ? parsedType.data
    : 'in_person';

  return {
    specialitySlug,
    requestedConsultantId,
    preferredDate,
    preferredSession,
    consultationType,
  };
}

export function createInitialBookingState(params: {
  readonly defaultLocale: Locale;
  readonly preselection?: InitialUrlPreselection;
  readonly serverTodayIst: string;
}): AppointmentBookingState {
  const parsed = parseSafeUrlPreselection(params.preselection, params.serverTodayIst);

  return {
    currentStep: 1,
    completedSteps: [],
    specialitySlug: parsed.specialitySlug,
    requestedConsultantId: parsed.requestedConsultantId,
    consultationType: parsed.consultationType,
    preferredDate: parsed.preferredDate,
    preferredSession: parsed.preferredSession,
    patientDetails: {
      patientFullName: '',
      patientPhone: '',
      patientEmail: '',
      isRepresentedPatient: false,
      representativeName: '',
      representativeRelationship: 'family_carer',
      preferredLanguage: params.defaultLocale,
    },
    communicationPreferences: {
      allowPhoneCalls: true,
      allowSms: false,
      allowEmail: false,
      allowWhatsappTransactional: false,
      allowMarketingCommunications: false,
    },
    honeypot: '',
    privacyAcknowledged: false,
    idempotencyKey: generateBookingIdempotencyKey(),
    submissionOutcome: 'idle',
    submissionErrorTitle: null,
    submissionErrorMessage: null,
    fieldErrors: [],
    confirmedRequestReceipt: null,
  };
}

export type AppointmentBookingAction =
  | { type: 'SELECT_SPECIALITY'; specialitySlug: SpecialitySlug }
  | {
      type: 'SELECT_CONSULTANT';
      consultant: ConsultantPublicDTO | null;
      config?: PublicBookingConfigurationDTO | null;
    }
  | {
      type: 'RECONCILE_COMPATIBILITY';
      consultantsForSpeciality: ReadonlyArray<ConsultantPublicDTO>;
      config?: PublicBookingConfigurationDTO | null;
    }
  | { type: 'SELECT_CONSULTATION_TYPE'; consultationType: ConsultationTypeCode }
  | { type: 'SELECT_PREFERRED_DATE'; preferredDate: string }
  | { type: 'SELECT_PREFERRED_SESSION'; preferredSession: ConsultationSessionPreference }
  | { type: 'UPDATE_PATIENT_DETAILS'; patch: Partial<PatientContactDetailsState> }
  | { type: 'UPDATE_COMM_PREFERENCES'; patch: Partial<CommunicationPreferenceState> }
  | { type: 'SET_HONEYPOT'; value: string }
  | { type: 'SET_PRIVACY_ACKNOWLEDGED'; acknowledged: boolean }
  | { type: 'GO_TO_STEP'; step: BookingStep }
  | { type: 'COMPLETE_STEP_AND_ADVANCE'; fromStep: BookingStep; toStep: BookingStep }
  | { type: 'SET_VALIDATION_ERRORS'; errors: ReadonlyArray<BookingStepErrorItem>; targetStep?: BookingStep }
  | { type: 'SUBMISSION_STARTED' }
  | {
      type: 'SUBMISSION_SUCCEEDED';
      receipt: {
        readonly appointment: PublicAppointmentDTO;
        readonly acknowledgement: string;
      };
    }
  | { type: 'SUBMISSION_UNCERTAIN'; title: string; message: string }
  | {
      type: 'SUBMISSION_FAILED';
      title: string;
      message: string;
      fieldErrors?: ReadonlyArray<BookingStepErrorItem>;
      navigateToStep?: BookingStep;
    }
  | { type: 'START_NEW_REQUEST'; defaultLocale: Locale; serverTodayIst: string };

function isConsultantCompatible(
  consultant: ConsultantPublicDTO,
  specialitySlug: SpecialitySlug | null,
  consultationType: ConsultationTypeCode,
  config?: PublicBookingConfigurationDTO | null,
): boolean {
  if (!consultant.isVerified || !consultant.appointmentRequestEligible) {
    return false;
  }
  if (
    specialitySlug &&
    consultant.primarySpecialitySlug !== specialitySlug &&
    !consultant.additionalSpecialitySlugs.includes(specialitySlug)
  ) {
    return false;
  }
  if (
    consultationType === 'online' &&
    (!config?.onlineConsultationEnabled || !consultant.onlineConsultationEligible)
  ) {
    return false;
  }
  return consultant.consultationTypes.includes(consultationType);
}

/**
 * Predictable, pure reducer governing step transitions, dependent selection resets,
 * idempotency key stability across retries, and post-submission PII sanitization.
 */
export function appointmentBookingReducer(
  state: AppointmentBookingState,
  action: AppointmentBookingAction,
): AppointmentBookingState {
  switch (action.type) {
    case 'SELECT_SPECIALITY': {
      if (state.specialitySlug === action.specialitySlug) {
        return state;
      }
      return {
        ...state,
        specialitySlug: action.specialitySlug,
        requestedConsultantId: null,
        consultationType:
          state.consultationType === 'online' ? 'in_person' : state.consultationType,
        idempotencyKey: generateBookingIdempotencyKey(),
        submissionOutcome: 'idle',
        submissionErrorTitle: null,
        submissionErrorMessage: null,
        fieldErrors: [],
      };
    }

    case 'SELECT_CONSULTANT': {
      const nextId = action.consultant ? action.consultant.id : null;
      let nextType = state.consultationType;
      if (action.consultant) {
        const supportsCurrent = action.consultant.consultationTypes.includes(nextType);
        const onlineAllowed =
          nextType !== 'online' ||
          Boolean(
            action.config?.onlineConsultationEnabled &&
              action.consultant.onlineConsultationEligible,
          );
        if (!supportsCurrent || !onlineAllowed) {
          nextType = 'in_person';
        }
      }
      return {
        ...state,
        requestedConsultantId: nextId,
        consultationType: nextType,
        idempotencyKey: generateBookingIdempotencyKey(),
        submissionOutcome: 'idle',
        fieldErrors: [],
      };
    }

    case 'RECONCILE_COMPATIBILITY': {
      let nextType = state.consultationType;
      if (nextType === 'online' && action.config && !action.config.onlineConsultationEnabled) {
        nextType = 'in_person';
      }
      let nextConsultantId = state.requestedConsultantId;
      if (nextConsultantId) {
        const found = action.consultantsForSpeciality.find((c) => c.id === nextConsultantId);
        if (
          !found ||
          !isConsultantCompatible(found, state.specialitySlug, nextType, action.config)
        ) {
          nextConsultantId = null;
        }
      }
      if (
        nextType === state.consultationType &&
        nextConsultantId === state.requestedConsultantId
      ) {
        return state;
      }
      return {
        ...state,
        requestedConsultantId: nextConsultantId,
        consultationType: nextType,
        idempotencyKey: generateBookingIdempotencyKey(),
      };
    }

    case 'SELECT_CONSULTATION_TYPE': {
      return {
        ...state,
        consultationType: action.consultationType,
        idempotencyKey: generateBookingIdempotencyKey(),
        submissionOutcome: 'idle',
        fieldErrors: [],
      };
    }

    case 'SELECT_PREFERRED_DATE': {
      return {
        ...state,
        preferredDate: action.preferredDate,
        idempotencyKey: generateBookingIdempotencyKey(),
        submissionOutcome: 'idle',
        fieldErrors: [],
      };
    }

    case 'SELECT_PREFERRED_SESSION': {
      return {
        ...state,
        preferredSession: action.preferredSession,
        idempotencyKey: generateBookingIdempotencyKey(),
        submissionOutcome: 'idle',
        fieldErrors: [],
      };
    }

    case 'UPDATE_PATIENT_DETAILS': {
      return {
        ...state,
        patientDetails: {
          ...state.patientDetails,
          ...action.patch,
        },
        idempotencyKey: generateBookingIdempotencyKey(),
        submissionOutcome: state.submissionOutcome === 'uncertain' ? 'idle' : state.submissionOutcome,
        fieldErrors: [],
      };
    }

    case 'UPDATE_COMM_PREFERENCES': {
      return {
        ...state,
        communicationPreferences: {
          ...state.communicationPreferences,
          ...action.patch,
        },
        idempotencyKey: generateBookingIdempotencyKey(),
        fieldErrors: [],
      };
    }

    case 'SET_HONEYPOT':
      return { ...state, honeypot: action.value };

    case 'SET_PRIVACY_ACKNOWLEDGED':
      return {
        ...state,
        privacyAcknowledged: action.acknowledged,
        fieldErrors: [],
      };

    case 'GO_TO_STEP':
      return {
        ...state,
        currentStep: action.step,
        fieldErrors: [],
        submissionErrorTitle: null,
        submissionErrorMessage: null,
      };

    case 'COMPLETE_STEP_AND_ADVANCE': {
      const mergedCompleted = Array.from(
        new Set<BookingStep>([...state.completedSteps, action.fromStep]),
      );
      return {
        ...state,
        completedSteps: mergedCompleted,
        currentStep: action.toStep,
        fieldErrors: [],
        submissionErrorTitle: null,
        submissionErrorMessage: null,
      };
    }

    case 'SET_VALIDATION_ERRORS':
      return {
        ...state,
        currentStep: action.targetStep ?? state.currentStep,
        fieldErrors: action.errors,
      };

    case 'SUBMISSION_STARTED':
      return {
        ...state,
        submissionOutcome: 'submitting',
        submissionErrorTitle: null,
        submissionErrorMessage: null,
        fieldErrors: [],
      };

    case 'SUBMISSION_SUCCEEDED': {
      // Clear transient sensitive PII immediately upon genuine persistence confirmation
      return {
        ...state,
        patientDetails: {
          patientFullName: '',
          patientPhone: '',
          patientEmail: '',
          isRepresentedPatient: false,
          representativeName: '',
          representativeRelationship: 'family_carer',
          preferredLanguage: state.patientDetails.preferredLanguage,
        },
        privacyAcknowledged: false,
        honeypot: '',
        submissionOutcome: 'succeeded',
        submissionErrorTitle: null,
        submissionErrorMessage: null,
        fieldErrors: [],
        confirmedRequestReceipt: action.receipt,
      };
    }

    case 'SUBMISSION_UNCERTAIN':
      // Preserves exact idempotencyKey and entered values so patient can retry safely
      return {
        ...state,
        submissionOutcome: 'uncertain',
        submissionErrorTitle: action.title,
        submissionErrorMessage: action.message,
      };

    case 'SUBMISSION_FAILED':
      return {
        ...state,
        currentStep: action.navigateToStep ?? state.currentStep,
        submissionOutcome: 'error',
        submissionErrorTitle: action.title,
        submissionErrorMessage: action.message,
        fieldErrors: action.fieldErrors ?? state.fieldErrors,
      };

    case 'START_NEW_REQUEST':
      return createInitialBookingState({
        defaultLocale: action.defaultLocale,
        serverTodayIst: action.serverTodayIst,
      });

    default:
      return state;
  }
}

export function isAvailabilityBlockingSubmission(
  availability: AvailabilityClientResponseDTO | null,
): boolean {
  if (!availability) {
    return false;
  }
  return !availability.canAcceptRequest;
}
