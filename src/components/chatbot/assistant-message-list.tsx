'use client';

import { useEffect, useRef } from 'react';
import { Loader2, Phone, RefreshCw } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { FeedbackRatingCategory } from '@/domain/assistant/types';
import type {
  AssistantRetryableError,
  AssistantUiMessage,
} from '@/hooks/use-assistant-conversation';
import { sanitizeAssistantRenderText } from '@/lib/assistant/assistant-action-resolver';
import { ASSISTANT_UI_COPY } from '@/lib/assistant/assistant-copy';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';
import {
  AssistantConsultantCard,
  AssistantEmergencyMessage,
  AssistantHumanAssistance,
  AssistantResponseFeedback,
  AssistantSourceReferences,
  AssistantSpecialityCard,
  AssistantSuggestedActions,
} from './assistant-cards-and-safety';

export interface AssistantMessageListProps {
  readonly locale: Locale;
  readonly messages: ReadonlyArray<AssistantUiMessage>;
  readonly isSending: boolean;
  readonly retryableError: AssistantRetryableError | null;
  readonly feedbackByResponseId: Readonly<Record<string, FeedbackRatingCategory>>;
  readonly onRetryError: () => void;
  readonly onCancelRequest: () => void;
  readonly onSubmitFeedback: (
    msg: AssistantUiMessage,
    category: FeedbackRatingCategory,
  ) => void;
  readonly onNavigate?: () => void;
}

/**
 * Accessible scrollable conversation feed.
 * Uses untrusted plain-text paragraph rendering (zero raw HTML injection),
 * announces only latest status politely for screen readers, and respects scroll position.
 */
