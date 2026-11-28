'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CalendarDays, Copy, Plus, SlidersHorizontal } from 'lucide-react';
import type {
  AdminConsultantDossierDTO,
  ConsultantSchedulingMode,
  ConsultationCapacityRuleEntity,
} from '@/domain/admin/consultant-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type {
  ConsultantScheduleEntity,
  ConsultationTypeCode,
  ScheduleExceptionEntity,
} from '@/domain/appointments/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import {
  patchScheduleRule,
  postCapacityOrOpdSettings,
  postConsultantScheduleRule,
} from '@/lib/api/admin-consultant-contracts';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const WEEKDAYS = [
  { value: 1 as const, en: 'Monday', te: 'సోమవారం' },
  { value: 2 as const, en: 'Tuesday', te: 'మంగళవారం' },
  { value: 3 as const, en: 'Wednesday', te: 'బుధవారం' },
  { value: 4 as const, en: 'Thursday', te: 'గురువారం' },
  { value: 5 as const, en: 'Friday', te: 'శుక్రవారం' },
  { value: 6 as const, en: 'Saturday', te: 'శనివారం' },
] as const;

export interface ConsultantScheduleEditorWorkspaceProps {
  readonly context: AuthenticatedStaffContext;
  readonly dossier: AdminConsultantDossierDTO;
  readonly initialSchedules: ReadonlyArray<ConsultantScheduleEntity>;
  readonly initialCapacityRules: ReadonlyArray<ConsultationCapacityRuleEntity>;
  readonly initialExceptions: ReadonlyArray<ScheduleExceptionEntity>;
}

