import 'server-only';
import { getServerEnv } from '@/config/env';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { OTP_SECURITY_POLICY, RATE_LIMIT_POLICIES } from '@/config/security';
import { PRIVACY_POLICY_DOCUMENT } from '@/content/legal';
import { SPECIALITIES_REGISTRY } from '@/content/specialities';
import { DomainError } from '@/domain/errors';
import {
  createSuccessResponse,
  enforceEndpointRateLimit,
  executeApiHandler,
} from '@/server/api/pipeline';
import {
  type ApiRuntimeDependencies,
  createFallbackInMemoryLimiterForStatelessRoutes,
  withApiRuntime,
} from '@/server/api/runtime';
import { evaluateAppointmentAvailability } from '@/services/appointments/appointment-availability-service';
import { toHospitalIsoDate } from '@/lib/date-time/hospital-time';
import {
  getPublishedConsultantBySlug,
  searchAndFilterConsultants,
} from '@/services/consultant-service';
import {
  readPublicConsultantBySlugFromUow,
  readPublicConsultantsFromUow,
} from '@/services/admin/public-content-invalidation-service';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import {
  availabilityQuerySchema,
  publicConsultantsQuerySchema,
} from '@/validation/api-v1';
import { consultantSlugParamSchema } from '@/validation/consultant';

export interface PublicSpecialityApiItem {
  readonly id: string;
  readonly slug: SpecialitySlug;
  readonly nameEn: string;
  readonly nameTe: string;
  readonly shortDescriptionEn: string;
  readonly shortDescriptionTe: string;
  readonly appointmentRequestEligible: boolean;
}

export async function handleGetSpecialities(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/specialities',
      operationName: 'list_public_specialities',
    },
    async ({ correlationId }) => {
      const env = getServerEnv();
      const limiter =
        overrideDeps?.rateLimiter ?? createFallbackInMemoryLimiterForStatelessRoutes();
      await enforceEndpointRateLimit({
        request,
        limiter,
        scope: 'public_specialities',
        policy: RATE_LIMIT_POLICIES.publicDirectoryRead,
        correlationId,
      });

      let items: ReadonlyArray<PublicSpecialityApiItem>;

      if (overrideDeps || env.DATABASE_URL) {
        items = await withApiRuntime(
          async ({ uow }) => {
            const govRows = await uow
              .getReadRepositories()
              .consultantGovernance.listSpecialitiesGovernance();
            const activeGov = govRows
              .filter((g) => g.isActive && g.publicationStatus === 'published')
              .sort((a, b) => a.displayOrder - b.displayOrder);
            if (activeGov.length > 0) {
              return activeGov.map((row) => ({
                id: row.id,
                slug: row.slug,
                nameEn: row.name.en,
                nameTe: row.name.te,
                shortDescriptionEn: row.summary.en,
                shortDescriptionTe: row.summary.te,
                appointmentRequestEligible: row.appointmentRequestEligible,
              }));
            }
            const dbRows = await uow.getReadRepositories().specialities.listPublicActive();
            if (dbRows.length > 0) {
              return dbRows.map((row) => ({
                id: row.id,
                slug: row.slug,
                nameEn: row.name.en,
                nameTe: row.name.te,
                shortDescriptionEn: row.summary.en,
                shortDescriptionTe: row.summary.te,
                appointmentRequestEligible: row.appointmentRequestEligible,
              }));
            }
            return SPECIALITIES_REGISTRY.map((spec) => ({
              id: spec.slug,
              slug: spec.slug,
              nameEn: spec.name.en,
              nameTe: spec.name.te,
              shortDescriptionEn: spec.summary.en,
              shortDescriptionTe: spec.summary.te,
              appointmentRequestEligible: false,
            }));
          },
          { overrideDeps },
        );
      } else {
        items = SPECIALITIES_REGISTRY.map((spec) => ({
          id: spec.slug,
          slug: spec.slug,
          nameEn: spec.name.en,
          nameTe: spec.name.te,
          shortDescriptionEn: spec.summary.en,
          shortDescriptionTe: spec.summary.te,
          appointmentRequestEligible: false,
        }));
      }

      return createSuccessResponse(items, {
        correlationId,
        status: 200,
        cacheControl: 'public, s-maxage=300, stale-while-revalidate=600',
      });
    },
  );
}

