# Enterprise Security, Healthcare Privacy, API, AI Safety & Automation Validation Report — Prompt 28/30

**Hospital:** Elite Hospital, Tirupati, Andhra Pradesh, India  
**Repository:** `d:\Projects\Elite-Hospital`  
**Validation Date:** 2026-11-26  
**Environment Assessed:** Windows 11 / Node.js local build & Vitest harness (`.env.local` has `NEXT_PUBLIC_APP_ENV=development`; external AI, WhatsApp/Email/SMS, Cloudflare R2, n8n webhooks, and `DATABASE_URL` / `TEST_DATABASE_URL` are disabled or unconfigured).

---

## 1. Executive Summary & Security Release Gate

| Gate Metric | Result | Notes |
| :--- | :--- | :--- |
| **Security Release Gate** | **BLOCKED** | Application-layer controls and remediated security regressions pass in static checks, Next.js build, localhost header smoke verification, and `57` mocked/in-memory Vitest suites (`269` tests). Production release remains **blocked** by missing live PostgreSQL + `pgvector` schema migration/integration execution, unprovisioned R2 malware scanning, unverified OpenNext/Cloudflare runtime deployment & `TRUSTED_PROXY_PLATFORM=cloudflare` ingress validation, pending dependency major upgrades, and formal clinical/legal/FinOps sign-offs. |
| **Static Typecheck (`npx tsc --noEmit`)** | **PASS** | `0` errors after all Prompt 28 edits. |
| **Static Linter (`npm run lint`)** | **PASS** | `0` errors (`4` pre-existing `@next/next/no-img-element` warnings in unit test TSX fixtures). |
| **Production Build (`npm run build`)** | **PASS** | Compiled in `41s` (after all `src/` edits); `43/43` static pages generated; First Load JS shared `103 kB`; Next.js `15.5.29`. |
| **Unit & Security Suite (`npx vitest run`)** | **PASS (Mocked/In-Memory)** | `57 passed | 1 skipped (58)` files; `269 passed | 1 skipped (270)` tests (`tests/integration/postgres-appointment-db.test.ts` skipped because `TEST_DATABASE_URL` is unset). Includes 6 new Prompt 28 security regression tests in `tests/unit/security-hardening-prompt-28.test.ts`. |
| **Localhost HTTP Security Smoke Check** | **PASS (Local)** | Verified on temporary `npx next start -p 3099 -H 127.0.0.1` (cleanly shut down; port `3099` released): `200` with CSP/XFO/nosniff/Referrer-Policy/Permissions-Policy/COOP/`X-Robots-Tag` and no `X-Powered-By`; unauthenticated `/api/v1/admin/*` routes returned `401` (`no-store`); malformed/`text/plain` `POST /api/v1/appointments` returned `400` / `415`. |

---

## 2. Architecture Threat Model & Trust Boundaries

