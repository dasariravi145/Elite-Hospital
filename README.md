# Elite Hospital, Tirupati — Digital Healthcare Platform

**Tagline:** Caring Hands. Curing Hearts.  
**Location:** Plot No. 10-14-576/6, Reddy and Reddy's Colony, Tirupati, Andhra Pradesh – 517501, India. (`JCPC+HM Tirupati, Andhra Pradesh`)  
**Reception & Emergency Contact:** `077998 10077` / `+91 7799810077`

## Phase 01 Foundation Scope
This repository contains the architectural, design-system, domain, database, privacy, SEO, and documentation foundation for Elite Hospital, Tirupati:
- **Design System ("Elite Signature Care")**: Warm Ivory (`#F7F5EF`), Signature Emerald (`#103D39`), Deep Medical Navy (`#102A32`), Champagne Gold (`#C49A62`), Soft Sage (`#E3EFE9`), Clinical White (`#FFFFFF`), and Emergency Red (`#B42318`), paired with `Manrope`, `DM Sans`, `Playfair Display`, and `Noto Sans Telugu`.
- **Central Hospital Registry**: Typed configuration (`src/config/hospital.ts`), 8 listed specialities, 8 listed procedures, 2 listed services, and a 16-category media asset registry (`src/content/images.ts`) tracking `verificationStatus`, `sourceReference`, and `lastVerifiedAt`. All supplied details remain marked `provisional` until confirmed by hospital management.
- **Appointment & Database Architecture**: Drizzle ORM + PostgreSQL + `pgvector` schema (`src/database/schema.ts`) including database-level partial unique active-slot protection against double bookings and Zod schemas rejecting Aadhaar identifiers in initial requests.
- **Security & Privacy Foundations**: Auth.js-compatible signed session/RBAC boundaries, CSP and security headers, `noindex` isolation for `/admin` and `/appointments/status`, audit redaction, and HMAC-SHA256 webhook verification.
- **External Integrations (Inactive in Phase 01)**: Server-only provider abstractions for Gemini AI, n8n workflows, Meta WhatsApp Cloud API, Resend email, and Cloudflare R2 storage.

## Documentation
- [Architecture](docs/architecture.md)
- [Design System](docs/design-system.md)
- [Repository Conventions](docs/repository-conventions.md)
- [Hospital Verification](docs/hospital-verification.md)
- [Privacy & Security](docs/privacy-and-security.md)
- [AI Safety](docs/ai-safety.md)
- [Integrations](docs/integrations.md)
- [Image Licensing & Consent](docs/image-licensing-and-consent.md)
- [Validation Checklist](docs/validation-checklist.md)

## Verification Status
Per Prompt 01 policy, no package installation, build, test run, migration, or runtime check has been executed yet. Runtime and dependency verification are deferred to Prompts 26–30.
# Elite-Hospital
