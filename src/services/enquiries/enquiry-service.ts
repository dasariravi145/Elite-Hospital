import 'server-only';
import { generateEnquiryReference } from '@/domain/appointments/reference-generator';
import { computeIdempotencyRequestFingerprint } from '@/domain/appointments/security';
import { assertValidEnquiryTransition } from '@/domain/appointments/state-machine';
import type {
  ActorType,
  EnquiryEntity,
  EnquiryStatusCode,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock, toHospitalIsoDate } from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import { enquiryPersistenceInputSchema } from '@/validation/contact';

export interface PublicEnquiryReceiptDTO {
  readonly referenceCode: string;
  readonly category: EnquiryEntity['category'];
  readonly status: EnquiryStatusCode;
  readonly createdAtIso: string;
}

/**
 * Records a general hospital enquiry atomically with privacy acknowledgement,
 * status history, redacted audit log (excluding raw free-text messages and PII),
 * and `EnquiryReceived` outbox event.
 */
export async function createGeneralEnquiry(
  rawInput: unknown,
  uow: UnitOfWorkManager,
  context: {
    readonly correlationId: string;
    readonly idempotencyKey?: string;
    readonly ipHash?: string | null;
    readonly clock?: Clock;
    readonly randomBytesFn?: (size: number) => Uint8Array;
  },
): Promise<PublicEnquiryReceiptDTO> {
  const parsed = enquiryPersistenceInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new DomainError({
      code: 'VALIDATION_ERROR',
      correlationId: context.correlationId,
      internalMessage: `Enquiry payload validation failed: ${parsed.error.issues[0]?.message ?? 'invalid'}`,
    });
  }

  const input = parsed.data;
  const now = (context.clock ?? systemClock).now();
  const fingerprint = context.idempotencyKey
    ? await computeIdempotencyRequestFingerprint({
        category: input.category,
        contactName: input.contactName.trim().toLowerCase(),
        telephone: input.telephone,
      })
    : null;

  return uow.inTransaction(
    { correlationId: context.correlationId, isIdempotent: Boolean(context.idempotencyKey) },
    async (repos) => {
      let acquiredIdempotencyId: string | null = null;
      if (context.idempotencyKey && fingerprint) {
        const acquisition = await repos.idempotency.tryAcquire({
          operationScope: 'create_general_enquiry',
          idempotencyKey: context.idempotencyKey,
          requestFingerprint: fingerprint,
          expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        });

        if (!acquisition.acquired && acquisition.existing) {
          if (acquisition.existing.requestFingerprint !== fingerprint) {
            throw new DomainError({
              code: 'IDEMPOTENCY_CONFLICT',
              correlationId: context.correlationId,
              internalMessage: 'Enquiry idempotency key reused with conflicting payload.',
            });
          }
          if (acquisition.existing.processingStatus === 'COMPLETED') {
            throw new DomainError({
              code: 'CONCURRENT_MODIFICATION',
              correlationId: context.correlationId,
              internalMessage: 'This enquiry was already submitted cleanly.',
            });
          }
        }
        acquiredIdempotencyId = acquisition.existing?.id ?? null;
      }

      const privacyVersion = await repos.legalVersions.findByTypeAndVersion(
        'privacy-policy',
        input.privacyPolicyVersionTag,
      );
      if (!privacyVersion || privacyVersion.approvalStatus !== 'approved') {
        throw new DomainError({
          code: 'PRIVACY_REQUIREMENTS_NOT_MET',
          correlationId: context.correlationId,
          internalMessage: 'Approved Privacy Policy version is required before recording enquiries.',
        });
      }

      const acknowledgement = await repos.privacyAcknowledgements.record({
        patientId: null,
        enquiryReferenceId: null,
        legalDocumentVersionId: privacyVersion.id,
        processingPurpose: 'general_enquiry',
        acknowledgementType: 'notice_acknowledgement',
        consentState: 'ACKNOWLEDGED',
        language: input.preferredLanguage,
      });

      const referenceCode = generateEnquiryReference(
        toHospitalIsoDate(now),
        context.randomBytesFn,
      );

      const enquiry = await repos.enquiries.create({
        referenceCode,
        contactName: input.contactName,
        phoneE164: input.telephone,
        email: input.email ? input.email : null,
        category: input.category,
        messageBody: input.messageBody ? input.messageBody : null,
        preferredLanguage: input.preferredLanguage,
        privacyAcknowledgementId: acknowledgement.id,
        status: 'RECEIVED',
      });

      await repos.enquiries.appendHistory({
        enquiryId: enquiry.id,
        previousStatus: null,
        newStatus: 'RECEIVED',
        actorType: 'patient',
        actorId: null,
        reasonCode: 'enquiry_submitted',
        correlationId: context.correlationId,
      });

      // Raw message body and telephone are strictly excluded from audit logs and outbox
      await repos.auditEvents.append({
        actorType: 'patient',
        actorId: null,
        action: 'enquiry.received',
        resourceType: 'enquiry',
        resourceId: enquiry.id,
        correlationId: context.correlationId,
        sanitizedChangeMetadata: {
          referenceCode: enquiry.referenceCode,
          category: enquiry.category,
          hasMessageBody: Boolean(enquiry.messageBody),
        },
        outcome: 'success',
        ipHash: context.ipHash ?? null,
      });

      await repos.outbox.enqueue({
        idempotencyKey: `EnquiryReceived:${enquiry.id}:v1`,
        eventType: 'EnquiryReceived',
        aggregateType: 'enquiry',
        aggregateId: enquiry.id,
        channel: 'internal_desk',
        payload: {
          enquiryId: enquiry.id,
          referenceCode: enquiry.referenceCode,
          category: enquiry.category,
          preferredLanguage: enquiry.preferredLanguage,
        },
        correlationId: context.correlationId,
      });

      if (acquiredIdempotencyId) {
        await repos.idempotency.markCompleted(acquiredIdempotencyId, null);
      }

      return {
        referenceCode: enquiry.referenceCode,
        category: enquiry.category,
        status: enquiry.status,
        createdAtIso: enquiry.createdAt.toISOString(),
      };
    },
  );
}

/**
 * Transitions enquiry workflow status strictly for authorised staff actors.
 */
export async function updateEnquiryWorkflowStatus(
  input: {
    readonly enquiryId: string;
    readonly expectedVersion: number;
    readonly nextStatus: EnquiryStatusCode;
    readonly actorType: ActorType;
    readonly actorId: string | null;
    readonly reasonCode: string | null;
    readonly correlationId: string;
    readonly ipHash?: string | null;
  },
  uow: UnitOfWorkManager,
): Promise<EnquiryEntity> {
  if (
    (input.actorType !== 'reception_staff' && input.actorType !== 'administrator') ||
    !input.actorId
  ) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Authorised staff identity is required to change enquiry status.',
    });
  }

  return uow.inTransaction(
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
        assignedStaffId: input.actorId,
      });

      await repos.enquiries.appendHistory({
        enquiryId: existing.id,
        previousStatus: existing.status,
        newStatus: input.nextStatus,
        actorType: input.actorType,
        actorId: input.actorId,
        reasonCode: input.reasonCode,
        correlationId: input.correlationId,
      });

      await repos.auditEvents.append({
        actorType: input.actorType,
        actorId: input.actorId,
        action: `enquiry.transition.${input.nextStatus.toLowerCase()}`,
        resourceType: 'enquiry',
        resourceId: existing.id,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          previousStatus: existing.status,
          newStatus: input.nextStatus,
          reasonCode: input.reasonCode,
        },
        outcome: 'success',
        ipHash: input.ipHash ?? null,
      });

      return updated;
    },
  );
}
