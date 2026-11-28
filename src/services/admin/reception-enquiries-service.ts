import 'server-only';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import {
  sanitizeOperationalNoteText,
  toAdminEnquiryDetailDTO,
  toAdminEnquiryListItemDTO,
} from '@/domain/appointments/reception-dto-mappers';
import { assertValidEnquiryTransition } from '@/domain/appointments/state-machine';
import type {
  AdminEnquiryDetailDTO,
  AdminEnquiryListItemDTO,
  EnquiryCategoryCode,
  EnquiryResponseChannel,
  EnquiryResponseDeliveryStatus,
  EnquiryStatusCode,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock } from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import { containsAadhaarNumber } from '@/validation/common';
import {
  hasStaffPermission,
  requireStaffPermission,
  resolveAuditActorTypeFromRoles,
} from './staff-authorisation-service';

const ENQUIRY_RESPONSE_BLOCKED_RE =
  /\b(chest pain|shortness of breath|prescription|diagnosis|symptom|dosage|aadhaar|pan card|policy number)\b/i;

export async function listEnquiriesForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly status?: EnquiryStatusCode;
    readonly category?: EnquiryCategoryCode;
    readonly assignedStaffId?: string;
    readonly search?: string;
    readonly limit: number;
    readonly offset: number;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly items: ReadonlyArray<AdminEnquiryListItemDTO>;
  readonly totalCount: number;
  readonly assignableStaff: ReadonlyArray<{
    readonly id: string;
    readonly fullName: string;
    readonly roleCodes: ReadonlyArray<string>;
  }>;
}> {
  requireStaffPermission(input.caller, 'enquiries.read', input.correlationId);
  const repos = uow.getReadRepositories();

  const [result, assignableStaff] = await Promise.all([
    repos.receptionOps.listEnquiriesDirectory({
      status: input.status,
      category: input.category,
      assignedStaffId: input.assignedStaffId,
      search: input.search,
      pagination: { limit: input.limit, offset: input.offset },
    }),
    hasStaffPermission(input.caller, 'enquiries.assign')
      ? repos.receptionOps.listAssignableStaffAccounts()
      : Promise.resolve([]),
  ]);

  return {
    items: result.items.map((row) =>
      toAdminEnquiryListItemDTO({
        enquiry: row.enquiry,
        assignedStaffName: row.assignedStaffName,
      }),
    ),
    totalCount: result.totalCount,
    assignableStaff,
  };
}

export async function getEnquiryDetailForAdmin(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly enquiryId: string;
    readonly correlationId: string;
  },
  uow: UnitOfWorkManager,
): Promise<{
  readonly enquiry: AdminEnquiryDetailDTO;
  readonly assignableStaff: ReadonlyArray<{
    readonly id: string;
    readonly fullName: string;
    readonly roleCodes: ReadonlyArray<string>;
  }>;
}> {
  requireStaffPermission(input.caller, 'enquiries.read', input.correlationId);
  const repos = uow.getReadRepositories();

  const [dossier, assignableStaff] = await Promise.all([
    repos.receptionOps.findEnquiryDossier(input.enquiryId),
    hasStaffPermission(input.caller, 'enquiries.assign')
      ? repos.receptionOps.listAssignableStaffAccounts()
      : Promise.resolve([]),
  ]);

  if (!dossier) {
    throw new DomainError({
      code: 'RESOURCE_NOT_FOUND',
      correlationId: input.correlationId,
      internalMessage: `Enquiry ${input.enquiryId} not found.`,
    });
  }

  return {
    enquiry: toAdminEnquiryDetailDTO({
      enquiry: dossier.enquiry,
      assignedStaffName: dossier.assignedStaffName,
      statusHistory: dossier.statusHistory,
      responses: dossier.responses,
    }),
    assignableStaff,
  };
}

