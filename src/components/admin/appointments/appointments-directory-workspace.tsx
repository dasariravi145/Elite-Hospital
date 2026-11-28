'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { CalendarPlus, Filter, Search, Shield } from 'lucide-react';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { REQUEST_SOURCE_LABELS } from '@/domain/appointments/reception-rules';
import {
  APPOINTMENT_LIFECYCLE_STATUSES,
  APPOINTMENT_REQUEST_SOURCES,
  CONSULTATION_SESSION_PREFERENCES,
  type AdminAppointmentListItemDTO,
  type AppointmentLifecycleStatus,
  type AppointmentRequestSource,
  type ConsultationSessionPreference,
} from '@/domain/appointments/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import { fetchAdminAppointmentsDirectory } from '@/lib/api/admin-reception-contracts';
import type { LocalizedText } from '@/types/i18n';
import { AdminDataTable, type AdminTableColumn } from '@/components/admin/admin-data-table';
import { Button } from '@/components/ui/button';
import { StatusIndicator } from '@/components/ui/badge';
import { AppointmentStatusBadge, formatIstTimestamp } from './appointment-status-badge';

export interface AppointmentsDirectoryWorkspaceProps {
  readonly caller: AuthenticatedStaffContext;
  readonly initialMode?: 'all' | 'requests_triage';
  readonly initialData: {
    readonly items: ReadonlyArray<AdminAppointmentListItemDTO>;
    readonly totalCount: number;
    readonly specialities: ReadonlyArray<{
      readonly id: string;
      readonly slug: string;
      readonly name: LocalizedText;
    }>;
    readonly consultants: ReadonlyArray<{
      readonly id: string;
      readonly displayName: string;
      readonly primarySpecialityId: string;
      readonly additionalSpecialityIds: ReadonlyArray<string>;
    }>;
    readonly scopeMode: 'full' | 'consultant_scoped';
  };
}

