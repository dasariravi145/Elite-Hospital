'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Filter, Search, Shield } from 'lucide-react';
import {
  ENQUIRY_CATEGORY_LABELS,
  ENQUIRY_STATUS_LABELS,
} from '@/domain/appointments/reception-rules';
import {
  ENQUIRY_CATEGORY_CODES,
  ENQUIRY_STATUS_CODES,
  type AdminEnquiryListItemDTO,
  type EnquiryCategoryCode,
  type EnquiryStatusCode,
} from '@/domain/appointments/types';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import { fetchAdminEnquiriesDirectory } from '@/lib/api/admin-reception-contracts';
import { AdminDataTable, type AdminTableColumn } from '@/components/admin/admin-data-table';
import { Button } from '@/components/ui/button';
import { EnquiryStatusBadge, formatIstTimestamp } from '@/components/admin/appointments/appointment-status-badge';

export function EnquiriesDirectoryWorkspace({
  initialData,
}: {
  readonly initialData: {
    readonly items: ReadonlyArray<AdminEnquiryListItemDTO>;
    readonly totalCount: number;
    readonly assignableStaff: ReadonlyArray<{
      readonly id: string;
      readonly fullName: string;
      readonly roleCodes: ReadonlyArray<string>;
    }>;
  };
}) {
  const { locale } = useLanguage();

  const [data, setData] = useState(initialData);
  const [status, setStatus] = useState<EnquiryStatusCode | ''>('');
  const [category, setCategory] = useState<EnquiryCategoryCode | ''>('');
  const [assignedStaffId, setAssignedStaffId] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const limit = 20;

  const loadDirectory = async (targetOffset = 0) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const next = await fetchAdminEnquiriesDirectory({
        status: status || undefined,
        category: category || undefined,
        assignedStaffId: assignedStaffId || undefined,
        search: search.trim() || undefined,
        limit,
        offset: targetOffset,
      });
      setData(next);
      setOffset(targetOffset);
    } catch (err) {
      setErrorMsg(mapAdminApiError(err, locale).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loadDirectory(0);
  };

  const columns: ReadonlyArray<AdminTableColumn<AdminEnquiryListItemDTO>> = [
    {
      key: 'ref',
      header: 'Reference',
      renderCell: (row) => (
        <Link
          href={`/admin/enquiries/${row.id}`}
          className="font-mono text-caption font-semibold text-navy-brand hover:text-emerald-brand hover:underline"
        >
          {row.referenceCode}
        </Link>
      ),
    },
    {
      key: 'contact',
      header: 'Contact (Masked Directory Phone)',
      renderCell: (row) => (
        <div>
          <p className="font-medium text-navy-brand">{row.contactName}</p>
          <p className="font-mono text-caption text-ink-muted">{row.maskedPhone}</p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      renderCell: (row) => (
        <span className="text-caption font-medium text-navy-brand">
          {ENQUIRY_CATEGORY_LABELS[row.category]?.[locale] ?? row.category}
        </span>
      ),
    },
    {
      key: 'assignee',
      header: 'Assigned Staff',
      renderCell: (row) => (
        <span className="text-caption text-ink-secondary">
          {row.assignedStaffName ?? 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status & Timestamp',
      renderCell: (row) => (
        <div>
          <EnquiryStatusBadge status={row.status} />
          <p className="mt-1 text-[0.72rem] text-ink-muted">
            {formatIstTimestamp(row.createdAtIso)}
          </p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      renderCell: (row) => (
        <Link
          href={`/admin/enquiries/${row.id}`}
          className="inline-flex min-h-[36px] items-center rounded-editorial border border-border-hairline px-3 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
        >
          Open Dossier
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2.5 rounded-panel border border-border-hairline bg-clinical-white p-4 text-caption text-ink-secondary shadow-editorial">
        <Shield className="h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
        <span>
          Contact details are masked in directory listings; authorised staff open individual enquiries to inspect message context and log responses.
        </span>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-4 shadow-editorial sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search enquiry reference or name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ENQ-... or contact name"
            className="min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated pl-9 pr-3 text-body-sm"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value as EnquiryStatusCode | '')}
          className="min-h-[40px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
        >
          <option value="">All Statuses</option>
          {ENQUIRY_STATUS_CODES.map((st) => (
            <option key={st} value={st}>
              {ENQUIRY_STATUS_LABELS[st][locale]}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) =>
            setCategory(e.target.value as EnquiryCategoryCode | '')
          }
          className="min-h-[40px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
        >
          <option value="">All Categories</option>
          {ENQUIRY_CATEGORY_CODES.map((cat) => (
            <option key={cat} value={cat}>
              {ENQUIRY_CATEGORY_LABELS[cat][locale]}
            </option>
          ))}
        </select>

        {data.assignableStaff.length > 0 ? (
          <select
            aria-label="Filter by assigned staff"
            value={assignedStaffId}
            onChange={(e) => setAssignedStaffId(e.target.value)}
            className="min-h-[40px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
          >
            <option value="">Any Coordinator</option>
            {data.assignableStaff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName}
              </option>
            ))}
          </select>
        ) : (
          <div />
        )}

        <Button type="submit" variant="primary" size="md" isLoading={loading}>
          <Filter className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Apply Filters
        </Button>
      </form>

      <AdminDataTable
        caption="Non-medical hospital enquiry queue"
        columns={columns}
        rows={data.items}
        getRowKey={(r) => r.id}
        loading={loading}
        errorMessage={errorMsg}
        emptyTitle="No matching enquiries found"
        emptyDescription="No enquiries currently match the selected filter criteria."
        totalCount={data.totalCount}
        limit={limit}
        offset={offset}
        locale={locale}
        onPageChange={(nextOffset) => void loadDirectory(nextOffset)}
        onRetry={() => void loadDirectory(offset)}
      />
    </div>
  );
}
