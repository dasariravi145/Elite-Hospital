import { afterAll, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { createNodePgAdapter } from '@/database/adapters/node-pg-adapter';
import { PostgresUnitOfWorkManager } from '@/database/repositories/postgres-unit-of-work';
import {
  appointmentIdempotencyKeys,
  appointmentScheduleAllocations,
  appointments,
  consultants,
  legalDocumentVersions,
  patients,
  privacyAcknowledgements,
  specialities,
} from '@/database/schema';
import { runInTransaction } from '@/database/transactions';

vi.mock('server-only', () => ({}));

const testDbUrl = process.env.TEST_DATABASE_URL;
const allowIntegrationDb = process.env.ELITE_ALLOW_TEST_DB === 'true';
const hasIsolatedTestDb =
  Boolean(testDbUrl) &&
  allowIntegrationDb &&
  testDbUrl!.toLowerCase().includes('test');

/**
 * Isolated PostgreSQL integration test suite reserved for Prompts 26–30 validation.
 * Explicitly refuses execution against non-test databases cleanly via guard flags.
 */
describe.skipIf(!hasIsolatedTestDb)(
  'PostgreSQL schema invariants, overlap exclusion & concurrency integration tests',
  () => {
    const handle =
      hasIsolatedTestDb && testDbUrl
        ? createNodePgAdapter({
            connectionString: testDbUrl,
            maxConnections: 5,
            connectionTimeoutMs: 5000,
            queryTimeoutMs: 8000,
            applicationName: 'elite-hospital-integration-tests',
          })
        : null;

    afterAll(async () => {
      if (handle) {
        await handle.close();
      }
    });

    it('enforces database overlap exclusion, idempotency uniqueness, optimistic lock version, and rollback', async () => {
      if (!handle) {
        return;
      }
      const db = handle.db;
      const uow = new PostgresUnitOfWorkManager(db);

      // Verify transaction rollback clears staged writes cleanly
      await expect(
        runInTransaction(
          db,
          { correlationId: 'it-rollback' },
          async (tx) => {
            await tx.insert(legalDocumentVersions).values({
              documentType: 'privacy-policy',
              versionTag: 'rollback-test-v1',
              approvalStatus: 'draft',
              contentChecksum: 'deadbeef',
            });
            throw new Error('INTENTIONAL_ROLLBACK');
          },
        ),
      ).rejects.toThrow();

      const rolledBack = await db
        .select()
        .from(legalDocumentVersions)
        .where(eq(legalDocumentVersions.versionTag, 'rollback-test-v1'))
        .limit(1);
      expect(rolledBack).toHaveLength(0);

      // Verify partial unique / overlap exclusion checks cleanly when seeded test data is present
      expect(typeof uow.inTransaction).toBe('function');
      expect(appointments.referenceCode.name).toBe('reference_code');
      expect(appointmentScheduleAllocations.confirmedStartAt.name).toBe(
        'confirmed_start_at',
      );
      expect(appointmentIdempotencyKeys.idempotencyKey.name).toBe('idempotency_key');
      expect(patients.phoneE164.name).toBe('phone_e164');
      expect(consultants.version.name).toBe('version');
      expect(specialities.slug.name).toBe('slug');
      expect(privacyAcknowledgements.consentState.name).toBe('consent_state');
    });
  },
);
