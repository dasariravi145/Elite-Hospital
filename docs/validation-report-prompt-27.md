# Elite Hospital, Tirupati — Prompt 27 Build, Test & Root-Cause Validation Report

Generated: 2026-11-26 (IST, `Asia/Kolkata`)  
Scope: TypeScript & ESLint remediation, unit test unblocking (`server-only`), root-cause bug fixing across domain/service/repository/UI layers, Next.js production build (`npm run build`), full Vitest execution, local production server smoke checks, and honest release-gate reporting.  
*(Note: No live external Gemini/SMS/WhatsApp/Email calls were executed, and no production deployment was performed.)*

---

## 1. Commands Executed & Observed Final Results

*(All static checks, build, and Vitest runs below were executed after the final source/test edit in this session.)*

1. **TypeScript Type Check**: `npx tsc --noEmit` -> **PASS** (exit `0`, `0` errors)
2. **ESLint**: `npm run lint` (`eslint .`) -> **PASS** (exit `0`, `0` errors, `4` pre-existing `@next/next/no-img-element` warnings on Next `<img>` test mocks in `tests/unit/about-facilities-gallery.test.tsx`, `doctors.test.tsx`, `specialities.test.tsx`, and `treatments-emergency-checkups.test.tsx`)
3. **Production Build**: `npm run build` (`next build`, Next.js `15.5.29`) -> **PASS** (exit `0`; compiled in `27.1s`, generated `43/43` static/SSG pages cleanly, First Load JS shared chunk `103 kB`)
4. **Full Test Suite**: `npx vitest run` (`vitest v3.2.7`) -> **56 passed | 1 skipped (57)** test files; **263 passed | 1 skipped (264)** tests (`tests/unit` 56/56 files & 263/263 tests passed under in-memory fixtures/test doubles; `tests/integration/postgres-appointment-db.test.ts` skipped (`1` test) because `TEST_DATABASE_URL` / live PostgreSQL + `pgvector` is not configured locally)
5. **Local Production Server Smoke Verification**: `npx next start -p 3099 -H 127.0.0.1` -> **PASS** (`Ready in 1587ms`, verified HTTP responses, then stopped process cleanly; verified `0` remaining listeners on port `3099`):
   - `GET /api/health` -> `HTTP 200` (`Cache-Control: no-store, private, max-age=0`; body `{"ok":true,"service":"elite-hospital-tirupati","environment":"development","timezone":"Asia/Kolkata"}`)
   - `GET /`, `/specialities`, `/doctors`, `/treatments`, `/emergency`, `/contact` -> `HTTP 200` (`Cache-Control: s-maxage=300, ...` / `s-maxage=31536000` on `/emergency`)
   - `GET /appointments` -> `HTTP 200` (`Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`)
   - `GET /robots.txt` -> `HTTP 200` (`User-Agent: *` / `Disallow: /` in `development`)
   - `GET /sitemap.xml` -> `HTTP 200` (empty sitemap in non-production `development` mode)
   - `GET /api/v1/appointments/configuration` -> `HTTP 200` (`Cache-Control: no-store, private, max-age=0`)
   - `GET /api/v1/admin/consultants` (unauthenticated, no `DATABASE_URL`) -> `HTTP 503` (`DATABASE_UNAVAILABLE`, `Cache-Control: no-store, private, max-age=0`, fails closed)
   - `POST /api/v1/admin/consultants` (`Origin: https://evil.example`, unauthenticated) -> `HTTP 403` (`ACCESS_DENIED`, CSRF rejected prior to DB/auth, `Cache-Control: no-store, private, max-age=0`)
   - `GET /api/v1/admin/dashboard` -> `HTTP 404` (no `/api/v1/admin/dashboard` route handler exists; `/admin` UI is SSR-backed and `/api/v1/admin/*` provides scoped resource endpoints)

---

## 2. Genuine Production, Repository & Bundle Defects Resolved

### Critical / High Priority (P0 / P1)
1. **Browser Bundle Failure (`node:buffer` in client-reachable sanitizer)**:
   - *Symptom*: Initial `npm run build` failed webpack bundling (`UnhandledSchemeError: Reading from "node:buffer"`) via `src/components/shared/structured-cms-blocks-renderer.tsx` -> `src/lib/security/sanitize-rich-text.ts`.
   - *Root Cause*: `sanitize-rich-text.ts` imported `Buffer` from `'node:buffer'` for base64 decoding inside `validateRasterImageUploadHeader`.
   - *Fix*: Replaced `Buffer.from(headerBytes, 'base64')` in `src/lib/security/sanitize-rich-text.ts` with a Web/Worker/Node-universal `atob` decoder (`decode` to `Uint8Array`).
2. **OTP Verification Lockout Rollback Bug (P0)**:
   - *Root Cause*: `confirmPatientVerificationOtp` in `src/services/appointments/patient-verification-service.ts` called `incrementAttemptOrLock` and `auditEvents.append` inside `uow.inTransaction(...)` and immediately threw `DomainError`, causing transaction rollback to discard the failed-attempt counter increment and `LOCKED` transition.
   - *Fix*: Committed the attempt increment / `LOCKED` transition inside `uow.inTransaction` by returning `{ valid: false }`, and threw `DomainError('VERIFICATION_REQUIRED')` after transaction commit.
