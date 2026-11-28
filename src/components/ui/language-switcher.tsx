'use client';

import { Languages } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useLanguage } from '@/hooks/use-language';

export interface LanguageSwitcherProps {
  variant?: 'default' | 'compact';
  className?: string;
}

export function LanguageSwitcher({
  variant = 'default',
  className,
}: LanguageSwitcherProps) {
  const { locale, setLocale, dict } = useLanguage();
  const isCompact = variant === 'compact';

  return (
    <div
      role="group"
      aria-label={dict.common.languageLabel}
      className={cn(
        'inline-flex items-center rounded-editorial border border-border-hairline bg-clinical-white p-0.5',
        className,
      )}
    >
      {!isCompact && (
        <span className="hidden pl-2 pr-1 text-ink-muted sm:inline-flex" aria-hidden="true">
          <Languages className="h-4 w-4" />
        </span>
      )}

      <button
        type="button"
        lang="en"
        onClick={() => setLocale('en')}
        aria-pressed={locale === 'en'}
        aria-label="Switch language to English"
        className={cn(
          'rounded-[4px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
          isCompact
            ? 'min-h-[40px] px-2.5 py-1 text-caption'
            : 'min-h-[44px] px-3 py-1.5 text-body-sm',
          locale === 'en'
            ? 'bg-emerald-brand text-clinical-white'
            : 'text-navy-brand hover:bg-ivory-brand',
        )}
      >
        {isCompact ? (
          <>
            <span className="sm:hidden">EN</span>
            <span className="hidden sm:inline">English</span>
          </>
        ) : (
          'English'
        )}
      </button>

      <button
        type="button"
        lang="te"
        onClick={() => setLocale('te')}
        aria-pressed={locale === 'te'}
        aria-label="తెలుగు భాషలోకి మార్చండి"
        className={cn(
          'font-telugu rounded-[4px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
          isCompact
            ? 'min-h-[40px] px-2.5 py-1 text-caption'
            : 'min-h-[44px] px-3 py-1.5 text-body-sm',
          locale === 'te'
            ? 'bg-emerald-brand text-clinical-white'
            : 'text-navy-brand hover:bg-ivory-brand',
        )}
      >
        తెలుగు
      </button>
    </div>
  );
}
