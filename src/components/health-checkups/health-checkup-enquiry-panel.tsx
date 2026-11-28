'use client';

import { useState } from 'react';
import { ArrowRight, Calendar, Clock, Phone } from 'lucide-react';
import Link from 'next/link';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { buildSafeAppointmentHandoffHref } from '@/features/appointments/idempotency';
import { useLanguage } from '@/hooks/use-language';
import { getTodayIstIsoDate, isOpdOperatingDay } from '@/lib/formatting';
import type { HealthCheckupPublicDTO } from '@/types/health-checkups';
import { GeneralEnquiryForm } from '@/components/enquiries/general-enquiry-form';
import { NavigationAction } from '@/components/layout/navigation-action';
import { Button } from '@/components/ui/button';
import { DateSelect } from '@/components/ui/date-picker';
import { FormField } from '@/components/ui/input';
import { SectionHeading } from '@/components/ui/section-heading';
import { Select } from '@/components/ui/select';

export interface HealthCheckupEnquiryPanelProps {
  approvedPackages: ReadonlyArray<HealthCheckupPublicDTO>;
}

/**
 * Privacy-safe preventive health checkup enquiry planner.
 * Never collects symptoms, laboratory reports, or fasting choices, and never
 * invents fictional packages or simulates booking confirmation.
 */
