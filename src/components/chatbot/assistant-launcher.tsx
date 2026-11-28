'use client';

import { forwardRef } from 'react';
import { MessageSquareText } from 'lucide-react';
import { ASSISTANT_UI_COPY } from '@/lib/assistant/assistant-copy';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';

export interface AssistantLauncherProps {
  readonly locale: Locale;
  readonly isOpen: boolean;
  readonly isMinimised: boolean;
  readonly onToggle: () => void;
  readonly panelId: string;
}

/**
 * Floating bottom-right launcher for Elite Care Assistant.
 * Clears MobileQuickActions on small screens (`bottom-24`) without obscuring
 * appointment buttons, emergency controls, or navigation links.
 */
export const AssistantLauncher = forwardRef<HTMLButtonElement, AssistantLauncherProps>(
  ({ locale, isOpen, isMinimised, onToggle, panelId }, ref) => {
    const copy = ASSISTANT_UI_COPY[locale];

    return (
      <button
        ref={ref}
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={panelId}
        aria-label={
          isOpen
            ? copy.headerClose
            : isMinimised
              ? `${copy.launcherLabel} (minimised)`
              : copy.launcherLabel
        }
        className={cn(
          'inline-flex min-h-[48px] items-center gap-2.5 rounded-pill border border-gold-brand/45 bg-emerald-brand px-4 py-2.5 text-body-sm font-semibold text-clinical-white shadow-elevated transition-colors duration-150 hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2',
          locale === 'te' && 'font-telugu',
        )}
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gold-brand/15 text-gold-brand">
          <MessageSquareText className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="hidden sm:inline">{copy.launcherCompactLabel}</span>
        <span className="sr-only sm:hidden">{copy.launcherLabel}</span>
      </button>
    );
  },
);

AssistantLauncher.displayName = 'AssistantLauncher';
