import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { SYSTEM_ROLE_DEFINITIONS } from '@/domain/admin/rbac';
import { createFixedClock } from '@/lib/date-time/hospital-time';
import {
  addOperationalNoteToAppointment,
  assignAppointmentConsultant,
  callDailyQueuePatient,
  cancelOrDeclineAppointmentByReception,
  checkInAppointmentByReception,
  completeAppointmentByReception,
  confirmAppointmentByReception,
  correctPatientContactDetails,
  createReceptionAssistedAppointment,
  finalizeConfirmedRescheduleByReception,
  getAdminAppointmentDetail,
  getAppointmentOperationalAnalytics,
  getAppointmentsCalendarWindow,
  listAdminAppointmentsDirectory,
  listDailyQueueOperations,
  markAppointmentNoShowByReception,
  moveAppointmentToUnderReview,
  proposeRescheduleByReception,
  reviewChangeRequestByReception,
  withdrawRescheduleProposalByReception,
} from '@/services/admin/reception-appointments-service';
import { submitPatientCancellationRequest } from '@/services/appointments/patient-change-request-service';
import {
  TEST_ORTHO_SPEC_ID,
  TEST_VERIFIED_CONSULTANT_ID,
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

vi.mock('server-only', () => ({}));

const SECOND_CONSULTANT_ID = '66666666-6666-4666-8666-666666666677';
const TEST_RECEPTION_STAFF_ID = '99999999-1111-4111-8111-111111111111';
const TEST_CONSULTANT_STAFF_ID = '99999999-2222-4222-8222-222222222222';
const TEST_AUDITOR_STAFF_ID = '99999999-3333-4333-8333-333333333333';

function makeCaller(params: {
  readonly staffId: string;
  readonly roleCode: 'RECEPTIONIST' | 'CONSULTANT' | 'AUDITOR' | 'HOSPITAL_ADMIN';
  readonly linkedConsultantId?: string | null;
}): AuthenticatedStaffContext {
  const roleDef = SYSTEM_ROLE_DEFINITIONS.find((r) => r.code === params.roleCode)!;
  return {
    sessionId: `sess-${params.staffId}`,
    staff: {
      id: params.staffId,
      fullName: `Test ${params.roleCode}`,
      normalizedLoginIdentifier: `${params.roleCode.toLowerCase()}@elitehospital.example`,
      workEmail: `${params.roleCode.toLowerCase()}@elitehospital.example`,
      workPhoneE164: '+917799810077',
      accountStatus: 'ACTIVE',
      mfaRequired: roleDef.mfaRequired,
      mfaEnrolled: roleDef.mfaRequired,
      linkedConsultantId: params.linkedConsultantId ?? null,
      preferredLocale: 'en',
      lastLoginAtIso: null,
      passwordChangedAtIso: null,
    },
    roles: [params.roleCode],
    permissions: roleDef.permissions,
    session: {
      assuranceLevel: roleDef.mfaRequired ? 'AAL2' : 'AAL1',
      mfaVerified: roleDef.mfaRequired,
      createdAtIso: '2026-11-26T04:00:00.000Z',
      lastActivityAtIso: '2026-11-26T04:05:00.000Z',
      lastAuthenticatedAtIso: '2026-11-26T04:00:00.000Z',
      idleExpiresAtIso: '2026-11-26T05:00:00.000Z',
      absoluteExpiresAtIso: '2026-11-26T12:00:00.000Z',
    },
  };
}

// 2026-11-26 is Thursday in IST (09:30 AM IST = 04:00:00 UTC)
const FIXED_CLOCK = createFixedClock('2026-11-26T04:00:00.000Z');
const TODAY_IST = '2026-11-26';
const TOMORROW_IST = '2026-11-27';

function buildReceptionTestFixture() {
  const base = createDefaultTestDbState();
  base.consultants = [
    ...base.consultants,
    {
      id: SECOND_CONSULTANT_ID,
      slug: 'dr-ortho-second',
      fullName: 'Dr. Kavitha Rao',
      approvedTitle: 'Dr.',
      designation: { en: 'Orthopaedic Specialist', te: 'కీళ్ల వైద్య నిపుణులు' },
      primarySpecialityId: TEST_ORTHO_SPEC_ID,
      additionalSpecialityIds: [],
      qualifications: 'MS (Ortho)',
      consultationTypes: ['in_person', 'follow_up'],
      consultationFeeMinorUnits: null,
      feeCurrency: 'INR',
      feeApproved: false,
      verificationStatus: 'verified',
      publicationStatus: 'published',
      isActive: true,
      appointmentRequestEligible: true,
      onlineConsultationEligible: false,
      portraitAssetKey: null,
      version: 1,
    },
  ];
  base.schedules = [
    ...base.schedules,
    {
      id: 'cccccccc-1111-4111-8111-111111111111',
      consultantId: TEST_VERIFIED_CONSULTANT_ID,
      dayOfWeek: 4, // Thursday
      sessionId: 'morning',
      consultationType: 'in_person',
      startTime24: '09:30',
      endTime24: '13:30',
      effectiveStartDate: '2026-01-01',
      effectiveEndDate: null,
      slotDurationMinutes: 15,
      approvedCapacity: 10,
      appointmentRequestEligible: true,
      approvalStatus: 'approved',
      isActive: true,
      version: 1,
    },
    {
      id: 'cccccccc-2222-4222-8222-222222222222',
      consultantId: TEST_VERIFIED_CONSULTANT_ID,
      dayOfWeek: 5, // Friday
      sessionId: 'morning',
      consultationType: 'in_person',
      startTime24: '09:30',
      endTime24: '13:30',
      effectiveStartDate: '2026-01-01',
      effectiveEndDate: null,
      slotDurationMinutes: 15,
      approvedCapacity: 10,
      appointmentRequestEligible: true,
      approvalStatus: 'approved',
      isActive: true,
      version: 1,
    },
    {
      id: 'cccccccc-3333-4333-8333-333333333333',
      consultantId: TEST_VERIFIED_CONSULTANT_ID,
      dayOfWeek: 5, // Friday evening
      sessionId: 'evening',
      consultationType: 'in_person',
      startTime24: '16:00',
      endTime24: '19:30',
      effectiveStartDate: '2026-01-01',
      effectiveEndDate: null,
      slotDurationMinutes: 15,
      approvedCapacity: 10,
      appointmentRequestEligible: true,
      approvalStatus: 'approved',
      isActive: true,
      version: 1,
    },
  ];

  const uow = createInMemoryAppointmentUnitOfWork(base);
  return { uow };
}

describe('Prompt 15 Reception Operations, Lifecycle, Check-In Queue & Ownership Isolation', () => {
  it('supports assisted booking sources, review, assignment, confirmation, double-booking guard, notes & contact edits', async () => {
    const { uow } = buildReceptionTestFixture();
    const receptionist = makeCaller({
      staffId: TEST_RECEPTION_STAFF_ID,
      roleCode: 'RECEPTIONIST',
    });

    // Even if public web requests pause, reception assisted WALK_IN intake stays available
    uow.state.settings = { ...uow.state.settings, appointmentRequestsEnabled: false };

    const walkIn = await createReceptionAssistedAppointment(
      {
        caller: receptionist,
        correlationId: 'corr-walkin-1',
        clock: FIXED_CLOCK,
        payload: {
          idempotencyKey: 'walkin-assisted-idemp-1',
          patientFullName: 'Srinivasulu Reddy',
          patientPhone: '9876543210',
          isRepresentedPatient: false,
          specialitySlug: 'orthopaedics',
          requestedConsultantId: null,
          consultationType: 'in_person',
          requestSource: 'WALK_IN',
          preferredDate: TODAY_IST,
          preferredSession: 'MORNING',
          preferredLanguage: 'en',
          privacyAcknowledged: true,
          privacyPolicyVersionTag: 'v1.0-approved',
        },
      },
      uow,
    );

    expect(walkIn.status).toBe('REQUESTED');
    expect(uow.state.appointments).toHaveLength(1);
    const appt1 = uow.state.appointments[0]!;
    expect(appt1.requestSource).toBe('WALK_IN');
    expect(appt1.assignedConsultantId).toBeNull();

    // Directory masks phone numbers strictly
    const dir = await listAdminAppointmentsDirectory(
      { caller: receptionist, limit: 20, offset: 0, correlationId: 'corr-dir-1' },
      uow,
    );
    expect(dir.items).toHaveLength(1);
    expect(dir.items[0]!.patientSummary.maskedPhone).not.toBe('+919876543210');
    expect(dir.items[0]!.patientSummary.maskedPhone).toContain('3210');

    // Move to UNDER_REVIEW and assign verified consultant
    const reviewed = await moveAppointmentToUnderReview(
      {
        caller: receptionist,
        appointmentId: appt1.id,
        expectedVersion: appt1.version,
        correlationId: 'corr-rev-1',
      },
      uow,
    );
    expect(reviewed.status).toBe('UNDER_REVIEW');

    const assigned = await assignAppointmentConsultant(
      {
        caller: receptionist,
        appointmentId: appt1.id,
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        expectedVersion: reviewed.version,
        correlationId: 'corr-assign-1',
      },
      uow,
    );
    expect(assigned.assignedConsultantId).toBe(TEST_VERIFIED_CONSULTANT_ID);

    // Confirm exact slot 10:00–10:15 IST
    const confirmed = await confirmAppointmentByReception(
      {
        caller: receptionist,
        appointmentId: appt1.id,
        expectedVersion: assigned.version,
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        confirmedDate: TODAY_IST,
        sessionId: 'morning',
        allocationMode: 'exact_slot',
        startTime24: '10:00',
        endTime24: '10:15',
        correlationId: 'corr-confirm-1',
        clock: FIXED_CLOCK,
      },
      uow,
    );
    expect(confirmed.appointment.status).toBe('CONFIRMED');
    expect(uow.state.allocations).toHaveLength(1);

    // Concurrent booking for second patient overlapping same consultant 10:05–10:20 must fail!
    const phoneReq = await createReceptionAssistedAppointment(
      {
        caller: receptionist,
        correlationId: 'corr-tel-2',
        clock: FIXED_CLOCK,
        payload: {
          idempotencyKey: 'tel-assisted-idemp-2',
          patientFullName: 'Padmavathi Devi',
          patientPhone: '9876543211',
          isRepresentedPatient: false,
          specialitySlug: 'orthopaedics',
          requestedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
          consultationType: 'in_person',
          requestSource: 'TELEPHONE',
          preferredDate: TODAY_IST,
          preferredSession: 'MORNING',
          preferredLanguage: 'te',
          privacyAcknowledged: true,
          privacyPolicyVersionTag: 'v1.0-approved',
        },
      },
      uow,
    );
    const appt2 = uow.state.appointments.find(
      (a) => a.referenceCode === phoneReq.referenceCode,
    )!;

    await expect(
      confirmAppointmentByReception(
        {
          caller: receptionist,
          appointmentId: appt2.id,
          expectedVersion: appt2.version,
          consultantId: TEST_VERIFIED_CONSULTANT_ID,
          confirmedDate: TODAY_IST,
          sessionId: 'morning',
          allocationMode: 'exact_slot',
          startTime24: '10:05',
          endTime24: '10:20',
          correlationId: 'corr-confirm-overlap',
          clock: FIXED_CLOCK,
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'APPOINTMENT_CAPACITY_EXCEEDED' });

    // Stale optimistic version fails
    await expect(
      moveAppointmentToUnderReview(
        {
          caller: receptionist,
          appointmentId: appt2.id,
          expectedVersion: 99,
          correlationId: 'corr-stale-1',
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'CONCURRENT_MODIFICATION' });

    // Operational notes reject clinical symptoms & Aadhaar; valid non-clinical notes saved & redacted in audit
    await expect(
      addOperationalNoteToAppointment(
        {
          caller: receptionist,
          appointmentId: appt1.id,
          noteCategory: 'scheduling_clarification',
          noteText: 'Patient reports chest pain and needs prescription',
          correlationId: 'corr-note-bad',
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    const note = await addOperationalNoteToAppointment(
      {
        caller: receptionist,
        appointmentId: appt1.id,
        noteCategory: 'reception_contact_attempt',
        noteText: 'Spoke with patient at front desk; confirmed 10 AM arrival.',
        correlationId: 'corr-note-ok',
        clock: FIXED_CLOCK,
      },
      uow,
    );
    expect(note.noteText).toContain('confirmed 10 AM arrival');
    const noteAudit = uow.state.auditEvents.find(
      (e) => e.action === 'appointment.operational_note_added',
    )!;
    expect(JSON.stringify(noteAudit.sanitizedChangeMetadata)).not.toContain(
      'Spoke with patient',
    );

    // Patient contact correction updates phone safely with optimistic version
    const dossierBeforeEdit = await getAdminAppointmentDetail(
      { caller: receptionist, appointmentId: appt1.id, correlationId: 'corr-det-1' },
      uow,
    );
    const updatedPat = await correctPatientContactDetails(
      {
        caller: receptionist,
        appointmentId: appt1.id,
        expectedPatientVersion: dossierBeforeEdit.patientContact.version,
        phoneE164: '+919988776655',
        correlationId: 'corr-pat-edit',
      },
      uow,
    );
    expect(updatedPat.phoneE164).toBe('+919988776655');
  });

  it('preserves confirmed bookings & active allocations during reschedule proposals and completes sequential queue check-in', async () => {
    const { uow } = buildReceptionTestFixture();
    const receptionist = makeCaller({
      staffId: TEST_RECEPTION_STAFF_ID,
      roleCode: 'RECEPTIONIST',
    });

    await createReceptionAssistedAppointment(
      {
        caller: receptionist,
        correlationId: 'corr-q-1',
        clock: FIXED_CLOCK,
        payload: {
          idempotencyKey: 'queue-test-idemp-1',
          patientFullName: 'Raghavendra Prasad',
          patientPhone: '9123456780',
          isRepresentedPatient: false,
          specialitySlug: 'orthopaedics',
          requestedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
          consultationType: 'in_person',
          requestSource: 'RECEPTION',
          preferredDate: TODAY_IST,
          preferredSession: 'MORNING',
          preferredLanguage: 'en',
          privacyAcknowledged: true,
          privacyPolicyVersionTag: 'v1.0-approved',
        },
      },
      uow,
    );

    const appt = uow.state.appointments[0]!;
    const confirmed = await confirmAppointmentByReception(
      {
        caller: receptionist,
        appointmentId: appt.id,
        expectedVersion: appt.version,
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        confirmedDate: TODAY_IST,
        sessionId: 'morning',
        allocationMode: 'exact_slot',
        startTime24: '10:30',
        endTime24: '10:45',
        correlationId: 'corr-q-confirm',
        clock: FIXED_CLOCK,
      },
      uow,
    );

    // Propose an alternative slot for tomorrow evening: MUST preserve CONFIRMED + existing ACTIVE allocation + preferredDate!
    const proposed = await proposeRescheduleByReception(
      {
        caller: receptionist,
        appointmentId: appt.id,
        expectedAppointmentVersion: confirmed.appointment.version,
        proposedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
        proposedDate: TOMORROW_IST,
        proposedSession: 'evening',
        allocationMode: 'exact_slot',
        startTime24: '17:00',
        endTime24: '17:15',
        correlationId: 'corr-prop-1',
        clock: FIXED_CLOCK,
      },
      uow,
    );
    expect(proposed.appointment.status).toBe('CONFIRMED');
    expect(proposed.appointment.preferredDate).toBe(TODAY_IST);
    expect(proposed.proposal.status).toBe('PENDING_PATIENT_RESPONSE');
    expect(
      uow.state.allocations.filter((a) => a.allocationStatus === 'ACTIVE'),
    ).toHaveLength(1);

    // Withdraw proposal leaves CONFIRMED booking completely intact
    const withdrawn = await withdrawRescheduleProposalByReception(
      {
        caller: receptionist,
        appointmentId: appt.id,
        proposalId: proposed.proposal.id,
        expectedProposalVersion: proposed.proposal.version,
        expectedAppointmentVersion: proposed.appointment.version,
        correlationId: 'corr-withdraw-1',
      },
      uow,
    );
    expect(withdrawn.proposal.status).toBe('SUPERSEDED');
    expect(withdrawn.appointment.status).toBe('CONFIRMED');

    // Propose again then execute patient-confirmed reschedule swap atomically
    const proposed2 = await proposeRescheduleByReception(
      {
        caller: receptionist,
        appointmentId: appt.id,
        expectedAppointmentVersion: withdrawn.appointment.version,
        proposedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
        proposedDate: TOMORROW_IST,
        proposedSession: 'evening',
        allocationMode: 'exact_slot',
        startTime24: '17:30',
        endTime24: '17:45',
        correlationId: 'corr-prop-2',
        clock: FIXED_CLOCK,
      },
      uow,
    );
    const finalized = await finalizeConfirmedRescheduleByReception(
      {
        caller: receptionist,
        appointmentId: appt.id,
        expectedAppointmentVersion: proposed2.appointment.version,
        proposalId: proposed2.proposal.id,
        correlationId: 'corr-fin-1',
        clock: FIXED_CLOCK,
      },
      uow,
    );
    expect(finalized.status).toBe('CONFIRMED');
    expect(finalized.preferredDate).toBe(TODAY_IST); // Original preference preserved
    expect(
      uow.state.allocations.filter((a) => a.allocationStatus === 'ACTIVE'),
    ).toHaveLength(1);
    expect(
      uow.state.allocations.find((a) => a.allocationStatus === 'ACTIVE')!.slotDate,
    ).toBe(TOMORROW_IST);

    // Check-in for TOMORROW_IST fails today (today IST = 2026-11-26)
    await expect(
      checkInAppointmentByReception(
        {
          caller: receptionist,
          appointmentId: appt.id,
          expectedVersion: finalized.version,
          correlationId: 'corr-checkin-early',
          clock: FIXED_CLOCK,
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'INVALID_STATUS_TRANSITION' });

    // Advance clock to TOMORROW_IST -> check-in succeeds & assigns Token #1, call patient, complete!
    const tomorrowClock = createFixedClock('2026-11-27T11:30:00.000Z');
    const checkedIn = await checkInAppointmentByReception(
      {
        caller: receptionist,
        appointmentId: appt.id,
        expectedVersion: finalized.version,
        correlationId: 'corr-checkin-today',
        clock: tomorrowClock,
      },
      uow,
    );
    expect(checkedIn.queueEntry.queueNumber).toBe(1);
    expect(checkedIn.appointment.status).toBe('CHECKED_IN');

    const queueOps = await listDailyQueueOperations(
      {
        caller: receptionist,
        queueDateIst: TOMORROW_IST,
        correlationId: 'corr-q-list',
        clock: tomorrowClock,
      },
      uow,
    );
    expect(queueOps.queueRows).toHaveLength(1);

    const called = await callDailyQueuePatient(
      {
        caller: receptionist,
        appointmentId: appt.id,
        expectedQueueVersion: checkedIn.queueEntry.version,
        correlationId: 'corr-q-call',
        clock: tomorrowClock,
      },
      uow,
    );
    expect(called.queueStatus).toBe('CALLED');

    const completed = await completeAppointmentByReception(
      {
        caller: receptionist,
        appointmentId: appt.id,
        expectedVersion: checkedIn.appointment.version,
        correlationId: 'corr-q-complete',
        clock: tomorrowClock,
      },
      uow,
    );
    expect(completed.status).toBe('COMPLETED');
  });

  it('handles cancellation requests, no-show slot releases, strict consultant ownership, and reports boundary', async () => {
    const { uow } = buildReceptionTestFixture();
    const receptionist = makeCaller({
      staffId: TEST_RECEPTION_STAFF_ID,
      roleCode: 'RECEPTIONIST',
    });
    const consultantCaller = makeCaller({
      staffId: TEST_CONSULTANT_STAFF_ID,
      roleCode: 'CONSULTANT',
      linkedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
    });
    const auditorCaller = makeCaller({
      staffId: TEST_AUDITOR_STAFF_ID,
      roleCode: 'AUDITOR',
    });

    // Booking A confirmed for TEST_VERIFIED_CONSULTANT_ID
    await createReceptionAssistedAppointment(
      {
        caller: receptionist,
        correlationId: 'corr-c1',
        clock: FIXED_CLOCK,
        payload: {
          idempotencyKey: 'cons-scope-idemp-1',
          patientFullName: 'Bhaskar Rao',
          patientPhone: '9000011111',
          isRepresentedPatient: false,
          specialitySlug: 'orthopaedics',
          requestedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
          consultationType: 'in_person',
          requestSource: 'APPROVED_ASSISTED_BOOKING',
          preferredDate: TODAY_IST,
          preferredSession: 'MORNING',
          preferredLanguage: 'en',
          privacyAcknowledged: true,
          privacyPolicyVersionTag: 'v1.0-approved',
        },
      },
      uow,
    );
    // Booking B requested (unassigned) for SECOND_CONSULTANT_ID
    await createReceptionAssistedAppointment(
      {
        caller: receptionist,
        correlationId: 'corr-c2',
        clock: FIXED_CLOCK,
        payload: {
          idempotencyKey: 'cons-scope-idemp-2',
          patientFullName: 'Meena Kumari',
          patientPhone: '9000022222',
          isRepresentedPatient: false,
          specialitySlug: 'orthopaedics',
          requestedConsultantId: SECOND_CONSULTANT_ID,
          consultationType: 'in_person',
          requestSource: 'RECEPTION',
          preferredDate: TODAY_IST,
          preferredSession: 'MORNING',
          preferredLanguage: 'en',
          privacyAcknowledged: true,
          privacyPolicyVersionTag: 'v1.0-approved',
        },
      },
      uow,
    );

    const apptA = uow.state.appointments[0]!;
    const apptB = uow.state.appointments[1]!;

    const confA = await confirmAppointmentByReception(
      {
        caller: receptionist,
        appointmentId: apptA.id,
        expectedVersion: apptA.version,
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        confirmedDate: TODAY_IST,
        sessionId: 'morning',
        allocationMode: 'exact_slot',
        startTime24: '09:30',
        endTime24: '09:45',
        correlationId: 'corr-conf-a',
        clock: FIXED_CLOCK,
      },
      uow,
    );

    // Consultant sees ONLY apptA in directory & calendar; DENIED on apptB!
    const consDir = await listAdminAppointmentsDirectory(
      { caller: consultantCaller, limit: 20, offset: 0, correlationId: 'corr-cons-dir' },
      uow,
    );
    expect(consDir.scopeMode).toBe('consultant_scoped');
    expect(consDir.items.map((i) => i.id)).toEqual([apptA.id]);

    const consDetailA = await getAdminAppointmentDetail(
      { caller: consultantCaller, appointmentId: apptA.id, correlationId: 'corr-cons-det-a' },
      uow,
    );
    expect(consDetailA.id).toBe(apptA.id);
    expect(consDetailA.operationalNotes).toEqual([]); // reception notes excluded

    await expect(
      getAdminAppointmentDetail(
        { caller: consultantCaller, appointmentId: apptB.id, correlationId: 'corr-cons-det-b' },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });

    const cal = await getAppointmentsCalendarWindow(
      {
        caller: consultantCaller,
        dateIso: TODAY_IST,
        viewMode: 'day',
        correlationId: 'corr-cons-cal',
      },
      uow,
    );
    expect(cal.events).toHaveLength(1);
    expect(cal.events[0]!.appointmentId).toBe(apptA.id);

    // Consultant cannot mutate appointments
    await expect(
      cancelOrDeclineAppointmentByReception(
        {
          caller: consultantCaller,
          appointmentId: apptA.id,
          expectedVersion: confA.appointment.version,
          nextStatus: 'CANCELLED',
          correlationId: 'corr-cons-cancel-denied',
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });

    // Patient submits cancellation request & reception approves -> releases slot!
    uow.state.settings = { ...uow.state.settings, appointmentRequestsEnabled: true };
    const cancelReq = await submitPatientCancellationRequest(
      {
        appointmentId: apptA.id,
        idempotencyKey: 'pat-cancel-idemp-1',
        reasonCategory: 'patient_requested',
        locale: 'en',
        immediateUnconfirmedCancelApproved: false,
        immediateConfirmedCancelApproved: false,
        correlationId: 'corr-pat-cancel',
        clock: FIXED_CLOCK,
      },
      uow,
    );
    const reviewRes = await reviewChangeRequestByReception(
      {
        caller: receptionist,
        changeRequestId: cancelReq.changeRequestId!,
        expectedChangeRequestVersion: 1,
        expectedAppointmentVersion: confA.appointment.version,
        decision: 'approve',
        correlationId: 'corr-cr-approve',
        clock: FIXED_CLOCK,
      },
      uow,
    );
    expect(reviewRes.appointment.status).toBe('CANCELLED');
    expect(
      uow.state.allocations.filter((a) => a.allocationStatus === 'ACTIVE'),
    ).toHaveLength(0);

    // Confirm apptB then mark NO_SHOW -> releases allocation
    const confB = await confirmAppointmentByReception(
      {
        caller: receptionist,
        appointmentId: apptB.id,
        expectedVersion: apptB.version,
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        confirmedDate: TODAY_IST,
        sessionId: 'morning',
        allocationMode: 'exact_slot',
        startTime24: '09:30',
        endTime24: '09:45',
        correlationId: 'corr-conf-b',
        clock: FIXED_CLOCK,
      },
      uow,
    );
    const noShowB = await markAppointmentNoShowByReception(
      {
        caller: receptionist,
        appointmentId: apptB.id,
        expectedVersion: confB.appointment.version,
        correlationId: 'corr-noshow-b',
        clock: FIXED_CLOCK,
      },
      uow,
    );
    expect(noShowB.status).toBe('NO_SHOW');
    expect(
      uow.state.allocations.filter((a) => a.allocationStatus === 'ACTIVE'),
    ).toHaveLength(0);

    // Receptionist denied operational reports; Auditor permitted aggregate report
    await expect(
      getAppointmentOperationalAnalytics(
        { caller: receptionist, correlationId: 'corr-rep-denied', clock: FIXED_CLOCK },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });

    const report = await getAppointmentOperationalAnalytics(
      { caller: auditorCaller, correlationId: 'corr-rep-ok', clock: FIXED_CLOCK },
      uow,
    );
    expect(report.state).toBe('available');
    expect(report.totals.cancelled).toBe(1);
    expect(report.totals.noShow).toBe(1);
  });
});
