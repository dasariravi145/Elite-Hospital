'use client';

import Link from 'next/link';
import {
  CalendarCheck2,
  ClipboardList,
  Clock,
  Lock,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { getPermittedScheduledRoadmapItems } from '@/config/admin-navigation';
import type {
  AdminDashboardSummaryDTO,
  AuthenticatedStaffContext,
  DashboardMetricAvailability,
} from '@/domain/admin/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import { StatusIndicator } from '@/components/ui/badge';

export interface AdminDashboardOverviewProps {
  readonly context: AuthenticatedStaffContext;
  readonly summary: AdminDashboardSummaryDTO;
}

function renderMetricValue(
  metric: DashboardMetricAvailability<number>,
  locale: 'en' | 'te',
) {
  if (metric.state === 'available') {
    return {
      primary: String(metric.value),
      note: locale === 'te' ? 'ప్రస్తుత డేటాబేస్ లెక్క' : 'Live authorised query',
      tone: 'emerald' as const,
    };
  }
  return {
    primary: '—',
    note: ADMIN_UI_COPY.dashboard.availabilityStates[metric.state][locale],
    tone: metric.state === 'unavailable' ? ('emergency' as const) : ('neutral' as const),
  };
}

/**
 * Unified role-aware dashboard reusing shared metric & governance panels.
 * Never fabricates zero metrics on query errors or displays PII in high-level stats.
 */
export function AdminDashboardOverview({
  context,
  summary,
}: AdminDashboardOverviewProps) {
  const { locale } = useLanguage();
  const isTe = locale === 'te';

  const perms = new Set(context.permissions);
  const scheduledModules = getPermittedScheduledRoadmapItems(context.permissions);

  const cards = [
    {
      key: 'awaiting',
      label: ADMIN_UI_COPY.dashboard.metrics.awaitingReview[locale],
      data: summary.metrics.awaitingReviewAppointments,
      priorityForRoles: ['RECEPTIONIST', 'HOSPITAL_ADMIN'],
    },
    {
      key: 'today',
      label: ADMIN_UI_COPY.dashboard.metrics.confirmedToday[locale],
      data: summary.metrics.confirmedAppointmentsToday,
      priorityForRoles: ['RECEPTIONIST', 'CONSULTANT', 'HOSPITAL_ADMIN'],
    },
    {
      key: 'reschedules',
      label: ADMIN_UI_COPY.dashboard.metrics.pendingReschedules[locale],
      data: summary.metrics.pendingRescheduleRequests,
      priorityForRoles: ['RECEPTIONIST', 'HOSPITAL_ADMIN'],
    },
    {
      key: 'cancellations',
      label: ADMIN_UI_COPY.dashboard.metrics.pendingCancellations[locale],
      data: summary.metrics.pendingCancellationRequests,
      priorityForRoles: ['RECEPTIONIST', 'HOSPITAL_ADMIN'],
    },
    {
      key: 'enquiries',
      label: ADMIN_UI_COPY.dashboard.metrics.openEnquiries[locale],
      data: summary.metrics.openEnquiries,
      priorityForRoles: ['RECEPTIONIST', 'HOSPITAL_ADMIN'],
    },
    {
      key: 'consultants',
      label: ADMIN_UI_COPY.dashboard.metrics.verifiedConsultants[locale],
      data: summary.metrics.activeVerifiedConsultants,
      priorityForRoles: ['HOSPITAL_ADMIN', 'CONTENT_MANAGER'],
    },
  ];

  // Role-aware sorting: surface metrics most relevant to user roles first
  const orderedCards = [...cards].sort((a, b) => {
    const aPrio = a.priorityForRoles.some((r) => context.roles.includes(r)) ? 0 : 1;
    const bPrio = b.priorityForRoles.some((r) => context.roles.includes(r)) ? 0 : 1;
    return aPrio - bPrio;
  });

  return (
    <div className="space-y-6">
      {/* Operational Context Bar */}
      <section
        aria-label="Hospital local clock and service readiness"
        className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white px-5 py-4 shadow-editorial"
      >
        <div className="flex flex-wrap items-center gap-3">
          <Clock className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
          <span className="text-body-sm font-semibold text-navy-brand">
            Hospital Local Date (IST · {summary.schedulingTimezone}):{' '}
            {summary.hospitalCurrentDateIso}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusIndicator
            label={
              summary.serviceAvailability.databaseConnected
                ? 'PostgreSQL Active'
                : 'Database Unavailable'
            }
            tone={summary.serviceAvailability.databaseConnected ? 'emerald' : 'emergency'}
          />
          <StatusIndicator
            label={
              summary.serviceAvailability.appointmentRequestsEnabled
                ? 'Public Booking Enabled'
                : 'Public Booking Paused'
            }
            tone={summary.serviceAvailability.appointmentRequestsEnabled ? 'emerald' : 'gold'}
          />
          <StatusIndicator
            label={
              context.session.mfaVerified
                ? 'MFA Verified (AAL2)'
                : 'Single-Factor (AAL1)'
            }
            tone={context.session.mfaVerified ? 'emerald' : 'neutral'}
          />
        </div>
      </section>

      {/* Genuine Operational Metrics Grid */}
      <section aria-labelledby="operational-metrics-heading" className="space-y-3">
        <h2
          id="operational-metrics-heading"
          className="font-heading text-title-sm font-semibold text-navy-brand"
        >
          {isTe ? 'అధీకృత ఆసుపత్రి గణాంకాలు' : 'Authorised Operational Snapshot'}
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {orderedCards.map((card) => {
            const view = renderMetricValue(card.data, locale);
            return (
              <div
                key={card.key}
                className="flex flex-col justify-between rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial"
              >
                <p className="text-body-sm font-medium text-ink-secondary">
                  {card.label}
                </p>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <span className="font-heading text-title-lg font-semibold text-navy-brand">
                    {view.primary}
                  </span>
                  <span className="text-caption text-ink-muted">{view.note}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Implemented Administrative Actions Grid (Role-Permitted Only) */}
      <section aria-labelledby="workspace-actions-heading" className="space-y-3">
        <h2
          id="workspace-actions-heading"
          className="font-heading text-title-sm font-semibold text-navy-brand"
        >
          {isTe ? 'ప్రస్తుతం అందుబాటులో ఉన్న మాడ్యూళ్లు' : 'Available Workspace Modules'}
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(perms.has('appointments.read') || perms.has('appointments.read_assigned')) && (
            <Link
              href="/admin/appointments"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <CalendarCheck2 className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'అపాయింట్మెంట్ కార్యకలాపాలు' : 'Appointments Directory'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Manage requests, assign consultants, confirm slots, and inspect consultation lifecycle status.
              </p>
            </Link>
          )}

          {(perms.has('appointments.read') ||
            perms.has('appointments.read_assigned') ||
            perms.has('appointments.check_in')) && (
            <Link
              href="/admin/appointments/queue"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <Clock className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'నేటి చెక్-ఇన్ క్యూ' : 'Today Check-In & OPD Queue'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Check in confirmed patients in IST, assign queue numbers, and mark consultations completed.
              </p>
            </Link>
          )}

          {perms.has('appointments.create') && (
            <Link
              href="/admin/appointments/new"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <ClipboardList className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'సహాయక బుకింగ్ నమోదు' : 'Record Assisted Booking'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Create telephone, walk-in, or reception-assisted consultation requests safely.
              </p>
            </Link>
          )}

          {perms.has('enquiries.read') && (
            <Link
              href="/admin/enquiries"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <ClipboardList className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'రోగుల విచారణలు' : 'Patient Enquiries Queue'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Triage non-medical enquiries, assign reception coordinators, and record response logs.
              </p>
            </Link>
          )}

          {perms.has('reports.read') && (
            <Link
              href="/admin/reports/appointments"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <ClipboardList className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'కార్యాచరణ నివేదికలు' : 'Appointment Reports'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Inspect aggregate IST request counts, confirmations, cancellations, and no-show breakdowns.
              </p>
            </Link>
          )}

          {perms.has('staff.read') && (
            <Link
              href="/admin/staff"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'సిబ్బంది నిర్వహణ' : 'Staff Directory & Onboarding'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Manage staff invitations, account status lifecycle, role assignments, and session security.
              </p>
            </Link>
          )}

          {perms.has('roles.read') && (
            <Link
              href="/admin/roles"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'పాత్రలు మరియు అనుమతులు' : 'Roles & Permission Matrix'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Inspect least-privilege operational role scopes and clinical/legal sign-off gates.
              </p>
            </Link>
          )}

          {perms.has('audit.read') && (
            <Link
              href="/admin/audit-logs"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <ClipboardList className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'ఆడిట్ లాగ్‌లు' : 'Operational Audit Trail'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Review filtered authentication, lifecycle, and access control audit records.
              </p>
            </Link>
          )}

          {(perms.has('consultants.read') || perms.has('consultants.read_own')) && (
            <Link
              href="/admin/consultants"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <Stethoscope className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'వైద్య నిపుణుల నిర్వహణ' : 'Consultant Governance'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Manage verified doctor dossiers, qualifications, registration checks, and public publication.
              </p>
            </Link>
          )}

          {perms.has('specialities.read') && (
            <Link
              href="/admin/specialities"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'వైద్య విభాగాలు' : 'Medical Specialities'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Configure 8 approved specialities, clinical content review gates, and appointment eligibility.
              </p>
            </Link>
          )}

          {(perms.has('schedules.read') || perms.has('schedules.request_leave')) && (
            <Link
              href="/admin/schedules"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <Clock className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'ఓపీడీ సమయాలు & సెలవులు' : 'OPD Schedules & Leaves'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Configure OPD schedules, slot capacity rules, leave requests, hospital closures, and conflicts.
              </p>
            </Link>
          )}

          {perms.has('settings.read') && (
            <Link
              href="/admin/settings"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <Stethoscope className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'ఆసుపత్రి సెట్టింగ్‌లు' : 'Hospital Settings Foundation'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Review approved Tirupati hospital identity, OPD window configuration, and service toggles.
              </p>
            </Link>
          )}

          {perms.has('content.read') && (
            <Link
              href="/admin/content"
              className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
            >
              <div className="flex items-center gap-2.5">
                <ClipboardList className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                  {isTe ? 'వెబ్‌సైట్ CMS & వాస్తవాలు' : 'Website CMS & Verified Facts'}
                </h3>
              </div>
              <p className="mt-2 text-body-sm text-ink-secondary">
                Manage website pages, treatments, facilities, announcements, media consent, health articles, FAQs, and legal versions.
              </p>
            </Link>
          )}

          <Link
            href="/admin/security"
            className="group rounded-panel border border-border-hairline bg-clinical-white p-5 transition-colors hover:border-emerald-brand"
          >
            <div className="flex items-center gap-2.5">
              <Lock className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
              <h3 className="font-heading text-body font-semibold text-navy-brand group-hover:text-emerald-brand">
                {isTe ? 'నా ఖాతా భద్రత & MFA' : 'My Account Security & MFA'}
              </h3>
            </div>
            <p className="mt-2 text-body-sm text-ink-secondary">
              Update your passphrase, manage TOTP authenticator enrolment, recovery codes, and active sessions.
            </p>
          </Link>
        </div>
      </section>

      {/* Role-Permitted Upcoming Modules (Transparent Readiness Status, Non-Operational Here) */}
      {scheduledModules.length > 0 && (
        <section className="rounded-panel border border-border-hairline bg-ivory-elevated p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-body font-semibold text-navy-brand">
              Scheduled Operational Modules Permitted for Your Role
            </h2>
            <StatusIndicator label="Subsequent Releases (Prompts 15–25)" tone="gold" />
          </div>
          <p className="mt-1.5 text-caption text-ink-secondary">
            These workflows are authorised for your operational role and will activate in upcoming platform releases:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {scheduledModules.map((mod) => (
              <span
                key={mod.key}
                className="inline-flex items-center gap-1.5 rounded-editorial border border-border-hairline bg-clinical-white px-3 py-1.5 text-caption font-medium text-ink-secondary"
              >
                <CalendarCheck2 className="h-3.5 w-3.5 text-gold-ink" aria-hidden="true" />
                <span>{mod.label[locale]}</span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Recent Sanitised Audit Activity for Permitted Security / Admin Roles */}
      {perms.has('audit.read') && (
        <section
          aria-labelledby="recent-audit-heading"
          className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial sm:p-6"
        >
          <div className="flex items-center justify-between border-b border-border-hairline pb-3">
            <h2
              id="recent-audit-heading"
              className="font-heading text-body font-semibold text-navy-brand"
            >
              Recent Authorised Audit Events
            </h2>
            <Link
              href="/admin/audit-logs"
              className="text-caption font-semibold text-emerald-brand hover:underline"
            >
              View Full Log
            </Link>
          </div>

          {summary.recentAuditActivity.length === 0 ? (
            <p className="pt-4 text-body-sm text-ink-muted">
              No sanitised audit events recorded yet.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border-hairline text-body-sm">
              {summary.recentAuditActivity.map((evt) => (
                <li
                  key={evt.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div>
                    <span className="font-mono text-caption font-semibold text-navy-brand">
                      {evt.action}
                    </span>{' '}
                    <span className="text-caption text-ink-muted">
                      · {evt.resourceType}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-caption text-ink-muted">
                    <StatusIndicator
                      label={evt.outcome}
                      tone={evt.outcome === 'success' ? 'emerald' : 'emergency'}
                    />
                    <span>{new Date(evt.createdAtIso).toLocaleString()}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
