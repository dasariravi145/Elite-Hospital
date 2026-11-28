'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { SYSTEM_ROLE_DEFINITIONS } from '@/domain/admin/rbac';
import type {
  AuthenticatedStaffContext,
  SanitizedStaffSessionSummaryDTO,
  StaffAccountStatus,
  StaffDirectoryItemDTO,
} from '@/domain/admin/types';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import {
  assignAdminStaffRoles,
  issueAdminInternalResetToken,
  revokeAdminSessions,
  revokeTargetStaffMfa,
  transitionAdminStaffStatus,
} from '@/lib/api/admin-client-contracts';
import { AdminConfirmDialog } from '@/components/admin/admin-confirm-dialog';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface StaffDetailWorkspaceProps {
  readonly caller: AuthenticatedStaffContext;
  readonly initialDetail: {
    readonly account: StaffDirectoryItemDTO;
    readonly effectivePermissions: ReadonlyArray<string>;
    readonly latestInvitation: {
      readonly id: string;
      readonly deliveryChannel: string;
      readonly deliveryState: string;
      readonly intendedRoleCode: string;
      readonly expiresAtIso: string;
      readonly acceptedAtIso: string | null;
      readonly revokedAtIso: string | null;
    } | null;
    readonly activeSessions: ReadonlyArray<SanitizedStaffSessionSummaryDTO>;
    readonly recentAuditEvents: ReadonlyArray<{
      readonly id: string;
      readonly action: string;
      readonly outcome: 'success' | 'denied' | 'error';
      readonly correlationId: string;
      readonly createdAtIso: string;
    }>;
  };
}

