# Image Licensing, Consent & Fallback Policy

## Central Image Asset Registry (`src/content/images.ts`)
Every visual slot across all 16 hospital photography categories tracks:
- Unique identifier and intended display location
- Explicit width and height dimensions (preventing layout shift)
- Ownership and licence description
- Verification status (`missing_asset` | `pending_review` | `verified`)
- Subject consent status (`not_applicable` | `pending_consent` | `signed_consent`)

## Strict Authenticity Rules
1. Never use photographs of other hospitals or generic stock clinical images to represent Elite Hospital, Tirupati.
2. Never publish consultant portraits or patient photographs without documented consent (`consentStatus: 'signed_consent'`) and management verification (`verificationStatus: 'verified'`).
3. `HospitalImage` (`src/components/shared/hospital-image.tsx`) automatically renders a clean Warm Ivory / Soft Sage architectural fallback surface whenever an asset has `src === null` or is unverified, and serves AVIF/WebP via `next/image` once verified.
