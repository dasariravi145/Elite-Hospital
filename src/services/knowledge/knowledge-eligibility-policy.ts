import 'server-only';
import {
  PROHIBITED_KNOWLEDGE_CMS_PREFIXES,
} from '@/config/knowledge';
import {
  APPROVED_KNOWLEDGE_SOURCE_TYPES,
  type AuthoritativeKnowledgeSourceInput,
  type KnowledgeSafeErrorCode,
} from '@/domain/knowledge/types';
import {
  containsSecretOrInternalToken,
  detectPromptInjectionSignals,
} from '@/lib/security/knowledge-privacy-guard';

export interface KnowledgeEligibilityDecision {
  readonly eligible: boolean;
  readonly reasonCode: KnowledgeSafeErrorCode;
  readonly reasonDetail: string;
}

const APPROVED_SOURCE_TYPE_SET = new Set<string>(APPROVED_KNOWLEDGE_SOURCE_TYPES);

/**
 * Enforces strict governance and privacy boundaries before any document enters
 * normalisation, chunking, embedding, or vector search.
 */
export function evaluateKnowledgeSourceEligibility(
  source: AuthoritativeKnowledgeSourceInput,
  now: Date = new Date(),
): KnowledgeEligibilityDecision {
  const identifierValues = [
    source.sourceKey,
    source.cmsResourceType,
    source.cmsResourceId,
    source.publicUrl.replace(/^\//, ''),
  ].map((v) => v.toLowerCase());

  for (const prohibitedPrefix of PROHIBITED_KNOWLEDGE_CMS_PREFIXES) {
    const matchesProhibitedPrefix = identifierValues.some(
      (val) =>
        val !== 'patient-guide' &&
        !val.startsWith('patient-guide/') &&
        (val === prohibitedPrefix ||
          val.startsWith(`${prohibitedPrefix}:`) ||
          val.startsWith(`${prohibitedPrefix}_`) ||
          val.startsWith(`${prohibitedPrefix}-`) ||
          val.startsWith(`${prohibitedPrefix}/`)),
    );

    const isExplicitlyApprovedGuideOrPolicy =
      (prohibitedPrefix === 'appointment' &&
        (source.sourceType === 'appointment_request_policy' ||
          source.sourceType === 'faq_entry' ||
          source.sourceType === 'patient_guide')) ||
      (prohibitedPrefix === 'patient' &&
        source.sourceType === 'patient_guide' &&
        source.sourceKey.startsWith('guide:') &&
        (source.cmsResourceType === 'patient_guide_registry' ||
          source.cmsResourceType === 'cms_content_page'));

    if (matchesProhibitedPrefix && !isExplicitlyApprovedGuideOrPolicy) {
      return {
        eligible: false,
        reasonCode: 'PRIVATE_CONTENT_BLOCKED',
        reasonDetail: `Prohibited CMS/operational prefix (${prohibitedPrefix}) is strictly excluded from AI knowledge.`,
      };
    }
  }

  if (!APPROVED_SOURCE_TYPE_SET.has(source.sourceType)) {
    return {
      eligible: false,
      reasonCode: 'SOURCE_INELIGIBLE',
      reasonDetail: `Source type ${source.sourceType} is not an approved AI knowledge source category.`,
    };
  }

  if (!source.knowledgeEligible) {
    return {
      eligible: false,
      reasonCode: 'SOURCE_INELIGIBLE',
      reasonDetail: 'Source is explicitly marked knowledgeEligible=false.',
    };
  }

  if (source.publicationStatus !== 'PUBLISHED') {
    return {
      eligible: false,
      reasonCode: 'SOURCE_INELIGIBLE',
      reasonDetail: `Publication status ${source.publicationStatus} is not PUBLISHED.`,
    };
  }

  if (source.verificationStatus === 'pending_review') {
    return {
      eligible: false,
      reasonCode: 'SOURCE_INELIGIBLE',
      reasonDetail: 'Sources pending verification cannot enter AI retrieval.',
    };
  }

  if (
    source.clinicalReviewStatus === 'pending' ||
    source.clinicalReviewStatus === 'rejected'
  ) {
    return {
      eligible: false,
      reasonCode: 'SOURCE_INELIGIBLE',
      reasonDetail: `Clinical or legal review status (${source.clinicalReviewStatus}) precludes knowledge indexing.`,
    };
  }

  if (source.reverificationDueAt !== null && source.reverificationDueAt <= now) {
    return {
      eligible: false,
      reasonCode: 'SOURCE_INELIGIBLE',
      reasonDetail: 'Source reverification deadline has passed; excluding stale evidence until re-approved.',
    };
  }

  const allTextSegments: string[] = [
    source.title.en,
    source.title.te,
    ...source.sectionsByLocale.en.flatMap((s) => [s.sectionTitle, s.bodyText]),
    ...source.sectionsByLocale.te.flatMap((s) => [s.sectionTitle, s.bodyText]),
  ];

  for (const segment of allTextSegments) {
    if (containsSecretOrInternalToken(segment)) {
      return {
        eligible: false,
        reasonCode: 'PRIVATE_CONTENT_BLOCKED',
        reasonDetail: 'Detected credential or internal token signature inside source content.',
      };
    }
    if (detectPromptInjectionSignals(segment)) {
      return {
        eligible: false,
        reasonCode: 'PRIVATE_CONTENT_BLOCKED',
        reasonDetail: 'Detected unsafe instruction-override phrase inside source content.',
      };
    }
  }

  return {
    eligible: true,
    reasonCode: 'NONE',
    reasonDetail: 'Approved and eligible for hospital knowledge retrieval.',
  };
}
