'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, LogOut } from 'lucide-react';
import type { SanitizedStaffSessionSummaryDTO } from '@/domain/admin/types';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import {
  fetchAdminSessions,
  revokeAdminSessions,
} from '@/lib/api/admin-client-contracts';
import { AdminConfirmDialog } from '@/components/admin/admin-confirm-dialog';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function ActiveSessionsWorkspace({
  initialSessions,
}: {
  readonly initialSessions: ReadonlyArray<SanitizedStaffSessionSummaryDTO>;
}) {
  const { locale } = useLanguage();
  const router = useRouter();
  const [sessions, setSessions] = useState(initialSessions);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<
    | { readonly kind: 'single'; readonly sessionId: string; readonly isCurrent: boolean }
    | { readonly kind: 'others' }
    | null
  >(null);

  const executeRevoke = async () => {
    if (!confirmTarget) return;
    setBusy(true);
    setBanner(null);

    try {
      if (confirmTarget.kind === 'others') {
        const res = await revokeAdminSessions({ scope: 'other_own_sessions' });
        const fresh = await fetchAdminSessions();
        setSessions(fresh.items);
        setBanner(`Revoked ${res.revokedCount} other active session(s).`);
      } else {
        await revokeAdminSessions({
          scope: 'single_session',
          sessionId: confirmTarget.sessionId,
        });
        if (confirmTarget.isCurrent) {
          router.replace('/admin/login?reason=signed_out');
          return;
        }
        const fresh = await fetchAdminSessions();
        setSessions(fresh.items);
        setBanner('Selected session has been terminated.');
      }
      setConfirmTarget(null);
    } catch (err) {
      const mapped = mapAdminApiError(err, locale);
      if (mapped.category === 'session_expired') {
        router.replace('/admin/login?reason=expired');
        return;
      }
      setConfirmTarget(null);
      setBanner(mapped.message);
    } finally {
      setBusy(false);
    }
  };

  const otherSessionsCount = sessions.filter((s) => !s.isCurrentSession).length;

  return (
    <div className="space-y-6">
      {banner && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-panel border border-emerald-brand/30 bg-sage-brand/45 p-4 text-body-sm text-navy-brand"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
          <span>{banner}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
        <p className="max-w-reading text-body-sm text-ink-secondary">
          Server-side sessions follow an idle timeout of 30 minutes and an 8-hour absolute shift ceiling. Raw session tokens and client IP geolocation are never exposed.
        </p>

        <Button
          variant="outline"
          size="md"
          disabled={otherSessionsCount === 0}
          onClick={() => setConfirmTarget({ kind: 'others' })}
          leftIcon={<LogOut className="h-4 w-4 text-emergency-red" />}
        >
          Revoke Other Sessions ({otherSessionsCount})
        </Button>
      </div>

      <div className="overflow-hidden rounded-panel border border-border-hairline bg-clinical-white shadow-editorial">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border-hairline bg-ivory-elevated text-caption font-semibold uppercase tracking-wide text-ink-muted">
                <th scope="col" className="px-4 py-3.5">
                  Session Context
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Assurance
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Created & Last Activity
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Expiry Boundaries
                </th>
                <th scope="col" className="px-4 py-3.5 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline text-body-sm">
              {sessions.map((s) => (
                <tr key={s.sessionId}>
                  <td className="px-4 py-3.5">
                    {s.isCurrentSession ? (
                      <StatusIndicator label="Current Active Session" tone="emerald" />
                    ) : (
                      <span className="text-caption font-medium text-ink-secondary">
                        Secondary Session
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-caption text-navy-brand">
                    {s.assuranceLevel} {s.mfaVerified ? '(MFA)' : ''}
                  </td>
                  <td className="px-4 py-3.5 text-caption text-ink-secondary">
                    <p>Created: {new Date(s.createdAtIso).toLocaleString()}</p>
                    <p>Last active: {new Date(s.lastActivityAtIso).toLocaleString()}</p>
                  </td>
                  <td className="px-4 py-3.5 text-caption text-ink-muted">
                    <p>Idle: {new Date(s.idleExpiresAtIso).toLocaleTimeString()}</p>
                    <p>Absolute: {new Date(s.absoluteExpiresAtIso).toLocaleString()}</p>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Button
                      variant="outline"
                      size="md"
                      onClick={() =>
                        setConfirmTarget({
                          kind: 'single',
                          sessionId: s.sessionId,
                          isCurrent: s.isCurrentSession,
                        })
                      }
                    >
                      {s.isCurrentSession ? 'Sign Out Session' : 'Revoke'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <AdminConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => {
          void executeRevoke();
        }}
        title={
          confirmTarget?.kind === 'others'
            ? 'Revoke All Other Sessions?'
            : confirmTarget?.isCurrent
              ? 'Terminate Current Session?'
              : 'Revoke Selected Session?'
        }
        description={
          confirmTarget?.kind === 'others'
            ? 'Every other active session for your staff account will immediately stop working.'
            : 'This session cookie will immediately become invalid on the server.'
        }
        confirmLabel="Confirm Revocation"
        tone="emergency"
        isSubmitting={busy}
      />
    </div>
  );
}
