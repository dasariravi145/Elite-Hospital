'use client';

import { useState, type FormEvent } from 'react';
import { BarChart3, ShieldAlert } from 'lucide-react';
import { REQUEST_SOURCE_LABELS } from '@/domain/appointments/reception-rules';
import type { AppointmentOperationalReportDTO } from '@/domain/appointments/types';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import { fetchAdminAppointmentReport } from '@/lib/api/admin-reception-contracts';
import { Button } from '@/components/ui/button';

export function AppointmentReportsWorkspace({
  initialReport,
}: {
  readonly initialReport: AppointmentOperationalReportDTO;
}) {
  const { locale } = useLanguage();
  const [report, setReport] = useState(initialReport);
  const [dateFromIso, setDateFromIso] = useState(initialReport.dateFromIso);
  const [dateToIso, setDateToIso] = useState(initialReport.dateToIso);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRefresh = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const next = await fetchAdminAppointmentReport({ dateFromIso, dateToIso });
      setReport(next);
    } catch (err) {
      setErrorMsg(mapAdminApiError(err, locale).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-border-hairline bg-clinical-white p-4 shadow-editorial">
        <div className="flex items-start gap-2.5 text-caption text-ink-secondary">
          <BarChart3 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
          <div>
            <p className="font-semibold text-navy-brand">
              Aggregate IST Operational Metrics (Zero Patient PII · No Bulk CSV Export)
            </p>
            <p className="text-ink-muted">
              Bounded to max 90 days in Asia/Kolkata hospital local timezone.
            </p>
          </div>
        </div>

        <form onSubmit={handleRefresh} className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="Report start date IST"
            value={dateFromIso}
            onChange={(e) => setDateFromIso(e.target.value)}
            className="min-h-[38px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
          />
          <span className="text-caption text-ink-muted">to</span>
          <input
            type="date"
            aria-label="Report end date IST"
            value={dateToIso}
            onChange={(e) => setDateToIso(e.target.value)}
            className="min-h-[38px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
          />
          <Button type="submit" variant="primary" size="md" isLoading={loading}>
            Run Report
          </Button>
        </form>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-editorial border border-emergency-red/30 bg-emergency-soft p-4 text-body-sm text-navy-brand"
        >
          {errorMsg}
        </div>
      )}

      {report.state === 'unavailable' ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-panel border border-emergency-red/30 bg-emergency-soft/60 p-6"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 text-emergency-red" aria-hidden="true" />
          <div>
            <h2 className="font-heading text-body font-semibold text-navy-brand">
              Aggregate Report Data Unavailable
            </h2>
            <p className="mt-1 text-body-sm text-ink-secondary">
              Unable to query PostgreSQL reporting views cleanly right now. Placeholder or zero-substituted numbers are intentionally withheld.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Summary KPI Grid */}
          <section className="grid grid-cols-2 gap-4 md:grid-cols-5">
            {[
              { label: 'Total Requests', value: report.totals.totalRequests },
              { label: 'Confirmed', value: report.totals.confirmed },
              { label: 'Checked In', value: report.totals.checkedIn },
              { label: 'Completed', value: report.totals.completed },
              { label: 'No-Show / Cancelled', value: report.totals.noShow + report.totals.cancelled },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-panel border border-border-hairline bg-clinical-white p-4 shadow-editorial"
              >
                <p className="text-caption font-medium text-ink-secondary">
                  {kpi.label}
                </p>
                <p className="mt-2 font-heading text-title-lg font-semibold text-navy-brand">
                  {kpi.value}
                </p>
              </div>
            ))}
          </section>

          {/* Breakdowns Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
              <h2 className="font-heading text-body font-semibold text-navy-brand">
                Requests by Origin Source
              </h2>
              <table className="mt-3 w-full text-left text-body-sm">
                <thead className="border-b border-border-hairline text-caption text-ink-muted">
                  <tr>
                    <th className="py-2">Request Source</th>
                    <th className="py-2 text-right">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline">
                  {report.bySource.map((row) => (
                    <tr key={row.source}>
                      <td className="py-2 text-navy-brand">
                        {REQUEST_SOURCE_LABELS[row.source]?.[locale] ?? row.source}
                      </td>
                      <td className="py-2 text-right font-semibold text-navy-brand">
                        {row.count}
                      </td>
                    </tr>
                  ))}
                  {report.bySource.length === 0 && (
                    <tr>
                      <td colSpan={2} className="py-3 text-caption text-ink-muted">
                        No requests in range.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>

            <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
              <h2 className="font-heading text-body font-semibold text-navy-brand">
                Enquiries & Change Requests Summary
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-3 text-body-sm">
                <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-3">
                  <p className="text-caption text-ink-muted">Open Enquiries</p>
                  <p className="font-heading text-title-sm font-semibold text-navy-brand">
                    {report.enquiriesSummary.open}
                  </p>
                </div>
                <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-3">
                  <p className="text-caption text-ink-muted">Responded Enquiries</p>
                  <p className="font-heading text-title-sm font-semibold text-navy-brand">
                    {report.enquiriesSummary.responded}
                  </p>
                </div>
                <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-3">
                  <p className="text-caption text-ink-muted">Pending Change Requests</p>
                  <p className="font-heading text-title-sm font-semibold text-navy-brand">
                    {report.changeRequestsSummary.pending}
                  </p>
                </div>
                <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-3">
                  <p className="text-caption text-ink-muted">Approved Change Requests</p>
                  <p className="font-heading text-title-sm font-semibold text-navy-brand">
                    {report.changeRequestsSummary.approved}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial lg:col-span-2">
              <h2 className="font-heading text-body font-semibold text-navy-brand">
                Breakdown by Medical Speciality
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-body-sm">
                  <thead className="border-b border-border-hairline text-caption text-ink-muted">
                    <tr>
                      <th className="py-2">Speciality</th>
                      <th className="py-2 text-right">Total</th>
                      <th className="py-2 text-right">Confirmed+</th>
                      <th className="py-2 text-right">Completed</th>
                      <th className="py-2 text-right">Cancelled</th>
                      <th className="py-2 text-right">No-Show</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-hairline">
                    {report.bySpeciality.map((sp) => (
                      <tr key={sp.specialityId}>
                        <td className="py-2 font-medium text-navy-brand">
                          {sp.specialityName?.[locale] ?? sp.specialityId}
                        </td>
                        <td className="py-2 text-right">{sp.total}</td>
                        <td className="py-2 text-right">{sp.confirmedOrProgressed}</td>
                        <td className="py-2 text-right">{sp.completed}</td>
                        <td className="py-2 text-right">{sp.cancelled}</td>
                        <td className="py-2 text-right">{sp.noShow}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