export async function assignEnquiryToStaff(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly enquiryId: string;
    readonly expectedVersion: number;
    readonly assigneeStaffId: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<AdminEnquiryDetailDTO> {
  requireStaffPermission(input.caller, 'enquiries.assign', input.correlationId);
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const existing = await repos.enquiries.findById(input.enquiryId);
      if (!existing) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: `Enquiry ${input.enquiryId} not found.`,
        });
      }

      if (input.assigneeStaffId) {
        const assignee = await repos.staffAccounts.findById(input.assigneeStaffId);
        if (!assignee || assignee.accountStatus !== 'ACTIVE') {
          throw new DomainError({
            code: 'VALIDATION_ERROR',
            correlationId: input.correlationId,
            internalMessage:
              'Enquiries can only be assigned to ACTIVE hospital staff accounts.',
          });
        }
      }

      const nextStatus: EnquiryStatusCode =
        existing.status === 'RECEIVED' ? 'UNDER_REVIEW' : existing.status;

      await repos.enquiries.updateStatusWithOptimisticLock({
        enquiryId: existing.id,
        expectedVersion: input.expectedVersion,
        nextStatus,
        assignedStaffId: input.assigneeStaffId,
      });

      await repos.enquiries.appendHistory({
        enquiryId: existing.id,
        previousStatus: existing.status,
        newStatus: nextStatus,
        actorType,
        actorId: input.caller.staff.id,
        reasonCode: input.assigneeStaffId
          ? 'enquiry_assigned_to_staff'
          : 'enquiry_unassigned',
        correlationId: input.correlationId,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'enquiry.assigned',
        resourceType: 'enquiry',
        resourceId: existing.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          assigneeStaffId: input.assigneeStaffId,
          previousStatus: existing.status,
          newStatus: nextStatus,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });
    },
  );

  const detail = await getEnquiryDetailForAdmin(
    {
      caller: input.caller,
      enquiryId: input.enquiryId,
      correlationId: input.correlationId,
    },
    uow,
  );
  return detail.enquiry;
}

export async function transitionEnquiryStatusByStaff(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly enquiryId: string;
    readonly expectedVersion: number;
    readonly nextStatus: EnquiryStatusCode;
    readonly reasonCode?: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<AdminEnquiryDetailDTO> {
  if (input.nextStatus === 'CLOSED' || input.nextStatus === 'SPAM') {
    requireStaffPermission(input.caller, 'enquiries.close', input.correlationId);
  } else {
    requireStaffPermission(input.caller, 'enquiries.respond', input.correlationId);
  }

  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const existing = await repos.enquiries.findById(input.enquiryId);
      if (!existing) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: `Enquiry ${input.enquiryId} not found.`,
        });
      }

      assertValidEnquiryTransition(
        existing.status,
        input.nextStatus,
        input.correlationId,
      );

      const updated = await repos.enquiries.updateStatusWithOptimisticLock({
        enquiryId: existing.id,
        expectedVersion: input.expectedVersion,
        nextStatus: input.nextStatus,
        assignedStaffId: existing.assignedStaffId ?? input.caller.staff.id,
      });

      await repos.enquiries.appendHistory({
        enquiryId: existing.id,
        previousStatus: existing.status,
        newStatus: input.nextStatus,
        actorType,
        actorId: input.caller.staff.id,
        reasonCode:
          input.reasonCode ?? `enquiry_moved_to_${input.nextStatus.toLowerCase()}`,
        correlationId: input.correlationId,
      });

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: `enquiry.status.${input.nextStatus.toLowerCase()}`,
        resourceType: 'enquiry',
        resourceId: existing.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          previousStatus: existing.status,
          newStatus: input.nextStatus,
          reasonCode: input.reasonCode ?? null,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `EnquiryStatusUpdated:${updated.id}:v${updated.version}`,
        eventType: 'EnquiryStatusUpdated',
        aggregateType: 'enquiry',
        aggregateId: updated.id,
        channel: 'internal_desk',
        payload: {
          enquiryId: updated.id,
          referenceCode: updated.referenceCode,
          newStatus: updated.status,
        },
        correlationId: input.correlationId,
      });
    },
  );

  const detail = await getEnquiryDetailForAdmin(
    {
      caller: input.caller,
      enquiryId: input.enquiryId,
      correlationId: input.correlationId,
    },
    uow,
  );
  return detail.enquiry;
}

