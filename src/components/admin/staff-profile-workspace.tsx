'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, UserCircle } from 'lucide-react';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import { updateAdminOwnProfile } from '@/lib/api/admin-client-contracts';
import type { Locale } from '@/types/i18n';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

export function StaffProfileWorkspace({
  context,
}: {
  readonly context: AuthenticatedStaffContext;
}) {
  const { locale, setLocale } = useLanguage();
  const router = useRouter();

  const [fullName, setFullName] = useState(context.staff.fullName);
  const [workPhone, setWorkPhone] = useState(context.staff.workPhoneE164 ?? '');
  const [preferredLocale, setPreferredLocale] = useState<Locale>(
    context.staff.preferredLocale,
  );
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    readonly tone: 'success' | 'error';
    readonly message: string;
  } | null>(null);

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBanner(null);
    setSaving(true);
    try {
      const updated = await updateAdminOwnProfile({
        fullName: fullName.trim(),
        workPhone: workPhone.trim() || null,
        preferredLocale,
      });
      setLocale(preferredLocale);
      setBanner({
        tone: 'success',
        message: `Profile updated cleanly for ${updated.fullName}.`,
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
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSave}
        noValidate
        className="space-y-5 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial lg:col-span-7"
      >
        <div className="flex items-center gap-2.5 border-b border-border-hairline pb-4">
          <UserCircle className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
          <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
            Permitted Staff Contact Preferences
          </h2>
        </div>

        {banner && (
          <div
            role={banner.tone === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2.5 rounded-editorial border p-4 text-body-sm ${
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

        <FormField id="own-profile-name" label="Staff Display Name" required>
          {(props) => (
            <Input
              {...props}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          )}
        </FormField>

        <FormField
          id="own-profile-phone"
          label="Approved Work Telephone (Optional)"
          hint="Hospital extension or approved Indian mobile number only."
        >
          {(props) => (
            <Input
              {...props}
              value={workPhone}
              onChange={(e) => setWorkPhone(e.target.value)}
              placeholder="+91..."
            />
          )}
        </FormField>

        <FormField id="own-profile-locale" label="Preferred Workspace Language">
          {(props) => (
            <Select
              {...props}
              value={preferredLocale}
              onChange={(e) => setPreferredLocale(e.target.value as Locale)}
              options={[
                { value: 'en', label: 'English (Default Administrative Language)' },
                { value: 'te', label: 'తెలుగు (Draft Editorial Terminology)' },
              ]}
            />
          )}
        </FormField>

        <Button
          type="submit"
          variant="primary"
          size="md"
          isLoading={saving}
          disabled={saving || !fullName.trim()}
        >
          Save Contact Preferences
        </Button>
      </form>

      <aside className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial lg:col-span-5">
        <div className="flex items-center justify-between border-b border-border-hairline pb-4">
          <h3 className="font-heading text-body font-semibold text-navy-brand">
            Read-Only Account Governance
          </h3>
          <StatusIndicator label={context.staff.accountStatus} tone="emerald" />
        </div>

        <dl className="space-y-3 text-body-sm">
          <div>
            <dt className="text-caption text-ink-muted">Protected Work Email / Login ID</dt>
            <dd className="font-semibold text-navy-brand">{context.staff.workEmail}</dd>
          </div>
          <div>
            <dt className="text-caption text-ink-muted">Assigned Operational Role(s)</dt>
            <dd className="font-semibold text-navy-brand">{context.roles.join(', ')}</dd>
          </div>
          <div>
            <dt className="text-caption text-ink-muted">MFA Policy</dt>
            <dd className="text-navy-brand">
              {context.staff.mfaEnrolled
                ? 'Authenticator Active'
                : context.staff.mfaRequired
                  ? 'Mandatory'
                  : 'Optional'}
            </dd>
          </div>
        </dl>

        <p className="border-t border-border-hairline pt-3 text-caption text-ink-muted">
          Staff role assignments and protected login identifiers cannot be modified from your personal profile and require verified Super Administrator governance.
        </p>
      </aside>
    </div>
  );
}
