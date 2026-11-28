'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Pencil,
  PhoneCall,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import {
  NOTE_CATEGORY_LABELS,
  REQUEST_SOURCE_LABELS,
} from '@/domain/appointments/reception-rules';
import {
  APPOINTMENT_OPERATIONAL_NOTE_CATEGORIES,
  type AdminAppointmentDetailDTO,
  type AppointmentOperationalNoteCategory,
} from '@/domain/appointments/types';
import { ADMIN_UI_COPY } from '@/features/admin/admin-localisation';
import { mapAdminApiError } from '@/features/admin/admin-error-mapper';
import { useLanguage } from '@/hooks/use-language';
import {
  addAdminAppointmentNoteApi,
  cancelAdminAppointmentApi,
  checkInAdminAppointmentApi,
  completeAdminAppointmentApi,
  confirmAdminAppointmentApi,
  fetchAdminAppointmentDetail,
  patchAdminAppointmentAction,
  rescheduleAdminAppointmentApi,
  reviewAdminChangeRequestApi,
} from '@/lib/api/admin-reception-contracts';
import type { Locale } from '@/types/i18n';
import { AdminConfirmDialog } from '@/components/admin/admin-confirm-dialog';
import { Button } from '@/components/ui/button';
import { StatusIndicator } from '@/components/ui/badge';
import {
  AppointmentStatusBadge,
  QueueStatusBadge,
  formatIstTimestamp,
} from './appointment-status-badge';

export interface AppointmentDetailWorkspaceProps {
  readonly caller: AuthenticatedStaffContext;
  readonly initialDetail: AdminAppointmentDetailDTO;
  readonly consultants: ReadonlyArray<{
    readonly id: string;
    readonly displayName: string;
    readonly primarySpecialityId: string;
    readonly additionalSpecialityIds: ReadonlyArray<string>;
  }>;
}