export function StaffDetailWorkspace({
  caller,
  initialDetail,
}: StaffDetailWorkspaceProps) {
  const { locale } = useLanguage();
  const router = useRouter();
  const [account, setAccount] = useState(initialDetail.account);
  const [sessions, setSessions] = useState(initialDetail.activeSessions);
  const [selectedRoleCode, setSelectedRoleCode] = useState(
    initialDetail.account.roles[0] ?? 'RECEPTIONIST',
  );
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{
    readonly tone: 'success' | 'error';
    readonly message: string;
  } | null>(null);
  const [resetHandoffPath, setResetHandoffPath] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<{
    readonly type:
      | 'status'
      | 'roles'
      | 'revoke_all_sessions'
      | 'revoke_mfa'
      | 'issue_reset';
    readonly nextStatus?: StaffAccountStatus;
    readonly title: string;
    readonly description: string;
    readonly confirmLabel: string;
    readonly tone: 'primary' | 'emergency';
  } | null>(null);

  const isSelf = caller.staff.id === account.id;
  const canSuspend = caller.permissions.includes('staff.suspend') && !isSelf;
  const canReactivate = caller.permissions.includes('staff.reactivate') && !isSelf;
  const canAssignRoles = caller.permissions.includes('roles.assign') && !isSelf;
  const canRevokeSessions =
    caller.permissions.includes('staff.sessions.revoke') && !isSelf;
  const canIssueReset = caller.permissions.includes('staff.update') && !isSelf;

  const executeConfirmedAction = async () => {
    if (!confirmState) return;
    setBusy(true);
    setBanner(null);

    try {
      if (confirmState.type === 'status' && confirmState.nextStatus) {
        const updated = await transitionAdminStaffStatus(account.id, {
          nextStatus: confirmState.nextStatus,
          expectedVersion: account.version,
        });
        setAccount(updated);
        if (updated.accountStatus !== 'ACTIVE') setSessions([]);
        setBanner({
          tone: 'success',
          message: `Account state updated cleanly to ${updated.accountStatus}.`,
        });
      } else if (confirmState.type === 'roles') {
        const updated = await assignAdminStaffRoles(account.id, {
          roleCodes: [selectedRoleCode],
          expectedVersion: account.version,
        });
        setAccount(updated);
        setSessions([]);
        setBanner({
          tone: 'success',
          message: `Assigned role updated to ${updated.roles.join(', ')} and prior sessions revoked for clean revalidation.`,
        });
      } else if (confirmState.type === 'revoke_all_sessions') {
        const res = await revokeAdminSessions({
          scope: 'all_for_staff',
          targetStaffId: account.id,
        });
        setSessions([]);
        setBanner({
          tone: 'success',
          message: `Revoked ${res.revokedCount} active session(s) immediately.`,
        });
      } else if (confirmState.type === 'revoke_mfa') {
        await revokeTargetStaffMfa(account.id);
        setSessions([]);
        setAccount({ ...account, mfaEnrolled: false, version: account.version + 1 });
        setBanner({
          tone: 'success',
          message: 'Target MFA revoked and all sessions terminated; staff member must re-enrol MFA cleanly.',
        });
      } else if (confirmState.type === 'issue_reset') {
        const res = await issueAdminInternalResetToken(account.id);
        setResetHandoffPath(res.resetPathWithFragment);
        setBanner({
          tone: 'success',
          message: `Created single-use 30-minute internal recovery link (valid until ${new Date(res.expiresAtIso).toLocaleTimeString()}).`,
        });
      }
      setConfirmState(null);
      router.refresh();
    } catch (err) {
      const mapped = mapAdminApiError(err, locale);
      if (mapped.category === 'session_expired') {
        router.replace('/admin/login?reason=expired');
        return;
      }
      setConfirmState(null);
      setBanner({ tone: 'error', message: mapped.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {banner && (
        <div
          role={banner.tone === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 rounded-panel border p-4 text-body-sm ${
            banner.tone === 'error'
              ? 'border-emergency-red/35 bg-emergency-soft text-emergency-red'
              : 'border-emerald-brand/30 bg-sage-brand/45 text-navy-brand'
          }`}
        >
          {banner.tone === 'error' ? (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
          )}
          <p>{banner.message}</p>
        </div>
      )}

      {resetHandoffPath && (
        <div className="rounded-panel border border-gold-brand/45 bg-ivory-elevated p-5">
          <p className="text-caption font-semibold uppercase tracking-wide text-gold-ink">
            Single-Use Internal Password Reset Path (Displayed Once)
          </p>
          <code className="mt-1.5 block break-all font-mono text-body-sm text-emerald-brand">
            {resetHandoffPath}
          </code>
        </div>
      )}

      {/* Account Overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
            <div>
              <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
                {account.fullName}
              </h2>
              <p className="text-body-sm text-ink-secondary">{account.workEmail}</p>
            </div>
            <StatusIndicator
              label={ADMIN_UI_COPY.staffStatusLabels[account.accountStatus][locale]}
              tone={
                account.accountStatus === 'ACTIVE'
                  ? 'emerald'
                  : account.accountStatus === 'INVITED'
                    ? 'gold'
                    : 'emergency'
              }
            />
          </div>

          <dl className="grid grid-cols-1 gap-4 text-body-sm sm:grid-cols-2">
            <div>
              <dt className="text-caption text-ink-muted">Assigned Role(s)</dt>
              <dd className="mt-0.5 font-semibold text-navy-brand">
                {account.roles.join(', ')}
              </dd>
            </div>
            <div>
              <dt className="text-caption text-ink-muted">MFA Configuration</dt>
              <dd className="mt-0.5 font-semibold text-navy-brand">
                {account.mfaEnrolled
                  ? 'TOTP Active'
                  : account.mfaRequired
                    ? 'Required — Pending Enrolment'
                    : 'Not Enrolled (Optional)'}
              </dd>
            </div>
            <div>
              <dt className="text-caption text-ink-muted">Work Phone</dt>
              <dd className="mt-0.5 text-navy-brand">
                {account.workPhoneE164 ?? 'Not provided'}
              </dd>
            </div>
            <div>
              <dt className="text-caption text-ink-muted">Last Successful Login</dt>
              <dd className="mt-0.5 text-navy-brand">
                {account.lastLoginAtIso
                  ? new Date(account.lastLoginAtIso).toLocaleString()
                  : 'No completed login recorded'}
              </dd>
            </div>
          </dl>

          {/* Effective Permissions Summary */}
          <div className="border-t border-border-hairline pt-4">
            <h3 className="text-caption font-semibold uppercase tracking-wide text-ink-muted">
              Effective Database Permissions ({initialDetail.effectivePermissions.length})
            </h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {initialDetail.effectivePermissions.map((perm) => (
                <span
                  key={perm}
                  className="rounded border border-border-hairline bg-ivory-elevated px-2.5 py-0.5 font-mono text-caption text-ink-secondary"
                >
                  {perm}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Governance & Lifecycle Actions */}
        <section className="space-y-5 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial lg:col-span-5">
          <h3 className="font-heading text-body font-semibold text-navy-brand">
            Lifecycle & Security Controls
          </h3>

          {isSelf && (
            <p className="rounded-editorial border border-border-hairline bg-ivory-elevated p-3 text-caption text-ink-secondary">
              You are viewing your own staff record. Manage your password, MFA, or sessions via{' '}
              <Link href="/admin/security" className="font-semibold text-emerald-brand underline">
                Account Security
              </Link>
              . Self-suspension and self-role escalation are disabled.
            </p>
          )}

          {canAssignRoles && (
            <div className="space-y-2.5 border-t border-border-hairline pt-4">
              <label
                htmlFor="staff-role-select"
                className="block text-caption font-semibold text-navy-brand"
              >
                Update Operational Role
              </label>
              <div className="flex flex-wrap gap-2">
                <select
                  id="staff-role-select"
                  value={selectedRoleCode}
                  onChange={(e) => setSelectedRoleCode(e.target.value)}
                  className="min-h-[40px] flex-1 rounded-editorial border border-border-hairline bg-clinical-white px-3 text-body-sm text-navy-brand"
                >
                  {SYSTEM_ROLE_DEFINITIONS.map((role) => (
                    <option key={role.code} value={role.code}>
                      {role.name.en} ({role.code})
                    </option>
                  ))}
                </select>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() =>
                    setConfirmState({
                      type: 'roles',
                      title: 'Confirm Staff Role Assignment',
                      description: `Reassign ${account.fullName} to ${selectedRoleCode}? Existing active sessions for this user will be revoked immediately.`,
                      confirmLabel: 'Assign Role',
                      tone: 'primary',
                    })
                  }
                >
                  Save Role
                </Button>
              </div>
            </div>
          )}

          {(canSuspend || canReactivate) && (
            <div className="flex flex-wrap gap-2.5 border-t border-border-hairline pt-4">
              {canSuspend && account.accountStatus === 'ACTIVE' && (
                <Button
                  variant="emergency"
                  size="md"
                  onClick={() =>
                    setConfirmState({
                      type: 'status',
                      nextStatus: 'SUSPENDED',
                      title: 'Suspend Staff Account?',
                      description: `Suspending ${account.fullName} immediately revokes all active sessions and prevents sign-in.`,
                      confirmLabel: 'Confirm Suspension',
                      tone: 'emergency',
                    })
                  }
                >
                  Suspend Account
                </Button>
              )}

              {canReactivate && account.accountStatus === 'SUSPENDED' && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() =>
                    setConfirmState({
                      type: 'status',
                      nextStatus: 'ACTIVE',
                      title: 'Reactivate Staff Account?',
                      description: `Restore active access for ${account.fullName}?`,
                      confirmLabel: 'Reactivate Account',
                      tone: 'primary',
                    })
                  }
                >
                  Reactivate Account
                </Button>
              )}

              {canSuspend && account.accountStatus !== 'DISABLED' && account.accountStatus !== 'ARCHIVED' && (
                <Button
                  variant="outline"
                  size="md"
                  onClick={() =>
                    setConfirmState({
                      type: 'status',
                      nextStatus: 'DISABLED',
                      title: 'Disable Staff Account Permanently?',
                      description: `Disabling ${account.fullName} revokes sessions while retaining audit trail integrity.`,
                      confirmLabel: 'Disable Account',
                      tone: 'emergency',
                    })
                  }
                >
                  Disable Account
                </Button>
              )}
            </div>
          )}

          {(canRevokeSessions || canIssueReset) && (
            <div className="flex flex-wrap gap-2.5 border-t border-border-hairline pt-4">
              {canRevokeSessions && (
                <Button
                  variant="outline"
                  size="md"
                  onClick={() =>
                    setConfirmState({
                      type: 'revoke_all_sessions',
                      title: 'Revoke All Active Staff Sessions?',
                      description: `Force-terminate all ${sessions.length} active session(s) for ${account.fullName}.`,
                      confirmLabel: 'Revoke Sessions',
                      tone: 'emergency',
                    })
                  }
                  leftIcon={<LogOut className="h-4 w-4 text-emergency-red" />}
                >
                  Revoke Sessions ({sessions.length})
                </Button>
              )}

              {canIssueReset && account.accountStatus !== 'ARCHIVED' && (
                <Button
                  variant="outline"
                  size="md"
                  onClick={() =>
                    setConfirmState({
                      type: 'issue_reset',
                      title: 'Generate Internal Recovery Link?',
                      description: `Creates a 30-minute single-use password reset token for verified out-of-band internal handoff to ${account.fullName}.`,
                      confirmLabel: 'Create Reset Token',
                      tone: 'primary',
                    })
                  }
                  leftIcon={<KeyRound className="h-4 w-4 text-emerald-brand" />}
                >
                  Issue Reset Token
                </Button>
              )}

              {canSuspend && account.mfaEnrolled && (
                <Button
                  variant="outline"
                  size="md"
                  onClick={() =>
                    setConfirmState({
                      type: 'revoke_mfa',
                      title: 'Revoke & Reset Staff MFA?',
                      description: `Revokes ${account.fullName}'s TOTP authenticator secret and recovery codes and terminates active sessions.`,
                      confirmLabel: 'Revoke MFA',
                      tone: 'emergency',
                    })
                  }
                  leftIcon={<ShieldAlert className="h-4 w-4 text-emergency-red" />}
                >
                  Reset MFA
                </Button>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Recent Audit Events for Target Staff */}
      <section className="rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial">
        <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
          <ShieldCheck className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
          <h3 className="font-heading text-body font-semibold text-navy-brand">
            Account Lifecycle & Security Audit Trail
          </h3>
        </div>
        {initialDetail.recentAuditEvents.length === 0 ? (
          <p className="pt-4 text-body-sm text-ink-muted">
            No recent audit activity recorded for this account.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border-hairline text-body-sm">
            {initialDetail.recentAuditEvents.map((evt) => (
              <li
                key={evt.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span className="font-mono text-caption font-semibold text-navy-brand">
                  {evt.action}
                </span>
                <span className="text-caption text-ink-muted">
                  {evt.outcome} · {new Date(evt.createdAtIso).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AdminConfirmDialog
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={() => {
          void executeConfirmedAction();
        }}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Confirm'}
        tone={confirmState?.tone ?? 'primary'}
        isSubmitting={busy}
      />
    </div>
  );
}
