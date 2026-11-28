'use client';

import { useState } from 'react';
import { Briefcase, CheckCircle2, HeartHandshake, Scale, ShieldCheck } from 'lucide-react';
import type {
  CmsCareerOpeningEntity,
  CmsLegalDocumentEntity,
  CmsPatientExperienceEntity,
} from '@/domain/admin/cms-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import {
  actOnCmsLegalVersion,
  createCmsLegalVersion,
  saveCmsCareerOpening,
  saveCmsPatientExperience,
} from '@/lib/api/admin-cms-contracts';
import type { EmploymentType, JobVacancyActiveStatus } from '@/types/public-pages';
import { Button } from '@/components/ui/button';
import {
  CmsLifecycleBadge,
  CmsSubnavigationBar,
  CmsVerificationBadge,
  hasCmsPermission,
} from './cms-shared-badges';

export function CmsReviewsWorkspace({
  context,
  initialExperiences,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialExperiences: ReadonlyArray<CmsPatientExperienceEntity>;
}) {
  const [items, setItems] = useState(initialExperiences);
  const [nameOrInitials, setNameOrInitials] = useState('');
  const [excerptEn, setExcerptEn] = useState('');
  const [excerptTe, setExcerptTe] = useState('');
  const [sourceLabel, setSourceLabel] = useState('Documented written hospital feedback');
  const [consentApproved, setConsentApproved] = useState(false);
  const [verified, setVerified] = useState(false);
  const [publish, setPublish] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canUpdate = hasCmsPermission(context, 'content.update');
  const canPublish = hasCmsPermission(context, 'content.publish');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await saveCmsPatientExperience({
      displayNameOrInitials: nameOrInitials,
      excerpt: { en: excerptEn, te: excerptTe },
      sourceLabel,
      consentApproved,
      isSnapshotMetricOnly: false,
      verificationStatus: verified ? 'verified' : 'pending_review',
      status: canPublish && publish ? 'PUBLISHED' : 'DRAFT',
    });
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setItems((prev) => [res.data, ...prev]);
    setNameOrInitials('');
    setExcerptEn('');
    setFeedback('Patient feedback record saved cleanly.');
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/reviews" />
      {feedback && <div role="status" className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm">{feedback}</div>}
      <div className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          Consented Patient Experiences ({items.length})
        </h2>
        <p className="text-caption text-ink-secondary">
          Public display strictly requires verified feedback with documented patient permission. Fabricated quotes or unpermitted live Google Maps scraping are blocked.
        </p>
        {items.map((item) => (
          <div key={item.id} className="rounded-editorial border border-border-hairline p-4">
            <div className="flex flex-wrap items-center gap-2">
              <HeartHandshake className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
              <span className="font-semibold text-navy-brand">{item.displayNameOrInitials}</span>
              <CmsLifecycleBadge status={item.status} />
              <CmsVerificationBadge status={item.verificationStatus} />
            </div>
            <p className="mt-1 text-caption text-ink-secondary">{item.excerpt.en}</p>
            <p className="mt-1 text-[0.72rem] text-ink-muted">
              Consent: {item.consentApproved ? 'Documented' : 'Pending'} · Source: {item.sourceLabel}
            </p>
          </div>
        ))}
      </div>
      {canUpdate && (
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-5 md:grid-cols-2">
          <input required aria-label="Initials" placeholder="Display Name / Initials (e.g. R. K.)" value={nameOrInitials} onChange={(e) => setNameOrInitials(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Source Label" placeholder="Source Reference" value={sourceLabel} onChange={(e) => setSourceLabel(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Excerpt EN" placeholder="Patient experience excerpt (EN)" value={excerptEn} onChange={(e) => setExcerptEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input aria-label="Excerpt TE" placeholder="Excerpt (TE draft)" value={excerptTe} onChange={(e) => setExcerptTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <label className="inline-flex items-center gap-2 text-caption"><input type="checkbox" checked={consentApproved} onChange={(e) => setConsentApproved(e.target.checked)} /> Written permission documented</label>
          <label className="inline-flex items-center gap-2 text-caption"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} /> Verified authentic submission</label>
          {canPublish && <label className="inline-flex items-center gap-2 text-caption"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> Publish immediately</label>}
          <div><Button type="submit">Save Experience Record</Button></div>
        </form>
      )}
    </div>
  );
}

export function CmsCareersWorkspace({
  context,
  initialCareers,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialCareers: ReadonlyArray<CmsCareerOpeningEntity>;
}) {
  const [items, setItems] = useState(initialCareers);
  const [slug, setSlug] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [deptEn, setDeptEn] = useState('Nursing');
  const [empType, setEmpType] = useState<EmploymentType>('full_time');
  const [descEn, setDescEn] = useState('');
  const [applyEn, setApplyEn] = useState('Contact Tirupati reception during Mon–Sat hours.');
  const [vacancyStatus, setVacancyStatus] = useState<JobVacancyActiveStatus>('on_hold');
  const [publish, setPublish] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canUpdate = hasCmsPermission(context, 'content.update');
  const canPublish = hasCmsPermission(context, 'content.publish');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await saveCmsCareerOpening({
      slug,
      title: { en: titleEn, te: '' },
      department: { en: deptEn, te: '' },
      employmentType: empType,
      location: { en: 'Tirupati Campus', te: 'తిరుపతి' },
      description: { en: descEn, te: '' },
      qualificationRequirements: [],
      applicationInstructions: { en: applyEn, te: '' },
      vacancyStatus,
      status: canPublish && publish ? 'PUBLISHED' : 'DRAFT',
    });
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setItems((prev) => [res.data, ...prev]);
    setSlug('');
    setTitleEn('');
    setDescEn('');
    setFeedback('Genuine career opening saved cleanly.');
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/careers" />
      {feedback && <div role="status" className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm">{feedback}</div>}
      <div className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          Hospital Careers Governance ({items.length})
        </h2>
        <p className="text-caption text-ink-secondary">
          When zero active verified vacancies exist, `/careers` presents an honest reception enquiry fallback rather than fabricated listings or resume uploads.
        </p>
        {items.map((job) => (
          <div key={job.id} className="rounded-editorial border border-border-hairline p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Briefcase className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
              <span className="font-semibold text-navy-brand">{job.title.en}</span>
              <CmsLifecycleBadge status={job.status} />
              <span className="text-caption text-ink-muted">{job.vacancyStatus}</span>
            </div>
            <p className="mt-1 text-caption text-ink-secondary">{job.department.en} · {job.description.en}</p>
          </div>
        ))}
      </div>
      {canUpdate && (
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-5 md:grid-cols-2">
          <input required aria-label="Vacancy Slug" placeholder="staff-nurse-icu" value={slug} onChange={(e) => setSlug(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Job Title EN" placeholder="Role Title (EN)" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Department" placeholder="Department" value={deptEn} onChange={(e) => setDeptEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <select aria-label="Employment Type" value={empType} onChange={(e) => setEmpType(e.target.value as EmploymentType)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm">
            <option value="full_time">Full Time</option>
            <option value="part_time">Part Time</option>
            <option value="contract">Contract</option>
            <option value="visiting_specialist">Visiting Specialist</option>
          </select>
          <input required aria-label="Description EN" placeholder="Role Scope (EN)" value={descEn} onChange={(e) => setDescEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Application Instructions" placeholder="How to enquire with reception" value={applyEn} onChange={(e) => setApplyEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <select aria-label="Vacancy Status" value={vacancyStatus} onChange={(e) => setVacancyStatus(e.target.value as JobVacancyActiveStatus)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm">
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="closed">Closed</option>
          </select>
          {canPublish && <label className="inline-flex items-center gap-2 text-caption"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> Publish vacancy listing</label>}
          <div><Button type="submit">Save Vacancy Entry</Button></div>
        </form>
      )}
    </div>
  );
}

export function CmsLegalDocumentsWorkspace({
  context,
  initialLegalDocs,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialLegalDocs: ReadonlyArray<CmsLegalDocumentEntity>;
}) {
  const { locale } = useLanguage();
  const [docs, setDocs] = useState(initialLegalDocs);
  const [docType, setDocType] =
    useState<CmsLegalDocumentEntity['documentType']>('privacy-policy');
  const [versionTag, setVersionTag] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [subtitleEn, setSubtitleEn] = useState('');
  const [sectionHeadingEn, setSectionHeadingEn] = useState('');
  const [sectionParaEn, setSectionParaEn] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const canCreate = hasCmsPermission(context, 'content.create');
  const canLegalReview = hasCmsPermission(context, 'legal_content.review');
  const canLegalPublish = hasCmsPermission(context, 'legal_content.publish');

  async function handleCreateVersion(e: React.FormEvent) {
    e.preventDefault();
    setBusyId('new');
    setFeedback(null);
    const res = await createCmsLegalVersion({
      documentType: docType,
      versionTag,
      title: { en: titleEn, te: '' },
      subtitle: { en: subtitleEn, te: '' },
      sections: [
        {
          id: 'section-1',
          heading: { en: sectionHeadingEn, te: '' },
          paragraphs: [{ en: sectionParaEn, te: '' }],
        },
      ],
    });
    setBusyId(null);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setDocs((prev) => [res.data, ...prev]);
    setVersionTag('');
    setTitleEn('');
    setSubtitleEn('');
    setSectionHeadingEn('');
    setSectionParaEn('');
    setFeedback(`Created immutable version "${res.data.versionTag}" cleanly without altering historical patient privacy acknowledgements.`);
  }

  async function handleAction(
    doc: CmsLegalDocumentEntity,
    action: 'SUBMIT' | 'LEGAL_APPROVE' | 'LEGAL_REJECT' | 'PUBLISH' | 'UNPUBLISH',
  ) {
    setBusyId(doc.id);
    setFeedback(null);
    const res = await actOnCmsLegalVersion({
      legalId: doc.id,
      expectedVersion: doc.version,
      action,
    });
    setBusyId(null);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setDocs((prev) => prev.map((d) => (d.id === doc.id ? res.data : d)));
    setFeedback(`Legal version "${res.data.versionTag}" updated (${res.data.status} / ${res.data.legalReviewStatus}).`);
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/legal" />
      <div role="note" className="rounded-panel border border-emerald-brand/25 bg-sage-brand/30 p-4 text-body-sm text-navy-brand">
        {ADMIN_UI_COPY.cmsGovernance.legalImmutableNotice[locale]}
      </div>
      {feedback && <div role="status" className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm">{feedback}</div>}

      <div className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          Versioned Legal Documents ({docs.length})
        </h2>
        {docs.map((doc) => (
          <div key={doc.id} className="flex flex-wrap items-center justify-between gap-4 rounded-editorial border border-border-hairline p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Scale className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                <span className="font-mono text-caption font-semibold text-navy-brand">
                  {doc.documentType} · {doc.versionTag}
                </span>
                <CmsLifecycleBadge status={doc.status} />
                <span className="text-caption font-medium text-ink-secondary">
                  Legal Review: {doc.legalReviewStatus}
                </span>
              </div>
              <p className="font-semibold text-navy-brand">{doc.title.en}</p>
              <p className="text-caption text-ink-muted">
                Preserved Patient Privacy Acknowledgements: <strong>{doc.acknowledgedPatientCount}</strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {doc.legalReviewStatus === 'draft' && (
                <Button variant="outline" className="!min-h-[36px] !px-3 !py-1 text-caption" disabled={busyId === doc.id} onClick={() => handleAction(doc, 'SUBMIT')}>
                  Submit Legal Review
                </Button>
              )}
              {canLegalReview && doc.legalReviewStatus !== 'approved' && (
                <Button variant="outline" className="!min-h-[36px] !px-3 !py-1 text-caption" disabled={busyId === doc.id} onClick={() => handleAction(doc, 'LEGAL_APPROVE')}>
                  <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  Approve Legally
                </Button>
              )}
              {canLegalPublish && doc.status !== 'PUBLISHED' && (
                <Button className="!min-h-[36px] !px-3 !py-1 text-caption" disabled={busyId === doc.id} onClick={() => handleAction(doc, 'PUBLISH')}>
                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  Publish Version
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {canCreate && (
        <form onSubmit={handleCreateVersion} className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-5 md:grid-cols-2">
          <h3 className="font-heading text-title-sm font-semibold text-navy-brand md:col-span-2">
            Author New Immutable Legal Document Version
          </h3>
          <select aria-label="Document Type" value={docType} onChange={(e) => setDocType(e.target.value as CmsLegalDocumentEntity['documentType'])} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm">
            <option value="privacy-policy">Privacy Policy</option>
            <option value="terms-and-conditions">Terms and Conditions</option>
            <option value="accessibility">Accessibility Statement</option>
            <option value="appointment-request-terms">Appointment Request Terms</option>
            <option value="communication-preferences">Communication Preferences</option>
            <option value="cookie-information">Cookie & Essential Notice</option>
            <option value="medical-disclaimer">Medical Disclaimer</option>
          </select>
          <input required aria-label="Version Tag" placeholder="v2.0-draft" value={versionTag} onChange={(e) => setVersionTag(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Document Title EN" placeholder="Policy Title (EN)" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Subtitle EN" placeholder="Policy Subtitle (EN)" value={subtitleEn} onChange={(e) => setSubtitleEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Section Heading EN" placeholder="Section 1 Heading (EN)" value={sectionHeadingEn} onChange={(e) => setSectionHeadingEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Section Body EN" placeholder="Section 1 Text (EN)" value={sectionParaEn} onChange={(e) => setSectionParaEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <div><Button type="submit" disabled={busyId === 'new'}>Create New Legal Version</Button></div>
        </form>
      )}
    </div>
  );
}
