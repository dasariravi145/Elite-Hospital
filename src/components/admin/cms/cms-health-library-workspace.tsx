'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BookOpen, CheckCircle2, Plus, ShieldCheck } from 'lucide-react';
import type { CmsHealthArticleEntity } from '@/domain/admin/cms-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import {
  actOnCmsHealthArticle,
  saveCmsHealthArticle,
} from '@/lib/api/admin-cms-contracts';
import type { HealthArticleTopicCategory } from '@/types/public-pages';
import { Button } from '@/components/ui/button';
import {
  CmsLifecycleBadge,
  CmsSubnavigationBar,
  hasCmsPermission,
} from './cms-shared-badges';

export function CmsHealthArticlesListWorkspace({
  context,
  initialArticles,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialArticles: ReadonlyArray<CmsHealthArticleEntity>;
}) {
  const { locale } = useLanguage();
  const canCreate = hasCmsPermission(context, 'content.create');

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/health-library" />
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <div>
          <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
            Health Library Governance ({initialArticles.length})
          </h2>
          <p className="mt-1 text-caption text-ink-secondary">
            {ADMIN_UI_COPY.cmsGovernance.clinicalReviewGate[locale]}
          </p>
        </div>
        {canCreate && (
          <Link
            href="/admin/health-library/new"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-editorial bg-emerald-brand px-4 py-2 text-caption font-semibold text-clinical-white hover:bg-emerald-deep"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Health Article
          </Link>
        )}
      </div>

      <div className="space-y-3 rounded-panel border border-border-hairline bg-clinical-white p-5">
        {initialArticles.map((art) => (
          <div key={art.id} className="flex flex-wrap items-center justify-between gap-4 rounded-editorial border border-border-hairline p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <BookOpen className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
                <span className="font-semibold text-navy-brand">{art.title.en}</span>
                <CmsLifecycleBadge status={art.status} />
                <span className="text-caption text-ink-muted">Clinical: {art.clinicalReviewStatus}</span>
              </div>
              <p className="text-caption text-ink-secondary">{art.summary.en}</p>
            </div>
            <Link
              href={`/admin/health-library/${art.id}`}
              className="rounded-editorial border border-border-hairline px-3 py-1.5 text-caption font-semibold text-emerald-brand hover:border-emerald-brand"
            >
              Review & Edit →
            </Link>
          </div>
        ))}
        {initialArticles.length === 0 && (
          <p className="text-body-sm text-ink-muted">
            No custom PostgreSQL health articles saved yet. Public `/health-library` enforces zero publication of unreviewed drafts.
          </p>
        )}
      </div>
    </div>
  );
}

