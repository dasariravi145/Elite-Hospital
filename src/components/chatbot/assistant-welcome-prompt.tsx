'use client';

import { ArrowRight, X } from 'lucide-react';
import { ASSISTANT_UI_COPY } from '@/lib/assistant/assistant-copy';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';

export interface AssistantWelcomePromptProps {
  readonly locale: Locale;
  readonly visible: boolean;
  readonly onOpenAssistant: () => void;
  readonly onDismiss: () => void;
}

/**
 * Non-intrusive, dismissible once-per-session welcome card.
 * Never plays audio, auto-opens the chat drawer, or triggers Gemini API calls.
 */
export function AssistantWelcomePrompt({
  locale,
  visible,
  onOpenAssistant,
  onDismiss,
}: AssistantWelcomePromptProps) {
  if (!visible) return null;

  const copy = ASSISTANT_UI_COPY[locale];

  return (
    <aside
      aria-label={copy.welcomeTitle}
      className={cn(
        'mb-3 w-[min(320px,calc(100vw-2rem))] rounded-panel border border-gold-brand/45 bg-clinical-white p-4 text-navy-brand shadow-elevated',
        locale === 'te' && 'font-telugu',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-caption font-semibold uppercase tracking-wide text-gold-ink">
            {copy.headerAiBadge}
          </p>
          <p className="mt-0.5 font-heading text-body-sm font-semibold text-navy-brand">
            {copy.welcomeTitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={copy.welcomeDismiss}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-editorial text-ink-muted transition-colors hover:bg-ivory-brand hover:text-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-2 text-body-sm text-ink-secondary">{copy.welcomeMessage}</p>

      <div className="mt-3 flex items-center justify-end">
        <button
          type="button"
          onClick={onOpenAssistant}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-editorial bg-emerald-brand px-4 py-2 text-caption font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2"
        >
          <span>{copy.welcomeOpenAction}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
