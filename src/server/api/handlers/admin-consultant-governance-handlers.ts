import 'server-only';
import { z } from 'zod';
import { RATE_LIMIT_POLICIES } from '@/config/security';
import {
  CONSULTANT_OPERATIONAL_STATUSES,
  CONSULTANT_REGISTRATION_VERIFICATION_STATES,
  CONSULTANT_SCHEDULING_MODES,
} from '@/domain/admin/consultant-types';
import { DomainError } from '@/domain/errors';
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
  addConsultantQualificationByAdmin,
  approveConsultationFeeByAdmin,
  createConsultantProfileByAdmin,
  deleteConsultantQualificationByAdmin,
  getConsultantDossierForAdmin,
  getSpecialityDetailForAdmin,
  listConsultantsForAdmin,
  listManagedMediaAssetsForAdmin,
  listSpecialitiesForAdmin,
  publishConsultantProfileByAdmin,
  publishSpecialityByAdmin,
  registerManagedMediaAssetByAdmin,
  reorderConsultantQualificationsByAdmin,
  reviewSpecialityClinicalContentByAdmin,
  submitConsultantOwnProfileChangeRequest,
  unpublishConsultantProfileByAdmin,
  updateConsultantOperationalStatusByAdmin,
  updateConsultantProfileByAdmin,
  updateConsultantQualificationByAdmin,
  updateSpecialityGovernanceByAdmin,
  upsertConsultationFeeByAdmin,
  verifyConsultantQualificationByAdmin,
  verifyConsultantRegistrationByAdmin,
} from '@/services/admin/consultant-governance-service';
import { isoDateSchema, localeSchema, sanitizedTextSchema } from '@/validation/common';
import {
  assertAdminSessionCookiePresent,
  authenticateAdminApiRequest,
} from './admin-auth-handlers';
import { requireRecentStaffAuthentication } from '@/services/admin/staff-authorisation-service';

export const ADMIN_NO_STORE_CACHE = 'no-store, private, max-age=0';

const uuidSchema = z.string().uuid('Invalid identifier format.');

export function parseAdminUuidParam(rawId: string, correlationId: string): string {
  const parsed = uuidSchema.safeParse(rawId);
  if (!parsed.success) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId,
      internalMessage: 'Invalid UUID identifier parameter.',
    });
  }
  return parsed.data;
}

const localizedTextSchema = z.object({
  en: sanitizedTextSchema(4000),
  te: sanitizedTextSchema(4000),
});

const consultationTypeSchema = z.enum(['in_person', 'follow_up', 'online']);

const createConsultantBodySchema = z.object({
  slug: z.string().trim().min(3).max(100),
  fullName: sanitizedTextSchema(160),
  approvedTitle: sanitizedTextSchema(40).nullable().optional(),
  designation: localizedTextSchema.nullable().optional(),
  primarySpecialityId: uuidSchema,
  additionalSpecialityIds: z.array(uuidSchema).max(7).optional(),
  qualificationsSummary: sanitizedTextSchema(400),
  biography: localizedTextSchema.nullable().optional(),
  verifiedYearsOfExperience: z.number().int().min(0).max(70).nullable().optional(),
  clinicalInterests: z.array(localizedTextSchema).max(16).optional(),
  languagesSpoken: z.array(localeSchema).min(1).max(2).optional(),
  portraitAssetKey: z.string().trim().max(120).nullable().optional(),
  portraitAlt: localizedTextSchema.nullable().optional(),
  portraitConsentApproved: z.boolean().optional(),
  consultationTypes: z.array(consultationTypeSchema).min(1).max(3).optional(),
  schedulingMode: z.enum(CONSULTANT_SCHEDULING_MODES).optional(),
  generalConsultationSchedule: localizedTextSchema.nullable().optional(),
  onlineConsultationEligible: z.boolean().optional(),
  appointmentRequestEligible: z.boolean().optional(),
  displayOrder: z.number().int().min(0).max(9999).optional(),
  sourceReference: sanitizedTextSchema(160).optional(),
  registrationNumber: sanitizedTextSchema(80).nullable().optional(),
  registrationAuthority: sanitizedTextSchema(160).nullable().optional(),
  seoTitle: localizedTextSchema.nullable().optional(),
  seoDescription: localizedTextSchema.nullable().optional(),
});

const patchConsultantBodySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('update_draft'),
    expectedVersion: z.number().int().min(1),
    fullName: sanitizedTextSchema(160).optional(),
    approvedTitle: sanitizedTextSchema(40).nullable().optional(),
    designation: localizedTextSchema.nullable().optional(),
    primarySpecialityId: uuidSchema.optional(),
    additionalSpecialityIds: z.array(uuidSchema).max(7).optional(),
    qualificationsSummary: sanitizedTextSchema(400).optional(),
    biography: localizedTextSchema.nullable().optional(),
    verifiedYearsOfExperience: z.number().int().min(0).max(70).nullable().optional(),
    clinicalInterests: z.array(localizedTextSchema).max(16).optional(),
    languagesSpoken: z.array(localeSchema).min(1).max(2).optional(),
    portraitAssetKey: z.string().trim().max(120).nullable().optional(),
    portraitAlt: localizedTextSchema.nullable().optional(),
    portraitConsentApproved: z.boolean().optional(),
    consultationTypes: z.array(consultationTypeSchema).min(1).max(3).optional(),
    schedulingMode: z.enum(CONSULTANT_SCHEDULING_MODES).optional(),
    generalConsultationSchedule: localizedTextSchema.nullable().optional(),
    onlineConsultationEligible: z.boolean().optional(),
    appointmentRequestEligible: z.boolean().optional(),
    displayOrder: z.number().int().min(0).max(9999).optional(),
    registrationNumber: sanitizedTextSchema(80).nullable().optional(),
    registrationAuthority: sanitizedTextSchema(160).nullable().optional(),
    seoTitle: localizedTextSchema.nullable().optional(),
    seoDescription: localizedTextSchema.nullable().optional(),
    submitForReview: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('update_operational_status'),
    expectedVersion: z.number().int().min(1),
    operationalStatus: z.enum(CONSULTANT_OPERATIONAL_STATUSES),
    appointmentRequestEligible: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('request_own_profile_update'),
    requestedChangesSummary: z.record(z.string(), z.unknown()),
  }),
]);

