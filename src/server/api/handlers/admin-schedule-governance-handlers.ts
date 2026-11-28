import 'server-only';
import { z } from 'zod';
import { RATE_LIMIT_POLICIES } from '@/config/security';
import {
  CONSULTANT_LEAVE_REASON_CATEGORIES,
  CONSULTANT_LEAVE_STATUSES,
  CONSULTANT_SCHEDULING_MODES,
} from '@/domain/admin/consultant-types';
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
  assessLeaveImpactForAdmin,
  createConsultantScheduleRuleByAdmin,
  createHospitalClosureByAdmin,
  createScheduleExceptionByAdmin,
  duplicateConsultantScheduleRuleByAdmin,
  getConsolidatedScheduleCalendarForAdmin,
  listConsultantSchedulesAndRulesForAdmin,
  listHospitalClosuresForAdmin,
  listLeaveRequestsForAdmin,
  listScheduleConflictTasksForAdmin,
  listScheduleExceptionsForAdmin,
  resolveScheduleConflictTaskByAdmin,
  reviewConsultantLeaveRequest,
  submitConsultantLeaveRequest,
  toggleHospitalClosureByAdmin,
  updateConsultantScheduleRuleByAdmin,
  updateHospitalOpdSettingsByAdmin,
  upsertCapacityRuleByAdmin,
} from '@/services/admin/schedule-governance-service';
import {
  requireRecentStaffAuthentication,
  requireStaffPermission,
} from '@/services/admin/staff-authorisation-service';
import { isoDateSchema, sanitizedTextSchema, time24Schema } from '@/validation/common';
import { authenticateAdminApiRequest } from './admin-auth-handlers';
import {
  ADMIN_NO_STORE_CACHE,
  parseAdminUuidParam,
} from './admin-consultant-governance-handlers';

const uuidSchema = z.string().uuid('Invalid identifier format.');
const localizedTextSchema = z.object({
  en: sanitizedTextSchema(400),
  te: sanitizedTextSchema(400),
});
const consultationTypeSchema = z.enum(['in_person', 'follow_up', 'online']);

