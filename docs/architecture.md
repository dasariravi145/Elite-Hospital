# Project Architecture — Elite Hospital, Tirupati

## Stack Overview
- **Framework**: Next.js (App Router) with React 19 and strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`).
- **Styling**: Tailwind CSS + CSS custom properties (`src/styles/tokens.css`, `src/styles/globals.css`).
- **Validation & Forms**: Zod (`src/validation/*`) + React Hook Form (`@hookform/resolvers`).
- **Database**: PostgreSQL + Drizzle ORM + `pgvector` extension (`src/database/schema.ts`).
- **Authentication**: Auth.js-compatible signed JWT session cookie + RBAC permissions (`src/server/auth/*`).
- **Edge/Deployment Planning**: Designed with Web Crypto (`crypto.subtle`) and Fetch APIs for compatibility with Node.js and Cloudflare Workers via OpenNext (`wrangler.jsonc`).

## Layout & Route Boundaries
- **Public Boundary (`src/app/(public)/layout.tsx`)**: Public header with 24-hour emergency contact strip, bilingual switcher (`EN` / `తెలుగు`), editorial footer, and `Hospital` / `MedicalOrganization` JSON-LD excluding unverified claims.
- **Administrative Boundary (`src/app/admin/layout.tsx`)**: Enforces `noindex, nofollow, nocache` robots policies and server-side staff session verification (`getServerStaffSession`) before rendering operational workflows.
- **Route Registry (`src/config/routes.ts`)**: Defines all 26 planned public and administrative paths, metadata builders, and indexability constraints.

## Rendering Strategy
- Prefer React Server Components for layout shells, structured data, database access, and authentication checks.
- Isolate Client Components (`'use client'`) strictly to language switching, mobile drawer navigation, form controls, modals, toasts, and restrained Motion animations.
