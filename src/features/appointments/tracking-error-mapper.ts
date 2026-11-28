import { ApiClientError } from '@/lib/api/client-contracts';
import type { Locale } from '@/types/i18n';

export interface MappedTrackingError {
  readonly kind: 'session_expired' | 'uncertain' | 'provider_unavailable' | 'error';
  readonly title: string;
  readonly message: string;
}

/**
 * Translates verification, status, cancellation, and rescheduling API errors
 * cleanly in EN/TE without leaking secrets, OTP digests, existence signals, or SQL traces.
 */
export function mapAppointmentTrackingError(
  error: unknown,
  locale: Locale,
  context: 'request_otp' | 'confirm_otp' | 'status' | 'mutation',
): MappedTrackingError {
  const isTe = locale === 'te';

  if (error instanceof ApiClientError) {
    if (
      error.code === 'REQUEST_TIMEOUT' ||
      error.code === 'NETWORK_ERROR' ||
      error.code === 'INVALID_RESPONSE' ||
      error.httpStatus === 0 ||
      error.httpStatus === 502 ||
      error.httpStatus === 504
    ) {
      return {
        kind: 'uncertain',
        title: isTe
          ? 'సర్వర్ స్పందన నిర్ధారించలేకపోయాము'
          : 'Unable to confirm connection outcome',
        message: isTe
          ? 'నెట్‌వర్క్ అంతరాయం ఏర్పడింది. దయచేసి మళ్లీ సురక్షితంగా ప్రయత్నించండి లేదా 077998 10077 కు కాల్ చేయండి.'
          : 'Network connection interrupted. Please retry safely or contact Elite Hospital reception at 077998 10077.',
      };
    }

    if (
      error.code === 'VERIFICATION_REQUIRED' &&
      (context === 'status' || context === 'mutation')
    ) {
      return {
        kind: 'session_expired',
        title: isTe ? 'సెషన్ గడువు ముగిసింది' : 'Verification session ended',
        message: isTe
          ? 'మీ గోప్యత కోసం ఈ అపాయింట్మెంట్ ట్రాకింగ్ సెషన్ ముగిసింది. దయచేసి మీ యాక్సెస్‌ను మళ్లీ ధృవీకరించండి.'
          : 'For your privacy, this appointment tracking session has ended. Please verify your access again.',
      };
    }

    switch (error.code) {
      case 'NOTIFICATION_PROVIDER_UNAVAILABLE':
        return {
          kind: 'provider_unavailable',
          title: isTe
            ? 'ధృవీకరణ సేవ ప్రస్తుతం అందుబాటులో లేదు'
            : 'Verification service temporarily unavailable',
          message: isTe
            ? 'సందేశ పంపిణీ సేవ ప్రస్తుతం అందుబాటులో లేదు. సహాయం కోసం దయచేసి 077998 10077 లో రిసెప్షన్‌కు కాల్ చేయండి.'
            : 'Online verification delivery is currently unavailable. Please call hospital reception at 077998 10077 with your appointment reference.',
        };

      case 'VERIFICATION_REQUIRED':
        return {
          kind: 'error',
          title: isTe ? 'ధృవీకరణ కోడ్ సరిపోలలేదు లేదా గడువు ముగిసింది' : 'Verification could not be completed',
          message: isTe
            ? 'నమోదు చేసిన కోడ్ సరికాదు, గడువు ముగిసింది లేదా గరిష్ట ప్రయత్నాల పరిమితి పూర్తయింది. దయచేసి మళ్లీ కోడ్ అభ్యర్థించండి.'
            : 'The verification code could not be accepted (invalid, expired, or maximum attempts reached). Please check the code or request a new one.',
        };

      case 'ACCESS_DENIED':
        return {
          kind: 'error',
          title: isTe ? 'యాక్సెస్ అనుమతి లేదు' : 'Authorisation check failed',
          message: isTe
            ? 'ఈ అపాయింట్మెంట్ వివరాలను చూడటానికి సరైన ధృవీకరణ అవసరం.'
            : 'You are not authorised for this appointment action. Please verify your target reference again or call 077998 10077.',
        };

      case 'RATE_LIMIT_EXCEEDED':
        return {
          kind: 'error',
          title: isTe ? 'తాత్కాలిక విరామం అవసరం' : 'Please pause before requesting again',
          message: isTe
            ? 'భద్రతా నియమాల ప్రకారం దయచేసి కాసేపు ఆగి ప్రయత్నించండి లేదా 077998 10077 కు కాల్ చేయండి.'
            : 'For your security, repeated requests are temporarily limited. Please wait briefly before retrying or call 077998 10077.',
        };

      case 'INVALID_STATUS_TRANSITION':
        return {
          kind: 'error',
          title: isTe ? 'ఈ మార్పు ప్రస్తుతం అనుమతించబడదు' : 'Action unavailable in current appointment status',
          message: isTe
            ? 'ప్రస్తుత అపాయింట్మెంట్ స్థితిలో ఈ అభ్యర్థన చేయలేరు. వివరాలకు రిఫ్రెష్ చేయండి లేదా 077998 10077 కు కాల్ చేయండి.'
            : 'This action is no longer permitted for the appointment’s current status. Refresh status or contact reception at 077998 10077.',
        };

      case 'CONCURRENT_MODIFICATION':
        return {
          kind: 'error',
          title: isTe ? 'అభ్యర్థన ఇప్పటికే నవీకరించబడింది' : 'Appointment or request already updated',
          message: isTe
            ? 'మీ అపాయింట్మెంట్ వివరాలు లేదా అభ్యర్థన ఇప్పటికే మారింది. దయచేసి తాజా స్థితిని రిఫ్రెష్ చేసి చూడండి.'
            : 'Your appointment or pending proposal has been updated since this screen loaded. Please refresh status.',
        };

      case 'APPOINTMENT_CAPACITY_EXCEEDED':
      case 'SCHEDULE_UNAVAILABLE':
        return {
          kind: 'error',
          title: isTe ? 'సూచించిన సమయం ప్రస్తుతం అందుబాటులో లేదు' : 'Requested timing is no longer available',
          message: isTe
            ? 'దయచేసి వేరే తేదీని ఎంచుకోండి లేదా ప్రత్యామ్నాయ సమయాల కోసం 077998 10077 లో రిసెప్షన్‌ను సంప్రదించండి.'
            : 'That timing is no longer available for self-service confirmation. Please select another option or call reception at 077998 10077.',
        };

      case 'INVALID_APPOINTMENT_DATE':
        return {
          kind: 'error',
          title: isTe ? 'చెల్లుబాటు అయ్యే తేదీని ఎంచుకోండి' : 'Selected date unavailable',
          message: isTe
            ? 'ఎంచుకున్న తేదీ ఆసుపత్రి ఓపీడీ పరిధిలో లేదు లేదా మూసివేయబడింది.'
            : 'The chosen date falls on an OPD closure or outside the permitted booking window.',
        };

      case 'DATABASE_UNAVAILABLE':
        return {
          kind: 'error',
          title: isTe ? 'సేవ తాత్కాలికంగా అందుబాటులో లేదు' : 'Hospital tracking service temporarily busy',
          message: isTe
            ? 'దయచేసి కాసేపటి తర్వాత మళ్లీ ప్రయత్నించండి లేదా 077998 10077 కు కాల్ చేయండి.'
            : 'Service is temporarily unavailable. Please retry shortly or call hospital reception at 077998 10077.',
        };

      default:
        return {
          kind: 'error',
          title: isTe ? 'వివరాలు లోడ్ చేయలేకపోయాము' : 'Unable to complete request',
          message: isTe
            ? 'దయచేసి వివరాలు సరిచూసుకొని మళ్లీ ప్రయత్నించండి లేదా 077998 10077 కు కాల్ చేయండి.'
            : 'We could not complete that request. Please retry or call Elite Hospital reception at 077998 10077.',
        };
    }
  }

  return {
    kind: 'uncertain',
    title: isTe ? 'స్పందన నిర్ధారించలేకపోయాము' : 'Unable to confirm request status',
    message: isTe
      ? 'దయచేసి మళ్లీ ప్రయత్నించండి లేదా 077998 10077 లో రిసెప్షన్ను సంప్రదించండి.'
      : 'Please refresh status or call hospital reception at 077998 10077.',
  };
}
