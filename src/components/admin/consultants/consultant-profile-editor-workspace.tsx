'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, FileText, Plus, Save, Trash2 } from 'lucide-react';
import type {
  AdminConsultantDossierDTO,
  AdminSpecialityGovernanceDTO,
  ConsultantSchedulingMode,
  ManagedMediaAssetEntity,
} from '@/domain/admin/consultant-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type { ConsultationTypeCode } from '@/domain/appointments/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import {
  createAdminConsultant,
  deleteAdminConsultantQualification,
  patchAdminConsultant,
  patchAdminConsultantQualifications,
  patchApproveConsultantFee,
  postAdminConsultantFee,
  postAdminConsultantQualification,
  registerAdminMediaAsset,
} from '@/lib/api/admin-consultant-contracts';
import { Button } from '@/components/ui/button';

export interface ConsultantProfileEditorWorkspaceProps {
  readonly context: AuthenticatedStaffContext;
  readonly mode: 'create' | 'edit';
  readonly dossier?: AdminConsultantDossierDTO;
  readonly specialities: ReadonlyArray<AdminSpecialityGovernanceDTO>;
  readonly mediaAssets: ReadonlyArray<ManagedMediaAssetEntity>;
}

export function ConsultantProfileEditorWorkspace({
  context,
  mode,
  dossier,
  specialities,
  mediaAssets,
}: ConsultantProfileEditorWorkspaceProps) {
  const router = useRouter();
  const { locale } = useLanguage();
  const copy = ADMIN_UI_COPY.consultantGovernance;

  const perms = useMemo(() => new Set(context.permissions), [context.permissions]);
  const canEdit = perms.has('consultants.write');
  const canVerify =
    perms.has('consultants.verify') &&
    context.staff.linkedConsultantId !== dossier?.id;
  const canApproveFees = perms.has('fees.approve');
  const isSelfServiceOnly =
    !canEdit &&
    perms.has('consultants.request_profile_update') &&
    context.staff.linkedConsultantId === dossier?.id;

  const [fullName, setFullName] = useState(dossier?.fullName ?? '');
  const [slug, setSlug] = useState(dossier?.slug ?? '');
  const [approvedTitle, setApprovedTitle] = useState(dossier?.approvedTitle ?? 'Dr.');
  const [designationEn, setDesignationEn] = useState(dossier?.designation?.en ?? '');
  const [designationTe, setDesignationTe] = useState(dossier?.designation?.te ?? '');
  const [primarySpecialityId, setPrimarySpecialityId] = useState(
    dossier?.primarySpecialityId ?? specialities[0]?.id ?? '',
  );
  const [additionalSpecialityIds, setAdditionalSpecialityIds] = useState<string[]>(
    dossier?.additionalSpecialities.map((a) => a.id) ?? [],
  );
  const [qualificationsSummary, setQualificationsSummary] = useState(
    dossier?.qualificationsSummary ?? '',
  );
  const [bioEn, setBioEn] = useState(dossier?.biography?.en ?? '');
  const [bioTe, setBioTe] = useState(dossier?.biography?.te ?? '');
  const [yearsExp, setYearsExp] = useState(
    dossier?.verifiedYearsOfExperience?.toString() ?? '',
  );
  const [languagesSpoken, setLanguagesSpoken] = useState<Array<'en' | 'te'>>(
    dossier?.languagesSpoken.length ? [...dossier.languagesSpoken] : ['en', 'te'],
  );
  const [consultationTypes, setConsultationTypes] = useState<ConsultationTypeCode[]>(
    dossier?.consultationTypes.length ? [...dossier.consultationTypes] : ['in_person'],
  );
  const [schedulingMode, setSchedulingMode] = useState<ConsultantSchedulingMode>(
    dossier?.schedulingMode ?? 'session_based',
  );
  const [generalScheduleEn, setGeneralScheduleEn] = useState(
    dossier?.generalConsultationSchedule?.en ?? '',
  );
  const [generalScheduleTe, setGeneralScheduleTe] = useState(
    dossier?.generalConsultationSchedule?.te ?? '',
  );
  const [portraitAssetKey, setPortraitAssetKey] = useState(
    dossier?.portraitAssetKey ?? '',
  );
  const [portraitConsentApproved, setPortraitConsentApproved] = useState(
    dossier?.portraitConsentApproved ?? false,
  );
  const [appointmentRequestEligible, setAppointmentRequestEligible] = useState(
    dossier?.appointmentRequestEligible ?? false,
  );
  const [onlineConsultationEligible, setOnlineConsultationEligible] = useState(
    dossier?.onlineConsultationEligible ?? false,
  );
  const [regNumber, setRegNumber] = useState(
    dossier?.registrationPrivate.registrationNumber ?? '',
  );
  const [regAuthority, setRegAuthority] = useState(
    dossier?.registrationPrivate.registrationAuthority ?? '',
  );

  // Qualifications & Fees local lists for edit mode
  const [qualifications, setQualifications] = useState(dossier?.qualifications ?? []);
  const [newDegree, setNewDegree] = useState('');
  const [newInstitution, setNewInstitution] = useState('');
  const [newYear, setNewYear] = useState('');

  const [fees, setFees] = useState(dossier?.fees ?? []);
  const [newFeeType, setNewFeeType] = useState<ConsultationTypeCode>('in_person');
  const [newFeeRupees, setNewFeeRupees] = useState('');
  const [newFeeDate, setNewFeeDate] = useState('2026-12-01');

  // Managed portrait asset metadata registration (no binaries stored in DB)
  const [newMediaKey, setNewMediaKey] = useState('');
  const [newMediaMime, setNewMediaMime] = useState('image/jpeg');
  const [newMediaAltEn, setNewMediaAltEn] = useState('');
  const [newMediaAltTe, setNewMediaAltTe] = useState('');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selfChangeSummary, setSelfChangeSummary] = useState('');

  const toggleLanguage = (lang: 'en' | 'te') => {
    setLanguagesSpoken((prev) =>
      prev.includes(lang)
        ? prev.length > 1
          ? prev.filter((item) => item !== lang)
          : prev
        : [...prev, lang],
    );
  };

  const toggleConsultationType = (ct: ConsultationTypeCode) => {
    setConsultationTypes((prev) =>
      prev.includes(ct)
        ? prev.length > 1
          ? prev.filter((item) => item !== ct)
          : prev
        : [...prev, ct],
    );
  };

  const handleSaveProfile = async (submitForReview: boolean) => {
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const payload = {
        fullName,
        approvedTitle: approvedTitle || null,
        designation:
          designationEn.trim() && designationTe.trim()
            ? { en: designationEn.trim(), te: designationTe.trim() }
            : null,
        primarySpecialityId,
        additionalSpecialityIds,
        qualificationsSummary,
        biography:
          bioEn.trim() && bioTe.trim()
            ? { en: bioEn.trim(), te: bioTe.trim() }
            : null,
        verifiedYearsOfExperience: yearsExp ? Number(yearsExp) : null,
        languagesSpoken,
        consultationTypes,
        schedulingMode,
        generalConsultationSchedule:
          generalScheduleEn.trim() && generalScheduleTe.trim()
            ? { en: generalScheduleEn.trim(), te: generalScheduleTe.trim() }
            : null,
        portraitAssetKey: portraitAssetKey || null,
        portraitConsentApproved,
        appointmentRequestEligible,
        onlineConsultationEligible,
        registrationNumber: regNumber.trim() || null,
        registrationAuthority: regAuthority.trim() || null,
      };

      if (mode === 'create') {
        const res = await createAdminConsultant({ slug, ...payload });
        setFeedback('Consultant draft profile created.');
        router.push(`/admin/consultants/${res.data.id}`);
      } else if (dossier) {
        await patchAdminConsultant(dossier.id, {
          action: 'update_draft',
          expectedVersion: dossier.version,
          submitForReview,
          ...payload,
        });
        setFeedback(
          submitForReview
            ? 'Draft saved and submitted for clinical verification review. Existing published public snapshot remains intact until published.'
            : 'Draft profile updated safely without altering live public snapshot.',
        );
        router.refresh();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save consultant profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddQualification = async () => {
    if (!dossier || !newDegree.trim()) return;
    setErrorMsg(null);
    try {
      const res = await postAdminConsultantQualification(dossier.id, {
        degreeName: newDegree.trim(),
        institution: newInstitution.trim() || null,
        completionYear: newYear ? Number(newYear) : null,
        displayOrder: qualifications.length + 1,
      });
      setQualifications((prev) => [...prev, res.data]);
      setNewDegree('');
      setNewInstitution('');
      setNewYear('');
      setFeedback('Qualification entry saved as pending clinical verification.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed adding qualification.');
    }
  };

  const handleVerifyQualification = async (qualId: string) => {
    if (!dossier) return;
    try {
      const res = await patchAdminConsultantQualifications(dossier.id, {
        action: 'verify',
        qualificationId: qualId,
        verificationStatus: 'verified',
        approvedForPublic: true,
      });
      const updated = res.data as typeof qualifications[number];
      setQualifications((prev) => prev.map((q) => (q.id === qualId ? updated : q)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to verify qualification.');
    }
  };

  const handleDeleteQualification = async (qualId: string) => {
    if (!dossier) return;
    try {
      await deleteAdminConsultantQualification(dossier.id, qualId);
      setQualifications((prev) => prev.filter((q) => q.id !== qualId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove qualification.');
    }
  };

  const handleSaveFee = async () => {
    if (!dossier || !newFeeRupees) return;
    const minorUnits = Math.round(Number(newFeeRupees) * 100);
    try {
      const res = await postAdminConsultantFee(dossier.id, {
        consultationType: newFeeType,
        amountMinorUnits: minorUnits,
        effectiveStartDate: newFeeDate,
      });
      setFees((prev) => [...prev, res.data]);
      setNewFeeRupees('');
      setFeedback('Consultation fee saved as draft; requires financial approval before public visibility.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed saving fee.');
    }
  };

  const handleApproveFee = async (feeId: string, expectedVersion: number) => {
    if (!dossier) return;
    try {
      const res = await patchApproveConsultantFee(dossier.id, {
        feeId,
        expectedVersion,
        decision: 'approve',
        approvedForPublic: true,
      });
      setFees((prev) => prev.map((f) => (f.id === feeId ? res.data : f)));
      setFeedback('Consultation fee approved for public profile display.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Fee approval failed.');
    }
  };

  const handleRegisterPortraitMeta = async () => {
    if (!newMediaKey.trim()) return;
    try {
      const res = await registerAdminMediaAsset({
        assetKey: newMediaKey.trim(),
        category: 'consultant_portrait',
        mimeType: newMediaMime,
        byteSize: 280000,
        width: 800,
        height: 1000,
        altEn: newMediaAltEn.trim() || `Verified portrait of ${fullName || 'consultant'}`,
        altTe: newMediaAltTe.trim() || `${fullName || 'వైద్యుల'} చిత్రం`,
        provenance: 'hospital_governance_portrait_registry',
        consentApproved: true,
        publicationEligible: true,
      });
      setPortraitAssetKey(res.data.assetKey);
      setPortraitConsentApproved(true);
      setNewMediaKey('');
      setFeedback('Portrait metadata registered (object storage pending; binary storage in DB disabled).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Portrait validation failed.');
    }
  };

  const handleSubmitSelfChangeRequest = async () => {
    if (!dossier || !selfChangeSummary.trim()) return;
    setSaving(true);
    try {
      await patchAdminConsultant(dossier.id, {
        action: 'request_own_profile_update',
        requestedChangesSummary: { requestedUpdateNote: selfChangeSummary.trim() },
      });
      setSelfChangeSummary('');
      setFeedback('Profile update request submitted for administrative review.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={dossier ? `/admin/consultants/${dossier.id}` : '/admin/consultants'}
          className="inline-flex items-center gap-1.5 text-body-sm font-medium text-emerald-brand hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {dossier ? 'Back to Dossier' : 'Back to Directory'}
        </Link>
        {dossier && (
          <p className="text-caption text-ink-secondary">
            {copy.labels.draftIsolationNotice[locale]}
          </p>
        )}
      </div>

      {feedback && (
        <div role="status" className="rounded-editorial border border-emerald-200 bg-emerald-50 px-4 py-3 text-body-sm text-emerald-950">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="rounded-editorial border border-red-200 bg-red-50 px-4 py-3 text-body-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {isSelfServiceOnly && dossier && (
        <div className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5">
          <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
            Request Profile Change (Consultant Self-Service)
          </h2>
          <p className="text-body-sm text-ink-secondary">
            Submit proposed updates to your biography, qualifications, or schedule notes for verification and approval.
          </p>
          <textarea
            value={selfChangeSummary}
            onChange={(e) => setSelfChangeSummary(e.target.value)}
            rows={4}
            className="w-full rounded-editorial border border-border-hairline p-3 text-body-sm"
            placeholder="Describe requested profile updates…"
          />
          <Button
            variant="primary"
            size="sm"
            isLoading={saving}
            onClick={() => void handleSubmitSelfChangeRequest()}
          >
            Submit Change Request
          </Button>
        </div>
      )}

      {canEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSaveProfile(false);
          }}
          className="space-y-6 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="c-title" className="mb-1 block text-caption font-medium text-ink-secondary">
                Approved Title
              </label>
              <input
                id="c-title"
                value={approvedTitle}
                onChange={(e) => setApprovedTitle(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              />
            </div>
            <div>
              <label htmlFor="c-name" className="mb-1 block text-caption font-medium text-ink-secondary">
                Full Name *
              </label>
              <input
                id="c-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              />
            </div>
            <div>
              <label htmlFor="c-slug" className="mb-1 block text-caption font-medium text-ink-secondary">
                URL Slug *
              </label>
              <input
                id="c-slug"
                required
                disabled={mode === 'edit'}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 font-mono text-body-sm disabled:bg-ivory-brand"
                placeholder="dr-firstname-lastname"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="c-desig-en" className="mb-1 block text-caption font-medium text-ink-secondary">
                Designation (English)
              </label>
              <input
                id="c-desig-en"
                value={designationEn}
                onChange={(e) => setDesignationEn(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              />
            </div>
            <div>
              <label htmlFor="c-desig-te" className="mb-1 block text-caption font-medium text-ink-secondary">
                Designation (Telugu)
              </label>
              <input
                id="c-desig-te"
                value={designationTe}
                onChange={(e) => setDesignationTe(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="c-primary-spec" className="mb-1 block text-caption font-medium text-ink-secondary">
                Primary Speciality *
              </label>
              <select
                id="c-primary-spec"
                value={primarySpecialityId}
                onChange={(e) => setPrimarySpecialityId(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline bg-clinical-white px-3 text-body-sm"
              >
                {specialities.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name[locale]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="c-exp" className="mb-1 block text-caption font-medium text-ink-secondary">
                Verified Years of Experience
              </label>
              <input
                id="c-exp"
                type="number"
                min={0}
                max={70}
                value={yearsExp}
                onChange={(e) => setYearsExp(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              />
            </div>

            <div>
              <label htmlFor="c-sched-mode" className="mb-1 block text-caption font-medium text-ink-secondary">
                {copy.labels.schedulingMode[locale]}
              </label>
              <select
                id="c-sched-mode"
                value={schedulingMode}
                onChange={(e) => setSchedulingMode(e.target.value as ConsultantSchedulingMode)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline bg-clinical-white px-3 text-body-sm"
              >
                <option value="session_based">Session-Based Requests</option>
                <option value="exact_slot">Exact Time Slot Allocation</option>
              </select>
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-caption font-medium text-ink-secondary">
              Additional Specialities
            </p>
            <div className="flex flex-wrap gap-2">
              {specialities
                .filter((sp) => sp.id !== primarySpecialityId)
                .map((sp) => {
                  const checked = additionalSpecialityIds.includes(sp.id);
                  return (
                    <label
                      key={sp.id}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border-hairline px-3 py-1 text-caption"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setAdditionalSpecialityIds((prev) =>
                            checked
                              ? prev.filter((id) => id !== sp.id)
                              : [...prev, sp.id],
                          )
                        }
                      />
                      {sp.name[locale]}
                    </label>
                  );
                })}
            </div>
          </div>

          <div>
            <label htmlFor="c-qual-summary" className="mb-1 block text-caption font-medium text-ink-secondary">
              Approved Qualifications Summary *
            </label>
            <input
              id="c-qual-summary"
              required
              value={qualificationsSummary}
              onChange={(e) => setQualificationsSummary(e.target.value)}
              className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              placeholder="MBBS, MS (Orthopaedics)"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="c-bio-en" className="mb-1 block text-caption font-medium text-ink-secondary">
                Clinical Biography (English)
              </label>
              <textarea
                id="c-bio-en"
                rows={3}
                value={bioEn}
                onChange={(e) => setBioEn(e.target.value)}
                className="w-full rounded-editorial border border-border-hairline p-3 text-body-sm"
              />
            </div>
            <div>
              <label htmlFor="c-bio-te" className="mb-1 block text-caption font-medium text-ink-secondary">
                Clinical Biography (Telugu)
              </label>
              <textarea
                id="c-bio-te"
                rows={3}
                value={bioTe}
                onChange={(e) => setBioTe(e.target.value)}
                className="w-full rounded-editorial border border-border-hairline p-3 text-body-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="c-gen-en" className="mb-1 block text-caption font-medium text-ink-secondary">
                General OPD Timings Note (English)
              </label>
              <input
                id="c-gen-en"
                value={generalScheduleEn}
                onChange={(e) => setGeneralScheduleEn(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              />
            </div>
            <div>
              <label htmlFor="c-gen-te" className="mb-1 block text-caption font-medium text-ink-secondary">
                General OPD Timings Note (Telugu)
              </label>
              <input
                id="c-gen-te"
                value={generalScheduleTe}
                onChange={(e) => setGeneralScheduleTe(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <p className="mb-1.5 text-caption font-medium text-ink-secondary">Languages Spoken</p>
              <div className="flex gap-3">
                {(['en', 'te'] as const).map((lang) => (
                  <label key={lang} className="inline-flex items-center gap-1.5 text-body-sm">
                    <input
                      type="checkbox"
                      checked={languagesSpoken.includes(lang)}
                      onChange={() => toggleLanguage(lang)}
                    />
                    {lang === 'en' ? 'English' : 'Telugu'}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-caption font-medium text-ink-secondary">Consultation Types</p>
              <div className="flex flex-wrap gap-3">
                {(['in_person', 'follow_up', 'online'] as const).map((ct) => (
                  <label key={ct} className="inline-flex items-center gap-1.5 text-body-sm">
                    <input
                      type="checkbox"
                      checked={consultationTypes.includes(ct)}
                      onChange={() => toggleConsultationType(ct)}
                    />
                    {ct}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-border-hairline pt-4 md:grid-cols-2">
            <div>
              <label htmlFor="c-reg-num" className="mb-1 block text-caption font-medium text-ink-secondary">
                Private Registration Number (Admin/Reviewer Restricted)
              </label>
              <input
                id="c-reg-num"
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              />
            </div>
            <div>
              <label htmlFor="c-reg-auth" className="mb-1 block text-caption font-medium text-ink-secondary">
                Medical Registration Council Authority
              </label>
              <input
                id="c-reg-auth"
                value={regAuthority}
                onChange={(e) => setRegAuthority(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline px-3 text-body-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-border-hairline pt-4 md:grid-cols-2">
            <div>
              <label htmlFor="c-portrait" className="mb-1 block text-caption font-medium text-ink-secondary">
                Approved Managed Portrait Asset
              </label>
              <select
                id="c-portrait"
                value={portraitAssetKey}
                onChange={(e) => setPortraitAssetKey(e.target.value)}
                className="min-h-[40px] w-full rounded-editorial border border-border-hairline bg-clinical-white px-3 text-body-sm"
              >
                <option value="">Editorial fallback monogram (no portrait)</option>
                {mediaAssets.map((m) => (
                  <option key={m.id} value={m.assetKey}>
                    {m.assetKey} ({m.mimeType}, {m.width}x{m.height})
                  </option>
                ))}
              </select>
              <label className="mt-2 inline-flex items-center gap-2 text-caption text-ink-secondary">
                <input
                  type="checkbox"
                  checked={portraitConsentApproved}
                  onChange={(e) => setPortraitConsentApproved(e.target.checked)}
                />
                Portrait publication consent verified
              </label>
            </div>

            <div className="space-y-2">
              <p className="text-caption font-medium text-ink-secondary">
                Register Portrait Metadata ({copy.labels.portraitStorageNotice[locale]})
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Asset key (e.g. dr-portrait-01)"
                  value={newMediaKey}
                  onChange={(e) => setNewMediaKey(e.target.value)}
                  className="min-h-[36px] rounded border border-border-hairline px-2 text-caption"
                />
                <select
                  aria-label="Portrait MIME type"
                  value={newMediaMime}
                  onChange={(e) => setNewMediaMime(e.target.value)}
                  className="min-h-[36px] rounded border border-border-hairline bg-clinical-white px-2 text-caption"
                >
                  <option value="image/jpeg">image/jpeg</option>
                  <option value="image/png">image/png</option>
                  <option value="image/webp">image/webp</option>
                </select>
                <input
                  placeholder="Alt English"
                  value={newMediaAltEn}
                  onChange={(e) => setNewMediaAltEn(e.target.value)}
                  className="min-h-[36px] rounded border border-border-hairline px-2 text-caption"
                />
                <input
                  placeholder="Alt Telugu"
                  value={newMediaAltTe}
                  onChange={(e) => setNewMediaAltTe(e.target.value)}
                  className="min-h-[36px] rounded border border-border-hairline px-2 text-caption"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleRegisterPortraitMeta()}
              >
                Register Metadata
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 border-t border-border-hairline pt-4">
            <label className="inline-flex items-center gap-2 text-body-sm">
              <input
                type="checkbox"
                checked={appointmentRequestEligible}
                onChange={(e) => setAppointmentRequestEligible(e.target.checked)}
              />
              Eligible for online appointment requests
            </label>
            <label className="inline-flex items-center gap-2 text-body-sm">
              <input
                type="checkbox"
                checked={onlineConsultationEligible}
                onChange={(e) => setOnlineConsultationEligible(e.target.checked)}
              />
              Online consultation information eligible
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-border-hairline pt-4">
            <Button type="submit" variant="outline" isLoading={saving} leftIcon={<Save className="h-4 w-4" />}>
              {copy.actions.saveDraft[locale]}
            </Button>
            {mode === 'edit' && (
              <Button
                type="button"
                variant="primary"
                isLoading={saving}
                leftIcon={<FileText className="h-4 w-4" />}
                onClick={() => void handleSaveProfile(true)}
              >
                {copy.actions.submitForReview[locale]}
              </Button>
            )}
          </div>
        </form>
      )}

      {mode === 'edit' && dossier && canEdit && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Structured Qualifications Panel */}
          <section className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5">
            <h3 className="font-heading text-body font-semibold text-navy-brand">
              Structured Qualifications & Fellowships
            </h3>
            <ul className="space-y-2">
              {qualifications.map((q) => (
                <li
                  key={q.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-hairline px-3 py-2 text-body-sm"
                >
                  <div>
                    <span className="font-medium text-navy-brand">{q.degreeName}</span>
                    {q.institution && (
                      <span className="ml-2 text-caption text-ink-secondary">· {q.institution}</span>
                    )}
                    {q.completionYear && (
                      <span className="ml-1 text-caption text-ink-muted">({q.completionYear})</span>
                    )}
                    <p className="text-caption text-ink-muted">
                      Status: {q.verificationStatus} {q.approvedForPublic ? '· Public' : '· Internal'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {canVerify && q.verificationStatus !== 'verified' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                        onClick={() => void handleVerifyQualification(q.id)}
                      >
                        Verify
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleDeleteQualification(q.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-1 gap-2 border-t border-border-hairline pt-3 sm:grid-cols-3">
              <input
                placeholder="Degree / Fellowship"
                value={newDegree}
                onChange={(e) => setNewDegree(e.target.value)}
                className="min-h-[36px] rounded border border-border-hairline px-2 text-caption"
              />
              <input
                placeholder="Institution"
                value={newInstitution}
                onChange={(e) => setNewInstitution(e.target.value)}
                className="min-h-[36px] rounded border border-border-hairline px-2 text-caption"
              />
              <div className="flex gap-1.5">
                <input
                  placeholder="Year"
                  type="number"
                  value={newYear}
                  onChange={(e) => setNewYear(e.target.value)}
                  className="min-h-[36px] w-20 rounded border border-border-hairline px-2 text-caption"
                />
                <Button type="button" variant="secondary" size="sm" onClick={() => void handleAddQualification()}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add
                </Button>
              </div>
            </div>
          </section>

          {/* Consultation Fees Panel */}
          <section className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5">
            <h3 className="font-heading text-body font-semibold text-navy-brand">
              Consultation Fee Proposals (INR)
            </h3>
            <ul className="space-y-2">
              {fees.map((f) => (
                <li
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-hairline px-3 py-2 text-body-sm"
                >
                  <div>
                    <span className="font-semibold text-navy-brand">
                      INR {(f.amountMinorUnits / 100).toFixed(2)}
                    </span>{' '}
                    · {f.consultationType} ({f.effectiveStartDate})
                    <p className="text-caption text-ink-muted">
                      {f.approvalStatus} {f.approvedForPublic ? '· Published publicly' : '· Internal only'}
                    </p>
                  </div>
                  {canApproveFees && f.approvalStatus !== 'approved' && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => void handleApproveFee(f.id, f.version)}
                    >
                      Approve Fee
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-1 gap-2 border-t border-border-hairline pt-3 sm:grid-cols-3">
              <select
                aria-label="Fee consultation type"
                value={newFeeType}
                onChange={(e) => setNewFeeType(e.target.value as ConsultationTypeCode)}
                className="min-h-[36px] rounded border border-border-hairline bg-clinical-white px-2 text-caption"
              >
                <option value="in_person">In-Person</option>
                <option value="follow_up">Follow-Up</option>
                <option value="online">Online</option>
              </select>
              <input
                type="number"
                placeholder="Fee in INR (e.g. 500)"
                value={newFeeRupees}
                onChange={(e) => setNewFeeRupees(e.target.value)}
                className="min-h-[36px] rounded border border-border-hairline px-2 text-caption"
              />
              <div className="flex gap-1.5">
                <input
                  type="date"
                  value={newFeeDate}
                  onChange={(e) => setNewFeeDate(e.target.value)}
                  className="min-h-[36px] flex-1 rounded border border-border-hairline px-2 text-caption"
                />
                <Button type="button" variant="secondary" size="sm" onClick={() => void handleSaveFee()}>
                  Save
                </Button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