1. **Public Web & Patient Browser Boundary (`src/app/(public)/*`, `next.config.ts`)**: Untrusted internet browsers access public SSR/ISR hospital content and JSON-LD metadata. Defended via CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, COOP, structured JSON-LD serialization escaping (`serializeStructuredDataJsonLd`), and zero PII storage in URLs, `localStorage`, or `sessionStorage`.
2. **Public Mutation & Patient OTP Verification Boundary (`/api/v1/appointments/*`, `/api/v1/enquiries`, `/api/v1/chat/*`)**: Untrusted clients submit appointment requests, OTP verification challenges, and chat queries. Defended via same-origin CSRF checks (including HTTP scheme downgrade blocking), `Content-Type: application/json` + `16 KiB` body cap (or `4 KiB` on chat), Zod validation + Aadhaar pattern rejection, honeypot/link-spam heuristics, CSPRNG 6-digit OTPs hashed via keyed HMAC-SHA256, non-enumerating decoy `challengeId` responses, 60s cooldown, 5-attempt challenge lockout, and appointment-scoped `HttpOnly; SameSite=Lax` `eh_patient_session` cookies.
3. **Staff Portal & Administrative API Boundary (`/admin/*`, `/api/v1/admin/*`)**: Privileged clinical, reception, content, and security operators. Defended via opaque SHA-256 hashed session tokens in `staff_sessions`, `100_000`-iteration PBKDF2-SHA256 passwords, AES-GCM encrypted TOTP secrets (`AAL2` enforcement), recent authentication checks (`<= 10m`), 8-role PostgreSQL RBAC (`roles`/`role_permissions`/`staff_roles`), pre-DB session cookie/CSRF/body validation, and mandatory `Cache-Control: no-store, private, max-age=0`.
4. **PostgreSQL & pgvector Storage Boundary (`drizzle/0000–0010`, `src/database/`)**: Authoritative transactional store. Protected via parameterized Drizzle queries, TLS (`rejectUnauthorized: true` outside loopback hosts), `statement_timeout`, `btree_gist` appointment overlap exclusion constraints, `lockConsultantForAllocation` row locks, and `PostgresDistributedRateLimiter` (`api_rate_limits`). **Live DB tests remain `NOT EXECUTED`** locally due to missing `pgvector` extension binaries and `DATABASE_URL` / `TEST_DATABASE_URL`.
5. **AI Assistant & RAG Boundary (`src/services/assistant/`, `src/services/knowledge/`)**: Untrusted patient natural language enters deterministic safety/medical boundary engines before privacy/injection filtering (`conversation-privacy-guard.ts`), deterministic answer/tool resolution, approved-only RAG (`PUBLISHED` & `knowledgeEligible`), and bounded structured Gemini output validation (`grounding-and-output-validator.ts`). Live Gemini calls remain **NOT CONFIGURED / disabled** (`ENABLE_EXTERNAL_AI=false`, `AI_CHAT_ENABLED=false`, `AI_EMBEDDING_ENABLED=false`).
6. **n8n Automation & External Messaging Webhook Boundary (`automation/n8n/`, `/api/v1/internal/automation/*`, `/api/v1/webhooks/communications/*`)**: Bidirectional machine-to-machine channel. Enforces `${timestamp}.${nonce}.${rawBody}` HMAC-SHA256 `sha256=` signatures, `300s` replay windows, persistent PostgreSQL `consumeWebhookNonce` replay prevention, WhatsApp `X-Hub-Signature-256`, Resend Svix `v1` HMAC verification, OTP non-queuing isolation, and inactive (`active: false`) n8n exports. Live provider webhooks and dispatch remain **NOT EXECUTED / disabled** (`COMMUNICATIONS_ENABLED=false`, `N8N_AUTOMATION_ENABLED=false`).

---

## 3. Domain Validation Matrix (Static / Mocked / Local / Live)

