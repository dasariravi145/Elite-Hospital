import 'server-only';
import { z } from 'zod';
import { RATE_LIMIT_POLICIES } from '@/config/security';
import {
  ENQUIRY_CATEGORY_CODES,
  ENQUIRY_RESPONSE_CHANNELS,
  ENQUIRY_STATUS_CODES,
} from '@/domain/appointments/types';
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
  assignEnquiryToStaff,
  getEnquiryDetailForAdmin,
  listEnquiriesForAdmin,
  recordEnquiryResponseAction,
  transitionEnquiryStatusByStaff,
} from '@/services/admin/reception-enquiries-service';
import { authenticateAdminApiRequest } from './admin-auth-handlers';

const NO_STORE_CACHE = 'no-store, private, max-age=0';
const uuidSchema = z.string().uuid('Invalid identifier.');

const patchEnquirySchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('assign'),
      expectedVersion: z.number().int().min(1),
      assigneeStaffId: uuidSchema.nullable(),
    })
    .strict(),
  z
    .object({
      action: z.literal('transition_status'),
      expectedVersion: z.number().int().min(1),
      nextStatus: z.enum(ENQUIRY_STATUS_CODES),
      reasonCode: z.string().trim().max(80).optional().nullable(),
    })
    .strict(),
]);

const recordResponseSchema = z
  .object({
    expectedVersion: z.number().int().min(1),
    responseChannel: z.enum(ENQUIRY_RESPONSE_CHANNELS),
    responseSummary: z.string().trim().min(3).max(400),
    markResponded: z.boolean().default(true),
    queueOutboxReply: z.boolean().optional(),
  })
  .strict();

export async function handleGetAdminEnquiries(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/enquiries',
      operationName: 'admin_list_enquiries',
    },
    async ({ correlationId }) => {
      const url = new URL(request.url);
      const params = z
        .object({
          status: z.enum(ENQUIRY_STATUS_CODES).optional(),
          category: z.enum(ENQUIRY_CATEGORY_CODES).optional(),
          assignedStaffId: uuidSchema.optional(),
          search: z.string().trim().max(100).optional(),
          limit: z.coerce.number().int().min(1).max(50).default(25),
          offset: z.coerce.number().int().min(0).max(5000).default(0),
        })
        .parse({
          status: url.searchParams.get('status') || undefined,
          category: url.searchParams.get('category') || undefined,
          assignedStaffId: url.searchParams.get('assignedStaffId') || undefined,
          search: url.searchParams.get('search') || undefined,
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
          return listEnquiriesForAdmin(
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

export async function handleGetAdminEnquiryDetail(
  request: Request,
  enquiryId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/enquiries/[id]',
      operationName: 'admin_get_enquiry_detail',
    },
    async ({ correlationId }) => {
      const validId = uuidSchema.parse(enquiryId);
      const data = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return getEnquiryDetailForAdmin(
            { caller, enquiryId: validId, correlationId },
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

export async function handlePatchAdminEnquiry(
  request: Request,
  enquiryId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/enquiries/[id]',
      operationName: 'admin_patch_enquiry',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = uuidSchema.parse(enquiryId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = patchEnquirySchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_enquiries_mutation',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });

          if (parsed.action === 'assign') {
            return assignEnquiryToStaff(
              {
                caller,
                enquiryId: validId,
                expectedVersion: parsed.expectedVersion,
                assigneeStaffId: parsed.assigneeStaffId,
                correlationId,
                ipHash,
              },
              uow,
            );
          }

          return transitionEnquiryStatusByStaff(
            {
              caller,
              enquiryId: validId,
              expectedVersion: parsed.expectedVersion,
              nextStatus: parsed.nextStatus,
              reasonCode: parsed.reasonCode,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(
        { enquiry: updated },
        {
          correlationId,
          status: 200,
          cacheControl: NO_STORE_CACHE,
        },
      );
    },
  );
}

export async function handlePostAdminEnquiryResponse(
  request: Request,
  enquiryId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/enquiries/[id]/responses',
      operationName: 'admin_record_enquiry_response',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const validId = uuidSchema.parse(enquiryId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const parsed = recordResponseSchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_enquiries_mutation',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return recordEnquiryResponseAction(
            {
              caller,
              enquiryId: validId,
              expectedVersion: parsed.expectedVersion,
              responseChannel: parsed.responseChannel,
              responseSummary: parsed.responseSummary,
              markResponded: parsed.markResponded,
              queueOutboxReply: parsed.queueOutboxReply,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(
        { enquiry: updated },
        {
          correlationId,
          status: 201,
          cacheControl: NO_STORE_CACHE,
        },
      );
    },
  );
}
