import { ApiClientError } from '@/lib/api/client-contracts';
import type { Locale } from '@/types/i18n';
import type { BookingStep, BookingStepErrorItem } from '@/features/appointments/booking-state';
import { resolveStepForField } from '@/features/appointments/booking-validation';

export interface MappedSubmissionFailure {
  readonly outcome: 'uncertain' | 'error';
  readonly title: string;
  readonly message: string;
  readonly fieldErrors: ReadonlyArray<BookingStepErrorItem>;
  readonly navigateToStep?: BookingStep;
}

/**
 * Translates backend API errors and network interruptions into calm, patient-safe EN/TE
 * guidance without ever exposing stack traces, database hosts, SQL statements, or secrets.
 */
export function mapAppointmentSubmissionError(
  error: unknown,
  locale: Locale,
): MappedSubmissionFailure {
  const isTe = locale === 'te';

  if (error instanceof ApiClientError) {
    // 1. Ambiguous transport / gateway outcomes where persistence status is unknown:
    //    preserve idempotency key and present honest uncertain-outcome retry guidance.
    if (
      error.code === 'REQUEST_TIMEOUT' ||
      error.code === 'NETWORK_ERROR' ||
      error.code === 'INVALID_RESPONSE' ||
      error.httpStatus === 0 ||
      error.httpStatus === 502 ||
      error.httpStatus === 504
    ) {
      return {
        outcome: 'uncertain',
        title: isTe
          ? 'అభ్యర్థన స్థితిని నిర్ధారించలేకపోయాము'
          : 'Could not confirm whether your request was received',
        message: isTe
          ? 'నెట్‌వర్క్ అంతరాయం కారణంగా ఆసుపత్రి సర్వర్ స్పందన అందలేదు. నకిలీ అభ్యర్థన లేకుండా మళ్లీ సురక్షితంగా ప్రయత్నించండి లేదా 077998 10077 కు కాల్ చేయండి.'
          : 'We could not confirm whether your request was received. Please retry safely or contact hospital reception at 077998 10077.',
        fieldErrors: [],
      };
    }

    const mappedFieldErrors: BookingStepErrorItem[] = (error.fieldErrors ?? []).map((fe) => ({
      field: fe.field,
      message: fe.message,
      targetStep: resolveStepForField(fe.field),
    }));

    const firstFixableStep = mappedFieldErrors[0]?.targetStep;

    switch (error.code) {
      case 'VALIDATION_ERROR':
        return {
          outcome: 'error',
          title: isTe ? 'దయచేసి వివరాలను తనిఖీ చేయండి' : 'Please check the entered information',
          message:
            mappedFieldErrors.length > 0
              ? isTe
                ? 'క్రింది వివరాలు సరిగ్గా లేవు. దయచేసి సరిచేసి మళ్లీ పంపండి.'
                : 'One or more fields require correction before submitting your request.'
              : error.message,
          fieldErrors: mappedFieldErrors,
          navigateToStep: firstFixableStep,
        };

      case 'CONSULTANT_NOT_ELIGIBLE':
        return {
          outcome: 'error',
          title: isTe
            ? 'ఎంచుకున్న వైద్యులు ప్రస్తుతం అందుబాటులో లేరు'
            : 'Selected consultant selection needs review',
          message: isTe
            ? 'ఎంచుకున్న వైద్యులు ప్రస్తుత ఎంపికకు అందుబాటులో లేరు. దయచేసి "నిర్దిష్ట వైద్యుడి ఎంపిక లేదు" ఎంచుకొని కొనసాగండి.'
            : 'The selected consultant is no longer eligible for this consultation request. Please choose "No specific consultant preference." or select another option.',
          fieldErrors: [
            {
              field: 'requestedConsultantId',
              targetStep: 1,
              message: isTe
                ? 'దయచేసి దశ 01 లో వైద్యుల ఎంపికను నవీకరించండి.'
                : 'Please review your consultant selection in Step 01.',
            },
          ],
          navigateToStep: 1,
        };

      case 'APPOINTMENT_REQUESTS_DISABLED':
        return {
          outcome: 'error',
          title: isTe
            ? 'ఆన్‌లైన్ అభ్యర్థనలు నిలిపివేయబడ్డాయి'
            : 'Online appointment requests unavailable',
          message: isTe
            ? 'ఆన్‌లైన్ అపాయింట్మెంట్ సేవ ప్రస్తుతం తాత్కాలికంగా నిలిపివేయబడింది. దయచేసి 077998 10077 కు కాల్ చేయండి.'
            : 'Online appointment requests are currently paused. Please call Elite Hospital reception at 077998 10077.',
          fieldErrors: [],
        };

      case 'PRIVACY_REQUIREMENTS_NOT_MET':
        return {
          outcome: 'error',
          title: isTe
            ? 'గోప్యతా విధాన ఆమోదం అవసరం'
            : 'Privacy policy version requires approval',
          message: isTe
            ? 'ఆన్‌లైన్ బుకింగ్ కోసం గోప్యతా విధానం ఆమోదించబడాల్సి ఉంది. దయచేసి 077998 10077 కు కాల్ చేయండి.'
            : 'Required hospital privacy policy approval is unavailable right now. Please call reception at 077998 10077.',
          fieldErrors: [],
        };

      case 'CONCURRENT_MODIFICATION':
        return {
          outcome: 'error',
          title: isTe
            ? 'అదే అభ్యర్థన ఇప్పటికే ప్రాసెస్ అవుతోంది'
            : 'Request already in progress or previously sent',
          message: isTe
            ? 'మీ అభ్యర్థనను ఇప్పటికే స్వీకరించడానికి ప్రయత్నిస్తున్నాము. దయచేసి మళ్లీ కొత్తగా పంపకండి లేదా 077998 10077 ను సంప్రదించండి.'
            : 'A matching appointment request submission is already recorded or being processed. Avoid sending duplicate requests or call 077998 10077.',
          fieldErrors: [],
        };

      case 'RATE_LIMIT_EXCEEDED':
        return {
          outcome: 'error',
          title: isTe ? 'అధిక అభ్యర్థనలు పంపబడ్డాయి' : 'Too many requests in a short window',
          message: isTe
            ? 'భద్రతా కారణాల వల్ల దయచేసి కొన్ని నిమిషాలు ఆగి ప్రయత్నించండి లేదా 077998 10077 కు కాల్ చేయండి.'
            : 'For security reasons, please pause briefly before submitting again, or call hospital reception at 077998 10077.',
          fieldErrors: [],
        };

      case 'DATABASE_UNAVAILABLE':
        return {
          outcome: 'error',
          title: isTe
            ? 'సేవ తాత్కాలికంగా అందుబాటులో లేదు'
            : 'Hospital booking system temporarily busy',
          message: isTe
            ? 'ఆసుపత్రి సర్వర్ తాత్కాలికంగా అందుబాటులో లేదు. మీ వివరాలు పోలేదు — కాసేపటి తర్వాత ప్రయత్నించండి లేదా 077998 10077 కు కాల్ చేయండి.'
            : 'The booking service is temporarily unavailable. Your entered details remain intact; try again shortly or call 077998 10077.',
          fieldErrors: [],
        };

      default:
        return {
          outcome: 'error',
          title: isTe ? 'అభ్యర్థన పంపలేకపోయాము' : 'Unable to complete appointment request',
          message: isTe
            ? 'దయచేసి వివరాలు సరిచూసుకొని మళ్లీ ప్రయత్నించండి లేదా 077998 10077 కు కాల్ చేయండి.'
            : 'We could not complete your request right now. Please try again or call 077998 10077.',
          fieldErrors: mappedFieldErrors,
          navigateToStep: firstFixableStep,
        };
    }
  }

  return {
    outcome: 'uncertain',
    title: isTe
      ? 'అభ్యర్థన స్థితిని నిర్ధారించలేకపోయాము'
      : 'Could not verify submission response',
    message: isTe
      ? 'దయచేసి మళ్లీ సురక్షితంగా ప్రయత్నించండి లేదా 077998 10077 లో రిసెప్షన్ను సంప్రదించండి.'
      : 'We could not confirm whether your request was received. Please retry safely or contact hospital reception at 077998 10077.',
    fieldErrors: [],
  };
}
