'use client';

import { useMemo, useState } from 'react';
import { AlertCircle, Calendar, CheckCircle2, Clock, Phone } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import { resolveConsultantAvailability } from '@/features/consultants/consultant-schedule-policy';
import { useLanguage } from '@/hooks/use-language';
import { cn } from '@/lib/cn';
import { getTodayIstIsoDate } from '@/lib/formatting';
import { createAppointmentBookingHandoffUrl } from '@/services/consultant-service';
import type {
  ConsultantAvailabilityStatus,
  ConsultantPublicDTO,
  ConsultantScheduleException,
  ConsultantScheduleRule,
  ConsultationType,
} from '@/types/consultants';
import { NavigationAction } from '@/components/layout/navigation-action';
import { DateSelect } from '@/components/ui/date-picker';
import { FormField } from '@/components/ui/input';
import { SectionHeading } from '@/components/ui/section-heading';
import { Select } from '@/components/ui/select';

const CONSULTATION_TYPE_LABELS: Record<ConsultationType, { en: string; te: string }> = {
  in_person: {
    en: 'In-person OPD Consultation',
    te: 'ప్రత్యక్ష ఓపీడీ సంప్రదింపు',
  },
  follow_up: {
    en: 'Follow-up Consultation',
    te: 'తదుపరి సంప్రదింపు (Follow-up)',
  },
  online: {
    en: 'Online Consultation',
    te: 'ఆన్‌లైన్ సంప్రదింపు',
  },
};

const AVAILABILITY_STATUS_META: Record<
  ConsultantAvailabilityStatus,
  { labelEn: string; labelTe: string; toneClass: string; kind: 'ok' | 'pending' | 'blocked' }
> = {
  schedule_unavailable: {
    labelEn: 'Schedule information unavailable',
    labelTe: 'సమయ వివరాలు అందుబాటులో లేవు',
    toneClass: 'border-border-hairline bg-ivory-elevated text-navy-brand',
    kind: 'blocked',
  },
  schedule_pending_confirmation: {
    labelEn: 'Schedule information pending confirmation',
    labelTe: 'సమయ వివరాలు నిర్ధారణ దశలో ఉన్నాయి',
    toneClass: 'border-gold-brand/40 bg-gold-brand/10 text-navy-brand',
    kind: 'pending',
  },
  general_schedule_available: {
    labelEn: 'Approved general schedule available',
    labelTe: 'ఆమోదించబడిన సాధారణ సమయం అందుబాటులో ఉంది',
    toneClass: 'border-emerald-brand/30 bg-sage-brand/60 text-navy-brand',
    kind: 'ok',
  },
  requires_confirmation: {
    labelEn: 'Appointment availability requires confirmation',
    labelTe: 'అపాయింట్‌మెంట్ అందుబాటుకు రిసెప్షన్ నిర్ధారణ అవసరం',
    toneClass: 'border-gold-brand/40 bg-gold-brand/10 text-navy-brand',
    kind: 'pending',
  },
  verified_slot_available: {
    labelEn: 'Verified available slot',
    labelTe: 'ధృవీకరించబడిన స్లాట్ అందుబాటులో ఉంది',
    toneClass: 'border-emerald-brand/35 bg-sage-brand text-navy-brand',
    kind: 'ok',
  },
  temporarily_unavailable: {
    labelEn: 'Temporarily unavailable',
    labelTe: 'తాత్కాలికంగా అందుబాటులో లేరు',
    toneClass: 'border-emergency-red/30 bg-emergency-soft text-navy-brand',
    kind: 'blocked',
  },
};

export interface ConsultantAvailabilityPanelProps {
  consultant: ConsultantPublicDTO;
  scheduleRules: ReadonlyArray<ConsultantScheduleRule>;
  scheduleExceptions: ReadonlyArray<ConsultantScheduleException>;
}

/**
 * Interactive consultant availability interface powered by Asia/Kolkata schedule rules
 * and exception precedence. Never fabricates live availability or confirms bookings.
 */