export async function handleGetAdminConsultants(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/consultants',
      operationName: 'admin_list_consultants',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      const url = new URL(request.url);
      const q = z
        .object({
          search: z.string().trim().max(100).optional(),
          specialityId: uuidSchema.optional(),
          verificationStatus: z
            .enum(['provisional', 'pending_review', 'verified'])
            .optional(),
          publicationStatus: z
            .enum(['unpublished', 'published', 'archived'])
            .optional(),
          operationalStatus: z.enum(CONSULTANT_OPERATIONAL_STATUSES).optional(),
          isActive: z
            .enum(['true', 'false'])
            .transform((v) => v === 'true')
            .optional(),
          sortBy: z.enum(['display_order', 'name_asc', 'updated_desc']).optional(),
          limit: z.coerce.number().int().min(1).max(50).default(25),
          offset: z.coerce.number().int().min(0).max(5000).default(0),
        })
        .parse({
          search: url.searchParams.get('search') || undefined,
          specialityId: url.searchParams.get('specialityId') || undefined,
          verificationStatus: url.searchParams.get('verificationStatus') || undefined,
          publicationStatus: url.searchParams.get('publicationStatus') || undefined,
          operationalStatus: url.searchParams.get('operationalStatus') || undefined,
          isActive: url.searchParams.get('isActive') || undefined,
          sortBy: url.searchParams.get('sortBy') || undefined,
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
          return listConsultantsForAdmin({ caller, correlationId, ...q }, uow);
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

export async function handlePostAdminConsultant(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/consultants',
      operationName: 'admin_create_consultant',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = createConsultantBodySchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const created = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_consultant_create',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          requireRecentStaffAuthentication(caller, { correlationId });
          return createConsultantProfileByAdmin(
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

export async function handleGetAdminConsultantDetail(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/consultants/[id]',
      operationName: 'admin_get_consultant_detail',
    },
    async ({ correlationId }) => {
      const consultantId = parseAdminUuidParam(rawId, correlationId);
      const dossier = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return getConsultantDossierForAdmin(
            { caller, consultantId, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(dossier, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchAdminConsultantDetail(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/consultants/[id]',
      operationName: 'admin_patch_consultant_detail',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const consultantId = parseAdminUuidParam(rawId, correlationId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = patchConsultantBodySchema.parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const result = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_consultant_update',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          if (body.action === 'update_operational_status') {
            return updateConsultantOperationalStatusByAdmin(
              {
                caller,
                consultantId,
                expectedVersion: body.expectedVersion,
                operationalStatus: body.operationalStatus,
                appointmentRequestEligible: body.appointmentRequestEligible,
                correlationId,
                ipHash,
              },
              uow,
            );
          }
          if (body.action === 'request_own_profile_update') {
            return submitConsultantOwnProfileChangeRequest(
              {
                caller,
                consultantId,
                requestedChangesSummary: body.requestedChangesSummary,
                correlationId,
                ipHash,
              },
              uow,
            );
          }
          return updateConsultantProfileByAdmin(
            {
              caller,
              consultantId,
              ...body,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(result, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostVerifyConsultant(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/consultants/[id]/verify',
      operationName: 'admin_verify_consultant_registration',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const consultantId = parseAdminUuidParam(rawId, correlationId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          expectedVersion: z.number().int().min(1),
          registrationVerificationState: z.enum(
            CONSULTANT_REGISTRATION_VERIFICATION_STATES,
          ),
          registrationNumber: sanitizedTextSchema(80).nullable(),
          registrationAuthority: sanitizedTextSchema(160).nullable(),
          verificationSource: sanitizedTextSchema(200),
          internalVerificationNotes: sanitizedTextSchema(1000).nullable(),
          registrationDisplayApproved: z.boolean(),
          reverificationDueAtIso: z.string().datetime().nullable().optional(),
        })
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const dossier = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_consultant_verify',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          requireRecentStaffAuthentication(caller, { correlationId });
          return verifyConsultantRegistrationByAdmin(
            {
              caller,
              consultantId,
              ...body,
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(dossier, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostConsultantQualification(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/consultants/[id]/qualifications',
      operationName: 'admin_add_consultant_qualification',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const consultantId = parseAdminUuidParam(rawId, correlationId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          degreeName: sanitizedTextSchema(140),
          institution: sanitizedTextSchema(200).nullable().optional(),
          completionYear: z.number().int().min(1950).max(2035).nullable().optional(),
          trainingNote: localizedTextSchema.nullable().optional(),
          displayOrder: z.number().int().min(0).max(1000).optional(),
        })
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const qual = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_consultant_qualification',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return addConsultantQualificationByAdmin(
            { caller, consultantId, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(qual, {
        correlationId,
        status: 201,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchConsultantQualifications(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/consultants/[id]/qualifications',
      operationName: 'admin_manage_consultant_qualifications',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const consultantId = parseAdminUuidParam(rawId, correlationId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .discriminatedUnion('action', [
          z.object({
            action: z.literal('update'),
            qualificationId: uuidSchema,
            degreeName: sanitizedTextSchema(140).optional(),
            institution: sanitizedTextSchema(200).nullable().optional(),
            completionYear: z.number().int().min(1950).max(2035).nullable().optional(),
            trainingNote: localizedTextSchema.nullable().optional(),
            displayOrder: z.number().int().min(0).max(1000).optional(),
          }),
          z.object({
            action: z.literal('verify'),
            qualificationId: uuidSchema,
            verificationStatus: z.enum(['provisional', 'pending_review', 'verified']),
            approvedForPublic: z.boolean(),
          }),
          z.object({
            action: z.literal('reorder'),
            orderedQualificationIds: z.array(uuidSchema).min(1).max(30),
          }),
        ])
        .parse(rawBody);

      const res = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_consultant_qualification',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          if (body.action === 'verify') {
            return verifyConsultantQualificationByAdmin(
              { caller, consultantId, ...body, correlationId },
              uow,
            );
          }
          if (body.action === 'reorder') {
            await reorderConsultantQualificationsByAdmin(
              {
                caller,
                consultantId,
                orderedQualificationIds: body.orderedQualificationIds,
                correlationId,
              },
              uow,
            );
            return { reordered: true };
          }
          return updateConsultantQualificationByAdmin(
            { caller, consultantId, ...body, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(res, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handleDeleteConsultantQualification(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/consultants/[id]/qualifications',
      operationName: 'admin_delete_consultant_qualification',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const consultantId = parseAdminUuidParam(rawId, correlationId);
      const url = new URL(request.url);
      const qualId = parseAdminUuidParam(
        url.searchParams.get('qualificationId') ?? '',
        correlationId,
      );

      await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_consultant_qualification',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          await deleteConsultantQualificationByAdmin(
            { caller, consultantId, qualificationId: qualId, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(
        { deleted: true, qualificationId: qualId },
        { correlationId, status: 200, cacheControl: ADMIN_NO_STORE_CACHE },
      );
    },
  );
}

export async function handlePostConsultantFee(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/consultants/[id]/fees',
      operationName: 'admin_upsert_consultant_fee',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const consultantId = parseAdminUuidParam(rawId, correlationId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          feeId: uuidSchema.optional(),
          expectedVersion: z.number().int().min(1).optional(),
          consultationType: consultationTypeSchema,
          amountMinorUnits: z.number().int().min(0).max(10_000_000),
          effectiveStartDate: isoDateSchema,
          effectiveEndDate: isoDateSchema.nullable().optional(),
        })
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const saved = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_consultant_fee',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return upsertConsultationFeeByAdmin(
            { caller, consultantId, ...body, correlationId, ipHash },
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

export async function handlePatchApproveConsultantFee(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/consultants/[id]/fees',
      operationName: 'admin_approve_consultant_fee',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const consultantId = parseAdminUuidParam(rawId, correlationId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          feeId: uuidSchema,
          expectedVersion: z.number().int().min(1),
          decision: z.enum(['approve', 'reject']),
          approvedForPublic: z.boolean(),
        })
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const fee = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_consultant_fee_approve',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          requireRecentStaffAuthentication(caller, { correlationId });
          return approveConsultationFeeByAdmin(
            { caller, consultantId, ...body, correlationId, ipHash },
            uow,
          );
        },
        { overrideDeps },
      );

      return createSuccessResponse(fee, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

async function runConsultantLifecyclePost(input: {
  readonly request: Request;
  readonly rawId: string;
  readonly routeId: string;
  readonly operationName: string;
  readonly mode: 'publish' | 'unpublish' | 'archive';
  readonly overrideDeps?: ApiRuntimeDependencies;
}) {
  return executeApiHandler(
    input.request,
    { routeId: input.routeId, operationName: input.operationName },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(input.request, correlationId, false);
      const consultantId = parseAdminUuidParam(input.rawId, correlationId);
      const rawBody = await readBoundedJsonBody(input.request, { correlationId });
      const body = z.object({ expectedVersion: z.number().int().min(1) }).parse(rawBody);
      const ipHash = await resolveHashedClientIp(input.request);

      const data = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request: input.request,
            limiter: rateLimiter,
            scope: `admin_consultant_${input.mode}`,
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request: input.request,
            uow,
            correlationId,
          });
          requireRecentStaffAuthentication(caller, { correlationId });
          if (input.mode === 'publish') {
            return publishConsultantProfileByAdmin(
              { caller, consultantId, expectedVersion: body.expectedVersion, correlationId, ipHash },
              uow,
            );
          }
          if (input.mode === 'unpublish') {
            return unpublishConsultantProfileByAdmin(
              { caller, consultantId, expectedVersion: body.expectedVersion, correlationId, ipHash },
              uow,
            );
          }
          return updateConsultantOperationalStatusByAdmin(
            {
              caller,
              consultantId,
              expectedVersion: body.expectedVersion,
              operationalStatus: 'ARCHIVED',
              correlationId,
              ipHash,
            },
            uow,
          );
        },
        { overrideDeps: input.overrideDeps },
      );

      return createSuccessResponse(data, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export function handlePostPublishConsultant(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return runConsultantLifecyclePost({
    request,
    rawId,
    routeId: '/api/v1/admin/consultants/[id]/publish',
    operationName: 'admin_publish_consultant',
    mode: 'publish',
    overrideDeps,
  });
}

export function handlePostUnpublishConsultant(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return runConsultantLifecyclePost({
    request,
    rawId,
    routeId: '/api/v1/admin/consultants/[id]/unpublish',
    operationName: 'admin_unpublish_consultant',
    mode: 'unpublish',
    overrideDeps,
  });
}

export function handlePostArchiveConsultant(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return runConsultantLifecyclePost({
    request,
    rawId,
    routeId: '/api/v1/admin/consultants/[id]/archive',
    operationName: 'admin_archive_consultant',
    mode: 'archive',
    overrideDeps,
  });
}

export async function handleGetAdminSpecialities(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/specialities',
      operationName: 'admin_list_specialities',
    },
    async ({ correlationId }) => {
      const items = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listSpecialitiesForAdmin({ caller, correlationId }, uow);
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

export async function handleGetAdminSpecialityDetail(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/specialities/[id]',
      operationName: 'admin_get_speciality_detail',
    },
    async ({ correlationId }) => {
      const specialityId = parseAdminUuidParam(rawId, correlationId);
      const item = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return getSpecialityDetailForAdmin(
            { caller, specialityId, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );
      return createSuccessResponse(item, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePatchAdminSpeciality(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/specialities/[id]',
      operationName: 'admin_patch_speciality',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const specialityId = parseAdminUuidParam(rawId, correlationId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .discriminatedUnion('action', [
          z.object({
            action: z.literal('update_content'),
            expectedVersion: z.number().int().min(1),
            name: localizedTextSchema.optional(),
            summary: localizedTextSchema.optional(),
            displayOrder: z.number().int().min(1).max(100).optional(),
            appointmentRequestEligible: z.boolean().optional(),
            headline: localizedTextSchema.nullable().optional(),
            introduction: z.array(localizedTextSchema).max(12).optional(),
            approvedServices: z.array(localizedTextSchema).max(20).optional(),
            faqs: z
              .array(
                z.object({
                  id: z.string().trim().min(1).max(80),
                  question: localizedTextSchema,
                  answer: localizedTextSchema,
                }),
              )
              .max(15)
              .optional(),
            heroImageAssetId: z.string().trim().max(120).nullable().optional(),
            seoTitle: localizedTextSchema.nullable().optional(),
            seoDescription: localizedTextSchema.nullable().optional(),
          }),
          z.object({
            action: z.literal('clinical_review'),
            expectedVersion: z.number().int().min(1),
            decision: z.enum(['approve', 'reject']),
          }),
        ])
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_speciality_update',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          if (body.action === 'clinical_review') {
            return reviewSpecialityClinicalContentByAdmin(
              {
                caller,
                specialityId,
                expectedVersion: body.expectedVersion,
                decision: body.decision,
                correlationId,
                ipHash,
              },
              uow,
            );
          }
          return updateSpecialityGovernanceByAdmin(
            { caller, specialityId, ...body, correlationId, ipHash },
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

export async function handlePostPublishSpeciality(
  request: Request,
  rawId: string,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/specialities/[id]/publish',
      operationName: 'admin_publish_speciality',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      const specialityId = parseAdminUuidParam(rawId, correlationId);
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          expectedVersion: z.number().int().min(1),
          publish: z.boolean(),
        })
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const updated = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_speciality_publish',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          requireRecentStaffAuthentication(caller, { correlationId });
          return publishSpecialityByAdmin(
            {
              caller,
              specialityId,
              expectedVersion: body.expectedVersion,
              publish: body.publish,
              correlationId,
              ipHash,
            },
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

export async function handleGetAdminMediaAssets(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/media',
      operationName: 'admin_list_media_assets',
    },
    async ({ correlationId }) => {
      assertAdminSessionCookiePresent({ request, correlationId });
      const url = new URL(request.url);
      const category = url.searchParams.get('category') || undefined;
      const assets = await withApiRuntime(
        async ({ uow }) => {
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return listManagedMediaAssetsForAdmin(
            { caller, category, correlationId },
            uow,
          );
        },
        { overrideDeps },
      );
      return createSuccessResponse(assets, {
        correlationId,
        status: 200,
        cacheControl: ADMIN_NO_STORE_CACHE,
      });
    },
  );
}

export async function handlePostAdminMediaAsset(
  request: Request,
  overrideDeps?: ApiRuntimeDependencies,
) {
  return executeApiHandler(
    request,
    {
      routeId: '/api/v1/admin/media',
      operationName: 'admin_register_media_asset',
    },
    async ({ correlationId }) => {
      assertSameOriginForBrowserMutation(request, correlationId, false);
      assertAdminSessionCookiePresent({ request, correlationId });
      const rawBody = await readBoundedJsonBody(request, { correlationId });
      const body = z
        .object({
          assetKey: z.string().trim().min(3).max(120),
          objectKey: z.string().trim().max(300).nullable().optional(),
          category: z.string().trim().min(2).max(60),
          mimeType: z.string().trim().min(3).max(60),
          byteSize: z.number().int().min(1).max(20_000_000),
          width: z.number().int().min(1).max(10_000),
          height: z.number().int().min(1).max(10_000),
          altEn: sanitizedTextSchema(300),
          altTe: sanitizedTextSchema(300),
          provenance: sanitizedTextSchema(200),
          consentApproved: z.boolean(),
          publicationEligible: z.boolean(),
        })
        .parse(rawBody);
      const ipHash = await resolveHashedClientIp(request);

      const created = await withApiRuntime(
        async ({ uow, rateLimiter }) => {
          await enforceEndpointRateLimit({
            request,
            limiter: rateLimiter,
            scope: 'admin_media_register',
            policy: RATE_LIMIT_POLICIES.adminSensitiveMutation,
            correlationId,
          });
          const caller = await authenticateAdminApiRequest({
            request,
            uow,
            correlationId,
          });
          return registerManagedMediaAssetByAdmin(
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
