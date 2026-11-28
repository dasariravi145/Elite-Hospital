'use client';

import { useState, type FormEvent } from 'react';
import type { FinOpsCostReportDTO, SystemHealthOverviewDTO } from '@/services/governance/finops-health-admin-service';
import {
  acknowledgeHealthAlertClient,
  updateCentralBudgetSettingsClient,
} from '@/lib/api/admin-governance-client';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AccessibleProportionBars,
  GovernanceMetricCard,
  GovernanceSubNav,
  OPERATIONS_TABS,
  SafetyBoundaryBanner,
  resolveGovernanceTone,
} from './governance-ui-primitives';

export function FinOpsCostsAndBudgetsClient({
  initialReport,
  canManageBudgets,
}: {
  readonly initialReport: FinOpsCostReportDTO;
  readonly canManageBudgets: boolean;
}) {
  const [report, setReport] = useState(initialReport);
  const [budgetForm, setBudgetForm] = useState(initialReport.budgetSettings);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSaveBudgets = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const updated = await updateCentralBudgetSettingsClient({
        expectedVersion: budgetForm.version,
        dailyAiRequestLimit: budgetForm.dailyAiRequestLimit,
        dailyEmbeddingLimit: budgetForm.dailyEmbeddingLimit,
        monthlyAiCostLimitInr: budgetForm.monthlyAiCostLimitInr,
        dailyCommunicationLimit: budgetForm.dailyCommunicationLimit,
        monthlyCommunicationCostLimitInr: budgetForm.monthlyCommunicationCostLimitInr,
        whatsappDailyLimit: budgetForm.whatsappDailyLimit,
        smsDailyLimit: budgetForm.smsDailyLimit,
        emailDailyLimit: budgetForm.emailDailyLimit,
        maxConcurrentRequests: budgetForm.maxConcurrentRequests,
        communicationMaxRetries: budgetForm.communicationMaxRetries,
        warningThreshold70Pct: budgetForm.warningThreshold70Pct,
        warningThreshold90Pct: budgetForm.warningThreshold90Pct,
        warningThreshold100Pct: budgetForm.warningThreshold100Pct,
      });
      setBudgetForm(updated);
      setReport((prev) => ({ ...prev, budgetSettings: updated }));
      setNotice(`Central budget limits updated cleanly (v${updated.version}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save budget settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={OPERATIONS_TABS} label="Operations Navigation" />

      <SafetyBoundaryBanner
        title="INR FinOps Control — Estimated Usage vs Unavailable Pricing Strictly Separated"
        description="Unconfigured provider unit rates are explicitly reported as unavailable_pricing rather than ₹0.00. Insights below are generated strictly by deterministic rules from recorded operational evidence."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GovernanceMetricCard
          label={`Total Estimated (${report.monthIst})`}
          value={
            report.totalEstimatedInr !== null
              ? `₹${report.totalEstimatedInr.toFixed(2)}`
              : 'Pricing Unavailable'
          }
          sublabel={
            report.hasUnavailablePricing
              ? 'One or more providers lack configured INR unit rates'
              : 'All providers configured with estimated rates'
          }
        />
        <GovernanceMetricCard
          label="AI Monthly Utilisation"
          value={
            report.budgetUtilization.aiMonthlyPct !== null
              ? `${report.budgetUtilization.aiMonthlyPct}%`
              : 'Unpriced'
          }
          sublabel={`Ceiling: ₹${report.budgetSettings.monthlyAiCostLimitInr}`}
        />
        <GovernanceMetricCard
          label="Comms Monthly Utilisation"
          value={
            report.budgetUtilization.communicationMonthlyPct !== null
              ? `${report.budgetUtilization.communicationMonthlyPct}%`
              : 'Unpriced'
          }
          sublabel={`Ceiling: ₹${report.budgetSettings.monthlyCommunicationCostLimitInr}`}
        />
        <GovernanceMetricCard
          label="Active Warning Thresholds"
          value={
            report.budgetUtilization.triggeredThresholds.length > 0
              ? report.budgetUtilization.triggeredThresholds.join(', ')
              : 'None Triggered'
          }
          statusTone={
            report.budgetUtilization.triggeredThresholds.length > 0
              ? 'emergency'
              : 'emerald'
          }
        />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border-hairline bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-hairline bg-ivory-brand uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Service Category</th>
              <th className="px-4 py-3">Recorded Volume</th>
              <th className="px-4 py-3">Unit Detail</th>
              <th className="px-4 py-3">Valuation Status</th>
              <th className="px-4 py-3 text-right">Estimated INR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {report.lineItems.map((line) => (
              <tr key={line.category}>
                <td className="px-4 py-2.5 font-semibold text-navy-brand">{line.label}</td>
                <td className="px-4 py-2.5">{line.usageCount}</td>
                <td className="px-4 py-2.5 text-ink-secondary">{line.unitDetail}</td>
                <td className="px-4 py-2.5">
                  <StatusIndicator
                    label={line.valuationStatus.replace(/_/g, ' ').toUpperCase()}
                    tone={line.valuationStatus === 'estimated' ? 'emerald' : 'gold'}
                  />
                </td>
                <td className="px-4 py-2.5 text-right font-semibold text-navy-brand">
                  {line.estimatedCostInr !== null
                    ? `₹${line.estimatedCostInr.toFixed(4)}`
                    : 'Pricing Unavailable'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AccessibleProportionBars
        title="Monthly Operation Counts by Service"
        items={report.lineItems.map((l) => ({
          key: l.category,
          label: l.label,
          value: l.usageCount,
        }))}
      />

      {report.insights.length > 0 ? (
        <section className="rounded-2xl border border-gold-brand/40 bg-white p-5 shadow-xs">
          <h2 className="font-serif text-lg font-bold text-navy-brand">
            Deterministic Cost & Efficiency Insights
          </h2>
          <div className="mt-3 space-y-3 text-xs">
            {report.insights.map((ins) => (
              <div key={ins.insightKey} className="rounded-xl bg-ivory-brand p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-navy-brand">{ins.title}</span>
                  <StatusIndicator label={ins.severity} tone={resolveGovernanceTone(ins.severity)} />
                </div>
                <p className="mt-1 text-ink-secondary">Evidence: {ins.evidenceSummary}</p>
                <p className="mt-1 font-medium text-emerald-brand">
                  Recommended Action: {ins.recommendedAction}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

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

      <form
        onSubmit={handleSaveBudgets}
        className="space-y-4 rounded-2xl border border-border-hairline bg-white p-5 shadow-xs"
      >
        <h2 className="font-serif text-lg font-bold text-navy-brand">
          Centralised Usage Ceilings & Alert Thresholds
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          <div>
            <label className="block font-semibold text-navy-brand">Daily AI Request Limit</label>
            <input
              type="number"
              min={1}
              disabled={!canManageBudgets}
              value={budgetForm.dailyAiRequestLimit}
              onChange={(e) =>
                setBudgetForm({ ...budgetForm, dailyAiRequestLimit: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-navy-brand">Daily Embedding Limit</label>
            <input
              type="number"
              min={1}
              disabled={!canManageBudgets}
              value={budgetForm.dailyEmbeddingLimit}
              onChange={(e) =>
                setBudgetForm({ ...budgetForm, dailyEmbeddingLimit: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-navy-brand">Monthly AI Cost Ceiling (INR)</label>
            <input
              type="number"
              min={0}
              step="10"
              disabled={!canManageBudgets}
              value={budgetForm.monthlyAiCostLimitInr}
              onChange={(e) =>
                setBudgetForm({ ...budgetForm, monthlyAiCostLimitInr: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-navy-brand">Daily Communication Limit</label>
            <input
              type="number"
              min={1}
              disabled={!canManageBudgets}
              value={budgetForm.dailyCommunicationLimit}
              onChange={(e) =>
                setBudgetForm({
                  ...budgetForm,
                  dailyCommunicationLimit: Number(e.target.value),
                })
              }
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-navy-brand">Monthly Comms Cost Ceiling (INR)</label>
            <input
              type="number"
              min={0}
              step="10"
              disabled={!canManageBudgets}
              value={budgetForm.monthlyCommunicationCostLimitInr}
              onChange={(e) =>
                setBudgetForm({
                  ...budgetForm,
                  monthlyCommunicationCostLimitInr: Number(e.target.value),
                })
              }
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-navy-brand">Max Communication Retries</label>
            <input
              type="number"
              min={0}
              max={10}
              disabled={!canManageBudgets}
              value={budgetForm.communicationMaxRetries}
              onChange={(e) =>
                setBudgetForm({
                  ...budgetForm,
                  communicationMaxRetries: Number(e.target.value),
                })
              }
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-xs font-semibold text-navy-brand">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              disabled={!canManageBudgets}
              checked={budgetForm.warningThreshold70Pct}
              onChange={(e) =>
                setBudgetForm({ ...budgetForm, warningThreshold70Pct: e.target.checked })
              }
            />
            70% Warning Alert
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              disabled={!canManageBudgets}
              checked={budgetForm.warningThreshold90Pct}
              onChange={(e) =>
                setBudgetForm({ ...budgetForm, warningThreshold90Pct: e.target.checked })
              }
            />
            90% Warning Alert
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              disabled={!canManageBudgets}
              checked={budgetForm.warningThreshold100Pct}
              onChange={(e) =>
                setBudgetForm({ ...budgetForm, warningThreshold100Pct: e.target.checked })
              }
            />
            100% Cap Enforcement Alert
          </label>
        </div>
        {canManageBudgets ? (
          <Button type="submit" isLoading={saving}>
            Save Centralised Budget Controls
          </Button>
        ) : null}
      </form>
    </div>
  );
}

export function SystemHealthAndAlertsClient({
  initialHealth,
  canAcknowledgeAlerts,
}: {
  readonly initialHealth: SystemHealthOverviewDTO;
  readonly canAcknowledgeAlerts: boolean;
}) {
  const [health, setHealth] = useState(initialHealth);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAck = async (alertId: string) => {
    setNotice(null);
    setErrorMsg(null);
    try {
      const updated = await acknowledgeHealthAlertClient(alertId);
      setHealth((prev) => ({
        ...prev,
        alerts: prev.alerts.map((a) => (a.id === updated.id ? updated : a)),
      }));
      setNotice(`Alert ${updated.alertKey} acknowledged within cooldown protection.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to acknowledge alert.');
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={OPERATIONS_TABS} label="Operations Health Navigation" />

      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <GovernanceMetricCard
          label="Overall Health"
          value={health.overallStatus.replace(/_/g, ' ')}
          statusTone={resolveGovernanceTone(health.overallStatus)}
        />
        <GovernanceMetricCard label="KB Backlog" value={health.indicators.knowledgeIngestionBacklog} />
        <GovernanceMetricCard label="Embedding Failures" value={health.indicators.embeddingFailures} />
        <GovernanceMetricCard label="AI Provider Failures" value={health.indicators.aiProviderFailures} />
        <GovernanceMetricCard label="Outbox Backlog" value={health.indicators.outboxBacklog} />
        <GovernanceMetricCard label="Unknown Deliveries" value={health.indicators.unknownDeliveries} />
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
              <th className="px-4 py-3">Alert & Category</th>
              <th className="px-4 py-3">Severity</th>
              <th className="px-4 py-3">Occurrences</th>
              <th className="px-4 py-3">State</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {health.alerts.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-muted">
                  All monitored AI, knowledge, outbox, and communication subsystems are operating without active alerts.
                </td>
              </tr>
            ) : (
              health.alerts.map((al) => (
                <tr key={al.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-navy-brand">{al.alertKey}</p>
                    <p className="text-ink-secondary">{al.summaryText}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusIndicator label={al.severity} tone={resolveGovernanceTone(al.severity)} />
                  </td>
                  <td className="px-4 py-3">{al.occurrenceCount}</td>
                  <td className="px-4 py-3">
                    <StatusIndicator label={al.status} tone={resolveGovernanceTone(al.status)} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canAcknowledgeAlerts && al.status === 'ACTIVE' ? (
                      <Button variant="secondary" onClick={() => void handleAck(al.id)}>
                        Acknowledge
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
    </div>
  );
}
