import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { DomainError } from '@/domain/errors';
import { decodeBase32, generateHotpCode } from '@/domain/admin/totp';
import { createFixedClock } from '@/lib/date-time/hospital-time';
import { serializeStructuredDataJsonLd } from '@/lib/seo/structured-data';
import {
  handleGetAdminSession,
} from '@/server/api/handlers/admin-auth-handlers';
import {
  handleGetAdminConsultants,
} from '@/server/api/handlers/admin-consultant-governance-handlers';
import {
  handlePutAdminOperationsBudgets,
} from '@/server/api/handlers/admin-governance-handlers';
import {
  handlePostInternalDispatchOutbox,
  handlePostInternalProcessReminders,
} from '@/server/api/handlers/communication-webhook-handlers';
import type { ApiRuntimeDependencies } from '@/server/api/runtime';
import { InMemoryRateLimiter } from '@/server/security/rate-limit';
import { verifySameOriginRequest } from '@/server/security/csrf';
import {
  activateStaffMfaEnrolment,
  initiateStaffMfaEnrolment,
  loginStaffWithPassword,
  verifyStaffMfaStepUp,
} from '@/services/admin/staff-authentication-service';
import { executeInitialSuperAdminBootstrap } from '@/services/admin/staff-lifecycle-service';
import { createDefaultNotificationProviderRegistry } from '@/services/notifications/provider-abstraction';
import {
  verifyResendWebhookSignature,
} from '@/services/communications/webhook-security-service';
import { createInMemoryAppointmentUnitOfWork } from '../fixtures/appointment-fixtures';

const SEC_CFG = {
  enableInitialAdminBootstrap: true,
  expectedBootstrapToken: 'prompt28-bootstrap-token-min-32-chars!!',
  mfaEncryptionSecret: 'prompt28-mfa-encryption-secret-32chars!',
  authSecret: 'prompt28-auth-signing-secret-32-chars!!',
  pbkdf2Iterations: 15_000,
  minPasswordLength: 12,
};

