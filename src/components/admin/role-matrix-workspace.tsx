'use client';

import { Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  type AdminPermissionGroup,
  PERMISSION_GROUP_LABELS,
} from '@/domain/admin/rbac';
import { useLanguage } from '@/hooks/use-language';
import { StatusIndicator } from '@/components/ui/badge';

export interface RoleMatrixWorkspaceProps {
  readonly roles: ReadonlyArray<{
    readonly id: string;
    readonly code: string;
    readonly nameEn: string;
    readonly nameTe: string;
    readonly descriptionEn: string;
    readonly descriptionTe: string;
    readonly isSystemRole: boolean;
    readonly isApprovedForUse: boolean;
    readonly mfaRequired: boolean;
    readonly permissions: ReadonlyArray<string>;
    readonly activeStaffCount: number | null;
  }>;
  readonly permissionsCatalog: ReadonlyArray<{
    readonly code: string;
    readonly moduleGroup: string;
    readonly descriptionEn: string;
    readonly descriptionTe: string;
    readonly requiresClinicalAuthority: boolean;
    readonly requiresLegalAuthority: boolean;
  }>;
}

export function RoleMatrixWorkspace({
  roles,
  permissionsCatalog,
}: RoleMatrixWorkspaceProps) {
  const { locale } = useLanguage();
  const isTe = locale === 'te';

  const grouped = new Map<string, typeof permissionsCatalog[number][]>();
  for (const perm of permissionsCatalog) {
    const arr = grouped.get(perm.moduleGroup) ?? [];
    arr.push(perm);
    grouped.set(perm.moduleGroup, arr);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-panel border border-gold-brand/40 bg-ivory-elevated p-5 text-body-sm text-navy-brand">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-gold-ink" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold">
            {isTe
              ? 'ప్రతిపాదిత ఆసుపత్రి పాత్రలు — యాజమాన్య ఆమోదం అవసరం'
              : 'Proposed Least-Privilege RBAC Roles — Subject to Hospital Policy Sign-Off'}
          </p>
          <p className="text-ink-secondary">
            System roles are protected against arbitrary modification. Clinical review (`medical_content.review`) and legal publication (`legal_content.*`) are never automatically granted merely by role membership.
          </p>
        </div>
      </div>

      {/* Role Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {roles.map((role) => (
          <section
            key={role.id}
            className="flex flex-col justify-between rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-caption font-semibold text-emerald-brand">
                  {role.code}
                </span>
                <StatusIndicator
                  label={role.mfaRequired ? 'MFA Enforced' : 'MFA Configurable'}
                  tone={role.mfaRequired ? 'emerald' : 'gold'}
                />
              </div>

              <h2 className="mt-2 font-heading text-body font-semibold text-navy-brand">
                {isTe ? role.nameTe : role.nameEn}
              </h2>
              <p className="mt-1 text-body-sm text-ink-secondary">
                {isTe ? role.descriptionTe : role.descriptionEn}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border-hairline pt-3 text-caption text-ink-muted">
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{role.isSystemRole ? 'Protected System Role' : 'Approved Custom Role'}</span>
              </span>
              {role.activeStaffCount !== null && (
                <span>{role.activeStaffCount} assigned</span>
              )}
            </div>
          </section>
        ))}
      </div>

      {/* Granular Permission Matrix Table */}
      <div className="overflow-hidden rounded-panel border border-border-hairline bg-clinical-white shadow-editorial">
        <div className="border-b border-border-hairline bg-ivory-elevated px-5 py-4">
          <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
            Granular Permission Matrix
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-caption">
            <thead>
              <tr className="border-b border-border-hairline bg-ivory-brand text-ink-muted">
                <th scope="col" className="px-4 py-3 font-semibold">
                  Permission & Scope
                </th>
                {roles.map((r) => (
                  <th
                    key={r.code}
                    scope="col"
                    className="px-3 py-3 text-center font-mono font-semibold text-navy-brand"
                  >
                    {r.code}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from(grouped.entries()).map(([groupKey, groupPerms]) => {
                const groupLabel =
                  PERMISSION_GROUP_LABELS[groupKey as AdminPermissionGroup]?.[locale] ??
                  groupKey;
                return (
                  <FragmentGroupRows
                    key={groupKey}
                    groupLabel={groupLabel}
                    groupPerms={groupPerms}
                    roles={roles}
                    isTe={isTe}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function FragmentGroupRows({
  groupLabel,
  groupPerms,
  roles,
  isTe,
}: {
  readonly groupLabel: string;
  readonly groupPerms: RoleMatrixWorkspaceProps['permissionsCatalog'];
  readonly roles: RoleMatrixWorkspaceProps['roles'];
  readonly isTe: boolean;
}) {
  return (
    <>
      <tr className="border-y border-border-hairline bg-sage-brand/35">
        <th
          colSpan={roles.length + 1}
          scope="colgroup"
          className="px-4 py-2 font-heading text-caption font-semibold uppercase tracking-wide text-emerald-brand"
        >
          {groupLabel}
        </th>
      </tr>
      {groupPerms.map((perm) => (
        <tr
          key={perm.code}
          className="border-b border-border-hairline hover:bg-ivory-brand/50"
        >
          <td className="px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-semibold text-navy-brand">
                {perm.code}
              </span>
              {(perm.requiresClinicalAuthority || perm.requiresLegalAuthority) && (
                <span className="rounded bg-emergency-soft px-2 py-0.5 text-[0.68rem] font-semibold text-emergency-red">
                  {perm.requiresClinicalAuthority
                    ? 'Clinical Qualification Gate'
                    : 'Legal Counsel Gate'}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-ink-secondary">
              {isTe ? perm.descriptionTe : perm.descriptionEn}
            </p>
          </td>
          {roles.map((r) => {
            const granted = r.permissions.includes(perm.code);
            return (
              <td key={r.code} className="px-3 py-3 text-center">
                {granted ? (
                  <span
                    aria-label={`${r.code} granted ${perm.code}`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-sage-brand text-emerald-brand"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                ) : (
                  <span className="text-ink-muted/40" aria-hidden="true">
                    —
                  </span>
                )}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}
