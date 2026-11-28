'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { MessageSquare, PhoneCall, UserCheck } from 'lucide-react';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import {
  ENQUIRY_CATEGORY_LABELS,
  ENQUIRY_CHANNEL_LABELS,
  ENQUIRY_DELIVERY_LABELS,
} from '@/domain/appointments/reception-rules';
import {
  ENQUIRY_RESPONSE_CHANNELS,
  type AdminEnquiryDetailDTO,
  type EnquiryResponseChannel,
  type EnquiryStatusCode,
} from '@/domain/appointments/types';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import {
  patchAdminEnquiryAction,
  recordAdminEnquiryResponseApi,
} from '@/lib/api/admin-reception-contracts';
import { AdminConfirmDialog } from '@/components/admin/admin-confirm-dialog';
import { Button } from '@/components/ui/button';
import { StatusIndicator } from '@/components/ui/badge';
import {
  EnquiryStatusBadge,
  formatIstTimestamp,
} from '@/components/admin/appointments/appointment-status-badge';

export function EnquiryDetailWorkspace({
  caller,
  initialEnquiry,
  assignableStaff,
}: {
  readonly caller: AuthenticatedStaffContext;
  readonly initialEnquiry: AdminEnquiryDetailDTO;
  readonly assignableStaff: ReadonlyArray<{
    readonly id: string;
    readonly fullName: string;
    readonly roleCodes: ReadonlyArray<string>;
  }>;
}) {
  const { locale } = useLanguage();
  const perms = new Set(caller.permissions);

  const [enquiry, setEnquiry] = useState(initialEnquiry);
  const [assigneeId, setAssigneeId] = useState(
    initialEnquiry.assignedStaffId ?? '',
  );
  const [channel, setChannel] =
    useState<EnquiryResponseChannel>('phone_call');
  const [summary, setSummary] = useState('');
  const [markResponded, setMarkResponded] = useState(true);
  const [queueOutboxReply, setQueueOutboxReply] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    readonly tone: 'emerald' | 'emergency';
    readonly text: string;
  } | null>(null);
  const [confirmDanger, setConfirmDanger] = useState<
    null | 'CLOSED' | 'SPAM'
  >(null);

  const isTerminal = enquiry.status === 'CLOSED' || enquiry.status === 'SPAM';

  const runAction = async (
    fn: () => Promise<AdminEnquiryDetailDTO>,
    msg: string,
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const updated = await fn();
      setEnquiry(updated);
      setAssigneeId(updated.assignedStaffId ?? '');
      setFeedback({ tone: 'emerald', text: msg });
    } catch (err) {
      setFeedback({
        tone: 'emergency',
        text: mapAdminApiError(err, locale).message,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRecordResponse = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void runAction(async () => {
      const updated = await recordAdminEnquiryResponseApi(enquiry.id, {
        expectedVersion: enquiry.version,
        responseChannel: channel,
        responseSummary: summary.trim(),
        markResponded,
        queueOutboxReply,
      });
      setSummary('');
      return updated;
    }, 'Enquiry response recorded accurately.');
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role={feedback.tone === 'emergency' ? 'alert' : 'status'}
          className={
            feedback.tone === 'emerald'
              ? 'rounded-editorial border border-emerald-brand/30 bg-emerald-brand/10 p-4 text-body-sm font-medium text-navy-brand'
              : 'rounded-editorial border border-emergency-red/30 bg-emergency-soft p-4 text-body-sm font-medium text-navy-brand'
          }
        >
          {feedback.text}
        </div>
      )}

      {/* Enquiry Header Dossier */}
      <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-title-sm font-semibold text-navy-brand">
                {enquiry.referenceCode}
              </span>
              <EnquiryStatusBadge status={enquiry.status} />
              <StatusIndicator
                label={
                  ENQUIRY_CATEGORY_LABELS[enquiry.category]?.[locale] ??
                  enquiry.category
                }
                tone="neutral"
              />
            </div>
            <p className="mt-1 text-caption text-ink-muted">
              Received {formatIstTimestamp(enquiry.createdAtIso)} · Assigned:{' '}
              {enquiry.assignedStaffName ?? 'Unassigned'}
            </p>
          </div>

          <Link
            href="/admin/enquiries"
            className="inline-flex min-h-[38px] items-center rounded-editorial border border-border-hairline px-3 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
          >
            Back to Enquiries Directory
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-4">
            <p className="text-caption font-semibold uppercase tracking-wide text-ink-muted">
              Enquirer Contact Details
            </p>
            <p className="mt-2 font-heading text-body font-semibold text-navy-brand">
              {enquiry.contactName}
            </p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-body-sm text-navy-brand">
              <PhoneCall className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
              <span>{enquiry.phoneE164}</span>
            </p>
            {enquiry.email && (
              <p className="text-caption text-ink-secondary">{enquiry.email}</p>
            )}
            <p className="mt-1 text-caption text-ink-muted">
              Preferred language: {enquiry.preferredLanguage.toUpperCase()}
            </p>
          </div>

          <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-4">
            <p className="text-caption font-semibold uppercase tracking-wide text-ink-muted">
              Limited Non-Medical Enquiry Summary
            </p>
            <p className="mt-2 text-body-sm text-ink-primary">
              {enquiry.messageBody || 'No free-text message included.'}
            </p>
          </div>
        </div>
      </section>

      {/* Assignment & Status Transition Actions */}
      {!isTerminal && (
        <section className="flex flex-wrap items-end justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
          {perms.has('enquiries.assign') && (
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="block text-caption font-semibold text-navy-brand">
                  Assign Responsible Staff
                </label>
                <select
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className="mt-1 min-h-[40px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
                >
                  <option value="">Unassigned</option>
                  {assignableStaff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.roleCodes.join(', ')})
                    </option>
                  ))}
                </select>
              </div>
              <Button
                type="button"
                variant="outline"
                size="md"
                isLoading={busy}
                onClick={() =>
                  void runAction(
                    () =>
                      patchAdminEnquiryAction(enquiry.id, {
                        action: 'assign',
                        expectedVersion: enquiry.version,
                        assigneeStaffId: assigneeId || null,
                      }),
                    'Enquiry assignment updated.',
                  )
                }
              >
                <UserCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Save Assignment
              </Button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {enquiry.status === 'RECEIVED' && perms.has('enquiries.respond') && (
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={busy}
                onClick={() =>
                  void runAction(
                    () =>
                      patchAdminEnquiryAction(enquiry.id, {
                        action: 'transition_status',
                        expectedVersion: enquiry.version,
                        nextStatus: 'UNDER_REVIEW',
                      }),
                    'Enquiry moved to In Progress.',
                  )
                }
              >
                Move to In Progress
              </Button>
            )}

            {perms.has('enquiries.close') && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  disabled={busy}
                  onClick={() => setConfirmDanger('SPAM')}
                >
                  Mark Spam
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  disabled={busy}
                  onClick={() => setConfirmDanger('CLOSED')}
                >
                  Mark Resolved / Closed
                </Button>
              </>
            )}
          </div>
        </section>
      )}

      {/* Record Staff Response Log (Honest Delivery Status Tracking) */}
      {!isTerminal && perms.has('enquiries.respond') && (
        <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial sm:p-6">
          <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
            <MessageSquare className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
            <h2 className="font-heading text-body font-semibold text-navy-brand">
              Record Staff Follow-Up & Response
            </h2>
          </div>

          <form onSubmit={handleRecordResponse} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-caption font-semibold text-navy-brand">
                  Follow-Up Channel
                </label>
                <select
                  value={channel}
                  onChange={(e) =>
                    setChannel(e.target.value as EnquiryResponseChannel)
                  }
                  className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
                >
                  {ENQUIRY_RESPONSE_CHANNELS.map((c) => (
                    <option key={c} value={c}>
                      {ENQUIRY_CHANNEL_LABELS[c][locale]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col justify-end gap-2">
                <label className="inline-flex items-center gap-2 text-body-sm text-navy-brand">
                  <input
                    type="checkbox"
                    checked={markResponded}
                    onChange={(e) => setMarkResponded(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <span>Update enquiry status to RESPONDED</span>
                </label>
                {(channel === 'sms' || channel === 'email' || channel === 'whatsapp') && (
                  <label className="inline-flex items-center gap-2 text-caption text-ink-secondary">
                    <input
                      type="checkbox"
                      checked={queueOutboxReply}
                      onChange={(e) => setQueueOutboxReply(e.target.checked)}
                      className="h-4 w-4"
                    />
                    <span>Enqueue delivery record in notification outbox (never falsely marked delivered)</span>
                  </label>
                )}
              </div>
            </div>

            <div>
              <label className="block text-caption font-semibold text-navy-brand">
                Non-Clinical Response Summary (Max 400 chars) *
              </label>
              <textarea
                required
                maxLength={400}
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="e.g., Called enquirer regarding OPD visiting timings and insurance desk desk hours."
                className="mt-1 w-full rounded-editorial border border-border-hairline bg-ivory-elevated p-3 text-body-sm"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" size="md" isLoading={busy}>
                Record Response Log
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Response & History Lists */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
          <h2 className="font-heading text-body font-semibold text-navy-brand">
            Logged Responses ({enquiry.responses.length})
          </h2>
          {enquiry.responses.length === 0 ? (
            <p className="mt-3 text-caption text-ink-muted">
              No responses logged yet.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {enquiry.responses.map((r) => (
                <li
                  key={r.id}
                  className="rounded-editorial border border-border-hairline bg-ivory-elevated p-3 text-body-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
                    <span className="font-semibold text-navy-brand">
                      {ENQUIRY_CHANNEL_LABELS[r.responseChannel]?.[locale] ??
                        r.responseChannel}
                    </span>
                    <StatusIndicator
                      label={
                        ENQUIRY_DELIVERY_LABELS[r.deliveryStatus]?.[locale] ??
                        r.deliveryStatus
                      }
                      tone={r.deliveryStatus === 'QUEUED' ? 'gold' : 'emerald'}
                    />
                  </div>
                  <p className="mt-1 text-ink-primary">{r.responseSummary}</p>
                  <p className="mt-1 text-[0.72rem] text-ink-muted">
                    {r.recordedByStaffName ?? 'Staff'} · {formatIstTimestamp(r.createdAtIso)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
          <h2 className="font-heading text-body font-semibold text-navy-brand">
            Enquiry Status History
          </h2>
          <ul className="mt-3 divide-y divide-border-hairline text-body-sm">
            {enquiry.statusHistory.map((h) => (
              <li key={h.id} className="py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-navy-brand">
                    {h.previousStatus ? `${h.previousStatus} → ` : ''}
                    {h.newStatus}
                  </span>
                  <span className="text-caption text-ink-muted">
                    {formatIstTimestamp(h.createdAtIso)}
                  </span>
                </div>
                <p className="text-caption text-ink-muted">
                  Actor: {h.actorType}
                  {h.reasonCode ? ` · ${h.reasonCode}` : ''}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <AdminConfirmDialog
        open={confirmDanger !== null}
        onClose={() => setConfirmDanger(null)}
        tone={confirmDanger === 'SPAM' ? 'emergency' : 'primary'}
        isSubmitting={busy}
        title={
          confirmDanger === 'SPAM'
            ? 'Mark Enquiry as Unsolicited / Spam?'
            : 'Resolve and Close Enquiry?'
        }
        description={
          confirmDanger === 'SPAM'
            ? 'Closing as SPAM marks the enquiry terminal and logs an immutable audit event.'
            : 'Closing transitions this enquiry to CLOSED terminal status cleanly.'
        }
        confirmLabel={confirmDanger === 'SPAM' ? 'Mark as Spam' : 'Close Enquiry'}
        onConfirm={() => {
          const target: EnquiryStatusCode | null = confirmDanger;
          setConfirmDanger(null);
          if (target) {
            void runAction(
              () =>
                patchAdminEnquiryAction(enquiry.id, {
                  action: 'transition_status',
                  expectedVersion: enquiry.version,
                  nextStatus: target,
                }),
              `Enquiry marked as ${target}.`,
            );
          }
        }}
      />
    </div>
  );
}