export async function handleGetConsultants(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/consultants',
      operationName: 'list_public_consultants',
    },
    async ({ correlationId }) => {
      const limiter =
        overrideDeps?.rateLimiter ?? createFallbackInMemoryLimiterForStatelessRoutes();
      await enforceEndpointRateLimit({
        request,
        limiter,
        scope: 'public_consultants',
        policy: RATE_LIMIT_POLICIES.publicDirectoryRead,
        correlationId,
      });

      const url = new URL(request.url);
      const rawParams = Object.fromEntries(url.searchParams.entries());
      const query = publicConsultantsQuerySchema.parse(rawParams);

      const env = getServerEnv();
      let results: ReadonlyArray<ConsultantPublicDTO> = [];

      if (overrideDeps || env.DATABASE_URL) {
        results = await withApiRuntime(
          async ({ uow }) => {
            const { consultants } = await readPublicConsultantsFromUow(uow, {
              specialitySlug: query.speciality,
              consultationType: query.consultationType,
              language: query.language,
              search: query.search,
            });
            return consultants.slice(query.offset, query.offset + query.limit);
          },
          { overrideDeps },
        );
      } else {
        const filtered = searchAndFilterConsultants({
          specialitySlugs: query.speciality ? [query.speciality] : undefined,
          consultationType: query.consultationType,
          language: query.language,
          query: query.search,
        });
        results = filtered.slice(query.offset, query.offset + query.limit);
      }

      return createSuccessResponse(results, {
        correlationId,
        status: 200,
        pagination: {
          limit: query.limit,
          offset: query.offset,
          count: results.length,
        },
        cacheControl: 'public, s-maxage=120, stale-while-revalidate=300',
      });
    },
  );
}

export async function handleGetConsultantBySlug(
  request: Request,
  rawSlug: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/consultants/[slug]',
      operationName: 'get_public_consultant_detail',
    },
    async ({ correlationId }) => {
      const slugParsed = consultantSlugParamSchema.safeParse(rawSlug);
      if (!slugParsed.success) {
        throw new DomainError({
          code: 'VALIDATION_ERROR',
          correlationId,
          internalMessage: 'Malformed consultant slug parameter.',
        });
      }

      const limiter =
        overrideDeps?.rateLimiter ?? createFallbackInMemoryLimiterForStatelessRoutes();
      await enforceEndpointRateLimit({
        request,
        limiter,
        scope: 'public_consultant_detail',
        policy: RATE_LIMIT_POLICIES.publicDirectoryRead,
        correlationId,
      });

      const env = getServerEnv();
      let consultant: ConsultantPublicDTO | null = null;

      if (overrideDeps || env.DATABASE_URL) {
        consultant = await withApiRuntime(
          async ({ uow }) => {
            const detail = await readPublicConsultantBySlugFromUow(
              uow,
              slugParsed.data,
            );
            return detail?.consultant ?? null;
          },
          { overrideDeps },
        );
      } else {
        consultant = getPublishedConsultantBySlug(slugParsed.data) ?? null;
      }

      if (!consultant) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId,
          internalMessage: `Published consultant profile not found for slug "${slugParsed.data}".`,
        });
      }

      return createSuccessResponse(consultant, {
        correlationId,
        status: 200,
        cacheControl: 'public, s-maxage=120, stale-while-revalidate=300',
      });
    },
  );
}

