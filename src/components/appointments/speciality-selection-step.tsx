'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Phone, Search, UserCheck, Users } from 'lucide-react';
import { HOSPITAL_CONFIG } from '@/config/hospital';
import type { ConsultationTypeCode } from '@/domain/appointments/types';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import type {
  PublicBookingConfigurationDTO,
  PublicSpecialityClientItem,
} from '@/lib/api/client-contracts';
import { cn } from '@/lib/cn';
import type { ConsultantPublicDTO } from '@/types/consultants';
import type { SpecialitySlug } from '@/types/hospital';
import type { Locale } from '@/types/i18n';
import { ConsultantPortrait } from '@/components/doctors/consultant-portrait';
import { SpecialityIcon } from '@/components/medical/speciality-icon';
import { Input } from '@/components/ui/input';

export interface SpecialitySelectionStepProps {
  readonly specialities: ReadonlyArray<PublicSpecialityClientItem>;
  readonly selectedSpecialitySlug: SpecialitySlug | null;
  readonly consultants: ReadonlyArray<ConsultantPublicDTO>;
  readonly consultantsLoading: boolean;
  readonly selectedConsultantId: string | null;
  readonly consultationType: ConsultationTypeCode;
  readonly bookingConfig: PublicBookingConfigurationDTO | null;
  readonly locale: Locale;
  readonly onSelectSpeciality: (slug: SpecialitySlug) => void;
  readonly onSelectConsultant: (consultant: ConsultantPublicDTO | null) => void;
  readonly onSelectConsultationType: (type: ConsultationTypeCode) => void;
}

/**
 * Step 01 — Choose Your Care:
 * - Backend-approved active specialities with searchable filter
 * - Verified published consultants (never fabricating unverified doctors) + "No specific consultant preference."
 * - Intentional honest empty state when zero verified profiles exist for a department
 * - Consultation type selector filtered strictly by backend feature configuration
 */