export function ConsultantAvailabilityPanel({
  consultant,
  scheduleRules,
  scheduleExceptions,
}: ConsultantAvailabilityPanelProps) {
  const { locale, dict } = useLanguage();
  const isTelugu = locale === 'te';

  const defaultDate = useMemo(() => getTodayIstIsoDate(), []);
  const [preferredDate, setPreferredDate] = useState(defaultDate);
  const [preferredSession, setPreferredSession] = useState<'morning' | 'evening'>('morning');
  const [consultationType, setConsultationType] = useState<ConsultationType>(
    consultant.consultationTypes[0] ?? 'in_person',
  );

  const availability = useMemo(
    () =>
      resolveConsultantAvailability({
        consultant,
        preferredDate,
        preferredSession,
        consultationType,
        scheduleRules,
        scheduleExceptions,
        hasVerifiedSlotBackend: false,
      }),
    [
      consultant,
      preferredDate,
      preferredSession,
      consultationType,
      scheduleRules,
      scheduleExceptions,
    ],
  );

  const statusMeta = AVAILABILITY_STATUS_META[availability.state];

  const handoffHref =
    createAppointmentBookingHandoffUrl({
      consultantId: consultant.id,
      specialitySlug: consultant.primarySpecialitySlug,
      preferredDate,
      preferredSession,
      consultationType,
    }) ?? '/appointments';

  return (
    <div className="grid grid-cols-1 gap-8 rounded-panel border border-emerald-deep bg-emerald-brand p-6 text-clinical-white sm:p-10 lg:grid-cols-12 lg:items-start">
      <div className="space-y-5 lg:col-span-5">
        <SectionHeading
          tone="light"
          eyebrow={dict.doctors.availabilityInformation}
          title={
            isTelugu
              ? `${consultant.displayName} — సంప్రదింపు అభ్యర్థన`
              : `Enquire about a consultation with ${consultant.displayName}`
          }
          subtitle={
            isTelugu
              ? 'మీకు అనుకూలమైన తేదీ మరియు సమయాన్ని ఎంచుకొని షెడ్యూల్ స్థితిని తనిఖీ చేయండి.'
              : 'Select your preferred date and OPD session to review general schedule guidance in India Standard Time (Asia/Kolkata).'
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
          <p className="mt-3 border-t border-ivory-brand/15 pt-2.5 text-caption text-ivory-brand/85">
            {isTelugu
              ? 'ప్రతి వైద్యుని వ్యక్తిగత సమయాలు మారవచ్చు. ఆసుపత్రికి వచ్చే ముందు దయచేసి అందుబాటును నిర్ధారించుకోండి.'
              : 'Individual consultant timings may vary. Please confirm availability before your visit.'}
          </p>
        </div>
      </div>

      <div className="lg:col-span-7">
        <div className="space-y-5 rounded-panel border border-border-hairline bg-clinical-white p-6 text-ink-primary sm:p-8">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <FormField
              label={isTelugu ? 'కోరుకున్న తేదీ (IST)' : 'Preferred Date (IST)'}
              hint={
                isTelugu ? 'సోమవారం నుండి శనివారం' : 'Monday to Saturday (Asia/Kolkata)'
              }
            >
              {(fieldProps) => (
                <DateSelect
                  id={fieldProps.id}
                  value={preferredDate}
                  onChange={(event) => setPreferredDate(event.target.value)}
                />
              )}
            </FormField>

            <FormField label={isTelugu ? 'ఓపీడీ సెషన్' : 'Preferred Session'}>
              {(fieldProps) => (
                <Select
                  id={fieldProps.id}
                  value={preferredSession}
                  onChange={(event) =>
                    setPreferredSession(event.target.value as 'morning' | 'evening')
                  }
                  options={HOSPITAL_CONFIG.opdSchedule.sessions.map((session) => ({
                    value: session.id,
                    label: `${session.label[locale]} (${session.displayRange[locale]})`,
                  }))}
                />
              )}
            </FormField>
          </div>

          <FormField
            label={isTelugu ? 'సంప్రదింపు విధానం' : 'Consultation Type'}
          >
            {(fieldProps) => (
              <Select
                id={fieldProps.id}
                value={consultationType}
                onChange={(event) =>
                  setConsultationType(event.target.value as ConsultationType)
                }
                options={consultant.consultationTypes.map((type) => ({
                  value: type,
                  label: CONSULTATION_TYPE_LABELS[type][locale],
                }))}
              />
            )}
          </FormField>

          <div
            role="status"
            aria-live="polite"
            className={cn('rounded-editorial border p-4 sm:p-5', statusMeta.toneClass)}
          >
            <div className="flex items-start gap-3">
              {statusMeta.kind === 'ok' ? (
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-brand"
                  aria-hidden="true"
                />
              ) : statusMeta.kind === 'pending' ? (
                <Clock
                  className="mt-0.5 h-5 w-5 shrink-0 text-gold-ink"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-emergency-red"
                  aria-hidden="true"
                />
              )}

              <div className="space-y-1">
                <p className="font-heading text-body-sm font-semibold text-navy-brand">
                  {isTelugu ? statusMeta.labelTe : statusMeta.labelEn}
                </p>
                {availability.effectiveWindowLabel && (
                  <p className="text-caption font-semibold text-emerald-brand">
                    {availability.effectiveWindowLabel}
                  </p>
                )}
                <p className="text-body-sm text-ink-secondary">
                  {availability.message[locale]}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {availability.canRequestAppointment && consultant.appointmentRequestEligible && (
              <NavigationAction
                routeKey="appointments"
                href={handoffHref}
                label={`${consultant.displayName} — ${dict.doctors.requestAppointment}`}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-editorial bg-emerald-brand px-6 py-2.5 text-body-sm font-semibold text-clinical-white transition-colors hover:bg-emerald-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
              >
                <Calendar className="h-4 w-4 text-gold-brand" aria-hidden="true" />
                <span>{dict.doctors.requestAppointment}</span>
              </NavigationAction>
            )}

            <a
              href={HOSPITAL_CONFIG.contact.telHref}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated px-5 py-2.5 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand hover:text-emerald-brand"
            >
              <Phone className="h-4 w-4 text-emerald-brand" aria-hidden="true" />
              <span>
                {dict.doctors.contactReception}: {HOSPITAL_CONFIG.contact.primaryDisplay}
              </span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
