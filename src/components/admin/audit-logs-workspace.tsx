'use client';

import { useCallback, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import { fetchAdminAuditLogs } from '@/lib/api/admin-client-contracts';
import { AdminDataTable, type AdminTableColumn } from '@/components/admin/admin-data-table';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

export interface AuditEventItemDTO {
  readonly id: string;
  readonly actorType: string;
  readonly actorId: string | null;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId: string | null;
  readonly outcome: 'success' | 'denied' | 'error';
  readonly correlationId: string;
  readonly sanitizedMetadata: Record<string, string | number | boolean | null>;
  readonly createdAtIso: string;
}

const PAGE_SIZE = 25;

export function AuditLogsWorkspace({
  initialItems,
  initialTotalCount,
}: {
  readonly initialItems: ReadonlyArray<AuditEventItemDTO>;
  readonly initialTotalCount: number;
}) {
  const { locale } = useLanguage();
  const router = useRouter();

  const [items, setItems] = useState(initialItems);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [offset, setOffset] = useState(0);
  const [actionFilter, setActionFilter] = useState('');
  const [resourceFilter, setResourceFilter] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [correlationFilter, setCorrelationFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadLogs = useCallback(
    async (nextOffset: number) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchAdminAuditLogs({
          action: actionFilter.trim() || undefined,
          resourceType: resourceFilter.trim() || undefined,
          outcome: outcomeFilter || undefined,
          correlationId: correlationFilter.trim() || undefined,
          limit: PAGE_SIZE,
          offset: nextOffset,
        });
        setItems(res.items);
        setTotalCount(res.totalCount);
        setOffset(nextOffset);
      } catch (err) {
        const mapped = mapAdminApiError(err, locale);
        if (mapped.category === 'session_expired') {
          router.replace('/admin/login?reason=expired');
          return;
        }
        setErrorMsg(mapped.message);
      } finally {
        setLoading(false);
      }
    },
    [actionFilter, resourceFilter, outcomeFilter, correlationFilter, locale, router],
  );

  const handleFilterSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loadLogs(0);
  };

  const columns: ReadonlyArray<AdminTableColumn<AuditEventItemDTO>> = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      renderCell: (row) => (
        <span className="whitespace-nowrap text-caption text-ink-secondary">
          {new Date(row.createdAtIso).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action & Resource',
      renderCell: (row) => (
        <div>
          <p className="font-mono text-caption font-semibold text-navy-brand">
            {row.action}
          </p>
          <p className="text-caption text-ink-muted">
            {row.resourceType}
            {row.resourceId ? ` · ${row.resourceId.slice(0, 8)}…` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'actor',
      header: 'Actor Scope',
      renderCell: (row) => (
        <span className="text-caption text-ink-secondary">
          {row.actorType}
          {row.actorId ? ` (${row.actorId.slice(0, 8)}…)` : ''}
        </span>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      renderCell: (row) => (
        <StatusIndicator
          label={row.outcome}
          tone={row.outcome === 'success' ? 'emerald' : 'emergency'}
        />
      ),
    },
    {
      key: 'metadata',
      header: 'Sanitised Context & Correlation',
      renderCell: (row) => (
        <div className="max-w-xs">
          <p className="truncate font-mono text-[0.72rem] text-ink-muted">
            cid: {row.correlationId}
          </p>
          <p className="truncate text-[0.72rem] text-ink-secondary">
            {JSON.stringify(row.sanitizedMetadata)}
          </p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-panel border border-border-hairline bg-ivory-elevated p-4 text-caption text-ink-secondary">
        Audit records store only redacted non-secret metadata and hashed network identifiers. Administrative deletion of audit logs is disabled.
      </div>

      <form
        onSubmit={handleFilterSubmit}
        className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial sm:grid-cols-2 lg:grid-cols-4"
      >
        <FormField id="audit-action" label="Action Filter">
          {(props) => (
            <Input
              {...props}
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              placeholder="staff_auth / staff_roles"
            />
          )}
        </FormField>

        <FormField id="audit-resource" label="Resource Type">
          {(props) => (
            <Select
              {...props}
              value={resourceFilter}
              onChange={(e) => setResourceFilter(e.target.value)}
              options={[
                { value: '', label: 'All Resource Types' },
                { value: 'staff_account', label: 'staff_account' },
                { value: 'staff_session', label: 'staff_session' },
                { value: 'appointment', label: 'appointment' },
                { value: 'hospital_settings', label: 'hospital_settings' },
              ]}
            />
          )}
        </FormField>

        <FormField id="audit-outcome" label="Outcome">
          {(props) => (
            <Select
              {...props}
              value={outcomeFilter}
              onChange={(e) => setOutcomeFilter(e.target.value)}
              options={[
                { value: '', label: 'All Outcomes' },
                { value: 'success', label: 'success' },
                { value: 'denied', label: 'denied' },
                { value: 'error', label: 'error' },
              ]}
            />
          )}
        </FormField>

        <FormField id="audit-corr" label="Correlation ID">
          {(props) => (
            <Input
              {...props}
              value={correlationFilter}
              onChange={(e) => setCorrelationFilter(e.target.value)}
              placeholder="Exact correlation UUID"
            />
          )}
        </FormField>

        <div className="sm:col-span-2 lg:col-span-4">
          <Button
            type="submit"
            variant="secondary"
            size="md"
            leftIcon={<Search className="h-4 w-4" />}
          >
            Query Audit Events
          </Button>
        </div>
      </form>

      <AdminDataTable
        caption="Sanitised Elite Hospital audit trail"
        columns={columns}
        rows={items}
        getRowKey={(r) => r.id}
        loading={loading}
        errorMessage={errorMsg}
        emptyTitle="No audit events match filter criteria"
        emptyDescription="Broaden filter criteria or confirm database connectivity."
        totalCount={totalCount}
        limit={PAGE_SIZE}
        offset={offset}
        locale={locale}
        onPageChange={(next) => {
          void loadLogs(next);
        }}
        onRetry={() => {
          void loadLogs(offset);
        }}
      />
    </div>
  );
}
