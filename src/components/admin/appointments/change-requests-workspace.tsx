'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type {
  AppointmentLifecycleStatus,
  ConsultationSessionPreference,
  PatientChangeRequestStatus,
  PatientChangeRequestType,
} from '@/domain/appointments/types';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import {
  fetchAdminChangeRequests,
  reviewAdminChangeRequestApi,
} from '@/lib/api/admin-reception-contracts';
import type { LocalizedText } from '@/types/i18n';
import { AdminConfirmDialog } from '@/components/admin/admin-confirm-dialog';
import { AdminDataTable, type AdminTableColumn } from '@/components/admin/admin-data-table';
import { Button } from '@/components/ui/button';
import { StatusIndicator } from '@/components/ui/badge';
import { AppointmentStatusBadge, formatIstTimestamp } from './appointment-status-badge';

export interface ChangeRequestListRow {
  readonly id: string;
  readonly appointmentId: string;
  readonly referenceCode: string;
  readonly appointmentStatus: AppointmentLifecycleStatus;
  readonly requestType: PatientChangeRequestType;
  readonly status: PatientChangeRequestStatus;
  readonly requestedAlternativeDate: string | null;
  readonly requestedAlternativeSession: ConsultationSessionPreference | null;
  readonly patientName: string;
  readonly maskedPhone: string;
  readonly specialityName: LocalizedText | null;
  readonly consultantDisplayName: string | null;
  readonly currentPreferredDate: string;
  readonly currentConfirmedStartAtIso: string | null;
  readonly createdAtIso: string;
  readonly reviewedAtIso: string | null;
  readonly changeRequestVersion: number;
  readonly appointmentVersion: number;
}

