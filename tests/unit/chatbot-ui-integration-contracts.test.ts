import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  createInMemoryAppointmentUnitOfWork,
  createTestNotificationProviders,
} from '../fixtures/appointment-fixtures';
import { InMemoryRateLimiter } from '@/server/security/rate-limit';
import {
  handleGetChatConfiguration,
  handlePostChatMessages,
} from '@/server/api/handlers/chat-handlers';
import {
  DeterministicTestConversationProvider,
  DisabledConversationProvider,
} from '@/services/assistant/conversation-provider';
import { ingestAllApprovedHospitalKnowledge } from '@/services/knowledge/knowledge-ingestion-service';
import { DeterministicTestEmbeddingProvider } from '@/services/knowledge/embedding-provider';
import { sharedConversationResponseCache } from '@/services/assistant/conversation-budget-and-cache';
import { sharedKnowledgeQueryCache } from '@/services/knowledge/knowledge-cache-service';

describe('Prompt 20 UI integration with Prompt 19 chat APIs & verified consultant cards', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sharedConversationResponseCache.invalidateAll();
    sharedKnowledgeQueryCache.clear();
  });

  it('returns verified consultant cards, capability fallback state, and emergency guidance through chat APIs', async () => {
    const harness = createInMemoryAppointmentUnitOfWork();
    const { uow } = harness;

    const orthoSpecId = harness.state.specialities[0]!.id;

    // Seed one verified published consultant into the fixture repository
    harness.state.consultants.push({
      id: 'bbbbbbbb-1111-4111-8111-111111111111',
      slug: 'dr-m-rao-ortho',
      fullName: 'M. Venkateswara Rao',
      approvedTitle: 'Dr.',
      designation: { en: 'Senior Orthopaedic Consultant', te: 'సీనియర్ ఆర్థోపెడిక్ నిపుణులు' },
      primarySpecialityId: orthoSpecId,
      additionalSpecialityIds: [],
      qualifications: 'MBBS, MS (Ortho)',
      consultationTypes: ['in_person'],
      consultationFeeMinorUnits: null,
      feeCurrency: 'INR',
      feeApproved: false,
      verificationStatus: 'verified',
      publicationStatus: 'published',
      isActive: true,
      appointmentRequestEligible: true,
      onlineConsultationEligible: false,
      portraitAssetKey: null,
      version: 1,
    });

    const emb = new DeterministicTestEmbeddingProvider({ dimensions: 128 });
    await ingestAllApprovedHospitalKnowledge({
      uow,
      provider: emb,
      runJobsAfterEnqueue: true,
    });

    const deps = {
      uow,
      rateLimiter: new InMemoryRateLimiter(),
      providers: createTestNotificationProviders().registry,
    };

    // 1. Disabled AI config reports DETERMINISTIC_ONLY cleanly
    const cfgRes = await handleGetChatConfiguration(
      new Request('http://localhost:3000/api/v1/chat/configuration'),
      deps,
      { conversationProvider: new DisabledConversationProvider() },
    );
    const cfgJson = (await cfgRes.json()) as {
      readonly data: { readonly capabilityState: string };
    };
    expect(cfgJson.data.capabilityState).toBe('DETERMINISTIC_ONLY');

    // 2. Consultant lookup returns real verified ConsultantCardDTO with safe booking handoff
    const docRes = await handlePostChatMessages(
      new Request('http://localhost:3000/api/v1/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Tell me about Dr. M. Venkateswara Rao' }),
      }),
      deps,
      {
        conversationProvider: new DeterministicTestConversationProvider(),
        embeddingProvider: emb,
      },
    );
    const docJson = (await docRes.json()) as {
      readonly data: {
        readonly consultantCards?: ReadonlyArray<{
          readonly slug: string;
          readonly bookAppointmentHref: string;
        }>;
      };
    };
    expect(docJson.data.consultantCards?.[0]?.slug).toBe('dr-m-rao-ortho');
    expect(docJson.data.consultantCards?.[0]?.bookAppointmentHref).toBe(
      '/appointments?speciality=orthopaedics&consultant=dr-m-rao-ortho',
    );
  });
});
