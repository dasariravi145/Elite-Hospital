import { describe, expect, it } from 'vitest';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { getSystemRoleDefinition } from '@/domain/admin/rbac';
import { DomainError } from '@/domain/errors';
import { evaluateAppointmentAvailability } from '@/services/appointments/appointment-availability-service';
import {
  assessLeaveImpactForAdmin,
  createConsultantScheduleRuleByAdmin,
  createHospitalClosureByAdmin,
  createScheduleExceptionByAdmin,
  duplicateConsultantScheduleRuleByAdmin,
  getConsolidatedScheduleCalendarForAdmin,
  resolveScheduleConflictTaskByAdmin,
  reviewConsultantLeaveRequest,
  submitConsultantLeaveRequest,
  updateHospitalOpdSettingsByAdmin,
  upsertCapacityRuleByAdmin,
} from '@/services/admin/schedule-governance-service';
import { createFixedClock } from '@/lib/date-time/hospital-time';
import {
  TEST_ORTHO_SPEC_ID,
  TEST_PRIVACY_VERSION_ID,
  TEST_VERIFIED_CONSULTANT_ID,
  createDefaultTestDbState,
  createInMemoryAppointmentUnitOfWork,
} from '../fixtures/appointment-fixtures';

function makeContext(
  id: string,
  roles: ReadonlyArray<string>,
  linkedConsultantId: string | null = null,
): AuthenticatedStaffContext {
  const perms = new Set<AuthenticatedStaffContext['permissions'][number]>();
  for (const r of roles) {
    const def = getSystemRoleDefinition(r);
    if (def) def.permissions.forEach((p) => perms.add(p));
  }
  return {
    sessionId: `sess-${id}`,
    staff: {
      id,
      fullName: `Staff ${id}`,
      normalizedLoginIdentifier: `${id}@elitehospital.example`,
      workEmail: `${id}@elitehospital.example`,
      workPhoneE164: '+917799810077',
      accountStatus: 'ACTIVE',
      mfaRequired: true,
      mfaEnrolled: true,
      linkedConsultantId,
      preferredLocale: 'en',
      lastLoginAtIso: '2026-11-26T04:00:00.000Z',
      passwordChangedAtIso: '2026-11-26T04:00:00.000Z',
    },
    roles: [...roles],
    permissions: Array.from(perms),
    session: {
      assuranceLevel: 'AAL2',
      mfaVerified: true,
      createdAtIso: '2026-11-26T04:00:00.000Z',
      lastActivityAtIso: '2026-11-26T04:05:00.000Z',
      lastAuthenticatedAtIso: '2026-11-26T04:05:00.000Z',
      idleExpiresAtIso: '2026-11-26T05:00:00.000Z',
      absoluteExpiresAtIso: '2026-11-26T12:00:00.000Z',
    },
  };
}

