'use client';

import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import type { ContentLifecycleStatus } from '@/domain/admin/cms-types';
import type { AdminPermissionCode } from '@/domain/admin/rbac';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type { VerificationStatus } from '@/types/hospital';

export function hasCmsPermission(
  context: AuthenticatedStaffContext,
  permission: AdminPermissionCode,
): boolean {
  return context.permissions.includes(permission);
}

export function CmsLifecycleBadge({
  status,
}: {
  readonly status: ContentLifecycleStatus;
}) {
  const palette: Record<ContentLifecycleStatus, string> = {
    PUBLISHED: 'border-emerald-brand/30 bg-emerald-brand/10 text-emerald-brand',
    APPROVED: 'border-emerald-brand/30 bg-sage-brand/40 text-emerald-deep',
    SCHEDULED: 'border-navy-brand/25 bg-navy-brand/10 text-navy-brand',
    PENDING_REVIEW: 'border-gold-brand/40 bg-gold-brand/15 text-gold-ink',
    CHANGES_REQUESTED: 'border-red-300 bg-red-50 text-red-800',
    DRAFT: 'border-border-hairline bg-ivory-brand text-ink-secondary',
    UNPUBLISHED: 'border-border-hairline bg-ivory-elevated text-ink-muted',
    ARCHIVED: 'border-border-hairline bg-stone-100 text-ink-muted',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill border px-2.5 py-0.5 text-[0.72rem] font-semibold uppercase tracking-wide ${palette[status]}`}
    >
      {status === 'PUBLISHED' ? (
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
      ) : status === 'PENDING_REVIEW' || status === 'SCHEDULED' ? (
        <Clock className="h-3 w-3" aria-hidden="true" />
      ) : status === 'CHANGES_REQUESTED' ? (
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
      ) : (
        <FileText className="h-3 w-3" aria-hidden="true" />
      )}
      <span>{status.replace(/_/g, ' ')}</span>
    </span>
  );
}

export function CmsVerificationBadge({
  status,
}: {
  readonly status: VerificationStatus;
}) {
  const style =
    status === 'verified'
      ? 'border-emerald-brand/30 bg-emerald-brand/10 text-emerald-brand'
      : status === 'pending_review'
        ? 'border-gold-brand/40 bg-gold-brand/15 text-gold-ink'
        : 'border-border-hairline bg-ivory-brand text-ink-secondary';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill border px-2.5 py-0.5 text-[0.72rem] font-semibold uppercase tracking-wide ${style}`}
    >
      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
      <span>{status.replace(/_/g, ' ')}</span>
    </span>
  );
}

export function CmsSubnavigationBar({
  activeHref,
}: {
  readonly activeHref: string;
}) {
  const links = [
    { href: '/admin/content', label: 'CMS Overview' },
    { href: '/admin/content/pages', label: 'Pages' },
    { href: '/admin/content/approvals', label: 'Approvals & Facts' },
    { href: '/admin/content/treatments', label: 'Treatments' },
    { href: '/admin/content/facilities', label: 'Facilities' },
    { href: '/admin/content/announcements', label: 'Notices' },
    { href: '/admin/content/faqs', label: 'FAQs' },
    { href: '/admin/content/seo', label: 'SEO & Knowledge' },
    { href: '/admin/content/translations', label: 'Translations' },
    { href: '/admin/content/revisions', label: 'Revisions' },
    { href: '/admin/media', label: 'Media Library' },
    { href: '/admin/gallery', label: 'Gallery' },
    { href: '/admin/health-library', label: 'Health Library' },
    { href: '/admin/reviews', label: 'Reviews' },
    { href: '/admin/careers', label: 'Careers' },
    { href: '/admin/legal', label: 'Legal Versions' },
  ];

  return (
    <nav
      aria-label="CMS sections"
      className="flex flex-wrap gap-1.5 rounded-panel border border-border-hairline bg-clinical-white p-2.5"
    >
      {links.map((item) => {
        const active =
          activeHref === item.href ||
          (item.href !== '/admin/content' && activeHref.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-editorial px-3 py-1.5 text-caption font-semibold transition-colors ${
              active
                ? 'bg-emerald-brand text-clinical-white'
                : 'text-navy-brand hover:bg-ivory-brand hover:text-emerald-brand'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function CmsPermissionRestrictedNotice({
  message,
}: {
  readonly message: string;
}) {
  return (
    <div
      role="note"
      className="flex items-start gap-2.5 rounded-editorial border border-border-hairline bg-ivory-elevated p-3 text-caption text-ink-secondary"
    >
      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
