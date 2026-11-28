# Elite Hospital, Tirupati — REST API v1 Internal Reference

All public and patient-facing endpoints operate under `/api/v1` (and `/api/health/live`) using strict Zod validation, bounded payload sizes (max 16 KB for mutations), PostgreSQL-backed distributed rate limiting, and `Asia/Kolkata` calendar interpretation.

## Endpoint Summary

| Method | Path | Access Level | Rate Limit Policy | Cache Policy |
|---|---|---|---|---|
| `GET` | `/api/v1/specialities` | Public | 60 req / 60s | `s-maxage=300` |
| `GET` | `/api/v1/consultants` | Public | 60 req / 60s | `s-maxage=120` |
| `GET` | `/api/v1/consultants/[slug]` | Public | 60 req / 60s | `s-maxage=120` |
| `GET` | `/api/v1/appointments/configuration` | Public | Unthrottled safe config | `no-store` |
| `GET` | `/api/v1/appointments/availability` | Public (non-PII query) | 30 req / 60s | `no-store` |
| `POST` | `/api/v1/appointments` | Public + Idempotency | 5 req / 600s | `no-store` |
| `POST` | `/api/v1/appointments/verification/request` | Public (anti-enum) | 5 req / 600s | `no-store` |
| `POST` | `/api/v1/appointments/verification/confirm` | Public OTP Check | 10 req / 300s | `no-store` |
| `POST` | `/api/v1/appointments/status` | Scoped Cookie Session | 15 req / 300s | `no-store` |
| `POST` | `/api/v1/appointments/cancellation-request` | Scoped Cookie Session + Idempotency | 6 req / 600s | `no-store` |
| `POST` | `/api/v1/appointments/reschedule-request` | Scoped Cookie Session + Idempotency | 6 req / 600s | `no-store` |
| `POST` | `/api/v1/appointments/reschedule-response` | Scoped Cookie Session + Idempotency | 6 req / 600s | `no-store` |
| `POST` | `/api/v1/enquiries` | Public + Idempotency | 5 req / 600s | `no-store` |
| `GET` | `/api/health/live` | Public Minimal Liveness | N/A | `no-store` |

## Response & Error Contracts
- **Success (`200` / `201`)**: `{ "success": true, "data": ..., "correlationId": "...", "pagination"?: { ... } }`
- **Error (`400`, `401`, `403`, `404`, `409`, `413`, `415`, `422`, `429`, `503`, `500`)**: `{ "success": false, "error": { "code": "...", "message": "...", "translationKey": "...", "fieldErrors"?: [...] }, "correlationId": "..." }`

## Synthetic Request / Response Examples
### `POST /api/v1/appointments` (Synthetic)
Headers: `Content-Type: application/json`, `Idempotency-Key: demo-key-1234567890abcdef`
```json
{
  "patientFullName": "Synthetic Patient",
  "patientPhone": "9848000001",
  "specialitySlug": "orthopaedics",
  "consultationType": "in_person",
  "preferredDate": "2026-11-30",
  "preferredSession": "MORNING",
  "preferredLanguage": "en",
  "privacyAcknowledged": true,
  "privacyPolicyVersionTag": "v1.0-approved"
}
```
Response (`201`):
```json
{
  "success": true,
  "data": {
    "appointment": {
      "referenceCode": "EH-20261130-ABCD2345",
      "status": "REQUESTED",
      "statusLabel": "Request Received",
      "specialitySlug": "orthopaedics",
      "specialityName": "Orthopaedics",
      "consultantDisplayName": null,
      "consultationType": "in_person",
      "preferredDate": "2026-11-30",
      "preferredSession": "MORNING",
      "confirmedStartAtIso": null,
      "confirmedEndAtIso": null,
      "patientFacingMessage": "Your appointment request has been received...",
      "createdAtIso": "2026-11-29T06:00:00.000Z"
    },
    "acknowledgement": "Your appointment request has been received. Elite Hospital will review your request and confirm consultation availability."
  },
  "correlationId": "00000000-0000-4000-8000-000000000001"
}
```

## Privacy Restrictions & Operational Prerequisites
- Prohibited input fields rejected server-side: Aadhaar, PAN, passport, diagnoses, clinical history, prescriptions, insurance policy numbers, payment details, and spoofable `status` / `confirmedStartAt`.
- Public mutations stay closed until PostgreSQL (`DATABASE_URL`), signed privacy policy (`legal_document_versions`), approved hospital flags (`ENABLE_APPOINTMENT_REQUESTS`), OTP secrets (`OTP_HMAC_SECRET`), and approved messaging adapters are provisioned.
- Refer to OpenAPI specification at [openapi-v1.yaml](docs/openapi-v1.yaml).
