'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  HeartHandshake,
  Image as ImageIcon,
  Megaphone,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import type {
  CmsContentPageEntity,
  CmsHealthArticleEntity,
  CmsLegalDocumentEntity,
  CmsOverviewDashboardMetricsDTO,
  CmsTreatmentEntity,
  ContentLifecycleStatus,
  HospitalFactEntity,
} from '@/domain/admin/cms-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import { mutateCmsFact } from '@/lib/api/admin-cms-contracts';
import { Button } from '@/components/ui/button';
import {
  CmsLifecycleBadge,
  CmsSubnavigationBar,
  CmsVerificationBadge,
  hasCmsPermission,
} from './cms-shared-badges';

export function CmsOverviewWorkspace({
  context,
  metrics,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly metrics: CmsOverviewDashboardMetricsDTO;
}) {
  const { locale } = useLanguage();
  const isTe = locale === 'te';

  const statCards = [
    {
      label: isTe ? 'ప్రచురించిన పేజీలు' : 'Published Pages',
      value: metrics.publishedPages,
      tone: 'text-emerald-brand',
    },
    {
      label: isTe ? 'సమీక్ష కోసం వేచి ఉన్న ముసాయిదాలు' : 'Draft Items',
      value: metrics.draftItems,
      tone: 'text-navy-brand',
    },
    {
      label: isTe ? 'సంపాదకీయ సమీక్ష పెండింగ్' : 'Awaiting Editorial Review',
      value: metrics.awaitingEditorialReview,
      tone: 'text-gold-ink',
    },
    {
      label: isTe ? 'వైద్య సమీక్ష పెండింగ్' : 'Awaiting Clinical Review',
      value: metrics.awaitingClinicalReview,
      tone: 'text-gold-ink',
    },
    {
      label: isTe ? 'న్యాయ సమీక్ష పెండింగ్' : 'Awaiting Legal Review',
      value: metrics.awaitingLegalReview,
      tone: 'text-gold-ink',
    },
    {
      label: isTe ? 'షెడ్యూల్డ్ ప్రచురణలు' : 'Scheduled Publications',
      value: metrics.scheduledPublications,
      tone: 'text-navy-brand',
    },
    {
      label: isTe ? 'ఆమోదిత ఆరోగ్య వ్యాసాలు' : 'Published Health Articles',
      value: metrics.publishedHealthArticles,
      tone: 'text-emerald-brand',
    },
    {
      label: isTe ? 'ఆమోదిత మీడియా ఆస్తులు' : 'Approved Media Assets',
      value: metrics.approvedMediaAssets,
      tone: 'text-emerald-brand',
    },
  ];

  const moduleShortcuts = [
    {
      href: '/admin/content/homepage',
      title: isTe ? 'హోమ్‌పేజీ కంటెంట్' : 'Homepage Sections',
      desc: 'Hero, overview strip, and structured CMS blocks.',
      icon: FileText,
    },
    {
      href: '/admin/content/about',
      title: isTe ? 'ఆసుపత్రి గురించి' : 'About Hospital',
      desc: 'Campus story, patient philosophy, and identity facts.',
      icon: Building2,
    },
    {
      href: '/admin/content/treatments',
      title: isTe ? 'చికిత్సలు & విధానాలు' : 'Treatments & Procedures',
      desc: 'Orthopaedic, obstetric, bariatric & surgical guides with clinical gates.',
      icon: ShieldCheck,
    },
    {
      href: '/admin/content/facilities',
      title: isTe ? 'ఆసుపత్రి సౌకర్యాలు' : 'Hospital Facilities',
      desc: 'Wards, ICU, waiting areas, X-ray diagnostics & pharmacy.',
      icon: Building2,
    },
    {
      href: '/admin/content/approvals',
      title: isTe ? 'ఆమోదాలు & వాస్తవాలు' : 'Approvals & Verified Facts',
      desc: 'Verify 100 beds, 10 ICU beds, OPD timings, and review queues.',
      icon: CheckCircle2,
    },
    {
      href: '/admin/content/announcements',
      title: isTe ? 'ఆసుపత్రి ప్రకటనలు' : 'Announcements & Notices',
      desc: 'Holiday schedules, health camps & time-bounded public banners.',
      icon: Megaphone,
    },
    {
      href: '/admin/content/faqs',
      title: isTe ? 'ప్రశ్నలు (FAQs)' : 'Central FAQs (10 Categories)',
      desc: 'Clinical review gates and AI knowledge outbox eligibility.',
      icon: FileText,
    },
    {
      href: '/admin/media',
      title: isTe ? 'మీడియా లైబ్రరీ' : 'Media Library (R2)',
      desc: 'Image checksums, patient consent status & safe archival.',
      icon: ImageIcon,
    },
    {
      href: '/admin/gallery',
      title: isTe ? 'గ్యాలరీ ఆల్బమ్‌లు' : 'Gallery Albums',
      desc: 'Curate public campus albums from consented photography.',
      icon: ImageIcon,
    },
    {
      href: '/admin/health-library',
      title: isTe ? 'ఆరోగ్య విజ్ఞానం' : 'Health Library Articles',
      desc: 'Author, clinically review, set expiry & publish bilingual guides.',
      icon: BookOpen,
    },
    {
      href: '/admin/reviews',
      title: isTe ? 'రోగుల అనుభవాలు' : 'Patient Experiences',
      desc: 'Consented patient excerpts; never fabricates unverified reviews.',
      icon: HeartHandshake,
    },
    {
      href: '/admin/careers',
      title: isTe ? 'ఉద్యోగ అవకాశాలు' : 'Hospital Careers',
      desc: 'Authentic hospital recruitment listings without fake vacancies.',
      icon: Briefcase,
    },
    {
      href: '/admin/legal',
      title: isTe ? 'చట్టపరమైన పత్రాలు' : 'Legal Documents & Versions',
      desc: 'Immutable policy versions protecting privacy acknowledgements.',
      icon: Scale,
    },
    {
      href: '/admin/content/seo',
      title: isTe ? 'SEO & నాలెడ్జ్ అవుట్‌బాక్స్' : 'SEO, Redirects & Knowledge',
      desc: 'Public metadata overrides, noindex flags, and safe redirects.',
      icon: Globe,
    },
  ];

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/content" />

      <div className="rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          {ADMIN_UI_COPY.cmsGovernance.overviewHeading[locale]}
        </h2>
        <p className="mt-1 text-body-sm text-ink-secondary">
          {ADMIN_UI_COPY.cmsGovernance.overviewSubtitle[locale]}
        </p>

        {metrics.storageProviderStatus === 'storage_unavailable' && (
          <div
            role="note"
            className="mt-4 flex items-start gap-2.5 rounded-editorial border border-gold-brand/40 bg-ivory-brand p-3.5 text-body-sm text-ink-secondary"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink" aria-hidden="true" />
            <div>
              <p className="font-semibold text-navy-brand">
                Media Storage Status: Unavailable / Metadata Mode
              </p>
              <p className="text-caption">
                {ADMIN_UI_COPY.cmsGovernance.storageUnavailableBanner[locale]}
              </p>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-3 text-caption text-ink-muted">
          <span>
            Signed in: <strong className="text-navy-brand">{context.staff.fullName}</strong>
          </span>
          <span>·</span>
          <span>
            Missing Telugu translations:{' '}
            <strong className="text-navy-brand">{metrics.pendingTranslationReviews}</strong>
          </span>
          <span>·</span>
          <span>
            Re-verification due:{' '}
            <strong className="text-navy-brand">{metrics.reverificationDueCount}</strong>
          </span>
        </div>
      </div>

      <section aria-label="CMS Metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-panel border border-border-hairline bg-clinical-white p-4"
          >
            <p className="text-caption font-medium text-ink-secondary">{card.label}</p>
            <p className={`mt-1.5 font-heading text-heading-md font-semibold ${card.tone}`}>
              {card.value}
            </p>
          </div>
        ))}
      </section>

      <section aria-label="CMS Workspaces" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {moduleShortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <Icon className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {item.title}
                </h3>
              </div>
              <p className="mt-1.5 text-caption text-ink-secondary">{item.desc}</p>
            </Link>
          );
        })}
      </section>

      <section
        aria-labelledby="recent-cms-updates"
        className="rounded-panel border border-border-hairline bg-clinical-white p-5"
      >
        <h2
          id="recent-cms-updates"
          className="font-heading text-title-sm font-semibold text-navy-brand"
        >
          Recent Content Activity
        </h2>
        {metrics.recentlyUpdated.length === 0 ? (
          <p className="mt-2 text-body-sm text-ink-muted">
            No custom CMS page or article records have been saved in PostgreSQL yet; verified static hospital defaults remain active.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-body-sm">
              <thead>
                <tr className="border-b border-border-hairline text-caption uppercase text-ink-muted">
                  <th className="py-2 pr-4">Item</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {metrics.recentlyUpdated.map((row) => (
                  <tr key={`${row.entityType}-${row.entityId}`}>
                    <td className="py-2 pr-4 font-medium text-navy-brand">{row.label}</td>
                    <td className="py-2 pr-4 text-caption text-ink-secondary">{row.entityType}</td>
                    <td className="py-2 pr-4">
                      <CmsLifecycleBadge status={row.status as ContentLifecycleStatus} />
                    </td>
                    <td className="py-2 text-caption text-ink-muted">
                      {row.updatedAtIso.slice(0, 10)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export function CmsApprovalsAndFactsWorkspace({
  context,
  initialFacts,
  pendingPages,
  pendingTreatments,
  pendingArticles,
  pendingLegalDocs,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialFacts: ReadonlyArray<HospitalFactEntity>;
  readonly pendingPages: ReadonlyArray<CmsContentPageEntity>;
  readonly pendingTreatments: ReadonlyArray<CmsTreatmentEntity>;
  readonly pendingArticles: ReadonlyArray<CmsHealthArticleEntity>;
  readonly pendingLegalDocs: ReadonlyArray<CmsLegalDocumentEntity>;
}) {
  const { locale } = useLanguage();
  const [facts, setFacts] = useState<ReadonlyArray<HospitalFactEntity>>(initialFacts);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [newKey, setNewKey] = useState('');
  const [newCategory, setNewCategory] =
    useState<HospitalFactEntity['category']>('capacity');
  const [newLabelEn, setNewLabelEn] = useState('');
  const [newLabelTe, setNewLabelTe] = useState('');
  const [newValEn, setNewValEn] = useState('');
  const [newValTe, setNewValTe] = useState('');
  const [newSource, setNewSource] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const canVerifyFacts = hasCmsPermission(context, 'facts.verify');
  const canUpdateContent = hasCmsPermission(context, 'content.update');

  async function handleSaveFact(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setBusyId('new');
    const res = await mutateCmsFact({
      mode: 'save',
      factKey: newKey,
      category: newCategory,
      label: { en: newLabelEn, te: newLabelTe },
      value: { en: newValEn, te: newValTe },
      sourceReference: newSource,
      isPubliclyVisible: true,
    });
    setBusyId(null);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setFacts((prev) => [res.data, ...prev.filter((f) => f.id !== res.data.id)]);
    setNewKey('');
    setNewLabelEn('');
    setNewLabelTe('');
    setNewValEn('');
    setNewValTe('');
    setNewSource('');
    setFeedback('Provisional hospital fact saved; requires verification before being marked verified.');
  }

  async function handleVerifyFact(fact: HospitalFactEntity) {
    setFeedback(null);
    setBusyId(fact.id);
    const res = await mutateCmsFact({
      mode: 'verify',
      factId: fact.id,
      expectedVersion: fact.version,
      verificationStatus: 'verified',
      isPubliclyVisible: true,
    });
    setBusyId(null);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setFacts((prev) => prev.map((f) => (f.id === fact.id ? res.data : f)));
    setFeedback(`Fact "${fact.factKey}" verified and queued for public sync.`);
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/content/approvals" />

      {feedback && (
        <div
          role="status"
          className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm text-navy-brand"
        >
          {feedback}
        </div>
      )}

      <div className="rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          Pending Review Queues
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-editorial border border-border-hairline p-4">
            <h3 className="text-body-sm font-semibold text-navy-brand">
              Pages Awaiting Review ({pendingPages.length})
            </h3>
            <ul className="mt-2 space-y-1.5 text-caption">
              {pendingPages.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2">
                  <Link
                    href={`/admin/content/pages/${p.id}`}
                    className="font-medium text-emerald-brand hover:underline"
                  >
                    {p.title[locale] || p.title.en}
                  </Link>
                  <CmsLifecycleBadge status={p.status} />
                </li>
              ))}
              {pendingPages.length === 0 && (
                <li className="text-ink-muted">No pending CMS page reviews.</li>
              )}
            </ul>
          </div>

          <div className="rounded-editorial border border-border-hairline p-4">
            <h3 className="text-body-sm font-semibold text-navy-brand">
              Clinical & Legal Queues ({pendingTreatments.length + pendingArticles.length + pendingLegalDocs.length})
            </h3>
            <ul className="mt-2 space-y-1.5 text-caption">
              {pendingTreatments.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2">
                  <Link href="/admin/content/treatments" className="text-emerald-brand hover:underline">
                    Treatment: {t.name.en}
                  </Link>
                  <CmsLifecycleBadge status={t.status} />
                </li>
              ))}
              {pendingArticles.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2">
                  <Link href={`/admin/health-library/${a.id}`} className="text-emerald-brand hover:underline">
                    Article: {a.title.en}
                  </Link>
                  <CmsLifecycleBadge status={a.status} />
                </li>
              ))}
              {pendingLegalDocs.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2">
                  <Link href="/admin/legal" className="text-emerald-brand hover:underline">
                    Legal: {l.documentType} ({l.versionTag})
                  </Link>
                  <CmsLifecycleBadge status={l.status} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <section
        aria-labelledby="hospital-facts-registry-heading"
        className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="hospital-facts-registry-heading"
              className="font-heading text-title-sm font-semibold text-navy-brand"
            >
              Verified Hospital Facts Registry
            </h2>
            <p className="text-caption text-ink-secondary">
              {ADMIN_UI_COPY.cmsGovernance.provisionalFactNotice[locale]}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {facts.map((fact) => (
            <div
              key={fact.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-editorial border border-border-hairline bg-ivory-brand/50 p-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-caption font-semibold text-navy-brand">
                    {fact.factKey}
                  </span>
                  <CmsVerificationBadge status={fact.verificationStatus} />
                </div>
                <p className="text-body-sm font-semibold text-navy-brand">
                  {fact.label[locale] || fact.label.en}: {fact.value[locale] || fact.value.en}
                </p>
                <p className="text-caption text-ink-muted">Source: {fact.sourceReference}</p>
              </div>
              <div className="flex items-center gap-2">
                {canVerifyFacts && fact.verificationStatus !== 'verified' && (
                  <Button
                    type="button"
                    size="md"
                    className="!min-h-[36px] !px-3 !py-1 text-caption"
                    disabled={busyId === fact.id}
                    onClick={() => handleVerifyFact(fact)}
                  >
                    <Clock className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Verify Fact
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        {canUpdateContent && (
          <form onSubmit={handleSaveFact} className="grid grid-cols-1 gap-3 border-t border-border-hairline pt-4 md:grid-cols-3">
            <input
              required
              aria-label="Fact Key"
              placeholder="fact_key (e.g. total_hospital_beds)"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm"
            />
            <select
              aria-label="Fact Category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as HospitalFactEntity['category'])}
              className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm"
            >
              <option value="capacity">Capacity</option>
              <option value="facilities">Facilities</option>
              <option value="opd_timings">OPD Timings</option>
              <option value="address">Address</option>
              <option value="contact">Contact</option>
              <option value="emergency_boundary">Emergency 112</option>
            </select>
            <input
              required
              aria-label="Verification Source Reference"
              placeholder="Source reference document"
              value={newSource}
              onChange={(e) => setNewSource(e.target.value)}
              className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm"
            />
            <input
              required
              aria-label="Label English"
              placeholder="Label (EN)"
              value={newLabelEn}
              onChange={(e) => setNewLabelEn(e.target.value)}
              className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm"
            />
            <input
              aria-label="Label Telugu"
              placeholder="Label (TE draft)"
              value={newLabelTe}
              onChange={(e) => setNewLabelTe(e.target.value)}
              className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm"
            />
            <input
              required
              aria-label="Value English"
              placeholder="Value (EN)"
              value={newValEn}
              onChange={(e) => setNewValEn(e.target.value)}
              className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm"
            />
            <input
              aria-label="Value Telugu"
              placeholder="Value (TE draft)"
              value={newValTe}
              onChange={(e) => setNewValTe(e.target.value)}
              className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm"
            />
            <Button type="submit" disabled={busyId === 'new'}>
              Save Provisional Fact
            </Button>
          </form>
        )}
      </section>
    </div>
  );
}