export function AssistantMessageList({
  locale,
  messages,
  isSending,
  retryableError,
  feedbackByResponseId,
  onRetryError,
  onCancelRequest,
  onSubmitFeedback,
  onNavigate,
}: AssistantMessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const copy = ASSISTANT_UI_COPY[locale];

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    // Respect manual scroll-up; auto-scroll only when near bottom or starting fresh
    if (distanceFromBottom < 140 || messages.length <= 2) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, isSending, retryableError]);

  const latestAssistantMsg = [...messages]
    .reverse()
    .find((m) => m.role === 'assistant');

  return (
    <div
      ref={scrollContainerRef}
      tabIndex={0}
      aria-label={copy.welcomeTitle}
      className="flex-1 space-y-3.5 overflow-y-auto bg-ivory-brand px-4 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-brand"
    >
      {/* Screen-reader announcement ONLY for newest reply or loading notice */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {isSending
          ? copy.loadingStatus
          : latestAssistantMsg
            ? sanitizeAssistantRenderText(latestAssistantMsg.text)
            : ''}
      </div>

      {/* Introductory assistant card shown when thread is empty */}
      {messages.length === 0 && (
        <article className="rounded-panel border border-border-hairline bg-clinical-white p-4 text-navy-brand shadow-sm">
          <p className={cn('text-body-sm text-ink-primary', locale === 'te' && 'font-telugu')}>
            {copy.welcomeMessage}
          </p>
        </article>
      )}

      {messages.map((msg) => {
        if (msg.role === 'patient') {
          return (
            <div key={msg.id} className="flex justify-end">
              <div
                className={cn(
                  'max-w-[85%] rounded-panel rounded-tr-sm bg-emerald-brand px-3.5 py-2.5 text-body-sm text-clinical-white shadow-sm',
                  msg.locale === 'te' && 'font-telugu',
                )}
              >
                <p className="whitespace-pre-line break-words">
                  {sanitizeAssistantRenderText(msg.text)}
                </p>
              </div>
            </div>
          );
        }

        const isEmergency =
          msg.answerType === 'EMERGENCY_GUIDANCE' ||
          msg.safetyClassification === 'EMERGENCY_REDIRECT';
        const showHumanHandover =
          msg.answerType === 'HUMAN_HANDOVER' ||
          (msg.requiresHumanAssistance && !isEmergency);

        return (
          <div key={msg.id} className="flex justify-start">
            <article
              className={cn(
                'w-full max-w-[94%] rounded-panel rounded-tl-sm border bg-clinical-white p-3.5 text-navy-brand shadow-sm',
                isEmergency
                  ? 'border-emergency-red/40'
                  : 'border-border-hairline',
              )}
            >
              {msg.answerType === 'MEDICAL_SAFETY_REDIRECTION' && (
                <p className={cn('mb-1.5 text-caption font-semibold text-gold-ink', msg.locale === 'te' && 'font-telugu')}>
                  {copy.medicalBoundaryHeading}
                </p>
              )}
              {msg.answerType === 'INFORMATION_UNAVAILABLE' && (
                <p className={cn('mb-1.5 text-caption font-semibold text-gold-ink', msg.locale === 'te' && 'font-telugu')}>
                  {copy.unavailableHeading}
                </p>
              )}

              <p
                className={cn(
                  'whitespace-pre-line break-words text-body-sm text-ink-primary',
                  msg.locale === 'te' && 'font-telugu',
                )}
              >
                {sanitizeAssistantRenderText(msg.text)}
              </p>

              {msg.verificationNotes && msg.verificationNotes.length > 0 && (
                <p className="mt-2 inline-flex rounded-pill bg-gold-brand/15 px-2.5 py-0.5 text-[0.72rem] font-medium text-gold-ink">
                  {copy.provisionalDataLabel}
                </p>
              )}

              {/* Verified Consultant & Speciality Cards */}
              {msg.consultantCards && msg.consultantCards.length > 0 && (
                <div className="mt-3 space-y-2">
                  {msg.consultantCards.map((card) => (
                    <AssistantConsultantCard
                      key={card.id}
                      card={card}
                      locale={locale}
                      onNavigate={onNavigate}
                    />
                  ))}
                </div>
              )}

              {msg.specialityCards && msg.specialityCards.length > 0 && (
                <div className="mt-3 space-y-2">
                  {msg.specialityCards.map((card) => (
                    <AssistantSpecialityCard
                      key={card.slug}
                      card={card}
                      locale={locale}
                      onNavigate={onNavigate}
                    />
                  ))}
                </div>
              )}

              {isEmergency && <AssistantEmergencyMessage locale={locale} />}

              {showHumanHandover && (
                <AssistantHumanAssistance locale={locale} onNavigate={onNavigate} />
              )}

              {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                <AssistantSuggestedActions
                  actions={msg.suggestedActions}
                  locale={locale}
                  onNavigate={onNavigate}
                />
              )}

              {msg.citations && msg.citations.length > 0 && (
                <AssistantSourceReferences
                  citations={msg.citations}
                  locale={locale}
                  onNavigate={onNavigate}
                />
              )}

              {msg.responseId && !isEmergency && (
                <AssistantResponseFeedback
                  locale={locale}
                  submittedCategory={feedbackByResponseId[msg.responseId]}
                  onSelectFeedback={(cat) => onSubmitFeedback(msg, cat)}
                />
              )}
            </article>
          </div>
        );
      })}

      {/* Neutral Loading Indicator (zero fake reasoning or progress percentages) */}
      {isSending && (
        <div className="flex justify-start">
          <div className="inline-flex items-center gap-2.5 rounded-panel border border-border-hairline bg-clinical-white px-3.5 py-2.5 text-caption font-medium text-ink-secondary shadow-sm">
            <Loader2
              className="h-4 w-4 animate-spin text-emerald-brand"
              aria-hidden="true"
            />
            <span className={cn(locale === 'te' && 'font-telugu')}>
              {copy.loadingStatus}
            </span>
            <button
              type="button"
              onClick={onCancelRequest}
              className="ml-1 rounded px-1.5 py-0.5 text-[0.72rem] font-semibold text-emergency-red hover:bg-emergency-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emergency-red"
            >
              {copy.composerCancel}
            </button>
          </div>
        </div>
      )}

      {/* Safe Retryable Error Notice */}
      {retryableError && (
        <div
          role="alert"
          className="rounded-panel border border-emergency-red/30 bg-emergency-soft p-3 text-navy-brand"
        >
          <p className={cn('text-caption font-medium text-navy-brand', locale === 'te' && 'font-telugu')}>
            {retryableError.displayMessage}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {retryableError.canRetry && (
              <button
                type="button"
                onClick={onRetryError}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-editorial bg-emerald-brand px-3 py-1 text-caption font-semibold text-clinical-white hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.retrySendLabel}</span>
              </button>
            )}
            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-editorial border border-border-hairline bg-clinical-white px-3 py-1 text-caption font-semibold text-navy-brand hover:border-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              <Phone className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
              <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
