'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Edit3, Eye, Plus, Search, Stethoscope } from 'lucide-react';
import type {
  AdminConsultantListItemDTO,
  AdminSpecialityGovernanceDTO,
  ConsultantOperationalStatus,
} from '@/domain/admin/consultant-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import type { PublicationState } from '@/domain/appointments/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { useLanguage } from '@/hooks/use-language';
import { fetchAdminConsultants } from '@/lib/api/admin-consultant-contracts';
import type { VerificationStatus } from '@/types/hospital';
import { StatusIndicator } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface ConsultantDirectoryWorkspaceProps {
  readonly context: AuthenticatedStaffContext;
  readonly initialItems: ReadonlyArray<AdminConsultantListItemDTO>;
  readonly initialTotal: number;
  readonly specialities: ReadonlyArray<AdminSpecialityGovernanceDTO>;
}

export function ConsultantDirectoryWorkspace({
  context,
  initialItems,
  initialTotal,
  specialities,
}: ConsultantDirectoryWorkspaceProps) {
  const { locale } = useLanguage();
  const isTe = locale === 'te';
  const copy = ADMIN_UI_COPY.consultantGovernance;
  const perms = useMemo(() => new Set(context.permissions), [context.permissions]);
  const canCreate = perms.has('consultants.write');
  const canEdit = perms.has('consultants.write');
  const canSchedule = perms.has('schedules.manage') || perms.has('schedules.read');

  const [items, setItems] = useState(initialItems);
  const [totalCount, setTotalCount] = useState(initialTotal);
  const [search, setSearch] = useState('');
  const [specialityId, setSpecialityId] = useState('');
  const [verificationStatus, setVerificationStatus] = useState('');
  const [publicationStatus, setPublicationStatus] = useState('');
  const [operationalStatus, setOperationalStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const applyFilters = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchAdminConsultants({
        search: search.trim() || undefined,
        specialityId: specialityId || undefined,
        verificationStatus: (verificationStatus || undefined) as VerificationStatus | undefined,
        publicationStatus: (publicationStatus || undefined) as PublicationState | undefined,
        operationalStatus: (operationalStatus || undefined) as ConsultantOperationalStatus | undefined,
        limit: 50,
        offset: 0,
      });
      setItems(res.data.items);
      setTotalCount(res.data.totalCount);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to refresh consultant list.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-editorial bg-emerald-brand/10 text-emerald-brand">
            <Stethoscope className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
              {copy.consultantsHeading[locale]}
            </h2>
            <p className="text-body-sm text-ink-secondary">
              {isTe
                ? `మొత్తం రికార్డులు: ${totalCount}`
                : `${totalCount} governed consultant profile(s)`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/admin/specialities">
            <Button variant="outline" size="sm">
              {copy.specialitiesHeading[locale]}
            </Button>
          </Link>
          <Link href="/admin/schedules">
            <Button variant="outline" size="sm" leftIcon={<CalendarDays className="h-4 w-4" />}>
              {copy.schedulesHeading[locale]}
            </Button>
          </Link>
          {canCreate && (
            <Link href="/admin/consultants/new">
              <Button variant="primary" size="sm" leftIcon={<Plus className="h-4 w-4" />}>
                {copy.newConsultant[locale]}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void applyFilters();
        }}
        className="grid grid-cols-1 gap-3 rounded-panel border border-border-hairline bg-clinical-white p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="lg:col-span-2">
          <label htmlFor="consultant-search" className="mb-1 block text-caption font-medium text-ink-secondary">
            {isTe ? 'పేరు / స్లగ్ / అర్హత' : 'Search Name, Slug, or Qualification'}
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
            <input
              id="consultant-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isTe ? 'డాక్టర్ పేరు వెతకండి…' : 'Search doctor name or slug…'}
              className="min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated pl-9 pr-3 text-body-sm text-navy-brand"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-speciality" className="mb-1 block text-caption font-medium text-ink-secondary">
            {isTe ? 'విభాగం' : 'Speciality'}
          </label>
          <select
            id="filter-speciality"
            value={specialityId}
            onChange={(e) => setSpecialityId(e.target.value)}
            className="min-h-[40px] w-full rounded-editorial border border-border-hairline bg-clinical-white px-3 text-body-sm text-navy-brand"
          >
            <option value="">{isTe ? 'అన్ని విభాగాలు' : 'All Specialities'}</option>
            {specialities.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name[locale]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-verification" className="mb-1 block text-caption font-medium text-ink-secondary">
            {copy.labels.verificationState[locale]}
          </label>
          <select
            id="filter-verification"
            value={verificationStatus}
            onChange={(e) => setVerificationStatus(e.target.value)}
            className="min-h-[40px] w-full rounded-editorial border border-border-hairline bg-clinical-white px-3 text-body-sm text-navy-brand"
          >
            <option value="">{isTe ? 'అన్నీ' : 'All States'}</option>
            <option value="verified">Verified</option>
            <option value="pending_review">Pending Review</option>
            <option value="provisional">Provisional</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div>
          <label htmlFor="filter-publication" className="mb-1 block text-caption font-medium text-ink-secondary">
            {copy.labels.publicationStatus[locale]}
          </label>
          <select
            id="filter-publication"
            value={publicationStatus}
            onChange={(e) => setPublicationStatus(e.target.value)}
            className="min-h-[40px] w-full rounded-editorial border border-border-hairline bg-clinical-white px-3 text-body-sm text-navy-brand"
          >
            <option value="">{isTe ? 'అన్నీ' : 'All States'}</option>
            <option value="published">Published</option>
            <option value="unpublished">Unpublished</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="flex items-end gap-2">
          <select
            aria-label="Operational status filter"
            value={operationalStatus}
            onChange={(e) => setOperationalStatus(e.target.value)}
            className="min-h-[40px] flex-1 rounded-editorial border border-border-hairline bg-clinical-white px-2 text-body-sm text-navy-brand"
          >
            <option value="">{isTe ? 'కార్యాచరణ స్థితి' : 'All Ops'}</option>
            <option value="ACTIVE">Active</option>
            <option value="TEMPORARILY_UNAVAILABLE">Temporarily Unavailable</option>
            <option value="INACTIVE">Inactive</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <Button type="submit" variant="secondary" size="sm" isLoading={loading}>
            {isTe ? 'ఫిల్టర్' : 'Apply'}
          </Button>
        </div>
      </form>

      {errorMsg && (
        <div role="alert" className="rounded-editorial border border-red-200 bg-red-50 px-4 py-3 text-body-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {/* Consultants Table */}
      <div className="overflow-x-auto rounded-panel border border-border-hairline bg-clinical-white shadow-editorial">
        <table className="w-full border-collapse text-left text-body-sm">
          <thead>
            <tr className="border-b border-border-hairline bg-ivory-brand/60 text-caption font-semibold uppercase tracking-wide text-ink-secondary">
              <th className="px-4 py-3">{isTe ? 'వైద్య నిపుణుడు' : 'Consultant'}</th>
              <th className="px-4 py-3">{isTe ? 'విభాగం' : 'Speciality'}</th>
              <th className="px-4 py-3">{copy.labels.verificationState[locale]}</th>
              <th className="px-4 py-3">{copy.labels.publicationStatus[locale]}</th>
              <th className="px-4 py-3">{copy.labels.operationalStatus[locale]}</th>
              <th className="px-4 py-3 text-right">{isTe ? 'చర్యలు' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-ink-muted">
                  {copy.states.noConsultants[locale]}
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-ivory-brand/40">
                  <td className="px-4 py-3.5">
                    <Link
                      href={`/admin/consultants/${item.id}`}
                      className="font-heading font-semibold text-navy-brand hover:text-emerald-brand"
                    >
                      {item.displayName}
                    </Link>
                    <p className="font-mono text-caption text-ink-muted">{item.slug}</p>
                    {item.designation?.[locale] && (
                      <p className="text-caption text-ink-secondary">{item.designation[locale]}</p>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-ink-secondary">
                    <span className="font-medium text-navy-brand">
                      {item.primarySpecialityName?.[locale] ?? '—'}
                    </span>
                    {item.additionalSpecialities.length > 0 && (
                      <p className="text-caption text-ink-muted">
                        +{item.additionalSpecialities.map((a) => a.name[locale]).join(', ')}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusIndicator
                      label={item.registrationVerificationState}
                      tone={item.verificationStatus === 'verified' ? 'emerald' : 'neutral'}
                    />
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusIndicator
                      label={`${item.publicationStatus.toUpperCase()} (${item.profileWorkflowStatus})`}
                      tone={item.publicationStatus === 'published' ? 'emerald' : 'neutral'}
                    />
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusIndicator
                      label={item.operationalStatus}
                      tone={
                        item.operationalStatus === 'ACTIVE'
                          ? 'emerald'
                          : item.operationalStatus === 'TEMPORARILY_UNAVAILABLE'
                            ? 'neutral'
                            : 'emergency'
                      }
                    />
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-2">
                      <Link
                        href={`/admin/consultants/${item.id}`}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded border border-border-hairline px-2.5 text-caption font-medium text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        {isTe ? 'వీక్షించు' : 'Dossier'}
                      </Link>
                      {canEdit && (
                        <Link
                          href={`/admin/consultants/${item.id}/edit`}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded border border-border-hairline px-2.5 text-caption font-medium text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          {isTe ? 'సవరించు' : 'Edit'}
                        </Link>
                      )}
                      {canSchedule && (
                        <Link
                          href={`/admin/consultants/${item.id}/schedule`}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded border border-border-hairline px-2.5 text-caption font-medium text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                        >
                          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                          OPD
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
