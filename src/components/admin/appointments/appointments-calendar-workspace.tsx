'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type {
  AdminCalendarEventDTO,
  AdminCalendarScheduleSummaryDTO,
} from '@/domain/appointments/types';
import { addCalendarDaysIso } from '@/lib/date-time/hospital-time';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import { fetchAdminCalendarWindow } from '@/lib/api/admin-reception-contracts';
import type { LocalizedText } from '@/types/i18n';
import { Button } from '@/components/ui/button';
import { StatusIndicator } from '@/components/ui/badge';
import { AppointmentStatusBadge } from './appointment-status-badge';

export interface AppointmentsCalendarWorkspaceProps {
  readonly caller: AuthenticatedStaffContext;
  readonly initialDateIso: string;
  readonly initialData: {
    readonly viewMode: 'day' | 'week' | 'month';
    readonly dateFromIso: string;
    readonly dateToIso: string;
    readonly dates: ReadonlyArray<string>;
    readonly events: ReadonlyArray<AdminCalendarEventDTO>;
    readonly scheduleSummaries: ReadonlyArray<AdminCalendarScheduleSummaryDTO>;
    readonly specialities: ReadonlyArray<{
      readonly id: string;
      readonly slug: string;
      readonly name: LocalizedText;
    }>;
    readonly consultants: ReadonlyArray<{
      readonly id: string;
      readonly displayName: string;
    }>;
  };
}

