import type { ReactNode } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { Locale } from '@/types/i18n';
import { Button } from '@/components/ui/button';

export interface AdminTableColumn<T> {
  readonly key: string;
  readonly header: string;
  readonly align?: 'left' | 'right';
  readonly className?: string;
  readonly renderCell: (row: T) => ReactNode;
}

export interface AdminDataTableProps<T> {
  readonly caption: string;
  readonly columns: ReadonlyArray<AdminTableColumn<T>>;
  readonly rows: ReadonlyArray<T>;
  readonly getRowKey: (row: T) => string;
  readonly loading?: boolean;
  readonly errorMessage?: string | null;
  readonly emptyTitle: string;
  readonly emptyDescription: string;
  readonly totalCount: number;
  readonly limit: number;
  readonly offset: number;
  readonly locale?: Locale;
  readonly onPageChange?: (nextOffset: number) => void;
  readonly onRetry?: () => void;
}

/**
 * Reusable accessible enterprise data table for bounded server-paginated queries.
 * Avoids unbounded reads and keeps sensitive data strictly server-filtered.
 */
export function AdminDataTable<T>({
  caption,
  columns,
  rows,
  getRowKey,
  loading = false,
  errorMessage = null,
  emptyTitle,
  emptyDescription,
  totalCount,
  limit,
  offset,
  locale = 'en',
  onPageChange,
  onRetry,
}: AdminDataTableProps<T>) {
  const isTe = locale === 'te';
  const currentPage = Math.floor(offset / Math.max(1, limit)) + 1;
  const totalPages = Math.max(1, Math.ceil(totalCount / Math.max(1, limit)));
  const startEntry = totalCount === 0 ? 0 : offset + 1;
  const endEntry = Math.min(totalCount, offset + rows.length);

  if (errorMessage) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start justify-between gap-4 rounded-panel border border-emergency-red/30 bg-emergency-soft/50 p-6 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-emergency-red" aria-hidden="true" />
          <div>
            <p className="font-heading text-body-sm font-semibold text-navy-brand">
              {isTe ? 'డేటా లోడ్ కాలేదు' : 'Unable to retrieve records'}
            </p>
            <p className="mt-0.5 text-caption text-ink-secondary">{errorMessage}</p>
          </div>
        </div>
        {onRetry && (
          <Button variant="outline" size="md" onClick={onRetry}>
            {isTe ? 'మళ్లీ ప్రయత్నించండి' : 'Retry'}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-panel border border-border-hairline bg-clinical-white shadow-editorial">
      {loading && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 border-b border-border-hairline bg-ivory-elevated px-5 py-3 text-caption font-medium text-ink-secondary"
        >
          <Loader2 className="h-4 w-4 animate-spin text-emerald-brand" aria-hidden="true" />
          <span>{isTe ? 'రికార్డులు లోడ్ అవుతున్నాయి…' : 'Loading authorised records…'}</span>
        </div>
      )}

      {!loading && rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-editorial bg-ivory-elevated text-ink-muted">
            <Inbox className="h-5 w-5" aria-hidden="true" />
          </span>
          <h3 className="mt-3 font-heading text-body font-semibold text-navy-brand">
            {emptyTitle}
          </h3>
          <p className="mt-1 max-w-md text-body-sm text-ink-secondary">
            {emptyDescription}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="border-b border-border-hairline bg-ivory-elevated text-caption font-semibold uppercase tracking-[0.06em] text-ink-muted">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={cn(
                      'px-4 py-3.5',
                      col.align === 'right' ? 'text-right' : 'text-left',
                      col.className,
                    )}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline text-body-sm text-navy-brand">
              {rows.map((row) => (
                <tr
                  key={getRowKey(row)}
                  className="transition-colors hover:bg-ivory-brand/60"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        'px-4 py-3.5 align-middle',
                        col.align === 'right' ? 'text-right' : 'text-left',
                        col.className,
                      )}
                    >
                      {col.renderCell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {onPageChange && totalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline bg-ivory-elevated px-4 py-3 text-caption text-ink-secondary">
          <span>
            {isTe
              ? `మొత్తం ${totalCount} లో ${startEntry}–${endEntry} చూపబడుతున్నాయి`
              : `Showing ${startEntry}–${endEntry} of ${totalCount} records`}
          </span>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="md"
              disabled={loading || offset <= 0}
              onClick={() => onPageChange(Math.max(0, offset - limit))}
              leftIcon={<ChevronLeft className="h-4 w-4" />}
              aria-label={isTe ? 'మునుపటి పేజీ' : 'Previous page'}
            >
              {isTe ? 'మునుపటి' : 'Prev'}
            </Button>
            <span className="px-2 font-medium text-navy-brand">
              {currentPage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="md"
              disabled={loading || offset + limit >= totalCount}
              onClick={() => onPageChange(offset + limit)}
              rightIcon={<ChevronRight className="h-4 w-4" />}
              aria-label={isTe ? 'తరువాతి పేజీ' : 'Next page'}
            >
              {isTe ? 'తదుపరి' : 'Next'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
