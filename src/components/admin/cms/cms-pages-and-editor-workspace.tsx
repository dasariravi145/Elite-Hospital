'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Eye,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import type {
  CmsApprovalDecision,
  CmsBlockType,
  CmsContentApprovalEntity,
  CmsContentPageEntity,
  CmsContentRevisionEntity,
  StructuredContentBlock,
} from '@/domain/admin/cms-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import {
  publishOrScheduleCmsPage,
  restoreCmsPageRevision,
  reviewCmsPage,
  saveCmsPageDraft,
} from '@/lib/api/admin-cms-contracts';
import type { Locale } from '@/types/i18n';
import { StructuredCmsBlocksRenderer } from '@/components/shared/structured-cms-blocks-renderer';
import { Button } from '@/components/ui/button';
import {
  CmsLifecycleBadge,
  CmsSubnavigationBar,
  hasCmsPermission,
} from './cms-shared-badges';

export function CmsPagesListWorkspace({
  context,
  initialPages,
  mode = 'all',
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialPages: ReadonlyArray<CmsContentPageEntity>;
  readonly mode?: 'all' | 'translations' | 'navigation';
}) {
  const [pages, setPages] = useState<ReadonlyArray<CmsContentPageEntity>>(initialPages);
  const [pageKey, setPageKey] = useState('homepage');
  const [slug, setSlug] = useState('/');
  const [titleEn, setTitleEn] = useState('');
  const [titleTe, setTitleTe] = useState('');
  const [clinicalReviewRequired, setClinicalReviewRequired] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canCreate = hasCmsPermission(context, 'content.create');
  const displayedPages =
    mode === 'translations'
      ? pages.filter((p) => p.translationStatus !== 'complete')
      : pages;

  async function handleCreatePage(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const res = await saveCmsPageDraft({
      pageKey,
      slug,
      title: { en: titleEn, te: titleTe },
      requiresClinicalReview: clinicalReviewRequired,
      draftBlocks: [
        {
          id: `block-${Date.now()}`,
          type: 'paragraph',
          order: 0,
          isVisible: true,
          title: { en: titleEn, te: titleTe },
          body: {
            en: 'Draft structured hospital information block awaiting review.',
            te: titleTe ? `${titleTe} — ముసాయిదా వివరాలు` : '',
          },
        },
      ],
      changeSummary: 'Initial CMS page draft created',
      knowledgeEligible: true,
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setPages((prev) => [res.data.page, ...prev]);
    setTitleEn('');
    setTitleTe('');
    setFeedback(`Created page draft "${res.data.page.pageKey}".`);
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar
        activeHref={
          mode === 'translations'
            ? '/admin/content/translations'
            : mode === 'navigation'
              ? '/admin/content/navigation'
              : '/admin/content/pages'
        }
      />

      {feedback && (
        <div className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm text-navy-brand">
          {feedback}
        </div>
      )}

      {mode === 'navigation' && (
        <div className="rounded-panel border border-border-hairline bg-clinical-white p-5">
          <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
            Hospital Navigation Governance Boundaries
          </h2>
          <p className="mt-1 text-body-sm text-ink-secondary">
            Public primary links route strictly to implemented Tirupati hospital pages (/about, /specialities, /doctors, /treatments, /facilities, /health-library, /appointments). Clinical and emergency routes are protected against accidental removal.
          </p>
        </div>
      )}

      <div className="rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          {mode === 'translations'
            ? `Missing / Pending Bilingual Translations (${displayedPages.length})`
            : `CMS Website Pages (${displayedPages.length})`}
        </h2>

        <div className="mt-4 space-y-3">
          {displayedPages.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-editorial border border-border-hairline p-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-caption font-semibold text-navy-brand">
                    {p.pageKey}
                  </span>
                  <CmsLifecycleBadge status={p.status} />
                  <span className="rounded-pill bg-ivory-brand px-2 py-0.5 text-[0.7rem] font-medium text-ink-secondary">
                    TE: {p.translationStatus}
                  </span>
                </div>
                <p className="font-semibold text-navy-brand">{p.title.en}</p>
                <p className="text-caption text-ink-muted">
                  Slug: {p.slug} · Rev #{p.currentRevisionNumber}
                </p>
              </div>
              <Link
                href={`/admin/content/pages/${p.id}`}
                className="inline-flex min-h-[38px] items-center rounded-editorial bg-emerald-brand px-4 py-1.5 text-caption font-semibold text-clinical-white hover:bg-emerald-deep"
              >
                Open Page Editor
              </Link>
            </div>
          ))}
          {displayedPages.length === 0 && (
            <p className="text-body-sm text-ink-muted">
              No records match this view yet.
            </p>
          )}
        </div>
      </div>

      {canCreate && mode === 'all' && (
        <form
          onSubmit={handleCreatePage}
          className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5"
        >
          <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
            Create Managed Website Page Record
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <input
              required
              aria-label="Page Key"
              placeholder="homepage / about / patient-guide / insurance"
              value={pageKey}
              onChange={(e) => setPageKey(e.target.value)}
              className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm"
            />
            <input
              required
              aria-label="Route Slug"
              placeholder="/about"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm"
            />
            <input
              required
              aria-label="English Page Title"
              placeholder="Title (EN)"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm"
            />
            <input
              aria-label="Telugu Page Title"
              placeholder="Title (TE draft)"
              value={titleTe}
              onChange={(e) => setTitleTe(e.target.value)}
              className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-body-sm text-navy-brand">
            <input
              type="checkbox"
              checked={clinicalReviewRequired}
              onChange={(e) => setClinicalReviewRequired(e.target.checked)}
            />
            <span>Requires independent medical review before publication</span>
          </label>
          <div>
            <Button type="submit" disabled={busy}>
              <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Create Page Draft
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function CmsStructuredPageEditorWorkspace({
  context,
  initialPage,
  initialRevisions,
  initialApprovals,
  sectionLabel = 'Structured Page Editor',
  activeHref,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialPage: CmsContentPageEntity;
  readonly initialRevisions: ReadonlyArray<CmsContentRevisionEntity>;
  readonly initialApprovals: ReadonlyArray<CmsContentApprovalEntity>;
  readonly sectionLabel?: string;
  readonly activeHref: string;
}) {
  const [page, setPage] = useState(initialPage);
  const [revisions, setRevisions] = useState(initialRevisions);
  const [titleEn, setTitleEn] = useState(initialPage.title.en);
  const [titleTe, setTitleTe] = useState(initialPage.title.te);
  const [summaryEn, setSummaryEn] = useState(initialPage.summary?.en ?? '');
  const [summaryTe, setSummaryTe] = useState(initialPage.summary?.te ?? '');
  const [blocks, setBlocks] = useState<ReadonlyArray<StructuredContentBlock>>(
    initialPage.draftBlocks,
  );
  const [changeSummary, setChangeSummary] = useState('Editorial update');
  const [knowledgeEligible, setKnowledgeEligible] = useState(initialPage.knowledgeEligible);
  const [scheduledIso, setScheduledIso] = useState('');
  const [showPreview, setShowPreview] = useState(true);
  const [previewLocale, setPreviewLocale] = useState<Locale>('en');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canUpdate = hasCmsPermission(context, 'content.update');
  const canEditorialReview = hasCmsPermission(context, 'content.review');
  const canClinicalReview = hasCmsPermission(context, 'medical_content.review');
  const canPublish = hasCmsPermission(context, 'content.publish');
  const isOwnLastEdit = page.lastEditedByStaffId === context.staff.id;

  function addBlock(type: CmsBlockType) {
    setBlocks((prev) => [
      ...prev,
      {
        id: `block-${Date.now()}`,
        type,
        order: prev.length,
        isVisible: true,
        title: { en: 'New Hospital Section', te: 'కొత్త విభాగం' },
        body: { en: '', te: '' },
      },
    ]);
  }

  function updateBlockField(
    index: number,
    patch: Partial<StructuredContentBlock>,
  ) {
    setBlocks((prev) =>
      prev.map((b, i) => (i === index ? { ...b, ...patch } : b)),
    );
  }

  async function handleSave(submitForReview: boolean) {
    setBusy(true);
    setFeedback(null);
    const res = await saveCmsPageDraft({
      pageId: page.id,
      expectedVersion: page.version,
      pageKey: page.pageKey,
      slug: page.slug,
      title: { en: titleEn, te: titleTe },
      summary: summaryEn ? { en: summaryEn, te: summaryTe } : null,
      requiresClinicalReview: page.requiresClinicalReview,
      draftBlocks: blocks,
      changeSummary,
      knowledgeEligible,
      submitForReview,
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setPage(res.data.page);
    setRevisions((prev) => [res.data.revision, ...prev]);
    setFeedback(
      submitForReview
        ? 'Draft saved cleanly and submitted for review. Live public output remains unchanged.'
        : 'Draft saved cleanly. Previously published version remains undisturbed.',
    );
  }

  async function handleReview(
    kind: 'editorial' | 'clinical' | 'translation',
    decision: CmsApprovalDecision,
  ) {
    setBusy(true);
    setFeedback(null);
    const res = await reviewCmsPage(page.id, {
      expectedVersion: page.version,
      approvalKind: kind,
      decision,
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setPage(res.data);
    setFeedback(`Recorded ${kind} review decision: ${decision}.`);
  }

  async function handleLifecycle(
    action: 'PUBLISH' | 'SCHEDULE' | 'UNPUBLISH' | 'ARCHIVE',
  ) {
    setBusy(true);
    setFeedback(null);
    const res = await publishOrScheduleCmsPage(page.id, {
      expectedVersion: page.version,
      action,
      scheduledPublishAtIso: action === 'SCHEDULE' ? scheduledIso : null,
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setPage(res.data);
    setFeedback(`Page status updated to ${res.data.status}. Public routes invalidated.`);
  }

  async function handleRestore(revisionId: string) {
    setBusy(true);
    setFeedback(null);
    const res = await restoreCmsPageRevision(page.id, {
      expectedVersion: page.version,
      revisionId,
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setPage(res.data.page);
    setBlocks(res.data.page.draftBlocks);
    setTitleEn(res.data.page.title.en);
    setTitleTe(res.data.page.title.te);
    setRevisions((prev) => [res.data.revision, ...prev]);
    setFeedback('Revision restored into DRAFT only. Fresh review is required before publication.');
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref={activeHref} />

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <div>
          <p className="text-caption font-semibold uppercase text-gold-ink">{sectionLabel}</p>
          <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
            {page.pageKey} ({page.slug})
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <CmsLifecycleBadge status={page.status} />
            <span className="text-caption text-ink-muted">
              Clinical Gate: {page.clinicalReviewStatus} · Rev #{page.currentRevisionNumber}
            </span>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="md"
          className="!min-h-[36px] !px-3 !py-1 text-caption"
          onClick={() => setShowPreview((p) => !p)}
        >
          <Eye className="mr-1.5 h-4 w-4" aria-hidden="true" />
          {showPreview ? 'Hide Draft Preview' : 'Show Authenticated Preview'}
        </Button>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm text-navy-brand"
        >
          {feedback}
        </div>
      )}

      <div className={`grid grid-cols-1 gap-6 ${showPreview ? 'lg:grid-cols-12' : ''}`}>
        <div className={`space-y-5 rounded-panel border border-border-hairline bg-clinical-white p-5 ${showPreview ? 'lg:col-span-7' : ''}`}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="space-y-1 text-caption font-semibold text-navy-brand">
              <span>Title (English)</span>
              <input
                aria-label="Page Title English"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                className="w-full rounded-editorial border border-border-hairline px-3 py-2 text-body-sm font-normal"
              />
            </label>
            <label className="space-y-1 text-caption font-semibold text-navy-brand">
              <span>Title (Telugu Draft)</span>
              <input
                aria-label="Page Title Telugu"
                value={titleTe}
                onChange={(e) => setTitleTe(e.target.value)}
                className="w-full rounded-editorial border border-border-hairline px-3 py-2 text-body-sm font-normal"
              />
            </label>
            <label className="space-y-1 text-caption font-semibold text-navy-brand">
              <span>Summary (EN)</span>
              <input
                aria-label="Summary English"
                value={summaryEn}
                onChange={(e) => setSummaryEn(e.target.value)}
                className="w-full rounded-editorial border border-border-hairline px-3 py-2 text-body-sm font-normal"
              />
            </label>
            <label className="space-y-1 text-caption font-semibold text-navy-brand">
              <span>Summary (TE)</span>
              <input
                aria-label="Summary Telugu"
                value={summaryTe}
                onChange={(e) => setSummaryTe(e.target.value)}
                className="w-full rounded-editorial border border-border-hairline px-3 py-2 text-body-sm font-normal"
              />
            </label>
          </div>

          <div className="space-y-3 border-t border-border-hairline pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-body font-semibold text-navy-brand">
                Structured Content Blocks ({blocks.length})
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {(['heading', 'paragraph', 'notice', 'feature_list', 'hospital_stats'] as const).map((t) => (
                  <Button
                    key={t}
                    type="button"
                    size="md"
          className="!min-h-[36px] !px-3 !py-1 text-caption"
                    variant="outline"
                    onClick={() => addBlock(t)}
                  >
                    + {t}
                  </Button>
                ))}
              </div>
            </div>

            {blocks.map((block, index) => (
              <div
                key={block.id}
                className="space-y-2 rounded-editorial border border-border-hairline bg-ivory-brand/40 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-caption font-semibold text-navy-brand">
                    #{index + 1} · {block.type}
                  </span>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-caption">
                      <input
                        type="checkbox"
                        checked={block.isVisible}
                        onChange={(e) =>
                          updateBlockField(index, { isVisible: e.target.checked })
                        }
                      />
                      Visible
                    </label>
                    <button
                      type="button"
                      aria-label={`Remove block ${index + 1}`}
                      onClick={() =>
                        setBlocks((prev) => prev.filter((_, i) => i !== index))
                      }
                      className="text-red-700 hover:text-red-900"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  <input
                    aria-label={`Block ${index + 1} title EN`}
                    placeholder="Block Heading (EN)"
                    value={block.title?.en ?? ''}
                    onChange={(e) =>
                      updateBlockField(index, {
                        title: { en: e.target.value, te: block.title?.te ?? '' },
                      })
                    }
                    className="rounded-editorial border border-border-hairline bg-clinical-white px-2.5 py-1.5 text-caption"
                  />
                  <input
                    aria-label={`Block ${index + 1} title TE`}
                    placeholder="Block Heading (TE)"
                    value={block.title?.te ?? ''}
                    onChange={(e) =>
                      updateBlockField(index, {
                        title: { en: block.title?.en ?? '', te: e.target.value },
                      })
                    }
                    className="rounded-editorial border border-border-hairline bg-clinical-white px-2.5 py-1.5 text-caption"
                  />
                  <textarea
                    rows={2}
                    aria-label={`Block ${index + 1} body EN`}
                    placeholder="Body text (EN — plain text only)"
                    value={block.body?.en ?? ''}
                    onChange={(e) =>
                      updateBlockField(index, {
                        body: { en: e.target.value, te: block.body?.te ?? '' },
                      })
                    }
                    className="rounded-editorial border border-border-hairline bg-clinical-white px-2.5 py-1.5 text-caption"
                  />
                  <textarea
                    rows={2}
                    aria-label={`Block ${index + 1} body TE`}
                    placeholder="Body text (TE draft)"
                    value={block.body?.te ?? ''}
                    onChange={(e) =>
                      updateBlockField(index, {
                        body: { en: block.body?.en ?? '', te: e.target.value },
                      })
                    }
                    className="rounded-editorial border border-border-hairline bg-clinical-white px-2.5 py-1.5 text-caption"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3 border-t border-border-hairline pt-4">
            <div className="flex flex-wrap items-center gap-4">
              <input
                aria-label="Revision Change Summary"
                placeholder="Revision summary note"
                value={changeSummary}
                onChange={(e) => setChangeSummary(e.target.value)}
                className="flex-1 rounded-editorial border border-border-hairline px-3 py-2 text-body-sm"
              />
              <label className="inline-flex items-center gap-1.5 text-caption font-medium text-navy-brand">
                <input
                  type="checkbox"
                  checked={knowledgeEligible}
                  onChange={(e) => setKnowledgeEligible(e.target.checked)}
                />
                Knowledge Outbox Eligible
              </label>
            </div>

            {canUpdate && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={busy} onClick={() => handleSave(false)}>
                  <Save className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Save Draft Revision
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => handleSave(true)}
                >
                  <Send className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Submit for Review
                </Button>
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-border-hairline pt-3">
              {canEditorialReview && (
                <Button
                  type="button"
                  size="md"
          className="!min-h-[36px] !px-3 !py-1 text-caption"
                  variant="outline"
                  disabled={busy}
                  onClick={() => handleReview('editorial', 'APPROVE')}
                >
                  Approve Editorial
                </Button>
              )}
              {canClinicalReview && (
                <Button
                  type="button"
                  size="md"
          className="!min-h-[36px] !px-3 !py-1 text-caption"
                  variant="outline"
                  disabled={busy || isOwnLastEdit}
                  title={
                    isOwnLastEdit
                      ? 'Independent medical reviewer required (cannot self-approve)'
                      : undefined
                  }
                  onClick={() => handleReview('clinical', 'APPROVE')}
                >
                  Approve Clinical Review
                </Button>
              )}
              {canPublish && (
                <>
                  <Button
                    type="button"
                    size="md"
          className="!min-h-[36px] !px-3 !py-1 text-caption"
                    disabled={busy}
                    onClick={() => handleLifecycle('PUBLISH')}
                  >
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Publish Live
                  </Button>
                  <input
                    type="datetime-local"
                    aria-label="Scheduled Publish Timestamp"
                    value={scheduledIso}
                    onChange={(e) => setScheduledIso(e.target.value)}
                    className="rounded-editorial border border-border-hairline px-2 py-1 text-caption"
                  />
                  <Button
                    type="button"
                    size="md"
          className="!min-h-[36px] !px-3 !py-1 text-caption"
                    variant="outline"
                    disabled={busy || !scheduledIso}
                    onClick={() => handleLifecycle('SCHEDULE')}
                  >
                    Schedule
                  </Button>
                  {page.status === 'PUBLISHED' && (
                    <Button
                      type="button"
                      size="md"
          className="!min-h-[36px] !px-3 !py-1 text-caption"
                      variant="outline"
                      disabled={busy}
                      onClick={() => handleLifecycle('UNPUBLISH')}
                    >
                      Unpublish
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {showPreview && (
          <aside
            aria-label="Authenticated CMS Draft Preview"
            className="space-y-3 rounded-panel border border-border-hairline bg-ivory-brand p-4 lg:col-span-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-3">
              <span className="text-caption font-semibold uppercase text-gold-ink">
                Unpublished Draft Preview (No Public Mutation)
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewLocale((l) => (l === 'en' ? 'te' : 'en'))}
                  className="rounded border border-border-hairline bg-clinical-white px-2 py-1 text-caption font-semibold"
                >
                  {previewLocale.toUpperCase()}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewDevice((d) => (d === 'desktop' ? 'mobile' : 'desktop'))
                  }
                  className="rounded border border-border-hairline bg-clinical-white px-2 py-1 text-caption font-semibold"
                >
                  {previewDevice}
                </button>
              </div>
            </div>
            <div
              className={`mx-auto rounded-panel border border-border-hairline bg-clinical-white p-4 ${
                previewDevice === 'mobile' ? 'max-w-sm' : 'w-full'
              }`}
            >
              <h3 className="font-heading text-title-md font-semibold text-navy-brand">
                {previewLocale === 'te' ? titleTe || titleEn : titleEn}
              </h3>
              <div className="mt-4">
                <StructuredCmsBlocksRenderer
                  blocks={blocks}
                  overrideLocale={previewLocale}
                />
              </div>
            </div>
          </aside>
        )}
      </div>

      <section
        aria-labelledby="page-revisions-heading"
        className="rounded-panel border border-border-hairline bg-clinical-white p-5"
      >
        <h3
          id="page-revisions-heading"
          className="font-heading text-title-sm font-semibold text-navy-brand"
        >
          Immutable Revision History ({revisions.length}) & Approvals ({initialApprovals.length})
        </h3>
        <div className="mt-3 space-y-2">
          {revisions.map((rev) => (
            <div
              key={rev.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-hairline p-3 text-caption"
            >
              <div>
                <p className="font-semibold text-navy-brand">
                  Revision #{rev.revisionNumber} — {rev.changeSummary}
                </p>
                <p className="text-ink-muted">
                  Review: {rev.reviewStatus} · Status at save: {rev.publicationStatus}
                </p>
              </div>
              {canUpdate && (
                <Button
                  type="button"
                  size="md"
          className="!min-h-[36px] !px-3 !py-1 text-caption"
                  variant="outline"
                  disabled={busy}
                  onClick={() => handleRestore(rev.id)}
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Restore to Draft
                </Button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function CmsRevisionsWorkspace({
  revisions,
}: {
  readonly revisions: ReadonlyArray<CmsContentRevisionEntity>;
}) {
  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/content/revisions" />
      <div className="rounded-panel border border-border-hairline bg-clinical-white p-5">
        <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
          Audit Revision Ledger ({revisions.length})
        </h2>
        <p className="mt-1 text-caption text-ink-secondary">
          Open the associated CMS page to compare revisions or restore any prior snapshot safely into a new unapproved Draft revision.
        </p>
        <div className="mt-4 space-y-2">
          {revisions.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-hairline p-3 text-caption"
            >
              <div>
                <p className="font-semibold text-navy-brand">
                  {r.entityType} · Rev #{r.revisionNumber} — {r.changeSummary}
                </p>
                <p className="text-ink-muted">
                  Status: {r.publicationStatus} · Created {r.createdAt.toISOString().slice(0, 10)}
                </p>
              </div>
              {r.entityType === 'cms_page' && (
                <Link
                  href={`/admin/content/pages/${r.entityId}`}
                  className="font-semibold text-emerald-brand hover:underline"
                >
                  Open Page Revisions →
                </Link>
              )}
            </div>
          ))}
          {revisions.length === 0 && (
            <p className="text-body-sm text-ink-muted">No CMS revisions recorded yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