export function AppointmentsDirectoryWorkspace({
  caller,
  initialMode = 'all',
  initialData,
}: AppointmentsDirectoryWorkspaceProps) {
  const { locale } = useLanguage();
  const isTe = locale === 'te';
  const perms = new Set(caller.permissions);

  const [data, setData] = useState(initialData);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AppointmentLifecycleStatus | ''>(
    initialMode === 'requests_triage' ? 'REQUESTED' : '',
  );
  const [sourceFilter, setSourceFilter] = useState<AppointmentRequestSource | ''>('');
  const [specialityFilter, setSpecialityFilter] = useState('');
  const [consultantFilter, setConsultantFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [sessionFilter, setSessionFilter] = useState<
    ConsultationSessionPreference | ''
  >('');
  const [onlyPendingChanges, setOnlyPendingChanges] = useState(false);
  const [onlyUnassigned, setOnlyUnassigned] = useState(
    initialMode === 'requests_triage',
  );
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const limit = 20;

  const loadDirectory = useCallback(
    async (targetOffset: number) => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const next = await fetchAdminAppointmentsDirectory({
          search: search.trim() || undefined,
          status: statusFilter || undefined,
          requestSource: sourceFilter || undefined,
          specialityId: specialityFilter || undefined,
          consultantId: consultantFilter || undefined,
          preferredDate: dateFilter || undefined,
          session: sessionFilter || undefined,
          onlyPendingChangeRequests: onlyPendingChanges || undefined,
          onlyUnassigned: onlyUnassigned || undefined,
          limit,
          offset: targetOffset,
        });
        setData(next);
        setOffset(targetOffset);
      } catch (err) {
        const mapped = mapAdminApiError(err, locale);
        setErrorMessage(mapped.message);
      } finally {
        setLoading(false);
      }
    },
    [
      consultantFilter,
      dateFilter,
      locale,
      onlyPendingChanges,
      onlyUnassigned,
      search,
      sessionFilter,
      sourceFilter,
      specialityFilter,
      statusFilter,
    ],
  );

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  const handleFilterSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loadDirectory(0);
  };

  const columns: ReadonlyArray<AdminTableColumn<AdminAppointmentListItemDTO>> = [
    {
      key: 'reference',
      header: isTe ? 'రిఫరెన్స్ & మూలం' : 'Reference & Source',
      renderCell: (row) => (
        <div className="space-y-1">
          <Link
            href={`/admin/appointments/${row.id}`}
            className="font-mono text-caption font-semibold text-navy-brand underline-offset-2 hover:text-emerald-brand hover:underline"
          >
            {row.referenceCode}
          </Link>
          <p className="text-[0.72rem] text-ink-muted">
            {REQUEST_SOURCE_LABELS[row.requestSource]?.[locale] ?? row.requestSource}
          </p>
        </div>
      ),
    },
    {
      key: 'patient',
      header: isTe ? 'రోగి & సంప్రదింపు' : 'Patient (Masked Directory Contact)',
      renderCell: (row) => (
        <div>
          <p className="font-medium text-navy-brand">{row.patientSummary.fullName}</p>
          <p className="font-mono text-caption text-ink-secondary">
            {row.patientSummary.maskedPhone}
          </p>
          {row.patientSummary.isRepresentedPatient && row.patientSummary.representativeName && (
            <p className="text-[0.72rem] text-ink-muted">
              Caregiver: {row.patientSummary.representativeName}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'department',
      header: isTe ? 'విభాగం & వైద్యులు' : 'Speciality & Consultant',
      renderCell: (row) => (
        <div>
          <p className="font-medium text-navy-brand">
            {row.specialityName?.[locale] ?? 'Speciality'}
          </p>
          <p className="text-caption text-ink-secondary">
            {row.consultantDisplayName ?? 'Pending consultant assignment'}
          </p>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: isTe ? 'తేదీ & ఓపీడీ సమయం (IST)' : 'Preferred / Confirmed IST Slot',
      renderCell: (row) => (
        <div className="space-y-0.5 text-caption">
          <p className="font-medium text-navy-brand">
            Pref: {row.preferredDate} ({row.preferredSession})
          </p>
          {row.confirmedStartAtIso ? (
            <p className="text-emerald-brand">
              Confirmed: {formatIstTimestamp(row.confirmedStartAtIso)}
            </p>
          ) : (
            <p className="text-ink-muted">Unconfirmed window</p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: isTe ? 'స్థితి' : 'Status',
      renderCell: (row) => (
        <div className="flex flex-col items-start gap-1">
          <AppointmentStatusBadge status={row.status} locale={locale} />
          {row.hasPendingChangeRequest && (
            <StatusIndicator label="Change Request Pending" tone="gold" />
          )}
          {row.hasPendingRescheduleProposal && (
            <StatusIndicator label="Proposal Pending Patient" tone="gold" />
          )}
          {row.queueEntry && (
            <StatusIndicator
              label={`Token #${row.queueEntry.queueNumber}`}
              tone="emerald"
            />
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: isTe ? 'చర్యలు' : 'Actions',
      align: 'right',
      renderCell: (row) => (
        <Link
          href={`/admin/appointments/${row.id}`}
          className="inline-flex min-h-[36px] items-center rounded-editorial border border-border-hairline bg-ivory-elevated px-3 py-1.5 text-caption font-semibold text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand"
        >
          {isTe ? 'వివరాలు తెరవండి' : 'Open Dossier'}
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top Action & Privacy Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border-hairline bg-clinical-white p-4 shadow-editorial">
        <div className="flex items-start gap-2.5 text-caption text-ink-secondary">
          <Shield className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
          <div>
            <p className="font-semibold text-navy-brand">
              {data.scopeMode === 'consultant_scoped'
                ? 'Scoped to Your Assigned Consultations Only'
                : ADMIN_UI_COPY.appointmentsOps.warnings.maskedContactDirectory[locale]}
            </p>
            <p className="text-ink-muted">
              Full telephone numbers are revealed strictly inside authorised appointment dossiers.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/appointments/requests"
            className="inline-flex min-h-[40px] items-center rounded-editorial border border-border-hairline px-3 py-2 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
          >
            New Requests Queue
          </Link>
          <Link
            href="/admin/appointments/change-requests"
            className="inline-flex min-h-[40px] items-center rounded-editorial border border-border-hairline px-3 py-2 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
          >
            Change Requests
          </Link>
          <Link
            href="/admin/appointments/calendar"
            className="inline-flex min-h-[40px] items-center rounded-editorial border border-border-hairline px-3 py-2 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
          >
            IST Calendar
          </Link>
          {perms.has('appointments.create') && (
            <Link
              href="/admin/appointments/new"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial bg-emerald-brand px-4 py-2 text-caption font-semibold text-clinical-white hover:bg-emerald-dark"
            >
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>Record Assisted Booking</span>
            </Link>
          )}
        </div>
      </div>

      {/* Filters Panel */}
      <form
        onSubmit={handleFilterSubmit}
        className="rounded-panel border border-border-hairline bg-clinical-white p-4 shadow-editorial"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="appt-search" className="block text-caption font-semibold text-navy-brand">
              Reference / Patient / Last 4
            </label>
            <div className="relative mt-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id="appt-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="EH-2026... or name"
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated pl-9 pr-3 text-body-sm text-navy-brand"
              />
            </div>
          </div>

          <div>
            <label htmlFor="appt-status" className="block text-caption font-semibold text-navy-brand">
              Lifecycle Status
            </label>
            <select
              id="appt-status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as AppointmentLifecycleStatus | '')
              }
              className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
            >
              <option value="">All Statuses</option>
              {APPOINTMENT_LIFECYCLE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="appt-speciality" className="block text-caption font-semibold text-navy-brand">
              Speciality
            </label>
            <select
              id="appt-speciality"
              value={specialityFilter}
              onChange={(e) => setSpecialityFilter(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
            >
              <option value="">All Specialities</option>
              {data.specialities.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name[locale]}
                </option>
              ))}
            </select>
          </div>

          {data.scopeMode === 'full' && (
            <div>
              <label htmlFor="appt-consultant" className="block text-caption font-semibold text-navy-brand">
                Consultant
              </label>
              <select
                id="appt-consultant"
                value={consultantFilter}
                onChange={(e) => setConsultantFilter(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
              >
                <option value="">All Consultants</option>
                {data.consultants.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="appt-source" className="block text-caption font-semibold text-navy-brand">
              Request Source
            </label>
            <select
              id="appt-source"
              value={sourceFilter}
              onChange={(e) =>
                setSourceFilter(e.target.value as AppointmentRequestSource | '')
              }
              className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
            >
              <option value="">All Sources</option>
              {APPOINTMENT_REQUEST_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {REQUEST_SOURCE_LABELS[src]?.[locale] ?? src}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="appt-date" className="block text-caption font-semibold text-navy-brand">
              Preferred Date (IST)
            </label>
            <input
              id="appt-date"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
            />
          </div>

          <div>
            <label htmlFor="appt-session" className="block text-caption font-semibold text-navy-brand">
              OPD Session
            </label>
            <select
              id="appt-session"
              value={sessionFilter}
              onChange={(e) =>
                setSessionFilter(e.target.value as ConsultationSessionPreference | '')
              }
              className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
            >
              <option value="">All Sessions</option>
              {CONSULTATION_SESSION_PREFERENCES.map((sess) => (
                <option key={sess} value={sess}>
                  {sess}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-end gap-2">
            <label className="inline-flex items-center gap-2 text-caption text-navy-brand">
              <input
                type="checkbox"
                checked={onlyPendingChanges}
                onChange={(e) => setOnlyPendingChanges(e.target.checked)}
                className="h-4 w-4 rounded border-border-hairline text-emerald-brand"
              />
              <span>Pending change request</span>
            </label>
            {data.scopeMode === 'full' && (
              <label className="inline-flex items-center gap-2 text-caption text-navy-brand">
                <input
                  type="checkbox"
                  checked={onlyUnassigned}
                  onChange={(e) => setOnlyUnassigned(e.target.checked)}
                  className="h-4 w-4 rounded border-border-hairline text-emerald-brand"
                />
                <span>Unassigned consultant only</span>
              </label>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-border-hairline pt-3">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => {
              setSearch('');
              setStatusFilter(initialMode === 'requests_triage' ? 'REQUESTED' : '');
              setSourceFilter('');
              setSpecialityFilter('');
              setConsultantFilter('');
              setDateFilter('');
              setSessionFilter('');
              setOnlyPendingChanges(false);
              setOnlyUnassigned(initialMode === 'requests_triage');
            }}
          >
            Reset Filters
          </Button>
          <Button type="submit" variant="primary" size="md" isLoading={loading}>
            <Filter className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Apply Filters
          </Button>
        </div>
      </form>

      {/* Directory Table */}
      <AdminDataTable
        caption="Authorised appointment requests and confirmed OPD directory"
        columns={columns}
        rows={data.items}
        getRowKey={(r) => r.id}
        loading={loading}
        errorMessage={errorMessage}
        emptyTitle="No matching appointments found"
        emptyDescription="Try widening the status, date, or consultant filter criteria."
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
