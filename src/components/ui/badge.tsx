import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import type { VerificationStatus } from '@/types/hospital';

export type StatusTone = 'emerald' | 'gold' | 'neutral' | 'emergency';

export interface StatusIndicatorProps extends HTMLAttributes<HTMLSpanElement> {
  label: string;
  tone?: StatusTone;
}

const TONE_STYLES: Record<StatusTone, { pill: string; dot: string }> = {
  emerald: {
    pill: 'bg-sage-brand text-emerald-brand border-emerald-brand/20',
    dot: 'bg-emerald-brand',
  },
  gold: {
    pill: 'bg-gold-brand/15 text-gold-ink border-gold-brand/35',
    dot: 'bg-gold-brand',
  },
  neutral: {
    pill: 'bg-ivory-brand text-ink-secondary border-border-hairline',
    dot: 'bg-ink-muted',
  },
  emergency: {
    pill: 'bg-emergency-soft text-emergency-red border-emergency-red/25',
    dot: 'bg-emergency-red',
  },
};

export function StatusIndicator({
  label,
  tone = 'neutral',
  className,
  ...props
}: StatusIndicatorProps) {
  const styles = TONE_STYLES[tone];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-pill border px-3 py-1 text-caption font-semibold',
        styles.pill,
        className,
      )}
      {...props}
    >
      <span className={cn('h-2 w-2 rounded-full', styles.dot)} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export interface VerificationBadgeProps {
  status: VerificationStatus;
  provisionalLabel?: string;
  verifiedLabel?: string;
  pendingLabel?: string;
  className?: string;
}

export function VerificationBadge({
  status,
  provisionalLabel = 'Provisional — Pending Management Confirmation',
  verifiedLabel = 'Verified by Hospital Management',
  pendingLabel = 'Pending Review',
  className,
}: VerificationBadgeProps) {
  if (status === 'verified') {
    return (
      <StatusIndicator label={verifiedLabel} tone="emerald" className={className} />
    );
  }

  if (status === 'provisional') {
    return (
      <StatusIndicator label={provisionalLabel} tone="gold" className={className} />
    );
  }

  return <StatusIndicator label={pendingLabel} tone="neutral" className={className} />;
}
