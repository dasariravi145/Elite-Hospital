import type { ContentLifecycleStatus } from '@/domain/admin/cms-types';
import type { LocalizedText } from '@/types/i18n';

export type CmsTranslationWorkflowStatus =
  | 'complete'
  | 'missing_te'
  | 'pending_review'
  | 'stale_review_required'
  | 'withdrawn';

export interface TranslationFreshnessInput {
  readonly sourceRevision: number;
  readonly translatedFromSourceRevision: number;
  readonly translationStatus: 'complete' | 'missing_te' | 'pending_review';
  readonly teluguWithdrawn?: boolean;
  readonly publicationStatus: ContentLifecycleStatus;
  readonly clinicalReviewRequired?: boolean;
  readonly clinicalReviewStatus?: 'not_required' | 'pending' | 'approved' | 'rejected' | 'pending_review' | 'changes_requested';
  readonly legalReviewRequired?: boolean;
  readonly legalReviewStatus?: 'not_required' | 'pending_review' | 'approved' | 'rejected' | 'changes_requested';
}

export interface TranslationFreshnessAssessment {
  readonly effectiveTranslationStatus: CmsTranslationWorkflowStatus;
  readonly isStale: boolean;
  readonly requiresTranslationReviewNotice: boolean;
  readonly eligibleForTeluguPublication: boolean;
  readonly eligibleForRagEn: boolean;
  readonly eligibleForRagTe: boolean;
  readonly blockingReasons: ReadonlyArray<string>;
}

/**
 * Evaluates CMS bilingual revision compatibility, stale translation detection,
 * clinical/legal review gates, and RAG ingestion eligibility for English and Telugu.
 * Prevents unapproved, stale, or withdrawn translations from entering live pages or AI retrieval.
 */
export function evaluateTranslationFreshness(
  input: TranslationFreshnessInput,
): TranslationFreshnessAssessment {
  const blockingReasons: string[] = [];
  const isStale = input.translatedFromSourceRevision < input.sourceRevision;
  const isPublished = input.publicationStatus === 'PUBLISHED';

  if (!isPublished) {
    blockingReasons.push(`Publication status is ${input.publicationStatus}.`);
  }

  const clinicalBlocked =
    Boolean(input.clinicalReviewRequired) &&
    input.clinicalReviewStatus !== 'approved';
  if (clinicalBlocked) {
    blockingReasons.push('Clinical review approval is required before publication.');
  }

  const legalBlocked =
    Boolean(input.legalReviewRequired) && input.legalReviewStatus !== 'approved';
  if (legalBlocked) {
    blockingReasons.push('Legal review approval is required before publication.');
  }

  let effectiveStatus: CmsTranslationWorkflowStatus = input.translationStatus;
  if (input.teluguWithdrawn) {
    effectiveStatus = 'withdrawn';
    blockingReasons.push('Telugu translation has been withdrawn.');
  } else if (isStale) {
    effectiveStatus = 'stale_review_required';
    blockingReasons.push(
      `Telugu translation (rev ${input.translatedFromSourceRevision}) trails authoritative English revision ${input.sourceRevision}.`,
    );
  } else if (input.translationStatus !== 'complete') {
    blockingReasons.push(`Telugu translation status is ${input.translationStatus}.`);
  }

  const eligibleForRagEn = isPublished && !clinicalBlocked && !legalBlocked;
  const eligibleForTeluguPublication =
    eligibleForRagEn && effectiveStatus === 'complete' && !isStale && !input.teluguWithdrawn;

  return {
    effectiveTranslationStatus: effectiveStatus,
    isStale,
    requiresTranslationReviewNotice:
      isStale || effectiveStatus !== 'complete',
    eligibleForTeluguPublication,
    eligibleForRagEn,
    eligibleForRagTe: eligibleForTeluguPublication,
    blockingReasons,
  };
}

export interface LocalizedFieldCompletenessAudit {
  readonly complete: boolean;
  readonly missingEnFields: ReadonlyArray<string>;
  readonly missingTeFields: ReadonlyArray<string>;
}

export function auditCmsLocalizedFieldsCompleteness(
  fields: ReadonlyArray<{
    readonly fieldName: string;
    readonly value: Partial<LocalizedText> | null | undefined;
  }>,
): LocalizedFieldCompletenessAudit {
  const missingEnFields: string[] = [];
  const missingTeFields: string[] = [];

  for (const item of fields) {
    if (!item.value?.en?.trim()) {
      missingEnFields.push(item.fieldName);
    }
    if (!item.value?.te?.trim()) {
      missingTeFields.push(item.fieldName);
    }
  }

  return {
    complete: missingEnFields.length === 0 && missingTeFields.length === 0,
    missingEnFields,
    missingTeFields,
  };
}
