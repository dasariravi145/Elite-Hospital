import 'server-only';
import { toAppointmentDtoIfVisible } from './internal-status-helper';
import {
  generateOpaqueAccessToken,
  hashOpaqueToken,
} from '@/domain/appointments/security';
import type {
  AppointmentAccessTokenPurpose,
  PublicAppointmentDTO,
} from '@/domain/appointments/types';
import { DomainError } from '@/domain/errors';
import { type Clock, systemClock } from '@/lib/date-time/hospital-time';
import type { UnitOfWorkManager } from '@/repositories/interfaces';
import type { Locale } from '@/types/i18n';

/**
 * Generates an opaque status/action token, persisting ONLY its SHA-256 hash.
 * Raw tokens are returned once for verified delivery channels and never logged.
 */
export async function issueAppointmentAccessToken(
  input: {
    readonly appointmentId: string;
    readonly purpose: AppointmentAccessTokenPurpose;
    readonly ttlMinutes: number;
    readonly correlationId: string;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<{ readonly tokenId: string; readonly rawToken: string; readonly expiresAt: Date }> {
  const now = (input.clock ?? systemClock).now();
  const expiresAt = new Date(
    now.getTime() + Math.max(5, input.ttlMinutes) * 60 * 1000,
  );
  const rawToken = generateOpaqueAccessToken();
  const tokenHash = await hashOpaqueToken(rawToken);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const tokenRow = await repos.accessTokens.create({
        appointmentId: input.appointmentId,
        purpose: input.purpose,
        tokenHash,
        expiresAt,
      });

      await repos.auditEvents.append({
        actorType: 'system',
        actorId: null,
        action: 'appointment_access_token.issued',
        resourceType: 'appointment',
        resourceId: input.appointmentId,
        correlationId: input.correlationId,
        sanitizedChangeMetadata: {
          purpose: input.purpose,
          tokenId: tokenRow.id,
        },
        outcome: 'success',
      });

      return {
        tokenId: tokenRow.id,
        rawToken,
        expiresAt,
      };
    },
  );
}

/**
 * Enforces verified opaque-token appointment status lookup.
 * Rejects unauthenticated lookup by reference code alone, expired tokens,
 * revoked tokens, consumed single-use tokens, or mismatched reference codes.
 */
export async function lookupAppointmentWithVerifiedToken(
  input: {
    readonly referenceCode: string;
    readonly rawToken?: string | null;
    readonly purpose?: AppointmentAccessTokenPurpose;
    readonly locale?: Locale;
    readonly correlationId: string;
    readonly verificationEnabled?: boolean;
    readonly consumeToken?: boolean;
    readonly clock?: Clock;
  },
  uow: UnitOfWorkManager,
): Promise<PublicAppointmentDTO> {
  if (input.verificationEnabled === false) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Public appointment status lookup remains disabled until verification flow launches.',
    });
  }

  if (!input.rawToken || input.rawToken.trim().length < 16) {
    throw new DomainError({
      code: 'ACCESS_DENIED',
      correlationId: input.correlationId,
      internalMessage: 'Public appointment reference lookup denied without valid verification token.',
    });
  }

  const now = (input.clock ?? systemClock).now();
  const expectedPurpose = input.purpose ?? 'status_lookup';
  const tokenHash = await hashOpaqueToken(input.rawToken);

  return uow.inTransaction(
    { correlationId: input.correlationId },
    async (repos) => {
      const tokenRecord = await repos.accessTokens.findByTokenHash(tokenHash);
      if (
        !tokenRecord ||
        tokenRecord.purpose !== expectedPurpose ||
        tokenRecord.revokedAt !== null ||
        tokenRecord.expiresAt <= now ||
        (input.consumeToken && tokenRecord.consumedAt !== null)
      ) {
        throw new DomainError({
          code: 'ACCESS_DENIED',
          correlationId: input.correlationId,
          internalMessage: 'Verification token missing, wrong purpose, revoked, consumed, or expired.',
        });
      }

      const appointment = await repos.appointments.findById(tokenRecord.appointmentId);
      if (!appointment || appointment.referenceCode !== input.referenceCode) {
        throw new DomainError({
          code: 'ACCESS_DENIED',
          correlationId: input.correlationId,
          internalMessage: 'Token does not correspond to the supplied appointment reference.',
        });
      }

      if (input.consumeToken) {
        await repos.accessTokens.markConsumed(tokenRecord.id, now);
      }

      return toAppointmentDtoIfVisible(appointment, repos, input.locale, input.correlationId);
    },
  );
}
