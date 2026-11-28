import type { Locale, LocalizedText } from '@/types/i18n';

export const DOMAIN_ERROR_CODES = [
  'VALIDATION_ERROR',
  'PAYLOAD_TOO_LARGE',
  'UNSUPPORTED_MEDIA_TYPE',
  'RESOURCE_NOT_FOUND',
  'APPOINTMENT_REQUESTS_DISABLED',
  'PRIVACY_REQUIREMENTS_NOT_MET',
  'CONSULTANT_NOT_ELIGIBLE',
  'INVALID_APPOINTMENT_DATE',
  'INVALID_SESSION',
  'SCHEDULE_UNAVAILABLE',
  'APPOINTMENT_CAPACITY_EXCEEDED',
  'INVALID_STATUS_TRANSITION',
  'IDEMPOTENCY_CONFLICT',
  'CONCURRENT_MODIFICATION',
  'VERIFICATION_REQUIRED',
  'MFA_REQUIRED',
  'MFA_ENROLMENT_REQUIRED',
  'RECENT_AUTH_REQUIRED',
  'ACCESS_DENIED',
  'RATE_LIMIT_EXCEEDED',
  'NOTIFICATION_PROVIDER_UNAVAILABLE',
  'DATABASE_UNAVAILABLE',
  'INTERNAL_ERROR',
] as const;

export type DomainErrorCode = (typeof DOMAIN_ERROR_CODES)[number];

interface ErrorDescriptor {
  readonly httpStatus: number;
  readonly translationKey: string;
  readonly patientMessage: LocalizedText;
}

