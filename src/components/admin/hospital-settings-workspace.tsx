'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Lock, Settings } from 'lucide-react';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import { patchAdminHospitalSettings } from '@/lib/api/admin-client-contracts';
import { AdminConfirmDialog } from '@/components/admin/admin-confirm-dialog';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';

export interface HospitalSettingsWorkspaceProps {
  readonly initialSettings: {
    readonly hospitalIdentity: {
      readonly brandName: string;
      readonly teluguName: string;
      readonly generalTelephoneDisplay: string;
      readonly approvedAddressEn: string;
      readonly approvedAddressTe: string;
      readonly schedulingTimezone: string;
      readonly verificationStatus: string;
    };
    readonly opdConfiguration: {
      readonly generalOpeningInfo: { readonly en: string; readonly te: string };
      readonly generalOpdInfo: { readonly en: string; readonly te: string };
      readonly bookingWindowDays: number;
      readonly appointmentRequestsEnabled: boolean;
      readonly onlineConsultationEnabled: boolean;
      readonly settingsVersion: number | null;
    };
    readonly securityAndFeatureFlags: {
      readonly canEditSettings: boolean;
      readonly environment: string;
      readonly appointmentRequestsEnvEnabled: boolean;
      readonly patientVerificationEnabled: boolean;
      readonly patientStatusLookupEnabled: boolean;
      readonly selfServiceCancellationEnabled: boolean;
      readonly rescheduleRequestsEnabled: boolean;
      readonly generalEnquiriesEnabled: boolean;
      readonly externalAiEnabled: boolean;
      readonly n8nWebhooksEnabled: boolean;
      readonly operationalVerificationChannels: ReadonlyArray<string>;
      readonly staffIdleTimeoutMinutes: number;
      readonly staffAbsoluteSessionHours: number;
      readonly staffMinPasswordLength: number;
      readonly mfaKeyConfigured: boolean;
      readonly initialBootstrapLocked: boolean;
    };
  };
}

