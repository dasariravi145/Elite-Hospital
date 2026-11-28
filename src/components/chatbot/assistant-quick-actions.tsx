'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import {
  ASSISTANT_QUICK_ACTIONS,
  sanitizeAssistantClientHref,
} from '@/lib/assistant/assistant-action-resolver';
import { ASSISTANT_UI_COPY } from '@/lib/assistant/assistant-copy';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';

export interface AssistantQuickActionsProps {
  readonly locale: Locale;
  readonly onActionNavigate?: () => void;
}

/**
 * Provides zero-AI-cost deterministic navigation directly to verified Elite Hospital pages.
 * Keeps initial visual density calm (4 visible links + accessible expansion for 4 more).
 */
export function AssistantQuickActions({
  locale,
  onActionNavigate,
}: AssistantQuickActionsProps) {
  const [expanded, setExpanded] = useState(false);
  const copy = ASSISTANT_UI_COPY[locale];

  const visibleActions = expanded
    ? ASSISTANT_QUICK_ACTIONS
    : ASSISTANT_QUICK_ACTIONS.slice(0, 4);

  return (
    <section
      aria-label={copy.quickActionsHeading}
      className="shrink-0 border-b border-border-hairline bg-ivory-elevated px-4 py-2"
    >
      <div className="flex items-center justify-between gap-2">
        <p
          className={cn(
            'text-caption font-semibold text-ink-muted',
            locale === 'te' && 'font-telugu',
          )}
        >
          {copy.quickActionsHeading}
        </p>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-editorial px-2 text-caption font-semibold text-emerald-brand hover:bg-sage-brand/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
        >
          <span>{expanded ? copy.showFewerQuickActions : copy.showMoreQuickActions}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {visibleActions.map((item) => {
          const safeHref = sanitizeAssistantClientHref(item.href) ?? '/contact';
          return (
            <Link
              key={item.id}
              href={safeHref}
              onClick={onActionNavigate}
              className={cn(
                'inline-flex min-h-[36px] items-center gap-1.5 rounded-pill border border-border-hairline bg-clinical-white px-2.5 py-1 text-caption font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:bg-sage-brand/40 hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
                locale === 'te' && 'font-telugu',
              )}
            >
              <span>{item.label[locale]}</span>
              <ArrowUpRight className="h-3 w-3 shrink-0 text-gold-ink" aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