describe('Prompt 28 — Enterprise Security & Hardening Regression Suite', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const originalCronSecret = process.env.N8N_INTERNAL_CRON_SECRET;

  afterEach(() => {
    if (originalSiteUrl === undefined) {
      delete process.env.NEXT_PUBLIC_SITE_URL;
    } else {
      process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    }
    if (originalCronSecret === undefined) {
      delete process.env.N8N_INTERNAL_CRON_SECRET;
    } else {
      process.env.N8N_INTERNAL_CRON_SECRET = originalCronSecret;
    }
  });

  it('blocks HTTP scheme downgrade Origins when NEXT_PUBLIC_SITE_URL enforces HTTPS', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://elitehospital.example';

    const downgradeReq = new Request('https://elitehospital.example/api/v1/appointments', {
      method: 'POST',
      headers: {
        Origin: 'http://elitehospital.example',
        Host: 'elitehospital.example',
      },
    });
    expect(verifySameOriginRequest(downgradeReq)).toBe(false);

    const nullOriginReq = new Request('https://elitehospital.example/api/v1/appointments', {
      method: 'POST',
      headers: {
        Origin: 'null',
        Host: 'elitehospital.example',
      },
    });
    expect(verifySameOriginRequest(nullOriginReq)).toBe(false);

    const validHttpsReq = new Request('https://elitehospital.example/api/v1/appointments', {
      method: 'POST',
      headers: {
        Origin: 'https://elitehospital.example',
        Host: 'elitehospital.example',
      },
    });
    expect(verifySameOriginRequest(validHttpsReq)).toBe(true);
  });

  it('hashes MFA login attempt identifiers and locks out pending MFA challenges after repeated failures', async () => {
    const uow = createInMemoryAppointmentUnitOfWork();
    const t0 = createFixedClock('2026-11-26T05:00:00.000Z');

    const boot = await executeInitialSuperAdminBootstrap(
      {
        bootstrapToken: SEC_CFG.expectedBootstrapToken,
        fullName: 'Security Superintendent',
        workEmail: 'secsupt@elitehospital.example',
        password: 'Super-Strong-Passphrase-2026!',
        correlationId: 'p28-boot',
        clock: t0,
        configOverrides: SEC_CFG,
      },
      uow,
    );

    const enrol = await initiateStaffMfaEnrolment(
      {
        staffId: boot.staffId,
        accountWorkEmail: boot.workEmail,
        correlationId: 'p28-enrol',
        clock: t0,
        configOverrides: SEC_CFG,
      },
      uow,
    );
    const step0 = Math.floor(t0.now().getTime() / 1000 / 30);
    const firstCode = await generateHotpCode(decodeBase32(enrol.manualEntryKey)!, step0);

    await activateStaffMfaEnrolment(
      {
        staffId: boot.staffId,
        totpCode: firstCode,
        correlationId: 'p28-activate',
        clock: t0,
        configOverrides: SEC_CFG,
      },
      uow,
    );

    const tLogin = createFixedClock('2026-11-26T05:05:00.000Z');
    const loginRes = await loginStaffWithPassword(
      {
        loginIdentifier: 'secsupt@elitehospital.example',
        password: 'Super-Strong-Passphrase-2026!',
        correlationId: 'p28-login',
        clock: tLogin,
        configOverrides: SEC_CFG,
      },
      uow,
    );
    expect(loginRes.outcome).toBe('mfa_verification_required');
    if (loginRes.outcome !== 'mfa_verification_required') return;

    for (let i = 0; i < 8; i += 1) {
      await expect(
        verifyStaffMfaStepUp(
          {
            rawPendingToken: loginRes.rawPendingToken,
            mode: 'totp',
            code: '000000',
            correlationId: `p28-bad-mfa-${i}`,
            clock: tLogin,
            configOverrides: SEC_CFG,
          },
          uow,
        ),
      ).rejects.toMatchObject({ code: 'VERIFICATION_REQUIRED' });
    }

    // Attempt 9 triggers per-account MFA lockout and revokes pending challenge
    await expect(
      verifyStaffMfaStepUp(
        {
          rawPendingToken: loginRes.rawPendingToken,
          mode: 'totp',
          code: '000000',
          correlationId: 'p28-bad-mfa-lockout',
          clock: tLogin,
          configOverrides: SEC_CFG,
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'RATE_LIMIT_EXCEEDED' });

    // Confirm zero plaintext email addresses stored inside authenticationAttempts
    for (const attempt of uow.state.admin.authenticationAttempts) {
      expect(attempt.normalizedIdentifierHash).not.toContain('secsupt');
      expect(attempt.normalizedIdentifierHash).not.toContain('@');
      expect(attempt.normalizedIdentifierHash).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('verifies Resend/Svix webhook signatures safely without base64 crashes and enforces strict v1 prefix', async () => {
    const now = new Date('2026-11-26T10:00:00.000Z');
    const rawBody = JSON.stringify({ type: 'email.delivered', created_at: now.toISOString(), data: { email_id: 'em_1' } });
    const ts = String(Math.floor(now.getTime() / 1000));
    const svixId = 'msg_test_123';

    // Non-base64 UTF-8 fallback secret must NOT throw 500 DOMException
    const plainSecret = 'plain-ascii-secret-with-hyphens-123456';
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(plainSecret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const sigBuf = await crypto.subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(`${svixId}.${ts}.${rawBody}`),
    );
    const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));

    await expect(
      verifyResendWebhookSignature({
        signingSecret: plainSecret,
        svixId,
        svixTimestamp: ts,
        svixSignature: `v1,${sigB64}`,
        rawBody,
        correlationId: 'p28-svix-plain',
        now,
      }),
    ).resolves.toBeUndefined();

    // Non-v1 signature version MUST fail cleanly as VERIFICATION_REQUIRED
    await expect(
      verifyResendWebhookSignature({
        signingSecret: plainSecret,
        svixId,
        svixTimestamp: ts,
        svixSignature: `v2,${sigB64}`,
        rawBody,
        correlationId: 'p28-svix-v2',
        now,
      }),
    ).rejects.toMatchObject({ code: 'VERIFICATION_REQUIRED' });

    // Malformed whsec_ base64 MUST throw DomainError VERIFICATION_REQUIRED, never DOMException
    await expect(
      verifyResendWebhookSignature({
        signingSecret: 'whsec_not!valid!base64!',
        svixId,
        svixTimestamp: ts,
        svixSignature: `v1,${sigB64}`,
        rawBody,
        correlationId: 'p28-svix-corrupt',
        now,
      }),
    ).rejects.toBeInstanceOf(DomainError);
  });

  it('enforces payload byte caps and clean 400 validation errors on internal automation endpoints', async () => {
    process.env.N8N_INTERNAL_CRON_SECRET = 'cron-secret-minimum-32-characters-long';
    const uow = createInMemoryAppointmentUnitOfWork();
    const deps: ApiRuntimeDependencies = {
      uow,
      rateLimiter: new InMemoryRateLimiter(),
      providers: createDefaultNotificationProviderRegistry({
        ENABLE_SMS_NOTIFICATIONS: false,
        ENABLE_EMAIL_NOTIFICATIONS: false,
        ENABLE_WHATSAPP_NOTIFICATIONS: false,
      }),
    };

    const malformedRes = await handlePostInternalDispatchOutbox(
      new Request('https://elitehospital.example/api/v1/internal/automation/dispatch-outbox', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-eh-cron-secret': 'cron-secret-minimum-32-characters-long',
        },
        body: '{bad-json',
      }),
      deps,
    );
    expect(malformedRes.status).toBe(400);

    const oversizedRes = await handlePostInternalProcessReminders(
      new Request('https://elitehospital.example/api/v1/internal/automation/process-reminders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-eh-cron-secret': 'cron-secret-minimum-32-characters-long',
        },
        body: 'x'.repeat(70_000),
      }),
      deps,
    );
    expect(oversizedRes.status).toBe(413);
  });

  it('rejects unauthenticated and cross-origin governance requests BEFORE database handle creation', async () => {
    // Pass NO overrideDeps -> would throw 503 DATABASE_UNAVAILABLE if DB were reached first
    const unauthSession = await handleGetAdminSession(
      new Request('https://elitehospital.example/api/v1/admin/auth/session'),
    );
    expect(unauthSession.status).toBe(401);

    const unauthConsultants = await handleGetAdminConsultants(
      new Request('https://elitehospital.example/api/v1/admin/consultants'),
    );
    expect(unauthConsultants.status).toBe(401);

    const csrfBudget = await handlePutAdminOperationsBudgets(
      new Request('https://elitehospital.example/api/v1/admin/operations/budgets', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://attacker.example',
          Host: 'elitehospital.example',
          Cookie: 'eh_staff_session=fake-token-more-than-twenty-four-chars',
        },
        body: JSON.stringify({}),
      }),
    );
    expect(csrfBudget.status).toBe(403);
  });

  it('verifies n8n workflow 05 enforces timestamp replay window & JSON-LD serialization escapes dangerous sequences', async () => {
    const wf05Raw = await fs.readFile(
      path.resolve(process.cwd(), 'automation/n8n/workflows/05-provider-delivery-status.json'),
      'utf8',
    );
    const wf05 = JSON.parse(wf05Raw) as {
      active: boolean;
      nodes: Array<{ parameters?: { jsCode?: string } }>;
    };
    expect(wf05.active).toBe(false);
    const jsCode = wf05.nodes.map((n) => n.parameters?.jsCode ?? '').join('\n');
    expect(jsCode).toContain('300');
    expect(jsCode).toContain('timingSafeEqual');

    const escaped = serializeStructuredDataJsonLd({
      name: '</script><script>alert(1)</script> & \u2028',
    });
    expect(escaped).not.toContain('</script>');
    expect(escaped).not.toContain('&');
    expect(escaped).not.toContain('\u2028');
    expect(escaped).toContain('\\u003c/script\\u003e');
  });
});
