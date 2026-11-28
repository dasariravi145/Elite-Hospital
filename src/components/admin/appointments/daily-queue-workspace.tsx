'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCircle2, UserCheck } from 'lucide-react';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type {
  AdminAppointmentListItemDTO,
  AppointmentLifecycleStatus,
  AppointmentQueueStatus,
} from '@/domain/appointments/types';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import {
  checkInAdminAppointmentApi,
  completeAdminAppointmentApi,
  fetchAdminDailyQueue,
} from '@/lib/api/admin-reception-contracts';
import type { LocalizedText } from '@/types/i18n';
import { Button } from '@/components/ui/button';
import { QueueStatusBadge, formatIstTimestamp } from './appointment-status-badge';

export interface DailyQueueRowDTO {
  readonly queueEntryId: string;
  readonly queueVersion: number;
  readonly queueNumber: number;
  readonly queueStatus: AppointmentQueueStatus;
  readonly sessionId: 'morning' | 'evening';
  readonly checkedInAtIso: string;
  readonly calledAtIso: string | null;
  readonly completedAtIso: string | null;
  readonly appointmentId: string;
  readonly appointmentVersion: number;
  readonly appointmentStatus: AppointmentLifecycleStatus;
  readonly referenceCode: string;
  readonly patientName: string;
  readonly maskedPhone: string;
  readonly specialityName: LocalizedText | null;
  readonly consultantId: string | null;
  readonly consultantDisplayName: string | null;
  readonly confirmedStartAtIso: string | null;
  readonly confirmedEndAtIso: string | null;
}

