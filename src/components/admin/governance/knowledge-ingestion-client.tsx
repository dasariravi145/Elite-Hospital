'use client';

import { useState } from 'react';
import type {
  KnowledgeEmbeddingJobEntity,
  KnowledgeIndexVersionEntity,
} from '@/domain/knowledge/types';
import { adminFetch } from '@/lib/api/admin-client-contracts';
import {
  activateOrRollbackIndexClient,
  retryEmbeddingJobClient,
} from '@/lib/api/admin-governance-client';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AI_GOVERNANCE_TABS,
  GovernanceMetricCard,
  GovernanceSubNav,
  resolveGovernanceTone,
} from './governance-ui-primitives';

export interface KnowledgeIngestionOverviewData {
  readonly jobs: ReadonlyArray<KnowledgeEmbeddingJobEntity>;
  readonly totalJobs: number;
  readonly jobCountsByStatus: Readonly<Record<string, number>>;
  readonly indexVersions: ReadonlyArray<KnowledgeIndexVersionEntity>;
  readonly activeIndexVersion: KnowledgeIndexVersionEntity | null;
  readonly embeddingConfig: {
    readonly providerName: string;
    readonly modelId: string;
    readonly dimensions: number;
    readonly embeddingEnabled: boolean;
    readonly dailyUsed: number;
    readonly dailyLimit: number;
  };
}