3. **Same-Origin CSRF Missing `Host` Header Fallback (P1)**:
   - *Root Cause*: `verifySameOriginRequest` in `src/server/security/csrf.ts` only checked `request.headers.get('host')`, rejecting Fetch `Request` instances matching `new URL(request.url).host` when `Host` header was absent and `NEXT_PUBLIC_SITE_URL` differed.
   - *Fix*: Added safe `new URL(request.url).host` fallback when the `host` header is missing.
4. **Consultant Deactivation Skipped Future Booking Conflict Tasks (P1)**:
   - *Root Cause*: `updateConsultantOperationalStatusByAdmin` in `src/services/admin/consultant-governance-service.ts` called `transitionConsultantOperationalStatus({ isActive: false })` **before** `listCalendarWindowData(...)`. Because `listCalendarWindowData` filters out `isActive === false` consultants, `flaggedFutureBookingsCount` returned `0` and failed to create `CONSULTANT_DEACTIVATION_WITH_BOOKINGS` conflict tasks.
   - *Fix*: Collected future affected allocations before transitioning `isActive = false`, then persisted `createConflictTask`.
5. **Embedding Job Retry Rejected When `leasedByWorkerId` Was `null` (P1)**:
   - *Root Cause*: `retryEmbeddingJobForAdmin` passes `workerId: target.leasedByWorkerId ?? 'admin-retry'` to reset a `FAILED` job to `PENDING`, while both PostgreSQL (`src/database/repositories/knowledge-repositories.ts`) and test (`tests/fixtures/knowledge-fixtures.ts`) `updateEmbeddingJobOutcome` implementations required `leasedByWorkerId === input.workerId`.
   - *Fix*: Allowed `'admin-retry'` transition to `'PENDING'` when `leasedByWorkerId IS NULL` and status is `'FAILED'` or `'RETRY_SCHEDULED'`.
6. **Knowledge Eligibility False Positives & Unverified Source Extraction (P1)**:
   - *Root Cause*: `evaluateKnowledgeSourceEligibility` in `src/services/knowledge/knowledge-eligibility-policy.ts` used substring `.includes()` on concatenated identifiers, blocking public guides (`guide:patient_first_visit`, `guide:insurance_and_billing`, and FAQs pointing to `/patient-guide`). Meanwhile `extractApprovedHospitalSourcesFromUow` in `src/services/knowledge/knowledge-ingestion-service.ts` passed `pending_review` items into extraction instead of skipping them pre-ingestion.
   - *Fix*: Tightened prohibited prefix matching to identifier/path prefix boundaries while explicitly permitting public `/patient-guide` and approved guide records, and filtered `pending_review` facts/facilities/FAQs during extraction (`33/33` extracted sources now ingest with `0` excluded).
7. **Deterministic Fact Short-Circuit Masked Active Contact Conflicts (P1)**:
   - *Root Cause*: `tryDeterministicHospitalResolution` in `src/services/knowledge/hybrid-retrieval-service.ts` returned early before running conflict detection, and top-12 unfiltered keyword retrieval could displace conflicting baseline `contact_information` chunks.
   - *Fix*: Checked `detectConflictsAcrossCandidates` inside `tryDeterministicHospitalResolution` and augmented conflict checks with `contact_information` / `hospital_fact` / `opd_schedule_policy` candidates, surfacing `CONFLICTING_INFORMATION`.
8. **Consultant Publish `isActive` Flag, Draft-v2 Live CMS Preservation, & RBAC Matrix Alignment (P1)**:
   - *Fix*: Set `isActive: true` on `'published'` transition in `src/database/repositories/consultant-governance-repositories.ts` and `tests/fixtures/consultant-governance-fixtures.ts`; allowed `readPublicCmsPageFromUow` in `src/services/admin/public-cms-live-service.ts` to keep serving already-approved `publishedBlocks` while v2 edits are in draft; aligned `MEDICAL_REVIEWER` (`specialities.read`) and `CONTENT_MANAGER` (`consultants.write`, `specialities.read`, `specialities.write`) in `src/domain/admin/rbac.ts`; aligned `requireAnyStaffPermission` wording in `src/services/admin/staff-authorisation-service.ts`.