export function CmsHealthArticleEditorWorkspace({
  context,
  initialArticle,
}: {
  readonly context: AuthenticatedStaffContext;
  readonly initialArticle?: CmsHealthArticleEntity | null;
}) {
  const [article, setArticle] = useState(initialArticle ?? null);
  const [slug, setSlug] = useState(initialArticle?.slug ?? '');
  const [titleEn, setTitleEn] = useState(initialArticle?.title.en ?? '');
  const [titleTe, setTitleTe] = useState(initialArticle?.title.te ?? '');
  const [summaryEn, setSummaryEn] = useState(initialArticle?.summary.en ?? '');
  const [summaryTe, setSummaryTe] = useState(initialArticle?.summary.te ?? '');
  const [topicCategory, setTopicCategory] = useState<HealthArticleTopicCategory>(
    initialArticle?.topicCategory ?? 'general-health',
  );
  const [bodyEn, setBodyEn] = useState(
    initialArticle?.sections[0]?.paragraphs[0]?.en ?? '',
  );
  const [bodyTe, setBodyTe] = useState(
    initialArticle?.sections[0]?.paragraphs[0]?.te ?? '',
  );
  const [reverificationDate, setReverificationDate] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canSave = hasCmsPermission(context, 'content.create') || hasCmsPermission(context, 'content.update');
  const canMedicalReview = hasCmsPermission(context, 'medical_content.review');
  const canPublish = hasCmsPermission(context, 'content.publish');

  async function handleSave(submitForClinicalReview: boolean) {
    setBusy(true);
    setFeedback(null);
    const res = await saveCmsHealthArticle({
      articleId: article?.id,
      expectedVersion: article?.version,
      slug,
      title: { en: titleEn, te: titleTe },
      summary: { en: summaryEn, te: summaryTe },
      topicCategory,
      sections: [
        {
          id: 'overview',
          heading: { en: 'Clinical Overview', te: 'వైద్య అవలోకనం' },
          paragraphs: [{ en: bodyEn, te: bodyTe }],
        },
      ],
      submitForClinicalReview,
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setArticle(res.data);
    setFeedback(`Health article "${res.data.slug}" saved (${res.data.status}).`);
  }

  async function handleClinicalReview(decision: 'approve' | 'reject') {
    if (!article) return;
    setBusy(true);
    setFeedback(null);
    const res = await actOnCmsHealthArticle(article.id, {
      mode: 'clinical_review',
      expectedVersion: article.version,
      decision,
      reverificationDueAtIso: reverificationDate
        ? new Date(reverificationDate).toISOString()
        : null,
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setArticle(res.data);
    setFeedback(`Clinical review recorded: ${decision}.`);
  }

  async function handleLifecycle(action: 'PUBLISH' | 'UNPUBLISH' | 'ARCHIVE') {
    if (!article) return;
    setBusy(true);
    setFeedback(null);
    const res = await actOnCmsHealthArticle(article.id, {
      mode: 'lifecycle',
      expectedVersion: article.version,
      action,
    });
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setArticle(res.data);
    setFeedback(`Health article lifecycle updated: ${res.data.status}.`);
  }

  return (
    <div className="space-y-6">
      <CmsSubnavigationBar activeHref="/admin/health-library" />
      {feedback && (
        <div role="status" className="rounded-editorial border border-emerald-brand/30 bg-sage-brand/30 px-4 py-3 text-body-sm text-navy-brand">
          {feedback}
        </div>
      )}

      <div className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
            {article ? `Health Article: ${article.title.en}` : 'Author Health Library Article'}
          </h2>
          {article && <CmsLifecycleBadge status={article.status} />}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <input required aria-label="Article Slug" placeholder="understanding-joint-recovery" value={slug} onChange={(e) => setSlug(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <select aria-label="Topic Category" value={topicCategory} onChange={(e) => setTopicCategory(e.target.value as HealthArticleTopicCategory)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm">
            <option value="general-health">General Health</option>
            <option value="bone-and-joint-care">Bone & Joint Care</option>
            <option value="womens-health">Women&apos;s Health</option>
            <option value="rehabilitation">Rehabilitation</option>
            <option value="first-visit-preparation">First Visit Preparation</option>
            <option value="hospital-processes">Hospital Processes</option>
          </select>
          <input required aria-label="Title English" placeholder="Article Title (EN)" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input aria-label="Title Telugu" placeholder="Article Title (TE draft)" value={titleTe} onChange={(e) => setTitleTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input required aria-label="Summary English" placeholder="Summary (EN)" value={summaryEn} onChange={(e) => setSummaryEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <input aria-label="Summary Telugu" placeholder="Summary (TE draft)" value={summaryTe} onChange={(e) => setSummaryTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <textarea rows={4} required aria-label="Article Section EN" placeholder="Educational guidance (EN)" value={bodyEn} onChange={(e) => setBodyEn(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
          <textarea rows={4} aria-label="Article Section TE" placeholder="Educational guidance (TE draft)" value={bodyTe} onChange={(e) => setBodyTe(e.target.value)} className="rounded-editorial border border-border-hairline px-3 py-2 text-body-sm" />
        </div>

        <div className="flex flex-wrap gap-2 border-t border-border-hairline pt-4">
          {canSave && (
            <>
              <Button type="button" disabled={busy} onClick={() => handleSave(false)}>
                Save Draft
              </Button>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => handleSave(true)}>
                Submit for Clinical Review
              </Button>
            </>
          )}
          {article && canMedicalReview && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="Clinical Reverification Due Date"
                value={reverificationDate}
                onChange={(e) => setReverificationDate(e.target.value)}
                className="rounded-editorial border border-border-hairline px-2 py-1.5 text-caption"
              />
              <Button type="button" variant="outline" disabled={busy} onClick={() => handleClinicalReview('approve')}>
                <ShieldCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Approve Clinical Review
              </Button>
            </div>
          )}
          {article && canPublish && (
            <Button type="button" disabled={busy} onClick={() => handleLifecycle('PUBLISH')}>
              <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Publish Article
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
