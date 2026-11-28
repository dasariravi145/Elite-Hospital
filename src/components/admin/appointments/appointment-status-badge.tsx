'use client';

import type {
  AppointmentLifecycleStatus,
  AppointmentQueueStatus,
  EnquiryStatusCode,
} from '@/domain/appointments/types';
import type { Locale } from '@/types/i18n';
import { StatusIndicator } from '@/components/ui/badge';

const STATUS_LABELS: Record<
  AppointmentLifecycleStatus,
  { readonly en: string; readonly te: string; readonly tone: 'emerald' | 'gold' | 'emergency' | 'neutral' }
> = {
  REQUESTED: { en: 'Requested', te: 'కొత్త అభ్యర్థన', tone: 'gold' },
  UNDER_REVIEW: { en: 'Under Review', te: 'సమీక్షలో', tone: 'gold' },
  RESCHEDULE_PROPOSED: {
    en: 'Reschedule Proposed',
    te: 'సమయ మార్పు ప్రతిపాదన',
    tone: 'gold',
  },
  CONFIRMED: { en: 'Confirmed', te: 'నిర్ధారించబడింది', tone: 'emerald' },
  CHECKED_IN: { en: 'Checked In', te: 'చెక్-ఇన్ అయింది', tone: 'emerald' },
  COMPLETED: { en: 'Completed', te: 'పూర్తయింది', tone: 'neutral' },
  CANCELLED: { en: 'Cancelled', te: 'రద్దు చేయబడింది', tone: 'emergency' },
  DECLINED: { en: 'Declined', te: 'తిరస్కరించబడింది', tone: 'emergency' },
  NO_SHOW: { en: 'No-Show', te: 'హాజరు కాలేదు', tone: 'emergency' },
  EXPIRED: { en: 'Expired', te: 'కాలపరిమితి ముగిసింది', tone: 'neutral' },
};

const QUEUE_STATUS_META: Record<
  AppointmentQueueStatus,
  { readonly label: string; readonly tone: 'emerald' | 'gold' | 'neutral' | 'emergency' }
> = {
  CHECKED_IN: { label: 'Waiting in OPD', tone: 'gold' },
  CALLED: { label: 'Called to Cabin', tone: 'emerald' },
  COMPLETED: { label: 'Completed', tone: 'neutral' },
  CANCELLED: { label: 'Cancelled', tone: 'emergency' },
};

const ENQUIRY_STATUS_META: Record<
  EnquiryStatusCode,
  { readonly label: string; readonly tone: 'emerald' | 'gold' | 'neutral' | 'emergency' }
> = {
  RECEIVED: { label: 'New', tone: 'gold' },
  UNDER_REVIEW: { label: 'In Progress', tone: 'gold' },
  RESPONDED: { label: 'Responded', tone: 'emerald' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
  SPAM: { label: 'Spam', tone: 'emergency' },
};

export function AppointmentStatusBadge({
  status,
  locale = 'en',
}: {
  readonly status: AppointmentLifecycleStatus;
  readonly locale?: Locale;
}) {
  const cfg = STATUS_LABELS[status];
  return <StatusIndicator label={cfg[locale]} tone={cfg.tone} />;
}

export function QueueStatusBadge({ status }: { readonly status: AppointmentQueueStatus }) {
  const cfg = QUEUE_STATUS_META[status];
  return <StatusIndicator label={cfg.label} tone={cfg.tone} />;
}

export function EnquiryStatusBadge({ status }: { readonly status: EnquiryStatusCode }) {
  const cfg = ENQUIRY_STATUS_META[status];
  return <StatusIndicator label={cfg.label} tone={cfg.tone} />;
}

export function formatIstTimestamp(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}
