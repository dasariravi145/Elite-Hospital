# Elite Hospital — Self-Hosted n8n Automation Setup & Privacy Governance

This directory contains the version-controlled, **inactive (`active: false`)** n8n workflow definitions for **Elite Hospital, Tirupati, Andhra Pradesh, India**.

> [!CAUTION]
> Every exported workflow in [`workflows/`](./workflows) intentionally starts with `"active": false`. Do NOT activate any workflow until PostgreSQL migration `0009`, HMAC signing secrets, and approved WhatsApp/Email/SMS credentials have been explicitly approved for deployment.

---

## 1. Architectural Trust Boundary

- **PostgreSQL (`notification_outbox`, `appointments`, `communication_*`) is the authoritative source of truth.**
- **n8n NEVER writes to PostgreSQL tables directly** and NEVER transitions appointment statuses (`CONFIRMED`, `CANCELLED`, `RESCHEDULED`).
- **Events pushed to n8n carry minimal references only** (`eventId`, `eventName`, `aggregateId`, `expectedAppointmentRevision`, `idempotencyKey`, `correlationId`, `languagePreference`). n8n calls back into authenticated Next.js endpoints (`/api/v1/internal/automation/*`), where the hospital application revalidates live database state, patient consent preferences, channel suppressions, approved EN/TE templates, and daily/monthly INR budgets before any outbound provider request occurs.
- **Verification OTPs (`AppointmentVerificationRequested`) NEVER pass through n8n or `notification_outbox`.** They dispatch directly server-to-provider via `NotificationProviderRegistry` and leave zero plaintext OTPs in queue tables or n8n logs.
- **Routine notifications NEVER invoke Gemini.** Messages render strictly from hospital-approved bilingual EN/TE templates.

---

## 2. Included Inactive Workflows

| File | Trigger | Responsibility |
| :--- | :--- | :--- |
| `01-hospital-event-ingress.json` | Signed `POST` webhook | Verifies `x-eh-signature` + timestamp/nonce window (`<= 300s`), rejects any OTP event, routes canonical hospital events to sub-workflows `02`, `04`, or `06`. |
| `02-appointment-notification.json` | Sub-workflow | Calls `/api/v1/internal/automation/execute-notification` with fresh HMAC headers for appointment request, confirmation, reschedule proposal, rescheduled, and cancellation/decline events. |
| `03-appointment-reminder-dispatch.json` | Schedule (15 min IST) | Calls `/api/v1/internal/automation/process-reminders` so approved `24h` (and optional `2h`) reminders revalidate `CONFIRMED` status & revision right before dispatch. |
| `04-enquiry-and-staff-notification.json` | Sub-workflow | Dispatches enquiry receipt acknowledgements (`HospitalEnquiryReceived`) and internal desk alerts (`HospitalEnquiryAssigned`, `ConsultantScheduleChanged`). |
| `05-provider-delivery-status.json` | Signed `POST` webhook | Normalizes relayed delivery callbacks and forwards them to `/api/v1/internal/automation/delivery-callback` for monotonic idempotent status updates and suppression handling. |
| `06-communication-failure-and-retry.json` | Sub-workflow + 5 min cron | Triggers `/api/v1/internal/automation/dispatch-outbox` for bounded outbox processing and escalates terminal `CommunicationDeliveryFailed` events to internal staff alerts. |

---

## 3. Required n8n Instance Environment Variables

Configure these via your host/Kubernetes secret manager (**never commit real values into Git or workflow JSONs**):

| Variable | Purpose |
| :--- | :--- |
| `ELITE_HOSPITAL_APP_URL` | Base HTTPS URL of the Elite Hospital Next.js / OpenNext deployment (e.g., `https://appointments.elitehospitaltirupati.example`). |
| `N8N_CALLBACK_SIGNING_SECRET` | High-entropy shared secret (`>= 32 chars`) matching Next.js `N8N_CALLBACK_SIGNING_SECRET` for HMAC-SHA256 `sha256=<hex>` verification. |
| `N8N_INTERNAL_CRON_SECRET` | Dedicated cron secret (`>= 32 chars`) matching Next.js `N8N_INTERNAL_CRON_SECRET` for scheduled endpoints. |
| `GENERIC_TIMEZONE` | Set to `Asia/Kolkata`. |
| `TZ` | Set to `Asia/Kolkata`. |

---

## 4. Mandatory Privacy & Execution-Data Retention Settings

Because healthcare notification flows coordinate patient appointment references, configure n8n execution pruning strictly to avoid retaining sensitive operational payloads:

```env
EXECUTIONS_DATA_SAVE_ON_ERROR=all
EXECUTIONS_DATA_SAVE_ON_SUCCESS=none
EXECUTIONS_DATA_SAVE_ON_PROGRESS=false
EXECUTIONS_DATA_SAVE_MANUAL_EXECUTIONS=false
EXECUTIONS_DATA_PRUNE=true
EXECUTIONS_DATA_MAX_AGE=24
EXECUTIONS_DATA_PRUNE_MAX_COUNT=1000
N8N_LOG_LEVEL=warn
```

And inside each workflow's settings (already configured in the exported JSONs):
- `"saveDataSuccessExecution": "none"`
- `"saveExecutionProgress": false`
- `"saveManualExecutions": false`
- `"saveDataErrorExecution": "all"` (pruned automatically within 24 hours).

---

## 5. Import & Verification Procedure

1. In n8n Admin (`Workflows -> Import from File`), import `02`, `04`, `06` first to obtain their local workflow IDs.
2. Open `01-hospital-event-ingress.json` and update `REPLACE_WITH_WORKFLOW_02_ID`, `REPLACE_WITH_WORKFLOW_04_ID`, and `REPLACE_WITH_WORKFLOW_06_ID` to match your imported sub-workflow IDs.
3. Import `03` and `05`.
4. Verify all 6 workflows remain **Inactive** during pre-production hardening.
5. Before enabling live traffic, confirm Next.js has `COMMUNICATIONS_ENABLED=true` and `N8N_AUTOMATION_ENABLED=true`, rotate `N8N_CALLBACK_SIGNING_SECRET` every 90 days cleanly across both n8n and Cloudflare/Next.js secrets, and verify health via the Admin Dashboard (`Automation & Notifications` controls in Prompt 22).
