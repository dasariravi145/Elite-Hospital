# Database & Appointment Operations Architecture — Elite Hospital, Tirupati

## 1. Modular Monolith Overview
The persistence layer uses **PostgreSQL + Drizzle ORM + Drizzle Kit** inside a single modular server-only boundary (`src/database/`, `src/repositories/`, `src/domain/appointments/`, `src/services/`). Database access never executes on the client and never runs during static Next.js build rendering.

### Runtime & Connection Compatibility
- **Standard Node.js (`src/database/adapters/node-pg-adapter.ts`)**: Lazy singleton `pg.Pool` configured with `connectionTimeoutMillis`, `statement_timeout`, and SSL in production when connecting over external networks.
- **Cloudflare Workers + Hyperdrive (`src/database/adapters/hyperdrive-adapter.ts`)**: Request-scoped adapter accepting a Hyperdrive binding's connection string (`max: 1`) closed immediately on request completion via `withRequestDatabase`, avoiding stale TCP pools across Worker isolates.
- **Credentials & Encryption**: Zero secrets are stored in code; only environment bindings validated in `src/config/env.ts` (`DATABASE_URL`, timeouts, optional `FIELD_ENCRYPTION_KEY_ID`) are read server-side. Encryption at rest is treated as infrastructure-dependent until verified during Prompts 26–30.

## 2. Normalized Entity Relationships

```mermaid
erDiagram
    hospital_settings {
        uuid id PK
        varchar hospital_key UK
        varchar scheduling_timezone
        boolean appointment_requests_enabled
        boolean online_consultation_enabled
    }

    specialities ||--o{ consultants : "primary_speciality"
    specialities ||--o{ consultant_specialities : "links"
    consultants ||--o{ consultant_specialities : "serves"
    consultants ||--o{ consultant_qualifications : "holds"
    treatments ||--o{ treatment_specialities : "belongs_to"
    specialities ||--o{ treatment_specialities : "groups"
    consultants ||--o{ consultant_treatments : "performs"
    treatments ||--o{ consultant_treatments : "performed_by"

    consultants ||--o{ consultant_schedules : "recurring_opd"
    consultants ||--o{ consultant_schedule_exceptions : "date_override"
    specialities ||--o{ hospital_closures : "optional_scope"

    patients ||--o{ appointments : "requests"
    patients ||--o| communication_preferences : "configures"
    patients ||--o{ privacy_acknowledgements : "acknowledges"
    legal_document_versions ||--o{ privacy_acknowledgements : "versioned_by"

    appointments ||--o{ appointment_status_history : "logs"
    appointments ||--o{ appointment_schedule_allocations : "allocates"
    consultants ||--o{ appointment_schedule_allocations : "holds_slot"
    appointments ||--o{ appointment_access_tokens : "authorises_status"
    appointments ||--o{ appointment_idempotency_keys : "deduplicates"

    privacy_acknowledgements ||--o{ enquiries : "authorises"
    enquiries ||--o{ enquiry_status_history : "logs"
```

## 3. Appointment Lifecycle & State Machine
Valid lifecycle states enforced in `src/domain/appointments/state-machine.ts`:
- `REQUESTED` → `UNDER_REVIEW`, `CONFIRMED`, `RESCHEDULE_PROPOSED`, `CANCELLED`, `DECLINED`, `EXPIRED`
- `UNDER_REVIEW` → `CONFIRMED`, `RESCHEDULE_PROPOSED`, `CANCELLED`, `DECLINED`, `EXPIRED`
- `RESCHEDULE_PROPOSED` → `CONFIRMED` *(requires patient acceptance or documented reception confirmation)*, `UNDER_REVIEW`, `CANCELLED`, `DECLINED`, `EXPIRED`
- `CONFIRMED` → `CHECKED_IN`, `RESCHEDULE_PROPOSED`, `CANCELLED`, `NO_SHOW`
- `CHECKED_IN` → `COMPLETED`
- Terminal states (`COMPLETED`, `CANCELLED`, `DECLINED`, `NO_SHOW`, `EXPIRED`) block all ordinary status transitions.
- Patient-requested `preferred_date` (`Asia/Kolkata`) and `preferred_session` are never overwritten when reception proposes or confirms alternative timings.

