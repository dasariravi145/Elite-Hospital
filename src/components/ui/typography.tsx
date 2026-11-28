import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type TypographyVariant =
  | 'hero'
  | 'editorial'
  | 'page-title'
  | 'section-title'
  | 'subsection'
  | 'medical-heading'
  | 'intro'
  | 'body'
  | 'supporting'
  | 'caption'
  | 'disclaimer'
  | 'stat'
  | 'telugu';

const VARIANT_CLASSES: Record<TypographyVariant, string> = {
  hero: 'font-heading text-display font-semibold text-navy-brand',
  editorial: 'font-editorial text-title-md font-medium italic text-navy-brand',
  'page-title': 'font-heading text-title-lg font-semibold text-navy-brand',
  'section-title': 'font-heading text-title-md font-semibold text-navy-brand',
  subsection: 'font-heading text-title-sm font-semibold text-navy-brand',
  'medical-heading': 'font-heading text-body font-semibold text-emerald-brand',
  intro: 'max-w-reading text-body-lg text-ink-secondary',
  body: 'max-w-reading text-body text-ink-primary',
  supporting: 'text-body-sm text-ink-secondary',
  caption: 'text-caption text-ink-muted',
  disclaimer: 'text-caption leading-relaxed text-ink-muted',
  stat: 'font-heading text-title-lg font-semibold tracking-tight text-emerald-brand',
  telugu: 'font-telugu text-body leading-[1.75] text-ink-primary',
};

export interface TypographyProps extends HTMLAttributes<HTMLElement> {
  variant?: TypographyVariant;
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div' | 'figcaption';
  children: ReactNode;
}

export function Typography({
  variant = 'body',
  as: Component = 'p',
  className,
  children,
  ...props
}: TypographyProps) {
  return (
    <Component className={cn(VARIANT_CLASSES[variant], className)} {...props}>
      {children}
    </Component>
  );
}
