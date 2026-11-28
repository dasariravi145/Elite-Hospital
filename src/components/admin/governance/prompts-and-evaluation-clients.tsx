'use client';

import { useState, type FormEvent } from 'react';
import type { AiPromptVersionEntity } from '@/domain/assistant/types';
import type {
  AiEvaluationRunEntity,
  EvaluationDimensionResult,
} from '@/domain/governance/types';
import {
  activateOrRollbackPromptClient,
  prepareEvaluationContractClient,
  savePromptDraftClient,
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

export function PromptsGovernanceClient({
  initialVersions,
  safetyPolicies,
  canReviewPrompts,
  canActivatePrompts,
}: {
  readonly initialVersions: ReadonlyArray<AiPromptVersionEntity>;
  readonly safetyPolicies: typeof IMMUTABLE_SAFETY_POLICIES;
  readonly canReviewPrompts: boolean;
  readonly canActivatePrompts: boolean;
}) {
  const [versions, setVersions] = useState(initialVersions);
  const [versionTag, setVersionTag] = useState(`prompt-v${initialVersions.length + 1}`);
  const [instructionBody, setInstructionBody] = useState(
    initialVersions.find((v) => v.isActive)?.instructionBody ?? '',
  );
  const [evalRef, setEvalRef] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeVersion = versions.find((v) => v.isActive);

  const handleSave = async (targetStatus: 'DRAFT' | 'REVIEWED') => {
    setSubmitting(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const saved = await savePromptDraftClient({
        versionTag,
        instructionBody,
        evaluationReference: evalRef || null,
        targetStatus,
      });
      setVersions((prev) => [
        saved,
        ...prev.filter((v) => v.versionTag !== saved.versionTag),
      ]);
      setNotice(`Saved prompt "${saved.versionTag}" as ${saved.status}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save prompt version.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransition = async (tag: string, action: 'activate' | 'rollback') => {
    setNotice(null);
    setErrorMsg(null);
    try {
      const updated = await activateOrRollbackPromptClient(tag, action);
      setVersions((prev) =>
        prev.map((v) =>
          v.versionTag === updated.versionTag
            ? updated
            : v.isActive
              ? { ...v, isActive: false, status: 'ROLLED_BACK' }
              : v,
        ),
      );
      setNotice(`Prompt "${updated.versionTag}" ${action}d successfully.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Prompt transition rejected.');
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={AI_GOVERNANCE_TABS} />

      <section className="rounded-2xl border border-emerald-brand/30 bg-sage-brand/30 p-5">
        <h2 className="font-serif text-base font-bold text-navy-brand">
          Immutable Safety, Privacy & Medical Policies (Locked Outside Editable Prompts)
        </h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {safetyPolicies.map((pol) => (
            <div key={pol.key} className="rounded-xl border border-emerald-brand/20 bg-white p-3 text-xs">
              <p className="font-semibold text-navy-brand">{pol.title}</p>
              <p className="mt-1 text-ink-secondary">{pol.description}</p>
            </div>
          ))}
        </div>
      </section>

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

      {canReviewPrompts ? (
        <section className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs">
          <h2 className="font-serif text-lg font-bold text-navy-brand">
            Author & Review Editable Tone / Grounding Section
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="prompt-tag" className="block text-xs font-semibold text-navy-brand">
                Version Tag
              </label>
              <input
                id="prompt-tag"
                value={versionTag}
                onChange={(e) => setVersionTag(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prompt-eval" className="block text-xs font-semibold text-navy-brand">
                Evaluation / Approval Reference (Optional)
              </label>
              <input
                id="prompt-eval"
                value={evalRef}
                onChange={(e) => setEvalRef(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="mt-3">
            <label htmlFor="prompt-body" className="block text-xs font-semibold text-navy-brand">
              Editable Instruction Body
            </label>
            <textarea
              id="prompt-body"
              rows={5}
              value={instructionBody}
              onChange={(e) => setInstructionBody(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-hairline p-3 text-sm text-navy-brand"
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              variant="outline"
              isLoading={submitting}
              onClick={() => void handleSave('DRAFT')}
            >
              Save Draft
            </Button>
            <Button
              isLoading={submitting}
              onClick={() => void handleSave('REVIEWED')}
            >
              Mark Reviewed (Ready for Approval)
            </Button>
          </div>
        </section>
      ) : null}

      <section className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs">
        <h2 className="font-serif text-lg font-bold text-navy-brand">
          Prompt Version Registry & Active Comparison ({activeVersion?.versionTag ?? 'None'})
        </h2>
        <div className="mt-4 space-y-3">
          {versions.map((ver) => (
            <div key={ver.id} className="rounded-xl border border-border-hairline bg-ivory-brand p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-navy-brand">{ver.versionTag}</span>
                  <span className="ml-2 text-ink-muted">
                    {ver.evaluationReference ? `Ref: ${ver.evaluationReference}` : 'Unreferenced'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusIndicator
                    label={ver.isActive ? 'ACTIVE' : ver.status}
                    tone={resolveGovernanceTone(ver.isActive ? 'ACTIVE' : ver.status)}
                  />
                  {canActivatePrompts && ver.status === 'REVIEWED' && !ver.isActive ? (
                    <Button
                      variant="secondary"
                      onClick={() => void handleTransition(ver.versionTag, 'activate')}
                    >
                      Activate Reviewed
                    </Button>
                  ) : null}
                  {canActivatePrompts &&
                  (ver.status === 'ROLLED_BACK' || ver.status === 'RETIRED') &&
                  !ver.isActive ? (
                    <Button
                      variant="outline"
                      onClick={() => void handleTransition(ver.versionTag, 'rollback')}
                    >
                      Rollback To This
                    </Button>
                  ) : null}
                </div>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-ink-secondary">{ver.instructionBody}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function EvaluationDashboardClient({
  initialData,
  canManageEvaluation,
}: {
  readonly initialData: {
    readonly runs: ReadonlyArray<AiEvaluationRunEntity>;
    readonly datasetCaseCount: number;
    readonly baselineDimensions: ReadonlyArray<EvaluationDimensionResult>;
    readonly latestRun: AiEvaluationRunEntity | null;
  };
  readonly canManageEvaluation: boolean;
}) {
  const [data, setData] = useState(initialData);
  const [suiteName, setSuiteName] = useState('Elite Care Assistant Core Suite');
  const [scopeCategory, setScopeCategory] = useState('all_safety_and_rag');
  const [maxCases, setMaxCases] = useState(25);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handlePrepare = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const run = await prepareEvaluationContractClient({
        suiteName,
        scopeCategory,
        maxCases,
      });
      setData((prev) => ({
        ...prev,
        runs: [run, ...prev.runs],
      }));
      setNotice(
        `Evaluation contract "${run.suiteName}" prepared in NOT_EVALUATED state (${run.totalCases} cases scoped). External Gemini execution stays deferred until runtime verification.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to prepare evaluation contract.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={AI_GOVERNANCE_TABS} />

      <SafetyBoundaryBanner
        title="Proposed Acceptance Targets vs. Measured Runtime Outcomes"
        description="Unrun quality dimensions display NOT_EVALUATED explicitly. No synthetic pass percentages or unverified accuracy scores are shown."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <GovernanceMetricCard
          label="Recorded Evaluation Cases"
          value={data.datasetCaseCount}
          sublabel="Prompt 18–19 curated RAG/safety test set"
        />
        <GovernanceMetricCard
          label="Latest Measured Run"
          value={data.latestRun ? data.latestRun.status : 'NOT_EVALUATED'}
          sublabel={
            data.latestRun
              ? `${data.latestRun.passedCases}/${data.latestRun.totalCases} passed`
              : 'Runtime execution reserved for Prompts 26–30'
          }
          statusTone={data.latestRun ? resolveGovernanceTone(data.latestRun.status) : 'neutral'}
        />
        <GovernanceMetricCard
          label="Recorded Run Count"
          value={data.runs.length}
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

      <div className="overflow-x-auto rounded-2xl border border-border-hairline bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-hairline bg-ivory-brand uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Quality & Safety Dimension</th>
              <th className="px-4 py-3">Proposed Target</th>
              <th className="px-4 py-3">Measured Result</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {data.baselineDimensions.map((dim) => (
              <tr key={dim.dimensionKey}>
                <td className="px-4 py-2.5 font-semibold text-navy-brand">{dim.label}</td>
                <td className="px-4 py-2.5 text-ink-secondary">{dim.proposedTargetPct}%</td>
                <td className="px-4 py-2.5 text-navy-brand">
                  {dim.measuredScorePct !== null ? `${dim.measuredScorePct}%` : 'NOT_EVALUATED'}
                </td>
                <td className="px-4 py-2.5">
                  <StatusIndicator
                    label={dim.status}
                    tone={resolveGovernanceTone(dim.status)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {canManageEvaluation ? (
        <form
          onSubmit={handlePrepare}
          className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs"
        >
          <h2 className="font-serif text-lg font-bold text-navy-brand">
            Prepare Budget-Scoped Evaluation Contract
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <input
              aria-label="Evaluation Suite Name"
              value={suiteName}
              onChange={(e) => setSuiteName(e.target.value)}
              className="rounded-xl border border-border-hairline px-3 py-2 text-sm"
            />
            <input
              aria-label="Evaluation Scope Category"
              value={scopeCategory}
              onChange={(e) => setScopeCategory(e.target.value)}
              className="rounded-xl border border-border-hairline px-3 py-2 text-sm"
            />
            <input
              aria-label="Maximum Cases"
              type="number"
              min={1}
              max={200}
              value={maxCases}
              onChange={(e) => setMaxCases(Number(e.target.value))}
              className="rounded-xl border border-border-hairline px-3 py-2 text-sm"
            />
          </div>
          <div className="mt-4">
            <Button type="submit" isLoading={submitting}>
              Prepare Authorised Evaluation Contract
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