| Validation Domain | Status | Evidence Mode | Summary of Findings & Controls |
| :--- | :--- | :--- | :--- |
| **Dependency & Supply-Chain Audit** | **FAIL (Actionable Risk)** | Static (`npm audit`) | `npm audit --omit=dev`: **4** vulnerabilities (**3 High, 1 Moderate**): `drizzle-orm` `<0.45.2` (High, GHSA-gpj5-g38j-94v9 SQL identifier escaping), `zod` `<4.6.6` (High, GHSA-mrhx-c7xc-m3w5 DoS on oversized collections), `postcss` `<=8.5.22` (High/Moderate via `next`), `next` (Moderate via `postcss`). Full `npm audit` adds **2 Critical** dev-only (`vitest`/`tinypool`) + **5 Moderate** dev (`drizzle-kit`/`esbuild`/`@vitest/mocker`/`@esbuild-kit/*`). All remediations require breaking SemVer-major upgrades (`drizzle-orm` `0.45.4`, `zod` `4.6.7`, `next` `16.4.6`, `vitest` `5.1.2`, `drizzle-kit` `0.31.11`), intentionally withheld per policy during Prompt 28 validation. |
| **Secrets & `NEXT_PUBLIC_*` Exposure** | **PASS** | Static (`Select-String` / Node walk) | Zero real credentials, private keys, or DB strings tracked in source/migrations/workflows. Only regex hits were synthetic placeholder test strings in 3 unit test files. Zero `NEXT_PUBLIC_*(SECRET\|KEY\|TOKEN\|PASSWORD\|DATABASE\|PRIVATE\|HMAC)` exposures. |
| **Security Headers & Redirect Safety** | **PASS** | Static + Local HTTP (`next start`) | Confirmed CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP `same-origin`, `X-Robots-Tag: noindex, nofollow, noarchive`, `no-store` on `/admin/*`, `/appointments/status`, `/api/*`, `poweredByHeader: false`. `sanitizeSafeRedirectPath` blocks scheme/backslash/`..`/control-char open redirects. Conditional HSTS activates when `NODE_ENV === 'production'` and HTTPS `NEXT_PUBLIC_SITE_URL` is configured. |
| **Staff Authentication, Password & Session** | **PASS** | Static + Mocked Unit | PBKDF2-SHA256 (`100_000` iterations, 16B salt, constant-time compare, dummy burn); opaque hashed sessions in `staff_sessions`; password change & MFA activation/step-up rotate tokens and revoke old sessions; account lockout (`>=10` failures in 15m). |
| **TOTP MFA & Recovery Codes** | **PASS (Remediated)** | Static + Mocked Unit | RFC 6238 TOTP secrets AES-GCM encrypted; monotonic time-step replay prevention; 10 recovery codes HMAC-hashed; recent auth check (`<=10m`). **Remediated in Prompt 28:** per-account MFA lockout (`>=8` failures in 10m revokes pending challenge) and SHA-256 hashing of MFA attempt identifiers (removed plaintext work email leakage into `authentication_attempts`). |
| **RBAC & Anti-Escalation** | **PASS** | Static + Mocked Unit | 8 seeded roles with least-privilege scoping; clinical/legal permissions never auto-granted; consultant appointment horizontal scope (`assertConsultantAppointmentScope`); self-role/self-suspension blocked; final `SUPER_ADMIN` deactivation/demotion blocked; role changes revoke active staff sessions. **Note:** `src/server/auth/session.ts:requireStaffSession` legacy helper falls back to 4 legacy roles if invoked directly, though active Prompt 14–22 routes use `authenticateAdminApiRequest` + `hasStaffPermission`. |
| **Patient Verification OTP & Anti-Enumeration** | **PASS** | Static + Mocked Unit | CSPRNG rejection-sampled 6-digit OTPs; keyed HMAC-SHA256 bound to `(appointmentId, purpose, otp)`; decoy `challengeId` anti-enumeration responses; 60s cooldown; 5-attempt atomic lock; appointment-scoped `HttpOnly; SameSite=Lax` cookie; zero PII in `localStorage`/`sessionStorage`/URLs. |
| **Appointment Integrity & Concurrency** | **PASS (Mocked)** / **BLOCKED (Live DB)** | Static + Mocked (`InMemory`) | Idempotency fingerprint conflict (`409`), `btree_gist` exclusion constraint (`drizzle/0001`), row-level `lockConsultantForAllocation`, state machine guards, optimistic locking `version`, and atomic outbox enqueue verified in code/mocks. Live PostgreSQL concurrency test (`postgres-appointment-db.test.ts`) **SKIPPED**. |
| **API Input Validation & CSRF** | **PASS (Remediated)** | Static + Mocked + Local HTTP | **Remediated in Prompt 28:** CSRF origin check blocks `http://` origin downgrade under HTTPS `NEXT_PUBLIC_SITE_URL`; `admin-governance-handlers.ts` (all 15 mutations & GETs), `handleGetAdminSession`, and `handleGetAdminConsultants`/`handlePostAdminConsultant` validate CSRF/session-cookie/body BEFORE `withApiRuntime`; `dispatch-outbox` and `process-reminders` enforce `64 KiB` body cap (`413`) and malformed JSON handling (`400`). |
| **Distributed Rate Limiting** | **PASS (DB routes)** / **BLOCKED (Stateless Fallback)** | Static + Mocked | All DB-backed routes in `withApiRuntime` use `PostgresDistributedRateLimiter` (`api_rate_limits`), hashing client IPs (`cf-connecting-ip` ONLY when `TRUSTED_PROXY_PLATFORM=cloudflare`). Local `.env.local` has `TRUSTED_PROXY_PLATFORM=none`; stateless read routes (`consultants`, `specialities`, `chat/configuration`) use per-isolate `InMemoryRateLimiter` when DB is bypassed. |
| **PostgreSQL Security & Backups** | **BLOCKED / NOT EXECUTED** | Static | Parameterized Drizzle ORM queries (`sql.raw` only on clamped integer `[128, 3072]` vector dimensions); TLS `rejectUnauthorized: true` outside local hosts; `statement_timeout` configured. Local PostgreSQL 18.1 lacks `pgvector`, `DATABASE_URL` is unset, separate least-privilege app role vs owner role and PITR/backup-restore verification remain unexecuted. |
| **CMS, JSON-LD XSS & R2 Media Controls** | **PASS (with Non-Claim)** | Static + Mocked + Local HTTP | HTML tag/scheme sanitization (`sanitize-rich-text.ts`); clinical/legal review separation; magic-byte binary validation (JPEG/PNG/WebP/AVIF only, rejects SVG/HTML/executables), `5 MB`/dimension bounds. **Remediated in Prompt 28:** unified 4 public detail views onto `serializeStructuredDataJsonLd`. **Honest gap:** R2 storage credentials are `NOT CONFIGURED` and **automated malware/antivirus object scanning is NOT implemented**. |
| **AI Safety, RAG Privacy & Gemini Guardrails** | **PASS (Mocked)** / **NOT CONFIGURED (Live)** | Static + Mocked | Deterministic emergency (`077998 10077` / `112`) and medical boundary guard runs first; PII/secret/injection guard strips mobile numbers, emails, Aadhaar, and override prompts before LLM; `PUBLISHED` & `knowledgeEligible`-only RAG filter; post-output sanitizer & hallucination validator. External Gemini/embeddings remain disabled (`ENABLE_EXTERNAL_AI=false`). Dead Phase-01 helper `src/services/ai/gemini.provider.ts` has `0` imports. |
| **n8n Webhooks, Workflows & Adapters** | **PASS (Remediated)** / **NOT CONFIGURED (Live)** | Static + Mocked | Internal HMAC (`sha256=`, 300s window, `consumeWebhookNonce`), WhatsApp `X-Hub-Signature-256`, Resend Svix HMAC, consent & suppression gates, OTP isolation verified. **Remediated in Prompt 28:** Workflow `05` now enforces timestamp skew (`300s`) and nonce validation before re-signing; `verifyResendWebhookSignature` safely handles non-`whsec_` ASCII secrets and invalid base64 without HTTP `500`, enforcing `v1` signature tags. Dead Phase-01 `n8n.client.ts` has `0` imports. |
| **FinOps Budgets & Audit Logging** | **PASS** | Static + Mocked | Atomic SQL budget reservation for communications (`reserveCommunicationBudget`), session/daily/INR caps on AI chat/embeddings, transparent `'unavailable_pricing'` (`null`) instead of silent `₹0` actual cost claims, circuit breaker on transient upstream failures, redacted `audit_events` + SHA-256 IP hashing. |

