import type { AiPromptVersionEntity } from '@/domain/assistant/types';
import type {
  CommunicationTemplateEntity,
  RenderedTemplateMessage,
} from '@/domain/communications/types';
import type {
  AiEvaluationRunEntity,
  FeedbackResolutionCategory,
  FeedbackTriageTaskEntity,
  FeedbackTriageTaskStatus,
  HospitalAssistantSettingsEntity,
  HospitalBudgetSettingsEntity,
  ProviderConnectivityCheckEntity,
  ProviderHealthSummaryDTO,
  SystemHealthAlertEntity,
} from '@/domain/governance/types';
import type { KnowledgeIndexVersionEntity } from '@/domain/knowledge/types';
import { adminFetch } from './admin-client-contracts';

export async function saveAssistantSettingsClient(
  payload: Record<string, unknown>,
) {
  const res = await adminFetch<HospitalAssistantSettingsEntity>(
    '/api/v1/admin/ai/settings',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function savePromptDraftClient(payload: Record<string, unknown>) {
  const res = await adminFetch<AiPromptVersionEntity>('/api/v1/admin/ai/prompts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function activateOrRollbackPromptClient(
  versionTag: string,
  action: 'activate' | 'rollback',
) {
  const res = await adminFetch<AiPromptVersionEntity>('/api/v1/admin/ai/prompts', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ versionTag, action }),
  });
  return res.data;
}

export async function prepareEvaluationContractClient(payload: {
  suiteName: string;
  scopeCategory: string;
  maxCases: number;
}) {
  const res = await adminFetch<AiEvaluationRunEntity>(
    '/api/v1/admin/ai/evaluation',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function reviewFeedbackItemClient(payload: {
  feedbackId: string;
  resolutionCategory: FeedbackResolutionCategory;
  taskStatus: FeedbackTriageTaskStatus;
  affectedSourceId?: string | null;
  cmsCorrectionNote?: string | null;
}) {
  const res = await adminFetch<FeedbackTriageTaskEntity>(
    '/api/v1/admin/ai/feedback',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function scheduleSourceReindexClient(sourceId: string) {
  const res = await adminFetch<{
    scheduledJobCount: number;
    estimatedOperations: number;
    skippedReason: string | null;
  }>('/api/v1/admin/ai/knowledge/reindex', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sourceId, confirmedOperation: true }),
  });
  return res.data;
}

export async function retryEmbeddingJobClient(jobId: string) {
  const res = await adminFetch<unknown>('/api/v1/admin/ai/ingestion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobId }),
  });
  return res.data;
}

export async function activateOrRollbackIndexClient(
  versionTag: string,
  action: 'activate' | 'rollback',
) {
  const res = await adminFetch<KnowledgeIndexVersionEntity>(
    '/api/v1/admin/ai/ingestion',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ versionTag, action, confirmedOperation: true }),
    },
  );
  return res.data;
}

export async function retryOutboxEventClient(outboxId: string) {
  const res = await adminFetch<unknown>('/api/v1/admin/automation/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ outboxId }),
  });
  return res.data;
}

export async function retryNotificationClient(notificationRecordId: string) {
  const res = await adminFetch<unknown>('/api/v1/admin/communications/history', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notificationRecordId }),
  });
  return res.data;
}

export async function saveCommunicationTemplateDraftClient(
  payload: Record<string, unknown>,
) {
  const res = await adminFetch<CommunicationTemplateEntity>(
    '/api/v1/admin/communications/templates',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function approveOrRetireTemplateClient(
  templateId: string,
  approvalStatus: 'APPROVED' | 'DISABLED' | 'RETIRED',
) {
  const res = await adminFetch<CommunicationTemplateEntity>(
    '/api/v1/admin/communications/templates',
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ templateId, approvalStatus }),
    },
  );
  return res.data;
}

export async function previewTemplateClient(templateId: string) {
  const res = await adminFetch<{ preview: RenderedTemplateMessage }>(
    `/api/v1/admin/communications/templates?previewId=${encodeURIComponent(templateId)}`,
    { method: 'GET' },
  );
  return res.data.preview;
}

export async function updateReminderPolicyClient(payload: {
  expectedVersion: number;
  reminderEnabled: boolean;
  reminderLeadHours: number;
  secondReminderEnabled: boolean;
  secondReminderLeadHours: number;
}) {
  const res = await adminFetch<HospitalBudgetSettingsEntity>(
    '/api/v1/admin/communications/reminders',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function checkProviderReadinessClient(
  providerKey: ProviderHealthSummaryDTO['providerKey'],
) {
  const res = await adminFetch<ProviderConnectivityCheckEntity>(
    '/api/v1/admin/communications/providers',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ providerKey }),
    },
  );
  return res.data;
}

export async function updateCentralBudgetSettingsClient(
  payload: Record<string, unknown>,
) {
  const res = await adminFetch<HospitalBudgetSettingsEntity>(
    '/api/v1/admin/operations/costs',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );
  return res.data;
}

export async function acknowledgeHealthAlertClient(alertId: string) {
  const res = await adminFetch<SystemHealthAlertEntity>(
    '/api/v1/admin/operations/health',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ alertId }),
    },
  );
  return res.data;
}