export function AppointmentsCalendarWorkspace({
  caller,
  initialDateIso,
  initialData,
}: AppointmentsCalendarWorkspaceProps) {
  const { locale } = useLanguage();
  const isConsultantScoped =
    !caller.permissions.includes('appointments.read') &&
    caller.permissions.includes('appointments.read_assigned');

  const [data, setData] = useState(initialData);
  const [dateIso, setDateIso] = useState(initialDateIso);
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>(
    initialData.viewMode,
  );
  const [specialityId, setSpecialityId] = useState('');
  const [consultantId, setConsultantId] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCalendar = async (params: {
    readonly nextDateIso?: string;
    readonly nextViewMode?: 'day' | 'week' | 'month';
    readonly nextSpecId?: string;
    readonly nextConsultantId?: string;
  }) => {
    const targetDate = params.nextDateIso ?? dateIso;
    const targetView = params.nextViewMode ?? viewMode;
    const targetSpec = params.nextSpecId ?? specialityId;
    const targetConsultant = params.nextConsultantId ?? consultantId;

    setLoading(true);
    setErrorMsg(null);
    try {
      const next = await fetchAdminCalendarWindow({
        dateIso: targetDate,
        viewMode: targetView,
        specialityId: targetSpec || undefined,
        consultantId: targetConsultant || undefined,
      });
      setData(next);
      setDateIso(targetDate);
      setViewMode(targetView);
      setSpecialityId(targetSpec);
      setConsultantId(targetConsultant);
    } catch (err) {
      setErrorMsg(mapAdminApiError(err, locale).message);
    } finally {
      setLoading(false);
    }
  };

  const shiftDate = (delta: number) => {
    const days =
      viewMode === 'day' ? delta : viewMode === 'week' ? delta * 7 : delta * 28;
    void loadCalendar({ nextDateIso: addCalendarDaysIso(dateIso, days) });
  };

  const renderAvailabilityTone = (
    state: AdminCalendarScheduleSummaryDTO['sessions'][number]['availabilityState'],
  ) => {
    if (state === 'available') return 'emerald' as const;
    if (state === 'closed' || state === 'unavailable') return 'emergency' as const;
    if (state === 'full') return 'gold' as const;
    return 'neutral' as const;
  };

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-editorial border border-emergency-red/30 bg-emergency-soft p-4 text-body-sm text-navy-brand"
        >
          {errorMsg}
        </div>
      )}

      {/* Calendar Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-4 shadow-editorial">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={loading}
            onClick={() => shiftDate(-1)}
            aria-label="Previous calendar period"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <input
            type="date"
            aria-label="Select calendar IST date"
            value={dateIso}
            onChange={(e) => void loadCalendar({ nextDateIso: e.target.value })}
            className="min-h-[40px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
          />
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={loading}
            onClick={() => shiftDate(1)}
            aria-label="Next calendar period"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>

          <div className="ml-2 inline-flex rounded-editorial border border-border-hairline bg-ivory-elevated p-0.5">
            {(['day', 'week', 'month'] as const).map((vm) => (
              <button
                key={vm}
                type="button"
                onClick={() => void loadCalendar({ nextViewMode: vm })}
                className={
                  viewMode === vm
                    ? 'rounded px-3 py-1.5 text-caption font-semibold bg-emerald-brand text-clinical-white'
                    : 'rounded px-3 py-1.5 text-caption font-medium text-ink-secondary hover:text-navy-brand'
                }
              >
                {vm.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by speciality"
            value={specialityId}
            onChange={(e) => void loadCalendar({ nextSpecId: e.target.value })}
            className="min-h-[40px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
          >
            <option value="">All Specialities</option>
            {data.specialities.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name[locale]}
              </option>
            ))}
          </select>

          {!isConsultantScoped && (
            <select
              aria-label="Filter by consultant"
              value={consultantId}
              onChange={(e) =>
                void loadCalendar({ nextConsultantId: e.target.value })
              }
              className="min-h-[40px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
            >
              <option value="">All Consultants</option>
              {data.consultants.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.displayName}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Period Header */}
      <div className="flex items-center justify-between px-1 text-caption text-ink-secondary">
        <span className="inline-flex items-center gap-1.5 font-semibold text-navy-brand">
          <CalendarDays className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
          IST Window: {data.dateFromIso} to {data.dateToIso}
        </span>
        <span>{data.events.length} active confirmed consultations shown</span>
      </div>

      {/* Month Compact Grid View */}
      {viewMode === 'month' ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-7">
          {data.dates.map((dIso) => {
            const dayEvents = data.events.filter((e) => e.dateIso === dIso);
            return (
              <button
                key={dIso}
                type="button"
                onClick={() =>
                  void loadCalendar({ nextDateIso: dIso, nextViewMode: 'day' })
                }
                className="flex min-h-[110px] flex-col justify-between rounded-panel border border-border-hairline bg-clinical-white p-3 text-left shadow-editorial hover:border-emerald-brand"
              >
                <span className="font-mono text-caption font-semibold text-navy-brand">
                  {dIso}
                </span>
                <div>
                  <p className="font-heading text-title-sm font-semibold text-emerald-brand">
                    {dayEvents.length}
                  </p>
                  <p className="text-[0.7rem] text-ink-muted">confirmed bookings</p>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* Day / Week Schedule Grid */
        <div className="space-y-4">
          {data.scheduleSummaries.length === 0 ? (
            <div className="rounded-panel border border-border-hairline bg-clinical-white p-8 text-center text-body-sm text-ink-muted">
              No active consultant OPD schedules matched the selected filters.
            </div>
          ) : (
            data.scheduleSummaries.map((row) => (
              <section
                key={`${row.consultantId}:${row.dateIso}`}
                className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-3">
                  <div>
                    <h2 className="font-heading text-body font-semibold text-navy-brand">
                      {row.consultantName} · {row.dateIso}
                    </h2>
                    <p className="text-caption text-ink-secondary">
                      {row.specialityName?.[locale] ?? 'Speciality'}
                      {row.closureNotice ? ` · ${row.closureNotice}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {row.sessions.map((sess) => (
                      <div
                        key={sess.sessionId}
                        className="flex items-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-3 py-1.5 text-caption"
                      >
                        <span className="font-semibold uppercase text-navy-brand">
                          {sess.sessionId}
                        </span>
                        <span className="text-ink-muted">
                          ({sess.startTime24}–{sess.endTime24})
                        </span>
                        <StatusIndicator
                          label={
                            sess.approvedCapacity !== null
                              ? `${sess.activeAllocationCount}/${sess.approvedCapacity} · ${sess.availabilityState}`
                              : `${sess.activeAllocationCount} booked · ${sess.availabilityState}`
                          }
                          tone={renderAvailabilityTone(sess.availabilityState)}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {row.events.length === 0 ? (
                  <p className="pt-3 text-caption text-ink-muted">
                    No active consultations scheduled on {row.dateIso}.
                  </p>
                ) : (
                  <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {row.events.map((evt) => (
                      <li key={evt.appointmentId}>
                        <Link
                          href={`/admin/appointments/${evt.appointmentId}`}
                          className="block rounded-editorial border border-border-hairline bg-ivory-elevated p-3 transition-colors hover:border-emerald-brand"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-caption font-semibold text-navy-brand">
                              {evt.startTimeIst}–{evt.endTimeIst} IST
                            </span>
                            <AppointmentStatusBadge status={evt.status} locale={locale} />
                          </div>
                          <p className="mt-1 font-medium text-navy-brand">
                            {evt.patientName}
                          </p>
                          <p className="text-caption text-ink-muted">
                            {evt.referenceCode} · {evt.maskedPhone}
                            {evt.queueNumber !== null ? ` · Token #${evt.queueNumber}` : ''}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))
          )}
        </div>
      )}
    </div>
  );
}
