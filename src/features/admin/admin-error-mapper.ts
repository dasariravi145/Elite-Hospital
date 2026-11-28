import { ApiClientError } from '@/lib/api/client-contracts';
import type { Locale } from '@/types/i18n';

export type AdminErrorCategory =
  | 'session_expired'
  | 'access_denied'
  | 'recent_auth_required'
  | 'conflict'
  | 'rate_limited'
  | 'validation'
  | 'unavailable'
  | 'generic';

export interface MappedAdminError {
  readonly category: AdminErrorCategory;
  readonly title: string;
  readonly message: string;
}

export function mapAdminApiError(
  error: unknown,
  locale: Locale = 'en',
  options?: { readonly isAuthEndpoint?: boolean },
): MappedAdminError {
  const isTe = locale === 'te';

  if (error instanceof ApiClientError) {
    if (error.httpStatus === 401 && !options?.isAuthEndpoint) {
      return {
        category: 'session_expired',
        title: isTe ? 'సెషన్ ముగిసింది' : 'Session Expired',
        message: error.message,
      };
    }

    if (error.code === 'RECENT_AUTH_REQUIRED') {
      return {
        category: 'recent_auth_required',
        title: isTe ? 'పునః-ధృవీకరణ అవసరం' : 'Recent Authentication Required',
        message: error.message,
      };
    }

    if (error.httpStatus === 403 || error.code === 'ACCESS_DENIED') {
      return {
        category: 'access_denied',
        title: isTe ? 'ప్రవేశం తిరస్కరించబడింది' : 'Action Not Permitted',
        message: error.message,
      };
    }

    if (error.httpStatus === 409) {
      return {
        category: 'conflict',
        title: isTe ? 'డేటా నవీకరణ వైరుధ్యం' : 'Record Updated Elsewhere',
        message: error.message,
      };
    }

    if (error.httpStatus === 429 || error.code === 'RATE_LIMIT_EXCEEDED') {
      return {
        category: 'rate_limited',
        title: isTe ? 'తాత్కాలిక పరిమితి' : 'Too Many Attempts',
        message: error.message,
      };
    }

    if (error.httpStatus === 400 || error.httpStatus === 422) {
      return {
        category: 'validation',
        title: isTe ? 'వివరాలను సరిచూడండి' : 'Check Entered Information',
        message: error.message,
      };
    }

    if (error.httpStatus === 503 || error.code === 'DATABASE_UNAVAILABLE') {
      return {
        category: 'unavailable',
        title: isTe ? 'సేవ అందుబాటులో లేదు' : 'Service Temporarily Unavailable',
        message: error.message,
      };
    }

    return {
      category: 'generic',
      title: isTe ? 'చర్య పూర్తి కాలేదు' : 'Request Could Not Be Completed',
      message: error.message,
    };
  }

  return {
    category: 'generic',
    title: isTe ? 'అనుకోని లోపం' : 'Unexpected Error',
    message: isTe
      ? 'అడ్మిన్ సర్వర్‌ను సంప్రదించడంలో లోపం జరిగింది. మళ్లీ ప్రయత్నించండి.'
      : 'Unable to reach the administration service right now. Please try again.',
  };
}