export function ChangeRequestsWorkspace({
  caller,
  initialData,
}: {
  readonly caller: AuthenticatedStaffContext;
  readonly initialData: {
    readonly items: ReadonlyArray<ChangeRequestListRow>;
    readonly totalCount: number;
  };
}) {
  const { locale } = useLanguage();
  const perms = new Set(caller.permissions);

  const [data, setData] = useState(initialData);
  const [statusFilter, setStatusFilter] = useState<
    PatientChangeRequestStatus | ''
  >('PENDING');
  const [typeFilter, setTypeFilter] = useState<PatientChangeRequestType | ''>('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    readonly row: ChangeRequestListRow;
    readonly decision: 'approve' | 'decline';
  } | null>(null);
  const limit = 20;

  const reload = async (
    targetOffset = offset,
    nextStatus: PatientChangeRequestStatus | '' = statusFilter,
    nextType: PatientChangeRequestType | '' = typeFilter,
  ) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const next = await fetchAdminChangeRequests({
        status: nextStatus || undefined,
        requestType: nextType || undefined,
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

  const executeReview = async () => {
    if (!pendingAction) return;
    const { row, decision } = pendingAction;
    setLoading(true);
    setErrorMsg(null);
    try {
      await reviewAdminChangeRequestApi(row.id, {
        expectedChangeRequestVersion: row.changeRequestVersion,
        expectedAppointmentVersion: row.appointmentVersion,
        decision,
      });
      setPendingAction(null);
      await reload(offset);
    } catch (err) {
      setErrorMsg(mapAdminApiError(err, locale).message);
      setPendingAction(null);
    } finally {
      setLoading(false);
    }
  };

  const columns: ReadonlyArray<AdminTableColumn<ChangeRequestListRow>> = [
    {
      key: 'ref',
      header: 'Reference & Type',
      renderCell: (row) => (
        <div>
          <Link
            href={`/admin/appointments/${row.appointmentId}`}
            className="font-mono text-caption font-semibold text-navy-brand hover:text-emerald-brand hover:underline"
          >
            {row.referenceCode}
          </Link>
          <p className="text-[0.72rem] font-medium text-ink-secondary">
            {row.requestType === 'CANCELLATION_REQUEST'
              ? 'Cancellation Request'
              : 'Reschedule Request'}
          </p>
        </div>
      ),
    },
    {
      key: 'patient',
      header: 'Patient & Department',
      renderCell: (row) => (
        <div>
          <p className="font-medium text-navy-brand">{row.patientName}</p>
          <p className="font-mono text-caption text-ink-muted">{row.maskedPhone}</p>
          <p className="text-[0.72rem] text-ink-secondary">
            {row.specialityName?.[locale] ?? 'Speciality'}{' '}
            {row.consultantDisplayName ? `· ${row.consultantDisplayName}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'details',
      header: 'Current Booking vs Requested Alternative',
      renderCell: (row) => (
        <div className="space-y-0.5 text-caption">
          <p className="text-navy-brand">
            Current: {row.currentConfirmedStartAtIso ? formatIstTimestamp(row.currentConfirmedStartAtIso) : row.currentPreferredDate}
          </p>
          {row.requestedAlternativeDate && (
            <p className="font-medium text-emerald-brand">
              Alternative: {row.requestedAlternativeDate} ({row.requestedAlternativeSession ?? 'ANY'})
            </p>
          )}
          <div className="pt-0.5">
            <AppointmentStatusBadge status={row.appointmentStatus} locale={locale} />
          </div>
        </div>
      ),
    },
    {
      key: 'crStatus',
      header: 'Request Status',
      renderCell: (row) => (
        <div>
          <StatusIndicator
            label={row.status}
            tone={
              row.status === 'PENDING'
                ? 'gold'
                : row.status === 'APPROVED'
                  ? 'emerald'
                  : 'neutral'
            }
          />
          <p className="mt-1 text-[0.72rem] text-ink-muted">
            {formatIstTimestamp(row.createdAtIso)}
          </p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      renderCell: (row) => {
        const canAct =
          row.status === 'PENDING' &&
          (row.requestType === 'CANCELLATION_REQUEST'
            ? perms.has('appointments.cancel')
            : perms.has('appointments.reschedule'));

        return (
          <div className="flex flex-wrap justify-end gap-2">
            {canAct && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setPendingAction({ row, decision: 'decline' })}
                >
                  Decline
                </Button>
                <Button
                  type="button"
                  variant={
                    row.requestType === 'CANCELLATION_REQUEST' ? 'emergency' : 'primary'
                  }
                  size="md"
                  onClick={() => setPendingAction({ row, decision: 'approve' })}
                >
                  Approve
                </Button>
              </>
            )}
            <Link
              href={`/admin/appointments/${row.appointmentId}`}
              className="inline-flex min-h-[36px] items-center rounded-editorial border border-border-hairline px-3 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
            >
              Manage Slot
            </Link>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border-hairline bg-clinical-white p-4 shadow-editorial">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter change request status"
            value={statusFilter}
            onChange={(e) => {
              const val = e.target.value as PatientChangeRequestStatus | '';
              setStatusFilter(val);
              void reload(0, val, typeFilter);
            }}
            className="min-h-[40px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending Only</option>
            <option value="APPROVED">Approved</option>
            <option value="DECLINED">Declined</option>
          </select>

          <select
            aria-label="Filter change request type"
            value={typeFilter}
            onChange={(e) => {
              const val = e.target.value as PatientChangeRequestType | '';
              setTypeFilter(val);
              void reload(0, statusFilter, val);
            }}
            className="min-h-[40px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
          >
            <option value="">All Request Types</option>
            <option value="CANCELLATION_REQUEST">Cancellation Requests</option>
            <option value="RESCHEDULE_REQUEST">Reschedule Requests</option>
          </select>
        </div>

        <Link
          href="/admin/appointments"
          className="inline-flex min-h-[38px] items-center rounded-editorial border border-border-hairline px-3 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
        >
          Back to Directory
        </Link>
      </div>

      <AdminDataTable
        caption="Patient reschedule and cancellation change request queue"
        columns={columns}
        rows={data.items}
        getRowKey={(r) => r.id}
        loading={loading}
        errorMessage={errorMsg}
        emptyTitle="No matching change requests"
        emptyDescription="All selected reschedule or cancellation requests have been resolved."
        totalCount={data.totalCount}
        limit={limit}
        offset={offset}
        locale={locale}
        onPageChange={(nextOffset) => void reload(nextOffset)}
        onRetry={() => void reload(offset)}
      />

      <AdminConfirmDialog
        open={pendingAction !== null}
        onClose={() => setPendingAction(null)}
        onConfirm={() => void executeReview()}
        isSubmitting={loading}
        tone={
          pendingAction?.decision === 'approve' &&
          pendingAction.row.requestType === 'CANCELLATION_REQUEST'
            ? 'emergency'
            : 'primary'
        }
        title={
          pendingAction?.decision === 'approve'
            ? pendingAction.row.requestType === 'CANCELLATION_REQUEST'
              ? 'Approve Patient Cancellation & Release Slot?'
              : 'Approve Patient Reschedule Request?'
            : 'Decline Change Request?'
        }
        description={
          pendingAction?.decision === 'approve' &&
          pendingAction.row.requestType === 'CANCELLATION_REQUEST'
            ? 'Approving cancellation transitions the booking to CANCELLED, releases its slot allocation immediately, and revokes patient access tokens.'
            : pendingAction?.decision === 'approve'
              ? 'Approving marks this reschedule request approved so reception can propose or allocate the new date without prematurely releasing existing slots.'
              : 'Declining keeps the existing appointment schedule unchanged.'
        }
        confirmLabel={
          pendingAction?.decision === 'approve' ? 'Confirm Approval' : 'Confirm Decline'
        }
      />
    </div>
  );
}