export function AppointmentDetailWorkspace({
  caller,
  initialDetail,
  consultants,
}: AppointmentDetailWorkspaceProps) {
  const { locale } = useLanguage();
  const perms = new Set(caller.permissions);

  const [detail, setDetail] = useState(initialDetail);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    readonly tone: 'emerald' | 'emergency';
    readonly text: string;
  } | null>(null);

  // Confirm slot form
  const defaultConsultantId =
    detail.assignedConsultantId ??
    detail.requestedConsultantId ??
    consultants.find(
      (c) =>
        c.primarySpecialityId === detail.specialityId ||
        c.additionalSpecialityIds.includes(detail.specialityId),
    )?.id ??
    consultants[0]?.id ??
    '';

  const [assignConsultantId, setAssignConsultantId] = useState(defaultConsultantId);
  const [confirmConsultantId, setConfirmConsultantId] =
    useState(defaultConsultantId);
  const [confirmDate, setConfirmDate] = useState(detail.preferredDate);
  const [confirmSession, setConfirmSession] = useState<'morning' | 'evening'>(
    detail.preferredSession === 'EVENING' ? 'evening' : 'morning',
  );
  const [allocationMode, setAllocationMode] = useState<
    'exact_slot' | 'session_capacity'
  >('exact_slot');
  const [confirmStartTime, setConfirmStartTime] = useState('10:00');
  const [confirmEndTime, setConfirmEndTime] = useState('10:15');
  const [documentedReschedAccept, setDocumentedReschedAccept] = useState(false);

  // Reschedule Proposal form
  const [proposalConsultantId, setProposalConsultantId] =
    useState(defaultConsultantId);
  const [proposalDate, setProposalDate] = useState(detail.preferredDate);
  const [proposalSession, setProposalSession] = useState<'morning' | 'evening'>(
    'evening',
  );
  const [proposalStartTime, setProposalStartTime] = useState('16:30');
  const [proposalEndTime, setProposalEndTime] = useState('16:45');

  // Note form
  const [noteCategory, setNoteCategory] =
    useState<AppointmentOperationalNoteCategory>('reception_contact_attempt');
  const [noteText, setNoteText] = useState('');

  // Contact correction form
  const [editContactOpen, setEditContactOpen] = useState(false);
  const [contactFullName, setContactFullName] = useState(
    detail.patientContact.fullName,
  );
  const [contactPhone, setContactPhone] = useState(detail.patientContact.phoneE164);
  const [contactEmail, setContactEmail] = useState(detail.patientContact.email ?? '');
  const [contactLang, setContactLang] = useState<Locale>(
    detail.patientContact.preferredLanguage,
  );

  // Danger confirmation dialogs
  const [confirmDialog, setConfirmDialog] = useState<
    null | 'CANCELLED' | 'DECLINED' | 'NO_SHOW'
  >(null);

  const specialityConsultants = consultants.filter(
    (c) =>
      c.primarySpecialityId === detail.specialityId ||
      c.additionalSpecialityIds.includes(detail.specialityId),
  );
  const eligibleConsultants =
    specialityConsultants.length > 0 ? specialityConsultants : consultants;

  const canOperateNotes =
    perms.has('appointments.read') ||
    perms.has('appointments.review') ||
    perms.has('appointments.confirm') ||
    perms.has('appointments.reschedule') ||
    perms.has('appointments.cancel') ||
    perms.has('appointments.check_in');

  const runMutation = async (
    actionFn: () => Promise<AdminAppointmentDetailDTO>,
    successMsg: string,
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const updated = await actionFn();
      setDetail(updated);
      setContactFullName(updated.patientContact.fullName);
      setContactPhone(updated.patientContact.phoneE164);
      setContactEmail(updated.patientContact.email ?? '');
      setFeedback({ tone: 'emerald', text: successMsg });
    } catch (err) {
      setFeedback({
        tone: 'emergency',
        text: mapAdminApiError(err, locale).message,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void runMutation(
      () =>
        confirmAdminAppointmentApi(detail.id, {
          expectedVersion: detail.version,
          consultantId: confirmConsultantId,
          confirmedDate: confirmDate,
          sessionId: confirmSession,
          allocationMode,
          startTime24: confirmStartTime,
          endTime24: confirmEndTime,
          documentedReceptionConfirmation: documentedReschedAccept,
        }),
      'Consultation schedule confirmed and slot allocated cleanly.',
    );
  };

  const handleProposeReschedule = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void runMutation(
      () =>
        rescheduleAdminAppointmentApi(detail.id, {
          mode: 'propose',
          expectedAppointmentVersion: detail.version,
          proposedConsultantId: proposalConsultantId,
          proposedDate: proposalDate,
          proposedSession: proposalSession,
          allocationMode: 'exact_slot',
          startTime24: proposalStartTime,
          endTime24: proposalEndTime,
        }),
      'Alternative time proposal recorded. Existing confirmed bookings remain preserved until accepted.',
    );
  };

  const handleAddNote = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const note = await addAdminAppointmentNoteApi(detail.id, {
        noteCategory,
        noteText: noteText.trim(),
      });
      setDetail((prev) => ({
        ...prev,
        operationalNotes: [note, ...prev.operationalNotes],
      }));
      setNoteText('');
      setFeedback({ tone: 'emerald', text: 'Internal operational note saved.' });
    } catch (err) {
      setFeedback({
        tone: 'emergency',
        text: mapAdminApiError(err, locale).message,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveContactCorrection = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void runMutation(
      async () => {
        const updated = await patchAdminAppointmentAction(detail.id, {
          action: 'correct_patient_contact',
          expectedPatientVersion: detail.patientContact.version,
          fullName: contactFullName.trim(),
          phone: contactPhone.trim(),
          email: contactEmail.trim() || null,
          preferredLanguage: contactLang,
        });
        setEditContactOpen(false);
        return updated;
      },
      'Patient contact information updated safely.',
    );
  };

  const pendingProposals = detail.rescheduleProposals.filter(
    (p) => p.status === 'PENDING_PATIENT_RESPONSE',
  );
  const pendingChangeRequests = detail.changeRequests.filter(
    (c) => c.status === 'PENDING',
  );

  const isTerminal = ['COMPLETED', 'CANCELLED', 'DECLINED', 'NO_SHOW', 'EXPIRED'].includes(
    detail.status,
  );

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role={feedback.tone === 'emergency' ? 'alert' : 'status'}
          className={
            feedback.tone === 'emerald'
              ? 'rounded-editorial border border-emerald-brand/30 bg-emerald-brand/10 p-4 text-body-sm font-medium text-navy-brand'
              : 'rounded-editorial border border-emergency-red/30 bg-emergency-soft p-4 text-body-sm font-medium text-navy-brand'
          }
        >
          {feedback.text}
        </div>
      )}

      {/* Summary Header Card */}
      <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-title-sm font-semibold text-navy-brand">
                {detail.referenceCode}
              </span>
              <AppointmentStatusBadge status={detail.status} locale={locale} />
              <StatusIndicator
                label={
                  REQUEST_SOURCE_LABELS[detail.requestSource]?.[locale] ??
                  detail.requestSource
                }
                tone="neutral"
              />
              {detail.queueEntry && (
                <StatusIndicator
                  label={`OPD Token #${detail.queueEntry.queueNumber} (${detail.queueEntry.queueStatus})`}
                  tone="emerald"
                />
              )}
            </div>
            <p className="mt-1.5 text-caption text-ink-muted">
              Submitted: {formatIstTimestamp(detail.createdAtIso)} · Version v{detail.version}
            </p>
          </div>

          <Link
            href="/admin/appointments"
            className="inline-flex min-h-[38px] items-center rounded-editorial border border-border-hairline px-3 py-1.5 text-caption font-semibold text-navy-brand hover:border-emerald-brand"
          >
            Back to Appointments Directory
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Patient Contact Block */}
          <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-caption font-semibold uppercase tracking-wide text-ink-muted">
                Authorised Patient Contact
              </p>
              {(perms.has('appointments.review') || perms.has('appointments.confirm')) && (
                <button
                  type="button"
                  onClick={() => setEditContactOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-caption font-semibold text-emerald-brand hover:underline"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{editContactOpen ? 'Cancel' : 'Edit'}</span>
                </button>
              )}
            </div>
            <p className="mt-2 font-heading text-body font-semibold text-navy-brand">
              {detail.patientContact.fullName}
            </p>
            <p className="mt-1 flex items-center gap-1.5 font-mono text-body-sm text-ink-primary">
              <PhoneCall className="h-3.5 w-3.5 text-emerald-brand" aria-hidden="true" />
              <span>{detail.patientContact.phoneE164}</span>
            </p>
            {detail.patientContact.email && (
              <p className="mt-0.5 text-caption text-ink-secondary">
                {detail.patientContact.email}
              </p>
            )}
            <p className="mt-1 text-caption text-ink-muted">
              Language: {detail.patientContact.preferredLanguage.toUpperCase()}
              {detail.patientContact.isRepresentedPatient &&
                ` · Representative: ${detail.patientContact.representativeName ?? 'Yes'}`}
            </p>
          </div>

          {/* Original Preferences (Preserved Immutably) */}
          <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-4">
            <p className="text-caption font-semibold uppercase tracking-wide text-ink-muted">
              Original Request Preferences
            </p>
            <p className="mt-2 font-medium text-navy-brand">
              {detail.specialityName?.[locale] ?? 'Speciality'} ({detail.consultationType})
            </p>
            <p className="mt-1 text-body-sm text-ink-secondary">
              Preferred IST Date: {detail.preferredDate}
            </p>
            <p className="text-caption text-ink-secondary">
              Preferred Session: {detail.preferredSession}
            </p>
          </div>

          {/* Assigned / Confirmed Consultation */}
          <div className="rounded-editorial border border-border-hairline bg-ivory-elevated p-4">
            <p className="text-caption font-semibold uppercase tracking-wide text-ink-muted">
              Assigned Consultant & Schedule
            </p>
            <p className="mt-2 font-medium text-navy-brand">
              {detail.consultantDisplayName ?? 'No consultant assigned yet'}
            </p>
            {detail.confirmedStartAtIso && detail.confirmedEndAtIso ? (
              <p className="mt-1 text-body-sm font-medium text-emerald-brand">
                Confirmed IST: {formatIstTimestamp(detail.confirmedStartAtIso)} –{' '}
                {formatIstTimestamp(detail.confirmedEndAtIso)}
              </p>
            ) : (
              <p className="mt-1 text-caption text-ink-muted">
                No active slot confirmation yet.
              </p>
            )}
          </div>
        </div>

        {/* Contact Correction Form */}
        {editContactOpen && (
          <form
            onSubmit={handleSaveContactCorrection}
            className="mt-4 grid grid-cols-1 gap-3 rounded-editorial border border-emerald-brand/30 bg-ivory-brand p-4 md:grid-cols-4"
          >
            <div>
              <label className="block text-caption font-semibold text-navy-brand">
                Full Name
              </label>
              <input
                type="text"
                required
                value={contactFullName}
                onChange={(e) => setContactFullName(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-editorial border border-border-hairline bg-clinical-white px-3 text-body-sm"
              />
            </div>
            <div>
              <label className="block text-caption font-semibold text-navy-brand">
                Indian Mobile
              </label>
              <input
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-editorial border border-border-hairline bg-clinical-white px-3 text-body-sm"
              />
            </div>
            <div>
              <label className="block text-caption font-semibold text-navy-brand">
                Email
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-editorial border border-border-hairline bg-clinical-white px-3 text-body-sm"
              />
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="block text-caption font-semibold text-navy-brand">
                  Locale
                </label>
                <select
                  value={contactLang}
                  onChange={(e) => setContactLang(e.target.value as Locale)}
                  className="mt-1 min-h-[38px] w-full rounded-editorial border border-border-hairline bg-clinical-white px-2 text-body-sm"
                >
                  <option value="en">EN</option>
                  <option value="te">TE</option>
                </select>
              </div>
              <Button type="submit" variant="primary" size="md" isLoading={busy}>
                Save
              </Button>
            </div>
          </form>
        )}
      </section>

      {/* Lifecycle Quick Action Bar (Permission-Gated) */}
      {!isTerminal &&
        (perms.has('appointments.review') ||
          perms.has('appointments.check_in') ||
          perms.has('appointments.complete') ||
          perms.has('appointments.cancel')) && (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border-hairline bg-clinical-white p-4 shadow-editorial">
            <div className="flex flex-wrap items-center gap-2.5">
              {detail.status === 'REQUESTED' && perms.has('appointments.review') && (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  isLoading={busy}
                  onClick={() =>
                    void runMutation(
                      () =>
                        patchAdminAppointmentAction(detail.id, {
                          action: 'move_to_review',
                          expectedVersion: detail.version,
                        }),
                      'Moved request into reception review.',
                    )
                  }
                >
                  {ADMIN_UI_COPY.appointmentsOps.actions.moveToReview[locale]}
                </Button>
              )}

              {detail.status === 'CONFIRMED' && perms.has('appointments.check_in') && (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  isLoading={busy}
                  onClick={() =>
                    void runMutation(
                      () =>
                        checkInAdminAppointmentApi(detail.id, {
                          action: 'check_in',
                          expectedVersion: detail.version,
                        }),
                      'Patient checked in cleanly with sequential OPD queue token.',
                    )
                  }
                >
                  <UserCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {ADMIN_UI_COPY.appointmentsOps.actions.checkIn[locale]}
                </Button>
              )}

              {detail.status === 'CHECKED_IN' &&
                detail.queueEntry?.queueStatus === 'CHECKED_IN' &&
                perms.has('appointments.check_in') && (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    isLoading={busy}
                    onClick={() =>
                      void runMutation(
                        () =>
                          checkInAdminAppointmentApi(detail.id, {
                            action: 'call_queue',
                            expectedVersion: detail.version,
                          }),
                        'Patient token marked as Called.',
                      )
                    }
                  >
                    Mark Called (#{detail.queueEntry.queueNumber})
                  </Button>
                )}

              {detail.status === 'CHECKED_IN' &&
                perms.has('appointments.complete') && (
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    isLoading={busy}
                    onClick={() =>
                      void runMutation(
                        () =>
                          completeAdminAppointmentApi(detail.id, {
                            outcome: 'COMPLETED',
                            expectedVersion: detail.version,
                          }),
                        'Consultation marked COMPLETED.',
                      )
                    }
                  >
                    <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    {ADMIN_UI_COPY.appointmentsOps.actions.completeConsultation[locale]}
                  </Button>
                )}

              {detail.status === 'CONFIRMED' &&
                perms.has('appointments.complete') && (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    disabled={busy}
                    onClick={() => setConfirmDialog('NO_SHOW')}
                  >
                    {ADMIN_UI_COPY.appointmentsOps.actions.markNoShow[locale]}
                  </Button>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {perms.has('appointments.cancel') &&
                detail.status !== 'CHECKED_IN' && (
                  <>
                    {(detail.status === 'REQUESTED' ||
                      detail.status === 'UNDER_REVIEW' ||
                      detail.status === 'RESCHEDULE_PROPOSED') && (
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        disabled={busy}
                        onClick={() => setConfirmDialog('DECLINED')}
                      >
                        {ADMIN_UI_COPY.appointmentsOps.actions.declineRequest[locale]}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="emergency"
                      size="md"
                      disabled={busy}
                      onClick={() => setConfirmDialog('CANCELLED')}
                    >
                      <XCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      {ADMIN_UI_COPY.appointmentsOps.actions.cancelBooking[locale]}
                    </Button>
                  </>
                )}
            </div>
          </section>
        )}

      {/* Pending Patient Change Requests Alert Panel */}
      {pendingChangeRequests.length > 0 && (
        <section className="rounded-panel border border-gold-ink/40 bg-clinical-white p-5 shadow-editorial">
          <h2 className="font-heading text-body font-semibold text-navy-brand">
            Pending Patient Change Requests ({pendingChangeRequests.length})
          </h2>
          <div className="mt-3 space-y-3">
            {pendingChangeRequests.map((cr) => {
              const canReviewThis =
                cr.requestType === 'CANCELLATION_REQUEST'
                  ? perms.has('appointments.cancel')
                  : perms.has('appointments.reschedule');
              return (
                <div
                  key={cr.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-hairline bg-ivory-elevated p-4"
                >
                  <div>
                    <p className="text-body-sm font-semibold text-navy-brand">
                      {cr.requestType === 'CANCELLATION_REQUEST'
                        ? 'Patient Cancellation Request'
                        : 'Patient Reschedule Request'}
                    </p>
                    <p className="text-caption text-ink-secondary">
                      Submitted {formatIstTimestamp(cr.createdAtIso)}
                      {cr.requestedAlternativeDate &&
                        ` · Alternative: ${cr.requestedAlternativeDate} (${cr.requestedAlternativeSession ?? 'ANY'})`}
                    </p>
                  </div>
                  {canReviewThis && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        isLoading={busy}
                        onClick={() =>
                          void runMutation(
                            async () => {
                              await reviewAdminChangeRequestApi(cr.id, {
                                expectedChangeRequestVersion: cr.version,
                                expectedAppointmentVersion: detail.version,
                                decision: 'decline',
                              });
                              return fetchAdminAppointmentDetail(detail.id);
                            },
                            'Change request declined.',
                          )
                        }
                      >
                        Decline Request
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        isLoading={busy}
                        onClick={() =>
                          void runMutation(
                            async () => {
                              await reviewAdminChangeRequestApi(cr.id, {
                                expectedChangeRequestVersion: cr.version,
                                expectedAppointmentVersion: detail.version,
                                decision: 'approve',
                              });
                              return fetchAdminAppointmentDetail(detail.id);
                            },
                            'Change request approved.',
                          )
                        }
                      >
                        Approve Request
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Consultant Assignment, Confirmation & Reschedule Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Confirm & Allocate Panel */}
        {!isTerminal &&
          detail.status !== 'CONFIRMED' &&
          detail.status !== 'CHECKED_IN' &&
          (perms.has('appointments.confirm') || perms.has('appointments.review')) && (
            <div className="space-y-5 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
              <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
                <CalendarCheck2 className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h2 className="font-heading text-body font-semibold text-navy-brand">
                  Assign Consultant & Confirm Slot (IST)
                </h2>
              </div>

              {/* Step A: Assign consultant */}
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1">
                  <label className="block text-caption font-semibold text-navy-brand">
                    Assign Consultant
                  </label>
                  <select
                    value={assignConsultantId}
                    onChange={(e) => setAssignConsultantId(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
                  >
                    {eligibleConsultants.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.displayName}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  isLoading={busy}
                  onClick={() =>
                    void runMutation(
                      () =>
                        patchAdminAppointmentAction(detail.id, {
                          action: 'assign_consultant',
                          consultantId: assignConsultantId,
                          expectedVersion: detail.version,
                        }),
                      'Consultant assigned to request.',
                    )
                  }
                >
                  Assign Only
                </Button>
              </div>

              {/* Step B: Confirm consultation slot atomically */}
              {perms.has('appointments.confirm') && (
                <form
                  onSubmit={handleConfirmSubmit}
                  className="space-y-3 border-t border-border-hairline pt-4"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-caption font-semibold text-navy-brand">
                        Confirmed Consultant
                      </label>
                      <select
                        value={confirmConsultantId}
                        onChange={(e) => setConfirmConsultantId(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
                      >
                        {eligibleConsultants.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.displayName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-caption font-semibold text-navy-brand">
                        Confirmed Date (IST)
                      </label>
                      <input
                        type="date"
                        required
                        value={confirmDate}
                        onChange={(e) => setConfirmDate(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-caption font-semibold text-navy-brand">
                        OPD Session
                      </label>
                      <select
                        value={confirmSession}
                        onChange={(e) =>
                          setConfirmSession(e.target.value as 'morning' | 'evening')
                        }
                        className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
                      >
                        <option value="morning">Morning OPD</option>
                        <option value="evening">Evening OPD</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-caption font-semibold text-navy-brand">
                        Allocation Mode
                      </label>
                      <select
                        value={allocationMode}
                        onChange={(e) =>
                          setAllocationMode(
                            e.target.value as 'exact_slot' | 'session_capacity',
                          )
                        }
                        className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
                      >
                        <option value="exact_slot">Exact Time Slot (Overlap Locked)</option>
                        <option value="session_capacity">Approved Session Capacity</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-caption font-semibold text-navy-brand">
                        Start Time (IST)
                      </label>
                      <input
                        type="time"
                        required
                        value={confirmStartTime}
                        onChange={(e) => setConfirmStartTime(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-caption font-semibold text-navy-brand">
                        End Time (IST)
                      </label>
                      <input
                        type="time"
                        required
                        value={confirmEndTime}
                        onChange={(e) => setConfirmEndTime(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
                      />
                    </div>
                  </div>

                  {detail.status === 'RESCHEDULE_PROPOSED' && (
                    <label className="flex items-start gap-2 rounded-editorial border border-border-hairline bg-ivory-elevated p-3 text-caption text-navy-brand">
                      <input
                        type="checkbox"
                        checked={documentedReschedAccept}
                        onChange={(e) => setDocumentedReschedAccept(e.target.checked)}
                        className="mt-0.5 h-4 w-4"
                      />
                      <span>
                        Patient verbally confirmed the alternative rescheduled time with reception.
                      </span>
                    </label>
                  )}

                  <Button type="submit" variant="primary" size="md" isLoading={busy}>
                    {ADMIN_UI_COPY.appointmentsOps.actions.confirmSlot[locale]}
                  </Button>
                </form>
              )}
            </div>
          )}

        {/* Propose Reschedule Panel */}
        {!isTerminal &&
          detail.status !== 'CHECKED_IN' &&
          perms.has('appointments.reschedule') && (
            <div className="space-y-4 rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
              <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
                <CalendarClock className="h-5 w-5 text-emerald-brand" aria-hidden="true" />
                <h2 className="font-heading text-body font-semibold text-navy-brand">
                  Propose Reschedule (Alternative Slot)
                </h2>
              </div>

              {detail.status === 'CONFIRMED' && (
                <p className="rounded-editorial border border-border-hairline bg-ivory-elevated p-3 text-caption text-ink-secondary">
                  Proposing an alternative slot keeps the existing confirmed appointment and active allocation intact until patient or authorised confirmation completes.
                </p>
              )}

              <form onSubmit={handleProposeReschedule} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-caption font-semibold text-navy-brand">
                      Proposed Consultant
                    </label>
                    <select
                      value={proposalConsultantId}
                      onChange={(e) => setProposalConsultantId(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
                    >
                      {eligibleConsultants.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.displayName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-caption font-semibold text-navy-brand">
                      Proposed Date (IST)
                    </label>
                    <input
                      type="date"
                      required
                      value={proposalDate}
                      onChange={(e) => setProposalDate(e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-caption font-semibold text-navy-brand">
                      Session
                    </label>
                    <select
                      value={proposalSession}
                      onChange={(e) =>
                        setProposalSession(e.target.value as 'morning' | 'evening')
                      }
                      className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
                    >
                      <option value="morning">Morning OPD</option>
                      <option value="evening">Evening OPD</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-caption font-semibold text-navy-brand">
                        Start
                      </label>
                      <input
                        type="time"
                        required
                        value={proposalStartTime}
                        onChange={(e) => setProposalStartTime(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-2 text-body-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-caption font-semibold text-navy-brand">
                        End
                      </label>
                      <input
                        type="time"
                        required
                        value={proposalEndTime}
                        onChange={(e) => setProposalEndTime(e.target.value)}
                        className="mt-1 min-h-[40px] w-full rounded-editorial border border-border-hairline bg-ivory-elevated px-2 text-body-sm"
                      />
                    </div>
                  </div>
                </div>

                <Button type="submit" variant="outline" size="md" isLoading={busy}>
                  {ADMIN_UI_COPY.appointmentsOps.actions.proposeReschedule[locale]}
                </Button>
              </form>

              {pendingProposals.length > 0 && (
                <div className="space-y-2 border-t border-border-hairline pt-3">
                  <p className="text-caption font-semibold text-navy-brand">
                    Pending Proposals Awaiting Confirmation
                  </p>
                  {pendingProposals.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-editorial border border-gold-ink/30 bg-ivory-elevated p-3 text-caption"
                    >
                      <div>
                        <p className="font-semibold text-navy-brand">
                          {p.proposedDate} ({p.proposedSession}) ·{' '}
                          {formatIstTimestamp(p.proposedStartAtIso)}
                        </p>
                        <p className="text-ink-muted">
                          Expires {formatIstTimestamp(p.expiresAtIso)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="md"
                          isLoading={busy}
                          onClick={() =>
                            void runMutation(
                              () =>
                                rescheduleAdminAppointmentApi(detail.id, {
                                  mode: 'withdraw',
                                  expectedAppointmentVersion: detail.version,
                                  proposalId: p.id,
                                  expectedProposalVersion: p.version,
                                }),
                              'Pending reschedule proposal withdrawn.',
                            )
                          }
                        >
                          Withdraw
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="md"
                          isLoading={busy}
                          onClick={() =>
                            void runMutation(
                              () =>
                                rescheduleAdminAppointmentApi(detail.id, {
                                  mode: 'finalize',
                                  expectedAppointmentVersion: detail.version,
                                  proposalId: p.id,
                                }),
                              'Reschedule proposal confirmed and schedule updated atomically.',
                            )
                          }
                        >
                          Confirm Patient Acceptance
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
      </div>

      {/* Internal Non-Clinical Operational Notes (Strictly Reception/Admin) */}
      {canOperateNotes && (
        <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial sm:p-6">
          <h2 className="font-heading text-body font-semibold text-navy-brand">
            Internal Operational Notes (Non-Clinical)
          </h2>
          <p className="mt-1 text-caption text-ink-muted">
            {ADMIN_UI_COPY.appointmentsOps.warnings.nonClinicalNotesOnly[locale]}
          </p>

          <form
            onSubmit={handleAddNote}
            className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[240px_1fr_auto]"
          >
            <select
              aria-label="Operational note category"
              value={noteCategory}
              onChange={(e) =>
                setNoteCategory(e.target.value as AppointmentOperationalNoteCategory)
              }
              className="min-h-[42px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
            >
              {APPOINTMENT_OPERATIONAL_NOTE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {NOTE_CATEGORY_LABELS[cat][locale]}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              maxLength={400}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="e.g., Called patient; requested afternoon window confirmation…"
              className="min-h-[42px] rounded-editorial border border-border-hairline bg-ivory-elevated px-3 text-body-sm"
            />
            <Button type="submit" variant="primary" size="md" isLoading={busy}>
              Save Note
            </Button>
          </form>

          {detail.operationalNotes.length === 0 ? (
            <p className="mt-4 text-body-sm text-ink-muted">
              No internal operational notes recorded yet.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {detail.operationalNotes.map((n) => (
                <li
                  key={n.id}
                  className="rounded-editorial border border-border-hairline bg-ivory-elevated p-3 text-body-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-ink-muted">
                    <span className="font-semibold text-navy-brand">
                      {NOTE_CATEGORY_LABELS[n.noteCategory]?.[locale] ?? n.noteCategory}
                    </span>
                    <span>
                      {n.createdByStaffName ?? 'Staff'} · {formatIstTimestamp(n.createdAtIso)}
                    </span>
                  </div>
                  <p className="mt-1 text-ink-primary">{n.noteText}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* History & Allocations Audit Trail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
          <h2 className="font-heading text-body font-semibold text-navy-brand">
            Status & Lifecycle Timeline
          </h2>
          <ul className="mt-3 divide-y divide-border-hairline text-body-sm">
            {detail.statusHistory.map((h) => (
              <li key={h.id} className="py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-navy-brand">
                    {h.previousStatus ? `${h.previousStatus} → ` : ''}
                    {h.newStatus}
                  </span>
                  <span className="text-caption text-ink-muted">
                    {formatIstTimestamp(h.createdAtIso)}
                  </span>
                </div>
                <p className="text-caption text-ink-secondary">
                  Actor: {h.actorType}
                  {h.reasonCode ? ` · ${h.reasonCode}` : ''}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-panel border border-border-hairline bg-clinical-white p-5 shadow-editorial">
          <h2 className="font-heading text-body font-semibold text-navy-brand">
            Schedule Allocations & Queue Token History
          </h2>
          {detail.queueEntry && (
            <div className="mt-3 flex items-center justify-between rounded-editorial border border-emerald-brand/30 bg-emerald-brand/5 p-3">
              <span className="text-body-sm font-semibold text-navy-brand">
                OPD Queue Token #{detail.queueEntry.queueNumber} ({detail.queueEntry.sessionId})
              </span>
              <QueueStatusBadge status={detail.queueEntry.queueStatus} />
            </div>
          )}
          <ul className="mt-3 divide-y divide-border-hairline text-body-sm">
            {detail.allocations.length === 0 ? (
              <li className="py-2.5 text-caption text-ink-muted">
                No schedule allocations created.
              </li>
            ) : (
              detail.allocations.map((a) => (
                <li key={a.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-navy-brand">
                      {a.slotDate} ({a.sessionId} · {a.allocationMode})
                    </span>
                    <StatusIndicator
                      label={a.allocationStatus}
                      tone={a.allocationStatus === 'ACTIVE' ? 'emerald' : 'neutral'}
                    />
                  </div>
                  <p className="text-caption text-ink-secondary">
                    {formatIstTimestamp(a.confirmedStartAtIso)} –{' '}
                    {formatIstTimestamp(a.confirmedEndAtIso)}
                  </p>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>

      {/* Confirmation Dialog for Cancel / Decline / No-Show */}
      <AdminConfirmDialog
        open={confirmDialog !== null}
        onClose={() => setConfirmDialog(null)}
        tone="emergency"
        isSubmitting={busy}
        title={
          confirmDialog === 'NO_SHOW'
            ? 'Record Appointment No-Show?'
            : confirmDialog === 'DECLINED'
              ? 'Decline Appointment Request?'
              : 'Cancel Appointment Booking?'
        }
        description={
          confirmDialog === 'NO_SHOW'
            ? 'Marking No-Show releases any active schedule allocation and updates patient tracking status cleanly.'
            : 'Cancelling or declining releases any held slot allocation, revokes self-service access tokens, and logs an immutable audit event.'
        }
        confirmLabel={
          confirmDialog === 'NO_SHOW'
            ? 'Confirm No-Show'
            : confirmDialog === 'DECLINED'
              ? 'Confirm Decline'
              : 'Confirm Cancellation'
        }
        onConfirm={() => {
          const mode = confirmDialog;
          setConfirmDialog(null);
          if (mode === 'NO_SHOW') {
            void runMutation(
              () =>
                completeAdminAppointmentApi(detail.id, {
                  outcome: 'NO_SHOW',
                  expectedVersion: detail.version,
                }),
              'Appointment marked as No-Show and slot released.',
            );
          } else if (mode === 'CANCELLED' || mode === 'DECLINED') {
            void runMutation(
              () =>
                cancelAdminAppointmentApi(detail.id, {
                  expectedVersion: detail.version,
                  outcome: mode,
                }),
              mode === 'CANCELLED'
                ? 'Appointment cancelled cleanly.'
                : 'Appointment request declined cleanly.',
            );
          }
        }}
      />
    </div>
  );
}
