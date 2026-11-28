import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SectionHeadingProps {
  headingId?: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  as?: 'h1' | 'h2' | 'h3';
  align?: 'left' | 'center';
  tone?: 'dark' | 'light';
  className?: string;
  actions?: ReactNode;
}

export function SectionHeading({
  headingId,
  eyebrow,
  title,
  subtitle,
  as: HeadingTag = 'h2',
  align = 'left',
  tone = 'dark',
  className,
  actions,
}: SectionHeadingProps) {
  const isCentered = align === 'center';
  const isLight = tone === 'light';

  return (
    <div
      className={cn(
        'flex flex-col gap-4',
        isCentered ? 'mx-auto max-w-reading items-center text-center' : 'items-start',
        className,
      )}
    >
      {eyebrow && (
        <div
          className={cn(
            'inline-flex items-center gap-3 text-caption font-semibold uppercase tracking-[0.14em]',
            isLight ? 'text-gold-brand' : 'text-gold-ink',
          )}
        >
          <span
            className={cn(
              'h-px w-6',
              isLight ? 'bg-gold-brand' : 'bg-gold-brand',
            )}
            aria-hidden="true"
          />
          <span>{eyebrow}</span>
        </div>
      )}

      <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <HeadingTag
          id={headingId}
          className={cn(
            'font-heading font-semibold tracking-tight',
            HeadingTag === 'h1' ? 'text-inner-display' : 'text-title-lg',
            isLight ? 'text-clinical-white' : 'text-navy-brand',
          )}
        >
          {title}
        </HeadingTag>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>

      {subtitle && (
        <p
          className={cn(
            'max-w-reading text-body-lg',
            isLight ? 'text-ivory-brand/85' : 'text-ink-secondary',
          )}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}

export interface EditorialStatementProps {
  quote: string;
  attribution?: string;
  className?: string;
}

/**
 * Selective Playfair Display editorial statement used sparingly for calm clinical poise.
 */
export function EditorialStatement({
  quote,
  attribution,
  className,
}: EditorialStatementProps) {
  return (
    <blockquote
      className={cn(
        'border-l-2 border-gold-brand pl-6 py-1',
        className,
      )}
    >
      <p className="font-editorial text-title-md font-medium italic text-navy-brand">
        {quote}
      </p>
      {attribution && (
        <footer className="mt-3 text-body-sm font-medium text-ink-muted">
          {attribution}
        </footer>
      )}
    </blockquote>
  );
}
