import 'server-only';
import { z } from 'zod';
import { RATE_LIMIT_POLICIES } from '@/config/security';
import { DomainError } from '@/domain/errors';
import {
  APPOINTMENT_LIFECYCLE_STATUSES,
  APPOINTMENT_OPERATIONAL_NOTE_CATEGORIES,
  APPOINTMENT_QUEUE_STATUSES,
  APPOINTMENT_REQUEST_SOURCES,
  CONSULTATION_SESSION_PREFERENCES,
  RECEPTION_ASSISTED_REQUEST_SOURCES,
} from '@/domain/appointments/types';
import { normalizeIndianPhone } from '@/lib/formatting';
import {
  assertSameOriginForBrowserMutation,
  createSuccessResponse,
  enforceEndpointRateLimit,
  executeApiHandler,
  readBoundedJsonBody,
  resolveHashedClientIp,
} from '@/server/api/pipeline';
import { type ApiRuntimeDependencies, withApiRuntime } from '@/server/api/runtime';
import {
  addOperationalNoteToAppointment,
  assignAppointmentConsultant,
  callDailyQueuePatient,
  cancelOrDeclineAppointmentByReception,
  checkInAppointmentByReception,
  completeAppointmentByReception,
  confirmAppointmentByReception,
  correctPatientContactDetails,
  createReceptionAssistedAppointment,
  finalizeConfirmedRescheduleByReception,
  getAdminAppointmentDetail,
  getAppointmentOperationalAnalytics,
  getAppointmentsCalendarWindow,
  listAdminAppointmentsDirectory,
  listChangeRequestsForAdmin,
  listDailyQueueOperations,
  markAppointmentNoShowByReception,
  moveAppointmentToUnderReview,
  proposeRescheduleByReception,
  reviewChangeRequestByReception,
  withdrawRescheduleProposalByReception,
} from '@/services/admin/reception-appointments-service';
import { specialitySlugSchema } from '@/validation/appointment';
import {
  indianPhoneSchema,
  isoDateSchema,
  localeSchema,
  sanitizedTextSchema,
  time24Schema,
} from '@/validation/common';
import { authenticateAdminApiRequest } from './admin-auth-handlers';

const NO_STORE_CACHE = 'no-store, private, max-age=0';

const uuidSchema = z.string().uuid('Invalid identifier format.');

const assistedBookingBodySchema = z
  .object({
    idempotencyKey: z.string().trim().min(16).max(128),
    patientFullName: sanitizedTextSchema(120),
    patientPhone: indianPhoneSchema,
    patientEmail: z
      .string()
      .trim()
      .email()
      .max(160)
      .optional()
      .or(z.literal('')),
    isRepresentedPatient: z.boolean().default(false),
    representativeName: sanitizedTextSchema(120).optional(),
    representativeRelationship: z
      .enum([
        'parent',
        'guardian',
        'family_carer',
        'authorised_representative',
      ])
      .optional(),
    specialitySlug: specialitySlugSchema,
    requestedConsultantId: z.string().uuid().optional().nullable(),
    consultationType: z
      .enum(['in_person', 'follow_up', 'online'])
      .default('in_person'),
    requestSource: z.enum(RECEPTION_ASSISTED_REQUEST_SOURCES),
    preferredDate: isoDateSchema,
    preferredSession: z.enum(CONSULTATION_SESSION_PREFERENCES),
    preferredLanguage: localeSchema.default('en'),
    privacyAcknowledged: z.literal(true),
    privacyPolicyVersionTag: z.string().trim().min(1).max(40).default('v1.0'),
    communicationPreferences: z
      .object({
        allowPhoneCalls: z.boolean().default(true),
        allowSms: z.boolean().default(false),
        allowEmail: z.boolean().default(false),
        allowWhatsappTransactional: z.boolean().default(false),
        allowMarketingCommunications: z.boolean().default(false),
      })
      .optional(),
  })
  .strict();

const patchAppointmentBodySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('move_to_review'),
    expectedVersion: z.number().int().min(1),
  }),
  z.object({
    action: z.literal('assign_consultant'),
    expectedVersion: z.number().int().min(1),
    consultantId: uuidSchema,
  }),
  z.object({
    action: z.literal('correct_patient_contact'),
    expectedPatientVersion: z.number().int().min(1),
    fullName: sanitizedTextSchema(120).optional(),
    phone: z.string().trim().max(24).optional(),
    email: z.string().trim().email().max(160).optional().nullable(),
    preferredLanguage: localeSchema.optional(),
    isRepresentedPatient: z.boolean().optional(),
    representativeName: sanitizedTextSchema(120).optional().nullable(),
    representativeRelationship: z
      .enum([
        'parent',
        'guardian',
        'family_carer',
        'authorised_representative',
      ])
      .optional()
      .nullable(),
  }),
]);

const confirmAppointmentBodySchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    consultantId: uuidSchema,
    confirmedDate: isoDateSchema,
    sessionId: z.enum(['morning', 'evening']),
    allocationMode: z
      .enum(['exact_slot', 'session_capacity'])
      .default('exact_slot'),
    startTime24: time24Schema.optional(),
    endTime24: time24Schema.optional(),
    documentedReceptionConfirmation: z.boolean().optional(),
  })
  .strict();

const rescheduleAppointmentBodySchema = z.discriminatedUnion('mode', [
  z
    .object({
      mode: z.literal('propose'),
      expectedAppointmentVersion: z.number().int().min(1),
      proposedConsultantId: uuidSchema,
      proposedDate: isoDateSchema,
      proposedSession: z.enum(['morning', 'evening']),
      allocationMode: z
        .enum(['exact_slot', 'session_capacity'])
        .default('exact_slot'),
      startTime24: time24Schema.optional(),
      endTime24: time24Schema.optional(),
      reasonCode: z.string().trim().max(80).optional().nullable(),
      linkedChangeRequestId: uuidSchema.optional().nullable(),
      expiryHours: z.number().int().min(1).max(168).optional(),
    })
    .strict(),
  z
    .object({
      mode: z.literal('withdraw'),
      expectedAppointmentVersion: z.number().int().min(1),
      proposalId: uuidSchema,
      expectedProposalVersion: z.number().int().min(1),
    })
    .strict(),
  z
    .object({
      mode: z.literal('finalize'),
      expectedAppointmentVersion: z.number().int().min(1),
      proposalId: uuidSchema.optional(),
      newConsultantId: uuidSchema.optional(),
      newDate: isoDateSchema.optional(),
      newSession: z.enum(['morning', 'evening']).optional(),
      allocationMode: z.enum(['exact_slot', 'session_capacity']).optional(),
      startTime24: time24Schema.optional(),
      endTime24: time24Schema.optional(),
      linkedChangeRequestId: uuidSchema.optional(),
      linkedChangeRequestVersion: z.number().int().min(1).optional(),
    })
    .strict(),
]);

const cancelOrDeclineBodySchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    outcome: z.enum(['CANCELLED', 'DECLINED']).default('CANCELLED'),
    reasonCode: z.string().trim().max(80).optional().nullable(),
  })
  .strict();

const checkInBodySchema = z
  .object({
    action: z.enum(['check_in', 'call_queue']).default('check_in'),
    expectedVersion: z.number().int().min(1),
  })
  .strict();

const completeBodySchema = z
  .object({
    outcome: z.enum(['COMPLETED', 'NO_SHOW']).default('COMPLETED'),
    expectedVersion: z.number().int().min(1),
  })
  .strict();

const addNoteBodySchema = z
  .object({
    noteCategory: z.enum(APPOINTMENT_OPERATIONAL_NOTE_CATEGORIES),
    noteText: z.string().trim().min(3).max(400),
  })
  .strict();

const reviewChangeRequestBodySchema = z
  .object({
    expectedChangeRequestVersion: z.number().int().min(1),
    expectedAppointmentVersion: z.number().int().min(1),
    decision: z.enum(['approve', 'decline']),
    reasonCode: z.string().trim().max(80).optional().nullable(),
  })
  .strict();

