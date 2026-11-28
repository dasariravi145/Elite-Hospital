'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react';
import type {
  AuthenticatedStaffContext,
  SanitizedStaffSessionSummaryDTO,
} from '@/domain/admin/types';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import {
  activateAdminMfa,
  changeAdminPassword,
  enrolAdminMfa,
  regenerateAdminRecoveryCodes,
} from '@/lib/api/admin-client-contracts';
import { AdminConfirmDialog } from '@/components/admin/admin-confirm-dialog';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';

export interface AccountSecurityWorkspaceProps {
  readonly context: AuthenticatedStaffContext;
  readonly activeSessions: ReadonlyArray<SanitizedStaffSessionSummaryDTO>;
  readonly remainingRecoveryCodes: number;
  readonly recentSecurityEvents: ReadonlyArray<{
    readonly id: string;
    readonly action: string;
    readonly outcome: 'success' | 'denied' | 'error';
    readonly createdAtIso: string;
  }>;
}

export function AccountSecurityWorkspace({
  context,
  activeSessions,
  remainingRecoveryCodes,
  recentSecurityEvents,
}: AccountSecurityWorkspaceProps) {
  const { locale } = useLanguage();
  const router = useRouter();

  // Password Change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  // MFA Enrolment / Re-enrolment
  const [mfaEnrolledState, setMfaEnrolledState] = useState(context.staff.mfaEnrolled);
  const [enrolmentInfo, setEnrolmentInfo] = useState<{
    readonly manualEntryKey: string;
    readonly otpauthUri: string;
  } | null>(null);
  const [totpConfirmCode, setTotpConfirmCode] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Recovery code regeneration
  const [regenModalOpen, setRegenModalOpen] = useState(false);
  const [regenPassword, setRegenPassword] = useState('');
  const [freshRecoveryCodes, setFreshRecoveryCodes] = useState<
    ReadonlyArray<string>
  >([]);
  const [recoveryCount, setRecoveryCount] = useState(remainingRecoveryCodes);

  const [mfaBusy, setMfaBusy] = useState(false);
  const [banner, setBanner] = useState<{
    readonly tone: 'success' | 'error';
    readonly message: string;
  } | null>(null);

  const handlePasswordChangeSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBanner(null);
    if (newPassword !== confirmPassword) {
      setBanner({
        tone: 'error',
        message: 'New passphrase and confirmation passphrase do not match.',
      });
      return;
    }

    setPwBusy(true);
    try {
      const res = await changeAdminPassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setBanner({
        tone: 'success',
        message: `Password updated and rotated cleanly (${res.revokedOtherSessionsCount} other active session(s) invalidated).`,
      });
      router.refresh();
    } catch (err) {
      const mapped = mapAdminApiError(err, locale);
      if (mapped.category === 'session_expired') {
        router.replace('/admin/login?reason=expired');
        return;
      }
      setBanner({ tone: 'error', message: mapped.message });
    } finally {
      setPwBusy(false);
    }
  };

  const handleBeginMfaSetup = async () => {
    setBanner(null);
    setMfaBusy(true);
    try {
      const res = await enrolAdminMfa();
      setEnrolmentInfo({
        manualEntryKey: res.manualEntryKey,
        otpauthUri: res.otpauthUri,
      });
    } catch (err) {
      const mapped = mapAdminApiError(err, locale);
      if (mapped.category === 'session_expired') {
        router.replace('/admin/login?reason=expired');
        return;
      }
      setBanner({ tone: 'error', message: mapped.message });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleActivateMfa = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBanner(null);
    setMfaBusy(true);
    try {
      const res = await activateAdminMfa(totpConfirmCode);
      setEnrolmentInfo(null);
      setTotpConfirmCode('');
      setMfaEnrolledState(true);
      setFreshRecoveryCodes(res.recoveryCodes);
      setRecoveryCount(res.recoveryCodes.length);
      setBanner({
        tone: 'success',
        message: 'Authenticator MFA activated and single-use recovery codes generated.',
      });
      router.refresh();
    } catch (err) {
      const mapped = mapAdminApiError(err, locale);
      if (mapped.category === 'session_expired') {
        router.replace('/admin/login?reason=expired');
        return;
      }
      setBanner({ tone: 'error', message: mapped.message });
    } finally {
      setMfaBusy(false);
    }
  };

  const handleConfirmRegenRecovery = async () => {
    setMfaBusy(true);
    setBanner(null);
    try {
      const res = await regenerateAdminRecoveryCodes(regenPassword);
      setRegenPassword('');
      setRegenModalOpen(false);
      setFreshRecoveryCodes(res.recoveryCodes);
      setRecoveryCount(res.recoveryCodes.length);
      setBanner({
        tone: 'success',
        message: 'Previous unused recovery codes revoked. Save your newly generated codes below.',
      });
    } catch (err) {
      const mapped = mapAdminApiError(err, locale);
      if (mapped.category === 'session_expired') {
        router.replace('/admin/login?reason=expired');
        return;
      }
      setBanner({ tone: 'error', message: mapped.message });
    } finally {
      setMfaBusy(false);
    }
  };

  const copyManualSecret = async () => {
    if (!enrolmentInfo?.manualEntryKey || typeof navigator === 'undefined') return;
    try {
      await navigator.clipboard?.writeText(enrolmentInfo.manualEntryKey);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 3000);
    } catch {
      // Ignore clipboard denials in test/headless browsers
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

      {freshRecoveryCodes.length > 0 && (
        <section className="space-y-4 rounded-panel border border-gold-brand/45 bg-ivory-elevated p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-body font-semibold text-navy-brand">
              Your New Single-Use MFA Recovery Codes (Shown Once)
            </h2>
            <Button
              variant="outline"
              size="md"
              onClick={() => setFreshRecoveryCodes([])}
            >
              Dismiss Display
            </Button>
          </div>
          <p className="text-body-sm text-ink-secondary">
            Store these codes safely offline or in a hospital-approved credential manager. Previously stored codes cannot be recovered from the server.
          </p>
          <ul className="grid grid-cols-2 gap-2 font-mono text-body-sm font-semibold text-navy-brand sm:grid-cols-5">
            {freshRecoveryCodes.map((code) => (
              <li
                key={code}
                className="rounded border border-border-hairline bg-clinical-white px-3 py-2 text-center"
              >
                {code}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Password Change Card */}
        <form
          onSubmit={handlePasswordChangeSubmit}
          noValidate
          className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial lg:col-span-6"
        >
          <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
            <LockKeyhole className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
            <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
              Change Staff Passphrase
            </h2>
          </div>

          <p className="text-caption text-ink-muted">
            Updating your passphrase invalidates other signed-in sessions across devices and requires recent interactive authentication.
          </p>

          <FormField id="sec-current-pw" label="Current Password" required>
            {(props) => (
              <Input
                {...props}
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            )}
          </FormField>

          <FormField id="sec-new-pw" label="New Passphrase (min. 12 chars)" required>
            {(props) => (
              <Input
                {...props}
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            )}
          </FormField>

          <FormField id="sec-confirm-pw" label="Confirm New Passphrase" required>
            {(props) => (
              <Input
                {...props}
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            )}
          </FormField>

          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={pwBusy}
            disabled={pwBusy || !currentPassword || !newPassword}
          >
            Update Passphrase & Rotate Session
          </Button>
        </form>

        {/* TOTP MFA & Recovery Codes Card */}
        <section className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
              <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
                Multi-Factor Authenticator (TOTP)
              </h2>
            </div>
            <StatusIndicator
              label={mfaEnrolledState ? 'MFA Active' : 'Not Enrolled'}
              tone={mfaEnrolledState ? 'emerald' : 'gold'}
            />
          </div>

          <p className="text-body-sm text-ink-secondary">
            Stored TOTP secrets remain AES-GCM encrypted server-side and are never re-displayed after enrolment completes. Remaining single-use recovery codes:{' '}
            <span className="font-semibold text-navy-brand">{recoveryCount}</span>.
          </p>

          {!enrolmentInfo ? (
            <div className="flex flex-wrap gap-3">
              <Button
                variant="secondary"
                size="md"
                isLoading={mfaBusy}
                onClick={() => {
                  void handleBeginMfaSetup();
                }}
              >
                {mfaEnrolledState ? 'Rotate Authenticator Secret' : 'Set Up Authenticator MFA'}
              </Button>

              {mfaEnrolledState && (
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => {
                    setRegenPassword('');
                    setRegenModalOpen(true);
                  }}
                  leftIcon={<KeyRound className="h-4 w-4 text-emerald-brand" />}
                >
                  Regenerate Recovery Codes
                </Button>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleActivateMfa}
              noValidate
              className="space-y-4 rounded-editorial border border-border-hairline bg-ivory-elevated p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <code className="break-all font-mono text-body-sm font-semibold text-navy-brand">
                  {enrolmentInfo.manualEntryKey}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => {
                    void copyManualSecret();
                  }}
                  leftIcon={
                    copiedSecret ? (
                      <Check className="h-4 w-4 text-emerald-brand" />
                    ) : (
                      <ClipboardCopy className="h-4 w-4 text-emerald-brand" />
                    )
                  }
                >
                  {copiedSecret ? 'Copied' : 'Copy Key'}
                </Button>
              </div>

              <FormField
                id="sec-mfa-activate-code"
                label="Confirm 6-Digit Authenticator Code"
                required
              >
                {(props) => (
                  <Input
                    {...props}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    value={totpConfirmCode}
                    onChange={(e) => setTotpConfirmCode(e.target.value)}
                    placeholder="000000"
                  />
                )}
              </FormField>

              <div className="flex gap-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={mfaBusy}
                  disabled={mfaBusy || totpConfirmCode.trim().length < 6}
                >
                  Confirm & Activate
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setEnrolmentInfo(null)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Active Sessions & Recent Security Trail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial">
          <div className="flex items-center justify-between border-b border-border-hairline pb-3">
            <h3 className="font-heading text-body font-semibold text-navy-brand">
              Active Sessions ({activeSessions.length})
            </h3>
            <Link
              href="/admin/sessions"
              className="text-caption font-semibold text-emerald-brand hover:underline"
            >
              Manage Sessions
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-border-hairline text-caption">
            {activeSessions.map((s) => (
              <li key={s.sessionId} className="flex items-center justify-between py-2.5">
                <span className="font-semibold text-navy-brand">
                  {s.assuranceLevel} {s.isCurrentSession ? '· Current Session' : ''}
                </span>
                <span className="text-ink-muted">
                  Idle exp: {new Date(s.idleExpiresAtIso).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial">
          <h3 className="border-b border-border-hairline pb-3 font-heading text-body font-semibold text-navy-brand">
            Recent Account Security Events
          </h3>
          {recentSecurityEvents.length === 0 ? (
            <p className="pt-3 text-caption text-ink-muted">
              No recent security events recorded.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border-hairline text-caption">
              {recentSecurityEvents.map((evt) => (
                <li key={evt.id} className="flex items-center justify-between py-2.5">
                  <span className="font-mono font-semibold text-navy-brand">
                    {evt.action}
                  </span>
                  <span className="text-ink-muted">
                    {evt.outcome} · {new Date(evt.createdAtIso).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <AdminConfirmDialog
        open={regenModalOpen}
        onClose={() => setRegenModalOpen(false)}
        onConfirm={() => {
          void handleConfirmRegenRecovery();
        }}
        title="Regenerate MFA Recovery Codes?"
        description="Regenerating revokes every unused prior recovery code immediately. Confirm with your current password."
        confirmLabel="Regenerate Codes"
        tone="emergency"
        isSubmitting={mfaBusy}
      >
        <FormField id="regen-confirm-pw" label="Current Staff Password" required>
          {(props) => (
            <Input
              {...props}
              type="password"
              autoComplete="current-password"
              value={regenPassword}
              onChange={(e) => setRegenPassword(e.target.value)}
            />
          )}
        </FormField>
      </AdminConfirmDialog>
    </div>
  );
}