---

## 4. Defect Log & Prompt 28 Remediations

### Remediated Defects

1. **[HIGH] Replay Vulnerability in n8n Delivery Status Workflow Export (`automation/n8n/workflows/05-provider-delivery-status.json`)**
   - **Root Cause:** Unlike Workflow `01`, Workflow `05` verified the inbound HMAC digest (`sha256=`) without validating timestamp freshness (`<= 300s`) or nonce format, then re-signed the payload with a brand-new `Date.now()` timestamp and UUID nonce—allowing historical captured callbacks to pass downstream Next.js replay protection.
   - **Fix Applied:** Added integer timestamp validation, `Math.abs(nowSec - tsNum) <= 300` replay window check, and nonce length (`8..120`) enforcement in `Verify & Normalize Delivery Receipt`.
   - **Regression Verification:** Verified in `tests/unit/communications-reminders-and-n8n-workflows.test.ts` and `tests/unit/security-hardening-prompt-28.test.ts`.

2. **[HIGH] Unhandled Base64 Crash (`500`) & Permissive Svix Version Parsing (`src/services/communications/webhook-security-service.ts`)**
   - **Root Cause:** `verifyResendWebhookSignature` unconditionally passed `signingSecret` into `atob()`, crashing with `500 InvalidCharacterError` when non-base64 `N8N_CALLBACK_SIGNING_SECRET` fallback strings or malformed `whsec_` secrets were supplied, and accepted arbitrary non-`v1` Svix prefixes (`sig.split(',')[1]`).
   - **Fix Applied:** Restricted base64 `atob()` decoding strictly to `whsec_` secrets inside `try/catch` (returning `401 VERIFICATION_REQUIRED` on invalid base64), encoded non-`whsec_` secrets cleanly as UTF-8, validated numeric `svix-timestamp`, and enforced strict `v1,<b64>` version matching.
   - **Regression Verification:** Verified in `tests/unit/communications-webhooks-security-and-callbacks.test.ts` and `tests/unit/security-hardening-prompt-28.test.ts`.

