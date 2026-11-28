import { getTodayIstIsoDate } from '@/lib/formatting';
import type { ConsultationType } from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import { specialitySlugSchema } from '@/validation/appointment';
import { consultantConsultationTypeSchema } from '@/validation/consultant';
import { isoDateSchema } from '@/validation/common';

/**
 * Generates an opaque per-operation idempotency key (16..128 alphanumeric/._:- chars)
 * using Web Crypto CSPRNG rather than weak Math.random entropy.
 */
export function generateBookingIdempotencyKey(): string {
  if (typeof globalThis.crypto !== 'undefined') {
    if (typeof globalThis.crypto.randomUUID === 'function') {
      return `eh-req-${globalThis.crypto.randomUUID()}`;
    }
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `eh-req-${hex}`;
  }
  return `eh-req-${Date.now()}-${'0000000000000000'}`;
}

export interface SafeBookingHandoffInput {
  readonly specialitySlug?: SpecialitySlug;
  readonly consultantId?: string;
  readonly preferredDate?: string;
  readonly preferredSession?: 'morning' | 'evening' | 'MORNING' | 'EVENING';
  readonly consultationType?: ConsultationType;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Builds a `/appointments?...` link carrying STRICTLY non-PII contextual routing
 * parameters (speciality, consultant UUID, date, session, consultationType).
 * Never encodes patient names, telephone numbers, emails, or clinical terms.
 */
export function buildSafeAppointmentHandoffHref(
  input?: SafeBookingHandoffInput,
): string {
  if (!input) {
    return '/appointments';
  }

  const params = new URLSearchParams();
  if (input.specialitySlug && specialitySlugSchema.safeParse(input.specialitySlug).success) {
    params.set('speciality', input.specialitySlug);
  }
  if (input.consultantId && UUID_RE.test(input.consultantId)) {
    params.set('consultant', input.consultantId);
  }
  if (input.preferredDate && isoDateSchema.safeParse(input.preferredDate).success) {
    if (input.preferredDate >= getTodayIstIsoDate()) {
      params.set('date', input.preferredDate);
    }
  }
  if (input.preferredSession) {
    const normalized = input.preferredSession.toLowerCase();
    if (normalized === 'morning' || normalized === 'evening') {
      params.set('session', normalized);
    }
  }
  if (
    input.consultationType &&
    consultantConsultationTypeSchema.safeParse(input.consultationType).success
  ) {
    params.set('type', input.consultationType);
  }

  const qs = params.toString();
  return qs ? `/appointments?${qs}` : '/appointments';
}