export async function handleGetAppointmentConfiguration(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/appointments/configuration',
      operationName: 'get_appointment_configuration',
    },
    async ({ correlationId }) => {
      const env = getServerEnv();
      let dbSettingsEnabled = false;
      let onlineConsultationEnabled = false;
      let bookingWindowDays = env.APPOINTMENT_BOOKING_WINDOW_DAYS;
      let approvedPrivacyVersionTag: string | null = null;
      let hasOperationalVerificationProvider = false;
      let operationalVerificationChannels: ReadonlyArray<'sms' | 'email' | 'whatsapp'> = [];

      if (overrideDeps || env.DATABASE_URL) {
        await withApiRuntime(
          async ({ uow, providers }) => {
            const repos = uow.getReadRepositories();
            const settings = await repos.hospitalSettings.getByHospitalKey(
              'elite-hospital-tirupati',
            );
            if (settings) {
              dbSettingsEnabled = settings.appointmentRequestsEnabled;
              onlineConsultationEnabled = settings.onlineConsultationEnabled;
              bookingWindowDays = settings.bookingWindowDays;
            }
            const cmsLegalDocs = await repos.cmsContent.listCmsLegalDocuments();
            const publishedCmsPrivacy = cmsLegalDocs
              .filter(
                (doc) =>
                  doc.documentType === 'privacy-policy' &&
                  doc.status === 'PUBLISHED' &&
                  doc.legalReviewStatus === 'approved',
              )
              .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0];

            const approvedPolicy = await repos.legalVersions.findByTypeAndVersion(
              'privacy-policy',
              PRIVACY_POLICY_DOCUMENT.version,
            );
            const approvedProductionFallback =
              await repos.legalVersions.findByTypeAndVersion(
                'privacy-policy',
                'v1.0-approved',
              );
            const activeDoc =
              approvedPolicy?.approvalStatus === 'approved'
                ? approvedPolicy
                : approvedProductionFallback?.approvalStatus === 'approved'
                  ? approvedProductionFallback
                  : null;
            approvedPrivacyVersionTag =
              publishedCmsPrivacy?.versionTag ?? activeDoc?.versionTag ?? null;
            hasOperationalVerificationProvider =
              providers.hasAnyOperationalVerificationProvider();
            operationalVerificationChannels =
              providers.getOperationalVerificationChannels();
          },
          { overrideDeps },
        );
      }

      const appointmentRequestsEnabled =
        env.ENABLE_APPOINTMENT_REQUESTS &&
        dbSettingsEnabled &&
        approvedPrivacyVersionTag !== null;

      const patientVerificationEnabled =
        env.ENABLE_PATIENT_VERIFICATION && hasOperationalVerificationProvider;

      return createSuccessResponse(
        {
          appointmentRequestsEnabled,
          onlineConsultationEnabled,
          patientVerificationEnabled,
          patientStatusLookupEnabled:
            env.ENABLE_PATIENT_STATUS_LOOKUP && patientVerificationEnabled,
          selfServiceCancellationEnabled:
            env.ENABLE_SELF_SERVICE_CANCELLATION && patientVerificationEnabled,
          rescheduleRequestsEnabled:
            env.ENABLE_RESCHEDULE_REQUESTS && patientVerificationEnabled,
          generalEnquiriesEnabled:
            env.ENABLE_GENERAL_ENQUIRIES && approvedPrivacyVersionTag !== null,
          operationalVerificationChannels: patientVerificationEnabled
            ? operationalVerificationChannels
            : [],
          otpPolicy: {
            codeLength: OTP_SECURITY_POLICY.codeLength,
            expirySeconds: OTP_SECURITY_POLICY.expirySeconds,
            maxAttempts: OTP_SECURITY_POLICY.maxVerificationAttempts,
            resendCooldownSeconds: OTP_SECURITY_POLICY.resendCooldownSeconds,
          },
          supportedConsultationTypes: onlineConsultationEnabled
            ? ['in_person', 'follow_up', 'online']
            : ['in_person', 'follow_up'],
          supportedPreferredSessions: ['MORNING', 'EVENING', 'ANY_APPROVED_SESSION'],
          bookingWindowDays,
          schedulingTimezone: HOSPITAL_CONFIG.timezone,
          hospitalCurrentDateIso: toHospitalIsoDate(new Date()),
          generalOpdTimings: {
            operatingDays: HOSPITAL_CONFIG.opdSchedule.operatingDays.en,
            sessions: HOSPITAL_CONFIG.opdSchedule.sessions.map((s) => ({
              id: s.id,
              label: s.label.en,
              displayRange: s.displayRange.en,
            })),
          },
          requiredPrivacyPolicyVersionTag: approvedPrivacyVersionTag,
          approvedCommunicationOptions: [
            'phone_call',
            ...(env.ENABLE_SMS_NOTIFICATIONS ? ['sms'] : []),
            ...(env.ENABLE_EMAIL_NOTIFICATIONS ? ['email'] : []),
            ...(env.ENABLE_WHATSAPP_NOTIFICATIONS ? ['whatsapp'] : []),
          ],
          receptionContact: {
            phoneDisplay: HOSPITAL_CONFIG.contact.primaryDisplay,
            phoneHref: HOSPITAL_CONFIG.contact.telHref,
          },
        },
        {
          correlationId,
          status: 200,
          cacheControl: 'no-store, private, max-age=0',
        },
      );
    },
  );
}

export async function handleGetAppointmentAvailability(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/appointments/availability',
      operationName: 'check_consultation_availability',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const rawParams = Object.fromEntries(url.searchParams.entries());
      const query = availabilityQuerySchema.parse(rawParams);

      return withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'appointment_availability',
            policy: RATE_LIMIT_POLICIES.availabilityCheck,
            correlationId,
            extraSubjectKey: `${query.specialitySlug}:${query.preferredDate}`,
          });

          const evaluation = await evaluateAppointmentAvailability(
            {
              specialitySlug: query.specialitySlug,
              consultantId: query.consultantId ?? null,
              consultationType: query.consultationType,
              preferredDate: query.preferredDate,
              preferredSession: query.preferredSession,
              correlationId,
            },
            uow,
          );

          return createSuccessResponse(
            {
              state: evaluation.state,
              canAcceptRequest: evaluation.canAcceptRequest,
              preferredDate: query.preferredDate,
              preferredSession: query.preferredSession,
              consultationType: query.consultationType,
              generalHospitalOpdNotice:
                'Monday to Saturday general hospital OPD timings (9:30 AM – 1:30 PM, 4:00 PM – 7:30 PM IST) do not establish individual specialist availability.',
              matchedScheduleWindow: evaluation.matchingSchedule
                ? {
                  sessionId: evaluation.matchingSchedule.sessionId,
                  startTime24: evaluation.matchingSchedule.startTime24,
                  endTime24: evaluation.matchingSchedule.endTime24,
                  slotDurationMinutes: evaluation.matchingSchedule.slotDurationMinutes,
                  hasApprovedCapacityLimit:
                    evaluation.matchingSchedule.approvedCapacity !== null,
                }
                : null,
              reservationDisclaimer:
                'Checking consultation availability does not hold or guarantee an appointment slot prior to hospital confirmation.',
            },
            {
              correlationId,
              status: 200,
              cacheControl: 'no-store, private, max-age=0',
            },
          );
        },
        { overrideDeps },
      );
    },
  );
}
