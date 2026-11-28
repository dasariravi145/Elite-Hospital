'use client';

import { useState } from 'react';
import {
  Globe,
  Megaphone,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import type {
  CmsFaqEntity,
  CmsRedirectEntity,
  CmsSeoMetadataEntity,
  CmsTreatmentEntity,
  HospitalAnnouncementEntity,
  HospitalFacilityEntity,
  KnowledgeSourceDocumentMetadata,
} from '@/domain/admin/cms-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import {
  mutateCmsTreatment,
  saveCmsAnnouncement,
  saveCmsFacility,
  saveCmsFaq,
  saveCmsSeoOrRedirect,
} from '@/lib/api/admin-cms-contracts';
import type { FaqCategorySlug } from '@/types/public-pages';
import { Button } from '@/components/ui/button';
import {
  CmsLifecycleBadge,
  CmsSubnavigationBar,
  CmsVerificationBadge,
  hasCmsPermission,
} from './cms-shared-badges';

export function CmsTreatmentsWorkspace({
  context,
  initialTreatments,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialTreatments: ReadonlyArray<CmsTreatmentEntity>;
}) {
  const [items, setItems] = useState(initialTreatments);
  const [slug, setSlug] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameTe, setNameTe] = useState('');
  const [summaryEn, setSummaryEn] = useState('');
  const [summaryTe, setSummaryTe] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const canUpdate = hasCmsPermission(context, 'content.update');
  const canMedicalReview = hasCmsPermission(context, 'medical_content.review');
  const canPublish = hasCmsPermission(context, 'content.publish');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusyId('new');
    setFeedback(null);
    const res = await mutateCmsTreatment({
      mode: 'save',
      slug,
      name: { en: nameEn, te: nameTe },
      summary: { en: summaryEn, te: summaryTe },
    });
    setBusyId(null);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setItems((prev) => [res.data, ...prev.filter((i) => i.id !== res.data.id)]);
    setSlug('');
    setNameEn('');
    setNameTe('');
    setSummaryEn('');
    setSummaryTe('');
    setFeedback(`Saved treatment "${res.data.slug}" into PENDING_REVIEW awaiting clinical approval.`);
  }

  async function handleLifecycle(
    item: CmsTreatmentEntity,
    action: 'CLINICAL_APPROVE' | 'CLINICAL_REJECT' | 'PUBLISH' | 'UNPUBLISH',
  ) {
    setBusyId(item.id);
    setFeedback(null);
    const res = await mutateCmsTreatment({
      mode: 'lifecycle',
      treatmentId: item.id,
      expectedVersion: item.version,
      action,
    });
    setBusyId(null);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setItems((prev) => prev.map((t) => (t.id === item.id ? res.data : t)));
    setFeedback(`Treatment "${res.data.slug}" transitioned cleanly to ${res.data.status}.`);
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/content/treatments" />

      {feedback && (
        <div role="status" className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm text-navy-brand">
          {feedback}
        </div>
      )}

      <div className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          Treatments & Procedures Governance ({items.length})
        </h2>
        <p className="text-caption text-ink-secondary">
          Independent clinical review approval (`approved`) is strictly required before publishing any procedure page publicly.
        </p>

        {items.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 rounded-editorial border border-border-hairline p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-caption font-semibold text-navy-brand">{item.slug}</span>
                <CmsLifecycleBadge status={item.status} />
                <span className="text-caption font-medium text-ink-secondary">
                  Clinical: {item.clinicalReviewStatus}
                </span>
              </div>
              <p className="font-semibold text-navy-brand">{item.name.en}</p>
              <p className="text-caption text-ink-secondary">{item.summary.en}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {canMedicalReview && item.clinicalReviewStatus !== 'approved' && (
                <Button
                  variant="outline"
                  className="!min-h-[36px] !px-3 !py-1 text-caption"
                  disabled={busyId === item.id}
                  onClick={() => handleLifecycle(item, 'CLINICAL_APPROVE')}
                >
                  <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  Approve Clinically
                </Button>
              )}
              {canPublish && item.status !== 'PUBLISHED' && (
                <Button
                  className="!min-h-[36px] !px-3 !py-1 text-caption"
                  disabled={busyId === item.id}
                  onClick={() => handleLifecycle(item, 'PUBLISH')}
                >
                  Publish
                </Button>
              )}
              {canPublish && item.status === 'PUBLISHED' && (
                <Button
                  variant="outline"
                  className="!min-h-[36px] !px-3 !py-1 text-caption"
                  disabled={busyId === item.id}
                  onClick={() => handleLifecycle(item, 'UNPUBLISH')}
                >
                  Unpublish
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {canUpdate && (
        <form onSubmit={handleSave} className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5">
          <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
            Register or Update Treatment Draft
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <input required aria-label="Treatment Slug" placeholder="knee-replacement" value={slug} onChange={(e) => setSlug(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
            <input required aria-label="Treatment Name EN" placeholder="Title (EN)" value={nameEn} onChange={(e) => setNameEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
            <input aria-label="Treatment Name TE" placeholder="Title (TE draft)" value={nameTe} onChange={(e) => setNameTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
            <input required aria-label="Summary EN" placeholder="Clinical overview summary (EN)" value={summaryEn} onChange={(e) => setSummaryEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
            <input aria-label="Summary TE" placeholder="Summary (TE draft)" value={summaryTe} onChange={(e) => setSummaryTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          </div>
          <Button type="submit" disabled={busyId === 'new'}>
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Save Treatment Draft
          </Button>
        </form>
      )}
    </div>
  );
}

export function CmsFacilitiesWorkspace({
  context,
  initialFacilities,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialFacilities: ReadonlyArray<HospitalFacilityEntity>;
}) {
  const [items, setItems] = useState(initialFacilities);
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<HospitalFacilityEntity['category']>('wards');
  const [nameEn, setNameEn] = useState('');
  const [nameTe, setNameTe] = useState('');
  const [descEn, setDescEn] = useState('');
  const [descTe, setDescTe] = useState('');
  const [publish, setPublish] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canUpdate = hasCmsPermission(context, 'content.update');
  const canPublish = hasCmsPermission(context, 'content.publish');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await saveCmsFacility({
      slug,
      category,
      name: { en: nameEn, te: nameTe },
      description: { en: descEn, te: descTe },
      publish: canPublish && publish,
    });
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setItems((prev) => [res.data, ...prev]);
    setSlug('');
    setNameEn('');
    setDescEn('');
    setFeedback(`Facility "${res.data.slug}" saved.`);
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/content/facilities" />
      {feedback && <div role="status" className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm">{feedback}</div>}
      <div className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">Hospital Facilities ({items.length})</h2>
        {items.map((f) => (
          <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-hairline p-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-navy-brand">{f.name.en}</span>
                <CmsLifecycleBadge status={f.status} />
                <CmsVerificationBadge status={f.verificationStatus} />
              </div>
              <p className="mt-1 text-caption text-ink-secondary">{f.description.en}</p>
            </div>
          </div>
        ))}
      </div>
      {canUpdate && (
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-5 md:grid-cols-2">
          <input required aria-label="Facility Slug" placeholder="inpatient-wards" value={slug} onChange={(e) => setSlug(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value as HospitalFacilityEntity['category'])} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm">
            <option value="wards">Inpatient Wards</option>
            <option value="waiting_area">Waiting Area</option>
            <option value="reception_entrance">Reception & Entrance</option>
            <option value="icu">ICU Care</option>
            <option value="diagnostics_xray">X-ray & Diagnostics</option>
            <option value="pharmacy">Pharmacy</option>
            <option value="other_verified">Other Verified</option>
          </select>
          <input required aria-label="Facility Name EN" placeholder="Facility Name (EN)" value={nameEn} onChange={(e) => setNameEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input aria-label="Facility Name TE" placeholder="Facility Name (TE)" value={nameTe} onChange={(e) => setNameTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Description EN" placeholder="Verified description (EN)" value={descEn} onChange={(e) => setDescEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input aria-label="Description TE" placeholder="Description (TE)" value={descTe} onChange={(e) => setDescTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          {canPublish && (
            <label className="inline-flex items-center gap-2 text-caption">
              <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
              Publish immediately
            </label>
          )}
          <div>
            <Button type="submit">Save Facility Entry</Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function CmsAnnouncementsWorkspace({
  context,
  initialAnnouncements,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialAnnouncements: ReadonlyArray<HospitalAnnouncementEntity>;
}) {
  const [items, setItems] = useState(initialAnnouncements);
  const [titleEn, setTitleEn] = useState('');
  const [titleTe, setTitleTe] = useState('');
  const [msgEn, setMsgEn] = useState('');
  const [msgTe, setMsgTe] = useState('');
  const [category, setCategory] =
    useState<HospitalAnnouncementEntity['category']>('opd_schedule_update');
  const [startsAtIso, setStartsAtIso] = useState('2026-11-26T00:00');
  const [expiresAtIso, setExpiresAtIso] = useState('');
  const [publish, setPublish] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canUpdate = hasCmsPermission(context, 'content.update');
  const canPublish = hasCmsPermission(context, 'content.publish');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await saveCmsAnnouncement({
      title: { en: titleEn, te: titleTe },
      message: { en: msgEn, te: msgTe },
      category,
      applicablePages: ['/', '/contact'],
      startsAtIso: new Date(startsAtIso).toISOString(),
      expiresAtIso: expiresAtIso ? new Date(expiresAtIso).toISOString() : null,
      publish: canPublish && publish,
    });
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setItems((prev) => [res.data, ...prev]);
    setTitleEn('');
    setMsgEn('');
    setFeedback('Hospital announcement notice saved cleanly.');
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/content/announcements" />
      {feedback && <div role="status" className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm">{feedback}</div>}
      <div className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          Hospital Announcements & Notices ({items.length})
        </h2>
        {items.map((a) => (
          <div key={a.id} className="rounded-editorial border border-border-hairline p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Megaphone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
              <span className="font-semibold text-navy-brand">{a.title.en}</span>
              <CmsLifecycleBadge status={a.status} />
            </div>
            <p className="mt-1 text-caption text-ink-secondary">{a.message.en}</p>
            <p className="mt-1 text-[0.72rem] text-ink-muted">
              Active from {a.startsAt.toISOString().slice(0, 16)} {a.expiresAt ? `until ${a.expiresAt.toISOString().slice(0, 16)}` : '(no expiry)'}
            </p>
          </div>
        ))}
      </div>
      {canUpdate && (
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-5 md:grid-cols-2">
          <input required aria-label="Announcement Title EN" placeholder="Notice Heading (EN)" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input aria-label="Announcement Title TE" placeholder="Notice Heading (TE)" value={titleTe} onChange={(e) => setTitleTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Message EN" placeholder="Announcement Message (EN)" value={msgEn} onChange={(e) => setMsgEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input aria-label="Message TE" placeholder="Announcement Message (TE)" value={msgTe} onChange={(e) => setMsgTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <select aria-label="Announcement Category" value={category} onChange={(e) => setCategory(e.target.value as HospitalAnnouncementEntity['category'])} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm">
            <option value="opd_schedule_update">OPD Schedule Update</option>
            <option value="holiday_notice">Holiday Notice</option>
            <option value="consultant_notice">Consultant Notice</option>
            <option value="hospital_event">Hospital Event</option>
            <option value="health_camp">Health Camp</option>
            <option value="operational_change">Operational Change</option>
          </select>
          <div className="flex gap-2">
            <input type="datetime-local" aria-label="Starts At" value={startsAtIso} onChange={(e) => setStartsAtIso(e.target.value)} className="rounded-editorial border border-border-hairline px-2 py-1 text-caption" />
            <input type="datetime-local" aria-label="Expires At" value={expiresAtIso} onChange={(e) => setExpiresAtIso(e.target.value)} className="rounded-editorial border border-border-hairline px-2 py-1 text-caption" />
          </div>
          {canPublish && (
            <label className="inline-flex items-center gap-2 text-caption">
              <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
              Publish notice cleanly
            </label>
          )}
          <div>
            <Button type="submit">Save Announcement</Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function CmsFaqsWorkspace({
  context,
  initialFaqs,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialFaqs: ReadonlyArray<CmsFaqEntity>;
}) {
  const [items, setItems] = useState(initialFaqs);
  const [categorySlug, setCategorySlug] = useState<FaqCategorySlug>('general-hospital');
  const [qEn, setQEn] = useState('');
  const [qTe, setQTe] = useState('');
  const [aEn, setAEn] = useState('');
  const [aTe, setATe] = useState('');
  const [clinicalRequired, setClinicalRequired] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canUpdate = hasCmsPermission(context, 'content.update');
  const canMedicalReview = hasCmsPermission(context, 'medical_content.review');
  const canPublish = hasCmsPermission(context, 'content.publish');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await saveCmsFaq({
      categorySlug,
      relatedPagePath: '/faq',
      question: { en: qEn, te: qTe },
      answer: { en: aEn, te: aTe },
      clinicalReviewRequired: clinicalRequired,
      knowledgeEligible: true,
      publish: canPublish && !clinicalRequired,
    });
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setItems((prev) => [res.data, ...prev]);
    setQEn('');
    setAEn('');
    setFeedback('FAQ item saved cleanly with outbox knowledge synchronization.');
  }

  async function handleApproveAndPublish(faq: CmsFaqEntity) {
    setFeedback(null);
    const res = await saveCmsFaq({
      faqId: faq.id,
      expectedVersion: faq.version,
      categorySlug: faq.categorySlug,
      relatedPagePath: faq.relatedPagePath,
      question: faq.question,
      answer: faq.answer,
      clinicalReviewRequired: faq.clinicalReviewRequired,
      knowledgeEligible: faq.knowledgeEligible,
      approveClinically: canMedicalReview,
      publish: canPublish,
    });
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setItems((prev) => prev.map((f) => (f.id === faq.id ? res.data : f)));
    setFeedback('FAQ reviewed and published.');
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/content/faqs" />
      {feedback && <div role="status" className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm">{feedback}</div>}
      <div className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">Central FAQs Governance ({items.length})</h2>
        {items.map((faq) => (
          <div key={faq.id} className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-hairline p-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[0.72rem] text-ink-muted">{faq.categorySlug}</span>
                <CmsLifecycleBadge status={faq.status} />
                {faq.clinicalReviewRequired && !faq.clinicalReviewApproved && (
                  <span className="text-[0.72rem] font-semibold text-gold-ink">Medical Review Required</span>
                )}
              </div>
              <p className="mt-1 font-semibold text-navy-brand">{faq.question.en}</p>
              <p className="text-caption text-ink-secondary">{faq.answer.en}</p>
            </div>
            {(canMedicalReview || canPublish) && faq.status !== 'PUBLISHED' && (
              <Button className="!min-h-[36px] !px-3 !py-1 text-caption" onClick={() => handleApproveAndPublish(faq)}>
                Approve & Publish
              </Button>
            )}
          </div>
        ))}
      </div>

      {canUpdate && (
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-5 md:grid-cols-2">
          <select aria-label="FAQ Category" value={categorySlug} onChange={(e) => setCategorySlug(e.target.value as FaqCategorySlug)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm">
            <option value="general-hospital">General Hospital</option>
            <option value="consultations-appointments">Consultations & Appointments</option>
            <option value="departments-services">Departments & Services</option>
            <option value="first-visit-preparation">First Visit Preparation</option>
            <option value="admission-discharge">Admission & Discharge</option>
            <option value="diagnostics-pharmacy">Diagnostics & Pharmacy</option>
            <option value="emergency-assistance">Emergency 112 Assistance</option>
            <option value="insurance-billing">Insurance & Billing</option>
            <option value="health-checkups">Health Checkups</option>
            <option value="privacy-consent-website">Privacy & Consent</option>
          </select>
          <label className="inline-flex items-center gap-2 text-caption">
            <input type="checkbox" checked={clinicalRequired} onChange={(e) => setClinicalRequired(e.target.checked)} />
            Requires medical review sign-off
          </label>
          <input required aria-label="Question EN" placeholder="Question (EN)" value={qEn} onChange={(e) => setQEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input aria-label="Question TE" placeholder="Question (TE draft)" value={qTe} onChange={(e) => setQTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Answer EN" placeholder="Answer (EN)" value={aEn} onChange={(e) => setAEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input aria-label="Answer TE" placeholder="Answer (TE draft)" value={aTe} onChange={(e) => setATe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <div>
            <Button type="submit">Save FAQ</Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function CmsSeoWorkspace({
  context,
  initialSeo,
  initialRedirects,
  knowledgeSources,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialSeo: ReadonlyArray<CmsSeoMetadataEntity>;
  readonly initialRedirects: ReadonlyArray<CmsRedirectEntity>;
  readonly knowledgeSources: ReadonlyArray<KnowledgeSourceDocumentMetadata>;
}) {
  const [seoList, setSeoList] = useState(initialSeo);
  const [redirects, setRedirects] = useState(initialRedirects);
  const [routePath, setRoutePath] = useState('/about');
  const [titleEn, setTitleEn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [indexable, setIndexable] = useState(true);
  const [srcPath, setSrcPath] = useState('');
  const [dstPath, setDstPath] = useState('/specialities');
  const [feedback, setFeedback] = useState<string | null>(null);

  const canManageSeo = hasCmsPermission(context, 'seo.manage');

  async function handleSaveSeo(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await saveCmsSeoOrRedirect({
      mode: 'seo',
      routePath,
      pageTitle: { en: titleEn, te: '' },
      metaDescription: { en: descEn, te: '' },
      indexable,
      includeInSitemap: indexable,
      status: hasCmsPermission(context, 'content.publish') ? 'PUBLISHED' : 'DRAFT',
    });
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setSeoList((prev) => [res.data as CmsSeoMetadataEntity, ...prev]);
    setFeedback('SEO metadata record saved.');
  }

  async function handleCreateRedirect(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await saveCmsSeoOrRedirect({
      mode: 'redirect',
      sourcePath: srcPath,
      destinationPath: dstPath,
      statusCode: 301,
    });
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setRedirects((prev) => [res.data as CmsRedirectEntity, ...prev]);
    setSrcPath('');
    setFeedback('Safe redirect rule created (no loop/chain/reserved route target).');
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/content/seo" />
      {feedback && <div role="status" className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm">{feedback}</div>}

      <div className="rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          SEO Overrides ({seoList.length}) & Safe Redirects ({redirects.length})
        </h2>
        <div className="mt-3 space-y-2 text-caption">
          {seoList.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border-hairline p-3">
              <div>
                <span className="font-mono font-semibold text-navy-brand">{s.routePath}</span> — {s.pageTitle.en}
              </div>
              <span>{s.indexable ? 'Indexable' : 'noindex'} · <CmsLifecycleBadge status={s.status} /></span>
            </div>
          ))}
        </div>

        {canManageSeo && (
          <div className="mt-5 grid grid-cols-1 gap-6 border-t border-border-hairline pt-4 lg:grid-cols-2">
            <form onSubmit={handleSaveSeo} className="space-y-2.5">
              <h3 className="font-semibold text-navy-brand">Save Public Route SEO</h3>
              <input required placeholder="/about" value={routePath} onChange={(e) => setRoutePath(e.target.value)} className="w-full rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
              <input required placeholder="Page Title (EN)" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="w-full rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
              <input required placeholder="Meta Description (EN)" value={descEn} onChange={(e) => setDescEn(e.target.value)} className="w-full rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
              <label className="inline-flex items-center gap-2 text-caption">
                <input type="checkbox" checked={indexable} onChange={(e) => setIndexable(e.target.checked)} />
                Indexable & Sitemap Eligible
              </label>
              <div><Button type="submit">Save SEO Override</Button></div>
            </form>

            <form onSubmit={handleCreateRedirect} className="space-y-2.5">
              <h3 className="font-semibold text-navy-brand">Create Safe Redirect</h3>
              <input required placeholder="/old-path" value={srcPath} onChange={(e) => setSrcPath(e.target.value)} className="w-full rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
              <input required placeholder="/new-path" value={dstPath} onChange={(e) => setDstPath(e.target.value)} className="w-full rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
              <Button type="submit">Add Redirect Rule</Button>
            </form>
          </div>
        )}
      </div>

      <section className="rounded-panel border border-border-hairline bg-clinical-white p-5">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
          <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
            Eligible Future AI Knowledge Sources ({knowledgeSources.length})
          </h2>
        </div>
        <p className="mt-1 text-caption text-ink-secondary">
          Strict contract boundaries: only published, clinically/factually verified public entries emit outbox events (`KnowledgeSourcePublished` / `Updated` / `Unpublished` / `Archived`). Zero PII, drafts, or unapproved notes are exposed.
        </p>
        <div className="mt-3 space-y-1.5 text-caption">
          {knowledgeSources.map((ks) => (
            <div key={ks.sourceIdentifier} className="flex flex-wrap justify-between gap-2 rounded border border-border-hairline px-3 py-2">
              <span className="font-mono text-navy-brand">{ks.contentType} · {ks.publicUrl}</span>
              <span className="text-ink-muted">rev {ks.contentRevision} · sha256:{ks.contentChecksum.slice(0, 12)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