export function DailyQueueWorkspace({
  caller,
  initialData,
}: {
  readonly caller: AuthenticatedStaffContext;
  readonly initialData: {
    readonly queueDateIst: string;
    readonly queueRows: ReadonlyArray<DailyQueueRowDTO>;
    readonly awaitingCheckIn: ReadonlyArray<AdminAppointmentListItemDTO>;
    readonly consultants: ReadonlyArray<{
      readonly id: string;
      readonly displayName: string;
    }>;
  };
}) {
  const { locale } = useLanguage();
  const perms = new Set(caller.permissions);

  const [data, setData] = useState(initialData);
  const [sessionId, setSessionId] = useState<'morning' | 'evening' | ''>('');
  const [consultantId, setConsultantId] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    readonly tone: 'emerald' | 'emergency';
    readonly text: string;
  } | null>(null);

  const reloadQueue = async (
    nextSess: 'morning' | 'evening' | '' = sessionId,
    nextCons = consultantId,
  ) => {
    setBusy(true);
    try {
      const next = await fetchAdminDailyQueue({
        queueDateIst: data.queueDateIst,
        sessionId: nextSess || undefined,
        consultantId: nextCons || undefined,
      });
      setData(next);
    } catch (err) {
      setFeedback({
        tone: 'emergency',
        text: mapAdminApiError(err, locale).message,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAction = async (
    fn: () => Promise<unknown>,
    successMsg: string,
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      setFeedback({ tone: 'emerald', text: successMsg });
      await reloadQueue();
    } catch (err) {
      setFeedback({
        tone: 'emergency',
        text: mapAdminApiError(err, locale).message,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role={feedback.tone === 'emergency' ? 'alert' : 'status'}
          className={
            feedback.tone === 'emerald'
              ? 'rounded-editorial border border-emerald-brand/30 bg-emerald-brand/10 p-4 text-body-sm font-medium text-navy-brand'
              : 'rounded-editorial border border-emergency-red/30 bg-emergency-soft p-4 text-body-sm font-medium text-navy-brand'
          }
        >
          {feedback.text}
        </div>
      )}

      {/* Queue Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border-hairline bg-clinical-white p-4 shadow-editorial">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-heading text-body-sm font-semibold text-navy-brand">
            IST Queue Date: {data.queueDateIst}
          </span>
          <select
            aria-label="Filter queue by session"
            value={sessionId}
            onChange={(e) => {
              const v = e.target.value as 'morning' | 'evening' | '';
              setSessionId(v);
              void reloadQueue(v, consultantId);
            }}
            className="min-h-[38px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
          >
            <option value="">All OPD Sessions</option>
            <option value="morning">Morning OPD</option>
            <option value="evening">Evening OPD</option>
          </select>

          <select
            aria-label="Filter queue by consultant"
            value={consultantId}
            onChange={(e) => {
              const v = e.target.value;
              setConsultantId(v);
              void reloadQueue(sessionId, v);
            }}
            className="min-h-[38px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
          >
            <option value="">All Consultants</option>
            {data.consultants.map((c) => (
              <option key={c.id} value={c.id}>
                {c.displayName}
              </option>
            ))}
          </select>
        </div>

        <Button
          type="button"
          variant="outline"
          size="md"
          isLoading={busy}
          onClick={() => void reloadQueue()}
        >
          Refresh Queue
        </Button>
      </div>

      {/* Section 1: Active Checked-In Queue Tokens */}
      <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          Checked-In Consultation Queue ({data.queueRows.length})
        </h2>

        {data.queueRows.length === 0 ? (
          <p className="mt-4 text-body-sm text-ink-muted">
            No checked-in OPD tokens recorded yet for {data.queueDateIst}.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {data.queueRows.map((row) => (
              <div
                key={row.queueEntryId}
                className="flex flex-col justify-between gap-3 rounded-editorial border border-border-hairline bg-ivory-elevated p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-8 min-w-[44px] items-center justify-center rounded-editorial bg-navy-brand px-2.5 font-mono text-body-sm font-bold text-gold-brand">
                        #{row.queueNumber}
                      </span>
                      <span className="font-medium text-navy-brand">
                        {row.patientName}
                      </span>
                      <QueueStatusBadge status={row.queueStatus} />
                    </div>
                    <p className="mt-1 text-caption text-ink-secondary">
                      {row.referenceCode} · {row.maskedPhone} ·{' '}
                      {row.consultantDisplayName ?? 'Consultant'} ({row.sessionId})
                    </p>
                    <p className="text-[0.72rem] text-ink-muted">
                      Checked in {formatIstTimestamp(row.checkedInAtIso)}
                      {row.calledAtIso ? ` · Called ${formatIstTimestamp(row.calledAtIso)}` : ''}
                    </p>
                  </div>

                  <Link
                    href={`/admin/appointments/${row.appointmentId}`}
                    className="text-caption font-semibold text-emerald-brand hover:underline"
                  >
                    Dossier
                  </Link>
                </div>

                <div className="flex flex-wrap justify-end gap-2 border-t border-border-hairline pt-2.5">
                  {row.queueStatus === 'CHECKED_IN' &&
                    perms.has('appointments.check_in') && (
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        disabled={busy}
                        onClick={() =>
                          void handleAction(
                            () =>
                              checkInAdminAppointmentApi(row.appointmentId, {
                                action: 'call_queue',
                                expectedVersion: row.queueVersion,
                              }),
                            `Token #${row.queueNumber} called to consultation room.`,
                          )
                        }
                      >
                        <Bell className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Call Patient
                      </Button>
                    )}

                  {(row.queueStatus === 'CHECKED_IN' ||
                    row.queueStatus === 'CALLED') &&
                    perms.has('appointments.complete') && (
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        disabled={busy}
                        onClick={() =>
                          void handleAction(
                            () =>
                              completeAdminAppointmentApi(row.appointmentId, {
                                outcome: 'COMPLETED',
                                expectedVersion: row.appointmentVersion,
                              }),
                            `Token #${row.queueNumber} marked COMPLETED.`,
                          )
                        }
                      >
                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Complete
                      </Button>
                    )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 2: Confirmed Today Awaiting Check-In */}
      <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          Confirmed Today Awaiting Arrival ({data.awaitingCheckIn.length})
        </h2>

        {data.awaitingCheckIn.length === 0 ? (
          <p className="mt-4 text-body-sm text-ink-muted">
            No confirmed appointments currently awaiting check-in for {data.queueDateIst}.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-border-hairline">
            {data.awaitingCheckIn.map((appt) => (
              <div
                key={appt.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium text-navy-brand">
                    {appt.patientSummary.fullName}{' '}
                    <span className="font-mono text-caption text-ink-muted">
                      ({appt.referenceCode} · {appt.patientSummary.maskedPhone})
                    </span>
                  </p>
                  <p className="text-caption text-ink-secondary">
                    {appt.consultantDisplayName ?? 'Consultant'} ·{' '}
                    {formatIstTimestamp(appt.confirmedStartAtIso)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {perms.has('appointments.check_in') && (
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      disabled={busy}
                      onClick={() =>
                        void handleAction(
                          () =>
                            checkInAdminAppointmentApi(appt.id, {
                              action: 'check_in',
                              expectedVersion: appt.version,
                            }),
                          `${appt.referenceCode} checked in cleanly.`,
                        )
                      }
                    >
                      <UserCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      Check In & Assign Token
                    </Button>
                  )}

                  {perms.has('appointments.complete') && (
                    <Button
                      type="button"
                      variant="outline"
                      size="md"
                      disabled={busy}
                      onClick={() =>
                        void handleAction(
                          () =>
                            completeAdminAppointmentApi(appt.id, {
                              outcome: 'NO_SHOW',
                              expectedVersion: appt.version,
                            }),
                          `${appt.referenceCode} marked No-Show.`,
                        )
                      }
                    >
                      Mark No-Show
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
