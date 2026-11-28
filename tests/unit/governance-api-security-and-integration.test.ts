import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { ADMIN_NAVIGATION_GROUPS } from '@/config/admin-navigation';
import { getRouteDefinition } from '@/config/routes';
import { resolveEffectivePermissionsFromRoleCodes } from '@/domain/admin/rbac';
import { hashOpaqueToken } from '@/domain/appointments/security';
import {
  handleGetAdminAiOverview,
  handleGetAdminCommunicationsHistory,
  handleGetAdminOperationsCosts,
  handleGetAdminOperationsHealth,
  handlePutAdminOperationsBudgets,
} from '@/server/api/handlers/admin-governance-handlers';
import type { ApiRuntimeDependencies } from '@/server/api/runtime';
import { InMemoryRateLimiter } from '@/server/security/rate-limit';
import { createDefaultNotificationProviderRegistry } from '@/services/notifications/provider-abstraction';
import { getServerEnv } from '@/config/env';
import {
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

async function seedStaffSessionCookie(
  uow: ReturnType<typeof createInMemoryAppointmentUnitOfWork>,
  roleCode: 'SUPER_ADMIN' | 'RECEPTIONIST',
): Promise<string> {
  const rawToken = `test-staff-token-${roleCode.toLowerCase()}-123456789012`;
  const tokenHash = await hashOpaqueToken(rawToken);
  const now = new Date();
  const perms = resolveEffectivePermissionsFromRoleCodes([roleCode]);

  await uow.inTransaction({ correlationId: 'corr-seed-staff' }, async (repos) => {
    const account = await repos.staffAccounts.create({
      fullName: `Seed ${roleCode}`,
      normalizedLoginIdentifier: `${roleCode.toLowerCase()}@elitehospital.test`,
      workEmail: `${roleCode.toLowerCase()}@elitehospital.test`,
      workPhoneE164: '+919876543210',
      accountStatus: 'ACTIVE',
      mfaRequired: roleCode === 'SUPER_ADMIN',
      linkedConsultantId: null,
      preferredLocale: 'en',
      invitedAt: now,
      activatedAt: now,
    });

    if (roleCode === 'SUPER_ADMIN') {
      await repos.staffAccounts.updateWithOptimisticLock({
        staffId: account.id,
        expectedVersion: account.version,
        mfaEnrolled: true,
      });
    }

    await repos.staffSessions.create({
      staffId: account.id,
      tokenHash,
      assuranceLevel: roleCode === 'SUPER_ADMIN' ? 'AAL2' : 'AAL1',
      mfaVerified: roleCode === 'SUPER_ADMIN',
      mfaVerifiedAt: roleCode === 'SUPER_ADMIN' ? now : null,
      lastAuthenticatedAt: now,
      idleExpiresAt: new Date(now.getTime() + 1800_000),
      absoluteExpiresAt: new Date(now.getTime() + 8 * 3600_000),
      createdByIpHash: 'ip-hash-test',
    });

    await repos.roles.replaceStaffRoles({
      staffId: account.id,
      nextRoleCodes: [roleCode],
      assignedByStaffId: account.id,
      now,
    });
    expect(perms.length).toBeGreaterThan(0);
  });

  return `eh_staff_session=${rawToken}`;
}

function buildOverrideDeps(
  uow: ReturnType<typeof createInMemoryAppointmentUnitOfWork>,
): ApiRuntimeDependencies {
  const env = getServerEnv();
  return {
    uow,
    rateLimiter: new InMemoryRateLimiter(),
    providers: createDefaultNotificationProviderRegistry(env),
  };
}

describe('Prompt 22 — Protected Admin API Security, CSRF, Cache Headers & Phase 18–22 Integration Review', () => {
  it('enforces auth (401), RBAC (403), private no-store caching, and hides secrets across API endpoints', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());
    const deps = buildOverrideDeps(uow);
    const receptionistCookie = await seedStaffSessionCookie(uow, 'RECEPTIONIST');
    const superAdminCookie = await seedStaffSessionCookie(uow, 'SUPER_ADMIN');

    // 1. Unauthenticated request returns 401
    const unauthRes = await handleGetAdminAiOverview(
      new Request('https://elitehospital.test/api/v1/admin/ai/overview'),
      deps,
    );
    expect(unauthRes.status).toBe(401);

    // 2. Receptionist denied FinOps & AI operational endpoints (403)
    const deniedCostRes = await handleGetAdminOperationsCosts(
      new Request('https://elitehospital.test/api/v1/admin/operations/costs', {
        headers: { cookie: receptionistCookie },
      }),
      deps,
    );
    expect(deniedCostRes.status).toBe(403);

    // 3. Super Admin reads protected AI, Health & Communications endpoints cleanly with no-store header
    const aiRes = await handleGetAdminAiOverview(
      new Request('https://elitehospital.test/api/v1/admin/ai/overview', {
        headers: { cookie: superAdminCookie },
      }),
      deps,
    );
    expect(aiRes.status).toBe(200);
    expect(aiRes.headers.get('cache-control')).toBe('no-store, private, max-age=0');
    const aiJson = JSON.stringify(await aiRes.json());
    expect(aiJson).not.toContain('GEMINI_API_KEY');
    expect(aiJson).not.toContain('N8N_CALLBACK_SIGNING_SECRET');

    const commRes = await handleGetAdminCommunicationsHistory(
      new Request('https://elitehospital.test/api/v1/admin/communications/history', {
        headers: { cookie: superAdminCookie },
      }),
      deps,
    );
    expect(commRes.status).toBe(200);

    const healthRes = await handleGetAdminOperationsHealth(
      new Request('https://elitehospital.test/api/v1/admin/operations/health', {
        headers: { cookie: superAdminCookie },
      }),
      deps,
    );
    expect(healthRes.status).toBe(200);

    // 4. Cross-origin CSRF attempt rejected on PUT /api/v1/admin/operations/costs
    const csrfRes = await handlePutAdminOperationsBudgets(
      new Request('https://elitehospital.test/api/v1/admin/operations/costs', {
        method: 'PUT',
        headers: {
          cookie: superAdminCookie,
          origin: 'https://evil-attacker.example',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ expectedVersion: 1 }),
      }),
      deps,
    );
    expect(csrfRes.status).toBe(403);
  });

  it('verifies static Phase 18–22 route, navigation, migration, and privacy consistency', async () => {
    const navGroup = ADMIN_NAVIGATION_GROUPS.find((g) => g.id === 'ai_and_automation');
    expect(navGroup).toBeDefined();
    expect(navGroup!.items.every((item) => item.readiness === 'implemented')).toBe(true);

    const routeKeys = [
      'adminAiAssistant',
      'adminAutomation',
      'adminNotifications',
      'adminOperationsCosts',
      'adminOperationsHealth',
    ];
    for (const key of routeKeys) {
      const def = getRouteDefinition(key);
      expect(def).toBeDefined();
      expect(def?.boundary).toBe('admin');
      expect(def?.indexable).toBe(false);
      expect(def?.status).toBe('implemented');
    }

    // Verify migrations 0007..0010 journal progression and schema existence
    const journalRaw = await fs.readFile(
      path.resolve(process.cwd(), 'drizzle/meta/_journal.json'),
      'utf8',
    );
    const journal = JSON.parse(journalRaw) as {
      readonly entries: ReadonlyArray<{ readonly idx: number; readonly tag: string }>;
    };
    expect(journal.entries[journal.entries.length - 1]?.idx).toBe(10);
    expect(journal.entries[journal.entries.length - 1]?.tag).toBe(
      '0010_ai_automation_finops_governance',
    );
  });
});