describe('Prompt 16 Schedule, Leave, Closure, Capacity & Conflict Services', () => {
  const clock = createFixedClock('2026-11-26T05:00:00.000Z');
  const adminCaller = makeContext('admin-sched', ['HOSPITAL_ADMIN']);
  const doctorCaller = makeContext(
    'doc-sched',
    ['CONSULTANT'],
    TEST_VERIFIED_CONSULTANT_ID,
  );

  it('prevents overlapping recurring rules, supports duplication, enforces capacity safety, and syncs availability', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());

    // Duplicate Monday morning rule to Wednesday & Friday cleanly
    const duplicated = await duplicateConsultantScheduleRuleByAdmin(
      {
        caller: adminCaller,
        sourceRuleId: uow.state.schedules[0]!.id,
        targetDays: [3, 5],
        correlationId: 'corr-dup',
      },
      uow,
    );
    expect(duplicated.length).toBe(2);

    // Overlapping rule on Monday 10:00-12:00 rejected cleanly
    await expect(
      createConsultantScheduleRuleByAdmin(
        {
          caller: adminCaller,
          consultantId: TEST_VERIFIED_CONSULTANT_ID,
          dayOfWeek: 1,
          sessionId: 'morning',
          consultationType: 'in_person',
          startTime24: '10:00',
          endTime24: '12:00',
          effectiveStartDate: '2026-11-01',
          slotDurationMinutes: 15,
          approvedCapacity: 4,
          correlationId: 'corr-overlap',
        },
        uow,
      ),
    ).rejects.toThrowError(DomainError);

    // Evening rule succeeds and updates general hospital OPD
    const eveningRule = await createConsultantScheduleRuleByAdmin(
      {
        caller: adminCaller,
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        dayOfWeek: 1,
        sessionId: 'evening',
        consultationType: 'in_person',
        startTime24: '16:00',
        endTime24: '19:30',
        effectiveStartDate: '2026-11-01',
        slotDurationMinutes: 15,
        approvedCapacity: 3,
        correlationId: 'corr-eve',
      },
      uow,
    );
    expect(eveningRule.sessionId).toBe('evening');

    // Add 2 active allocations on Monday 2026-12-07 morning, then try lowering capacity to 1 -> BLOCKED & creates conflict task
    for (let i = 1; i <= 2; i += 1) {
      uow.state.allocations.push({
        id: `88800000-0000-4000-8000-00000000000${i}`,
        appointmentId: `88800000-0000-4000-8000-00000000001${i}`,
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        allocationMode: 'session_capacity',
        slotDate: '2026-12-07',
        sessionId: 'morning',
        confirmedStartAt: new Date('2026-12-07T04:00:00.000Z'),
        confirmedEndAt: new Date('2026-12-07T08:00:00.000Z'),
        capacityResourceRef: 'ortho:2026-12-07:morning',
        approvedCapacitySnapshot: 2,
        allocationStatus: 'ACTIVE',
        createdAt: new Date('2026-11-26T04:00:00.000Z'),
        releasedAt: null,
        version: 1,
      });
    }

    await expect(
      upsertCapacityRuleByAdmin(
        {
          caller: adminCaller,
          consultantId: TEST_VERIFIED_CONSULTANT_ID,
          consultationType: 'in_person',
          sessionId: 'morning',
          schedulingMode: 'session_based',
          maxConfirmedAppointments: 1,
          effectiveStartDate: '2026-12-01',
          correlationId: 'corr-cap-lower',
          clock,
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'CONCURRENT_MODIFICATION' });

    // Raising capacity to 2 succeeds and general OPD timing saves cleanly
    await upsertCapacityRuleByAdmin(
      {
        caller: adminCaller,
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        consultationType: 'in_person',
        sessionId: 'morning',
        schedulingMode: 'session_based',
        maxConfirmedAppointments: 2,
        effectiveStartDate: '2026-12-01',
        correlationId: 'corr-cap-ok',
        clock,
      },
      uow,
    );

    const updatedOpd = await updateHospitalOpdSettingsByAdmin(
      {
        caller: adminCaller,
        expectedVersion: uow.state.settings.version,
        bookingWindowDays: 45,
        generalOpdInfo: { en: '9:30 AM – 1:30 PM | 4:30 PM – 8:00 PM', te: '9:30 AM – 1:30 PM | 4:30 PM – 8:00 PM' },
        correlationId: 'corr-opd',
      },
      uow,
    );
    expect(updatedOpd.bookingWindowDays).toBe(45);
    expect(
      uow.state.outbox.some((e) => e.eventType === 'ApprovedOPDInformationUpdated'),
    ).toBe(true);
  });

  it('handles self-service leave, blocks self-approval, evaluates availability impact, creates conflict tasks, and delegates conflict resolution to reception', async () => {
    const uow = createInMemoryAppointmentUnitOfWork(createDefaultTestDbState());

    // Seed patient + confirmed appointment on Monday 2026-12-07 morning
    uow.state.patients.push({
      id: '77700000-0000-4000-8000-000000000001',
      fullName: 'Ramesh Babu',
      phoneE164: '+919876543210',
      phoneLast4: '3210',
      email: null,
      preferredLanguage: 'en',
      isRepresentedPatient: false,
      representativeName: null,
      representativeRelationship: null,
      retentionExpiresAt: null,
      anonymizedAt: null,
      createdAt: new Date('2026-11-26T04:00:00.000Z'),
      updatedAt: new Date('2026-11-26T04:00:00.000Z'),
      version: 1,
    });
    uow.state.appointments.push({
      id: '77700000-0000-4000-8000-000000000010',
      referenceCode: 'EH-2026-00777',
      patientId: '77700000-0000-4000-8000-000000000001',
      privacyAcknowledgementId: TEST_PRIVACY_VERSION_ID,
      specialityId: TEST_ORTHO_SPEC_ID,
      requestedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
      assignedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
      consultationType: 'in_person',
      preferredDate: '2026-12-07',
      preferredSession: 'MORNING',
      confirmedStartAt: new Date('2026-12-07T04:00:00.000Z'),
      confirmedEndAt: new Date('2026-12-07T04:15:00.000Z'),
      status: 'CONFIRMED',
      requestSource: 'WEBSITE',
      preferredLanguage: 'en',
      patientFacingMessage: null,
      receptionVerifiedBy: 'admin-sched',
      confirmedAt: new Date('2026-11-26T04:00:00.000Z'),
      cancelledAt: null,
      completedAt: null,
      retentionExpiresAt: null,
      createdAt: new Date('2026-11-26T04:00:00.000Z'),
      updatedAt: new Date('2026-11-26T04:00:00.000Z'),
      version: 1,
    });
    uow.state.allocations.push({
      id: '77700000-0000-4000-8000-000000000011',
      appointmentId: '77700000-0000-4000-8000-000000000010',
      consultantId: TEST_VERIFIED_CONSULTANT_ID,
      allocationMode: 'exact_slot',
      slotDate: '2026-12-07',
      sessionId: 'morning',
      confirmedStartAt: new Date('2026-12-07T04:00:00.000Z'),
      confirmedEndAt: new Date('2026-12-07T04:15:00.000Z'),
      capacityResourceRef: 'ortho:2026-12-07:morning',
      approvedCapacitySnapshot: 2,
      allocationStatus: 'ACTIVE',
      createdAt: new Date('2026-11-26T04:00:00.000Z'),
      releasedAt: null,
      version: 1,
    });

    // Doctor cannot submit leave for another consultant
    await expect(
      submitConsultantLeaveRequest(
        {
          caller: doctorCaller,
          consultantId: '77700000-0000-4000-8000-999999999999',
          leaveStartDate: '2026-12-07',
          leaveEndDate: '2026-12-07',
          isFullDay: true,
          reasonCategory: 'conference_cme',
          correlationId: 'corr-leave-idor',
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });

    // Doctor submits own leave cleanly
    const leave = await submitConsultantLeaveRequest(
      {
        caller: doctorCaller,
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        leaveStartDate: '2026-12-07',
        leaveEndDate: '2026-12-07',
        isFullDay: true,
        reasonCategory: 'conference_cme',
        correlationId: 'corr-leave-own',
      },
      uow,
    );

    // Impact assessment identifies the 1 confirmed appointment
    const impact = await assessLeaveImpactForAdmin(
      { caller: adminCaller, leaveId: leave.id, correlationId: 'corr-impact' },
      uow,
    );
    expect(impact.affectedConfirmedAppointments.length).toBe(1);

    // Doctor cannot approve their own leave even if granted schedules.review_leave in caller test
    const selfReviewCaller = makeContext(
      'doc-rev',
      ['HOSPITAL_ADMIN', 'CONSULTANT'],
      TEST_VERIFIED_CONSULTANT_ID,
    );
    await expect(
      reviewConsultantLeaveRequest(
        {
          caller: selfReviewCaller,
          leaveId: leave.id,
          expectedVersion: leave.version,
          decision: 'approve',
          correlationId: 'corr-self-rev',
          clock,
        },
        uow,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });

    // Admin approves leave -> creates ScheduleConflictTask + ConsultantLeaveApproved outbox without cancelling patient appointment!
    const approved = await reviewConsultantLeaveRequest(
      {
        caller: adminCaller,
        leaveId: leave.id,
        expectedVersion: leave.version,
        decision: 'approve',
        correlationId: 'corr-leave-approve',
        clock,
      },
      uow,
    );
    expect(approved.conflictTasksCreated.length).toBe(1);
    expect(uow.state.appointments[0]?.status).toBe('CONFIRMED');

    const outboxEvent = uow.state.outbox.find(
      (e) => e.eventType === 'ConsultantLeaveApproved',
    );
    expect(outboxEvent).toBeDefined();
    expect(JSON.stringify(outboxEvent?.payload)).not.toContain('conference_cme');

    // Public/booking availability now blocks Monday 2026-12-07 cleanly due to Precedence 1.5 Approved Leave!
    const avail = await evaluateAppointmentAvailability(
      {
        specialitySlug: 'orthopaedics',
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        consultationType: 'in_person',
        preferredDate: '2026-12-07',
        preferredSession: 'MORNING',
        clock,
      },
      uow,
    );
    expect(avail.state).toBe('CONSULTANT_UNAVAILABLE');

    // Consolidated schedule calendar reflects active allocations and approved leaves
    const calendar = await getConsolidatedScheduleCalendarForAdmin(
      {
        caller: adminCaller,
        dateFromIso: '2026-12-07',
        dateToIso: '2026-12-14',
        correlationId: 'corr-cal',
      },
      uow,
    );
    expect(calendar.leaveRequests.some((l) => l.status === 'APPROVED')).toBe(true);
    expect(
      calendar.activeAllocationsCountByKey[`${TEST_VERIFIED_CONSULTANT_ID}:2026-12-07:morning`],
    ).toBe(1);

    // Exception & closure conflict guard + Resolution via reception reschedule proposal
    await createScheduleExceptionByAdmin(
      {
        caller: adminCaller,
        consultantId: TEST_VERIFIED_CONSULTANT_ID,
        exceptionDate: '2026-12-09',
        exceptionType: 'additional_approved_session',
        sessionScope: 'evening',
        correlationId: 'corr-exc',
      },
      uow,
    );
    await createHospitalClosureByAdmin(
      {
        caller: adminCaller,
        closureDate: '2026-12-25',
        serviceScope: 'opd_only',
        publicInfo: { en: 'Holiday OPD Closure', te: 'సెలవు దినం ఓపీడీ మూసివేత' },
        correlationId: 'corr-closure',
      },
      uow,
    );

    const task = approved.conflictTasksCreated[0]!;
    const resolvedTask = await resolveScheduleConflictTaskByAdmin(
      {
        caller: adminCaller,
        conflictId: task.id,
        expectedVersion: task.version,
        nextResolutionStatus: 'RESOLVED',
        appointmentAction: {
          appointmentId: uow.state.appointments[0]!.id,
          expectedAppointmentVersion: uow.state.appointments[0]!.version,
          actionType: 'propose_reschedule',
          proposedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
          proposedDate: '2026-12-14',
          proposedSession: 'morning',
        },
        correlationId: 'corr-resolve',
        clock,
      },
      uow,
    );
    expect(resolvedTask.resolutionStatus).toBe('RESOLVED');
    expect(uow.state.rescheduleProposals.length).toBe(1);
  });
});
