import { describe, expect, it, vi } from 'vitest';
import { createFixedClock } from '@/lib/date-time/hospital-time';
import {
  issueAppointmentAccessToken,
  lookupAppointmentWithVerifiedToken,
} from '@/services/appointments/appointment-access-service';
import { evaluateAppointmentAvailability } from '@/services/appointments/appointment-availability-service';
import {
  confirmAppointmentRequest,
  proposeAppointmentReschedule,
  transitionAppointmentStatus,
} from '@/services/appointments/appointment-lifecycle-service';
import { createAppointmentRequest } from '@/services/appointments/create-appointment-request-service';
import {
  createGeneralEnquiry,
  updateEnquiryWorkflowStatus,
} from '@/services/enquiries/enquiry-service';
import {
  TEST_APPROVED_SCHEDULE,
  TEST_STAFF_ID,
  TEST_VERIFIED_CONSULTANT_ID,
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

vi.mock('server-only', () => ({}));

describe('Transactional appointment & enquiry application services', () => {
  const fixedClock = createFixedClock('2026-11-29T06:00:00.000Z');

  it('completes all 15 request-creation steps atomically, stores REQUESTED (never CONFIRMED), and enforces idempotency', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());

    const basePayload = {
      idempotencyKey: 'req-key-0000-0000-0000-000000000001',
      patientFullName: 'Sita Devi',
      patientPhone: '9848012345',
      specialitySlug: 'orthopaedics' as const,
      requestedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
      consultationType: 'in_person' as const,
      preferredDate: '2026-11-30',
      preferredSession: 'MORNING' as const,
      preferredLanguage: 'en' as const,
      privacyAcknowledged: true as const,
      privacyPolicyVersionTag: 'v1.0-approved',
    };

    const result1 = await createAppointmentRequest(basePayload, uow, {
      correlationId: 'corr-1',
      clock: fixedClock,
      ipHash: 'hash-ip-1',
    });

    expect(result1.status).toBe('REQUESTED');
    expect(result1.referenceCode).toMatch(/^EH-20261129-/);
    expect(uow.state.appointments).toHaveLength(1);
    expect(uow.state.allocations).toHaveLength(0); // Never reserves capacity on unconfirmed request
    expect(uow.state.statusHistory).toHaveLength(1);
    expect(uow.state.privacyAcknowledgements).toHaveLength(1);
    expect(uow.state.outbox).toHaveLength(1);
    expect(uow.state.outbox[0]?.eventType).toBe('AppointmentRequested');
    expect(JSON.stringify(uow.state.outbox[0]?.payload)).not.toContain('9848012345');
    expect(JSON.stringify(uow.state.auditEvents[0])).not.toContain('9848012345');

    // Replaying exact same idempotency key does NOT duplicate appointment or outbox event
    const result2 = await createAppointmentRequest(basePayload, uow, {
      correlationId: 'corr-2',
      clock: fixedClock,
    });
    expect(result2.referenceCode).toBe(result1.referenceCode);
    expect(uow.state.appointments).toHaveLength(1);
    expect(uow.state.outbox).toHaveLength(1);

    // Reusing same idempotency key with materially different payload rejects with conflict
    await expect(
      createAppointmentRequest(
        {
          ...basePayload,
          patientFullName: 'Changed Patient Name',
        },
        uow,
        { correlationId: 'corr-3', clock: fixedClock },
      ),
    ).rejects.toThrowError(/different appointment payload/i);
  });

  it('allows family members sharing the same telephone number without merging patients or false duplicate blocks', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());

    const parentResult = await createAppointmentRequest(
      {
        idempotencyKey: 'family-key-0001-0000-000000000001',
        patientFullName: 'Venkatesh Rao',
        patientPhone: '9848012345',
        specialitySlug: 'orthopaedics',
        requestedConsultantId: null,
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        privacyAcknowledged: true,
        privacyPolicyVersionTag: 'v1.0-approved',
      },
      uow,
      { correlationId: 'corr-fam-1', clock: fixedClock },
    );

    const childResult = await createAppointmentRequest(
      {
        idempotencyKey: 'family-key-0002-0000-000000000002',
        patientFullName: 'Ananya Rao',
        patientPhone: '9848012345',
        isRepresentedPatient: true,
        representativeName: 'Venkatesh Rao',
        representativeRelationship: 'parent',
        specialitySlug: 'orthopaedics',
        requestedConsultantId: null,
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        privacyAcknowledged: true,
        privacyPolicyVersionTag: 'v1.0-approved',
      },
      uow,
      { correlationId: 'corr-fam-2', clock: fixedClock },
    );

    expect(parentResult.referenceCode).not.toBe(childResult.referenceCode);
    expect(uow.state.patients).toHaveLength(2);
    expect(uow.state.appointments).toHaveLength(2);

    // Submitting identical request again for SAME patient triggers duplicate protection
    await expect(
      createAppointmentRequest(
        {
          idempotencyKey: 'family-key-0003-0000-000000000003',
          patientFullName: 'Venkatesh Rao',
          patientPhone: '9848012345',
          specialitySlug: 'orthopaedics',
          requestedConsultantId: null,
          preferredDate: '2026-11-30',
          preferredSession: 'MORNING',
          privacyAcknowledged: true,
          privacyPolicyVersionTag: 'v1.0-approved',
        },
        uow,
        { correlationId: 'corr-fam-dup', clock: fixedClock },
      ),
    ).rejects.toThrowError(/duplicate active appointment/i);
  });

  it('prevents double-booking and session capacity exhaustion, preserves original preferences on reschedule, and releases allocations on cancel', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());

    await createAppointmentRequest(
      {
        idempotencyKey: 'slot-req-1-0000-0000-000000000001',
        patientFullName: 'Patient One',
        patientPhone: '9848011111',
        specialitySlug: 'orthopaedics',
        requestedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        privacyAcknowledged: true,
        privacyPolicyVersionTag: 'v1.0-approved',
      },
      uow,
      { correlationId: 'c1', clock: fixedClock },
    );

    await createAppointmentRequest(
      {
        idempotencyKey: 'slot-req-2-0000-0000-000000000002',
        patientFullName: 'Patient Two',
        patientPhone: '9848022222',
        specialitySlug: 'orthopaedics',
        requestedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        privacyAcknowledged: true,
        privacyPolicyVersionTag: 'v1.0-approved',
      },
      uow,
      { correlationId: 'c2', clock: fixedClock },
    );

    const appt1 = uow.state.appointments[0]!;
    const appt2 = uow.state.appointments[1]!;

    // Confirm #1 with exact 10:00–10:15 slot
    const confirmed1 = await confirmAppointmentRequest(
      {
        appointmentId: appt1.id,
        expectedVersion: appt1.version,
        assignedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
        allocationMode: 'exact_slot',
        slotDate: '2026-11-30',
        sessionId: 'morning',
        confirmedStartAt: new Date('2026-11-30T04:30:00.000Z'),
        confirmedEndAt: new Date('2026-11-30T04:45:00.000Z'),
      },
      uow,
      {
        actorType: 'reception_staff',
        actorId: TEST_STAFF_ID,
        correlationId: 'conf-1',
        clock: fixedClock,
      },
    );
    expect(confirmed1.status).toBe('CONFIRMED');
    expect(uow.state.allocations).toHaveLength(1);

    // Overlapping exact slot for #2 MUST reject
    await expect(
      confirmAppointmentRequest(
        {
          appointmentId: appt2.id,
          expectedVersion: appt2.version,
          assignedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
          allocationMode: 'exact_slot',
          slotDate: '2026-11-30',
          sessionId: 'morning',
          confirmedStartAt: new Date('2026-11-30T04:40:00.000Z'),
          confirmedEndAt: new Date('2026-11-30T04:55:00.000Z'),
        },
        uow,
        {
          actorType: 'reception_staff',
          actorId: TEST_STAFF_ID,
          correlationId: 'conf-overlap',
          clock: fixedClock,
        },
      ),
    ).rejects.toThrowError(/overlapping/i);

    // Non-overlapping exact slot succeeds cleanly (consumes capacity 2 of approvedCapacity=2)
    await confirmAppointmentRequest(
      {
        appointmentId: appt2.id,
        expectedVersion: appt2.version,
        assignedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
        allocationMode: 'exact_slot',
        slotDate: '2026-11-30',
        sessionId: 'morning',
        confirmedStartAt: new Date('2026-11-30T05:00:00.000Z'),
        confirmedEndAt: new Date('2026-11-30T05:15:00.000Z'),
      },
      uow,
      {
        actorType: 'reception_staff',
        actorId: TEST_STAFF_ID,
        correlationId: 'conf-2',
        clock: fixedClock,
      },
    );

    const availabilityNowFull = await evaluateAppointmentAvailability(
      {
        specialitySlug: 'orthopaedics',
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        clock: fixedClock,
      },
      uow,
    );
    expect(availabilityNowFull.state).toBe('APPROVED_SESSION_FULL');
    expect(TEST_APPROVED_SCHEDULE.approvedCapacity).toBe(2);

    // Propose reschedule preserves patient's original preferredDate & preferredSession AND releases allocation
    const rescheduled = await proposeAppointmentReschedule(
      {
        appointmentId: appt1.id,
        expectedVersion: confirmed1.version,
        reasonCode: 'doctor_emergency_shift',
        patientFacingMessage: {
          en: 'Evening slot 4:30 PM proposed.',
          te: 'సాయంత్రం 4:30 సమయం సూచించబడింది.',
        },
      },
      uow,
      {
        actorType: 'reception_staff',
        actorId: TEST_STAFF_ID,
        correlationId: 'resched-1',
        clock: fixedClock,
      },
    );
    expect(rescheduled.preferredDate).toBe('2026-11-30');
    expect(rescheduled.preferredSession).toBe('MORNING');
    expect(rescheduled.status).toBe('RESCHEDULE_PROPOSED');

    // Proposed reschedule CANNOT transition directly to CONFIRMED without acceptance
    await expect(
      confirmAppointmentRequest(
        {
          appointmentId: appt1.id,
          expectedVersion: rescheduled.version,
          assignedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
          allocationMode: 'exact_slot',
          slotDate: '2026-11-30',
          sessionId: 'evening',
          confirmedStartAt: new Date('2026-11-30T11:00:00.000Z'),
          confirmedEndAt: new Date('2026-11-30T11:15:00.000Z'),
        },
        uow,
        {
          actorType: 'reception_staff',
          actorId: TEST_STAFF_ID,
          correlationId: 'resched-unaccepted',
          clock: fixedClock,
        },
      ),
    ).rejects.toThrowError(/acceptance/i);

    // Stale version fails optimistic lock check cleanly
    await expect(
      transitionAppointmentStatus(
        {
          appointmentId: appt1.id,
          expectedVersion: confirmed1.version, // stale!
          nextStatus: 'CANCELLED',
          actorType: 'patient',
          actorId: null,
          reasonCode: 'patient_cancelled',
          correlationId: 'cancel-stale',
          clock: fixedClock,
        },
        uow,
      ),
    ).rejects.toThrowError(/stale/i);

    const cancelled2 = await transitionAppointmentStatus(
      {
        appointmentId: appt2.id,
        expectedVersion: uow.state.appointments[1]!.version,
        nextStatus: 'CANCELLED',
        actorType: 'patient',
        actorId: null,
        reasonCode: 'patient_cancelled',
        correlationId: 'cancel-2',
        clock: fixedClock,
      },
      uow,
    );
    expect(cancelled2.status).toBe('CANCELLED');
    expect(
      uow.state.allocations.every((a) => a.allocationStatus === 'RELEASED'),
    ).toBe(true);
  });

  it('protects appointment status lookup with hashed opaque tokens and handles enquiry workflow boundaries', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());

    const created = await createAppointmentRequest(
      {
        idempotencyKey: 'token-req-1-0000-0000-000000000001',
        patientFullName: 'Lakshmi Devi',
        patientPhone: '9848055555',
        specialitySlug: 'orthopaedics',
        requestedConsultantId: null,
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        privacyAcknowledged: true,
        privacyPolicyVersionTag: 'v1.0-approved',
      },
      uow,
      { correlationId: 'tok-init', clock: fixedClock },
    );

    const apptId = uow.state.appointments[0]!.id;

    // Lookup by reference alone MUST deny access
    await expect(
      lookupAppointmentWithVerifiedToken(
        {
          referenceCode: created.referenceCode,
          rawToken: null,
          correlationId: 'tok-denied-1',
          verificationEnabled: true,
          clock: fixedClock,
        },
        uow,
      ),
    ).rejects.toThrowError(/denied/i);

    const issued = await issueAppointmentAccessToken(
      {
        appointmentId: apptId,
        purpose: 'status_lookup',
        ttlMinutes: 30,
        correlationId: 'tok-issue',
        clock: fixedClock,
      },
      uow,
    );

    // Database stores hash, NEVER raw token
    expect(uow.state.accessTokens[0]?.tokenHash).not.toBe(issued.rawToken);

    const fetched = await lookupAppointmentWithVerifiedToken(
      {
        referenceCode: created.referenceCode,
        rawToken: issued.rawToken,
        correlationId: 'tok-ok',
        verificationEnabled: true,
        consumeToken: true,
        clock: fixedClock,
      },
      uow,
    );
    expect(fetched.referenceCode).toBe(created.referenceCode);

    // Consumed token cannot be replayed
    await expect(
      lookupAppointmentWithVerifiedToken(
        {
          referenceCode: created.referenceCode,
          rawToken: issued.rawToken,
          correlationId: 'tok-replay',
          verificationEnabled: true,
          consumeToken: true,
          clock: fixedClock,
        },
        uow,
      ),
    ).rejects.toThrowError(/consumed/i);

    // Enquiry workflow stores non-medical enquiry safely without logging message text in audit/outbox
    const enquiry = await createGeneralEnquiry(
      {
        contactName: 'Ramesh Babu',
        telephone: '9848099999',
        category: 'admission_information',
        messageBody: 'Enquiring about planned admission desk timings.',
        preferredLanguage: 'en',
        privacyAcknowledged: true,
        privacyPolicyVersionTag: 'v1.0-approved',
      },
      uow,
      { correlationId: 'enq-1', clock: fixedClock },
    );
    expect(enquiry.status).toBe('RECEIVED');
    const storedEnquiry = uow.state.enquiries[0]!;
    const enquiryAudit = uow.state.auditEvents.find(
      (e) => e.resourceId === storedEnquiry.id,
    );
    expect(JSON.stringify(enquiryAudit)).not.toContain('planned admission desk');

    // Public anonymous client cannot modify administrative enquiry status
    await expect(
      updateEnquiryWorkflowStatus(
        {
          enquiryId: storedEnquiry.id,
          expectedVersion: storedEnquiry.version,
          nextStatus: 'CLOSED',
          actorType: 'patient',
          actorId: null,
          reasonCode: null,
          correlationId: 'enq-unauth',
        },
        uow,
      ),
    ).rejects.toThrowError(/staff identity/i);
  });
});
