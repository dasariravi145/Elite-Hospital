'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import {
  RECEPTION_ASSISTED_REQUEST_SOURCES,
  type ConsultationSessionPreference,
  type ConsultationTypeCode,
  type PublicAppointmentDTO,
  type ReceptionAssistedRequestSource,
} from '@/domain/appointments/types';
import { REQUEST_SOURCE_LABELS } from '@/domain/appointments/reception-rules';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import { createReceptionAssistedAppointmentApi } from '@/lib/api/admin-reception-contracts';
import type { SpecialitySlug } from '@/types/hospital';
import type { Locale, LocalizedText } from '@/types/i18n';
import { Button } from '@/components/ui/button';

export interface NewAssistedBookingFormProps {
  readonly defaultIstDate: string;
  readonly specialities: ReadonlyArray<{
    readonly id: string;
    readonly slug: string;
    readonly name: LocalizedText;
  }>;
  readonly consultants: ReadonlyArray<{
    readonly id: string;
    readonly displayName: string;
    readonly primarySpecialityId: string;
    readonly additionalSpecialityIds: ReadonlyArray<string>;
  }>;
}

function makeClientIdempotencyKey(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return (
    'rec-' +
    Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  );
}

export function NewAssistedBookingForm({
  defaultIstDate,
  specialities,
  consultants,
}: NewAssistedBookingFormProps) {
  const { locale } = useLanguage();

  const [requestSource, setRequestSource] =
    useState<ReceptionAssistedRequestSource>('RECEPTION');
  const [patientFullName, setPatientFullName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<Locale>('en');
  const [isRepresentedPatient, setIsRepresentedPatient] = useState(false);
  const [representativeName, setRepresentativeName] = useState('');
  const [representativeRelationship, setRepresentativeRelationship] = useState<
    'parent' | 'guardian' | 'family_carer' | 'authorised_representative'
  >('family_carer');
  const [specialitySlug, setSpecialitySlug] = useState<SpecialitySlug>(
    (specialities[0]?.slug as SpecialitySlug) ?? 'general-medicine',
  );
  const [requestedConsultantId, setRequestedConsultantId] = useState('');
  const [consultationType, setConsultationType] =
    useState<ConsultationTypeCode>('in_person');
  const [preferredDate, setPreferredDate] = useState(defaultIstDate);
  const [preferredSession, setPreferredSession] =
    useState<ConsultationSessionPreference>('MORNING');
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);

  const [idempotencyKey, setIdempotencyKey] = useState(makeClientIdempotencyKey);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdResult, setCreatedResult] =
    useState<PublicAppointmentDTO | null>(null);

  const activeSpec = specialities.find((s) => s.slug === specialitySlug);
  const filteredConsultants = activeSpec
    ? consultants.filter(
        (c) =>
          c.primarySpecialityId === activeSpec.id ||
          c.additionalSpecialityIds.includes(activeSpec.id),
      )
    : consultants;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!privacyAcknowledged) {
      setErrorMsg(
        'Patient or representative verbal/written notice acknowledgement must be confirmed before recording.',
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const created = await createReceptionAssistedAppointmentApi({
        idempotencyKey,
        patientFullName: patientFullName.trim(),
        patientPhone: patientPhone.trim(),
        patientEmail: patientEmail.trim() || undefined,
        isRepresentedPatient,
        representativeName: isRepresentedPatient
          ? representativeName.trim()
          : undefined,
        representativeRelationship: isRepresentedPatient
          ? representativeRelationship
          : undefined,
        specialitySlug,
        requestedConsultantId: requestedConsultantId || null,
        consultationType,
        requestSource,
        preferredDate,
        preferredSession,
        preferredLanguage,
        privacyAcknowledged: true,
        privacyPolicyVersionTag: 'v1.0',
      });
      setCreatedResult(created);
    } catch (err) {
      setErrorMsg(mapAdminApiError(err, locale).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (createdResult) {
    return (
      <div className="rounded-panel border border-emerald-brand/30 bg-clinical-white p-6 shadow-editorial">
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 h-6 w-6 shrink-0 text-emerald-brand"
            aria-hidden="true"
          />
          <div>
            <h2 className="font-heading text-title-sm font-semibold text-navy-brand">
              Assisted Consultation Request Recorded
            </h2>
            <p className="mt-1 text-body-sm text-ink-secondary">
              Reference Code:{' '}
              <span className="font-mono font-semibold text-navy-brand">
                {createdResult.referenceCode}
              </span>{' '}
              · Status: {createdResult.status}
            </p>
            <p className="mt-2 text-caption text-ink-muted">
              Note: Assisted requests enter reception verification cleanly without assuming automatic slot confirmation. Confirm a consultant and time from the appointments directory.
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/admin/appointments/requests"
                className="inline-flex min-h-[42px] items-center rounded-editorial bg-emerald-brand px-4 py-2 text-body-sm font-semibold text-clinical-white hover:bg-emerald-dark"
              >
                Open Requests Queue
              </Link>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => {
                  setCreatedResult(null);
                  setPatientFullName('');
                  setPatientPhone('');
                  setPatientEmail('');
                  setPrivacyAcknowledged(false);
                  setIdempotencyKey(makeClientIdempotencyKey());
                }}
              >
                Record Another Request
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-panel border border-border-hairline bg-clinical-white p-6 shadow-editorial"
    >
      {errorMsg && (
        <div
          role="alert"
          className="rounded-editorial border border-emergency-red/30 bg-emergency-soft p-4 text-body-sm text-navy-brand"
        >
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label
            htmlFor="assisted-source"
            className="block text-caption font-semibold text-navy-brand"
          >
            Booking Origin Source *
          </label>
          <select
            id="assisted-source"
            value={requestSource}
            onChange={(e) =>
              setRequestSource(e.target.value as ReceptionAssistedRequestSource)
            }
            className="mt-1 min-h-[42px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
          >
            {RECEPTION_ASSISTED_REQUEST_SOURCES.map((src) => (
              <option key={src} value={src}>
                {REQUEST_SOURCE_LABELS[src]?.[locale] ?? src}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="assisted-lang"
            className="block text-caption font-semibold text-navy-brand"
          >
            Preferred Communication Language
          </label>
          <select
            id="assisted-lang"
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value as Locale)}
            className="mt-1 min-h-[42px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
          >
            <option value="en">English (en)</option>
            <option value="te">తెలుగు (te)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="assisted-name"
            className="block text-caption font-semibold text-navy-brand"
          >
            Patient Full Name *
          </label>
          <input
            id="assisted-name"
            type="text"
            required
            value={patientFullName}
            onChange={(e) => setPatientFullName(e.target.value)}
            placeholder="Minimum contact name only"
            className="mt-1 min-h-[42px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
          />
        </div>

        <div>
          <label
            htmlFor="assisted-phone"
            className="block text-caption font-semibold text-navy-brand"
          >
            Mobile Number (India 10-digit) *
          </label>
          <input
            id="assisted-phone"
            type="tel"
            required
            value={patientPhone}
            onChange={(e) => setPatientPhone(e.target.value)}
            placeholder="9876543210"
            className="mt-1 min-h-[42px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
          />
        </div>

        <div>
          <label
            htmlFor="assisted-email"
            className="block text-caption font-semibold text-navy-brand"
          >
            Optional Email
          </label>
          <input
            id="assisted-email"
            type="email"
            value={patientEmail}
            onChange={(e) => setPatientEmail(e.target.value)}
            placeholder="patient@example.com"
            className="mt-1 min-h-[42px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
          />
        </div>

        <div className="flex items-end pb-2">
          <label className="inline-flex items-center gap-2 text-body-sm text-navy-brand">
            <input
              type="checkbox"
              checked={isRepresentedPatient}
              onChange={(e) => setIsRepresentedPatient(e.target.checked)}
              className="h-4 w-4 rounded border-border-hairline text-emerald-brand"
            />
            <span>Assisted by Guardian / Family Caregiver</span>
          </label>
        </div>

        {isRepresentedPatient && (
          <>
            <div>
              <label
                htmlFor="assisted-rep-name"
                className="block text-caption font-semibold text-navy-brand"
              >
                Representative Full Name *
              </label>
              <input
                id="assisted-rep-name"
                type="text"
                required
                value={representativeName}
                onChange={(e) => setRepresentativeName(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
              />
            </div>

            <div>
              <label
                htmlFor="assisted-rep-rel"
                className="block text-caption font-semibold text-navy-brand"
              >
                Representative Relationship
              </label>
              <select
                id="assisted-rep-rel"
                value={representativeRelationship}
                onChange={(e) =>
                  setRepresentativeRelationship(
                    e.target.value as
                      | 'parent'
                      | 'guardian'
                      | 'family_carer'
                      | 'authorised_representative',
                  )
                }
                className="mt-1 min-h-[42px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
              >
                <option value="parent">Parent</option>
                <option value="guardian">Legal Guardian</option>
                <option value="family_carer">Family Carer</option>
                <option value="authorised_representative">
                  Authorised Representative
                </option>
              </select>
            </div>
          </>
        )}

        <div>
          <label
            htmlFor="assisted-spec"
            className="block text-caption font-semibold text-navy-brand"
          >
            Medical Speciality *
          </label>
          <select
            id="assisted-spec"
            value={specialitySlug}
            onChange={(e) => {
              setSpecialitySlug(e.target.value as SpecialitySlug);
              setRequestedConsultantId('');
            }}
            className="mt-1 min-h-[42px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
          >
            {specialities.map((sp) => (
              <option key={sp.id} value={sp.slug}>
                {sp.name[locale]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="assisted-consultant"
            className="block text-caption font-semibold text-navy-brand"
          >
            Requested Consultant (Optional)
          </label>
          <select
            id="assisted-consultant"
            value={requestedConsultantId}
            onChange={(e) => setRequestedConsultantId(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
          >
            <option value="">General Speciality Queue (Assign at Review)</option>
            {filteredConsultants.map((c) => (
              <option key={c.id} value={c.id}>
                {c.displayName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="assisted-type"
            className="block text-caption font-semibold text-navy-brand"
          >
            Consultation Type
          </label>
          <select
            id="assisted-type"
            value={consultationType}
            onChange={(e) =>
              setConsultationType(e.target.value as ConsultationTypeCode)
            }
            className="mt-1 min-h-[42px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
          >
            <option value="in_person">In-Person OPD</option>
            <option value="follow_up">Follow-Up Review</option>
            <option value="online">Online Consultation (Where Eligible)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="assisted-date"
            className="block text-caption font-semibold text-navy-brand"
          >
            Preferred Date (Mon–Sat IST) *
          </label>
          <input
            id="assisted-date"
            type="date"
            required
            value={preferredDate}
            onChange={(e) => setPreferredDate(e.target.value)}
            className="mt-1 min-h-[42px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
          />
        </div>

        <div>
          <label
            htmlFor="assisted-session"
            className="block text-caption font-semibold text-navy-brand"
          >
            Preferred Session *
          </label>
          <select
            id="assisted-session"
            value={preferredSession}
            onChange={(e) =>
              setPreferredSession(e.target.value as ConsultationSessionPreference)
            }
            className="mt-1 min-h-[42px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm text-navy-brand"
          >
            <option value="MORNING">Morning OPD (9:30 AM – 1:30 PM)</option>
            <option value="EVENING">Evening OPD (4:00 PM – 7:30 PM)</option>
            <option value="ANY_APPROVED_SESSION">Any Approved Session</option>
          </select>
        </div>
      </div>

      <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-4">
        <label className="flex items-start gap-2.5 text-body-sm text-navy-brand">
          <input
            type="checkbox"
            checked={privacyAcknowledged}
            onChange={(e) => setPrivacyAcknowledged(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-border-hairline text-emerald-brand"
          />
          <span>
            Confirm that the hospital privacy notice (v1.0) was explained to the patient or authorised caregiver for appointment coordination only, excluding Aadhaar, PAN, or clinical records.
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-hairline pt-4">
        <Link
          href="/admin/appointments"
          className="inline-flex min-h-[42px] items-center rounded-editorial border border-border-hairline px-4 py-2 text-body-sm font-semibold text-navy-brand hover:border-emerald-brand"
        >
          Back to Directory
        </Link>
        <Button type="submit" variant="primary" size="md" isLoading={submitting}>
          Record Appointment Request
        </Button>
      </div>
    </form>
  );
}
