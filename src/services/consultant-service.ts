import {
  CONSULTANT_CONTENT_REPOSITORY,
  CONSULTANT_SCHEDULE_EXCEPTIONS,
  CONSULTANT_SCHEDULE_RULES,
} from '@/content/consultants';
import {
  type ConsultantPublicationCheckOptions,
  toConsultantPublicDTO,
} from '@/features/consultants/consultant-publication-policy';
import {
  type ConsultantSearchFilters,
  filterConsultants,
  sortConsultants,
} from '@/features/consultants/consultant-search';
import type {
  ConsultantAppointmentHandoff,
  ConsultantAuditEvent,
  ConsultantDomainRecord,
  ConsultantPublicDTO,
  ConsultantScheduleException,
  ConsultantScheduleRule,
  ConsultantSortOption,
  ConsultationType,
} from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import {
  appointmentHandoffSchema,
  consultantSlugParamSchema,
} from '@/validation/consultant';

/**
 * Lists strictly verified, published, non-archived consultants mapped to
 * privacy-safe public DTOs sorted in neutral hospital display order.
 */
export function listPublishedConsultants(
  repository: ReadonlyArray<ConsultantDomainRecord> = CONSULTANT_CONTENT_REPOSITORY,
  options: ConsultantPublicationCheckOptions = {},
): ReadonlyArray<ConsultantPublicDTO> {
  const published = repository
    .map((record) => toConsultantPublicDTO(record, options))
    .filter((dto): dto is ConsultantPublicDTO => dto !== null);

  return sortConsultants(published, 'display_order');
}

/**
 * Resolves a single published consultant by validated slug.
 * Returns `undefined` for malformed, unpublished, draft, or archived slugs.
 */
export function getPublishedConsultantBySlug(
  rawSlug: string,
  repository: ReadonlyArray<ConsultantDomainRecord> = CONSULTANT_CONTENT_REPOSITORY,
  options: ConsultantPublicationCheckOptions = {},
): ConsultantPublicDTO | undefined {
  const parsedSlug = consultantSlugParamSchema.safeParse(rawSlug);
  if (!parsedSlug.success) {
    return undefined;
  }

  return listPublishedConsultants(repository, options).find(
    (dto) => dto.slug === parsedSlug.data,
  );
}

/**
 * Retrieves published consultants linked to a given approved speciality.
 */
export function getPublishedConsultantsBySpeciality(
  specialitySlug: SpecialitySlug,
  repository: ReadonlyArray<ConsultantDomainRecord> = CONSULTANT_CONTENT_REPOSITORY,
  options: ConsultantPublicationCheckOptions = {},
): ReadonlyArray<ConsultantPublicDTO> {
  return listPublishedConsultants(repository, options).filter(
    (dto) =>
      dto.primarySpecialitySlug === specialitySlug ||
      dto.additionalSpecialitySlugs.includes(specialitySlug),
  );
}

export interface SearchAndFilterConsultantsParams extends ConsultantSearchFilters {
  sortBy?: ConsultantSortOption;
}

export function searchAndFilterConsultants(
  params: SearchAndFilterConsultantsParams,
  repository: ReadonlyArray<ConsultantDomainRecord> = CONSULTANT_CONTENT_REPOSITORY,
  scheduleRules: ReadonlyArray<ConsultantScheduleRule> = CONSULTANT_SCHEDULE_RULES,
  options: ConsultantPublicationCheckOptions = {},
): ReadonlyArray<ConsultantPublicDTO> {
  const published = listPublishedConsultants(repository, options);
  const filtered = filterConsultants(published, params, scheduleRules);
  return sortConsultants(filtered, params.sortBy ?? 'display_order');
}

/**
 * Resolves deterministic related consultants within the same approved medical speciality.
 * Never ranks superiority or automatically substitutes availability.
 */