export function KnowledgeIngestionClient({
  initialData,
  canManageKnowledge,
  canManageSettings,
}: {
  readonly initialData: KnowledgeIngestionOverviewData;
  readonly canManageKnowledge: boolean;
  readonly canManageSettings: boolean;
}) {
  const [data, setData] = useState(initialData);
  const [statusFilter, setStatusFilter] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = async (status = statusFilter) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = status ? `?status=${encodeURIComponent(status)}` : '';
      const res = await adminFetch<KnowledgeIngestionOverviewData>(
        `/api/v1/admin/ai/ingestion${qs}`,
        { method: 'GET' },
      );
      setData(res.data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to refresh ingestion state.');
    } finally {
      setLoading(false);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    setNotice(null);
    setErrorMsg(null);
    try {
      await retryEmbeddingJobClient(jobId);
      setNotice(`Job ${jobId.slice(0, 8)} re-queued safely within retry limits.`);
      await reload();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to retry embedding job.');
    }
  };

  const handleIndexAction = async (
    versionTag: string,
    action: 'activate' | 'rollback',
  ) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        `Confirm ${action.toUpperCase()} for index version "${versionTag}"? Incompatible or incomplete indexes are blocked server-side.`,
      )
    ) {
      return;
    }
    setNotice(null);
    setErrorMsg(null);
    try {
      await activateOrRollbackIndexClient(versionTag, action);
      setNotice(`Index version ${versionTag} ${action}d cleanly.`);
      await reload();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Index action rejected.');
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={AI_GOVERNANCE_TABS} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GovernanceMetricCard
          label="Embedding Provider"
          value={data.embeddingConfig.providerName}
          sublabel={`${data.embeddingConfig.modelId} · ${data.embeddingConfig.dimensions} dimensions`}
          statusLabel={data.embeddingConfig.embeddingEnabled ? 'ENABLED' : 'DISABLED'}
          statusTone={data.embeddingConfig.embeddingEnabled ? 'emerald' : 'neutral'}
        />
        <GovernanceMetricCard
          label="Active Vector Index"
          value={data.activeIndexVersion?.versionTag ?? 'None'}
          sublabel={
            data.activeIndexVersion
              ? `${data.activeIndexVersion.embeddedChunks}/${data.activeIndexVersion.totalChunks} chunks`
              : 'Not initialised'
          }
          statusTone="emerald"
        />
        <GovernanceMetricCard
          label="Pending / Retry Jobs"
          value={(data.jobCountsByStatus.PENDING ?? 0) + (data.jobCountsByStatus.RETRY_SCHEDULED ?? 0)}
          sublabel={`Processing: ${data.jobCountsByStatus.PROCESSING ?? 0} · Failed: ${data.jobCountsByStatus.FAILED ?? 0}`}
          statusTone={(data.jobCountsByStatus.FAILED ?? 0) > 0 ? 'emergency' : 'neutral'}
        />
        <GovernanceMetricCard
          label="Daily Embedding Budget"
          value={`${data.embeddingConfig.dailyUsed} / ${data.embeddingConfig.dailyLimit}`}
          sublabel="IST operational daily request ceiling"
        />
      </div>

      {notice ? (
        <div role="status" className="rounded-xl border border-emerald-brand/30 bg-sage-brand/40 px-4 py-3 text-xs text-navy-brand">
          {notice}
        </div>
      ) : null}
      {errorMsg ? (
        <div role="alert" className="rounded-xl border border-emergency-red/30 bg-emergency-soft px-4 py-3 text-xs text-emergency-red">
          {errorMsg}
        </div>
      ) : null}

      <section className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-lg font-bold text-navy-brand">
            Persistent Embedding Job Queue
          </h2>
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter embedding jobs by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                void reload(e.target.value);
              }}
              className="rounded-xl border border-border-hairline px-3 py-1.5 text-xs text-navy-brand"
            >
              <option value="">All Job States</option>
              <option value="PENDING">PENDING</option>
              <option value="PROCESSING">PROCESSING</option>
              <option value="RETRY_SCHEDULED">RETRY_SCHEDULED</option>
              <option value="FAILED">FAILED</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
            <Button variant="outline" isLoading={loading} onClick={() => void reload()}>
              Refresh
            </Button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-hairline bg-ivory-brand uppercase text-ink-muted">
              <tr>
                <th className="px-3 py-2">Job / Chunk</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Attempts</th>
                <th className="px-3 py-2">Failure Category</th>
                <th className="px-3 py-2 text-right">Recovery</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {data.jobs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-ink-muted">
                    No embedding jobs recorded in this filter.
                  </td>
                </tr>
              ) : (
                data.jobs.map((job) => (
                  <tr key={job.id}>
                    <td className="px-3 py-2 font-mono text-navy-brand">
                      {job.id.slice(0, 8)} · chunk:{job.chunkId.slice(0, 8)} ({job.indexVersion})
                    </td>
                    <td className="px-3 py-2">
                      <StatusIndicator
                        label={job.jobStatus}
                        tone={resolveGovernanceTone(job.jobStatus)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      {job.attemptCount} / {job.maxAttempts}
                    </td>
                    <td className="px-3 py-2 text-ink-secondary">{job.safeErrorCode}</td>
                    <td className="px-3 py-2 text-right">
                      {canManageKnowledge &&
                      (job.jobStatus === 'FAILED' || job.jobStatus === 'RETRY_SCHEDULED') &&
                      job.attemptCount < job.maxAttempts ? (
                        <Button
                          variant="secondary"
                          onClick={() => void handleRetryJob(job.id)}
                        >
                          Retry Job
                        </Button>
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs">
        <h2 className="font-serif text-lg font-bold text-navy-brand">
          Controlled Vector Index Version Registry
        </h2>
        <div className="mt-4 space-y-3">
          {data.indexVersions.map((idx) => (
            <div
              key={idx.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-hairline bg-ivory-brand p-3 text-xs"
            >
              <div>
                <p className="font-semibold text-navy-brand">
                  {idx.versionTag} · {idx.modelId} ({idx.dimensions}d)
                </p>
                <p className="text-ink-secondary">
                  Coverage: {idx.embeddedChunks}/{idx.totalChunks} chunks · Status: {idx.status}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusIndicator
                  label={idx.isActive ? 'ACTIVE' : idx.status}
                  tone={resolveGovernanceTone(idx.isActive ? 'ACTIVE' : idx.status)}
                />
                {canManageKnowledge && canManageSettings && !idx.isActive ? (
                  <>
                    <Button
                      variant="secondary"
                      onClick={() => void handleIndexAction(idx.versionTag, 'activate')}
                    >
                      Activate
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => void handleIndexAction(idx.versionTag, 'rollback')}
                    >
                      Rollback
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
