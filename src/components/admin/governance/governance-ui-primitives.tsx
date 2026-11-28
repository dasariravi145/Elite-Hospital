'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, Lock, ShieldAlert } from 'lucide-react';
import type { OperationalDataState } from '@/domain/governance/types';
import { useLanguage } from '@/hooks/use-language';
import { cn } from '@/lib/cn';
import { StatusIndicator, type StatusTone } from '@/components/ui/badge';

export interface GovernanceSubNavTab {
  readonly href: string;
  readonly labelEn: string;
  readonly labelTe: string;
}

export const AI_GOVERNANCE_TABS: ReadonlyArray<GovernanceSubNavTab> = [
  { href: '/admin/ai', labelEn: 'AI Overview', labelTe: 'ఏఐ సమీక్ష' },
  { href: '/admin/ai/knowledge', labelEn: 'Knowledge Registry', labelTe: 'విజ్ఞాన నిధి' },
  { href: '/admin/ai/ingestion', labelEn: 'Ingestion & Index', labelTe: 'ఇంజెషన్ & ఇండెక్స్' },
  { href: '/admin/ai/evaluation', labelEn: 'Evaluations', labelTe: 'మూల్యాంకనాలు' },
  { href: '/admin/ai/feedback', labelEn: 'Feedback Triage', labelTe: 'అభిప్రాయాలు' },
  { href: '/admin/ai/prompts', labelEn: 'Prompt Versions', labelTe: 'ప్రాంప్ట్ వెర్షన్లు' },
  { href: '/admin/ai/settings', labelEn: 'Assistant Config', labelTe: 'అసిస్టెంట్ సెట్టింగ్‌లు' },
];

export const AUTOMATION_TABS: ReadonlyArray<GovernanceSubNavTab> = [
  { href: '/admin/automation', labelEn: 'Automation Overview', labelTe: 'ఆటోమేషన్ సమీక్ష' },
  { href: '/admin/automation/workflows', labelEn: 'n8n Workflows', labelTe: 'n8n వర్క్‌ఫ్లోలు' },
  { href: '/admin/automation/events', labelEn: 'Outbox Events', labelTe: 'అవుట్‌బాక్స్ ఈవెంట్లు' },
  { href: '/admin/automation/failures', labelEn: 'Failure Recovery', labelTe: 'వైఫల్య పరిష్కారం' },
];

export const COMMUNICATIONS_TABS: ReadonlyArray<GovernanceSubNavTab> = [
  { href: '/admin/communications', labelEn: 'Delivery Overview', labelTe: 'సందేశ సమీక్ష' },
  { href: '/admin/communications/templates', labelEn: 'Templates (EN/TE)', labelTe: 'టెంప్లేట్‌లు' },
  { href: '/admin/communications/reminders', labelEn: 'Reminders (IST)', labelTe: 'రిమైండర్లు' },
  { href: '/admin/communications/providers', labelEn: 'Providers & Readiness', labelTe: 'ప్రొవైడర్ స్థితి' },
];

export const OPERATIONS_TABS: ReadonlyArray<GovernanceSubNavTab> = [
  { href: '/admin/operations/costs', labelEn: 'FinOps & Budgets', labelTe: 'ఖర్చులు & బడ్జెట్‌లు' },
  { href: '/admin/operations/health', labelEn: 'System Health & Alerts', labelTe: 'సిస్టమ్ ఆరోగ్యం' },
];

export function GovernanceSubNav({
  tabs,
  label = 'Module navigation',
}: {
  readonly tabs: ReadonlyArray<GovernanceSubNavTab>;
  readonly label?: string;
}) {
  const pathname = usePathname();
  const { locale } = useLanguage();

  return (
    <nav
      aria-label={label}
      className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-border-hairline bg-white p-2 shadow-xs"
    >
      {tabs.map((tab) => {
        const active =
          pathname === tab.href ||
          (tab.href !== '/admin/ai' &&
            tab.href !== '/admin/automation' &&
            tab.href !== '/admin/communications' &&
            pathname.startsWith(`${tab.href}/`));
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              'rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
              active
                ? 'bg-emerald-brand text-white'
                : 'text-ink-secondary hover:bg-sage-brand/50 hover:text-navy-brand',
            )}
          >
            {locale === 'te' ? tab.labelTe : tab.labelEn}
          </Link>
        );
      })}
    </nav>
  );
}

export function resolveGovernanceTone(status: string): StatusTone {
  const normalized = status.toUpperCase();
  if (
    [
      'INGESTED',
      'COMPLETED',
      'DELIVERED',
      'OPERATIONAL',
      'ACTIVE',
      'APPROVED',
      'REVIEWED',
      'HEALTHY',
      'SENT',
      'PUBLISHED',
      'MEETS_TARGET',
      'TRIGGERED',
      'RESOLVED',
    ].includes(normalized)
  ) {
    return 'emerald';
  }
  if (
    [
      'PENDING',
      'PROCESSING',
      'SCHEDULED',
      'RETRY_SCHEDULED',
      'PROVIDER_ACCEPTED',
      'STALE',
      'WARNING',
      'ATTENTION_REQUIRED',
      'UNVERIFIED',
      'DELIVERY_UNKNOWN',
      'DRAFT',
      'READY',
      'CMS_CORRECTION_REQUESTED',
      'PENDING_TRIAGE',
    ].includes(normalized)
  ) {
    return 'gold';
  }
  if (
    [
      'FAILED',
      'CRITICAL',
      'DEAD_LETTER',
      'EXCLUDED',
      'BELOW_TARGET',
      'EXPIRED',
      'REJECTED',
    ].includes(normalized)
  ) {
    return 'emergency';
  }
  return 'neutral';
}

