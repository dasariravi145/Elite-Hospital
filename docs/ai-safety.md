# AI Safety Architecture — Elite Care Assistant

## 1. Clinical & Scope Boundaries
Elite Care Assistant is a bilingual (English and Telugu) hospital information assistant strictly scoped to approved **Elite Hospital, Tirupati, Andhra Pradesh, India** records.

The assistant **must never**:
- Diagnose medical conditions or suggest likely illnesses
- Prescribe medicines, dosages, or treatment regimens
- Interpret laboratory, radiology, or diagnostic reports
- Guarantee treatment outcomes or surgical results
- Fabricate appointment confirmations, 24-hour emergency casualty claims (`unless hospital_settings.emergencyDepartment24hVerified === true`), unverified telephone numbers, or unapproved pricing

## 2. Defence-in-Depth Pipeline (`src/services/assistant/`)
1. **Emergency & Medical Boundary Engine First (`emergency-safety-engine.ts`)**: English and Telugu urgent symptom keywords bypass RAG/Gemini immediately and surface Elite Hospital Tirupati's telephone (`077998 10077`) and India's national emergency service (`112`). Clinical diagnosis, dosing, and report-interpretation prompts deterministically return a respectful boundary refusal and human reception handover.
2. **Privacy & Prompt-Injection Guard (`conversation-privacy-guard.ts`)**: Rejects prompts containing mobile numbers, emails, 12-digit numeric identifiers, secrets, diagnostic report pastes, or prompt-injection override attempts before any external LLM request.
3. **Zero-LLM Deterministic Resolution (`deterministic-answer-service.ts`, `operational-tool-registry.ts`)**: Out-of-scope requests, hospital address/OPD hours, listed specialities, and approved consultant directory lookups resolve deterministically from PostgreSQL/registry facts without invoking Gemini.
4. **Approved-Only RAG Retrieval (`hybrid-retrieval-service.ts`, `knowledge-eligibility-policy.ts`)**: Hybrid pgvector + full-text retrieval queries only `PUBLISHED`, `knowledgeEligible = true`, non-expired revisions (`isActiveForRetrieval = true`). Drafts, unverified facts, staff notes, patient records, and credentials are never indexed.
5. **Post-Generation Output Hardening (`grounding-and-output-validator.ts`)**: Strips untrusted HTML/executable scripts and arbitrary external URLs, re-checks clinical boundaries, blocks fabricated confirmations or unverified 24h emergency/phone/fee claims, drops hallucinated citation IDs, and constrains suggested UI actions strictly to `ALLOWED_SUGGESTED_ACTIONS`.
6. **Budget, Timeout & Circuit Breaker Controls**: Bounded context/output tokens, `AbortController` timeouts, per-session/daily request quotas, monthly INR cost thresholds (marking `0` unit rates transparently as unavailable pricing), circuit-breaker fallback to deterministic excerpts, and zero conversation transcript persistence of patient PII in `conversation_sessions`.

## 3. Fail-Closed Defaults
`ENABLE_EXTERNAL_AI=false`, `AI_CHAT_ENABLED=false`, and `AI_EMBEDDING_ENABLED=false` remain disabled by default until verified hospital content, PostgreSQL + `pgvector`, pricing rates, and management sign-off are explicitly configured.