export function HealthCheckupEnquiryPanel({
  approvedPackages,
}: HealthCheckupEnquiryPanelProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const [selectedPackageSlug, setSelectedPackageSlug] = useState(
    approvedPackages[0]?.slug ?? 'general-enquiry',
  );
  const [preferredDate, setPreferredDate] = useState(() => getTodayIstIsoDate());
  const [preferredSession, setPreferredSession] = useState<'morning' | 'evening'>('morning');
  const [dateError, setDateError] = useState<string | null>(null);
  const [reviewed, setReviewed] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isOpdOperatingDay(preferredDate)) {
      setDateError(
        isTelugu
          ? 'సాధారణ ఓపీడీ సోమవారం నుండి శనివారం వరకు (IST) పనిచేస్తుంది.'
          : 'General OPD hours operate Monday to Saturday (IST).',
      );
      setReviewed(false);
      return;
    }
    setDateError(null);
    setReviewed(true);
  };

  return (
    <div className="grid grid-cols-1 gap-8 rounded-panel border border-emerald-deep bg-emerald-brand p-6 text-clinical-white sm:p-10 lg:grid-cols-12 lg:items-start">
      <div className="space-y-5 lg:col-span-5">
        <SectionHeading
          tone="light"
          eyebrow={isTelugu ? 'ఆరోగ్య పరీక్షల విచారణ' : 'CHECKUP ENQUIRY PLANNING'}
          title={
            isTelugu
              ? 'ఆరోగ్య పరీక్షల గురించి విచారించండి'
              : 'Enquire about health checkup availability'
          }
          subtitle={
            isTelugu
              ? 'మీకు అనుకూలమైన తేదీ మరియు సమయాన్ని ఎంచుకోండి; ప్రస్తుత ప్యాకేజీలు మరియు ఛార్జీలను రిసెప్షన్ ధృవీకరిస్తుంది.'
              : 'Select a preferred OPD visit date and session. Our reception desk confirms currently offered services, physician guidance, and charges.'
          }
        />

        <div className="rounded-panel border border-ivory-brand/20 bg-emerald-deep/65 p-5">
          <div className="flex items-center gap-2 text-body-sm font-semibold text-gold-brand">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>{dict.doctors.generalOpdTimings}</span>
          </div>
          <p className="mt-2 text-body-sm font-semibold text-clinical-white">
            {HOSPITAL_CONFIG.opdSchedule.operatingDays[locale]}
          </p>
          <ul className="mt-1 space-y-1 text-caption text-ivory-brand/90">
            {HOSPITAL_CONFIG.opdSchedule.sessions.map((session) => (
              <li key={session.id}>
                {session.label[locale]}: {session.displayRange[locale]}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="rounded-panel border border-border-hairline bg-clinical-white p-6 text-ink-primary sm:p-8">
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {approvedPackages.length > 0 && (
              <FormField
                label={isTelugu ? 'ఆమోదించబడిన ప్యాకేజీ' : 'Approved Checkup Package'}
              >
                {(fieldProps) => (
                  <Select
                    id={fieldProps.id}
                    value={selectedPackageSlug}
                    onChange={(e) => {
                      setSelectedPackageSlug(e.target.value);
                      setReviewed(false);
                    }}
                    options={approvedPackages.map((pkg) => ({
                      value: pkg.slug,
                      label: pkg.name[locale],
                    }))}
                  />
                )}
              </FormField>
            )}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FormField
                label={isTelugu ? 'కోరుకున్న తేదీ (IST)' : 'Preferred Consultation Date (IST)'}
                hint={isTelugu ? 'సోమవారం నుండి శనివారం' : 'Monday to Saturday'}
                error={dateError ?? undefined}
              >
                {(fieldProps) => (
                  <DateSelect
                    id={fieldProps.id}
                    value={preferredDate}
                    hasError={Boolean(dateError)}
                    onChange={(event) => {
                      setPreferredDate(event.target.value);
                      setReviewed(false);
                    }}
                  />
                )}
              </FormField>

              <FormField label={isTelugu ? 'ఓపీడీ సమయం' : 'Preferred Session'}>
                {(fieldProps) => (
                  <Select
                    id={fieldProps.id}
                    value={preferredSession}
                    onChange={(event) => {
                      setPreferredSession(event.target.value as 'morning' | 'evening');
                      setReviewed(false);
                    }}
                    options={HOSPITAL_CONFIG.opdSchedule.sessions.map((session) => ({
                      value: session.id,
                      label: `${session.label[locale]} (${session.displayRange[locale]})`,
                    }))}
                  />
                )}
              </FormField>
            </div>

            <p className="text-caption text-ink-muted">
              {isTelugu
                ? 'దయచేసి వైద్య నివేదికలు, వ్యాధి లక్షణాలు లేదా ఉపవాస వివరాలను ఇక్కడ నమోదు చేయవద్దు.'
                : 'Do not submit medical histories, test results, or documents here.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                leftIcon={<Calendar className="h-4 w-4 text-gold-brand" />}
              >
                {isTelugu
                  ? 'సందర్శన సమాచారాన్ని సమీక్షించండి'
                  : 'Review Checkup Enquiry'}
              </Button>

              <NavigationAction
                routeKey="appointments"
                href={buildSafeAppointmentHandoffHref({
                  specialitySlug: 'general-medicine',
                  preferredDate: preferredDate || undefined,
                  preferredSession,
                })}
                label={dict.common.bookConsultation}
                className="inline-flex min-h-[48px] items-center justify-center rounded-editorial border border-border-hairline px-4 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
              >
                <span>{dict.common.bookConsultation}</span>
              </NavigationAction>
            </div>
          </form>

          {reviewed && (
            <div
              role="status"
              aria-live="polite"
              className="mt-6 rounded-editorial border border-emerald-brand/25 bg-sage-brand/60 p-5"
            >
              <p className="font-heading text-body font-semibold text-navy-brand">
                {isTelugu
                  ? 'రిసెప్షన్ నిర్ధారణ అవసరం'
                  : 'Reception confirmation required'}
              </p>
              <p className="mt-1.5 text-body-sm text-ink-secondary">
                {isTelugu
                  ? `${preferredDate} (${preferredSession}) కోసం ఆరోగ్య పరీక్షల విచారణ సిద్ధంగా ఉంది. ప్రస్తుత అందుబాటు మరియు ఛార్జీల కోసం ${HOSPITAL_CONFIG.contact.primaryDisplay} కు కాల్ చేయండి లేదా జనరల్ మెడిసిన్ అపాయింట్మెంట్ అభ్యర్థించండి.`
                  : `Please contact Elite Hospital reception at ${HOSPITAL_CONFIG.contact.primaryDisplay} regarding ${preferredDate} (${preferredSession} OPD) to confirm checkup availability, or request a General Medicine consultation below.`}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <a
                  href={HOSPITAL_CONFIG.contact.telHref}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial bg-emerald-brand px-5 py-2 text-body-sm font-semibold text-clinical-white hover:bg-emerald-deep"
                >
                  <Phone className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                  <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
                </a>

                <Link
                  href={buildSafeAppointmentHandoffHref({
                    specialitySlug: 'general-medicine',
                    preferredDate: preferredDate || undefined,
                    preferredSession,
                  })}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-editorial border border-border-hairline bg-clinical-white px-4 py-2 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
                >
                  <span>
                    {isTelugu ? 'జనరల్ మెడిసిన్ అపాయింట్మెంట్ అభ్యర్థన' : 'Request General Medicine Consultation'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}

          <div className="mt-7 border-t border-border-hairline pt-6">
            <h3 className="mb-3 font-heading text-body font-semibold text-navy-brand">
              {isTelugu
                ? 'ఆరోగ్య పరీక్షల గురించి సాధారణ విచారణ పంపండి'
                : 'Send a health checkup enquiry'}
            </h3>
            <GeneralEnquiryForm
              defaultCategory="health_checkup_information"
              allowedCategories={[
                'health_checkup_information',
                'consultation_information',
                'general_hospital_information',
              ]}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
