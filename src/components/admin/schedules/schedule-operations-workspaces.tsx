'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import type {
  AdminConsultantListItemDTO,
  ConsolidatedScheduleCalendarDTO,
  ConsultantLeaveReasonCategory,
  ConsultantLeaveRequestEntity,
  ConsultationCapacityRuleEntity,
  ScheduleConflictTaskEntity,
} from '@/domain/admin/consultant-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type {
  HospitalClosureEntity,
  HospitalSettingsRecord,
  ScheduleExceptionEntity,
  ScheduleExceptionType,
} from '@/domain/appointments/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import {
  createHospitalClosure,
  createScheduleException,
  fetchConsolidatedScheduleCalendar,
  fetchLeaveImpactPreview,
  patchHospitalClosure,
  patchScheduleConflictTask,
  postCapacityOrOpdSettings,
  postReviewLeaveRequest,
  submitAdminLeaveRequest,
} from '@/lib/api/admin-consultant-contracts';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function SchedulesOverviewWorkspace({
  context,
  openConflictCount,
  pendingLeaveCount,
  settings,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly openConflictCount: number;
  readonly pendingLeaveCount: number;
  readonly settings: HospitalSettingsRecord | null;
}) {
  const { locale } = useLanguage();
  const copy = ADMIN_UI_COPY.consultantGovernance;

  const cards = [
    {
      href: '/admin/schedules/calendar',
      title: 'Consolidated Schedule Calendar',
      desc: 'Inspect day, week, and month OPD allocations, approved leaves, exceptions, and closures.',
      badge: 'IST Live View',
    },
    {
      href: '/admin/schedules/leave-requests',
      title: 'Consultant Leave Queue',
      desc: 'Submit or review consultant leave with impact analysis across confirmed bookings.',
      badge: `${pendingLeaveCount} Pending`,
    },
    {
      href: '/admin/schedules/conflicts',
      title: 'Schedule Conflict Resolution',
      desc: 'Triage affected bookings and trigger reception reschedule proposals cleanly.',
      badge: `${openConflictCount} Open`,
    },
    {
      href: '/admin/schedules/exceptions',
      title: 'Date Schedule Exceptions',
      desc: 'Add single-day overrides, replacement clinics, or temporary session changes.',
      badge: 'Date Overrides',
    },
    {
      href: '/admin/schedules/closures',
      title: 'Hospital Closures & Holidays',
      desc: 'Configure holiday closures while preserving 112 / 077998 10077 emergency notice.',
      badge: 'OPD Holidays',
    },
    {
      href: '/admin/schedules/capacity',
      title: 'General OPD & Capacity Rules',
      desc: settings
        ? `${settings.generalOpeningInfo[locale]} · ${settings.generalOpdInfo[locale]}`
        : 'Hospital general OPD settings and consultant caps.',
      badge: 'Settings',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          {copy.schedulesHeading[locale]}
        </h2>
        <p className="mt-1 text-body-sm text-ink-secondary">
          Signed in as {context.staff.fullName} · Scheduling timezone: Asia/Kolkata (IST)
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="group flex flex-col justify-between rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial transition-colors hover:border-emerald-brand"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <CalendarDays className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <StatusIndicator label={c.badge} tone="neutral" />
              </div>
              <h3 className="mt-3 font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                {c.title}
              </h3>
              <p className="mt-1.5 text-body-sm text-ink-secondary">{c.desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function ConsolidatedCalendarWorkspace({
  initialCalendar,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialCalendar: ConsolidatedScheduleCalendarDTO;
}) {
  const { locale } = useLanguage();
  const [cal, setCal] = useState(initialCalendar);
  const [dateFromIso, setDateFromIso] = useState(initialCalendar.dateFromIso);
  const [dateToIso, setDateToIso] = useState(initialCalendar.dateToIso);
  const [consultantId, setConsultantId] = useState('');
  const [specialityId, setSpecialityId] = useState('');
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      const res = await fetchConsolidatedScheduleCalendar({
        dateFromIso,
        dateToIso,
        consultantId: consultantId || undefined,
        specialityId: specialityId || undefined,
      });
      setCal(res.data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-4 sm:grid-cols-5">
        <input
          type="date"
          aria-label="Date From"
          value={dateFromIso}
          onChange={(e) => setDateFromIso(e.target.value)}
          className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm"
        />
        <input
          type="date"
          aria-label="Date To"
          value={dateToIso}
          onChange={(e) => setDateToIso(e.target.value)}
          className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm"
        />
        <select
          aria-label="Filter by speciality"
          value={specialityId}
          onChange={(e) => setSpecialityId(e.target.value)}
          className="min-h-[38px] rounded border border-border-hairline bg-clinical-white px-2 text-body-sm"
        >
          <option value="">All Specialities</option>
          {cal.specialities.map((sp) => (
            <option key={sp.id} value={sp.id}>
              {sp.name[locale]}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by consultant"
          value={consultantId}
          onChange={(e) => setConsultantId(e.target.value)}
          className="min-h-[38px] rounded border border-border-hairline bg-clinical-white px-2 text-body-sm"
        >
          <option value="">All Active Consultants</option>
          {cal.consultants.map((c) => (
            <option key={c.id} value={c.id}>
              {c.displayName}
            </option>
          ))}
        </select>
        <Button type="button" variant="secondary" size="sm" isLoading={loading} leftIcon={<RefreshCw className="h-4 w-4" />} onClick={() => void reload()}>
          Refresh Window ({cal.viewMode})
        </Button>
      </div>

      {cal.closures.length > 0 && (
        <div className="rounded-panel border border-amber-200 bg-amber-50 p-4 text-body-sm text-amber-950">
          <strong>Hospital Closure Notices in Window:</strong>{' '}
          {cal.closures.map((cl) => `${cl.closureDate} (${cl.serviceScope})`).join(', ')}
        </div>
      )}

      <div className="overflow-x-auto rounded-panel border border-border-hairline bg-clinical-white shadow-editorial">
        <table className="w-full border-collapse text-left text-caption">
          <thead>
            <tr className="border-b border-border-hairline bg-ivory-brand/60 font-semibold text-navy-brand">
              <th className="px-3 py-2.5">Consultant</th>
              {cal.dates.map((d) => (
                <th key={d} className="px-3 py-2.5 font-mono">
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {cal.consultants.map((c) => (
              <tr key={c.id}>
                <td className="px-3 py-2.5 font-medium text-navy-brand">
                  <Link href={`/admin/consultants/${c.id}/schedule`} className="hover:text-emerald-brand hover:underline">
                    {c.displayName}
                  </Link>
                </td>
                {cal.dates.map((d) => {
                  const morningAlloc = cal.activeAllocationsCountByKey[`${c.id}:${d}:morning`] ?? 0;
                  const eveningAlloc = cal.activeAllocationsCountByKey[`${c.id}:${d}:evening`] ?? 0;
                  const onLeave = cal.leaveRequests.some(
                    (l) =>
                      l.consultantId === c.id &&
                      l.status === 'APPROVED' &&
                      l.leaveStartDate <= d &&
                      d <= l.leaveEndDate,
                  );
                  const hasClosure = cal.closures.some(
                    (cl) => cl.isActive && cl.closureDate === d,
                  );
                  return (
                    <td key={d} className="px-3 py-2">
                      {hasClosure ? (
                        <span className="text-red-800">Closed</span>
                      ) : onLeave ? (
                        <span className="font-semibold text-amber-800">On Leave</span>
                      ) : (
                        <span className="text-ink-secondary">
                          AM: {morningAlloc} · PM: {eveningAlloc}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LeaveRequestsWorkspace({
  context,
  consultants,
  initialLeaves,
  fixedConsultantId,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly consultants: ReadonlyArray<AdminConsultantListItemDTO>;
  readonly initialLeaves: ReadonlyArray<ConsultantLeaveRequestEntity>;
  readonly fixedConsultantId?: string;
}) {
  const router = useRouter();
  const { locale } = useLanguage();
  const copy = ADMIN_UI_COPY.consultantGovernance;
  const perms = useMemo(() => new Set(context.permissions), [context.permissions]);
  const canReview = perms.has('schedules.review_leave');
  const canSubmit = perms.has('schedules.manage') || perms.has('schedules.request_leave');

  const [leaves, setLeaves] = useState(initialLeaves);
  const [consultantId, setConsultantId] = useState(
    fixedConsultantId ?? context.staff.linkedConsultantId ?? consultants[0]?.id ?? '',
  );
  const [leaveStartDate, setLeaveStartDate] = useState('2026-12-08');
  const [leaveEndDate, setLeaveEndDate] = useState('2026-12-08');
  const [isFullDay, setIsFullDay] = useState(true);
  const [reasonCategory, setReasonCategory] =
    useState<ConsultantLeaveReasonCategory>('planned_leave');

  const [impactInfo, setImpactInfo] = useState<{
    readonly leaveId: string;
    readonly count: number;
    readonly overlaps: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmitLeave = async () => {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await submitAdminLeaveRequest({
        consultantId,
        leaveStartDate,
        leaveEndDate,
        isFullDay,
        reasonCategory,
      });
      setLeaves((prev) => [res.data, ...prev]);
      setMsg('Leave request submitted cleanly for approval review.');
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to submit leave request.');
    } finally {
      setBusy(false);
    }
  };

  const handleInspectImpact = async (leaveId: string) => {
    setErr(null);
    try {
      const res = await fetchLeaveImpactPreview(leaveId);
      setImpactInfo({
        leaveId,
        count: res.data.affectedConfirmedAppointments.length,
        overlaps: res.data.overlappingLeaveCount,
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to assess leave impact.');
    }
  };

  const handleDecision = async (
    leave: ConsultantLeaveRequestEntity,
    decision: 'approve' | 'decline' | 'withdraw',
  ) => {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await postReviewLeaveRequest(leave.id, leave.version, decision);
      setLeaves((prev) => prev.map((l) => (l.id === leave.id ? res.data.leave : l)));
      setMsg(
        res.data.conflictTasksCreated.length > 0
          ? `Leave ${decision}d. Created ${res.data.conflictTasksCreated.length} conflict task(s) without cancelling confirmed patient bookings.`
          : `Leave request ${res.data.leave.status.toLowerCase()}.`,
      );
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Leave decision failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div role="status" className="rounded-editorial border border-emerald-200 bg-emerald-50 px-4 py-3 text-body-sm text-emerald-950">
          {msg}
        </div>
      )}
      {err && (
        <div role="alert" className="rounded-editorial border border-red-200 bg-red-50 px-4 py-3 text-body-sm text-red-900">
          {err}
        </div>
      )}
      {impactInfo && (
        <div role="region" className="rounded-panel border border-amber-200 bg-amber-50 p-4 text-body-sm text-amber-950">
          Impact Check: <strong>{impactInfo.count}</strong> confirmed booking(s) fall within this leave window,{' '}
          <strong>{impactInfo.overlaps}</strong> overlapping leave(s). Approving flags conflict tasks rather than silently cancelling patient bookings.
        </div>
      )}

      {canSubmit && (
        <section className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
          <h2 className="font-heading text-body font-semibold text-navy-brand">
            {copy.actions.requestLeave[locale]}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {!fixedConsultantId && (
              <select
                aria-label="Leave consultant"
                value={consultantId}
                onChange={(e) => setConsultantId(e.target.value)}
                className="min-h-[38px] rounded border border-border-hairline bg-clinical-white px-2 text-body-sm"
              >
                {consultants.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName}
                  </option>
                ))}
              </select>
            )}
            <input
              type="date"
              aria-label="Leave Start Date"
              value={leaveStartDate}
              onChange={(e) => setLeaveStartDate(e.target.value)}
              className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm"
            />
            <input
              type="date"
              aria-label="Leave End Date"
              value={leaveEndDate}
              onChange={(e) => setLeaveEndDate(e.target.value)}
              className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm"
            />
            <select
              aria-label="Leave Reason Category"
              value={reasonCategory}
              onChange={(e) =>
                setReasonCategory(e.target.value as ConsultantLeaveReasonCategory)
              }
              className="min-h-[38px] rounded border border-border-hairline bg-clinical-white px-2 text-body-sm"
            >
              <option value="planned_leave">Planned Leave</option>
              <option value="conference_cme">Conference / CME</option>
              <option value="administrative_duty">Administrative Duty</option>
              <option value="emergency_personal">Emergency / Personal</option>
              <option value="other_non_clinical">Other Non-Clinical</option>
            </select>
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-caption">
                <input
                  type="checkbox"
                  checked={isFullDay}
                  onChange={(e) => setIsFullDay(e.target.checked)}
                />
                Full Day
              </label>
              <Button type="button" variant="primary" size="sm" isLoading={busy} onClick={() => void handleSubmitLeave()}>
                Submit
              </Button>
            </div>
          </div>
        </section>
      )}

      <div className="overflow-x-auto rounded-panel border border-border-hairline bg-clinical-white shadow-editorial">
        <table className="w-full border-collapse text-left text-body-sm">
          <thead>
            <tr className="border-b border-border-hairline bg-ivory-brand/60 text-caption font-semibold text-ink-secondary">
              <th className="px-4 py-3">Consultant</th>
              <th className="px-4 py-3">Dates</th>
              <th className="px-4 py-3">Category (Private)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {leaves.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-medium text-navy-brand">{l.consultantName}</td>
                <td className="px-4 py-3 font-mono text-caption">
                  {l.leaveStartDate} → {l.leaveEndDate} ({l.isFullDay ? 'Full Day' : `${l.startTime24}-${l.endTime24}`})
                </td>
                <td className="px-4 py-3">{l.reasonCategory}</td>
                <td className="px-4 py-3">
                  <StatusIndicator
                    label={l.status}
                    tone={l.status === 'APPROVED' ? 'emerald' : l.status === 'DECLINED' ? 'emergency' : 'neutral'}
                  />
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex flex-wrap gap-2">
                    {l.status === 'REQUESTED' && (
                      <Button type="button" variant="outline" size="sm" onClick={() => void handleInspectImpact(l.id)}>
                        Impact Check
                      </Button>
                    )}
                    {canReview &&
                      l.status === 'REQUESTED' &&
                      context.staff.linkedConsultantId !== l.consultantId && (
                        <>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={busy}
                            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            onClick={() => void handleDecision(l, 'approve')}
                          >
                            {copy.actions.approveLeave[locale]}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            leftIcon={<XCircle className="h-3.5 w-3.5" />}
                            onClick={() => void handleDecision(l, 'decline')}
                          >
                            Decline
                          </Button>
                        </>
                      )}
                    {l.status === 'REQUESTED' &&
                      (context.staff.linkedConsultantId === l.consultantId || canReview) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleDecision(l, 'withdraw')}
                        >
                          Withdraw
                        </Button>
                      )}
                  </div>
                </td>
              </tr>
            ))}
            {leaves.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-ink-muted">
                  No leave requests matching scope.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ScheduleExceptionsWorkspace({
  context,
  consultants,
  initialExceptions,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly consultants: ReadonlyArray<AdminConsultantListItemDTO>;
  readonly initialExceptions: ReadonlyArray<ScheduleExceptionEntity>;
}) {
  const canManage = useMemo(() => new Set(context.permissions).has('schedules.manage'), [context.permissions]);
  const [exceptions, setExceptions] = useState(initialExceptions);
  const [consultantId, setConsultantId] = useState(consultants[0]?.id ?? '');
  const [exceptionDate, setExceptionDate] = useState('2026-12-10');
  const [exceptionType, setExceptionType] = useState<ScheduleExceptionType>('modified_schedule');
  const [sessionScope, setSessionScope] = useState<'morning' | 'evening' | 'all'>('morning');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleAdd = async () => {
    setBusy(true);
    try {
      const res = await createScheduleException({
        consultantId: consultantId || null,
        exceptionDate,
        exceptionType,
        sessionScope,
      });
      setExceptions((prev) => [...prev, res.data.exception]);
      setMsg('Schedule exception saved and availability cache updated.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {msg && <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-body-sm">{msg}</div>}
      {canManage && (
        <div className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-4 sm:grid-cols-5">
          <select aria-label="Consultant" value={consultantId} onChange={(e) => setConsultantId(e.target.value)} className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm">
            {consultants.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
          </select>
          <input type="date" aria-label="Exception Date" value={exceptionDate} onChange={(e) => setExceptionDate(e.target.value)} className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm" />
          <select aria-label="Exception Type" value={exceptionType} onChange={(e) => setExceptionType(e.target.value as ScheduleExceptionType)} className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm">
            <option value="modified_schedule">Modified Schedule</option>
            <option value="additional_approved_session">Extra Approved Session</option>
            <option value="unavailable">Unavailable</option>
            <option value="temporary_closure">Temporary Closure</option>
          </select>
          <select aria-label="Session Scope" value={sessionScope} onChange={(e) => setSessionScope(e.target.value as 'morning' | 'evening' | 'all')} className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm">
            <option value="morning">Morning</option>
            <option value="evening">Evening</option>
            <option value="all">Full Day</option>
          </select>
          <Button type="button" variant="primary" size="sm" isLoading={busy} leftIcon={<Plus className="h-4 w-4" />} onClick={() => void handleAdd()}>
            Add Exception
          </Button>
        </div>
      )}
      <ul className="divide-y divide-border-hairline rounded-panel border border-border-hairline bg-clinical-white p-4 text-body-sm">
        {exceptions.map((ex) => (
          <li key={ex.id} className="flex justify-between py-2.5">
            <span><strong className="font-mono">{ex.exceptionDate}</strong> · {ex.exceptionType} ({ex.sessionScope})</span>
            <StatusIndicator label={ex.isActive ? 'ACTIVE' : 'INACTIVE'} tone="emerald" />
          </li>
        ))}
        {exceptions.length === 0 && <li className="py-4 text-center text-ink-muted">No active schedule exceptions.</li>}
      </ul>
    </div>
  );
}

export function HospitalClosuresWorkspace({
  context,
  initialClosures,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialClosures: ReadonlyArray<HospitalClosureEntity>;
}) {
  const canManage = useMemo(() => new Set(context.permissions).has('schedules.manage'), [context.permissions]);
  const [closures, setClosures] = useState(initialClosures);
  const [closureDate, setClosureDate] = useState('2026-12-25');
  const [serviceScope, setServiceScope] =
    useState<HospitalClosureEntity['serviceScope']>('opd_only');
  const [noticeEn, setNoticeEn] = useState('OPD closed for public holiday; Emergency helpline 112 active.');
  const [noticeTe, setNoticeTe] = useState('సెలవు కారణంగా ఓపీడీ మూసివేత; అత్యవసర సేవలు 112 అందుబాటులో ఉంటాయి.');
  const [busy, setBusy] = useState(false);

  const handleAdd = async () => {
    setBusy(true);
    try {
      const res = await createHospitalClosure({
        closureDate,
        serviceScope,
        publicInfo: { en: noticeEn, te: noticeTe },
      });
      setClosures((prev) => [...prev, res.data.closure]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-editorial border border-emerald-200 bg-emerald-50 p-4 text-body-sm text-emerald-950">
        Hospital emergency contact & ambulance information (112 / 077998 10077) remains active during all OPD closures.
      </div>
      {canManage && (
        <div className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-4 sm:grid-cols-4">
          <input type="date" aria-label="Closure Date" value={closureDate} onChange={(e) => setClosureDate(e.target.value)} className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm" />
          <select aria-label="Closure Scope" value={serviceScope} onChange={(e) => setServiceScope(e.target.value as HospitalClosureEntity['serviceScope'])} className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm">
            <option value="opd_only">OPD Only</option>
            <option value="speciality_only">Speciality Only</option>
            <option value="complete_hospital_notice">Complete Notice</option>
          </select>
          <input value={noticeEn} onChange={(e) => setNoticeEn(e.target.value)} aria-label="Closure English Notice" className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm" />
          <div className="flex gap-1.5">
            <input value={noticeTe} onChange={(e) => setNoticeTe(e.target.value)} aria-label="Closure Telugu Notice" className="min-h-[38px] flex-1 rounded border border-border-hairline px-2 text-body-sm" />
            <Button type="button" variant="primary" size="sm" isLoading={busy} onClick={() => void handleAdd()}>Add</Button>
          </div>
        </div>
      )}
      <ul className="divide-y divide-border-hairline rounded-panel border border-border-hairline bg-clinical-white p-4 text-body-sm">
        {closures.map((cl) => (
          <li key={cl.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span><strong className="font-mono">{cl.closureDate}</strong> · {cl.serviceScope} — {cl.publicInfo?.en}</span>
            {canManage && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={async () => {
                  const res = await patchHospitalClosure(cl.id, !cl.isActive);
                  setClosures((prev) => prev.map((x) => (x.id === cl.id ? res.data : x)));
                }}
              >
                {cl.isActive ? 'Deactivate' : 'Reactivate'}
              </Button>
            )}
          </li>
        ))}
        {closures.length === 0 && <li className="py-4 text-center text-ink-muted">No upcoming hospital closures configured.</li>}
      </ul>
    </div>
  );
}

export function ScheduleConflictsWorkspace({
  context,
  initialConflicts,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialConflicts: ReadonlyArray<ScheduleConflictTaskEntity>;
}) {
  const canManage = useMemo(() => new Set(context.permissions).has('schedules.manage'), [context.permissions]);
  const [conflicts, setConflicts] = useState(initialConflicts);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleMarkResolved = async (task: ScheduleConflictTaskEntity) => {
    setBusyId(task.id);
    try {
      const res = await patchScheduleConflictTask({
        conflictId: task.id,
        expectedVersion: task.version,
        nextResolutionStatus: 'RESOLVED',
      });
      setConflicts((prev) => prev.map((c) => (c.id === task.id ? res.data : c)));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-panel border border-border-hairline bg-clinical-white p-4 text-body-sm text-ink-secondary">
        <AlertTriangle className="mr-2 inline h-4 w-4 text-amber-600" aria-hidden="true" />
        Confirmed patient bookings impacted by leaves, closures, or consultant deactivation appear here for reception follow-up and reschedule proposals — never silently cancelled.
      </div>
      <div className="space-y-3">
        {conflicts.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-4 shadow-editorial">
            <div>
              <div className="flex items-center gap-2">
                <StatusIndicator label={t.resolutionStatus} tone={t.resolutionStatus === 'RESOLVED' ? 'emerald' : 'emergency'} />
                <span className="font-heading font-semibold text-navy-brand">{t.conflictType}</span>
                <span className="font-mono text-caption text-ink-muted">{t.conflictDate}</span>
              </div>
              <p className="mt-1 text-body-sm text-ink-secondary">
                {t.consultantName ?? 'Department/Closure'} · {t.affectedAppointmentCount} affected appointment(s)
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {t.affectedAppointmentIds.map((aid) => (
                  <Link key={aid} href={`/admin/appointments/${aid}`} className="rounded border border-border-hairline px-2 py-0.5 font-mono text-caption text-emerald-brand hover:underline">
                    Open Booking {aid.slice(0, 8)}…
                  </Link>
                ))}
              </div>
            </div>
            {canManage && t.resolutionStatus !== 'RESOLVED' && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={busyId === t.id}
                onClick={() => void handleMarkResolved(t)}
              >
                Mark Resolved
              </Button>
            )}
          </div>
        ))}
        {conflicts.length === 0 && (
          <div className="rounded-panel border border-border-hairline bg-clinical-white p-8 text-center text-ink-muted">
            No schedule conflict tasks awaiting attention.
          </div>
        )}
      </div>
    </div>
  );
}

export function OpdCapacitySettingsWorkspace({
  context,
  initialSettings,
  capacityRules,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialSettings: HospitalSettingsRecord | null;
  readonly capacityRules: ReadonlyArray<ConsultationCapacityRuleEntity>;
}) {
  const canManage = useMemo(() => new Set(context.permissions).has('schedules.manage'), [context.permissions]);
  const [settings, setSettings] = useState(initialSettings);
  const [openingEn, setOpeningEn] = useState(initialSettings?.generalOpeningInfo.en ?? 'Monday to Saturday');
  const [openingTe, setOpeningTe] = useState(initialSettings?.generalOpeningInfo.te ?? 'సోమవారం నుండి శనివారం');
  const [opdEn, setOpdEn] = useState(initialSettings?.generalOpdInfo.en ?? '9:30 AM – 1:30 PM | 4:00 PM – 7:30 PM');
  const [opdTe, setOpdTe] = useState(initialSettings?.generalOpdInfo.te ?? '9:30 AM – 1:30 PM | 4:00 PM – 7:30 PM');
  const [windowDays, setWindowDays] = useState(initialSettings?.bookingWindowDays ?? 30);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSaveHospitalOpd = async () => {
    if (!settings) return;
    setBusy(true);
    try {
      const res = await postCapacityOrOpdSettings({
        kind: 'hospital_opd',
        expectedVersion: settings.version,
        bookingWindowDays: Number(windowDays),
        generalOpeningInfo: { en: openingEn, te: openingTe },
        generalOpdInfo: { en: opdEn, te: opdTe },
      });
      setSettings(res.data as HospitalSettingsRecord);
      setMsg('General hospital OPD configuration saved and published pages invalidated.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {msg && <div className="rounded border border-emerald-200 bg-emerald-50 p-3 text-body-sm">{msg}</div>}
      <section className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
          <h2 className="font-heading text-body font-semibold text-navy-brand">
            Hospital General OPD Operating Hours & Booking Window
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="opd-open-en" className="mb-1 block text-caption text-ink-secondary">Opening Days (English)</label>
            <input id="opd-open-en" disabled={!canManage} value={openingEn} onChange={(e) => setOpeningEn(e.target.value)} className="min-h-[38px] w-full rounded border border-border-hairline px-3 text-body-sm" />
          </div>
          <div>
            <label htmlFor="opd-open-te" className="mb-1 block text-caption text-ink-secondary">Opening Days (Telugu)</label>
            <input id="opd-open-te" disabled={!canManage} value={openingTe} onChange={(e) => setOpeningTe(e.target.value)} className="min-h-[38px] w-full rounded border border-border-hairline px-3 text-body-sm" />
          </div>
          <div>
            <label htmlFor="opd-time-en" className="mb-1 block text-caption text-ink-secondary">OPD Session Window (English)</label>
            <input id="opd-time-en" disabled={!canManage} value={opdEn} onChange={(e) => setOpdEn(e.target.value)} className="min-h-[38px] w-full rounded border border-border-hairline px-3 text-body-sm" />
          </div>
          <div>
            <label htmlFor="opd-time-te" className="mb-1 block text-caption text-ink-secondary">OPD Session Window (Telugu)</label>
            <input id="opd-time-te" disabled={!canManage} value={opdTe} onChange={(e) => setOpdTe(e.target.value)} className="min-h-[38px] w-full rounded border border-border-hairline px-3 text-body-sm" />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline pt-3">
          <label className="inline-flex items-center gap-2 text-body-sm">
            Advance Booking Window (Days):
            <input type="number" min={1} max={90} disabled={!canManage} value={windowDays} onChange={(e) => setWindowDays(Number(e.target.value))} className="min-h-[36px] w-20 rounded border border-border-hairline px-2" />
          </label>
          {canManage && settings && (
            <Button type="button" variant="primary" size="sm" isLoading={busy} onClick={() => void handleSaveHospitalOpd()}>
              Save Hospital OPD Settings
            </Button>
          )}
        </div>
      </section>

      <section className="rounded-panel border border-border-hairline bg-clinical-white p-5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
          <h3 className="font-heading text-body font-semibold text-navy-brand">
            Consultant Capacity Caps Overview ({capacityRules.length})
          </h3>
        </div>
        <ul className="mt-3 divide-y divide-border-hairline text-body-sm">
          {capacityRules.map((cr) => (
            <li key={cr.id} className="flex justify-between py-2">
              <Link href={`/admin/consultants/${cr.consultantId}/schedule`} className="text-emerald-brand hover:underline">
                Consultant {cr.consultantId.slice(0, 8)}… · {cr.sessionId} ({cr.schedulingMode})
              </Link>
              <span>Max {cr.maxConfirmedAppointments} · Since {cr.effectiveStartDate}</span>
            </li>
          ))}
          {capacityRules.length === 0 && (
            <li className="py-4 text-ink-muted">No consultant-specific capacity overrides created yet.</li>
          )}
        </ul>
      </section>
    </div>
  );
}