export function ConsultantScheduleEditorWorkspace({
  context,
  dossier,
  initialSchedules,
  initialCapacityRules,
  initialExceptions,
}: ConsultantScheduleEditorWorkspaceProps) {
  const router = useRouter();
  const { locale } = useLanguage();
  const isTe = locale === 'te';
  const copy = ADMIN_UI_COPY.consultantGovernance;

  const perms = useMemo(() => new Set(context.permissions), [context.permissions]);
  const canManage = perms.has('schedules.manage');

  const [schedules, setSchedules] = useState(initialSchedules);
  const [capacityRules, setCapacityRules] = useState(initialCapacityRules);

  // New recurring weekly rule form
  const [dayOfWeek, setDayOfWeek] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [sessionId, setSessionId] = useState<'morning' | 'evening'>('morning');
  const [consultationType, setConsultationType] = useState<ConsultationTypeCode>('in_person');
  const [startTime24, setStartTime24] = useState('09:30');
  const [endTime24, setEndTime24] = useState('13:30');
  const [effectiveStartDate, setEffectiveStartDate] = useState('2026-12-01');
  const [slotDurationMinutes, setSlotDurationMinutes] = useState(15);
  const [approvedCapacity, setApprovedCapacity] = useState('12');

  // Capacity rule form
  const [capSession, setCapSession] = useState<'morning' | 'evening'>('morning');
  const [capMode, setCapMode] = useState<ConsultantSchedulingMode>(dossier.schedulingMode);
  const [capMax, setCapMax] = useState('12');
  const [capStartDate, setCapStartDate] = useState('2026-12-01');

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleCreateSchedule = async () => {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await postConsultantScheduleRule(dossier.id, {
        action: 'create',
        dayOfWeek,
        sessionId,
        consultationType,
        startTime24,
        endTime24,
        effectiveStartDate,
        slotDurationMinutes,
        approvedCapacity: approvedCapacity ? Number(approvedCapacity) : null,
        appointmentRequestEligible: true,
      });
      setSchedules((prev) => [...prev, res.data as ConsultantScheduleEntity]);
      setMsg('Recurring weekly OPD schedule rule saved and public directory invalidated.');
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save schedule rule.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleRule = async (rule: ConsultantScheduleEntity) => {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await patchScheduleRule(rule.id, {
        expectedVersion: rule.version,
        isActive: !rule.isActive,
      });
      setSchedules((prev) => prev.map((r) => (r.id === rule.id ? res.data.rule : r)));
      setMsg(
        res.data.conflictTask
          ? 'Rule updated; active confirmed bookings were flagged in Schedule Conflicts without cancellation.'
          : `Schedule rule ${res.data.rule.isActive ? 'activated' : 'disabled'}.`,
      );
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to toggle schedule rule.');
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicateNextDay = async (rule: ConsultantScheduleEntity) => {
    const nextDay = (rule.dayOfWeek < 6 ? rule.dayOfWeek + 1 : 1) as 1 | 2 | 3 | 4 | 5 | 6;
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await postConsultantScheduleRule(dossier.id, {
        action: 'duplicate',
        sourceRuleId: rule.id,
        targetDays: [nextDay],
      });
      const added = res.data as ReadonlyArray<ConsultantScheduleEntity>;
      setSchedules((prev) => [...prev, ...added]);
      setMsg(`Rule duplicated to weekday ${nextDay}.`);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Duplication failed (check overlapping schedule).');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCapacityRule = async () => {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await postCapacityOrOpdSettings({
        kind: 'capacity_rule',
        consultantId: dossier.id,
        consultationType: 'in_person',
        sessionId: capSession,
        schedulingMode: capMode,
        maxConfirmedAppointments: Number(capMax),
        slotDurationMinutes: capMode === 'exact_slot' ? 15 : null,
        effectiveStartDate: capStartDate,
        isActive: true,
      });
      setCapacityRules((prev) => [...prev, res.data as ConsultationCapacityRuleEntity]);
      setMsg('Consultation session capacity rule saved.');
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Capacity rule failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/admin/consultants/${dossier.id}`}
          className="inline-flex items-center gap-1.5 text-body-sm font-medium text-emerald-brand hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to {dossier.displayName} Dossier
        </Link>
        <div className="flex gap-2">
          <Link href={`/admin/consultants/${dossier.id}/leave`}>
            <Button variant="outline" size="sm">
              Consultant Leave
            </Button>
          </Link>
          <Link href="/admin/schedules/calendar">
            <Button variant="outline" size="sm" leftIcon={<CalendarDays className="h-4 w-4" />}>
              Hospital Schedule Calendar
            </Button>
          </Link>
        </div>
      </div>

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

      {/* Weekly Recurring Schedules */}
      <section className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          Recurring Weekly OPD Schedules (Asia/Kolkata IST)
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-body-sm">
            <thead>
              <tr className="border-b border-border-hairline text-caption font-semibold text-ink-secondary">
                <th className="py-2 pr-3">Day</th>
                <th className="py-2 pr-3">Session & Hours</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Slot / Capacity</th>
                <th className="py-2 pr-3">Status</th>
                {canManage && <th className="py-2 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {schedules.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 pr-3 font-medium text-navy-brand">
                    {WEEKDAYS.find((w) => w.value === r.dayOfWeek)?.[locale] ?? r.dayOfWeek}
                  </td>
                  <td className="py-2.5 pr-3 text-ink-secondary">
                    {r.sessionId} ({r.startTime24} – {r.endTime24})
                  </td>
                  <td className="py-2.5 pr-3">{r.consultationType}</td>
                  <td className="py-2.5 pr-3">
                    {r.slotDurationMinutes} min · Cap: {r.approvedCapacity ?? 'Unbounded/Req'}
                  </td>
                  <td className="py-2.5 pr-3">
                    <StatusIndicator
                      label={r.isActive ? 'ACTIVE' : 'DISABLED'}
                      tone={r.isActive ? 'emerald' : 'neutral'}
                    />
                  </td>
                  {canManage && (
                    <td className="py-2.5 text-right">
                      <div className="inline-flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleToggleRule(r)}
                        >
                          {r.isActive ? 'Disable' : 'Enable'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          leftIcon={<Copy className="h-3.5 w-3.5" />}
                          onClick={() => void handleDuplicateNextDay(r)}
                        >
                          Copy Next Day
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {schedules.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-ink-muted">
                    {isTe ? 'వారపు షెడ్యూల్ నియమాలు లేవు.' : 'No recurring weekly OPD schedules configured.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {canManage && (
          <div className="grid grid-cols-1 gap-3 border-t border-border-hairline pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <select
              aria-label="Weekday"
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6)}
              className="min-h-[38px] rounded border border-border-hairline bg-clinical-white px-2 text-body-sm"
            >
              {WEEKDAYS.map((w) => (
                <option key={w.value} value={w.value}>
                  {w[locale]}
                </option>
              ))}
            </select>
            <select
              aria-label="OPD Session"
              value={sessionId}
              onChange={(e) => setSessionId(e.target.value as 'morning' | 'evening')}
              className="min-h-[38px] rounded border border-border-hairline bg-clinical-white px-2 text-body-sm"
            >
              <option value="morning">Morning Session</option>
              <option value="evening">Evening Session</option>
            </select>
            <select
              aria-label="Consultation Type"
              value={consultationType}
              onChange={(e) => setConsultationType(e.target.value as ConsultationTypeCode)}
              className="min-h-[38px] rounded border border-border-hairline bg-clinical-white px-2 text-body-sm"
            >
              <option value="in_person">In-Person</option>
              <option value="follow_up">Follow-Up</option>
              <option value="online">Online</option>
            </select>
            <div className="flex gap-1.5">
              <input
                type="time"
                aria-label="Start Time"
                value={startTime24}
                onChange={(e) => setStartTime24(e.target.value)}
                className="min-h-[38px] flex-1 rounded border border-border-hairline px-2 text-body-sm"
              />
              <input
                type="time"
                aria-label="End Time"
                value={endTime24}
                onChange={(e) => setEndTime24(e.target.value)}
                className="min-h-[38px] flex-1 rounded border border-border-hairline px-2 text-body-sm"
              />
            </div>
            <input
              type="date"
              aria-label="Effective Start Date"
              value={effectiveStartDate}
              onChange={(e) => setEffectiveStartDate(e.target.value)}
              className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm"
            />
            <input
              type="number"
              aria-label="Slot Duration Minutes"
              placeholder="Slot min"
              value={slotDurationMinutes}
              onChange={(e) => setSlotDurationMinutes(Number(e.target.value))}
              className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm"
            />
            <input
              type="number"
              aria-label="Session Capacity"
              placeholder="Capacity"
              value={approvedCapacity}
              onChange={(e) => setApprovedCapacity(e.target.value)}
              className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm"
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={busy}
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => void handleCreateSchedule()}
            >
              {copy.actions.addScheduleRule[locale]}
            </Button>
          </div>
        )}
      </section>

      {/* Consultation Capacity Rules */}
      <section className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
          <h3 className="font-heading text-body font-semibold text-navy-brand">
            Session & Date Capacity Configuration (Prevents Overbooking)
          </h3>
        </div>
        <ul className="space-y-2 text-body-sm">
          {capacityRules.map((cr) => (
            <li key={cr.id} className="flex justify-between border-b border-border-hairline pb-1.5">
              <span>
                {cr.sessionId} ({cr.schedulingMode}) · From {cr.effectiveStartDate}
              </span>
              <span className="font-semibold text-navy-brand">
                Max {cr.maxConfirmedAppointments} confirmed
              </span>
            </li>
          ))}
          {capacityRules.length === 0 && (
            <li className="text-ink-muted">Uses base schedule rule capacity defaults.</li>
          )}
        </ul>
        {canManage && (
          <div className="grid grid-cols-1 gap-3 border-t border-border-hairline pt-3 sm:grid-cols-5">
            <select
              aria-label="Capacity Session"
              value={capSession}
              onChange={(e) => setCapSession(e.target.value as 'morning' | 'evening')}
              className="min-h-[38px] rounded border border-border-hairline bg-clinical-white px-2 text-body-sm"
            >
              <option value="morning">Morning</option>
              <option value="evening">Evening</option>
            </select>
            <select
              aria-label="Capacity Scheduling Mode"
              value={capMode}
              onChange={(e) => setCapMode(e.target.value as ConsultantSchedulingMode)}
              className="min-h-[38px] rounded border border-border-hairline bg-clinical-white px-2 text-body-sm"
            >
              <option value="session_based">Session-Based</option>
              <option value="exact_slot">Exact Time Slot</option>
            </select>
            <input
              type="number"
              min={1}
              aria-label="Max Confirmed Bookings"
              value={capMax}
              onChange={(e) => setCapMax(e.target.value)}
              className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm"
            />
            <input
              type="date"
              aria-label="Capacity Start Date"
              value={capStartDate}
              onChange={(e) => setCapStartDate(e.target.value)}
              className="min-h-[38px] rounded border border-border-hairline px-2 text-body-sm"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={busy}
              onClick={() => void handleSaveCapacityRule()}
            >
              Save Cap Rule
            </Button>
          </div>
        )}
      </section>

      {/* Date Exceptions Summary */}
      <section className="rounded-panel border border-border-hairline bg-clinical-white p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-body font-semibold text-navy-brand">
            Consultant Date-Specific Exceptions ({initialExceptions.length})
          </h3>
          <Link href="/admin/schedules/exceptions" className="text-body-sm font-medium text-emerald-brand hover:underline">
            Manage All Exceptions
          </Link>
        </div>
        <ul className="mt-3 space-y-1.5 text-body-sm">
          {initialExceptions.map((ex) => (
            <li key={ex.id}>
              <span className="font-mono font-medium">{ex.exceptionDate}</span> · {ex.exceptionType} ({ex.sessionScope})
            </li>
          ))}
          {initialExceptions.length === 0 && (
            <li className="text-ink-muted">No active date exceptions on record.</li>
          )}
        </ul>
      </section>
    </div>
  );
}
