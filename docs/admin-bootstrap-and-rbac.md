# Elite Hospital Administration, RBAC & Initial Bootstrap Guide

## 1. Security Separation
- **Staff Boundary (`/admin/*`, `/api/v1/admin/*`)** uses opaque SHA-256 hashed server sessions stored in `staff_sessions` (`eh_staff_session` HTTP-only cookie, `SameSite=Lax`, `Path=/`, `Secure` in production).
- **Patient Tracking Boundary (`/appointments/status`, `/api/v1/appointments/*`)** uses independent appointment-scoped sessions (`eh_patient_session`, `Path=/api/v1/appointments`) and never grants access to internal staff routes.

## 2. Initial Super Administrator Bootstrap (Reserved for Prompts 26–30)
No default administrator accounts, default passwords, or public staff registration endpoints exist in source code or SQL migrations.

To provision the first `SUPER_ADMIN` after PostgreSQL migrations `0000`–`0003` are applied:
1. Configure strong server secrets:
   - `AUTH_SECRET` (>= 32 random chars)
   - `STAFF_MFA_ENCRYPTION_KEY` (>= 32 random chars for AES-256-GCM TOTP secret encryption)
   - `ADMIN_BOOTSTRAP_TOKEN` (>= 32 random chars single-use provisioning token)
   - `ENABLE_INITIAL_ADMIN_BOOTSTRAP=true` (temporarily for deployment provisioning)
2. Call `POST /api/v1/admin/auth/bootstrap` with the deployment bootstrap token, full name, approved work email, and >=12-character strong passphrase.
3. The handler executes inside a transaction protected by `system_bootstrap_locks` (`initial_super_admin`), creates the account with `mfaRequired: true`, and immediately requires TOTP enrolment (`POST /api/v1/admin/auth/mfa/enrol` + `/mfa/activate`) and recovery-code storage before full `AAL2` access is minted.
4. Set `ENABLE_INITIAL_ADMIN_BOOTSTRAP=false` and unset `ADMIN_BOOTSTRAP_TOKEN` immediately after bootstrap completes. Any subsequent call is blocked both at config level and in PostgreSQL (`system_bootstrap_locks`).

## 3. Proposed Operational Roles & Clinical/Legal Approval Separation
Six proposed operational roles are modeled (`SUPER_ADMIN`, `HOSPITAL_ADMIN`, `RECEPTIONIST`, `CONSULTANT`, `CONTENT_MANAGER`, `AUDITOR`).
- `medical_content.review`, `legal_content.review`, and `legal_content.publish` are **never automatically assigned** merely because an account is a `CONSULTANT`, `HOSPITAL_ADMIN`, or `SUPER_ADMIN`.
- All role definitions remain marked provisional until approved by Elite Hospital Tirupati management.

## 4. Proposed Session Defaults
- Idle timeout: `30 minutes` (`STAFF_SESSION_IDLE_MINUTES`)
- Absolute session limit: `8 hours` (`STAFF_SESSION_ABSOLUTE_HOURS`)
- Recent interactive re-authentication window: `10 minutes` (`STAFF_RECENT_AUTH_MINUTES`)
- Maximum concurrent sessions per account: `5` (`STAFF_MAX_CONCURRENT_SESSIONS`)