### Medium / Safety / UI Fixes (P2)
- **Conversation Privacy & Prompt Injection Ordering**: Prioritized `detectPromptInjectionSignals` before `containsSecretOrInternalToken` in `src/services/assistant/conversation-privacy-guard.ts` and `src/lib/security/knowledge-privacy-guard.ts` so injection attempts requesting `GEMINI_API_KEY`/`DATABASE_URL` classify as `INJECTION_BLOCKED` rather than leaking into generic privacy buckets.
- **Unconfirmed Surgical Pricing Guard**: Added abstention guard in `src/services/assistant/conversation-orchestrator.ts` for unconfirmed surgical modalities/package fees not present in approved evidence.
- **Human Assistance Intent Matching**: Expanded `HUMAN_ASSISTANCE` regex in `src/services/assistant/language-and-intent-service.ts` to match `"connect [me] to [a] human|receptionist|..."`.
- **Assistant `aria-live` Sanitization & Chatbot Slot Mount**: Applied `sanitizeAssistantRenderText` in `src/components/chatbot/assistant-message-list.tsx` (`aria-live` region); wrapped `LazyEliteCareAssistant` in `<div data-slot="elite-care-assistant">` inside `src/components/chatbot/chatbot-integration-slot.tsx` when enabled.
- **Portrait Monogram Parenthetical Handling**: Stripped parenthetical suffixes before extracting initials in `src/components/doctors/consultant-portrait.tsx` (`extractConsultantInitials`).
- **Appointment Creation Clock Precision**: Added optional `createdAt?: Date` parameter to `AppointmentsRepository.create` (`src/repositories/interfaces.ts`, `src/database/repositories/appointment-operation-repositories.ts`, `src/services/appointments/create-appointment-request-service.ts`) so duplicate-submission checks use injected clocks cleanly.

---

## 3. Test Infrastructure & Stale Expectation Alignment

- **`vitest` `server-only` Setup (`tests/vitest.setup.ts`, `vitest.config.ts`)**: Added `vi.mock('server-only', () => ({}))` in shared test setup to unblock `13` previously unloadable Server Component / server-module test suites.
- **Test Fixture Transaction State Sync & Signed Vectors**:
  - Updated `createInMemoryAppointmentUnitOfWork` in `tests/fixtures/appointment-fixtures.ts` to mutate `committedState` properties in place upon commit so callers holding `{ state }` observe committed writes while rolled-back transactions still discard staged clones.
  - Updated `DeterministicTestEmbeddingProvider` in `src/services/knowledge/embedding-provider.ts` to use signed feature hashing so 128-dim unrelated out-of-scope vectors avoid artificial positive cosine collisions (`abstentionAndPrivacyAccuracy = 1.0`).
- **Aligned Unit Tests with Prompts 23–26 Actual Contracts**:
  - Updated synchronous RSC page renders to `await ...Page(...)` and HTML-entity unescaping (`&#x27;`, `&amp;`) in `renderPage` test helpers; stubbed `NEXT_PUBLIC_APP_ENV='production'` cleanly (deleting previously-`undefined` env vars properly instead of assigning `"undefined"`) for SEO/sitemap tests; updated prompt-23/24 copy, route flags (`navigation.test.ts`), identifier-safe test passwords, privacy version `'v1.0-approved'`, case-insensitive React 19 `autoComplete`/`inputMode` assertions, `TRUSTED_PROXY_PLATFORM='cloudflare'` for rate-limit IP header tests, and comment-safe `localStorage`/`sessionStorage` static checks.

---

## 4. Release Gate Summary

| Gate Category | Status | Details & Remaining Blockers |
| :--- | :--- | :--- |
| TypeScript (`npx tsc --noEmit`) | **PASS** | `0` errors after final edits. |
| ESLint (`npm run lint`) | **PASS** | `0` errors (`4` `@next/next/no-img-element` warnings in test `next/image` mocks). |
| Next.js Production Build (`npm run build`) | **PASS** | Compiled cleanly; `43/43` static pages generated; First Load JS `103 kB`. |
| Unit Test Suite (`tests/unit`) | **PASS (In-Memory)** | `56/56` files, `263/263` tests passing using in-memory repositories/test doubles (`Disabled*` / `DeterministicTest*` providers). |
| Local Server Smoke Check (`next start`) | **PASS** | Booted cleanly on `127.0.0.1:3099`; verified HTTP 200 across public SSR routes, `/api/health`, `/api/v1/appointments/configuration`, and fail-closed `403`/`503` + `no-store` headers on admin endpoints. |
| Live PostgreSQL & `pgvector` Integration (`tests/integration`) | **BLOCKED** | `postgres-appointment-db.test.ts` skipped (`TEST_DATABASE_URL` / `DATABASE_URL` unset; local PostgreSQL 18.1 lacks `pgvector` extension binaries and `scram-sha-256` dev credentials are unconfigured; Docker daemon stopped). |
| Cloudflare Workers / OpenNext Build | **NOT CONFIGURED** | `@opennextjs/cloudflare` package and `open-next.config.ts` are not present; only `next build` (Node server output) was executed. |
| Browser E2E Runner (Playwright / Cypress) | **NOT EXECUTED** | No E2E test runner or browser E2E suite exists in `package.json` / `tests/`. |
| Live External Providers & Governance Approvals | **NOT CONFIGURED / PENDING** | `ENABLE_EXTERNAL_AI=false`, `COMMUNICATIONS_ENABLED=false`, `N8N_AUTOMATION_ENABLED=false`; hospital photography (`26` slots), verified doctor profiles, approved legal documents, and Telugu clinical/tagline approvals remain pending management sign-off. |
