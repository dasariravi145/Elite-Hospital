import Link from 'next/link';
import { DatabaseZap, ShieldAlert } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';

export function AdminDataUnavailableState({
  title,
  description,
  showLoginAction = true,
}: {
  readonly title: string;
  readonly description: string;
  readonly showLoginAction?: boolean;
}) {
  return (
    <div className="mx-auto max-w-reading rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial sm:p-8">
      <div className="flex items-start gap-3.5 border-b border-border-hairline pb-5">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-editorial bg-gold-brand/15 text-gold-ink">
          <DatabaseZap className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-caption font-semibold uppercase tracking-[0.08em] text-gold-ink">
            Elite Hospital · Service Status
          </p>
          <h1 className="mt-1 font-heading text-title-md font-semibold text-navy-brand">
            {title}
          </h1>
        </div>
      </div>

      <p className="mt-4 text-body text-ink-secondary">{description}</p>

      <div className="mt-5 flex items-start gap-2.5 rounded-editorial border border-border-hairline bg-ivory-elevated p-4 text-body-sm text-ink-secondary">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
        <p>
          PostgreSQL persistence is required for staff session validation, role permissions,
          and operational metrics. Reception telephone ({HOSPITAL_CONFIG.contact.primaryDisplay}) remains unaffected.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        {showLoginAction && (
          <Link
            href="/admin/login"
            className="inline-flex min-h-[44px] items-center rounded-editorial bg-emerald-brand px-5 py-2.5 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
          >
            Staff Sign-In
          </Link>
        )}
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded-editorial border border-border-hairline bg-clinical-white px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand"
        >
          Return to Public Website
        </Link>
      </div>
    </div>
  );
}
