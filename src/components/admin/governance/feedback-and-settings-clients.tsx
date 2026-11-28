'use client';

import { useState, type FormEvent } from 'react';
import type { AiResponseFeedbackEntity } from '@/domain/assistant/types';
import type {
  FeedbackResolutionCategory,
  FeedbackTriageTaskEntity,
  FeedbackTriageTaskStatus,
  HospitalAssistantSettingsEntity,
} from '@/domain/governance/types';
import {
  reviewFeedbackItemClient,
  saveAssistantSettingsClient,
} from '@/lib/api/admin-governance-client';
import type { IMMUTABLE_SAFETY_POLICIES } from '@/services/governance/ai-operations-admin-service';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AI_GOVERNANCE_TABS,
  GovernanceMetricCard,
  GovernanceSubNav,
  SafetyBoundaryBanner,
  resolveGovernanceTone,
} from './governance-ui-primitives';

export function FeedbackTriageClient({
  initialData,
  canReviewFeedback,
}: {
  readonly initialData: {
    readonly items: ReadonlyArray<{
      readonly feedback: AiResponseFeedbackEntity;
      readonly triageTask: FeedbackTriageTaskEntity | null;
    }>;
    readonly summaryByCategory: Readonly<Record<string, number>>;
  };
  readonly canReviewFeedback: boolean;
}) {
  const [items, setItems] = useState(initialData.items);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialData.items[0]?.feedback.id ?? null,
  );
  const [resolutionCategory, setResolutionCategory] =
    useState<FeedbackResolutionCategory>('cms_content_update_needed');
  const [taskStatus, setTaskStatus] = useState<FeedbackTriageTaskStatus>(
    'CMS_CORRECTION_REQUESTED',
  );
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleTriage = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    setNotice(null);
    setErrorMsg(null);
    try {
      const task = await reviewFeedbackItemClient({
        feedbackId: selectedId,
        resolutionCategory,
        taskStatus,
        cmsCorrectionNote: note || null,
      });
      setItems((prev) =>
        prev.map((row) =>
          row.feedback.id === selectedId
            ? {
                feedback: { ...row.feedback, reviewStatus: 'reviewed' },
                triageTask: task,
              }
            : row,
        ),
      );
      setNotice('Feedback reviewed cleanly and triage status saved.');
      setNote('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to record feedback triage.');
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={AI_GOVERNANCE_TABS} />

      <SafetyBoundaryBanner
        title="Anonymous Feedback Queue Only — Never Auto-Modifies Approved Hospital Knowledge"
        description="Patient conversations are never displayed. Feedback marked for content correction creates a CMS governance task for approved editorial review."
      />

      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {(['HELPFUL', 'NOT_HELPFUL', 'INCORRECT_INFORMATION', 'LANGUAGE_ISSUE', 'INFORMATION_UNAVAILABLE'] as const).map(
          (cat) => (
            <GovernanceMetricCard
              key={cat}
              label={cat.replace(/_/g, ' ')}
              value={initialData.summaryByCategory[cat] ?? 0}
            />
          ),
        )}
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

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 overflow-x-auto rounded-2xl border border-border-hairline bg-white shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-hairline bg-ivory-brand uppercase text-ink-muted">
              <tr>
                <th className="px-4 py-3">Category / Locale</th>
                <th className="px-4 py-3">Intent / Answer Type</th>
                <th className="px-4 py-3">Review Status</th>
                <th className="px-4 py-3 text-right">Select</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-ink-muted">
                    No anonymised feedback submissions recorded yet.
                  </td>
                </tr>
              ) : (
                items.map(({ feedback, triageTask }) => (
                  <tr
                    key={feedback.id}
                    className={
                      selectedId === feedback.id ? 'bg-sage-brand/30' : undefined
                    }
                  >
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-navy-brand">
                        {feedback.ratingCategory}
                      </span>{' '}
                      ({feedback.locale.toUpperCase()})
                    </td>
                    <td className="px-4 py-2.5 text-ink-secondary">
                      {feedback.intent} · {feedback.answerType}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusIndicator
                        label={triageTask?.taskStatus ?? feedback.reviewStatus.toUpperCase()}
                        tone={resolveGovernanceTone(feedback.reviewStatus)}
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Button
                        variant="outline"
                        onClick={() => setSelectedId(feedback.id)}
                      >
                        Review
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {canReviewFeedback ? (
          <form
            onSubmit={handleTriage}
            className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs space-y-4"
          >
            <h2 className="font-serif text-lg font-bold text-navy-brand">
              Triage & CMS Task Action
            </h2>
            <p className="text-xs text-ink-muted">
              Selected Feedback ID: {selectedId ? selectedId.slice(0, 8) : 'None'}
            </p>
            <div>
              <label htmlFor="fb-res" className="block text-xs font-semibold text-navy-brand">
                Resolution Category
              </label>
              <select
                id="fb-res"
                value={resolutionCategory}
                onChange={(e) =>
                  setResolutionCategory(e.target.value as FeedbackResolutionCategory)
                }
                className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-xs"
              >
                <option value="accurate_no_change">Accurate — No Change Needed</option>
                <option value="cms_content_update_needed">CMS Content Update Needed</option>
                <option value="knowledge_reindex_needed">Knowledge Re-index Needed</option>
                <option value="prompt_clarity_adjustment">Prompt Clarity Adjustment</option>
                <option value="language_translation_fix">Telugu / EN Translation Fix</option>
                <option value="duplicate_or_out_of_scope">Duplicate / Out of Scope</option>
              </select>
            </div>
            <div>
              <label htmlFor="fb-status" className="block text-xs font-semibold text-navy-brand">
                Task Status
              </label>
              <select
                id="fb-status"
                value={taskStatus}
                onChange={(e) =>
                  setTaskStatus(e.target.value as FeedbackTriageTaskStatus)
                }
                className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-xs"
              >
                <option value="CMS_CORRECTION_REQUESTED">CMS_CORRECTION_REQUESTED</option>
                <option value="REVIEWED_NO_ACTION">REVIEWED_NO_ACTION</option>
                <option value="RESOLVED">RESOLVED</option>
              </select>
            </div>
            <div>
              <label htmlFor="fb-note" className="block text-xs font-semibold text-navy-brand">
                Internal Editorial Task Note (Non-Clinical)
              </label>
              <textarea
                id="fb-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-hairline p-2 text-xs"
              />
            </div>
            <Button type="submit" disabled={!selectedId} className="w-full">
              Mark Reviewed & Save Task
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}

export function AssistantSettingsClient({
  initialSettings,
  safetyPolicies,
  canManageSettings,
}: {
  readonly initialSettings: HospitalAssistantSettingsEntity;
  readonly safetyPolicies: typeof IMMUTABLE_SAFETY_POLICIES;
  readonly canManageSettings: boolean;
}) {
  const [form, setForm] = useState(initialSettings);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const updated = await saveAssistantSettingsClient({
        expectedVersion: form.version,
        displayNameEn: form.displayNameEn,
        displayNameTe: form.displayNameTe,
        welcomeMessageEn: form.welcomeMessageEn,
        welcomeMessageTe: form.welcomeMessageTe,
        fallbackMessageEn: form.fallbackMessageEn,
        fallbackMessageTe: form.fallbackMessageTe,
        assistantEnabled: form.assistantEnabled,
        deterministicOnlyMode: form.deterministicOnlyMode,
        externalGenerationEnabled: form.externalGenerationEnabled,
        feedbackEnabled: form.feedbackEnabled,
        preferredDefaultLocale: form.preferredDefaultLocale,
        maxTurnsPerSession: form.maxTurnsPerSession,
        maxContextTokens: form.maxContextTokens,
        maxOutputTokens: form.maxOutputTokens,
        requestTimeoutMs: form.requestTimeoutMs,
      });
      setForm(updated);
      setNotice(`Assistant settings updated cleanly (v${updated.version}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save assistant settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={AI_GOVERNANCE_TABS} />

      <SafetyBoundaryBanner
        title="Mandatory Safety Rules Locked & API Keys Hidden"
        description={`Locked rules (${safetyPolicies.length}) cannot be disabled via configuration forms, and secret Gemini credentials never enter browser state.`}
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

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-border-hairline bg-white p-5 shadow-xs"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-navy-brand">Display Name (EN)</label>
            <input
              disabled={!canManageSettings}
              value={form.displayNameEn}
              onChange={(e) => setForm({ ...form, displayNameEn: e.target.value })}
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-navy-brand">Display Name (TE)</label>
            <input
              disabled={!canManageSettings}
              value={form.displayNameTe}
              onChange={(e) => setForm({ ...form, displayNameTe: e.target.value })}
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-navy-brand">Welcome Copy (EN)</label>
            <textarea
              disabled={!canManageSettings}
              rows={2}
              value={form.welcomeMessageEn}
              onChange={(e) => setForm({ ...form, welcomeMessageEn: e.target.value })}
              className="mt-1 w-full rounded-xl border border-border-hairline p-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-navy-brand">Welcome Copy (TE)</label>
            <textarea
              disabled={!canManageSettings}
              rows={2}
              value={form.welcomeMessageTe}
              onChange={(e) => setForm({ ...form, welcomeMessageTe: e.target.value })}
              className="mt-1 w-full rounded-xl border border-border-hairline p-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-navy-brand">Fallback Copy (EN)</label>
            <textarea
              disabled={!canManageSettings}
              rows={2}
              value={form.fallbackMessageEn}
              onChange={(e) => setForm({ ...form, fallbackMessageEn: e.target.value })}
              className="mt-1 w-full rounded-xl border border-border-hairline p-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-navy-brand">Fallback Copy (TE)</label>
            <textarea
              disabled={!canManageSettings}
              rows={2}
              value={form.fallbackMessageTe}
              onChange={(e) => setForm({ ...form, fallbackMessageTe: e.target.value })}
              className="mt-1 w-full rounded-xl border border-border-hairline p-2 text-xs"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex items-center gap-2 rounded-xl bg-ivory-brand p-3 text-xs font-semibold text-navy-brand">
            <input
              type="checkbox"
              disabled={!canManageSettings}
              checked={form.assistantEnabled}
              onChange={(e) => setForm({ ...form, assistantEnabled: e.target.checked })}
            />
            Assistant Enabled
          </label>
          <label className="flex items-center gap-2 rounded-xl bg-ivory-brand p-3 text-xs font-semibold text-navy-brand">
            <input
              type="checkbox"
              disabled={!canManageSettings}
              checked={form.deterministicOnlyMode}
              onChange={(e) =>
                setForm({ ...form, deterministicOnlyMode: e.target.checked })
              }
            />
            Deterministic-Only Mode
          </label>
          <label className="flex items-center gap-2 rounded-xl bg-ivory-brand p-3 text-xs font-semibold text-navy-brand">
            <input
              type="checkbox"
              disabled={!canManageSettings}
              checked={form.externalGenerationEnabled}
              onChange={(e) =>
                setForm({ ...form, externalGenerationEnabled: e.target.checked })
              }
            />
            External Generation Permitted
          </label>
          <label className="flex items-center gap-2 rounded-xl bg-ivory-brand p-3 text-xs font-semibold text-navy-brand">
            <input
              type="checkbox"
              disabled={!canManageSettings}
              checked={form.feedbackEnabled}
              onChange={(e) => setForm({ ...form, feedbackEnabled: e.target.checked })}
            />
            Optional Feedback Widget
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-navy-brand">Session Turn Cap (3–50)</label>
            <input
              type="number"
              min={3}
              max={50}
              disabled={!canManageSettings}
              value={form.maxTurnsPerSession}
              onChange={(e) =>
                setForm({ ...form, maxTurnsPerSession: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-navy-brand">Max Context Tokens (500–6000)</label>
            <input
              type="number"
              min={500}
              max={6000}
              disabled={!canManageSettings}
              value={form.maxContextTokens}
              onChange={(e) =>
                setForm({ ...form, maxContextTokens: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-navy-brand">Max Output Tokens (64–1024)</label>
            <input
              type="number"
              min={64}
              max={1024}
              disabled={!canManageSettings}
              value={form.maxOutputTokens}
              onChange={(e) =>
                setForm({ ...form, maxOutputTokens: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-navy-brand">Timeout ms (2000–30000)</label>
            <input
              type="number"
              min={2000}
              max={30000}
              disabled={!canManageSettings}
              value={form.requestTimeoutMs}
              onChange={(e) =>
                setForm({ ...form, requestTimeoutMs: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-sm"
            />
          </div>
        </div>

        {canManageSettings ? (
          <Button type="submit" isLoading={saving}>
            Save Bounded Assistant Configuration
          </Button>
        ) : null}
      </form>
    </div>
  );
}
