'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { AuditEventEntity } from '@/domain/appointments/types';
import type {
  KnowledgeChunkEntity,
  KnowledgeDocumentRevisionEntity,
  KnowledgeEmbeddingJobEntity,
  KnowledgeSourceEntity,
} from '@/domain/knowledge/types';
import type { KnowledgeRegistryListResult } from '@/services/governance/knowledge-admin-service';
import { adminFetch } from '@/lib/api/admin-client-contracts';
import { scheduleSourceReindexClient } from '@/lib/api/admin-governance-client';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AI_GOVERNANCE_TABS,
  GovernanceMetricCard,
  GovernanceSubNav,
  SafetyBoundaryBanner,
  resolveGovernanceTone,
} from './governance-ui-primitives';

export function KnowledgeRegistryClient({
  initialData,
  canManageKnowledge,
}: {
  readonly initialData: KnowledgeRegistryListResult;
  readonly canManageKnowledge: boolean;
}) {
  const [data, setData] = useState(initialData);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadPage = async (nextOffset: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({
        limit: '20',
        offset: String(nextOffset),
      });
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);

      const res = await adminFetch<KnowledgeRegistryListResult>(
        `/api/v1/admin/ai/knowledge?${qs.toString()}`,
        { method: 'GET' },
      );
      setData(res.data);
      setOffset(nextOffset);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load knowledge sources.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReindex = async (sourceId: string, titleEn: string) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        `Confirm scheduling safe embedding jobs for changed chunks in "${titleEn}"? Paid operations respect daily budget caps.`,
      )
    ) {
      return;
    }

    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await scheduleSourceReindexClient(sourceId);
      setNotice(
        res.skippedReason
          ? `Skipped (${res.skippedReason}) for "${titleEn}".`
          : `Scheduled ${res.scheduledJobCount} embedding job(s) cleanly for "${titleEn}".`,
      );
      await loadPage(offset);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Re-index scheduling rejected.');
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={AI_GOVERNANCE_TABS} />

      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <GovernanceMetricCard label="Total Sources" value={data.summary.totalSources} />
        <GovernanceMetricCard label="Eligible" value={data.summary.eligibleCount} statusTone="emerald" />
        <GovernanceMetricCard label="Indexed" value={data.summary.indexedCount} statusTone="emerald" />
        <GovernanceMetricCard label="Stale Revisions" value={data.summary.staleRevisionCount} statusTone="gold" />
        <GovernanceMetricCard label="Failed" value={data.summary.failedCount} statusTone="emergency" />
        <GovernanceMetricCard label="Withdrawn" value={data.summary.withdrawnCount} statusTone="neutral" />
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border-hairline bg-white p-4 shadow-xs">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="kb-search" className="block text-xs font-semibold text-navy-brand">
            Search Title or Source Key
          </label>
          <input
            id="kb-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="e.g. Orthopaedics, OPD timings..."
            className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-sm text-navy-brand"
          />
        </div>
        <div>
          <label htmlFor="kb-status" className="block text-xs font-semibold text-navy-brand">
            Ingestion Status
          </label>
          <select
            id="kb-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="mt-1 rounded-xl border border-border-hairline px-3 py-2 text-sm text-navy-brand"
          >
            <option value="">All Statuses</option>
            <option value="INGESTED">INGESTED</option>
            <option value="PENDING">PENDING</option>
            <option value="STALE">STALE</option>
            <option value="FAILED">FAILED</option>
            <option value="EXCLUDED">EXCLUDED</option>
          </select>
        </div>
        <Button onClick={() => void loadPage(0)} isLoading={loading}>
          Filter Registry
        </Button>
      </div>

      {notice ? (
        <div role="status" className="rounded-xl border border-emerald-brand/30 bg-sage-brand/40 px-4 py-3 text-xs font-medium text-navy-brand">
          {notice}
        </div>
      ) : null}
      {errorMsg ? (
        <div role="alert" className="rounded-xl border border-emergency-red/30 bg-emergency-soft px-4 py-3 text-xs text-emergency-red">
          {errorMsg}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-2xl border border-border-hairline bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border-hairline bg-ivory-brand text-xs uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Knowledge Source</th>
              <th className="px-4 py-3">Governance</th>
              <th className="px-4 py-3">Revisions</th>
              <th className="px-4 py-3">Ingestion</th>
              <th className="px-4 py-3">Chunks / Model</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {data.items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-ink-muted">
                  No matching knowledge sources found.
                </td>
              </tr>
            ) : (
              data.items.map((item) => (
                <tr key={item.id} className="hover:bg-ivory-brand/50">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/ai/knowledge/${item.id}`}
                      className="font-semibold text-navy-brand underline decoration-emerald-brand/40 hover:text-emerald-brand"
                    >
                      {item.titleEn}
                    </Link>
                    <p className="text-xs text-ink-muted">
                      {item.sourceType} · {item.primaryLocale.toUpperCase()} · {item.sourceKey}
                    </p>
                  </td>
                  <td className="px-4 py-3 space-y-1">
                    <StatusIndicator
                      label={item.publicationStatus}
                      tone={resolveGovernanceTone(item.publicationStatus)}
                    />
                    <p className="text-xs text-ink-secondary">
                      Verified: {item.verificationStatus} ·{' '}
                      {item.knowledgeEligible ? 'Eligible' : 'Ineligible'}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-secondary">
                    CMS Rev: <strong className="text-navy-brand">v{item.contentRevision}</strong>
                    <br />
                    Indexed:{' '}
                    <strong className="text-navy-brand">
                      {item.indexedRevision !== null ? `v${item.indexedRevision}` : 'Not Indexed'}
                    </strong>
                    {item.isRevisionStale ? (
                      <span className="ml-1 font-semibold text-gold-ink">(Outdated)</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <StatusIndicator
                      label={item.ingestionStatus}
                      tone={resolveGovernanceTone(item.ingestionStatus)}
                    />
                    {item.lastErrorCode !== 'NONE' ? (
                      <p className="mt-1 text-xs text-emergency-red">{item.lastErrorCode}</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-secondary">
                    {item.chunkCount} chunks · {item.activeIndexVersion}
                    <br />
                    {item.embeddingModelId ?? 'Unembedded'}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <Link
                      href={`/admin/ai/knowledge/${item.id}`}
                      className="inline-block rounded-lg border border-border-hairline px-2.5 py-1.5 text-xs font-semibold text-navy-brand hover:border-emerald-brand"
                    >
                      Inspect
                    </Link>
                    {canManageKnowledge && item.knowledgeEligible ? (
                      <Button
                        size="md"
                        variant="secondary"
                        onClick={() => void handleRequestReindex(item.id, item.titleEn)}
                      >
                        Re-index
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-ink-secondary">
        <span>Showing {data.items.length} of {data.totalCount} source(s)</span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={offset === 0 || loading}
            onClick={() => void loadPage(Math.max(0, offset - 20))}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={offset + 20 >= data.totalCount || loading}
            onClick={() => void loadPage(offset + 20)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}

export function KnowledgeSourceDetailClient({
  detail,
}: {
  readonly detail: {
    readonly source: KnowledgeSourceEntity;
    readonly activeRevision: KnowledgeDocumentRevisionEntity | null;
    readonly chunks: ReadonlyArray<KnowledgeChunkEntity>;
    readonly jobs: ReadonlyArray<KnowledgeEmbeddingJobEntity>;
    readonly auditEvents: ReadonlyArray<AuditEventEntity>;
    readonly embeddingCompatibility: {
      readonly configuredModelId: string;
      readonly configuredDimensions: number;
      readonly sourceModelMatches: boolean;
    };
    readonly cmsOriginPath: string;
  };
}) {
  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={AI_GOVERNANCE_TABS} />

      <SafetyBoundaryBanner
        title="Read-Only Knowledge Inspection — Edits Must Originate in Approved Hospital CMS"
        description="Direct editing of indexed medical or hospital text is blocked to preserve editorial, clinical, and legal sign-off guarantees."
      />

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-hairline bg-white p-5 shadow-xs">
        <div>
          <p className="text-xs font-semibold uppercase text-ink-muted">
            {detail.source.sourceType} · {detail.source.sourceKey}
          </p>
          <h2 className="mt-1 font-serif text-xl font-bold text-navy-brand">
            {detail.source.title.en}
          </h2>
          <p className="text-xs text-ink-secondary">
            Public URL: {detail.source.publicUrl} · Revision v{detail.source.contentRevision}
          </p>
        </div>
        <Link
          href={detail.cmsOriginPath}
          className="rounded-xl bg-emerald-brand px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-deep"
        >
          Open Origin in Hospital CMS
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <GovernanceMetricCard
          label="Publication & Eligibility"
          value={detail.source.publicationStatus}
          sublabel={`Verified: ${detail.source.verificationStatus} · Clinical: ${detail.source.clinicalReviewStatus}`}
          statusTone={resolveGovernanceTone(detail.source.publicationStatus)}
        />
        <GovernanceMetricCard
          label="Active Indexed Revision"
          value={
            detail.activeRevision
              ? `Rev v${detail.activeRevision.sourceContentRevision}`
              : 'None'
          }
          sublabel={`${detail.chunks.length} retrieval chunks`}
        />
        <GovernanceMetricCard
          label="Embedding Compatibility"
          value={detail.embeddingCompatibility.sourceModelMatches ? 'Compatible' : 'Needs Re-Index'}
          sublabel={`${detail.embeddingCompatibility.configuredModelId} (${detail.embeddingCompatibility.configuredDimensions}d)`}
          statusTone={detail.embeddingCompatibility.sourceModelMatches ? 'emerald' : 'gold'}
        />
      </div>

      <section className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs">
        <h3 className="font-serif text-lg font-bold text-navy-brand">
          Approved Chunk Metadata ({detail.chunks.length})
        </h3>
        <div className="mt-4 space-y-3">
          {detail.chunks.map((chunk) => (
            <div key={chunk.id} className="rounded-xl border border-border-hairline bg-ivory-brand p-3 text-xs">
              <div className="flex items-center justify-between font-semibold text-navy-brand">
                <span>
                  #{chunk.chunkSequence} · {chunk.sectionTitle} ({chunk.locale.toUpperCase()})
                </span>
                <span>
                  ~{chunk.approxTokenCount} tokens ·{' '}
                  {chunk.isEligibleForRetrieval ? 'Eligible' : 'Excluded'}
                </span>
              </div>
              <p className="mt-1.5 whitespace-pre-wrap text-ink-secondary">
                {chunk.chunkText}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
