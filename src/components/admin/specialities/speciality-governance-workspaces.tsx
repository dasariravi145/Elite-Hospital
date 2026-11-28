'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Building2, CheckCircle2, Save, Send } from 'lucide-react';
import type { AdminSpecialityGovernanceDTO } from '@/domain/admin/consultant-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import {
  patchAdminSpeciality,
  postPublishSpeciality,
} from '@/lib/api/admin-consultant-contracts';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function SpecialitiesDirectoryAdminWorkspace({
  specialities,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly specialities: ReadonlyArray<AdminSpecialityGovernanceDTO>;
}) {
  const { locale } = useLanguage();
  const copy = ADMIN_UI_COPY.consultantGovernance;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-editorial bg-emerald-brand/10 text-emerald-brand">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
              {copy.specialitiesHeading[locale]}
            </h2>
            <p className="text-body-sm text-ink-secondary">
              {specialities.length} approved medical speciality departments with clinical review gates.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {specialities.map((sp) => (
          <div
            key={sp.id}
            className="flex flex-col justify-between rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading text-body font-semibold text-navy-brand">
                  {sp.name[locale]}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  <StatusIndicator
                    label={sp.medicalReviewStatus}
                    tone={sp.medicalReviewStatus === 'reviewed' ? 'emerald' : 'neutral'}
                  />
                  <StatusIndicator
                    label={sp.publicationStatus.toUpperCase()}
                    tone={sp.publicationStatus === 'published' ? 'emerald' : 'neutral'}
                  />
                </div>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">{sp.summary[locale]}</p>
              <p className="mt-3 text-caption text-ink-muted">
                Linked Consultants: {sp.assignedConsultantCount} · Appointment Eligible:{' '}
                {sp.appointmentRequestEligible ? 'Yes' : 'Disabled'}
              </p>
            </div>
            <div className="mt-4 flex justify-end border-t border-border-hairline pt-3">
              <Link href={`/admin/specialities/${sp.id}`}>
                <Button variant="outline" size="sm">
                  Govern Speciality
                </Button>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SpecialityDetailAdminWorkspace({
  context,
  initialSpeciality,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialSpeciality: AdminSpecialityGovernanceDTO;
}) {
  const router = useRouter();
  const { locale } = useLanguage();
  const copy = ADMIN_UI_COPY.consultantGovernance;
  const perms = useMemo(() => new Set(context.permissions), [context.permissions]);
  const canEdit = perms.has('specialities.write');
  const canClinicalReview = perms.has('medical_content.review');
  const canPublish = perms.has('specialities.publish');

  const [spec, setSpec] = useState(initialSpeciality);
  const [nameEn, setNameEn] = useState(spec.name.en);
  const [nameTe, setNameTe] = useState(spec.name.te);
  const [summaryEn, setSummaryEn] = useState(spec.summary.en);
  const [summaryTe, setSummaryTe] = useState(spec.summary.te);
  const [headlineEn, setHeadlineEn] = useState(spec.headline?.en ?? '');
  const [headlineTe, setHeadlineTe] = useState(spec.headline?.te ?? '');
  const [displayOrder, setDisplayOrder] = useState(spec.displayOrder);
  const [requestEligible, setRequestEligible] = useState(spec.appointmentRequestEligible);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleSave = async () => {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await patchAdminSpeciality(spec.id, {
        action: 'update_content',
        expectedVersion: spec.version,
        name: { en: nameEn.trim(), te: nameTe.trim() },
        summary: { en: summaryEn.trim(), te: summaryTe.trim() },
        headline:
          headlineEn.trim() && headlineTe.trim()
            ? { en: headlineEn.trim(), te: headlineTe.trim() }
            : null,
        displayOrder,
        appointmentRequestEligible: requestEligible,
      });
      setSpec(res.data);
      setMsg('Speciality content saved; clinical review state reset to pending_medical_review.');
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save speciality changes.');
    } finally {
      setBusy(false);
    }
  };

  const handleClinicalReview = async (decision: 'approve' | 'reject') => {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await patchAdminSpeciality(spec.id, {
        action: 'clinical_review',
        expectedVersion: spec.version,
        decision,
      });
      setSpec(res.data);
      setMsg(`Clinical review recorded: ${res.data.medicalReviewStatus}.`);
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Clinical review failed.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async (publish: boolean) => {
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await postPublishSpeciality(spec.id, spec.version, publish);
      setSpec(res.data);
      setMsg(publish ? 'Speciality published and synced to public website.' : 'Speciality unpublished.');
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Publication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/specialities"
          className="inline-flex items-center gap-1.5 text-body-sm font-medium text-emerald-brand hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Specialities
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <StatusIndicator
            label={spec.medicalReviewStatus}
            tone={spec.medicalReviewStatus === 'reviewed' ? 'emerald' : 'neutral'}
          />
          <StatusIndicator
            label={spec.publicationStatus.toUpperCase()}
            tone={spec.publicationStatus === 'published' ? 'emerald' : 'neutral'}
          />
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

      <div className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="sp-name-en" className="mb-1 block text-caption font-medium text-ink-secondary">
              Name (English)
            </label>
            <input
              id="sp-name-en"
              disabled={!canEdit}
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
            />
          </div>
          <div>
            <label htmlFor="sp-name-te" className="mb-1 block text-caption font-medium text-ink-secondary">
              Name (Telugu)
            </label>
            <input
              id="sp-name-te"
              disabled={!canEdit}
              value={nameTe}
              onChange={(e) => setNameTe(e.target.value)}
              className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
            />
          </div>
          <div>
            <label htmlFor="sp-head-en" className="mb-1 block text-caption font-medium text-ink-secondary">
              Headline (English)
            </label>
            <input
              id="sp-head-en"
              disabled={!canEdit}
              value={headlineEn}
              onChange={(e) => setHeadlineEn(e.target.value)}
              className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
            />
          </div>
          <div>
            <label htmlFor="sp-head-te" className="mb-1 block text-caption font-medium text-ink-secondary">
              Headline (Telugu)
            </label>
            <input
              id="sp-head-te"
              disabled={!canEdit}
              value={headlineTe}
              onChange={(e) => setHeadlineTe(e.target.value)}
              className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="sp-sum-en" className="mb-1 block text-caption font-medium text-ink-secondary">
              Summary (English)
            </label>
            <textarea
              id="sp-sum-en"
              rows={3}
              disabled={!canEdit}
              value={summaryEn}
              onChange={(e) => setSummaryEn(e.target.value)}
              className="w-full rounded-editorial border border-border-hairline p-3 text-body-sm"
            />
          </div>
          <div>
            <label htmlFor="sp-sum-te" className="mb-1 block text-caption font-medium text-ink-secondary">
              Summary (Telugu)
            </label>
            <textarea
              id="sp-sum-te"
              rows={3}
              disabled={!canEdit}
              value={summaryTe}
              onChange={(e) => setSummaryTe(e.target.value)}
              className="w-full rounded-editorial border border-border-hairline p-3 text-body-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <label className="inline-flex items-center gap-2 text-body-sm">
            Display Order:
            <input
              type="number"
              min={1}
              max={100}
              disabled={!canEdit}
              value={displayOrder}
              onChange={(e) => setDisplayOrder(Number(e.target.value))}
              className="min-h-[36px] w-20 rounded border border-border-hairline px-2"
            />
          </label>
          <label className="inline-flex items-center gap-2 text-body-sm">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={requestEligible}
              onChange={(e) => setRequestEligible(e.target.checked)}
            />
            Eligible for public appointment booking
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-hairline pt-4">
          {canEdit && (
            <Button
              type="button"
              variant="outline"
              isLoading={busy}
              leftIcon={<Save className="h-4 w-4" />}
              onClick={() => void handleSave()}
            >
              {copy.actions.saveDraft[locale]}
            </Button>
          )}
          {canClinicalReview && (
            <Button
              type="button"
              variant="secondary"
              isLoading={busy}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
              onClick={() => void handleClinicalReview('approve')}
            >
              {copy.actions.approveClinicalContent[locale]}
            </Button>
          )}
          {canPublish && spec.publicationStatus !== 'published' && (
            <Button
              type="button"
              variant="primary"
              isLoading={busy}
              leftIcon={<Send className="h-4 w-4" />}
              onClick={() => void handlePublish(true)}
            >
              {copy.actions.publish[locale]}
            </Button>
          )}
          {canPublish && spec.publicationStatus === 'published' && (
            <Button
              type="button"
              variant="outline"
              isLoading={busy}
              onClick={() => void handlePublish(false)}
            >
              {copy.actions.unpublish[locale]}
            </Button>
          )}
        </div>
      </div>

      <section className="rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h3 className="font-heading text-body font-semibold text-navy-brand">
          Assigned Consultants ({spec.assignedConsultantCount})
        </h3>
        <ul className="mt-3 space-y-2 text-body-sm">
          {spec.assignedConsultants.map((c) => (
            <li key={c.consultantId} className="flex items-center justify-between border-b border-border-hairline pb-2">
              <Link
                href={`/admin/consultants/${c.consultantId}`}
                className="font-medium text-navy-brand hover:text-emerald-brand"
              >
                {c.displayName} {c.isPrimary ? '(Primary)' : '(Additional)'}
              </Link>
              <span className="text-caption text-ink-muted">
                {c.verificationStatus} · {c.publicationStatus}
              </span>
            </li>
          ))}
          {spec.assignedConsultants.length === 0 && (
            <li className="text-ink-muted">No consultants currently linked to this speciality.</li>
          )}
        </ul>
      </section>
    </div>
  );
}