3. **[HIGH] Unbounded Payload Buffering & Uncaught `500` JSON Errors in Internal Automation Routes (`src/server/api/handlers/communication-webhook-handlers.ts`)**
   - **Root Cause:** `handlePostInternalDispatchOutbox` and `handlePostInternalProcessReminders` invoked `await request.text()` without `Content-Length` or byte-size bounds and ran `JSON.parse(rawBody)` outside `try/catch`.
   - **Fix Applied:** Extracted `readBoundedWebhookRawBody` (`64 KiB` limit returning `413 PAYLOAD_TOO_LARGE`) and `parseJsonOrValidationError` (returning `400 VALIDATION_ERROR` on malformed JSON while preserving empty-body `{}` cron triggers).
   - **Regression Verification:** Verified in `tests/unit/security-hardening-prompt-28.test.ts`.

4. **[MEDIUM-HIGH] Missing Per-Account MFA Failure Lockout & Plaintext Email in `authentication_attempts` (`src/services/admin/staff-authentication-service.ts`)**
   - **Root Cause:** `verifyStaffMfaStepUp` recorded `totp_verify` and `recovery_code` failures with raw `account.normalizedLoginIdentifier` in `normalizedIdentifierHash` and never enforced a per-account lockout threshold on repeated TOTP/recovery attempts.
   - **Fix Applied:** Computed SHA-256 `mfaAttemptHash` via `hashIdentifier(...)` for all `verifyStaffMfaStepUp` attempt records and enforced a 10-minute `>= 8` failure lockout that revokes the pending `AAL1` challenge session and returns `429 RATE_LIMIT_EXCEEDED`.
   - **Regression Verification:** Verified in `tests/unit/admin-auth-security.test.ts` and `tests/unit/security-hardening-prompt-28.test.ts`.

5. **[MEDIUM] Pre-DB Governance Handler Ordering & Session Cookie Fast-Fail (`src/server/api/handlers/admin-governance-handlers.ts`, `admin-auth-handlers.ts`, `admin-consultant-governance-handlers.ts`)**
   - **Root Cause:** All 15 mutations in `admin-governance-handlers.ts` evaluated `assertSameOriginForBrowserMutation` and `readBoundedJsonBody` inside `withApiRuntime(...)`, and admin read handlers opened database handles before checking whether a staff session cookie was even present.
   - **Fix Applied:** Exported `assertAdminSessionCookiePresent` in `admin-auth-handlers.ts` and moved CSRF, cookie-presence, bounded JSON body parsing, and Zod validation ahead of `withApiRuntime` across all governance handlers, `handleGetAdminSession`, and `/api/v1/admin/consultants`. Verified live HTTP unauthenticated requests return `401 VERIFICATION_REQUIRED` instead of `503 DATABASE_UNAVAILABLE`.

6. **[MEDIUM] HTTP Downgrade CSRF Edge Case & Inconsistent JSON-LD Escaping (`src/server/security/csrf.ts`, `src/components/pages/*.tsx`)**
   - **Fix Applied:** `verifySameOriginRequest` now rejects `http://` origins whenever `NEXT_PUBLIC_SITE_URL` specifies `https://`, even on matching `Host`. Replaced ad-hoc `.replace(/</g, '\\u003c')` in `consultant-detail-view.tsx`, `health-article-detail-view.tsx`, `treatment-detail-view.tsx`, and `careers-view.tsx` with `serializeStructuredDataJsonLd(...)`.

7. **[LOW] Stale Security Documentation & Flaky Clock Fixture (`docs/privacy-and-security.md`, `docs/ai-safety.md`, `tests/unit/reception-enquiries-and-api.test.ts`)**
   - **Fix Applied:** Updated security/AI safety docs cleanly to match actual implementation + added Incident Response Procedures + explicit non-claims. Updated hardcoded `2026-11-26T12:00:00.000Z` session expiry in `reception-enquiries-and-api.test.ts` (which expired once real wall-clock time passed `12:00Z`) to `new Date(Date.now() + 8 * 3600_000)`.

### Open Defects & Architectural / Operational Blockers

