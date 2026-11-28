import Link, { type LinkProps } from 'next/link';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface TextLinkProps extends LinkProps {
  children: ReactNode;
  className?: string;
  external?: boolean;
  tone?: 'emerald' | 'navy' | 'ivory';
}

const TONE_CLASSES = {
  emerald:
    'text-emerald-brand decoration-gold-brand/70 hover:text-emerald-deep hover:decoration-emerald-brand',
  navy: 'text-navy-brand decoration-border-hairline hover:text-emerald-brand hover:decoration-emerald-brand',
  ivory:
    'text-ivory-brand decoration-gold-brand/70 hover:text-clinical-white hover:decoration-clinical-white',
} as const;

export function TextLink({
  href,
  children,
  className,
  external = false,
  tone = 'emerald',
  ...props
}: TextLinkProps & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps>) {
  const baseClasses = cn(
    'inline-flex min-h-[32px] items-center gap-1.5 font-medium underline underline-offset-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand focus-visible:ring-offset-2 rounded-sm',
    TONE_CLASSES[tone],
    className,
  );

  if (external && typeof href === 'string') {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={baseClasses}
      >
        <span>{children}</span>
        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </a>
    );
  }

  return (
    <Link href={href} className={baseClasses} {...props}>
      {children}
    </Link>
  );
}