export function SpecialitySelectionStep({
  specialities,
  selectedSpecialitySlug,
  consultants,
  consultantsLoading,
  selectedConsultantId,
  consultationType,
  bookingConfig,
  locale,
  onSelectSpeciality,
  onSelectConsultant,
  onSelectConsultationType,
}: SpecialitySelectionStepProps) {
  const isTe = locale === 'te';
  const [searchQuery, setSearchQuery] = useState('');

  const eligibleSpecialities = useMemo(
    () => specialities.filter((s) => s.appointmentRequestEligible),
    [specialities],
  );

  const visibleSpecialities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return eligibleSpecialities;
    return eligibleSpecialities.filter(
      (s) =>
        s.nameEn.toLowerCase().includes(q) ||
        s.nameTe.toLowerCase().includes(q) ||
        s.shortDescriptionEn.toLowerCase().includes(q),
    );
  }, [eligibleSpecialities, searchQuery]);

  const selectedConsultant = useMemo(
    () => consultants.find((c) => c.id === selectedConsultantId) ?? null,
    [consultants, selectedConsultantId],
  );

  const availableConsultationTypes = useMemo<ReadonlyArray<ConsultationTypeCode>>(() => {
    const baseAllowed = bookingConfig?.supportedConsultationTypes ?? ['in_person', 'follow_up'];
    const filtered = baseAllowed.filter((type) => {
      if (type === 'online' && !bookingConfig?.onlineConsultationEnabled) {
        return false;
      }
      if (!selectedConsultant) {
        return true;
      }
      if (type === 'online' && !selectedConsultant.onlineConsultationEligible) {
        return false;
      }
      return selectedConsultant.consultationTypes.includes(type);
    });
    return filtered.length > 0 ? filtered : ['in_person'];
  }, [bookingConfig, selectedConsultant]);

  return (
    <div className="space-y-8">
      {/* 1. Medical Speciality Selection */}
      <fieldset className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <legend className="font-heading text-title-sm font-semibold text-navy-brand">
              {APPOINTMENT_BOOKING_COPY.step1.specialityHeading[locale]}
            </legend>
            <p className="mt-1 text-body-sm text-ink-secondary">
              {isTe
                ? 'ఆమోదించబడిన వైద్య విభాగాలలో ఒకదాన్ని ఎంచుకోండి.'
                : 'Select one of Elite Hospital’s approved medical departments.'}
            </p>
          </div>

          <div className="w-full sm:w-64">
            <label htmlFor="speciality-filter-input" className="sr-only">
              {APPOINTMENT_BOOKING_COPY.step1.specialitySearchLabel[locale]}
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                id="speciality-filter-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={APPOINTMENT_BOOKING_COPY.step1.specialitySearchPlaceholder[locale]}
                className="min-h-[42px] pl-9 text-body-sm"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visibleSpecialities.map((spec) => {
            const isSelected = selectedSpecialitySlug === spec.slug;
            const labelText = isTe ? spec.nameTe : spec.nameEn;
            const descText = isTe ? spec.shortDescriptionTe : spec.shortDescriptionEn;
            const inputId = `spec-radio-${spec.slug}`;

            return (
              <label
                key={spec.slug}
                htmlFor={inputId}
                className={cn(
                  'relative flex cursor-pointer items-start gap-3.5 rounded-panel border p-4 transition-colors focus-within:ring-2 focus-within:ring-emerald-brand',
                  isSelected
                    ? 'border-emerald-brand bg-sage-brand/45'
                    : 'border-border-hairline bg-clinical-white hover:border-emerald-brand/50',
                )}
              >
                <input
                  id={inputId}
                  type="radio"
                  name="booking-speciality"
                  value={spec.slug}
                  checked={isSelected}
                  onChange={() => onSelectSpeciality(spec.slug)}
                  className="sr-only"
                />

                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-editorial',
                    isSelected
                      ? 'bg-emerald-brand text-clinical-white'
                      : 'bg-ivory-brand text-emerald-brand',
                  )}
                >
                  <SpecialityIcon slug={spec.slug} className="h-5 w-5" />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-heading text-body font-semibold text-navy-brand">
                      {labelText}
                    </span>
                    {isSelected && (
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-emerald-brand"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span className="mt-1 block text-caption text-ink-secondary">{descText}</span>
                </span>
              </label>
            );
          })}
        </div>

        {visibleSpecialities.length === 0 && (
          <p className="rounded-editorial border border-border-hairline bg-ivory-elevated p-4 text-body-sm text-ink-secondary">
            {isTe
              ? 'మీ శోధనకు సరిపోయే విభాగం లేదు. దయచేసి శోధనను క్లియర్ చేయండి లేదా రిసెప్షన్‌కు కాల్ చేయండి.'
              : 'No medical speciality matched your filter. Clear the filter or call reception for department guidance.'}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-hairline bg-ivory-elevated px-4 py-3 text-body-sm">
          <div>
            <span className="font-semibold text-navy-brand">
              {APPOINTMENT_BOOKING_COPY.step1.unsureHelpTitle[locale]}
            </span>{' '}
            <span className="text-ink-secondary">
              {APPOINTMENT_BOOKING_COPY.step1.unsureHelpBody[locale]}
            </span>
          </div>
          <a
            href={HOSPITAL_CONFIG.contact.telHref}
            className="inline-flex min-h-[38px] items-center gap-1.5 font-semibold text-emerald-brand hover:underline"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span>{HOSPITAL_CONFIG.contact.primaryDisplay}</span>
          </a>
        </div>
      </fieldset>

      {/* 2. Verified Consultant Selection (after speciality chosen) */}
      {selectedSpecialitySlug && (
        <fieldset className="space-y-4 border-t border-border-hairline pt-7">
          <div>
            <legend className="font-heading text-title-sm font-semibold text-navy-brand">
              {APPOINTMENT_BOOKING_COPY.step1.consultantHeading[locale]}
            </legend>
          </div>

          <div className="space-y-3">
            {/* Always offer "No specific consultant preference." */}
            <label
              htmlFor="consultant-radio-none"
              className={cn(
                'flex cursor-pointer items-start gap-3.5 rounded-panel border p-4 transition-colors focus-within:ring-2 focus-within:ring-emerald-brand',
                selectedConsultantId === null
                  ? 'border-emerald-brand bg-sage-brand/45'
                  : 'border-border-hairline bg-clinical-white hover:border-emerald-brand/50',
              )}
            >
              <input
                id="consultant-radio-none"
                type="radio"
                name="booking-consultant"
                value=""
                checked={selectedConsultantId === null}
                onChange={() => onSelectConsultant(null)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-editorial',
                  selectedConsultantId === null
                    ? 'bg-emerald-brand text-clinical-white'
                    : 'bg-ivory-brand text-emerald-brand',
                )}
              >
                <Users className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-heading text-body font-semibold text-navy-brand">
                    {APPOINTMENT_BOOKING_COPY.step1.noPreferenceTitle[locale]}
                  </span>
                  {selectedConsultantId === null && (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-emerald-brand"
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span className="mt-1 block text-caption text-ink-secondary">
                  {APPOINTMENT_BOOKING_COPY.step1.noPreferenceDesc[locale]}
                </span>
              </span>
            </label>

            {consultantsLoading ? (
              <div
                aria-live="polite"
                className="rounded-panel border border-border-hairline bg-ivory-elevated p-5 text-body-sm text-ink-secondary"
              >
                {isTe
                  ? 'ధృవీకరించబడిన వైద్యుల సమాచారం లోడ్ అవుతోంది...'
                  : 'Loading verified consultants for this speciality...'}
              </div>
            ) : consultants.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {consultants.map((doc) => {
                  const isDocSelected = selectedConsultantId === doc.id;
                  const docInputId = `consultant-radio-${doc.id}`;
                  return (
                    <div
                      key={doc.id}
                      className={cn(
                        'flex flex-col justify-between rounded-panel border p-4 transition-colors',
                        isDocSelected
                          ? 'border-emerald-brand bg-sage-brand/45'
                          : 'border-border-hairline bg-clinical-white hover:border-emerald-brand/50',
                      )}
                    >
                      <label htmlFor={docInputId} className="flex cursor-pointer items-start gap-3">
                        <input
                          id={docInputId}
                          type="radio"
                          name="booking-consultant"
                          value={doc.id}
                          checked={isDocSelected}
                          onChange={() => onSelectConsultant(doc)}
                          className="sr-only"
                        />

                        <div className="h-14 w-12 shrink-0 overflow-hidden rounded-editorial">
                          <ConsultantPortrait consultant={doc} locale={locale} className="h-full p-1" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-heading text-body font-semibold text-navy-brand">
                              {doc.displayName}
                            </span>
                            {isDocSelected && (
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          {doc.designation && (
                            <p className="text-caption font-medium text-ink-secondary">
                              {doc.designation[locale]}
                            </p>
                          )}
                          {doc.qualificationsSummary && (
                            <p className="mt-0.5 text-caption text-ink-muted">
                              {doc.qualificationsSummary}
                            </p>
                          )}
                        </div>
                      </label>

                      <div className="mt-3 flex items-center justify-between border-t border-border-hairline/70 pt-2.5 text-caption">
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-brand">
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isTe ? 'ధృవీకరించబడింది' : 'Verified Profile'}</span>
                        </span>
                        <Link
                          href={`/doctors/${doc.slug}`}
                          className="inline-flex items-center gap-1 font-semibold text-navy-brand underline-offset-4 hover:text-emerald-brand hover:underline"
                        >
                          <span>{APPOINTMENT_BOOKING_COPY.step1.viewProfile[locale]}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-panel border border-border-hairline bg-ivory-elevated p-5">
                <p className="font-heading text-body font-semibold text-navy-brand">
                  {APPOINTMENT_BOOKING_COPY.step1.emptyConsultantHeading[locale]}
                </p>
                <p className="mt-1.5 text-body-sm text-ink-secondary">
                  {APPOINTMENT_BOOKING_COPY.step1.emptyConsultantBody[locale]}
                </p>
              </div>
            )}
          </div>
        </fieldset>
      )}

      {/* 3. Consultation Type Selection */}
      <fieldset className="space-y-3 border-t border-border-hairline pt-7">
        <legend className="font-heading text-title-sm font-semibold text-navy-brand">
          {APPOINTMENT_BOOKING_COPY.step1.consultationTypeHeading[locale]}
        </legend>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {availableConsultationTypes.map((typeCode) => {
            const isSelected = consultationType === typeCode;
            const copy = APPOINTMENT_BOOKING_COPY.step1.consultationTypes[typeCode];
            const typeInputId = `consult-type-${typeCode}`;

            return (
              <label
                key={typeCode}
                htmlFor={typeInputId}
                className={cn(
                  'flex cursor-pointer items-start justify-between gap-3 rounded-panel border p-4 transition-colors focus-within:ring-2 focus-within:ring-emerald-brand',
                  isSelected
                    ? 'border-emerald-brand bg-sage-brand/45'
                    : 'border-border-hairline bg-clinical-white hover:border-emerald-brand/50',
                )}
              >
                <input
                  id={typeInputId}
                  type="radio"
                  name="consultation-type"
                  value={typeCode}
                  checked={isSelected}
                  onChange={() => onSelectConsultationType(typeCode)}
                  className="sr-only"
                />
                <span>
                  <span className="block font-heading text-body font-semibold text-navy-brand">
                    {copy.label[locale]}
                  </span>
                  <span className="mt-1 block text-caption text-ink-secondary">
                    {copy.description[locale]}
                  </span>
                </span>
                {isSelected && (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand"
                    aria-hidden="true"
                  />
                )}
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