export async function recordEnquiryResponseAction(
  input: {
    readonly caller: AuthenticatedStaffContext;
    readonly enquiryId: string;
    readonly expectedVersion: number;
    readonly responseChannel: EnquiryResponseChannel;
    readonly responseSummary: string;
    readonly markResponded: boolean;
    readonly queueOutboxReply?: boolean;
    readonly correlationId: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<AdminEnquiryDetailDTO> {
  requireStaffPermission(input.caller, 'enquiries.respond', input.correlationId);

  const sanitizedSummary = sanitizeOperationalNoteText(input.responseSummary);
  if (sanitizedSummary.length < 3 || sanitizedSummary.length > 400) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage: 'Response summary must be between 3 and 400 characters.',
    });
  }

  if (
    containsAadhaarNumber(input.responseSummary) ||
    ENQUIRY_RESPONSE_BLOCKED_RE.test(input.responseSummary)
  ) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: input.correlationId,
      internalMessage:
        'Enquiry responses must not contain clinical diagnoses, prescriptions, or Aadhaar/PAN details.',
    });
  }

  const now = (input.clock ?? systemClock).now();
  const actorType = resolveAuditActorTypeFromRoles(input.caller.roles);

  await uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const existing = await repos.enquiries.findById(input.enquiryId);
      if (!existing) {
        throw new DomainError({
          code: 'RESOURCE_NOT_FOUND',
          correlationId: input.correlationId,
          internalMessage: `Enquiry ${input.enquiryId} not found.`,
        });
      }

      if (existing.status === 'CLOSED' || existing.status === 'SPAM') {
        throw new DomainError({
          code: 'INVALID_STATUS_TRANSITION',
          correlationId: input.correlationId,
          internalMessage: `Cannot record new response on closed/spam enquiry (${existing.status}).`,
        });
      }

      const willQueueOutbox =
        Boolean(input.queueOutboxReply) &&
        (input.responseChannel === 'email' ||
          input.responseChannel === 'sms' ||
          input.responseChannel === 'whatsapp');

      // Honest delivery status tracking: never claim DISPATCHED without provider confirmation
      const deliveryStatus: EnquiryResponseDeliveryStatus = willQueueOutbox
        ? 'QUEUED'
        : 'RECORDED';

      const responseRecord = await repos.receptionOps.appendEnquiryResponse({
        enquiryId: existing.id,
        responseChannel: input.responseChannel,
        responseSummary: sanitizedSummary,
        deliveryStatus,
        recordedByStaffId: input.caller.staff.id,
        createdAt: now,
      });

      const nextStatus: EnquiryStatusCode = input.markResponded
        ? 'RESPONDED'
        : existing.status === 'RECEIVED'
          ? 'UNDER_REVIEW'
          : existing.status;

      if (nextStatus !== existing.status) {
        assertValidEnquiryTransition(
          existing.status,
          nextStatus,
          input.correlationId,
        );
      }

      const updated = await repos.enquiries.updateStatusWithOptimisticLock({
        enquiryId: existing.id,
        expectedVersion: input.expectedVersion,
        nextStatus,
        assignedStaffId: existing.assignedStaffId ?? input.caller.staff.id,
      });

      if (nextStatus !== existing.status) {
        await repos.enquiries.appendHistory({
          enquiryId: existing.id,
          previousStatus: existing.status,
          newStatus: nextStatus,
          actorType,
          actorId: input.caller.staff.id,
          reasonCode: 'staff_response_recorded',
          correlationId: input.correlationId,
        });
      }

      await repos.auditEvents.append({
        actorType,
        actorId: input.caller.staff.id,
        action: 'enquiry.response_recorded',
        resourceType: 'enquiry',
        resourceId: existing.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          responseId: responseRecord.id,
          channel: input.responseChannel,
          deliveryStatus,
          resultingStatus: updated.status,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `EnquiryResponseRecorded:${responseRecord.id}`,
        eventType: 'EnquiryResponseRecorded',
        aggregateType: 'enquiry',
        aggregateId: existing.id,
        channel: willQueueOutbox ? input.responseChannel : 'internal_desk',
        payload: {
          enquiryId: existing.id,
          referenceCode: existing.referenceCode,
          responseId: responseRecord.id,
          deliveryStatus,
        },
        correlationId: input.correlationId,
      });
    },
  );

  const detail = await getEnquiryDetailForAdmin(
    {
      caller: input.caller,
      enquiryId: input.enquiryId,
      correlationId: input.correlationId,
    },
    uow,
  );
  return detail.enquiry;
}
