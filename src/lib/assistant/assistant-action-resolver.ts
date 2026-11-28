import { ALLOWED_SUGGESTED_ACTIONS } from '@/config/assistant';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import type {
  ConversationActionCode,
  ConversationSuggestedActionDTO,
} from '@/domain/assistant/types';
import type { SpecialitySlug } from '@/types/hospital';

const SENSITIVE_ROUTE_PREFIXES = [
  '/admin',
  '/api',
  '/login',
  '/verify',
  '/reset-password',
  '/appointments/track',
  '/appointments/manage',
] as const;

export function isSensitiveAssistantHiddenRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  const clean = pathname.trim().toLowerCase();
  return SENSITIVE_ROUTE_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`),
  );
}

/**
 * Pure browser-safe URL sanitizer restricting assistant links strictly to approved
 * relative paths or verified `tel:` / Hospital Directions links.
 */
export function sanitizeAssistantClientHref(rawHref: string): string | null {
  const trimmed = rawHref.trim();
  if (!trimmed || /[\r\n\0]/.test(trimmed)) return null;
  const lower = trimmed.toLowerCase();

  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    trimmed.startsWith('//')
  ) {
    return null;
  }

  if (trimmed === 'tel:112' || trimmed === HOSPITAL_CONFIG.contact.telHref) {
    return trimmed;
  }

  if (trimmed === HOSPITAL_CONFIG.address.directionsUrl) {
    return trimmed;
  }

  if (trimmed.startsWith('/')) {
    if (
      trimmed.includes('..') ||
      lower.startsWith('/admin') ||
      lower.startsWith('/api') ||
      lower.startsWith('/_next')
    ) {
      return null;
    }
    return trimmed;
  }

  return null;
}

/**
 * Strips raw HTML tags and control characters from untrusted response text prior to rendering.
 */
export function sanitizeAssistantRenderText(rawText: string): string {
  return rawText
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

export function resolveSuggestedActionHref(
  action: Pick<ConversationSuggestedActionDTO, 'code' | 'href'>,
  preselection?: {
    readonly specialitySlug?: SpecialitySlug | null;
    readonly consultantSlug?: string | null;
  },
): {
  readonly href: string;
  readonly isExternal: boolean;
  readonly isTel: boolean;
} {
  const registryEntry = ALLOWED_SUGGESTED_ACTIONS[action.code];
  const baseHref = registryEntry?.href ?? '/contact';

  if (action.code === 'BOOK_APPOINTMENT') {
    const params = new URLSearchParams();
    if (preselection?.specialitySlug) {
      params.set('speciality', preselection.specialitySlug);
    }
    if (preselection?.consultantSlug && /^[a-z0-9-]+$/i.test(preselection.consultantSlug)) {
      params.set('consultant', preselection.consultantSlug);
    }
    const qs = params.toString();
    return {
      href: qs ? `/appointments?${qs}` : '/appointments',
      isExternal: false,
      isTel: false,
    };
  }

  if (action.code === 'GET_DIRECTIONS') {
    return {
      href: HOSPITAL_CONFIG.address.directionsUrl,
      isExternal: true,
      isTel: false,
    };
  }

  if (action.code === 'EMERGENCY_ASSISTANCE') {
    return {
      href: 'tel:112',
      isExternal: false,
      isTel: true,
    };
  }

  const clean = sanitizeAssistantClientHref(baseHref) ?? '/contact';
  return {
    href: clean,
    isExternal: false,
    isTel: clean.startsWith('tel:'),
  };
}

export interface AssistantQuickActionItem {
  readonly id: string;
  readonly code: ConversationActionCode;
  readonly href: string;
  readonly kind: 'internal_route' | 'hash_or_route';
  readonly label: { readonly en: string; readonly te: string };
}

export const ASSISTANT_QUICK_ACTIONS: ReadonlyArray<AssistantQuickActionItem> = [
  {
    id: 'qa-request-appointment',
    code: 'BOOK_APPOINTMENT',
    href: '/appointments',
    kind: 'internal_route',
    label: { en: 'Request Appointment', te: 'అపాయింట్‌మెంట్ అభ్యర్థించండి' },
  },
  {
    id: 'qa-find-doctor',
    code: 'VIEW_CONSULTANTS',
    href: '/doctors',
    kind: 'internal_route',
    label: { en: 'Find a Doctor', te: 'వైద్యులను కనుగొనండి' },
  },
  {
    id: 'qa-specialities',
    code: 'VIEW_SPECIALITIES',
    href: '/specialities',
    kind: 'internal_route',
    label: { en: 'Medical Specialities', te: 'వైద్య విభాగాలు' },
  },
  {
    id: 'qa-opd-timings',
    code: 'VIEW_OPD_INFORMATION',
    href: '/contact',
    kind: 'internal_route',
    label: { en: 'OPD Timings', te: 'ఓపీడీ సమయాలు' },
  },
  {
    id: 'qa-location',
    code: 'GET_DIRECTIONS',
    href: '/contact',
    kind: 'internal_route',
    label: { en: 'Hospital Location', te: 'ఆసుపత్రి చిరునామా' },
  },
  {
    id: 'qa-contact',
    code: 'CONTACT_HOSPITAL',
    href: '/contact',
    kind: 'internal_route',
    label: { en: 'Contact Hospital', te: 'ఆసుపత్రిని సంప్రదించండి' },
  },
  {
    id: 'qa-checkups',
    code: 'HEALTH_CHECKUP_ENQUIRY',
    href: '/health-checkups',
    kind: 'internal_route',
    label: { en: 'Health Checkup Enquiry', te: 'హెల్త్ చెకప్ వివరాలు' },
  },
  {
    id: 'qa-insurance',
    code: 'INSURANCE_ENQUIRY',
    href: '/insurance',
    kind: 'internal_route',
    label: { en: 'Insurance Enquiry', te: 'బీమా & బిల్లింగ్ వివరాలు' },
  },
];
