import type { ReactNode } from 'react';
import { AlertCircle, FileQuestion, Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface LoadingStateProps {
  label?: string;
  className?: string;
}

export function LoadingState({
  label = 'Loading hospital information…',
  className,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex min-h-[180px] flex-col items-center justify-center gap-3 rounded-panel border border-border-hairline bg-ivory-elevated px-6 py-10 text-center',
        className,
      )}
    >
      <Loader2 className="h-7 w-7 animate-spin text-emerald-brand" aria-hidden="true" />
      <p className="text-body-sm font-medium text-ink-secondary">{label}</p>
    </div>
  );
}

export interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-3 rounded-panel border border-border-hairline bg-ivory-elevated p-6 sm:p-8',
        className,
      )}
    >
      <div className="inline-flex h-10 w-10 items-center justify-center rounded-editorial bg-sage-brand text-emerald-brand">
        <FileQuestion className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="font-heading text-title-sm font-semibold text-navy-brand">{title}</h3>
      <p className="max-w-reading text-body-sm text-ink-secondary">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export interface ErrorStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function ErrorState({
  title,
  description,
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start gap-3 rounded-panel border border-emergency-red/25 bg-emergency-soft p-6 sm:p-8',
        className,
      )}
    >
      <div className="inline-flex h-10 w-10 items-center justify-center rounded-editorial bg-clinical-white text-emergency-red">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="font-heading text-title-sm font-semibold text-navy-brand">{title}</h3>
      <p className="max-w-reading text-body-sm text-ink-secondary">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
