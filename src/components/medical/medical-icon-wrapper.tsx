import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface MedicalIconWrapperProps {
  children: ReactNode;
  tone?: 'sage' | 'emerald' | 'ivory';
  size?: 'md' | 'lg';
  className?: string;
}

const TONE_MAP = {
  sage: 'bg-sage-brand text-emerald-brand border-emerald-brand/15',
  emerald: 'bg-emerald-brand text-clinical-white border-gold-brand/40',
  ivory: 'bg-ivory-brand text-emerald-brand border-gold-brand/35',
} as const;

const SIZE_MAP = {
  md: 'h-11 w-11',
  lg: 'h-14 w-14',
} as const;

export function MedicalIconWrapper({
  children,
  tone = 'sage',
  size = 'md',
  className,
}: MedicalIconWrapperProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-editorial border',
        TONE_MAP[tone],
        SIZE_MAP[size],
        className,
      )}
    >
      {children}
    </span>
  );
}