const ERROR_DESCRIPTORS: Record<DomainErrorCode, ErrorDescriptor> = {
  VALIDATION_ERROR: {
    httpStatus: 400,
    translationKey: 'errors.validationError',
    patientMessage: {
      en: 'Please check the highlighted details and try again.',
      te: 'దయచేసి వివరాలను సరిచూసి మళ్లీ ప్రయత్నించండి.',
    },
  },
  PAYLOAD_TOO_LARGE: {
    httpStatus: 413,
    translationKey: 'errors.payloadTooLarge',
    patientMessage: {
      en: 'The submitted request exceeds the permitted size limit.',
      te: 'పంపిన సమాచారం పరిమితి కంటే ఎక్కువగా ఉంది.',
    },
  },
  UNSUPPORTED_MEDIA_TYPE: {
    httpStatus: 415,
    translationKey: 'errors.unsupportedMediaType',
    patientMessage: {
      en: 'Only JSON requests are accepted at this endpoint.',
      te: 'ఈ సేవకు JSON అభ్యర్థనలు మాత్రమే అనుమతించబడతాయి.',
    },
  },
  RESOURCE_NOT_FOUND: {
    httpStatus: 404,
    translationKey: 'errors.resourceNotFound',
    patientMessage: {
      en: 'The requested hospital record could not be found.',
      te: 'కోరిన ఆసుపత్రి సమాచారం కనుగొనబడలేదు.',
    },
  },
  APPOINTMENT_REQUESTS_DISABLED: {
    httpStatus: 503,
    translationKey: 'errors.appointmentRequestsDisabled',
    patientMessage: {
      en: 'Online appointment requests are currently paused. Please call Elite Hospital reception at 077998 10077.',
      te: 'ఆన్‌లైన్ అపాయింట్‌మెంట్ అభ్యర్థనలు ప్రస్తుతం నిలిపివేయబడ్డాయి. దయచేసి 077998 10077 లో రిసెప్షన్‌కు కాల్ చేయండి.',
    },
  },
  PRIVACY_REQUIREMENTS_NOT_MET: {
    httpStatus: 422,
    translationKey: 'errors.privacyRequirementsNotMet',
    patientMessage: {
      en: 'Approved privacy notice acknowledgement is required before submitting a request.',
      te: 'అభ్యర్థనను పంపే ముందు ఆమోదించబడిన గోప్యతా విధాన సమ్మతి అవసరం.',
    },
  },
  CONSULTANT_NOT_ELIGIBLE: {
    httpStatus: 422,
    translationKey: 'errors.consultantNotEligible',
    patientMessage: {
      en: 'The selected consultant is not currently eligible for this request. Please call reception at 077998 10077.',
      te: 'ఎంచుకున్న వైద్యులు ప్రస్తుతం ఈ విధానానికి అందుబాటులో లేరు. దయచేసి 077998 10077 కు కాల్ చేయండి.',
    },
  },
  INVALID_APPOINTMENT_DATE: {
    httpStatus: 422,
    translationKey: 'errors.invalidAppointmentDate',
    patientMessage: {
      en: 'Please choose an open Monday to Saturday date within the hospital booking window.',
      te: 'దయచేసి సోమవారం నుండి శనివారం మధ్య ఆమోదించబడిన భవిష్యత్ తేదీని ఎంచుకోండి.',
    },
  },
  INVALID_SESSION: {
    httpStatus: 422,
    translationKey: 'errors.invalidSession',
    patientMessage: {
      en: 'Please select a valid consultation session preference.',
      te: 'దయచేసి సరైన ఓపీడీ సెషన్‌ను ఎంచుకోండి.',
    },
  },
  SCHEDULE_UNAVAILABLE: {
    httpStatus: 409,
    translationKey: 'errors.scheduleUnavailable',
    patientMessage: {
      en: 'Confirmed schedule availability could not be matched for this selection. Please call reception at 077998 10077.',
      te: 'ఈ ఎంపికకు ధృవీకరించబడిన సమయం అందుబాటులో లేదు. సహాయం కోసం 077998 10077 కు కాల్ చేయండి.',
    },
  },
  APPOINTMENT_CAPACITY_EXCEEDED: {
    httpStatus: 409,
    translationKey: 'errors.appointmentCapacityExceeded',
    patientMessage: {
      en: 'The selected session capacity or consultation time is no longer available. Please choose another preference or call reception.',
      te: 'ఎంచుకున్న సమయం లేదా సెషన్ నిండిపోయింది. దయచేసి మరొక సమయాన్ని ఎంచుకోండి లేదా రిసెప్షన్‌కు కాల్ చేయండి.',
    },
  },
  INVALID_STATUS_TRANSITION: {
    httpStatus: 409,
    translationKey: 'errors.invalidStatusTransition',
    patientMessage: {
      en: 'This appointment status change is not permitted in its current stage.',
      te: 'ప్రస్తుత దశలో ఈ అపాయింట్‌మెంట్ స్థితిని మార్చడం సాధ్యం కాదు.',
    },
  },
  IDEMPOTENCY_CONFLICT: {
    httpStatus: 409,
    translationKey: 'errors.idempotencyConflict',
    patientMessage: {
      en: 'This request identifier was already used with different details. Please refresh and submit again.',
      te: 'ఈ అభ్యర్థన సూచిక వేరే వివరాలతో ఇప్పటికే ఉపయోగించబడింది. దయచేసి పేజీని రిఫ్రెష్ చేసి మళ్లీ ప్రయత్నించండి.',
    },
  },
  CONCURRENT_MODIFICATION: {
    httpStatus: 409,
    translationKey: 'errors.concurrentModification',
    patientMessage: {
      en: 'Another update happened at the same time. Please reload and try again.',
      te: 'అదే సమయంలో మరొక మార్పు జరిగింది. దయచేసి వివరాలను మళ్లీ లోడ్ చేసి ప్రయత్నించండి.',
    },
  },
  VERIFICATION_REQUIRED: {
    httpStatus: 401,
    translationKey: 'errors.verificationRequired',
    patientMessage: {
      en: 'Patient verification is required before viewing or modifying this appointment.',
      te: 'ఈ అపాయింట్‌మెంట్ వివరాలను చూడటానికి లేదా మార్చడానికి రోగి ధృవీకరణ అవసరం.',
    },
  },
  MFA_REQUIRED: {
    httpStatus: 401,
    translationKey: 'errors.mfaRequired',
    patientMessage: {
      en: 'Multi-factor authenticator verification is required to complete sign-in.',
      te: 'లాగిన్ పూర్తి చేయడానికి మల్టీ-ఫ్యాక్టర్ (MFA) ధృవీకరణ కోడ్ అవసరం.',
    },
  },
  MFA_ENROLMENT_REQUIRED: {
    httpStatus: 403,
    translationKey: 'errors.mfaEnrolmentRequired',
    patientMessage: {
      en: 'Authenticator MFA enrolment must be completed before accessing this staff role.',
      te: 'ఈ సిబ్బంది పాత్రకు మల్టీ-ఫ్యాక్టర్ (MFA) నమోదు పూర్తి చేయడం తప్పనిసరి.',
    },
  },
  RECENT_AUTH_REQUIRED: {
    httpStatus: 403,
    translationKey: 'errors.recentAuthRequired',
    patientMessage: {
      en: 'Please verify your current password again to authorise this sensitive security change.',
      te: 'ఈ ముఖ్యమైన భద్రతా మార్పు కోసం దయచేసి మీ ప్రస్తుత పాస్‌వర్డ్‌ను మళ్లీ నిర్ధారించండి.',
    },
  },
  ACCESS_DENIED: {
    httpStatus: 403,
    translationKey: 'errors.accessDenied',
    patientMessage: {
      en: 'Authorised verification is required to view or modify this record.',
      te: 'ఈ సమాచారాన్ని చూడటానికి లేదా మార్చడానికి అధీకృత ధృవీకరణ అవసరం.',
    },
  },
  RATE_LIMIT_EXCEEDED: {
    httpStatus: 429,
    translationKey: 'errors.rateLimitExceeded',
    patientMessage: {
      en: 'Too many requests were received from this connection. Please wait briefly or call Elite Hospital reception at 077998 10077.',
      te: 'అధిక అభ్యర్థనలు వచ్చాయి. దయచేసి కొద్దిసేపు వేచి ఉండండి లేదా 077998 10077 లో రిసెప్షన్‌కు కాల్ చేయండి.',
    },
  },
  NOTIFICATION_PROVIDER_UNAVAILABLE: {
    httpStatus: 503,
    translationKey: 'errors.notificationProviderUnavailable',
    patientMessage: {
      en: 'Automated patient verification delivery is not currently active. Please call Elite Hospital reception directly at 077998 10077.',
      te: 'స్వయంచాలక ధృవీకరణ సందేశ సేవ ప్రస్తుతం అందుబాటులో లేదు. దయచేసి 077998 10077 లో రిసెప్షన్‌కు కాల్ చేయండి.',
    },
  },
  DATABASE_UNAVAILABLE: {
    httpStatus: 503,
    translationKey: 'errors.databaseUnavailable',
    patientMessage: {
      en: 'Appointment service storage is temporarily unavailable. Please call Elite Hospital reception at 077998 10077.',
      te: 'సేవ తాత్కాలికంగా అందుబాటులో లేదు. తక్షణ సహాయం కోసం దయచేసి 077998 10077 కు కాల్ చేయండి.',
    },
  },
  INTERNAL_ERROR: {
    httpStatus: 500,
    translationKey: 'errors.internalError',
    patientMessage: {
      en: 'We could not complete this action right now. Please call Elite Hospital reception at 077998 10077.',
      te: 'ప్రస్తుతం ఈ ప్రక్రియ పూర్తి కాలేదు. దయచేసి 077998 10077 లో రిసెప్షన్‌ను సంప్రదించండి.',
    },
  },
};