export async function handleGetConsultantSchedules(
  request: Request,
  rawConsultantId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/consultants/[id]/schedules',
      operationName: 'admin_get_consultant_schedules',
    },
    async ({ correlationId }) => {
      const consultantId = parseAdminUuidParam(rawConsultantId, correlationId);
      const data = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listConsultantSchedulesAndRulesForAdmin(
            { caller, consultantId, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(data, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostConsultantSchedule(
  request: Request,
  rawConsultantId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/consultants/[id]/schedules',
      operationName: 'admin_create_consultant_schedule',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const consultantId = parseAdminUuidParam(rawConsultantId, correlationId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .discriminatedUnion('action', [
          z.object({
            action: z.literal('create').default('create'),
            dayOfWeek: z.union([
              z.literal(1),
              z.literal(2),
              z.literal(3),
              z.literal(4),
              z.literal(5),
              z.literal(6),
            ]),
            sessionId: z.enum(['morning', 'evening']),
            consultationType: consultationTypeSchema.default('in_person'),
            startTime24: time24Schema,
            endTime24: time24Schema,
            effectiveStartDate: isoDateSchema,
            effectiveEndDate: isoDateSchema.nullable().optional(),
            slotDurationMinutes: z.number().int().min(5).max(180).default(15),
            approvedCapacity: z.number().int().min(1).max(200).nullable().optional(),
            appointmentRequestEligible: z.boolean().default(true),
          }),
          z.object({
            action: z.literal('duplicate'),
            sourceRuleId: uuidSchema,
            targetDays: z
              .array(
                z.union([
                  z.literal(1),
                  z.literal(2),
                  z.literal(3),
                  z.literal(4),
                  z.literal(5),
                  z.literal(6),
                ]),
              )
              .min(1)
              .max(6),
          }),
        ])
        .parse(
          typeof rawBody === 'object' && rawBody !== null && !('action' in rawBody)
            ? { action: 'create', ...(rawBody as Record<string, unknown>) }
            : rawBody,
        );
      const ipHash = await resolveHashedClientIp(request);

      const created = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_schedule_create',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          if (body.action === 'duplicate') {
            return duplicateConsultantScheduleRuleByAdmin(
              {
                caller,
                sourceRuleId: body.sourceRuleId,
                targetDays: body.targetDays,
                correlationId,
                ipHash,
              },
              uow,
            );
          }
          return createConsultantScheduleRuleByAdmin(
            {
              caller,
              consultantId,
              dayOfWeek: body.dayOfWeek,
              sessionId: body.sessionId,
              consultationType: body.consultationType,
              startTime24: body.startTime24,
              endTime24: body.endTime24,
              effectiveStartDate: body.effectiveStartDate,
              effectiveEndDate: body.effectiveEndDate,
              slotDurationMinutes: body.slotDurationMinutes,
              approvedCapacity: body.approvedCapacity,
              appointmentRequestEligible: body.appointmentRequestEligible,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(created, {
        correlationId,
        status: 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchScheduleRule(
  request: Request,
  rawRuleId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/[id]',
      operationName: 'admin_patch_schedule_rule',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const ruleId = parseAdminUuidParam(rawRuleId, correlationId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          expectedVersion: z.number().int().min(1),
          startTime24: time24Schema.optional(),
          endTime24: time24Schema.optional(),
          effectiveStartDate: isoDateSchema.optional(),
          effectiveEndDate: isoDateSchema.nullable().optional(),
          slotDurationMinutes: z.number().int().min(5).max(180).optional(),
          approvedCapacity: z.number().int().min(1).max(200).nullable().optional(),
          appointmentRequestEligible: z.boolean().optional(),
          isActive: z.boolean().optional(),
        })
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_schedule_update',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return updateConsultantScheduleRuleByAdmin(
            { caller, ruleId, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(updated, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetScheduleCalendar(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/calendar',
      operationName: 'admin_get_schedule_calendar',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const q = z
        .object({
          dateFromIso: isoDateSchema,
          dateToIso: isoDateSchema,
          consultantId: uuidSchema.optional(),
          specialityId: uuidSchema.optional(),
          consultationType: consultationTypeSchema.optional(),
        })
        .parse({
          dateFromIso: url.searchParams.get('dateFromIso'),
          dateToIso: url.searchParams.get('dateToIso'),
          consultantId: url.searchParams.get('consultantId') || undefined,
          specialityId: url.searchParams.get('specialityId') || undefined,
          consultationType: url.searchParams.get('consultationType') || undefined,
        });

      const cal = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return getConsolidatedScheduleCalendarForAdmin(
            { caller, ...q, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(cal, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetLeaveRequests(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/leave-requests',
      operationName: 'admin_list_leave_requests',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const q = z
        .object({
          consultantId: uuidSchema.optional(),
          status: z.enum(CONSULTANT_LEAVE_STATUSES).optional(),
          dateFromIso: isoDateSchema.optional(),
          dateToIso: isoDateSchema.optional(),
        })
        .parse({
          consultantId: url.searchParams.get('consultantId') || undefined,
          status: url.searchParams.get('status') || undefined,
          dateFromIso: url.searchParams.get('dateFromIso') || undefined,
          dateToIso: url.searchParams.get('dateToIso') || undefined,
        });

      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listLeaveRequestsForAdmin({ caller, ...q, correlationId }, uow);
        },
        { overrideDeps },
      );

      return createSuccessResponse(items, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostLeaveRequest(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/leave-requests',
      operationName: 'admin_submit_leave_request',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          consultantId: uuidSchema,
          leaveStartDate: isoDateSchema,
          leaveEndDate: isoDateSchema,
          isFullDay: z.boolean(),
          startTime24: time24Schema.nullable().optional(),
          endTime24: time24Schema.nullable().optional(),
          reasonCategory: z.enum(CONSULTANT_LEAVE_REASON_CATEGORIES),
        })
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const leave = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_leave_submit',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return submitConsultantLeaveRequest(
            { caller, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(leave, {
        correlationId,
        status: 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetLeaveImpact(
  request: Request,
  rawLeaveId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/leave-requests/[id]/review',
      operationName: 'admin_get_leave_impact',
    },
    async ({ correlationId }) => {
      const leaveId = parseAdminUuidParam(rawLeaveId, correlationId);
      const impact = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return assessLeaveImpactForAdmin({ caller, leaveId, correlationId }, uow);
        },
        { overrideDeps },
      );

      return createSuccessResponse(impact, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostReviewLeaveRequest(
  request: Request,
  rawLeaveId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/leave-requests/[id]/review',
      operationName: 'admin_review_leave_request',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const leaveId = parseAdminUuidParam(rawLeaveId, correlationId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          expectedVersion: z.number().int().min(1),
          decision: z.enum(['approve', 'decline', 'withdraw', 'cancel']),
        })
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const outcome = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_leave_review',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return reviewConsultantLeaveRequest(
            { caller, leaveId, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(outcome, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetScheduleExceptions(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/exceptions',
      operationName: 'admin_list_schedule_exceptions',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const q = z
        .object({
          consultantId: uuidSchema.optional(),
          dateFromIso: isoDateSchema.optional(),
          dateToIso: isoDateSchema.optional(),
        })
        .parse({
          consultantId: url.searchParams.get('consultantId') || undefined,
          dateFromIso: url.searchParams.get('dateFromIso') || undefined,
          dateToIso: url.searchParams.get('dateToIso') || undefined,
        });

      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listScheduleExceptionsForAdmin(
            { caller, ...q, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(items, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostScheduleException(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/exceptions',
      operationName: 'admin_create_schedule_exception',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          consultantId: uuidSchema.nullable(),
          exceptionDate: isoDateSchema,
          exceptionType: z.enum([
            'unavailable',
            'leave',
            'modified_schedule',
            'additional_approved_session',
            'temporary_closure',
          ]),
          sessionScope: z.enum(['morning', 'evening', 'all']),
          overrideStartTime24: time24Schema.nullable().optional(),
          overrideEndTime24: time24Schema.nullable().optional(),
          replacementCapacity: z.number().int().min(1).max(200).nullable().optional(),
          internalReason: sanitizedTextSchema(400).nullable().optional(),
          publicNote: localizedTextSchema.nullable().optional(),
        })
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const created = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_exception_create',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return createScheduleExceptionByAdmin(
            { caller, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(created, {
        correlationId,
        status: 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetHospitalClosures(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/closures',
      operationName: 'admin_list_hospital_closures',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const q = z
        .object({
          dateFromIso: isoDateSchema.optional(),
          dateToIso: isoDateSchema.optional(),
        })
        .parse({
          dateFromIso: url.searchParams.get('dateFromIso') || undefined,
          dateToIso: url.searchParams.get('dateToIso') || undefined,
        });

      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listHospitalClosuresForAdmin({ caller, ...q, correlationId }, uow);
        },
        { overrideDeps },
      );

      return createSuccessResponse(items, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostHospitalClosure(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/closures',
      operationName: 'admin_create_hospital_closure',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          closureDate: isoDateSchema,
          serviceScope: z.enum([
            'opd_only',
            'speciality_only',
            'complete_hospital_notice',
          ]),
          specialityId: uuidSchema.nullable().optional(),
          sessionId: z.enum(['morning', 'evening']).nullable().optional(),
          publicInfo: localizedTextSchema.nullable().optional(),
          internalReason: sanitizedTextSchema(400).nullable().optional(),
        })
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const created = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_closure_create',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          requireRecentStaffAuthentication(caller, { correlationId });
          return createHospitalClosureByAdmin(
            { caller, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(created, {
        correlationId,
        status: 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchHospitalClosure(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/closures',
      operationName: 'admin_toggle_hospital_closure',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          closureId: uuidSchema,
          isActive: z.boolean(),
        })
        .parse(rawBody);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_closure_toggle',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return toggleHospitalClosureByAdmin(
            { caller, ...body, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(updated, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetScheduleConflicts(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/conflicts',
      operationName: 'admin_list_schedule_conflicts',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const q = z
        .object({
          resolutionStatus: z.enum(['OPEN', 'IN_REVIEW', 'RESOLVED']).optional(),
          consultantId: uuidSchema.optional(),
        })
        .parse({
          resolutionStatus: url.searchParams.get('resolutionStatus') || undefined,
          consultantId: url.searchParams.get('consultantId') || undefined,
        });

      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listScheduleConflictTasksForAdmin(
            { caller, ...q, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(items, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchScheduleConflict(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/conflicts',
      operationName: 'admin_resolve_schedule_conflict',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          conflictId: uuidSchema,
          expectedVersion: z.number().int().min(1),
          nextResolutionStatus: z.enum(['IN_REVIEW', 'RESOLVED']),
          appointmentAction: z
            .object({
              appointmentId: uuidSchema,
              expectedAppointmentVersion: z.number().int().min(1),
              actionType: z.enum(['propose_reschedule', 'cancel']),
              proposedConsultantId: uuidSchema.optional(),
              proposedDate: isoDateSchema.optional(),
              proposedSession: z.enum(['morning', 'evening']).optional(),
              reasonCode: sanitizedTextSchema(80).optional(),
            })
            .optional(),
        })
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const resolved = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_conflict_resolve',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return resolveScheduleConflictTaskByAdmin(
            { caller, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(resolved, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleGetScheduleCapacitySettings(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/capacity',
      operationName: 'admin_get_schedule_capacity',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const consultantId = url.searchParams.get('consultantId')
        ? parseAdminUuidParam(url.searchParams.get('consultantId')!, correlationId)
        : undefined;

      const data = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          requireStaffPermission(caller, 'schedules.read', correlationId);
          const reads = uow.getReadRepositories();
          const [settings, rules] = await Promise.all([
            reads.hospitalSettings.getByHospitalKey('elite-hospital-tirupati'),
            reads.consultantGovernance.listCapacityRules({ consultantId }),
          ]);
          return { hospitalSettings: settings, capacityRules: rules };
        },
        { overrideDeps },
      );

      return createSuccessResponse(data, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostScheduleCapacityOrOpdSettings(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/schedules/capacity',
      operationName: 'admin_save_schedule_capacity',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .discriminatedUnion('kind', [
          z.object({
            kind: z.literal('capacity_rule'),
            ruleId: uuidSchema.optional(),
            expectedVersion: z.number().int().min(1).optional(),
            consultantId: uuidSchema,
            consultationType: consultationTypeSchema,
            sessionId: z.enum(['morning', 'evening']),
            specificDate: isoDateSchema.nullable().optional(),
            schedulingMode: z.enum(CONSULTANT_SCHEDULING_MODES),
            maxConfirmedAppointments: z.number().int().min(1).max(200),
            slotDurationMinutes: z.number().int().min(5).max(180).nullable().optional(),
            effectiveStartDate: isoDateSchema,
            effectiveEndDate: isoDateSchema.nullable().optional(),
            isActive: z.boolean().optional(),
          }),
          z.object({
            kind: z.literal('hospital_opd'),
            expectedVersion: z.number().int().min(1),
            appointmentRequestsEnabled: z.boolean().optional(),
            onlineConsultationEnabled: z.boolean().optional(),
            bookingWindowDays: z.number().int().min(1).max(90).optional(),
            generalOpeningInfo: localizedTextSchema.optional(),
            generalOpdInfo: localizedTextSchema.optional(),
          }),
        ])
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const saved = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_schedule_capacity',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          if (body.kind === 'hospital_opd') {
            return updateHospitalOpdSettingsByAdmin(
              { caller, ...body, correlationId, ipHash },
              uow,
            );
          }
          return upsertCapacityRuleByAdmin(
            { caller, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(saved, {
        correlationId,
        status: 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}
