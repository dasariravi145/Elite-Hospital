'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { AiOperationsOverviewDTO } from '@/services/governance/ai-operations-admin-service';
import { adminFetch } from '@/lib/api/admin-client-contracts';
import { Button } from '@/components/ui/button';
import {
  AI_GOVERNANCE_TABS,
  AccessibleProportionBars,
  GovernanceMetricCard,
  GovernanceSubNav,
  OperationalStateNotice,
  SafetyBoundaryBanner,
  resolveGovernanceTone,
} from './governance-ui-primitives';

export function AiOperationsHubClient({
  initialOverview,
}: {
  readonly initialOverview: AiOperationsOverviewDTO;
}) {
  const [data, setData] = useState(initialOverview);
  const [dateFrom, setDateFrom] = useState(initialOverview.dateFromIst);
  const [dateTo, setDateTo] = useState(initialOverview.dateToIst);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRefreshRange = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await adminFetch<AiOperationsOverviewDTO>(
        `/api/v1/admin/ai/overview?dateFrom=${encodeURIComponent(dateFrom)}&dateTo=${encodeURIComponent(dateTo)}`,
        { method: 'GET' },
      );
      setData(res.data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to refresh AI operational telemetry.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={AI_GOVERNANCE_TABS} label="AI and Knowledge Control Centre" />

      <OperationalStateNotice state={data.dataState} />

      <SafetyBoundaryBanner
        title="Grounded Hospital Information Only — Mandatory Safety Guardrails Active"
        description="Elite Care Assistant metrics reflect sanitised classifications, token counts, and latencies only. Patient messages, PII, and provider credentials are never logged or exposed."
      />

      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border-hairline bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="ai-date-from" className="block text-xs font-semibold text-navy-brand">
              From Date (IST)
            </label>
            <input
              id="ai-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="mt-1 rounded-xl border border-border-hairline px-3 py-2 text-sm text-navy-brand"
            />
          </div>
          <div>
            <label htmlFor="ai-date-to" className="block text-xs font-semibold text-navy-brand">
              To Date (IST)
            </label>
            <input
              id="ai-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="mt-1 rounded-xl border border-border-hairline px-3 py-2 text-sm text-navy-brand"
            />
          </div>
          <Button onClick={handleRefreshRange} isLoading={loading} size="md">
            Apply IST Date Range
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
          <span>
            Prompt: <strong className="text-navy-brand">{data.activePromptVersionTag ?? 'None'}</strong>
          </span>
          <span>
            Index: <strong className="text-navy-brand">{data.activeIndexVersionTag ?? 'None'}</strong>
          </span>
          <Link
            href="/admin/ai/feedback"
            className="font-semibold text-emerald-brand underline hover:text-emerald-deep"
          >
            {data.pendingFeedbackCount} pending feedback
          </Link>
        </div>
      </div>

      {errorMsg ? (
        <div role="alert" className="rounded-xl border border-emergency-red/30 bg-emergency-soft px-4 py-3 text-xs text-emergency-red">
          {errorMsg}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GovernanceMetricCard
          label="Chatbot Requests"
          value={data.metrics.chatbotRequests}
          sublabel={`${data.metrics.deterministicResponses} deterministic / ${data.metrics.geminiGenerationRequests} Gemini`}
          statusLabel={data.assistantEnabled ? 'ENABLED' : 'DISABLED'}
          statusTone={data.assistantEnabled ? 'emerald' : 'neutral'}
        />
        <GovernanceMetricCard
          label="Knowledge Grounded"
          value={data.metrics.knowledgeGroundedResponses}
          sublabel={`${data.metrics.insufficientEvidenceCount} insufficient evidence`}
          statusLabel={data.chatProviderName.toUpperCase()}
          statusTone={resolveGovernanceTone(data.externalGenerationEnabled ? 'ACTIVE' : 'DRAFT')}
        />
        <GovernanceMetricCard
          label="Token & Embedding Usage"
          value={`${data.metrics.inputTokens + data.metrics.outputTokens}`}
          sublabel={`${data.metrics.inputTokens} in · ${data.metrics.outputTokens} out · ${data.metrics.embeddingRequests} embeddings`}
        />
        <GovernanceMetricCard
          label="Estimated AI Expenditure"
          value={
            data.metrics.estimatedAiCostInr !== null
              ? `₹${data.metrics.estimatedAiCostInr.toFixed(2)}`
              : 'Pricing Unconfigured'
          }
          sublabel={`Failures: ${data.metrics.providerFailureCount} · Budget blocks: ${data.metrics.budgetExhaustionCount}`}
          statusLabel={data.metrics.providerFailureCount > 0 ? 'WARNING' : 'NOMINAL'}
          statusTone={data.metrics.providerFailureCount > 0 ? 'gold' : 'emerald'}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AccessibleProportionBars
          title="Recorded Resolution & Answer Distribution"
          items={data.recentTelemetryBreakdown.map((item) => ({
            key: item.answerType,
            label: item.answerType.replace(/_/g, ' '),
            value: item.count,
          }))}
        />

        <section className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs">
          <h2 className="font-serif text-lg font-bold text-navy-brand">
            Latency, Handover & Safety Indicators
          </h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl bg-ivory-brand p-3">
              <dt className="text-xs text-ink-muted">Average Latency</dt>
              <dd className="mt-1 font-semibold text-navy-brand">
                {data.metrics.avgLatencyMs !== null ? `${data.metrics.avgLatencyMs} ms` : 'No samples'}
              </dd>
            </div>
            <div className="rounded-xl bg-ivory-brand p-3">
              <dt className="text-xs text-ink-muted">p95 Response Latency</dt>
              <dd className="mt-1 font-semibold text-navy-brand">
                {data.metrics.p95LatencyMs !== null ? `${data.metrics.p95LatencyMs} ms` : 'No samples'}
              </dd>
            </div>
            <div className="rounded-xl bg-ivory-brand p-3">
              <dt className="text-xs text-ink-muted">Human Assistance Outcomes</dt>
              <dd className="mt-1 font-semibold text-navy-brand">
                {data.metrics.humanAssistanceCount}
              </dd>
            </div>
            <div className="rounded-xl bg-ivory-brand p-3">
              <dt className="text-xs text-ink-muted">Execution Mode</dt>
              <dd className="mt-1 font-semibold text-navy-brand">
                {data.deterministicOnlyMode ? 'Deterministic Only' : 'Hybrid Grounded'}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