## 4. Schedule Precedence & Availability Rules
Evaluated deterministically in `src/domain/appointments/business-rules.ts` and `src/services/appointments/appointment-availability-service.ts`:
1. **Hospital Request Enablement**: `REQUESTS_DISABLED` if disabled in `hospital_settings`.
2. **Calendar / OPD Closures**: Sunday or approved matching entry in `hospital_closures` → `OPD_CLOSED`.
3. **No Consultant Selected**: Returns `CONFIRMATION_REQUIRED` for general department reception triage.
4. **Consultant Eligibility & Type Check**: Unpublished/unverified/ineligible consultants or unsupported consultation types return `CONSULTANT_NOT_ELIGIBLE`.
5. **Approved Date-Specific Exceptions (`consultant_schedule_exceptions`)**: `unavailable` / `leave` / `temporary_closure` override recurring rules cleanly (`CONSULTANT_UNAVAILABLE`); `modified_schedule` / `additional_approved_session` enforce optional replacement capacity (`CONFIRMATION_REQUIRED` or `APPROVED_SESSION_FULL`).
6. **Approved Recurring Schedules (`consultant_schedules`)**: Matched by `Asia/Kolkata` weekday, effective dates, session, and consultation type. Missing consultant schedules emit `SCHEDULE_UNKNOWN` cleanly (honouring `allowUnknownScheduleRequests`), never fabricating exact slots. Null `approved_capacity` stays unknown rather than unlimited.

## 5. Double-Booking, Concurrency & Idempotency Strategy
- **Request Isolation vs Capacity Allocation**: Submitting a request (`REQUESTED`) does not occupy capacity in `appointment_schedule_allocations`. Capacity is consumed only when reception creates an `ACTIVE` allocation during confirmation.
- **Exact-Slot Protection**: Database partial unique index `allocations_active_exact_slot_unique_idx` and PostgreSQL `btree_gist` range exclusion constraint `allocations_no_overlapping_exact_slot_excl` reject overlapping `ACTIVE` exact-slot intervals for the same consultant.
- **Session-Capacity Protection**: Confirmation transactions acquire a row-level lock (`SELECT ... FOR UPDATE`) on the consultant row (`lockConsultantForAllocation`) before counting active session allocations and inserting the allocation.
- **Optimistic Locking**: `appointments`, `patients`, `enquiries`, `hospital_settings`, `specialities`, `consultants`, and `appointment_schedule_allocations` enforce integer `version` equality checks (`CONCURRENT_MODIFICATION` on mismatch).
- **Idempotency Keys**: `appointment_idempotency_keys` uses unique `(operation_scope, idempotency_key)` + canonical SHA-256 request fingerprint (`IDEMPOTENCY_CONFLICT` if reused with materially changed fields).
- **Transactional Rollback & Bounded Retry**: `runInTransaction` automatically rolls back failures and retries SQLSTATE `40001`/`40P01` only when explicitly marked `isIdempotent: true`.

## 6. Privacy Boundaries, Status Tokens & Outbox
- **Minimal Patient Contacts (`patients`)**: Stores only full name, normalised E.164 phone, last 4 digits, optional email, preferred language, and optional representative info. Phone numbers are non-unique so family members sharing a phone number are never auto-merged or falsely flagged as duplicates. Aadhaar, PAN, diagnoses, prescriptions, and insurance policy numbers are excluded by schema and Zod rules.
- **Status Access Security**: `appointment_access_tokens` stores only SHA-256 token hashes (`token_hash`). Reference code lookup alone is rejected (`ACCESS_DENIED`).
- **DTO & Audit Separation**: `toPublicAppointmentDTO` strips patient IDs, phone numbers, emails, and internal reasons; `AuditEventRepository` applies `redactAuditMetadata` unconditionally.
- **Transactional Notification Outbox (`notification_outbox`)**: Outbox domain events (`AppointmentRequested`, `AppointmentConfirmed`, `AppointmentRescheduleProposed`, `AppointmentCancelled`, `AppointmentCompleted`, `EnquiryReceived`) commit inside the same database transaction with minimal non-PII payloads. External providers (n8n, WhatsApp, email) remain inactive until later phases.

## 7. Migrations & Recovery Guidance
- `drizzle/0000_elite_hospital_foundation.sql`: Baseline Prompt 01 schema.
- `drizzle/0001_appointment_operations_domain.sql`: Non-destructive evolution adding hospital settings, closures, relationships, patients, allocations, tokens, idempotency keys, enquiries, legal versions, privacy records, preferences, and audit events while mapping baseline appointment statuses cleanly without dropping data.
- **Forward-Fix & Recovery**: Production databases require full point-in-time snapshot backups before applying migrations; because additive schema evolution transforms columns conditionally, rollback of structural data migrations is not assumed automatic—prefer verified forward-fix migrations and snapshot restore drills during Prompts 26–30.

## 8. Unresolved Hospital Verification Prerequisites
- `ENABLE_APPOINTMENT_REQUESTS` (`hospital_settings.appointment_requests_enabled`) must stay `false` until hospital management verifies intake readiness.
- Approved production `privacy-policy` version must be signed off and published in `legal_document_versions` before live personal data capture opens.
- Consultant rosters, qualifications, OPD schedules, approved session capacities, consultation fees, and verified retention durations remain pending management confirmation.
