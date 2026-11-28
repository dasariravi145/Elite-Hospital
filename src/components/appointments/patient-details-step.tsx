'use client';

import { ShieldCheck } from 'lucide-react';
import { APPOINTMENT_BOOKING_COPY } from '@/features/appointments/appointment-localisation';
import type {
  BookingStepErrorItem,
  CommunicationPreferenceState,
  PatientContactDetailsState,
  RepresentativeRelationCode,
} from '@/features/appointments/booking-state';
import type { PublicBookingConfigurationDTO } from '@/lib/api/client-contracts';
import type { Locale } from '@/types/i18n';
import { FormField, Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

export interface PatientDetailsStepProps {
  readonly patientDetails: PatientContactDetailsState;
  readonly communicationPreferences: CommunicationPreferenceState;
  readonly honeypot: string;
  readonly bookingConfig: PublicBookingConfigurationDTO | null;
  readonly fieldErrors: ReadonlyArray<BookingStepErrorItem>;
  readonly locale: Locale;
  readonly onUpdatePatientDetails: (patch: Partial<PatientContactDetailsState>) => void;
  readonly onUpdateCommPreferences: (patch: Partial<CommunicationPreferenceState>) => void;
  readonly onChangeHoneypot: (value: string) => void;
}

const RELATIONSHIP_OPTIONS: ReadonlyArray<{
  readonly value: RepresentativeRelationCode;
  readonly en: string;
  readonly te: string;
}> = [
  { value: 'parent', en: 'Parent', te: 'తల్లిదండ్రులు' },
  { value: 'guardian', en: 'Legal Guardian', te: 'సంరక్షకులు' },
  { value: 'family_carer', en: 'Family Member / Carer', te: 'కుటుంబ సభ్యులు' },
  {
    value: 'authorised_representative',
    en: 'Authorised Representative',
    te: 'అధికారిక ప్రతినిధి',
  },
];

/**
 * Step 03 — Your Details:
 * Collects minimum required contact fields supporting Unicode Telugu/English names,
 * India-friendly telephone numbers, optional email, parent/guardian submission,
 * and strictly separates operational messaging channels from optional announcements.
 */
export function PatientDetailsStep({
  patientDetails,
  communicationPreferences,
  honeypot,
  bookingConfig,
  fieldErrors,
  locale,
  onUpdatePatientDetails,
  onUpdateCommPreferences,
  onChangeHoneypot,
}: PatientDetailsStepProps) {
  const isTe = locale === 'te';
  const approvedSet = new Set(bookingConfig?.approvedCommunicationOptions ?? ['phone_call']);

  const smsOperational = approvedSet.has('sms');
  const emailOperational = approvedSet.has('email');
  const whatsappOperational = approvedSet.has('whatsapp');

  const getFieldError = (fieldName: string): string | undefined =>
    fieldErrors.find((e) => e.field === fieldName)?.message;

  return (
    <div className="space-y-7">
      <div className="space-y-2">
        <h3 className="font-heading text-title-sm font-semibold text-navy-brand">
          {APPOINTMENT_BOOKING_COPY.step3.heading[locale]}
        </h3>

        <div
          role="note"
          className="flex items-start gap-2.5 rounded-editorial border border-emerald-brand/25 bg-sage-brand/45 p-3.5 text-caption text-ink-secondary"
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-brand" aria-hidden="true" />
          <span>{APPOINTMENT_BOOKING_COPY.step3.minimisationNotice[locale]}</span>
        </div>
      </div>

      {/* Patient / Guardian Toggle */}
      <div className="space-y-4">
        <label className="flex cursor-pointer items-start gap-3 rounded-editorial border border-border-hairline bg-ivory-elevated p-3.5 text-body-sm text-navy-brand">
          <input
            type="checkbox"
            checked={patientDetails.isRepresentedPatient}
            onChange={(e) =>
              onUpdatePatientDetails({ isRepresentedPatient: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-border-hairline text-emerald-brand focus:ring-emerald-brand"
          />
          <span>{APPOINTMENT_BOOKING_COPY.step3.representedLabel[locale]}</span>
        </label>

        {patientDetails.isRepresentedPatient && (
          <div className="grid grid-cols-1 gap-4 rounded-panel border border-border-hairline bg-ivory-elevated p-4 sm:grid-cols-2">
            <FormField
              id="booking-representative-name"
              label={APPOINTMENT_BOOKING_COPY.step3.representativeNameLabel[locale]}
              required
              error={getFieldError('representativeName')}
            >
              {(props) => (
                <Input
                  {...props}
                  value={patientDetails.representativeName}
                  maxLength={120}
                  autoComplete="name"
                  hasError={Boolean(getFieldError('representativeName'))}
                  onChange={(e) =>
                    onUpdatePatientDetails({ representativeName: e.target.value })
                  }
                />
              )}
            </FormField>

            <FormField
              id="booking-representative-relation"
              label={APPOINTMENT_BOOKING_COPY.step3.representativeRelationLabel[locale]}
              required
            >
              {(props) => (
                <Select
                  {...props}
                  value={patientDetails.representativeRelationship}
                  onChange={(e) =>
                    onUpdatePatientDetails({
                      representativeRelationship: e.target.value as RepresentativeRelationCode,
                    })
                  }
                  options={RELATIONSHIP_OPTIONS.map((opt) => ({
                    value: opt.value,
                    label: opt[locale],
                  }))}
                />
              )}
            </FormField>
          </div>
        )}
      </div>

      {/* Core Minimal Contact Inputs */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField
          id="booking-patient-name"
          label={APPOINTMENT_BOOKING_COPY.step3.patientNameLabel[locale]}
          required
          hint={APPOINTMENT_BOOKING_COPY.step3.patientNameHint[locale]}
          error={getFieldError('patientFullName')}
        >
          {(props) => (
            <Input
              {...props}
              value={patientDetails.patientFullName}
              maxLength={120}
              autoComplete="name"
              hasError={Boolean(getFieldError('patientFullName'))}
              onChange={(e) =>
                onUpdatePatientDetails({ patientFullName: e.target.value })
              }
            />
          )}
        </FormField>

        <FormField
          id="booking-patient-phone"
          label={APPOINTMENT_BOOKING_COPY.step3.phoneLabel[locale]}
          required
          hint={APPOINTMENT_BOOKING_COPY.step3.phoneHint[locale]}
          error={getFieldError('patientPhone')}
        >
          {(props) => (
            <Input
              {...props}
              type="tel"
              inputMode="tel"
              maxLength={20}
              autoComplete="tel"
              value={patientDetails.patientPhone}
              hasError={Boolean(getFieldError('patientPhone'))}
              onChange={(e) => onUpdatePatientDetails({ patientPhone: e.target.value })}
            />
          )}
        </FormField>

        <FormField
          id="booking-patient-email"
          label={APPOINTMENT_BOOKING_COPY.step3.emailLabel[locale]}
          hint={
            isTe
              ? 'ఫోన్ నంబర్ సరిపోతే ఇమెయిల్ తప్పనిసరి కాదు.'
              : 'Optional — telephone contact is sufficient if preferred.'
          }
          error={getFieldError('patientEmail')}
        >
          {(props) => (
            <Input
              {...props}
              type="email"
              inputMode="email"
              maxLength={160}
              autoComplete="email"
              value={patientDetails.patientEmail}
              hasError={Boolean(getFieldError('patientEmail'))}
              onChange={(e) => onUpdatePatientDetails({ patientEmail: e.target.value })}
            />
          )}
        </FormField>

        <FormField
          id="booking-preferred-language"
          label={APPOINTMENT_BOOKING_COPY.step3.languageLabel[locale]}
          required
        >
          {(props) => (
            <Select
              {...props}
              value={patientDetails.preferredLanguage}
              onChange={(e) =>
                onUpdatePatientDetails({
                  preferredLanguage: e.target.value as Locale,
                })
              }
              options={[
                { value: 'en', label: 'English' },
                { value: 'te', label: 'తెలుగు (Telugu)' },
              ]}
            />
          )}
        </FormField>
      </div>

      {/* Honest Approved Communication Preferences */}
      <fieldset className="space-y-3 border-t border-border-hairline pt-6">
        <legend className="font-heading text-body font-semibold text-navy-brand">
          {APPOINTMENT_BOOKING_COPY.step3.commHeading[locale]}
        </legend>

        <p className="text-caption text-ink-muted">
          {APPOINTMENT_BOOKING_COPY.step3.providerUnavailableNote[locale]}
        </p>

        <div className="space-y-2.5 text-body-sm text-navy-brand">
          <label className="flex items-start gap-2.5">
            <input
              type="checkbox"
              checked={communicationPreferences.allowPhoneCalls}
              onChange={(e) =>
                onUpdateCommPreferences({ allowPhoneCalls: e.target.checked })
              }
              className="mt-1 h-4 w-4 rounded border-border-hairline text-emerald-brand focus:ring-emerald-brand"
            />
            <span>{APPOINTMENT_BOOKING_COPY.step3.phoneCallPrefLabel[locale]}</span>
          </label>

          {smsOperational && (
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={communicationPreferences.allowSms}
                onChange={(e) =>
                  onUpdateCommPreferences({ allowSms: e.target.checked })
                }
                className="mt-1 h-4 w-4 rounded border-border-hairline text-emerald-brand focus:ring-emerald-brand"
              />
              <span>{APPOINTMENT_BOOKING_COPY.step3.smsPrefLabel[locale]}</span>
            </label>
          )}

          {emailOperational && (
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={communicationPreferences.allowEmail}
                onChange={(e) =>
                  onUpdateCommPreferences({ allowEmail: e.target.checked })
                }
                className="mt-1 h-4 w-4 rounded border-border-hairline text-emerald-brand focus:ring-emerald-brand"
              />
              <span>{APPOINTMENT_BOOKING_COPY.step3.emailPrefLabel[locale]}</span>
            </label>
          )}

          {whatsappOperational && (
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={communicationPreferences.allowWhatsappTransactional}
                onChange={(e) =>
                  onUpdateCommPreferences({
                    allowWhatsappTransactional: e.target.checked,
                  })
                }
                className="mt-1 h-4 w-4 rounded border-border-hairline text-emerald-brand focus:ring-emerald-brand"
              />
              <span>{APPOINTMENT_BOOKING_COPY.step3.whatsappPrefLabel[locale]}</span>
            </label>
          )}
        </div>

        {/* Unchecked & decoupled optional announcements */}
        <div className="mt-4 rounded-editorial border border-border-hairline bg-ivory-elevated p-3.5">
          <label className="flex items-start gap-2.5 text-caption text-ink-secondary">
            <input
              type="checkbox"
              checked={communicationPreferences.allowMarketingCommunications}
              onChange={(e) =>
                onUpdateCommPreferences({
                  allowMarketingCommunications: e.target.checked,
                })
              }
              className="mt-0.5 h-4 w-4 rounded border-border-hairline text-emerald-brand focus:ring-emerald-brand"
            />
            <span>{APPOINTMENT_BOOKING_COPY.step3.optionalUpdatesLabel[locale]}</span>
          </label>
        </div>
      </fieldset>

      {/* Deterministic non-visual anti-bot trap (ignored by keyboard & screen readers) */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="booking-website-field">Website</label>
        <input
          id="booking-website-field"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => onChangeHoneypot(e.target.value)}
        />
      </div>
    </div>
  );
}
