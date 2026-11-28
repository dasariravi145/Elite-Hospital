'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import type {
  CommunicationChannelType,
  CommunicationPurpose,
  CommunicationTemplateEntity,
  DeliveryAttemptEntity,
  DeliveryReceiptEntity,
  NotificationRecordAdminDTO,
  RenderedTemplateMessage,
  ScheduledAppointmentReminderEntity,
} from '@/domain/communications/types';
import type {
  HospitalBudgetSettingsEntity,
  ProviderHealthSummaryDTO,
} from '@/domain/governance/types';
import type { CommunicationsDashboardDTO } from '@/services/governance/communications-dashboard-admin-service';
import { adminFetch } from '@/lib/api/admin-client-contracts';
import {
  approveOrRetireTemplateClient,
  checkProviderReadinessClient,
  previewTemplateClient,
  retryNotificationClient,
  saveCommunicationTemplateDraftClient,
  updateReminderPolicyClient,
} from '@/lib/api/admin-governance-client';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AccessibleProportionBars,
  COMMUNICATIONS_TABS,
  GovernanceMetricCard,
  GovernanceSubNav,
  SafetyBoundaryBanner,
  resolveGovernanceTone,
} from './governance-ui-primitives';

export function CommunicationsDashboardAndHistoryClient({
  dashboard,
  initialHistory,
  initialTotal,
  canManageNotifications,
}: {
  readonly dashboard: CommunicationsDashboardDTO;
  readonly initialHistory: ReadonlyArray<NotificationRecordAdminDTO>;
  readonly initialTotal: number;
  readonly canManageNotifications: boolean;
}) {
  const [items, setItems] = useState(initialHistory);
  const [total, setTotal] = useState(initialTotal);
  const [channelFilter, setChannelFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const reload = async (
    nextOffset: number,
    nextChan = channelFilter,
    nextStatus = statusFilter,
  ) => {
    setErrorMsg(null);
    try {
      const qs = new URLSearchParams({ limit: '25', offset: String(nextOffset) });
      if (nextChan) qs.set('channel', nextChan);
      if (nextStatus) qs.set('status', nextStatus);
      const res = await adminFetch<{
        items: ReadonlyArray<NotificationRecordAdminDTO>;
        totalCount: number;
      }>(`/api/v1/admin/communications/history?${qs.toString()}`, { method: 'GET' });
      setItems(res.data.items);
      setTotal(res.data.totalCount);
      setOffset(nextOffset);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load notification history.');
    }
  };

  const handleRetry = async (id: string) => {
    setNotice(null);
    setErrorMsg(null);
    try {
      await retryNotificationClient(id);
      setNotice(`Retry requested for notification ${id.slice(0, 8)}.`);
      await reload(offset);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Retry rejected.');
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={COMMUNICATIONS_TABS} label="Communications Navigation" />

      <SafetyBoundaryBanner
        title="Provider Acceptance vs Verified Delivery — Contact Info Masked & Zero OTP Exposure"
        description="Messages accepted by provider APIs (PROVIDER_ACCEPTED) are shown separately from webhook-confirmed DELIVERED receipts. Patient phone numbers/emails stay masked and OTP secrets are never stored."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <GovernanceMetricCard
          label="Provider Accepted"
          value={dashboard.statusCounts.PROVIDER_ACCEPTED ?? 0}
          statusTone="gold"
        />
        <GovernanceMetricCard
          label="Confirmed Delivered"
          value={dashboard.statusCounts.DELIVERED ?? 0}
          statusTone="emerald"
        />
        <GovernanceMetricCard
          label="Failed / Retrying"
          value={
            (dashboard.statusCounts.FAILED ?? 0) +
            (dashboard.statusCounts.RETRY_SCHEDULED ?? 0)
          }
          statusTone="emergency"
        />
        <GovernanceMetricCard
          label="Delivery Unknown"
          value={dashboard.statusCounts.DELIVERY_UNKNOWN ?? 0}
          statusTone="gold"
        />
        <GovernanceMetricCard
          label="Suppressed / Cancelled"
          value={
            (dashboard.statusCounts.SUPPRESSED ?? 0) +
            (dashboard.statusCounts.CANCELLED ?? 0)
          }
          sublabel={`${dashboard.activeSuppressionCount} active destination suppression(s)`}
        />
      </div>

      <AccessibleProportionBars
        title="Delivered Notifications by Channel"
        items={dashboard.channelBreakdowns.map((b) => ({
          key: b.channel,
          label: `${b.channel.toUpperCase()} (${b.acceptedCount} accepted · ${b.deliveredCount} delivered · ${b.failedCount} failed)`,
          value: b.deliveredCount + b.acceptedCount,
        }))}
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

      <div className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-lg font-bold text-navy-brand">
            Sanitised Notification History ({total})
          </h2>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by channel"
              value={channelFilter}
              onChange={(e) => {
                setChannelFilter(e.target.value);
                void reload(0, e.target.value, statusFilter);
              }}
              className="rounded-xl border border-border-hairline px-3 py-1.5 text-xs"
            >
              <option value="">All Channels</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
              <option value="sms">SMS</option>
              <option value="internal_staff">Internal Staff</option>
            </select>
            <select
              aria-label="Filter by delivery status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                void reload(0, channelFilter, e.target.value);
              }}
              className="rounded-xl border border-border-hairline px-3 py-1.5 text-xs"
            >
              <option value="">All Lifecycle States</option>
              <option value="PROVIDER_ACCEPTED">PROVIDER_ACCEPTED</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="FAILED">FAILED</option>
              <option value="RETRY_SCHEDULED">RETRY_SCHEDULED</option>
              <option value="DELIVERY_UNKNOWN">DELIVERY_UNKNOWN</option>
              <option value="SUPPRESSED">SUPPRESSED</option>
            </select>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-hairline bg-ivory-brand uppercase text-ink-muted">
              <tr>
                <th className="px-3 py-2.5">Purpose / Event</th>
                <th className="px-3 py-2.5">Channel & Recipient</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Attempts / Cost</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-ink-muted">
                    No notifications recorded yet.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/admin/communications/${item.id}`}
                        className="font-semibold text-navy-brand underline decoration-emerald-brand/40 hover:text-emerald-brand"
                      >
                        {item.eventName}
                      </Link>
                      <p className="text-ink-muted">{item.purpose}</p>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold uppercase text-navy-brand">
                        {item.channel}
                      </span>{' '}
                      · <span className="font-mono">{item.recipientMasked}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusIndicator
                        label={item.lifecycleStatus}
                        tone={resolveGovernanceTone(item.lifecycleStatus)}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      {item.attemptCount}/{item.maxAttempts} · ₹{item.estimatedCostInr.toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-right space-x-2">
                      <Link
                        href={`/admin/communications/${item.id}`}
                        className="inline-block rounded-lg border border-border-hairline px-2 py-1 text-xs font-semibold text-navy-brand"
                      >
                        Detail
                      </Link>
                      {canManageNotifications && item.lifecycleStatus === 'FAILED' ? (
                        <Button variant="secondary" onClick={() => void handleRetry(item.id)}>
                          Retry
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function CommunicationDetailClient({
  detail,
}: {
  readonly detail: {
    readonly record: NotificationRecordAdminDTO;
    readonly attempts: ReadonlyArray<DeliveryAttemptEntity>;
    readonly receipts: ReadonlyArray<DeliveryReceiptEntity>;
  };
}) {
  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={COMMUNICATIONS_TABS} />

      <div className="grid gap-4 md:grid-cols-4">
        <GovernanceMetricCard
          label="Status"
          value={detail.record.lifecycleStatus}
          statusTone={resolveGovernanceTone(detail.record.lifecycleStatus)}
        />
        <GovernanceMetricCard
          label="Masked Destination"
          value={detail.record.recipientMasked}
          sublabel={`${detail.record.channel.toUpperCase()} (${detail.record.locale.toUpperCase()})`}
        />
        <GovernanceMetricCard
          label="Template Used"
          value={detail.record.templateKey ?? 'None'}
          sublabel={
            detail.record.templateVersion
              ? `Version v${detail.record.templateVersion}`
              : 'Blocked before render'
          }
        />
        <GovernanceMetricCard
          label="Estimated Cost"
          value={`₹${detail.record.estimatedCostInr.toFixed(4)}`}
          sublabel={`Attempts: ${detail.record.attemptCount}/${detail.record.maxAttempts}`}
        />
      </div>

      <section className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs">
        <h2 className="font-serif text-lg font-bold text-navy-brand">
          Sanitised Delivery Attempts ({detail.attempts.length})
        </h2>
        <div className="mt-3 space-y-2 text-xs">
          {detail.attempts.map((a) => (
            <div key={a.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-ivory-brand p-3">
              <span className="font-semibold text-navy-brand">
                Attempt #{a.attemptNumber} · {a.providerName}
              </span>
              <span className="text-ink-secondary">
                {a.outcomeStatus} · Error: {a.sanitizedErrorCode ?? 'none'} · HTTP:{' '}
                {a.httpStatusCode ?? 'n/a'}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs">
        <h2 className="font-serif text-lg font-bold text-navy-brand">
          Webhook Delivery Receipts ({detail.receipts.length})
        </h2>
        <div className="mt-3 space-y-2 text-xs">
          {detail.receipts.length === 0 ? (
            <p className="text-ink-muted">No provider webhook receipts recorded yet.</p>
          ) : (
            detail.receipts.map((r) => (
              <div key={r.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-ivory-brand p-3">
                <span className="font-semibold text-navy-brand">
                  {r.providerName} · {r.rawStatusLabel}
                </span>
                <span className="text-ink-secondary">
                  Status: {r.reportedStatus} · Applied: {r.appliedToRecord ? 'Yes' : `Ignored (${r.ignoredReason})`}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

export function CommunicationTemplatesClient({
  initialTemplates,
  canDraftTemplates,
  canApproveTemplates,
}: {
  readonly initialTemplates: ReadonlyArray<CommunicationTemplateEntity>;
  readonly canDraftTemplates: boolean;
  readonly canApproveTemplates: boolean;
}) {
  const [templates, setTemplates] = useState(initialTemplates);
  const [preview, setPreview] = useState<RenderedTemplateMessage | null>(null);
  const [templateKey, setTemplateKey] = useState('appt_confirmed');
  const [purpose, setPurpose] = useState<CommunicationPurpose>('appointment_confirmed');
  const [channel, setChannel] = useState<CommunicationChannelType>('email');
  const [locale, setLocale] = useState<'en' | 'te'>('en');
  const [version, setVersion] = useState(2);
  const [extName, setExtName] = useState('');
  const [dltId, setDltId] = useState('');
  const [subject, setSubject] = useState('Appointment Update ({{referenceCode}})');
  const [body, setBody] = useState(
    'Dear {{patientName}}, your appointment {{referenceCode}} is confirmed for {{confirmedDate}}.',
  );
  const [vars, setVars] = useState('patientName,referenceCode,confirmedDate');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSaveDraft = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);
    try {
      const saved = await saveCommunicationTemplateDraftClient({
        templateKey,
        purpose,
        channel,
        locale,
        version,
        externalTemplateName: extName.trim() || null,
        dltTemplateId: dltId.trim() || null,
        subjectTemplate: subject.trim() || null,
        bodyTemplate: body,
        allowedVariables: vars
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setTemplates((prev) => [
        saved,
        ...prev.filter((t) => t.id !== saved.id),
      ]);
      setNotice(`Template draft "${saved.templateKey}" v${saved.version} saved cleanly.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save template draft.');
    }
  };

  const handlePreview = async (id: string) => {
    setErrorMsg(null);
    try {
      const rendered = await previewTemplateClient(id);
      setPreview(rendered);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to render synthetic preview.');
    }
  };

  const handleApproveAction = async (
    id: string,
    status: 'APPROVED' | 'DISABLED' | 'RETIRED',
  ) => {
    setNotice(null);
    setErrorMsg(null);
    try {
      const updated = await approveOrRetireTemplateClient(id, status);
      setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setNotice(`Template "${updated.templateKey}" transitioned to ${updated.approvalStatus}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Approval transition rejected.');
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={COMMUNICATIONS_TABS} />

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

      {preview ? (
        <section className="rounded-2xl border border-gold-brand/40 bg-gold-brand/10 p-4 text-xs">
          <p className="font-semibold text-navy-brand">
            Synthetic Preview (Zero Real Dispatch): {preview.templateKey} ({preview.channel.toUpperCase()})
          </p>
          {preview.subject ? <p className="mt-1 font-semibold">Subject: {preview.subject}</p> : null}
          <p className="mt-2 whitespace-pre-wrap text-navy-brand">{preview.bodyText}</p>
        </section>
      ) : null}

      {canDraftTemplates ? (
        <form
          onSubmit={handleSaveDraft}
          className="space-y-4 rounded-2xl border border-border-hairline bg-white p-5 shadow-xs"
        >
          <h2 className="font-serif text-lg font-bold text-navy-brand">
            Draft Bilingual EN / TE Template Version
          </h2>
          <div className="grid gap-3 md:grid-cols-4">
            <input
              aria-label="Template Key"
              value={templateKey}
              onChange={(e) => setTemplateKey(e.target.value)}
              className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
              placeholder="snake_case_key"
            />
            <select
              aria-label="Purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value as CommunicationPurpose)}
              className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
            >
              <option value="appointment_request_received">appointment_request_received</option>
              <option value="appointment_confirmed">appointment_confirmed</option>
              <option value="appointment_reminder">appointment_reminder</option>
              <option value="appointment_reschedule_proposal">appointment_reschedule_proposal</option>
              <option value="appointment_rescheduled">appointment_rescheduled</option>
              <option value="appointment_cancelled_or_declined">appointment_cancelled_or_declined</option>
              <option value="enquiry_received">enquiry_received</option>
            </select>
            <select
              aria-label="Channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value as CommunicationChannelType)}
              className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
              <option value="sms">SMS</option>
              <option value="internal_staff">Internal Staff</option>
            </select>
            <select
              aria-label="Locale"
              value={locale}
              onChange={(e) => setLocale(e.target.value as 'en' | 'te')}
              className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
            >
              <option value="en">English (en)</option>
              <option value="te">Telugu (te)</option>
            </select>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <input
              aria-label="Version"
              type="number"
              min={1}
              value={version}
              onChange={(e) => setVersion(Number(e.target.value))}
              className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
            />
            <input
              aria-label="External WhatsApp Template Name"
              value={extName}
              onChange={(e) => setExtName(e.target.value)}
              placeholder="Meta template name (WhatsApp)"
              className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
            />
            <input
              aria-label="DLT Template ID"
              value={dltId}
              onChange={(e) => setDltId(e.target.value)}
              placeholder="DLT Template ID (SMS)"
              className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
            />
          </div>

          <input
            aria-label="Allowed Variables CSV"
            value={vars}
            onChange={(e) => setVars(e.target.value)}
            placeholder="Comma-separated allowedVariables"
            className="w-full rounded-xl border border-border-hairline px-3 py-2 text-xs"
          />
          <input
            aria-label="Subject Template"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Email subject template"
            className="w-full rounded-xl border border-border-hairline px-3 py-2 text-xs"
          />
          <textarea
            aria-label="Body Template"
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full rounded-xl border border-border-hairline p-2 text-xs"
          />
          <Button type="submit">Save Draft Template</Button>
        </form>
      ) : null}

      <div className="overflow-x-auto rounded-2xl border border-border-hairline bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-hairline bg-ivory-brand uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Template / Purpose</th>
              <th className="px-4 py-3">Channel & Locale</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Preview / Governance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {templates.map((tpl) => (
              <tr key={tpl.id}>
                <td className="px-4 py-3">
                  <span className="font-semibold text-navy-brand">
                    {tpl.templateKey} (v{tpl.version})
                  </span>
                  <p className="text-ink-muted">{tpl.purpose}</p>
                </td>
                <td className="px-4 py-3">
                  {tpl.channel.toUpperCase()} · {tpl.locale.toUpperCase()}
                </td>
                <td className="px-4 py-3">
                  <StatusIndicator
                    label={tpl.approvalStatus}
                    tone={resolveGovernanceTone(tpl.approvalStatus)}
                  />
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <Button variant="outline" onClick={() => void handlePreview(tpl.id)}>
                    Preview
                  </Button>
                  {canApproveTemplates && tpl.approvalStatus !== 'APPROVED' ? (
                    <Button
                      variant="secondary"
                      onClick={() => void handleApproveAction(tpl.id, 'APPROVED')}
                    >
                      Approve
                    </Button>
                  ) : null}
                  {canApproveTemplates && tpl.approvalStatus === 'APPROVED' ? (
                    <Button
                      variant="ghost"
                      onClick={() => void handleApproveAction(tpl.id, 'DISABLED')}
                    >
                      Disable
                    </Button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function RemindersManagementClient({
  initialSettings,
  jobs,
  canManageReminders,
}: {
  readonly initialSettings: HospitalBudgetSettingsEntity;
  readonly jobs: ReadonlyArray<ScheduledAppointmentReminderEntity>;
  readonly canManageReminders: boolean;
}) {
  const [settings, setSettings] = useState(initialSettings);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setErrorMsg(null);
    try {
      const updated = await updateReminderPolicyClient({
        expectedVersion: settings.version,
        reminderEnabled: settings.reminderEnabled,
        reminderLeadHours: settings.reminderLeadHours,
        secondReminderEnabled: settings.secondReminderEnabled,
        secondReminderLeadHours: settings.secondReminderLeadHours,
      });
      setSettings(updated);
      setNotice(`Reminder schedule policy saved cleanly (v${updated.version}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update reminder settings.');
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={COMMUNICATIONS_TABS} />

      <SafetyBoundaryBanner
        title="Asia/Kolkata (IST) Confirmation Reminders — Default 24h Prior, Optional 2h Disabled By Default"
        description="Scheduled reminder jobs always revalidate live appointment status, version, patient communication preferences, and INR budgets before dispatch."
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
        className="space-y-4 rounded-2xl border border-border-hairline bg-white p-5 shadow-xs"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex items-center gap-2 rounded-xl bg-ivory-brand p-3 text-xs font-semibold text-navy-brand">
            <input
              type="checkbox"
              disabled={!canManageReminders}
              checked={settings.reminderEnabled}
              onChange={(e) =>
                setSettings({ ...settings, reminderEnabled: e.target.checked })
              }
            />
            Primary Confirmation Reminder Enabled
          </label>
          <div>
            <label className="block text-xs font-semibold text-navy-brand">
              Primary Lead Time (Hours Before Consultation)
            </label>
            <input
              type="number"
              min={1}
              max={168}
              disabled={!canManageReminders}
              value={settings.reminderLeadHours}
              onChange={(e) =>
                setSettings({ ...settings, reminderLeadHours: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 rounded-xl bg-ivory-brand p-3 text-xs font-semibold text-navy-brand">
            <input
              type="checkbox"
              disabled={!canManageReminders}
              checked={settings.secondReminderEnabled}
              onChange={(e) =>
                setSettings({ ...settings, secondReminderEnabled: e.target.checked })
              }
            />
            Optional Second Same-Day Reminder Enabled
          </label>
          <div>
            <label className="block text-xs font-semibold text-navy-brand">
              Second Lead Time (Hours Before Consultation)
            </label>
            <input
              type="number"
              min={1}
              max={48}
              disabled={!canManageReminders}
              value={settings.secondReminderLeadHours}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  secondReminderLeadHours: Number(e.target.value),
                })
              }
              className="mt-1 w-full rounded-xl border border-border-hairline px-3 py-2 text-sm"
            />
          </div>
        </div>
        {canManageReminders ? <Button type="submit">Save Reminder Policy</Button> : null}
      </form>

      <div className="overflow-x-auto rounded-2xl border border-border-hairline bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-hairline bg-ivory-brand uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Reminder Kind</th>
              <th className="px-4 py-3">Scheduled (UTC / IST)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {jobs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-ink-muted">
                  No scheduled reminders recorded.
                </td>
              </tr>
            ) : (
              jobs.map((j) => (
                <tr key={j.id}>
                  <td className="px-4 py-2.5 font-semibold text-navy-brand">
                    {j.reminderKind} · appt:{j.appointmentId.slice(0, 8)} (rev {j.expectedAppointmentRevision})
                  </td>
                  <td className="px-4 py-2.5">{j.scheduledFor.toISOString()}</td>
                  <td className="px-4 py-2.5">
                    <StatusIndicator label={j.status} tone={resolveGovernanceTone(j.status)} />
                  </td>
                  <td className="px-4 py-2.5 text-ink-secondary">{j.cancelledReason ?? '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ProvidersHealthClient({
  initialProviders,
  canCheckReadiness,
}: {
  readonly initialProviders: ReadonlyArray<ProviderHealthSummaryDTO>;
  readonly canCheckReadiness: boolean;
}) {
  const [providers, setProviders] = useState(initialProviders);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCheck = async (providerKey: ProviderHealthSummaryDTO['providerKey']) => {
    setNotice(null);
    setErrorMsg(null);
    try {
      const check = await checkProviderReadinessClient(providerKey);
      setProviders((prev) =>
        prev.map((p) =>
          p.providerKey === providerKey
            ? {
                ...p,
                lastCheckStatus: check.lastCheckStatus,
                lastCheckedAtIso: check.checkedAt.toISOString(),
                sanitizedErrorCode: check.sanitizedErrorCode,
              }
            : p,
        ),
      );
      setNotice(`Recorded readiness validation contract for ${providerKey}: ${check.lastCheckStatus}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to record readiness check.');
    }
  };

  return (
    <div className="space-y-6">
      <GovernanceSubNav tabs={COMMUNICATIONS_TABS} />

      <SafetyBoundaryBanner
        title="Zero Secret Exposure & Honest Connectivity Reporting"
        description="API keys, signing secrets, and DB URIs are never transmitted to admin interfaces. Configured environment presence does not imply live network connectivity until runtime verification."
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

      <div className="grid gap-4 md:grid-cols-2">
        {providers.map((p) => (
          <div
            key={p.providerKey}
            className="flex flex-col justify-between rounded-2xl border border-border-hairline bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-serif text-base font-bold text-navy-brand">{p.displayName}</h2>
                <StatusIndicator
                  label={p.lastCheckStatus}
                  tone={resolveGovernanceTone(p.lastCheckStatus)}
                />
              </div>
              <p className="mt-1 text-xs text-ink-secondary">{p.capabilitySummary}</p>
              <p className="mt-2 text-xs text-ink-muted">
                Configured: <strong>{p.isConfigured ? 'Yes' : 'No'}</strong> · Feature Flag:{' '}
                <strong>{p.isEnabled ? 'Enabled' : 'Disabled'}</strong>
              </p>
              {p.sanitizedErrorCode ? (
                <p className="mt-1 text-xs text-gold-ink">Note: {p.sanitizedErrorCode}</p>
              ) : null}
            </div>
            {canCheckReadiness ? (
              <div className="mt-4">
                <Button variant="outline" onClick={() => void handleCheck(p.providerKey)}>
                  Validate Readiness Contract
                </Button>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