export function GovernanceMetricCard({
  label,
  value,
  sublabel,
  statusLabel,
  statusTone,
}: {
  readonly label: string;
  readonly value: string | number;
  readonly sublabel?: string;
  readonly statusLabel?: string;
  readonly statusTone?: StatusTone;
}) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-border-hairline bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          {label}
        </p>
        {statusLabel ? (
          <StatusIndicator label={statusLabel} tone={statusTone ?? 'neutral'} />
        ) : null}
      </div>
      <p className="mt-2 font-serif text-2xl font-bold text-navy-brand">{value}</p>
      {sublabel ? (
        <p className="mt-1 text-xs text-ink-secondary">{sublabel}</p>
      ) : null}
    </div>
  );
}

export function OperationalStateNotice({
  state,
  detail,
}: {
  readonly state: OperationalDataState;
  readonly detail?: string;
}) {
  if (state === 'available') return null;

  const config: Record<
    Exclude<OperationalDataState, 'available'>,
    { title: string; message: string; tone: string; icon: ReactNode }
  > = {
    zero_activity: {
      title: 'Zero Recorded Activity',
      message:
        'Database queries succeeded cleanly. No activity has been recorded in this selected reporting window.',
      tone: 'border-border-hairline bg-ivory-brand text-navy-brand',
      icon: <Info className="h-4 w-4 text-emerald-brand" aria-hidden="true" />,
    },
    feature_disabled: {
      title: 'Feature Currently Disabled',
      message:
        'This capability is safely disabled by hospital configuration flags until operational verification completes.',
      tone: 'border-gold-brand/40 bg-gold-brand/10 text-navy-brand',
      icon: <ShieldAlert className="h-4 w-4 text-gold-ink" aria-hidden="true" />,
    },
    provider_unconfigured: {
      title: 'External Provider Not Configured',
      message:
        'Required provider credentials or endpoints are not configured. No synthetic estimates are shown.',
      tone: 'border-gold-brand/40 bg-gold-brand/10 text-navy-brand',
      icon: <AlertTriangle className="h-4 w-4 text-gold-ink" aria-hidden="true" />,
    },
    data_unavailable: {
      title: 'Telemetry Temporarily Unavailable',
      message:
        'Operational metrics could not be loaded cleanly. Historical numbers are never fabricated.',
      tone: 'border-emergency-red/30 bg-emergency-soft text-emergency-red',
      icon: <AlertTriangle className="h-4 w-4 text-emergency-red" aria-hidden="true" />,
    },
    permission_restricted: {
      title: 'Permission Restricted',
      message:
        'Your current administrative role does not permit viewing this operational dataset.',
      tone: 'border-border-hairline bg-white text-ink-secondary',
      icon: <Lock className="h-4 w-4 text-ink-muted" aria-hidden="true" />,
    },
  };

  const item = config[state];

  return (
    <div
      role="status"
      className={cn(
        'mb-6 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm',
        item.tone,
      )}
    >
      <div className="mt-0.5 shrink-0">{item.icon}</div>
      <div>
        <p className="font-semibold">{item.title}</p>
        <p className="mt-0.5 text-xs opacity-90">{detail ?? item.message}</p>
      </div>
    </div>
  );
}

/**
 * Clean accessible bar chart paired with screen-reader semantic summary.
 * Reuses existing Tailwind + semantic HTML without extra chart dependencies.
 */
export function AccessibleProportionBars({
  title,
  items,
}: {
  readonly title: string;
  readonly items: ReadonlyArray<{
    readonly key: string;
    readonly label: string;
    readonly value: number;
    readonly formattedValue?: string;
  }>;
}) {
  const maxVal = Math.max(1, ...items.map((i) => i.value));

  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-border-hairline bg-white p-5 shadow-xs"
    >
      <h2 className="font-serif text-lg font-bold text-navy-brand">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">
          No recorded breakdown items available for this period.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map((item) => {
            const pct = Math.max(2, Math.round((item.value / maxVal) * 100));
            return (
              <div key={item.key}>
                <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
                  <span>{item.label}</span>
                  <span className="font-semibold text-navy-brand">
                    {item.formattedValue ?? item.value}
                  </span>
                </div>
                <div
                  className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-sage-brand/40"
                  role="progressbar"
                  aria-label={item.label}
                  aria-valuenow={item.value}
                  aria-valuemin={0}
                  aria-valuemax={maxVal}
                >
                  <div
                    className="h-full rounded-full bg-emerald-brand motion-safe:transition-all motion-reduce:transition-none"
                    style={{ width: `${item.value === 0 ? 0 : pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function SafetyBoundaryBanner({
  title,
  description,
}: {
  readonly title: string;
  readonly description: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-emerald-brand/25 bg-sage-brand/40 px-4 py-3 text-sm text-navy-brand">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-0.5 text-xs text-ink-secondary">{description}</p>
      </div>
    </div>
  );
}