export function getRelatedConsultants(
  consultant: ConsultantPublicDTO,
  limit = 3,
  repository: ReadonlyArray<ConsultantDomainRecord> = CONSULTANT_CONTENT_REPOSITORY,
  options: ConsultantPublicationCheckOptions = {},
): ReadonlyArray<ConsultantPublicDTO> {
  return listPublishedConsultants(repository, options)
    .filter(
      (candidate) =>
        candidate.id !== consultant.id &&
        (candidate.primarySpecialitySlug === consultant.primarySpecialitySlug ||
          candidate.additionalSpecialitySlugs.includes(consultant.primarySpecialitySlug)),
    )
    .slice(0, limit);
}

export function getApprovedSchedulesForConsultant(
  consultantId: string,
  scheduleRules: ReadonlyArray<ConsultantScheduleRule> = CONSULTANT_SCHEDULE_RULES,
): ReadonlyArray<ConsultantScheduleRule> {
  return scheduleRules.filter(
    (rule) =>
      rule.consultantId === consultantId &&
      rule.isActive &&
      rule.approvalStatus === 'approved',
  );
}

export function getApprovedExceptionsForConsultant(
  consultantId: string,
  exceptions: ReadonlyArray<ConsultantScheduleException> = CONSULTANT_SCHEDULE_EXCEPTIONS,
): ReadonlyArray<ConsultantScheduleException> {
  return exceptions.filter(
    (exc) =>
      exc.isActive &&
      exc.approvalStatus === 'approved' &&
      (exc.consultantId === consultantId || exc.consultantId === null),
  );
}

export interface AppointmentEligibilityResult {
  eligible: boolean;
  reason?: string;
}

/**
 * Server-compatible eligibility validation before creating appointment handoffs
 * or accepting future booking submissions. Never relies solely on UI state.
 */
export function checkAppointmentRequestEligibility(
  consultantId: string,
  specialitySlug: SpecialitySlug,
  consultationType: ConsultationType = 'in_person',
  repository: ReadonlyArray<ConsultantDomainRecord> = CONSULTANT_CONTENT_REPOSITORY,
): AppointmentEligibilityResult {
  const published = listPublishedConsultants(repository).find(
    (dto) => dto.id === consultantId,
  );

  if (!published) {
    return {
      eligible: false,
      reason: 'Consultant is unpublished, inactive, or not found.',
    };
  }

  if (!published.appointmentRequestEligible) {
    return {
      eligible: false,
      reason: 'Online appointment requests are disabled for this consultant.',
    };
  }

  const belongsToSpeciality =
    published.primarySpecialitySlug === specialitySlug ||
    published.additionalSpecialitySlugs.includes(specialitySlug);

  if (!belongsToSpeciality) {
    return {
      eligible: false,
      reason: 'Consultant is not assigned to the requested medical speciality.',
    };
  }

  if (consultationType === 'online' && !published.onlineConsultationEligible) {
    return {
      eligible: false,
      reason: 'Online consultation is not approved for this consultant.',
    };
  }

  if (!published.consultationTypes.includes(consultationType)) {
    return {
      eligible: false,
      reason: 'Requested consultation type is unavailable.',
    };
  }

  return { eligible: true };
}

/**
 * Builds a privacy-safe appointment booking handoff URL carrying ONLY non-PII routing
 * context (`consultant`, `speciality`, `date`, `session`, `type`).
 */
export function createAppointmentBookingHandoffUrl(
  handoff: ConsultantAppointmentHandoff,
): string | null {
  const parsed = appointmentHandoffSchema.safeParse(handoff);
  if (!parsed.success) {
    return null;
  }

  const search = new URLSearchParams();
  search.set('consultant', parsed.data.consultantId);
  search.set('speciality', parsed.data.specialitySlug);

  if (parsed.data.preferredDate) {
    search.set('date', parsed.data.preferredDate);
  }
  if (parsed.data.preferredSession) {
    search.set('session', parsed.data.preferredSession);
  }
  if (parsed.data.consultationType) {
    search.set('type', parsed.data.consultationType);
  }

  return `/appointments?${search.toString()}`;
}

export function createConsultantAuditEvent(
  event: Omit<ConsultantAuditEvent, 'eventId' | 'occurredAt'>,
): ConsultantAuditEvent {
  return {
    ...event,
    eventId: `audit-consultant-${Date.now()}`,
    occurredAt: new Date().toISOString(),
  };
}