export interface DomainErrorOptions {
  readonly code: DomainErrorCode;
  readonly internalMessage: string;
  readonly correlationId?: string;
  readonly patientMessageOverride?: LocalizedText;
  readonly cause?: unknown;
}

/**
 * Structured domain error separating safe bilingual patient messages from internal
 * technical diagnostics. Never exposes SQL, stack traces, or secrets to clients.
 */
export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly httpStatus: number;
  readonly translationKey: string;
  readonly patientMessage: LocalizedText;
  readonly correlationId?: string;
  override readonly cause?: unknown;

  constructor(options: DomainErrorOptions) {
    super(options.internalMessage);
    this.name = 'DomainError';
    const descriptor = ERROR_DESCRIPTORS[options.code];
    this.code = options.code;
    this.httpStatus = descriptor.httpStatus;
    this.translationKey = descriptor.translationKey;
    this.patientMessage = options.patientMessageOverride ?? descriptor.patientMessage;
    this.correlationId = options.correlationId;
    this.cause = options.cause;
  }

  toPublicErrorPayload(locale: Locale = 'en'): {
    code: DomainErrorCode;
    translationKey: string;
    message: string;
    correlationId?: string;
  } {
    return {
      code: this.code,
      translationKey: this.translationKey,
      message: this.patientMessage[locale],
      ...(this.correlationId ? { correlationId: this.correlationId } : {}),
    };
  }
}

export function isDomainError(error: unknown): error is DomainError {
  return error instanceof DomainError;
}

export function getPatientErrorMessage(code: DomainErrorCode, locale: Locale = 'en'): string {
  return ERROR_DESCRIPTORS[code].patientMessage[locale];
}