export async function handleGetAdminAppointments(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments',
      operationName: 'admin_list_appointments',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const querySchema = z.object({
        search: z.string().trim().max(100).optional(),
        status: z.enum(APPOINTMENT_LIFECYCLE_STATUSES).optional(),
        requestSource: z.enum(APPOINTMENT_REQUEST_SOURCES).optional(),
        specialityId: uuidSchema.optional(),
        consultantId: uuidSchema.optional(),
        preferredDate: isoDateSchema.optional(),
        dateFromIst: isoDateSchema.optional(),
        dateToIst: isoDateSchema.optional(),
        session: z.enum(CONSULTATION_SESSION_PREFERENCES).optional(),
        onlyPendingChangeRequests: z
          .enum(['true', 'false'])
          .transform((v) => v === 'true')
          .optional(),
        onlyUnassigned: z
          .enum(['true', 'false'])
          .transform((v) => v === 'true')
          .optional(),
        limit: z.coerce.number().int().min(1).max(50).default(25),
        offset: z.coerce.number().int().min(0).max(5000).default(0),
      });

      const params = querySchema.parse({
        search: url.searchParams.get('search') || undefined,
        status: url.searchParams.get('status') || undefined,
        requestSource: url.searchParams.get('requestSource') || undefined,
        specialityId: url.searchParams.get('specialityId') || undefined,
        consultantId: url.searchParams.get('consultantId') || undefined,
        preferredDate: url.searchParams.get('preferredDate') || undefined,
        dateFromIst: url.searchParams.get('dateFromIst') || undefined,
        dateToIst: url.searchParams.get('dateToIst') || undefined,
        session: url.searchParams.get('session') || undefined,
        onlyPendingChangeRequests:
          url.searchParams.get('onlyPendingChangeRequests') || undefined,
        onlyUnassigned: url.searchParams.get('onlyUnassigned') || undefined,
        limit: url.searchParams.get('limit') ?? 25,
        offset: url.searchParams.get('offset') ?? 0,
      });

      const data = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listAdminAppointmentsDirectory(
            { caller, correlationId, ...params },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(data, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminAppointment(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments',
      operationName: 'admin_create_assisted_appointment',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = assistedBookingBodySchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const created = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_appointments_create',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return createReceptionAssistedAppointment(
            {
              caller,
              payload: parsed,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(
        { appointment: created },
        {
          correlationId,
          status: 201,
          cacheControl: NO_STORE_CACHE,
        },
      );
    },
  );
}

export async function handleGetAdminAppointmentDetail(
  request: Request,
  appointmentId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments/[id]',
      operationName: 'admin_get_appointment_detail',
    },
    async ({ correlationId }) => {
      const validId = uuidSchema.parse(appointmentId);
      const dossier = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return getAdminAppointmentDetail(
            { caller, appointmentId: validId, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(dossier, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchAdminAppointmentDetail(
  request: Request,
  appointmentId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments/[id]',
      operationName: 'admin_patch_appointment_detail',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = uuidSchema.parse(appointmentId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = patchAppointmentBodySchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const dossier = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_appointments_mutation',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });

          if (parsed.action === 'move_to_review') {
            await moveAppointmentToUnderReview(
              {
                caller,
                appointmentId: validId,
                expectedVersion: parsed.expectedVersion,
                correlationId,
                ipHash,
              },
              uow,
            );
          } else if (parsed.action === 'assign_consultant') {
            await assignAppointmentConsultant(
              {
                caller,
                appointmentId: validId,
                consultantId: parsed.consultantId,
                expectedVersion: parsed.expectedVersion,
                correlationId,
                ipHash,
              },
              uow,
            );
          } else {
            const normalizedPhone = parsed.phone
              ? normalizeIndianPhone(parsed.phone)
              : undefined;
            if (parsed.phone && !normalizedPhone) {
              throw new DomainError({
                code: 'VALIDATION_ERROR',
                correlationId,
                patientMessageOverride: {
                  en: 'Enter a valid 10-digit Indian mobile number.',
                  te: 'దయచేసి సరైన 10 అంకెల భారతీయ మొబైల్ నంబర్‌ను నమోదు చేయండి.',
                },
                internalMessage: 'Invalid Indian mobile number format in contact correction.',
              });
            }
            await correctPatientContactDetails(
              {
                caller,
                appointmentId: validId,
                expectedPatientVersion: parsed.expectedPatientVersion,
                fullName: parsed.fullName,
                phoneE164: normalizedPhone ?? undefined,
                email: parsed.email,
                preferredLanguage: parsed.preferredLanguage,
                isRepresentedPatient: parsed.isRepresentedPatient,
                representativeName: parsed.representativeName,
                representativeRelationship: parsed.representativeRelationship,
                correlationId,
                ipHash,
              },
              uow,
            );
          }

          return getAdminAppointmentDetail(
            { caller, appointmentId: validId, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(dossier, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminAppointmentConfirm(
  request: Request,
  appointmentId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments/[id]/confirm',
      operationName: 'admin_confirm_appointment',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = uuidSchema.parse(appointmentId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = confirmAppointmentBodySchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const result = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_appointments_mutation',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          await confirmAppointmentByReception(
            {
              caller,
              appointmentId: validId,
              expectedVersion: parsed.expectedVersion,
              consultantId: parsed.consultantId,
              confirmedDate: parsed.confirmedDate,
              sessionId: parsed.sessionId,
              allocationMode: parsed.allocationMode,
              startTime24: parsed.startTime24,
              endTime24: parsed.endTime24,
              documentedReceptionConfirmation:
                parsed.documentedReceptionConfirmation,
              correlationId,
              ipHash,
            },
            uow,
          );
          return getAdminAppointmentDetail(
            { caller, appointmentId: validId, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(result, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminAppointmentReschedule(
  request: Request,
  appointmentId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments/[id]/reschedule',
      operationName: 'admin_reschedule_appointment',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = uuidSchema.parse(appointmentId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = rescheduleAppointmentBodySchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const result = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_appointments_mutation',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });

          if (parsed.mode === 'propose') {
            await proposeRescheduleByReception(
              {
                caller,
                appointmentId: validId,
                expectedAppointmentVersion: parsed.expectedAppointmentVersion,
                proposedConsultantId: parsed.proposedConsultantId,
                proposedDate: parsed.proposedDate,
                proposedSession: parsed.proposedSession,
                allocationMode: parsed.allocationMode,
                startTime24: parsed.startTime24,
                endTime24: parsed.endTime24,
                reasonCode: parsed.reasonCode,
                linkedChangeRequestId: parsed.linkedChangeRequestId,
                expiryHours: parsed.expiryHours,
                correlationId,
                ipHash,
              },
              uow,
            );
          } else if (parsed.mode === 'withdraw') {
            await withdrawRescheduleProposalByReception(
              {
                caller,
                appointmentId: validId,
                proposalId: parsed.proposalId,
                expectedProposalVersion: parsed.expectedProposalVersion,
                expectedAppointmentVersion: parsed.expectedAppointmentVersion,
                correlationId,
                ipHash,
              },
              uow,
            );
          } else {
            await finalizeConfirmedRescheduleByReception(
              {
                caller,
                appointmentId: validId,
                expectedAppointmentVersion: parsed.expectedAppointmentVersion,
                proposalId: parsed.proposalId,
                newConsultantId: parsed.newConsultantId,
                newDate: parsed.newDate,
                newSession: parsed.newSession,
                allocationMode: parsed.allocationMode,
                startTime24: parsed.startTime24,
                endTime24: parsed.endTime24,
                linkedChangeRequestId: parsed.linkedChangeRequestId,
                linkedChangeRequestVersion: parsed.linkedChangeRequestVersion,
                correlationId,
                ipHash,
              },
              uow,
            );
          }

          return getAdminAppointmentDetail(
            { caller, appointmentId: validId, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(result, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminAppointmentCancel(
  request: Request,
  appointmentId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments/[id]/cancel',
      operationName: 'admin_cancel_or_decline_appointment',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = uuidSchema.parse(appointmentId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = cancelOrDeclineBodySchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const dossier = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_appointments_mutation',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          await cancelOrDeclineAppointmentByReception(
            {
              caller,
              appointmentId: validId,
              expectedVersion: parsed.expectedVersion,
              nextStatus: parsed.outcome,
              reasonCode: parsed.reasonCode,
              correlationId,
              ipHash,
            },
            uow,
          );
          return getAdminAppointmentDetail(
            { caller, appointmentId: validId, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(dossier, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminAppointmentCheckIn(
  request: Request,
  appointmentId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments/[id]/check-in',
      operationName: 'admin_check_in_appointment',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = uuidSchema.parse(appointmentId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = checkInBodySchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const dossier = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_appointments_mutation',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });

          if (parsed.action === 'call_queue') {
            await callDailyQueuePatient(
              {
                caller,
                appointmentId: validId,
                expectedQueueVersion: parsed.expectedVersion,
                correlationId,
                ipHash,
              },
              uow,
            );
          } else {
            await checkInAppointmentByReception(
              {
                caller,
                appointmentId: validId,
                expectedVersion: parsed.expectedVersion,
                correlationId,
                ipHash,
              },
              uow,
            );
          }

          return getAdminAppointmentDetail(
            { caller, appointmentId: validId, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(dossier, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminAppointmentComplete(
  request: Request,
  appointmentId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments/[id]/complete',
      operationName: 'admin_complete_appointment',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = uuidSchema.parse(appointmentId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = completeBodySchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const dossier = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_appointments_mutation',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });

          if (parsed.outcome === 'NO_SHOW') {
            await markAppointmentNoShowByReception(
              {
                caller,
                appointmentId: validId,
                expectedVersion: parsed.expectedVersion,
                correlationId,
                ipHash,
              },
              uow,
            );
          } else {
            await completeAppointmentByReception(
              {
                caller,
                appointmentId: validId,
                expectedVersion: parsed.expectedVersion,
                correlationId,
                ipHash,
              },
              uow,
            );
          }

          return getAdminAppointmentDetail(
            { caller, appointmentId: validId, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(dossier, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminAppointmentNote(
  request: Request,
  appointmentId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments/[id]/notes',
      operationName: 'admin_add_appointment_note',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = uuidSchema.parse(appointmentId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = addNoteBodySchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const note = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_appointments_mutation',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return addOperationalNoteToAppointment(
            {
              caller,
              appointmentId: validId,
              noteCategory: parsed.noteCategory,
              noteText: parsed.noteText,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(
        { note },
        {
          correlationId,
          status: 201,
          cacheControl: NO_STORE_CACHE,
        },
      );
    },
  );
}

export async function handleGetAdminAppointmentsCalendar(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments/calendar',
      operationName: 'admin_appointments_calendar',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const params = z
        .object({
          dateIso: isoDateSchema,
          viewMode: z.enum(['day', 'week', 'month']).default('day'),
          specialityId: uuidSchema.optional(),
          consultantId: uuidSchema.optional(),
        })
        .parse({
          dateIso: url.searchParams.get('dateIso'),
          viewMode: url.searchParams.get('viewMode') || 'day',
          specialityId: url.searchParams.get('specialityId') || undefined,
          consultantId: url.searchParams.get('consultantId') || undefined,
        });

      const calendar = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return getAppointmentsCalendarWindow(
            { caller, correlationId, ...params },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(calendar, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminChangeRequests(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments/change-requests',
      operationName: 'admin_list_change_requests',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const params = z
        .object({
          requestType: z
            .enum(['CANCELLATION_REQUEST', 'RESCHEDULE_REQUEST'])
            .optional(),
          status: z
            .enum(['PENDING', 'APPROVED', 'DECLINED', 'WITHDRAWN', 'EXPIRED'])
            .optional(),
          limit: z.coerce.number().int().min(1).max(50).default(25),
          offset: z.coerce.number().int().min(0).max(5000).default(0),
        })
        .parse({
          requestType: url.searchParams.get('requestType') || undefined,
          status: url.searchParams.get('status') || undefined,
          limit: url.searchParams.get('limit') ?? 25,
          offset: url.searchParams.get('offset') ?? 0,
        });

      const result = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listChangeRequestsForAdmin(
            { caller, correlationId, ...params },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(result, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminChangeRequestReview(
  request: Request,
  changeRequestId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments/change-requests/[id]/review',
      operationName: 'admin_review_change_request',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = uuidSchema.parse(changeRequestId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = reviewChangeRequestBodySchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const outcome = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_appointments_mutation',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return reviewChangeRequestByReception(
            {
              caller,
              changeRequestId: validId,
              expectedChangeRequestVersion:
                parsed.expectedChangeRequestVersion,
              expectedAppointmentVersion: parsed.expectedAppointmentVersion,
              decision: parsed.decision,
              reasonCode: parsed.reasonCode,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(outcome, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminAppointmentsQueue(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/appointments/queue',
      operationName: 'admin_appointments_queue',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const params = z
        .object({
          queueDateIst: isoDateSchema.optional(),
          sessionId: z.enum(['morning', 'evening']).optional(),
          consultantId: uuidSchema.optional(),
          queueStatus: z.enum(APPOINTMENT_QUEUE_STATUSES).optional(),
        })
        .parse({
          queueDateIst: url.searchParams.get('queueDateIst') || undefined,
          sessionId: url.searchParams.get('sessionId') || undefined,
          consultantId: url.searchParams.get('consultantId') || undefined,
          queueStatus: url.searchParams.get('queueStatus') || undefined,
        });

      const queueData = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listDailyQueueOperations(
            { caller, correlationId, ...params },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(queueData, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetAdminAppointmentReports(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/reports/appointments',
      operationName: 'admin_appointment_operational_reports',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const params = z
        .object({
          dateFromIso: isoDateSchema.optional(),
          dateToIso: isoDateSchema.optional(),
        })
        .parse({
          dateFromIso: url.searchParams.get('dateFromIso') || undefined,
          dateToIso: url.searchParams.get('dateToIso') || undefined,
        });

      const report = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return getAppointmentOperationalAnalytics(
            { caller, correlationId, ...params },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(report, {
        correlationId,
        status: 200,
        cacheControl: NO_STORE_CACHE,
      });
    },
  );
}
