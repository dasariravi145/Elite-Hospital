'use client';

import { useCallback, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Eye,
  Plus,
  Search,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { SYSTEM_ROLE_DEFINITIONS } from '@/domain/admin/rbac';
import {
  type AuthenticatedStaffContext,
  STAFF_ACCOUNT_STATUSES,
  type StaffAccountStatus,
  type StaffDirectoryItemDTO,
} from '@/domain/admin/types';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import {
  createAdminStaffInvitation,
  fetchAdminStaffDirectory,
} from '@/lib/api/admin-client-contracts';
import { AdminDataTable, type AdminTableColumn } from '@/components/admin/admin-data-table';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';

export interface StaffDirectoryWorkspaceProps {
  readonly context: AuthenticatedStaffContext;
  readonly initialItems: ReadonlyArray<StaffDirectoryItemDTO>;
  readonly initialTotalCount: number;
}

const PAGE_SIZE = 20;

export function StaffDirectoryWorkspace({
  context,
  initialItems,
  initialTotalCount,
}: StaffDirectoryWorkspaceProps) {
  const { locale } = useLanguage();
  const isTe = locale === 'te';
  const router = useRouter();

  const canInvite =
    context.permissions.includes('staff.invite') &&
    context.permissions.includes('roles.assign');

  const [items, setItems] = useState<ReadonlyArray<StaffDirectoryItemDTO>>(initialItems);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StaffAccountStatus | ''>('');
  const [roleFilter, setRoleFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Invitation Modal
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRole, setInviteRole] = useState('RECEPTIONIST');
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [createdHandoff, setCreatedHandoff] = useState<{
    readonly workEmail: string;
    readonly path: string | null;
    readonly expiresAtIso: string;
  } | null>(null);

  const loadDirectory = useCallback(
    async (nextOffset: number) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchAdminStaffDirectory({
          search: search.trim() || undefined,
          status: statusFilter,
          role: roleFilter || undefined,
          limit: PAGE_SIZE,
          offset: nextOffset,
        });
        setItems(res.items);
        setTotalCount(res.totalCount);
        setOffset(nextOffset);
      } catch (err) {
        const mapped = mapAdminApiError(err, locale);
        if (mapped.category === 'session_expired') {
          router.replace('/admin/login?reason=expired');
          return;
        }
        setErrorMsg(mapped.message);
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter, roleFilter, locale, router],
  );

  const handleFilterSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loadDirectory(0);
  };

  const handleInviteSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setInviteError(null);
    setInviteSubmitting(true);
    try {
      const created = await createAdminStaffInvitation({
        fullName: inviteName,
        workEmail: inviteEmail,
        workPhone: invitePhone.trim() || null,
        roleCode: inviteRole,
        preferredLocale: locale,
      });
      setCreatedHandoff({
        workEmail: created.staff.workEmail,
        path: created.manualOnboardingPathWithFragment,
        expiresAtIso: created.expiresAtIso,
      });
      setInviteName('');
      setInviteEmail('');
      setInvitePhone('');
      await loadDirectory(0);
    } catch (err) {
      const mapped = mapAdminApiError(err, locale);
      if (mapped.category === 'session_expired') {
        router.replace('/admin/login?reason=expired');
        return;
      }
      setInviteError(mapped.message);
    } finally {
      setInviteSubmitting(false);
    }
  };

  const columns: ReadonlyArray<AdminTableColumn<StaffDirectoryItemDTO>> = [
    {
      key: 'name',
      header: isTe ? 'పేరు & ఇమెయిల్' : 'Staff Member',
      renderCell: (row) => (
        <div>
          <p className="font-semibold text-navy-brand">{row.fullName}</p>
          <p className="text-caption text-ink-muted">{row.workEmail}</p>
        </div>
      ),
    },
    {
      key: 'roles',
      header: isTe ? 'పాత్రలు' : 'Assigned Role',
      renderCell: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.roles.map((role) => (
            <span
              key={role}
              className="inline-flex rounded border border-border-hairline bg-ivory-elevated px-2.5 py-0.5 text-caption font-semibold text-navy-brand"
            >
              {role}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'status',
      header: isTe ? 'స్థితి' : 'Status',
      renderCell: (row) => (
        <StatusIndicator
          label={ADMIN_UI_COPY.staffStatusLabels[row.accountStatus][locale]}
          tone={
            row.accountStatus === 'ACTIVE'
              ? 'emerald'
              : row.accountStatus === 'INVITED'
                ? 'gold'
                : 'emergency'
          }
        />
      ),
    },
    {
      key: 'mfa',
      header: 'MFA',
      renderCell: (row) => (
        <span className="inline-flex items-center gap-1 text-caption text-ink-secondary">
          <ShieldCheck
            className={`h-3.5 w-3.5 ${row.mfaEnrolled ? 'text-emerald-brand' : 'text-ink-muted'}`}
            aria-hidden="true"
          />
          <span>
            {row.mfaEnrolled
              ? 'Enrolled'
              : row.mfaRequired
                ? 'Required'
                : 'Optional'}
          </span>
        </span>
      ),
    },
    {
      key: 'lastLogin',
      header: isTe ? 'చివరి లాగిన్' : 'Last Login',
      renderCell: (row) => (
        <span className="text-caption text-ink-muted">
          {row.lastLoginAtIso
            ? new Date(row.lastLoginAtIso).toLocaleDateString()
            : 'Never'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: isTe ? 'చర్యలు' : 'Actions',
      align: 'right',
      renderCell: (row) => (
        <Link
          href={`/admin/staff/${row.id}`}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-editorial border border-border-hairline bg-clinical-white px-3 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
        >
          <Eye className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
          <span>{isTe ? 'వివరాలు' : 'Manage'}</span>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Search, Filter & Invite Toolbar */}
      <div className="flex flex-col justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial lg:flex-row lg:items-end">
        <form
          onSubmit={handleFilterSubmit}
          className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3 lg:max-w-3xl"
        >
          <FormField id="staff-filter-search" label={isTe ? 'శోధన' : 'Search Name or Email'}>
            {(props) => (
              <Input
                {...props}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search staff…"
              />
            )}
          </FormField>

          <FormField id="staff-filter-role" label={isTe ? 'పాత్ర' : 'Role'}>
            {(props) => (
              <Select
                {...props}
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                options={[
                  { value: '', label: 'All Operational Roles' },
                  ...SYSTEM_ROLE_DEFINITIONS.map((r) => ({
                    value: r.code,
                    label: r.code,
                  })),
                ]}
              />
            )}
          </FormField>

          <FormField id="staff-filter-status" label={isTe ? 'ఖాతా స్థితి' : 'Account Status'}>
            {(props) => (
              <Select
                {...props}
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as StaffAccountStatus | '')
                }
                options={[
                  { value: '', label: 'All Account States' },
                  ...STAFF_ACCOUNT_STATUSES.map((st) => ({
                    value: st,
                    label: ADMIN_UI_COPY.staffStatusLabels[st][locale],
                  })),
                ]}
              />
            )}
          </FormField>

          <div className="sm:col-span-3">
            <Button
              type="submit"
              variant="secondary"
              size="md"
              leftIcon={<Search className="h-4 w-4" />}
            >
              {isTe ? 'వెతకండి' : 'Apply Filters'}
            </Button>
          </div>
        </form>

        {canInvite && (
          <Button
            variant="primary"
            size="lg"
            onClick={() => {
              setCreatedHandoff(null);
              setInviteError(null);
              setInviteOpen(true);
            }}
            leftIcon={<UserPlus className="h-4 w-4 text-gold-brand" />}
          >
            {isTe ? 'కొత్త సిబ్బందిని ఆహ్వానించండి' : 'Invite Staff Member'}
          </Button>
        )}
      </div>

      {/* Staff Table */}
      <AdminDataTable
        caption="Authorised Elite Hospital staff directory"
        columns={columns}
        rows={items}
        getRowKey={(r) => r.id}
        loading={loading}
        errorMessage={errorMsg}
        emptyTitle="No matching staff accounts"
        emptyDescription="Adjust filters or invite an authorised staff member to onboard."
        totalCount={totalCount}
        limit={PAGE_SIZE}
        offset={offset}
        locale={locale}
        onPageChange={(next) => {
          void loadDirectory(next);
        }}
        onRetry={() => {
          void loadDirectory(offset);
        }}
      />

      {/* Invite Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Staff Member"
        description="Creates an INVITED account and time-limited single-use onboarding token."
      >
        {createdHandoff ? (
          <div className="mt-4 space-y-4">
            <div className="flex items-start gap-2.5 rounded-editorial border border-emerald-brand/30 bg-sage-brand/45 p-4 text-body-sm text-navy-brand">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand" aria-hidden="true" />
              <div>
                <p className="font-semibold">
                  Invitation recorded for {createdHandoff.workEmail}
                </p>
                <p className="mt-1 text-caption text-ink-secondary">
                  External email delivery is inactive. Share the one-time onboarding path below securely through verified hospital channels (valid until{' '}
                  {new Date(createdHandoff.expiresAtIso).toLocaleString()}).
                </p>
              </div>
            </div>

            {createdHandoff.path && (
              <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-3">
                <p className="text-caption font-semibold text-navy-brand">
                  Authorised Manual Onboarding Link (shown once):
                </p>
                <code className="mt-1 block break-all text-caption text-emerald-brand">
                  {createdHandoff.path}
                </code>
              </div>
            )}

            <Button
              variant="primary"
              size="md"
              className="w-full"
              onClick={() => setInviteOpen(false)}
            >
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleInviteSubmit} noValidate className="mt-4 space-y-4">
            {inviteError && (
              <div
                role="alert"
                className="rounded-editorial border border-emergency-red/35 bg-emergency-soft p-3 text-body-sm text-emergency-red"
              >
                {inviteError}
              </div>
            )}

            <FormField id="invite-full-name" label="Staff Full Name" required>
              {(props) => (
                <Input
                  {...props}
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                />
              )}
            </FormField>

            <FormField id="invite-email" label="Approved Work Email" required>
              {(props) => (
                <Input
                  {...props}
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              )}
            </FormField>

            <FormField id="invite-phone" label="Approved Work Phone (Optional)">
              {(props) => (
                <Input
                  {...props}
                  value={invitePhone}
                  onChange={(e) => setInvitePhone(e.target.value)}
                  placeholder="98480..."
                />
              )}
            </FormField>

            <FormField id="invite-role" label="Operational Role" required>
              {(props) => (
                <Select
                  {...props}
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  options={SYSTEM_ROLE_DEFINITIONS.map((r) => ({
                    value: r.code,
                    label: `${r.name.en} (${r.code})`,
                  }))}
                />
              )}
            </FormField>

            <div className="flex justify-end gap-3 border-t border-border-hairline pt-4">
              <Button
                variant="outline"
                size="md"
                onClick={() => setInviteOpen(false)}
                disabled={inviteSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={inviteSubmitting}
                disabled={inviteSubmitting || !inviteName.trim() || !inviteEmail.trim()}
                leftIcon={<Plus className="h-4 w-4 text-gold-brand" />}
              >
                Generate Invitation
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
