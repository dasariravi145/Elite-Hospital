'use client';

import { useState } from 'react';
import type { NotificationOutboxEntity } from '@/domain/appointments/types';
import type { UnifiedFailureItemDTO } from '@/domain/governance/types';
import type { AutomationOverviewDTO } from '@/services/governance/automation-admin-service';
import { adminFetch } from '@/lib/api/admin-client-contracts';
import {
  retryEmbeddingJobClient,
  retryNotificationClient,
  retryOutboxEventClient,
} from '@/lib/api/admin-governance-client';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AUTOMATION_TABS,
  GovernanceMetricCard,
  GovernanceSubNav,
  SafetyBoundaryBanner,
  resolveGovernanceTone,
} from './governance-ui-primitives';

export function AutomationOverviewAndWorkflowsClient({
  overview,
}: {
  readonly overview: AutomationOverviewDTO;
}) {
  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={AUTOMATION_TABS} label="Automation Control Navigation" />

      <SafetyBoundaryBanner
        title="Authoritative Application Control — Inactive Workflow Exports Shipped Under /automation/n8n"
        description="PostgreSQL remains authoritative for appointment and enquiry lifecycles. n8n acts purely as an authenticated HMAC orchestration client; secret URLs and signing keys are never exposed to browsers."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GovernanceMetricCard
          label="n8n Integration"
          value={overview.n8nAutomationEnabled ? 'Enabled' : 'Disabled'}
          sublabel={
            overview.webhookBaseConfigured && overview.hmacSecretConfigured
              ? 'Webhook & HMAC configured'
              : 'Credentials / base URL pending'
          }
          statusTone={overview.n8nAutomationEnabled ? 'gold' : 'neutral'}
        />
        <GovernanceMetricCard
          label="Sent Outbox Events"
          value={overview.successfulDispatchCount}
          sublabel={
            overview.lastRecordedOutboxActivityIso
              ? `Last activity: ${overview.lastRecordedOutboxActivityIso.slice(0, 19)}Z`
              : 'No recorded activity'
          }
          statusTone="emerald"
        />
        <GovernanceMetricCard
          label="Pending & Retrying"
          value={(overview.outboxCounts.PENDING ?? 0) + (overview.outboxCounts.FAILED ?? 0)}
          sublabel={`Stale leases: ${overview.staleLeaseCount}`}
          statusTone={overview.staleLeaseCount > 0 ? 'gold' : 'neutral'}
        />
        <GovernanceMetricCard
          label="Dead-Letter Events"
          value={overview.outboxCounts.DEAD_LETTER ?? 0}
          sublabel="Requires manual review before replay"
          statusTone={(overview.outboxCounts.DEAD_LETTER ?? 0) > 0 ? 'emergency' : 'emerald'}
        />
      </div>

      <section className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs">
        <h2 className="font-serif text-lg font-bold text-navy-brand">
          Versioned n8n Workflow Definitions ({overview.workflowCatalog.length})
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-hairline bg-ivory-brand uppercase text-ink-muted">
              <tr>
                <th className="px-3 py-2.5">Workflow</th>
                <th className="px-3 py-2.5">Trigger & Purpose</th>
                <th className="px-3 py-2.5">Expected Events</th>
                <th className="px-3 py-2.5">Integration State</th>
                <th className="px-3 py-2.5">Recent Failures</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {overview.workflowCatalog.map((wf) => (
                <tr key={wf.workflowKey}>
                  <td className="px-3 py-3 font-semibold text-navy-brand">{wf.name}</td>
                  <td className="px-3 py-3 text-ink-secondary">
                    <span className="font-semibold uppercase text-emerald-brand">
                      {wf.triggerType}
                    </span>{' '}
                    · {wf.purpose}
                  </td>
                  <td className="px-3 py-3 text-ink-muted">
                    {wf.expectedEvents.slice(0, 3).join(', ')}
                    {wf.expectedEvents.length > 3
                      ? ` +${wf.expectedEvents.length - 3} more`
                      : ''}
                  </td>
                  <td className="px-3 py-3">
                    <StatusIndicator
                      label={wf.configuredStatus.toUpperCase()}
                      tone={resolveGovernanceTone(
                        wf.configuredStatus === 'configured' ? 'ACTIVE' : wf.configuredStatus,
                      )}
                    />
                  </td>
                  <td className="px-3 py-3 font-semibold text-navy-brand">
                    {wf.recentFailureCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function AutomationOutboxEventsClient({
  initialItems,
  initialTotalCount,
  canManageAutomation,
}: {
  readonly initialItems: ReadonlyArray<NotificationOutboxEntity>;
  readonly initialTotalCount: number;
  readonly canManageAutomation: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [statusFilter, setStatusFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadPage = async (nextOffset: number, nextStatus = statusFilter) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({ limit: '25', offset: String(nextOffset) });
      if (nextStatus) qs.set('status', nextStatus);
      const res = await adminFetch<{
        items: ReadonlyArray<NotificationOutboxEntity>;
        totalCount: number;
      }>(`/api/v1/admin/automation/events?${qs.toString()}`, { method: 'GET' });
      setItems(res.data.items);
      setTotalCount(res.data.totalCount);
      setOffset(nextOffset);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load outbox events.');
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = async (outboxId: string) => {
    setNotice(null);
    setErrorMsg(null);
    try {
      await retryOutboxEventClient(outboxId);
      setNotice(`Outbox event ${outboxId.slice(0, 8)} revalidated and processed safely.`);
      await loadPage(offset);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Outbox retry rejected by safety guard.');
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={AUTOMATION_TABS} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-hairline bg-white p-4 shadow-xs">
        <select
          aria-label="Filter outbox by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            void loadPage(0, e.target.value);
          }}
          className="rounded-xl border border-border-hairline px-3 py-2 text-xs text-navy-brand"
        >
          <option value="">All Dispatch Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="PROCESSING">PROCESSING</option>
          <option value="SENT">SENT</option>
          <option value="FAILED">FAILED</option>
          <option value="DEAD_LETTER">DEAD_LETTER</option>
        </select>
        <Button variant="outline" isLoading={loading} onClick={() => void loadPage(offset)}>
          Refresh Outbox
        </Button>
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

      <div className="overflow-x-auto rounded-2xl border border-border-hairline bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-hairline bg-ivory-brand uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Event Type & Ref</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Attempts</th>
              <th className="px-4 py-3">Safe Error Code</th>
              <th className="px-4 py-3 text-right">Recovery</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-muted">
                  No outbox events match the selected filter.
                </td>
              </tr>
            ) : (
              items.map((ev) => (
                <tr key={ev.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-navy-brand">{ev.eventType}</p>
                    <p className="font-mono text-ink-muted">
                      {ev.aggregateType}:{ev.aggregateId.slice(0, 8)} · v{ev.eventVersion}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusIndicator
                      label={ev.deliveryStatus}
                      tone={resolveGovernanceTone(ev.deliveryStatus)}
                    />
                  </td>
                  <td className="px-4 py-3">
                    {ev.attemptCount} / {ev.maxAttempts}
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">
                    {ev.sanitizedErrorCode ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canManageAutomation &&
                    (ev.deliveryStatus === 'FAILED' || ev.deliveryStatus === 'DEAD_LETTER') ? (
                      <Button variant="secondary" onClick={() => void handleRetry(ev.id)}>
                        Revalidate & Retry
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

      <div className="flex items-center justify-between text-xs text-ink-secondary">
        <span>Total: {totalCount} outbox event(s)</span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={offset === 0}
            onClick={() => void loadPage(Math.max(0, offset - 25))}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={offset + 25 >= totalCount}
            onClick={() => void loadPage(offset + 25)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AutomationFailureRecoveryClient({
  initialItems,
  canManageRecovery,
}: {
  readonly initialItems: ReadonlyArray<UnifiedFailureItemDTO>;
  readonly canManageRecovery: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleScopedRetry = async (item: UnifiedFailureItemDTO) => {
    setNotice(null);
    setErrorMsg(null);
    try {
      if (item.domain === 'outbox') {
        await retryOutboxEventClient(item.id);
      } else if (item.domain === 'communication_delivery') {
        await retryNotificationClient(item.id);
      } else if (item.domain === 'knowledge_ingestion') {
        await retryEmbeddingJobClient(item.id);
      }
      setNotice(`Recovery action submitted for ${item.domain} (${item.id.slice(0, 8)}).`);
      const refreshed = await adminFetch<{ items: ReadonlyArray<UnifiedFailureItemDTO> }>(
        '/api/v1/admin/automation/failures',
        { method: 'GET' },
      );
      setItems(refreshed.data.items);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Recovery action blocked.');
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={AUTOMATION_TABS} />

      <SafetyBoundaryBanner
        title="Classified Failure Recovery — Unknown Delivery & Expired Operations Blocked From Auto-Replay"
        description="Failures requiring configuration fixes, expired reminders, and DELIVERY_UNKNOWN provider timeouts require inspection and cannot be mass-retried blindly."
      />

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

      <div className="overflow-x-auto rounded-2xl border border-border-hairline bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-hairline bg-ivory-brand uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Domain & Reference</th>
              <th className="px-4 py-3">Failure Category</th>
              <th className="px-4 py-3">Classification</th>
              <th className="px-4 py-3">Error Code</th>
              <th className="px-4 py-3 text-right">Safe Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-muted">
                  Zero active automation, delivery, reminder, or ingestion failures recorded.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={`${item.domain}:${item.id}`}>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-navy-brand uppercase">{item.domain}</span>
                    <p className="text-ink-muted">{item.referenceCode}</p>
                  </td>
                  <td className="px-4 py-3 text-navy-brand">{item.failureCategory}</td>
                  <td className="px-4 py-3">
                    <StatusIndicator
                      label={item.recoveryClassification.toUpperCase()}
                      tone={resolveGovernanceTone(item.recoveryClassification)}
                    />
                  </td>
                  <td className="px-4 py-3 text-ink-secondary">{item.sanitizedErrorCode}</td>
                  <td className="px-4 py-3 text-right">
                    {canManageRecovery && item.canRetrySafely ? (
                      <Button variant="secondary" onClick={() => void handleScopedRetry(item)}>
                        Retry Eligible
                      </Button>
                    ) : (
                      <span className="text-ink-muted">Review / Config Fix</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
