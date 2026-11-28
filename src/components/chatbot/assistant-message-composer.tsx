'use client';

import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { SendHorizontal, ShieldAlert, Square } from 'lucide-react';
import { ASSISTANT_UI_COPY } from '@/lib/assistant/assistant-copy';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';

export interface AssistantMessageComposerProps {
  readonly locale: Locale;
  readonly maxMessageLength: number;
  readonly isSending: boolean;
  readonly disabled: boolean;
  readonly onSubmitMessage: (text: string) => void;
  readonly onCancelRequest: () => void;
}

/**
 * Accessible multiline message composer supporting Enter-to-send, Shift+Enter newline,
 * request cancellation, length enforcement, and patient privacy guidance.
 * Intentionally excludes file/report/image uploads or OTP inputs.
 */
export function AssistantMessageComposer({
  locale,
  maxMessageLength,
  isSending,
  disabled,
  onSubmitMessage,
  onCancelRequest,
}: AssistantMessageComposerProps) {
  const [draft, setDraft] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const copy = ASSISTANT_UI_COPY[locale];

  const handleSubmitText = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      setValidationError(copy.validationEmpty);
      return;
    }
    if (trimmed.length > maxMessageLength) {
      setValidationError(copy.validationTooLong);
      return;
    }
    if (isSending || disabled) {
      return;
    }

    setValidationError(null);
    setDraft('');
    onSubmitMessage(trimmed);
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleSubmitText();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmitText();
    }
  };

  return (
    <footer className="shrink-0 border-t border-border-hairline bg-clinical-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
      <div className="mb-2 flex items-start gap-2 rounded-editorial bg-ivory-brand px-2.5 py-2 text-[0.75rem] leading-snug text-ink-secondary">
        <ShieldAlert
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-ink"
          aria-hidden="true"
        />
        <p className={cn(locale === 'te' && 'font-telugu')}>{copy.privacyReminder}</p>
      </div>

      {validationError && (
        <p
          role="alert"
          className={cn(
            'mb-1.5 text-caption font-medium text-emergency-red',
            locale === 'te' && 'font-telugu',
          )}
        >
          {validationError}
        </p>
      )}

      <form onSubmit={handleFormSubmit} className="flex items-end gap-2">
        <div className="flex-1">
          <label htmlFor="elite-care-composer" className="sr-only">
            {copy.composerLabel}
          </label>
          <textarea
            id="elite-care-composer"
            rows={2}
            value={draft}
            disabled={disabled}
            maxLength={maxMessageLength}
            placeholder={copy.composerPlaceholder}
            onChange={(e) => {
              setDraft(e.target.value);
              if (validationError) setValidationError(null);
            }}
            onKeyDown={handleKeyDown}
            className={cn(
              'block min-h-[52px] max-h-28 w-full resize-none rounded-editorial border border-border-hairline bg-ivory-elevated px-3 py-2 text-body-sm text-navy-brand placeholder:text-ink-muted focus:border-emerald-brand focus:bg-clinical-white focus:outline-none focus:ring-2 focus:ring-emerald-brand/25 disabled:cursor-not-allowed disabled:opacity-60',
              locale === 'te' && 'font-telugu',
            )}
          />
          <div className="mt-1 flex items-center justify-between text-[0.7rem] text-ink-muted">
            <span className={cn(locale === 'te' && 'font-telugu')}>
              {copy.composerEnterHint}
            </span>
            <span aria-live="off">
              {draft.length}/{maxMessageLength}
            </span>
          </div>
        </div>

        {isSending ? (
          <button
            type="button"
            onClick={onCancelRequest}
            aria-label={copy.composerCancel}
            className="inline-flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-editorial border border-border-hairline bg-ivory-brand px-3.5 py-2 text-body-sm font-semibold text-navy-brand transition-colors hover:bg-sage-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            <Square className="h-3.5 w-3.5 fill-current text-emergency-red" aria-hidden="true" />
            <span>{copy.composerCancel}</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={disabled || !draft.trim()}
            aria-label={copy.composerSend}
            className="inline-flex min-h-[46px] min-w-[46px] shrink-0 items-center justify-center rounded-editorial bg-emerald-brand px-3.5 py-2 text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <SendHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </form>
    </footer>
  );
}