| Severity | Finding | Current Mitigation / Action Required |
| :--- | :--- | :--- |
| **HIGH (Blocked Ops)** | **Live PostgreSQL + `pgvector` Integration & DB Security Roles Unverified** (`tests/integration/postgres-appointment-db.test.ts` skipped) | Local PostgreSQL 18.1 lacks `pgvector` binaries and `DATABASE_URL`/`TEST_DATABASE_URL` are unset. Must provision target PostgreSQL + `pgvector`, run `0000`–`0010` migrations, configure least-privilege runtime DB user (non-owner), execute full DB concurrency/constraint/backup-restore verification. |
| **HIGH (Dependency)** | **SemVer-Major `npm audit --omit=dev` Advisories** (`drizzle-orm`, `zod`, `postcss`/`next`) | Production code uses parameterized Drizzle queries, bounded request sizes (`16 KiB`), and no user-controlled PostCSS compilation, lowering immediate exploitability; schedule coordinated major upgrades & regression testing (`drizzle-orm` `0.45.4`, `zod` `4.6.7`, `next` `16.4.6`) before production launch. |
| **MEDIUM (Infra/Deployment)** | **Cloudflare OpenNext Runtime & Trusted Proxy Header Unprovisioned** | `wrangler.jsonc` / Hyperdrive adapters exist, but `@opennextjs/cloudflare` / `open-next.config.ts` are not deployed and local `.env.local` sets `TRUSTED_PROXY_PLATFORM=none`. Must deploy/test on OpenNext and verify Cloudflare sets `cf-connecting-ip` with `TRUSTED_PROXY_PLATFORM=cloudflare`. |
| **MEDIUM (Media)** | **No Malware / Antivirus Scanner for Uploads** | Admin media preparation checks image magic bytes and dimensions, and R2 credentials remain unset (`storage_unavailable`). Do not open user/untrusted file uploads without adding asynchronous R2 malware scanning. |
| **MEDIUM (FinOps/TOCTOU)** | **Non-Transactional Pre-Check in `checkConversationBudget` & `checkEmbeddingBudget`** | Concurrent AI requests under high load can briefly overshoot monthly limits before post-request `incrementChatUsageCounter` commits (unlike communications, which uses atomic `reserveCommunicationBudget`). Convert AI budget checks to atomic DB pre-reservation prior to high-concurrency Gemini activation. |
| **LOW (Cleanup)** | **Unreferenced Legacy Stubs (`src/services/ai/gemini.provider.ts`, `src/services/automation/n8n.client.ts`, `src/services/storage/r2.provider.ts`)** | `0` runtime or test imports found anywhere in `src/` or `tests/`. Consider deleting in final cleanup or keeping strictly guarded behind disabled flags. |

---

## 5. Honest Scope Disclaimers & Non-Claims

- **No Regulatory Certification Claimed:** Alignment with Indian privacy / DPDP principles, data minimisation, consent tracking, and security best practices does **not** constitute legal DPDP Act, ABDM, HIPAA, ISO 27001, or SOC 2 certification.
- **No Live Third-Party Verification:** Live Gemini API calls, embeddings generation, Meta WhatsApp Cloud API, Resend emails, DLT SMS providers, Cloudflare Turnstile siteverify, R2 object uploads, and live n8n container execution were **NOT EXECUTED** (`ENABLE_EXTERNAL_AI=false`, `COMMUNICATIONS_ENABLED=false`, `N8N_AUTOMATION_ENABLED=false`). Zero live patient messages or AI charges occurred.
- **No Live Database Backup/Restore Drill:** Backup encryption and restore drills are documented operational prerequisites, not executed tests in this environment.

---

## 6. Next Required Prerequisites to Lift Release Gate Block

1. Provision staging/production PostgreSQL (`>=15`) with `pgvector` & `btree_gist`, apply migrations `0000`–`0010`, create least-privilege runtime DB role, and run `tests/integration/postgres-appointment-db.test.ts` plus backup restore verification.
2. Provision Cloudflare secrets (`AUTH_SECRET`, `CSRF_SECRET`, `OTP_HMAC_SECRET`, `PATIENT_SESSION_SECRET`, `STAFF_MFA_ENCRYPTION_KEY`, `ADMIN_BOOTSTRAP_TOKEN`, `N8N_CALLBACK_SIGNING_SECRET`, `N8N_INTERNAL_CRON_SECRET`), set `NEXT_PUBLIC_SITE_URL=https://...`, `NEXT_PUBLIC_APP_ENV=production`, and `TRUSTED_PROXY_PLATFORM=cloudflare`.
3. Plan and verify `drizzle-orm`, `zod`, and `next` upgrades against full build & integration suite to resolve production `npm audit` findings.
4. Obtain formal hospital clinical, legal, privacy, FinOps, and operational sign-off before enabling AI chat (`AI_CHAT_ENABLED`), reminders, external communications (`COMMUNICATIONS_ENABLED`), or activating n8n workflows.
