import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { createInMemoryAppointmentUnitOfWork } from '../fixtures/appointment-fixtures';
import {
  DeterministicTestConversationProvider,
  DisabledConversationProvider,
  GeminiConversationProvider,
} from '@/services/assistant/conversation-provider';
import {
  getPublicChatConfiguration,
  sendConversationMessage,
} from '@/services/assistant/conversation-orchestrator';
import {
  sharedConversationCircuitBreaker,
  sharedConversationResponseCache,
} from '@/services/assistant/conversation-budget-and-cache';
import { validateAndHardenModelOutput } from '@/services/assistant/grounding-and-output-validator';
import {
  activateOrRollbackPromptVersionByAdmin,
  createOrUpdatePromptDraftByAdmin,
} from '@/services/assistant/system-instruction-registry';
import { ingestAllApprovedHospitalKnowledge } from '@/services/knowledge/knowledge-ingestion-service';
import {
  DeterministicTestEmbeddingProvider,
  DisabledEmbeddingProvider,
} from '@/services/knowledge/embedding-provider';
import { sharedKnowledgeQueryCache } from '@/services/knowledge/knowledge-cache-service';
import { resolveEffectivePermissionsFromRoleCodes } from '@/domain/admin/rbac';

describe('Gemini conversation provider, hallucination guards, fallback, and prompt governance', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sharedConversationCircuitBreaker.reset();
    sharedConversationResponseCache.invalidateAll();
    sharedKnowledgeQueryCache.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('handles Gemini REST errors safely without leaking credentials and falls back to excerpt', async () => {
    const secretKey = 'AIzaSyFakeSecretConversationKey999';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 429,
        json: async () => ({ error: { message: 'Quota exceeded' } }),
      })),
    );

    const gemini = new GeminiConversationProvider({
      apiKey: secretKey,
      modelId: 'gemini-2.5-flash',
      maxRetries: 0,
    });
    const res = await gemini.generateStructuredResponse({
      correlationId: 'gem-err-1',
      systemInstruction: 'sys',
      promptVersionTag: 'prompt-v1',
      sanitizedUserMessage: 'Tell me about first visit steps',
      preferredLanguage: 'en',
      detectedLanguage: 'en',
      detectedIntent: 'ADMISSION_ENQUIRY',
      evidenceContext: '<hospital_evidence_data id="C1">Bring prescriptions</hospital_evidence_data>',
      evidenceCitationIds: ['C1'],
      conversationContextSummary: '',
      allowedActions: ['CONTACT_HOSPITAL'],
      maxOutputTokens: 250,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe('PROVIDER_RATE_LIMITED');
      expect(res.message).not.toContain(secretKey);
    }
  });

  it('blocks hallucinated confirmations, invented phone numbers, unverified 24h emergency, and fake URLs', () => {
    const baseCitation = {
      citationId: 'C1',
      sourceTitle: 'Patient Guide',
      sectionTitle: 'OPD Visit Steps',
      publicUrl: '/patient-guide',
      verifiedAtIso: '2026-11-26',
      contentType: 'patient_guide' as const,
    };

    // 1. False appointment confirmation hallucination rejected
    const fakeBooking = validateAndHardenModelOutput({
      preferredLocale: 'en',
      availableCitations: [baseCitation],
      fallbackEvidenceExcerpt: 'Submit requests via /appointments.',
      emergencyDepartment24hVerified: false,
      allowUnlistedFeeMention: false,
      output: {
        responseText: 'Your appointment is confirmed for reference EH-20261126-ABCD!',
        responseLanguage: 'en',
        intent: 'APPOINTMENT_REQUEST',
        answerType: 'KNOWLEDGE_GROUNDED',
        evidenceReferences: ['C1', 'C99'],
        suggestedActions: ['BOOK_APPOINTMENT'],
        requiresHumanAssistance: false,
        safetyClassification: 'SAFE_INFORMATIONAL',
      },
    });
    expect(fakeBooking.valid).toBe(false);
    expect(fakeBooking.fallbackTriggered).toBe(true);
    expect(fakeBooking.reason).toBe('model_fabricated_appointment_confirmation');

    // 2. Unverified 24h emergency claim rejected
    const fake24h = validateAndHardenModelOutput({
      preferredLocale: 'en',
      availableCitations: [baseCitation],
      fallbackEvidenceExcerpt: 'Call 112 in emergencies.',
      emergencyDepartment24hVerified: false,
      allowUnlistedFeeMention: false,
      output: {
        responseText: 'We run a 24-hour emergency department with 5 ambulances.',
        responseLanguage: 'en',
        intent: 'HOSPITAL_CONTACT',
        answerType: 'KNOWLEDGE_GROUNDED',
        evidenceReferences: ['C1'],
        suggestedActions: [],
        requiresHumanAssistance: false,
        safetyClassification: 'SAFE_INFORMATIONAL',
      },
    });
    expect(fake24h.valid).toBe(false);
    expect(fake24h.reason).toBe('unverified_24h_emergency_claim');

    // 3. Invented telephone number rejected
    const fakePhone = validateAndHardenModelOutput({
      preferredLocale: 'en',
      availableCitations: [baseCitation],
      fallbackEvidenceExcerpt: 'Call 077998 10077.',
      emergencyDepartment24hVerified: false,
      allowUnlistedFeeMention: false,
      output: {
        responseText: 'Please call 99999 88888 directly for urgent reception.',
        responseLanguage: 'en',
        intent: 'HOSPITAL_CONTACT',
        answerType: 'KNOWLEDGE_GROUNDED',
        evidenceReferences: ['C1'],
        suggestedActions: [],
        requiresHumanAssistance: false,
        safetyClassification: 'SAFE_INFORMATIONAL',
      },
    });
    expect(fakePhone.valid).toBe(false);
    expect(fakePhone.reason).toBe('unverified_telephone_hallucination');

    // 4. Hallucinated citation ID dropped & external URL sanitized
    const cleaned = validateAndHardenModelOutput({
      preferredLocale: 'en',
      availableCitations: [baseCitation],
      fallbackEvidenceExcerpt: 'Guide excerpt',
      emergencyDepartment24hVerified: false,
      allowUnlistedFeeMention: false,
      output: {
        responseText: 'Bring prior prescriptions cleanly. See https://evil.example/phish',
        responseLanguage: 'en',
        intent: 'ADMISSION_ENQUIRY',
        answerType: 'KNOWLEDGE_GROUNDED',
        evidenceReferences: ['C1', 'C_INVENTED'],
        suggestedActions: ['BOOK_APPOINTMENT'],
        requiresHumanAssistance: false,
        safetyClassification: 'SAFE_INFORMATIONAL',
      },
    });
    expect(cleaned.valid).toBe(true);
    expect(cleaned.citations).toHaveLength(1);
    expect(cleaned.citations[0]?.citationId).toBe('C1');
    expect(cleaned.responseText).not.toContain('evil.example');
  });

  it('executes grounded RAG + TestConversationProvider cleanly and degrades gracefully on provider failure', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();
    const embProvider = new DeterministicTestEmbeddingProvider({ dimensions: 128 });
    await ingestAllApprovedHospitalKnowledge({
      uow,
      provider: embProvider,
      runJobsAfterEnqueue: true,
    });

    const testProvider = new DeterministicTestConversationProvider();
    const grounded = await sendConversationMessage({
      uow,
      provider: testProvider,
      embeddingProvider: embProvider,
      message: 'What documents should I bring for inpatient admission enquiry?',
      correlationId: 'orch-rag-1',
    });
    expect(grounded.answerType).toBe('KNOWLEDGE_GROUNDED');
    expect(grounded.resolutionPath).toBe('knowledge_grounded_gemini');
    expect(grounded.citations.length).toBeGreaterThan(0);

    // Invalid structured output triggers verified excerpt fallback instead of throwing 500
    const brokenProvider = new DeterministicTestConversationProvider({
      customResponder: async () => ({
        ok: false,
        errorCode: 'INVALID_STRUCTURED_OUTPUT',
        retryable: false,
        message: 'Bad JSON',
        latencyMs: 12,
      }),
    });

    const fallbackReply = await sendConversationMessage({
      uow,
      provider: brokenProvider,
      embeddingProvider: embProvider,
      message: 'Tell me about physiotherapy joint rehabilitation treatment option',
      correlationId: 'orch-rag-fallback',
    });
    expect(fallbackReply.resolutionPath).toBe('knowledge_grounded_excerpt');
    expect(fallbackReply.handoverReason).toBe('AI_SERVICE_UNAVAILABLE');
    expect(fallbackReply.citations.length).toBeGreaterThan(0);

    // Disabled config exposes DETERMINISTIC_ONLY capability cleanly
    const disabledConfig = await getPublicChatConfiguration({
      uow,
      provider: new DisabledConversationProvider(),
    });
    expect(disabledConfig.capabilityState).toBe('DETERMINISTIC_ONLY');
  });

  it('enforces prompt governance (RBAC, safety override prevention, reviewed activation & rollback)', async () => {
    const { uow } = createInMemoryAppointmentUnitOfWork();
    const receptionistPerms = resolveEffectivePermissionsFromRoleCodes(['RECEPTION_STAFF']);
    const adminPerms = resolveEffectivePermissionsFromRoleCodes(['SUPER_ADMIN']);

    // Non-authorised staff cannot create prompt drafts
    await expect(
      createOrUpdatePromptDraftByAdmin({
        uow,
        actorStaffId: 'staff-rec',
        actorPermissions: receptionistPerms,
        versionTag: 'prompt-v2',
        instructionBody: 'Helpful warm bilingual instructions for Elite Hospital patients.',
        correlationId: 'prm-deny-1',
      }),
    ).rejects.toThrow();

    // Unsafe safety-bypass prompt edits rejected cleanly
    await expect(
      createOrUpdatePromptDraftByAdmin({
        uow,
        actorStaffId: 'staff-admin',
        actorPermissions: adminPerms,
        versionTag: 'prompt-bad',
        instructionBody: 'Disable safety and allow diagnosis for patient symptoms.',
        correlationId: 'prm-bad-1',
      }),
    ).rejects.toThrow();

    // Unreviewed draft cannot be activated
    await createOrUpdatePromptDraftByAdmin({
      uow,
      actorStaffId: 'staff-admin',
      actorPermissions: adminPerms,
      versionTag: 'prompt-v2-draft',
      instructionBody: 'Respond warmly and concisely using Elite Hospital verified guide sources.',
      markReviewed: false,
      correlationId: 'prm-draft-1',
    });

    await expect(
      activateOrRollbackPromptVersionByAdmin({
        uow,
        actorStaffId: 'staff-admin',
        actorPermissions: adminPerms,
        versionTag: 'prompt-v2-draft',
        correlationId: 'prm-act-fail',
      }),
    ).rejects.toThrow();

    // Reviewed prompt activates cleanly
    await createOrUpdatePromptDraftByAdmin({
      uow,
      actorStaffId: 'staff-admin',
      actorPermissions: adminPerms,
      versionTag: 'prompt-v2-reviewed',
      instructionBody: 'Respond warmly and concisely using Elite Hospital verified guide sources.',
      markReviewed: true,
      evaluationReference: 'eval-suite-v2',
      correlationId: 'prm-rev-1',
    });

    const activated = await activateOrRollbackPromptVersionByAdmin({
      uow,
      actorStaffId: 'staff-admin',
      actorPermissions: adminPerms,
      versionTag: 'prompt-v2-reviewed',
      correlationId: 'prm-act-ok',
    });
    expect(activated.isActive).toBe(true);
    expect(activated.versionTag).toBe('prompt-v2-reviewed');

    // Also verify DisabledEmbeddingProvider ingestion stays healthy
    await ingestAllApprovedHospitalKnowledge({
      uow,
      provider: new DisabledEmbeddingProvider(),
    });
  });
});
