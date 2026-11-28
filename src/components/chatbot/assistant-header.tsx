'use client';

import Link from 'next/link';
import { Minus, RotateCcw, ShieldCheck, X } from 'lucide-react';
import type { ChatCapabilityState, PublicChatConfigurationDTO } from '@/domain/assistant/types';
import { ASSISTANT_UI_COPY } from '@/lib/assistant/assistant-copy';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';

export interface AssistantHeaderProps {
  readonly titleId: string;
  readonly locale: Locale;
  readonly onChangeLocale: (next: Locale) => void;
  readonly configuration: PublicChatConfigurationDTO;
  readonly capabilityState: ChatCapabilityState;
  readonly hasMessages: boolean;
  readonly onStartNewConversation: () => void;
  readonly onMinimize: () => void;
  readonly onClose: () => void;
}

export function AssistantHeader({
  titleId,
  locale,
  onChangeLocale,
  configuration,
  capabilityState,
  hasMessages,
  onStartNewConversation,
  onMinimize,
  onClose,
}: AssistantHeaderProps) {
  const copy = ASSISTANT_UI_COPY[locale];

  return (
    <header className="shrink-0 border-b border-border-hairline bg-emerald-brand px-4 py-3.5 text-clinical-white">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-pill border border-gold-brand/45 bg-emerald-deep px-2.5 py-0.5 text-[0.7rem] font-semibold tracking-wide text-gold-brand">
              {copy.headerAiBadge}
            </span>
          </div>
          <h2
            id={titleId}
            className={cn(
              'mt-1 truncate font-heading text-title-sm font-semibold text-clinical-white',
              locale === 'te' && 'font-telugu',
            )}
          >
            {configuration.assistantName[locale]}
          </h2>
          <p
            className={cn(
              'mt-0.5 text-caption leading-snug text-sage-brand/90',
              locale === 'te' && 'font-telugu',
            )}
          >
            {configuration.assistantDescription[locale]}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {hasMessages && (
            <button
              type="button"
              onClick={onStartNewConversation}
              aria-label={copy.headerNewChat}
              title={copy.headerNewChat}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-editorial text-clinical-white/90 transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onMinimize}
            aria-label={copy.headerMinimize}
            title={copy.headerMinimize}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-editorial text-clinical-white/90 transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.headerClose}
            title={copy.headerClose}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-editorial text-clinical-white/90 transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Controls row: EN/TE switcher & privacy access */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-clinical-white/15 pt-2.5">
        <div
          role="group"
          aria-label={copy.languageToggleLabel}
          className="inline-flex rounded-editorial border border-clinical-white/25 bg-emerald-deep p-0.5"
        >
          <button
            type="button"
            aria-pressed={locale === 'en'}
            onClick={() => onChangeLocale('en')}
            className={cn(
              'min-h-[38px] rounded-sm px-2.5 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand',
              locale === 'en'
                ? 'bg-clinical-white text-emerald-brand'
                : 'text-clinical-white/85 hover:text-clinical-white',
            )}
          >
            English
          </button>
          <button
            type="button"
            aria-pressed={locale === 'te'}
            onClick={() => onChangeLocale('te')}
            className={cn(
              'font-telugu min-h-[38px] rounded-sm px-2.5 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand',
              locale === 'te'
                ? 'bg-clinical-white text-emerald-brand'
                : 'text-clinical-white/85 hover:text-clinical-white',
            )}
          >
            తెలుగు
          </button>
        </div>

        <Link
          href="/privacy-policy"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-editorial px-2 text-caption text-sage-brand underline-offset-2 hover:text-clinical-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-brand"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-gold-brand" aria-hidden="true" />
          <span>{copy.headerPrivacyLink}</span>
        </Link>
      </div>

      {/* Capability availability disclosure (reflects real backend configuration) */}
      <p
        className={cn(
          'mt-2 text-[0.75rem] leading-snug text-sage-brand/95',
          locale === 'te' && 'font-telugu',
        )}
      >
        {copy.capabilityMessages[capabilityState]}
      </p>
    </header>
  );
}