export function HospitalSettingsWorkspace({
  initialSettings,
}: HospitalSettingsWorkspaceProps) {
  const { locale } = useLanguage();
  const router = useRouter();
  const { hospitalIdentity, opdConfiguration, securityAndFeatureFlags } =
    initialSettings;

  const [bookingWindowDays, setBookingWindowDays] = useState(
    String(opdConfiguration.bookingWindowDays),
  );
  const [appointmentRequestsEnabled, setAppointmentRequestsEnabled] = useState(
    opdConfiguration.appointmentRequestsEnabled,
  );
  const [onlineConsultationEnabled, setOnlineConsultationEnabled] = useState(
    opdConfiguration.onlineConsultationEnabled,
  );
  const [settingsVersion, setSettingsVersion] = useState(
    opdConfiguration.settingsVersion,
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{
    readonly tone: 'success' | 'error';
    readonly message: string;
  } | null>(null);

  const canMutateDb =
    securityAndFeatureFlags.canEditSettings && settingsVersion !== null;

  const handleRequestSave = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setConfirmOpen(true);
  };

  const handleConfirmSave = async () => {
    if (settingsVersion === null) return;
    setSaving(true);
    setBanner(null);
    try {
      const updated = (await patchAdminHospitalSettings({
        expectedVersion: settingsVersion,
        appointmentRequestsEnabled,
        onlineConsultationEnabled,
        bookingWindowDays: Number(bookingWindowDays) || 30,
      })) as { version?: number };
      if (typeof updated?.version === 'number') {
        setSettingsVersion(updated.version);
      }
      setConfirmOpen(false);
      setBanner({
        tone: 'success',
        message: 'Hospital operational settings updated with optimistic locking and audit logging.',
      });
      router.refresh();
    } catch (err) {
      const mapped = mapAdminApiError(err, locale);
      if (mapped.category === 'session_expired') {
        router.replace('/admin/login?reason=expired');
        return;
      }
      setConfirmOpen(false);
      setBanner({ tone: 'error', message: mapped.message });
    } finally {
      setSaving(false);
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

      {/* Hospital Identity */}
      <section className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-4">
          <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
            Hospital Identity & Approved Tirupati Campus Record
          </h2>
          <StatusIndicator
            label={`Verification: ${hospitalIdentity.verificationStatus}`}
            tone={hospitalIdentity.verificationStatus === 'verified' ? 'emerald' : 'gold'}
          />
        </div>

        <dl className="grid grid-cols-1 gap-4 text-body-sm sm:grid-cols-2">
          <div>
            <dt className="text-caption text-ink-muted">Hospital Name</dt>
            <dd className="font-semibold text-navy-brand">
              {hospitalIdentity.brandName} / {hospitalIdentity.teluguName}
            </dd>
          </div>
          <div>
            <dt className="text-caption text-ink-muted">General Reception Telephone</dt>
            <dd className="font-semibold text-navy-brand">
              {hospitalIdentity.generalTelephoneDisplay}
            </dd>
          </div>
          <div>
            <dt className="text-caption text-ink-muted">Approved Address</dt>
            <dd className="text-navy-brand">{hospitalIdentity.approvedAddressEn}</dd>
          </div>
          <div>
            <dt className="text-caption text-ink-muted">Scheduling Timezone & OPD Days</dt>
            <dd className="text-navy-brand">
              {hospitalIdentity.schedulingTimezone} · {opdConfiguration.generalOpeningInfo.en}
            </dd>
          </div>
        </dl>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Database Appointment Operations Controls */}
        <form
          onSubmit={handleRequestSave}
          className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial lg:col-span-6"
        >
          <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
            <Settings className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
            <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
              Operational Booking Configuration
            </h2>
          </div>

          {settingsVersion === null && (
            <p className="rounded-editorial border border-gold-brand/40 bg-ivory-elevated p-3 text-caption text-ink-secondary">
              No `hospital_settings` database row exists yet for `elite-hospital-tirupati`. Provision initial seed data in Prompts 26–30 to enable persisted toggles.
            </p>
          )}

          <FormField
            id="settings-booking-window"
            label="Public Booking Window (Days Ahead)"
          >
            {(props) => (
              <Input
                {...props}
                type="number"
                min={1}
                max={180}
                value={bookingWindowDays}
                disabled={!canMutateDb}
                onChange={(e) => setBookingWindowDays(e.target.value)}
              />
            )}
          </FormField>

          <label className="flex items-center gap-3 text-body-sm text-navy-brand">
            <input
              type="checkbox"
              checked={appointmentRequestsEnabled}
              disabled={!canMutateDb}
              onChange={(e) => setAppointmentRequestsEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-border-hairline text-emerald-brand"
            />
            <span>Enable public appointment request submissions</span>
          </label>

          <label className="flex items-center gap-3 text-body-sm text-navy-brand">
            <input
              type="checkbox"
              checked={onlineConsultationEnabled}
              disabled={!canMutateDb}
              onChange={(e) => setOnlineConsultationEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-border-hairline text-emerald-brand"
            />
            <span>Enable approved online consultation workflow flag</span>
          </label>

          {securityAndFeatureFlags.canEditSettings && (
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={!canMutateDb}
            >
              Save Operational Settings
            </Button>
          )}
        </form>

        {/* Read-Only Security & Environment Flag Governance */}
        <section className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
            <Lock className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
            <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
              Security & Runtime Flag Governance
            </h2>
          </div>

          <p className="text-caption text-ink-muted">
            Environment secrets, database passwords, and external API credentials are strictly excluded from the administrative UI.
          </p>

          <dl className="grid grid-cols-2 gap-3 text-caption">
            <div>
              <dt className="text-ink-muted">App Environment</dt>
              <dd className="font-semibold text-navy-brand">
                {securityAndFeatureFlags.environment}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Initial Super Admin Bootstrap</dt>
              <dd className="font-semibold text-navy-brand">
                {securityAndFeatureFlags.initialBootstrapLocked
                  ? 'Completed & Permanently Locked'
                  : 'Pending Provisioning'}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Idle / Absolute Session</dt>
              <dd className="font-semibold text-navy-brand">
                {securityAndFeatureFlags.staffIdleTimeoutMinutes}m idle /{' '}
                {securityAndFeatureFlags.staffAbsoluteSessionHours}h max
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">MFA Secret Key Provisioned</dt>
              <dd className="font-semibold text-navy-brand">
                {securityAndFeatureFlags.mfaKeyConfigured ? 'Yes' : 'Not Configured'}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Patient Verification Channels</dt>
              <dd className="font-semibold text-navy-brand">
                {securityAndFeatureFlags.operationalVerificationChannels.length > 0
                  ? securityAndFeatureFlags.operationalVerificationChannels.join(', ')
                  : 'None active'}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">External AI / n8n</dt>
              <dd className="font-semibold text-navy-brand">
                AI: {securityAndFeatureFlags.externalAiEnabled ? 'Enabled' : 'Disabled'} ·
                n8n: {securityAndFeatureFlags.n8nWebhooksEnabled ? 'Enabled' : 'Disabled'}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <AdminConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          void handleConfirmSave();
        }}
        title="Confirm Hospital Settings Change?"
        description="Updates hospital operational availability flags cleanly under audit tracking."
        confirmLabel="Apply Settings Update"
        tone="primary"
        isSubmitting={saving}
      />
    </div>
  );
}
