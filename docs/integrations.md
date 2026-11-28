# External Integrations Architecture

All external integrations live strictly behind server-only interfaces (`src/services/*`) and remain disabled via environment feature flags (`false`) during Phase 01.

| Integration | Module | Purpose | Activation Flag |
| :--- | :--- | :--- | :--- |
| Gemini AI | `src/services/ai/gemini.provider.ts` | Bilingual RAG synthesis & 768-dim pgvector embeddings | `ENABLE_EXTERNAL_AI` |
| n8n Automation | `src/services/automation/n8n.client.ts` | Signed event orchestration & notification retries | `ENABLE_N8N_WEBHOOKS` |
| Meta WhatsApp Cloud API | `src/services/messaging/whatsapp.provider.ts` | Bilingual (`en` / `te`) appointment template alerts | `ENABLE_WHATSAPP_NOTIFICATIONS` |
| Resend | `src/services/messaging/email.provider.ts` | Transactional appointment & administrative emails | `ENABLE_EMAIL_NOTIFICATIONS` |
| Cloudflare R2 | `src/services/storage/r2.provider.ts` | Verified hospital media asset storage (`<= 8 MB`) | Configured via R2 credentials |

## Duplicate Notification Prevention
Every outbound notification or n8n event carries a deterministic `idempotencyKey` (`eventType:entityId:versionTag`) backed by a unique constraint in `notification_outbox`.
