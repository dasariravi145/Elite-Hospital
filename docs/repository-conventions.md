# Repository Conventions

## Directory Boundaries
- `src/app/` — App Router entrypoints, layouts, error boundaries, loading skeletons, robots, sitemap, and manifest.
- `src/components/ui/` — Reusable foundational primitives (`Button`, `Input`, `Select`, `DateSelect`, `Modal`, `Breadcrumbs`, `Toast`, `LanguageSwitcher`, states).
- `src/components/layout/` — Public and administrative layout wrappers (`PublicHeader`, `PublicFooter`, `AdminShell`).
- `src/components/shared/`, `medical/`, `appointments/`, `chatbot/`, `admin/` — Domain-aligned UI wrappers without duplicating logic.
- `src/config/` — Pure environment validation, central hospital registry, route registry, navigation, and security headers.
- `src/content/` — Bilingual structured registries for specialities, treatments/services, and the central image asset registry.
- `src/features/` — Deterministic lifecycle rules (appointment state transitions, chatbot intent & safety router).
- `src/server/` — Server-only modules (`import 'server-only'`) for Auth/RBAC, CSRF, rate limiting, audit logging, and HMAC webhook signing.
- `src/services/` — External provider and persistence abstractions (Appointments, Gemini, n8n, Meta WhatsApp, Resend, Cloudflare R2).
- `src/database/` — Drizzle PostgreSQL + pgvector schema and server-only pool client.
- `src/validation/` — Zod validation schemas enforcing Indian phone normalization and Aadhaar exclusion.
- `src/locales/` — English (`en.ts`) and Telugu (`te.ts`) human-written copy dictionaries.

## Coding Standards
- Never expose `src/server/*`, `src/database/*`, or `getServerEnv()` inside Client Components.
- Never hardcode secrets, fabricated clinical facts, or unverified image URLs.
- Keep all scheduling logic aligned to `Asia/Kolkata` and monetary helpers aligned to `INR`.
