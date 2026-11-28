'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Edit3,
  Eye,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  AdminConsultantDossierDTO,
  ConsultantOperationalStatus,
  ConsultantRegistrationVerificationState,
} from '@/domain/admin/consultant-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import {
  patchAdminConsultant,
  postConsultantPublicationAction,
  verifyAdminConsultantRegistration,
} from '@/lib/api/admin-consultant-contracts';
import type {
  ConsultantScheduleException,
  ConsultantScheduleRule,
} from '@/types/consultants';
import { ConsultantDetailView } from '@/components/pages/consultant-detail-view';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface ConsultantDossierWorkspaceProps {
  readonly context: AuthenticatedStaffContext;
  readonly initialDossier: AdminConsultantDossierDTO;
}

export function ConsultantDossierWorkspace({
  context,
  initialDossier,
}: ConsultantDossierWorkspaceProps) {
  const router = useRouter();
  const { locale } = useLanguage();
  const copy = ADMIN_UI_COPY.consultantGovernance;
  const perms = useMemo(() => new Set(context.permissions), [context.permissions]);
  const canEdit = perms.has('consultants.write');
  const canVerify =
    perms.has('consultants.verify') &&
    context.staff.linkedConsultantId !== initialDossier.id;
  const canPublish = perms.has('consultants.publish');
  const canArchive = perms.has('consultants.archive');

  const [dossier, setDossier] = useState(initialDossier);
  const [activeTab, setActiveTab] = useState<'overview' | 'verification' | 'preview'>('overview');

  // Verification form states
  const [regState, setRegState] = useState<ConsultantRegistrationVerificationState>(
    dossier.registrationVerificationState,
  );
  const [regNumber, setRegNumber] = useState(
    dossier.registrationPrivate.registrationNumber ?? '',
  );
  const [regAuth, setRegAuth] = useState(
    dossier.registrationPrivate.registrationAuthority ?? '',
  );
  const [verifSource, setVerifSource] = useState(
    dossier.registrationPrivate.verificationSource ?? 'AP Medical Council Registry',
  );
  const [internalNotes, setInternalNotes] = useState(
    dossier.registrationPrivate.internalVerificationNotes ?? '',
  );
  const [regDisplayApproved, setRegDisplayApproved] = useState(
    dossier.registrationPrivate.registrationDisplayApproved,
  );

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const previewRules: ReadonlyArray<ConsultantScheduleRule> = dossier.schedules
    .filter((s) => s.isActive && s.approvalStatus === 'approved')
    .map((s) => ({
      id: s.id,
      consultantId: s.consultantId,
      dayOfWeek: s.dayOfWeek,
      sessionType: s.sessionId,
      consultationType: s.consultationType,
      startTime24: s.startTime24,
      endTime24: s.endTime24,
      slotDurationMinutes: s.slotDurationMinutes,
      approvedCapacity: s.approvedCapacity ?? undefined,
      appointmentRequestEligible: s.appointmentRequestEligible,
      effectiveStartDate: s.effectiveStartDate,
      effectiveEndDate: s.effectiveEndDate,
      approvalStatus: 'approved',
      isActive: s.isActive,
      timezone: 'Asia/Kolkata',
    }));

  const previewExceptions: ReadonlyArray<ConsultantScheduleException> = dossier.exceptions
    .filter((e) => e.isActive && e.approvalStatus === 'approved')
    .map((e) => ({
      id: e.id,
      consultantId: e.consultantId ?? dossier.id,
      exceptionDate: e.exceptionDate,
      kind:
        e.exceptionType === 'leave'
          ? 'consultant_leave'
          : e.exceptionType === 'temporary_closure'
            ? 'hospital_holiday'
            : e.exceptionType === 'unavailable'
              ? 'temporarily_unavailable'
              : 'temporary_change',
      sessionType: e.sessionScope,
      overrideStartTime24: e.overrideStartTime24 ?? undefined,
      overrideEndTime24: e.overrideEndTime24 ?? undefined,
      reasonSummary: e.publicNote ?? undefined,
      approvalStatus: 'approved',
      isActive: e.isActive,
    }));

  const handlePublicationAction = async (action: 'publish' | 'unpublish' | 'archive') => {
    setBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await postConsultantPublicationAction(dossier.id, action, dossier.version);
      if (action === 'archive') {
        const archiveData = res.data as {
          readonly dossier: AdminConsultantDossierDTO;
          readonly flaggedFutureBookingsCount: number;
        };
        setDossier(archiveData.dossier);
        setStatusMsg(
          archiveData.flaggedFutureBookingsCount > 0
            ? `Consultant archived; ${archiveData.flaggedFutureBookingsCount} future booking(s) flagged in Schedule Conflicts without cancelling silently.`
            : 'Consultant archived and removed from public pages.',
        );
      } else {
        setDossier(res.data as AdminConsultantDossierDTO);
        setStatusMsg(
          action === 'publish'
            ? 'Approved snapshot published and public cache invalidated.'
            : 'Profile unpublished and withdrawn from public listings.',
        );
      }
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Publication action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleOperationalStatus = async (status: ConsultantOperationalStatus) => {
    setBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await patchAdminConsultant(dossier.id, {
        action: 'update_operational_status',
        expectedVersion: dossier.version,
        operationalStatus: status,
      });
      const result = res.data as {
        readonly dossier: AdminConsultantDossierDTO;
        readonly flaggedFutureBookingsCount: number;
      };
      setDossier(result.dossier);
      setStatusMsg(
        result.flaggedFutureBookingsCount > 0
          ? `Operational status updated to ${status}; ${result.flaggedFutureBookingsCount} future booking(s) flagged for conflict resolution.`
          : `Operational status updated to ${status}.`,
      );
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update operational status.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyRegistration = async () => {
    setBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await verifyAdminConsultantRegistration(dossier.id, {
        expectedVersion: dossier.version,
        registrationVerificationState: regState,
        registrationNumber: regNumber.trim() || null,
        registrationAuthority: regAuth.trim() || null,
        verificationSource: verifSource.trim(),
        internalVerificationNotes: internalNotes.trim() || null,
        registrationDisplayApproved: regDisplayApproved,
      });
      setDossier(res.data);
      setStatusMsg('Registration verification record updated.');
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification update failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/consultants"
          className="inline-flex items-center gap-1.5 text-body-sm font-medium text-emerald-brand hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Consultants Directory
        </Link>

        <div className="flex flex-wrap gap-2">
          {canEdit && (
            <Link href={`/admin/consultants/${dossier.id}/edit`}>
              <Button variant="outline" size="sm" leftIcon={<Edit3 className="h-4 w-4" />}>
                Edit Profile
              </Button>
            </Link>
          )}
          <Link href={`/admin/consultants/${dossier.id}/schedule`}>
            <Button variant="outline" size="sm" leftIcon={<CalendarDays className="h-4 w-4" />}>
              OPD Schedule
            </Button>
          </Link>
          <Link href={`/admin/consultants/${dossier.id}/leave`}>
            <Button variant="outline" size="sm">
              Leave Requests
            </Button>
          </Link>
        </div>
      </div>

      {/* Dossier Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-heading text-title-md font-semibold text-navy-brand">
              {dossier.displayName}
            </h2>
            <StatusIndicator
              label={dossier.registrationVerificationState}
              tone={dossier.verificationStatus === 'verified' ? 'emerald' : 'neutral'}
            />
            <StatusIndicator
              label={dossier.publicationStatus.toUpperCase()}
              tone={dossier.publicationStatus === 'published' ? 'emerald' : 'neutral'}
            />
            <StatusIndicator
              label={dossier.operationalStatus}
              tone={dossier.operationalStatus === 'ACTIVE' ? 'emerald' : 'emergency'}
            />
          </div>
          <p className="mt-1 text-body-sm text-ink-secondary">
            {dossier.primarySpecialityName?.[locale]} · {dossier.qualificationsSummary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canPublish && dossier.publicationStatus !== 'published' && (
            <Button
              variant="primary"
              size="sm"
              isLoading={busy}
              leftIcon={<Send className="h-4 w-4" />}
              onClick={() => void handlePublicationAction('publish')}
            >
              {copy.actions.publish[locale]}
            </Button>
          )}
          {canPublish && dossier.publicationStatus === 'published' && (
            <Button
              variant="outline"
              size="sm"
              isLoading={busy}
              leftIcon={<XCircle className="h-4 w-4" />}
              onClick={() => void handlePublicationAction('unpublish')}
            >
              {copy.actions.unpublish[locale]}
            </Button>
          )}
          {canArchive && dossier.operationalStatus !== 'ARCHIVED' && (
            <Button
              variant="outline"
              size="sm"
              isLoading={busy}
              onClick={() => void handlePublicationAction('archive')}
            >
              {copy.actions.archive[locale]}
            </Button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div role="status" className="rounded-editorial border border-emerald-200 bg-emerald-50 px-4 py-3 text-body-sm text-emerald-950">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-editorial border border-red-200 bg-red-50 px-4 py-3 text-body-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border-hairline pb-2" role="tablist">
        {(
          [
            { id: 'overview', label: 'Overview & Operational Status' },
            { id: 'verification', label: 'Clinical & Registration Verification' },
            { id: 'preview', label: 'Live Public Profile Preview' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-editorial px-4 py-2 text-body-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-navy-brand text-clinical-white'
                : 'bg-ivory-brand text-ink-secondary hover:text-navy-brand'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5">
            <h3 className="font-heading text-body font-semibold text-navy-brand">
              Profile Governance & Schedule Readiness
            </h3>
            <dl className="grid grid-cols-2 gap-3 text-body-sm">
              <dt className="text-ink-secondary">Workflow Status</dt>
              <dd className="font-medium text-navy-brand">{dossier.profileWorkflowStatus}</dd>
              <dt className="text-ink-secondary">Scheduling Mode</dt>
              <dd className="font-medium text-navy-brand">{dossier.schedulingMode}</dd>
              <dt className="text-ink-secondary">Active Weekly Rules</dt>
              <dd className="font-medium text-navy-brand">
                {dossier.schedules.filter((s) => s.isActive).length}
              </dd>
              <dt className="text-ink-secondary">Approved Public Snapshot</dt>
              <dd className="font-medium text-navy-brand">
                {dossier.hasPublishedSnapshot ? 'Captured (Draft Isolation Active)' : 'Not yet captured'}
              </dd>
            </dl>

            {canEdit && (
              <div className="border-t border-border-hairline pt-4">
                <p className="mb-2 text-caption font-semibold uppercase tracking-wide text-ink-secondary">
                  Operational Availability Transitions
                </p>
                <div className="flex flex-wrap gap-2">
                  {(['ACTIVE', 'TEMPORARILY_UNAVAILABLE', 'INACTIVE'] as const).map((st) => (
                    <Button
                      key={st}
                      type="button"
                      variant={dossier.operationalStatus === st ? 'primary' : 'outline'}
                      size="sm"
                      disabled={busy || dossier.operationalStatus === st}
                      onClick={() => void handleOperationalStatus(st)}
                    >
                      {st}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5">
            <h3 className="font-heading text-body font-semibold text-navy-brand">
              Structured Qualifications & Public Fees
            </h3>
            <ul className="space-y-2 text-body-sm">
              {dossier.qualifications.map((q) => (
                <li key={q.id} className="flex items-center justify-between border-b border-border-hairline pb-1.5">
                  <span>
                    <strong>{q.degreeName}</strong>
                    {q.institution ? ` — ${q.institution}` : ''}
                  </span>
                  <StatusIndicator
                    label={q.verificationStatus}
                    tone={q.verificationStatus === 'verified' ? 'emerald' : 'neutral'}
                  />
                </li>
              ))}
              {dossier.qualifications.length === 0 && (
                <li className="text-ink-muted">Summary only: {dossier.qualificationsSummary}</li>
              )}
            </ul>

            <h4 className="pt-2 text-caption font-semibold uppercase tracking-wide text-ink-secondary">
              Fees Registry
            </h4>
            <ul className="space-y-1.5 text-body-sm">
              {dossier.fees.map((f) => (
                <li key={f.id} className="flex justify-between">
                  <span>
                    {f.consultationType}: INR {(f.amountMinorUnits / 100).toFixed(2)}
                  </span>
                  <span className="text-caption text-ink-muted">
                    {f.approvalStatus} {f.approvedForPublic ? '(Public)' : '(Internal)'}
                  </span>
                </li>
              ))}
              {dossier.fees.length === 0 && (
                <li className="text-ink-muted">No consultation fees configured.</li>
              )}
            </ul>
          </div>
        </div>
      )}

      {activeTab === 'verification' && (
        <div className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
            <h3 className="font-heading text-body font-semibold text-navy-brand">
              Medical Registration Verification & Internal Audit Notes (Never Exposed Publicly)
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="v-state" className="mb-1 block text-caption font-medium text-ink-secondary">
                Verification State
              </label>
              <select
                id="v-state"
                disabled={!canVerify}
                value={regState}
                onChange={(e) => setRegState(e.target.value as ConsultantRegistrationVerificationState)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline bg-clinical-white px-3 text-body-sm"
              >
                <option value="UNVERIFIED">UNVERIFIED</option>
                <option value="PENDING_REVIEW">PENDING_REVIEW</option>
                <option value="VERIFIED">VERIFIED</option>
                <option value="REJECTED">REJECTED</option>
                <option value="REVERIFICATION_REQUIRED">REVERIFICATION_REQUIRED</option>
              </select>
            </div>
            <div>
              <label htmlFor="v-source" className="mb-1 block text-caption font-medium text-ink-secondary">
                Verification Source Reference *
              </label>
              <input
                id="v-source"
                disabled={!canVerify}
                value={verifSource}
                onChange={(e) => setVerifSource(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              />
            </div>
            <div>
              <label htmlFor="v-number" className="mb-1 block text-caption font-medium text-ink-secondary">
                Registration Number
              </label>
              <input
                id="v-number"
                disabled={!canVerify}
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              />
            </div>
            <div>
              <label htmlFor="v-auth" className="mb-1 block text-caption font-medium text-ink-secondary">
                Registration Authority
              </label>
              <input
                id="v-auth"
                disabled={!canVerify}
                value={regAuth}
                onChange={(e) => setRegAuth(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="v-notes" className="mb-1 block text-caption font-medium text-ink-secondary">
              Internal Clinical Governance Notes (Strictly Private)
            </label>
            <textarea
              id="v-notes"
              rows={3}
              disabled={!canVerify}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              className="w-full rounded-editorial border border-border-hairline p-3 text-body-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-body-sm">
            <input
              type="checkbox"
              disabled={!canVerify}
              checked={regDisplayApproved}
              onChange={(e) => setRegDisplayApproved(e.target.checked)}
            />
            Approve registration number display on public consultant page
          </label>

          <div className="flex justify-end">
            {canVerify ? (
              <Button
                type="button"
                variant="primary"
                isLoading={busy}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() => void handleVerifyRegistration()}
              >
                {copy.actions.verifyRegistration[locale]}
              </Button>
            ) : (
              <p className="text-caption text-ink-muted">
                Clinical verification authority required (and self-verification is blocked).
              </p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'preview' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-editorial border border-emerald-200 bg-emerald-50 px-4 py-3 text-body-sm text-emerald-950">
            <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Authenticated Draft/Publication Preview — rendered using the exact public ConsultantDetailView without internal notes or unapproved fees.
            </span>
          </div>
          <div className="overflow-hidden rounded-panel border border-border-hairline bg-clinical-white">
            <ConsultantDetailView
              consultant={dossier.publicPreviewDto}
              scheduleRules={previewRules}
              scheduleExceptions={previewExceptions}
              relatedConsultants={[]}
            />
          </div>
        </div>
      )}
    </div>
  );
}
