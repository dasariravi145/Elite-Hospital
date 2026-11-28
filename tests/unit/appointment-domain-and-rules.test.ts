import { describe, expect, it, vi } from 'vitest';
import {
  doScheduleRulesOverlap,
  evaluateAvailabilityState,
  hasBlockingDuplicateRequest,
  validateBookingEligibilityRules,
} from '@/domain/appointments/business-rules';
import { toPublicAppointmentDTO } from '@/domain/appointments/dto-mappers';
import {
  generateAppointmentReference,
  generateEnquiryReference,
} from '@/domain/appointments/reference-generator';
import {
  DEFAULT_RETENTION_POLICY,
  createAesGcmFieldEncryptor,
  generateOpaqueAccessToken,
  hashOpaqueToken,
} from '@/domain/appointments/security';
import {
  assertValidAppointmentTransition,
  assertValidEnquiryTransition,
  canTransitionLifecycleStatus,
  isTerminalAppointmentStatus,
} from '@/domain/appointments/state-machine';
import { DomainError } from '@/domain/errors';
import { buildReferenceSeedPlan } from '@/database/reference-seed';
import { patients } from '@/database/schema';
import {
  addCalendarDaysIso,
  createFixedClock,
  getHospitalWeekday,
  hospitalLocalToUtcDate,
  isPastHospitalDate,
  isValidIsoCalendarDate,
  isWithinHospitalBookingWindow,
  toHospitalIsoDate,
} from '@/lib/date-time/hospital-time';
import {
  TEST_APPROVED_PRIVACY_VERSION,
  TEST_APPROVED_SCHEDULE,
  TEST_DRAFT_PRIVACY_VERSION,
  TEST_HOSPITAL_SETTINGS,
  TEST_INACTIVE_SPEC_ID,
  TEST_ORTHO_SPEC_ID,
  TEST_SPECIALITIES,
  TEST_UNPUBLISHED_CONSULTANT,
  TEST_VERIFIED_CONSULTANT,
  TEST_VERIFIED_CONSULTANT_ID,
} from '../fixtures/appointment-fixtures';

vi.mock('server-only', () => ({}));

describe('Date & time boundaries (Asia/Kolkata & UTC safety)', () => {
  it('validates real calendar dates and enforces Asia/Kolkata boundaries independent of host UTC clock', () => {
    expect(isValidIsoCalendarDate('2026-11-30')).toBe(true);
    expect(isValidIsoCalendarDate('2026-02-30')).toBe(false);
    expect(isValidIsoCalendarDate('2026-13-01')).toBe(false);

    // 2026-11-29T19:00:00.000Z corresponds to 2026-11-30 00:30 AM IST (already Monday in Tirupati!)
    const istMidnightPlusClock = createFixedClock('2026-11-29T19:00:00.000Z');
    expect(toHospitalIsoDate(istMidnightPlusClock.now())).toBe('2026-11-30');
    expect(getHospitalWeekday('2026-11-30')).toBe(1); // Monday
    expect(getHospitalWeekday('2026-11-29')).toBe(7); // Sunday

    expect(isPastHospitalDate('2026-11-29', istMidnightPlusClock)).toBe(true);
    expect(isPastHospitalDate('2026-11-30', istMidnightPlusClock)).toBe(false);
    expect(
      isWithinHospitalBookingWindow('2026-12-30', 30, istMidnightPlusClock),
    ).toBe(true);
    expect(
      isWithinHospitalBookingWindow('2026-12-31', 30, istMidnightPlusClock),
    ).toBe(false);
    expect(addCalendarDaysIso('2026-11-30', 1)).toBe('2026-12-01');

    // 9:30 AM IST on 2026-11-30 is 04:00:00Z
    expect(hospitalLocalToUtcDate('2026-11-30', '09:30').toISOString()).toBe(
      '2026-11-30T04:00:00.000Z',
    );
  });
});

describe('Appointment & enquiry state machines and opaque reference generation', () => {
  it('generates opaque non-sequential CSPRNG appointment and enquiry references without PII', () => {
    const refA = generateAppointmentReference('2026-11-30');
    const refB = generateAppointmentReference('2026-11-30');
    const enqRef = generateEnquiryReference('2026-11-30');

    expect(refA).toMatch(/^EH-20261130-[A-HJ-NP-Z2-9]{8}$/);
    expect(refB).toMatch(/^EH-20261130-[A-HJ-NP-Z2-9]{8}$/);
    expect(refA).not.toBe(refB);
    expect(enqRef).toMatch(/^ENQ-20261130-[A-HJ-NP-Z2-9]{8}$/);
  });

  it('enforces transition rules, terminal locks, and reschedule acceptance requirements', () => {
    expect(canTransitionLifecycleStatus('REQUESTED', 'UNDER_REVIEW')).toBe(true);
    expect(canTransitionLifecycleStatus('CONFIRMED', 'CHECKED_IN')).toBe(true);
    expect(canTransitionLifecycleStatus('CHECKED_IN', 'COMPLETED')).toBe(true);
    expect(isTerminalAppointmentStatus('COMPLETED')).toBe(true);
    expect(isTerminalAppointmentStatus('CANCELLED')).toBe(true);
    expect(isTerminalAppointmentStatus('DECLINED')).toBe(true);
    expect(isTerminalAppointmentStatus('EXPIRED')).toBe(true);

    // Terminal states cannot reopen via ordinary updates
    expect(() => assertValidAppointmentTransition('CANCELLED', 'CONFIRMED')).toThrowError(
      DomainError,
    );
    expect(() => assertValidAppointmentTransition('COMPLETED', 'CHECKED_IN')).toThrowError(
      DomainError,
    );

    // Reschedule confirmation requires explicit patient acceptance or reception confirmation
    expect(() =>
      assertValidAppointmentTransition('RESCHEDULE_PROPOSED', 'CONFIRMED', {}),
    ).toThrowError(DomainError);

    expect(() =>
      assertValidAppointmentTransition('RESCHEDULE_PROPOSED', 'CONFIRMED', {
        rescheduleAcceptedByPatient: true,
      }),
    ).not.toThrow();

    expect(() => assertValidEnquiryTransition('RECEIVED', 'UNDER_REVIEW')).not.toThrow();
    expect(() => assertValidEnquiryTransition('SPAM', 'RESPONDED')).toThrowError(
      DomainError,
    );
  });
});

describe('Booking business rules, availability states, schedule precedence & duplicate protection', () => {
  const fixedClock = createFixedClock('2026-11-29T06:00:00.000Z'); // Sun IST -> Mon 2026-11-30 is tomorrow
  const activeOrtho = TEST_SPECIALITIES[0]!;
  const inactiveSpec = TEST_SPECIALITIES[2]!;

  it('evaluates all 8 availability states cleanly with exception precedence over recurring rules', () => {
    // 1. REQUESTS_DISABLED
    expect(
      evaluateAvailabilityState({
        settings: { ...TEST_HOSPITAL_SETTINGS, appointmentRequestsEnabled: false },
        speciality: activeOrtho,
        consultant: TEST_VERIFIED_CONSULTANT,
        consultationType: 'in_person',
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        closures: [],
        schedules: [TEST_APPROVED_SCHEDULE],
        exceptions: [],
        clock: fixedClock,
      }).state,
    ).toBe('REQUESTS_DISABLED');

    // 2. OPD_CLOSED (Sunday & Hospital Closure)
    expect(
      evaluateAvailabilityState({
        settings: TEST_HOSPITAL_SETTINGS,
        speciality: activeOrtho,
        consultant: TEST_VERIFIED_CONSULTANT,
        consultationType: 'in_person',
        preferredDate: '2026-11-29',
        preferredSession: 'MORNING',
        closures: [],
        schedules: [TEST_APPROVED_SCHEDULE],
        exceptions: [],
        clock: fixedClock,
      }).state,
    ).toBe('OPD_CLOSED');

    expect(
      evaluateAvailabilityState({
        settings: TEST_HOSPITAL_SETTINGS,
        speciality: activeOrtho,
        consultant: TEST_VERIFIED_CONSULTANT,
        consultationType: 'in_person',
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        closures: [
          {
            id: 'cl-1',
            closureDate: '2026-11-30',
            serviceScope: 'opd_only',
            specialityId: null,
            sessionId: null,
            publicInfo: null,
            internalReason: 'Holiday closure',
            approvalStatus: 'approved',
            isActive: true,
          },
        ],
        schedules: [TEST_APPROVED_SCHEDULE],
        exceptions: [],
        clock: fixedClock,
      }).state,
    ).toBe('OPD_CLOSED');

    // 3. CONFIRMATION_REQUIRED when no consultant specified
    expect(
      evaluateAvailabilityState({
        settings: TEST_HOSPITAL_SETTINGS,
        speciality: activeOrtho,
        consultant: null,
        consultationType: 'in_person',
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        closures: [],
        schedules: [],
        exceptions: [],
        clock: fixedClock,
      }).state,
    ).toBe('CONFIRMATION_REQUIRED');

    // 4. CONSULTANT_NOT_ELIGIBLE
    expect(
      evaluateAvailabilityState({
        settings: TEST_HOSPITAL_SETTINGS,
        speciality: activeOrtho,
        consultant: TEST_UNPUBLISHED_CONSULTANT,
        consultationType: 'in_person',
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        closures: [],
        schedules: [TEST_APPROVED_SCHEDULE],
        exceptions: [],
        clock: fixedClock,
      }).state,
    ).toBe('CONSULTANT_NOT_ELIGIBLE');

    // 5. Date-specific consultant exception overrides recurring schedule -> CONSULTANT_UNAVAILABLE
    expect(
      evaluateAvailabilityState({
        settings: TEST_HOSPITAL_SETTINGS,
        speciality: activeOrtho,
        consultant: TEST_VERIFIED_CONSULTANT,
        consultationType: 'in_person',
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        closures: [],
        schedules: [TEST_APPROVED_SCHEDULE],
        exceptions: [
          {
            id: 'exc-1',
            consultantId: TEST_VERIFIED_CONSULTANT_ID,
            exceptionDate: '2026-11-30',
            exceptionType: 'leave',
            sessionScope: 'morning',
            overrideStartTime24: null,
            overrideEndTime24: null,
            replacementCapacity: null,
            internalReason: 'Leave',
            publicNote: null,
            approvalStatus: 'approved',
            isActive: true,
          },
        ],
        clock: fixedClock,
      }).state,
    ).toBe('CONSULTANT_UNAVAILABLE');

    // 6. SCHEDULE_UNKNOWN
    expect(
      evaluateAvailabilityState({
        settings: TEST_HOSPITAL_SETTINGS,
        speciality: activeOrtho,
        consultant: TEST_VERIFIED_CONSULTANT,
        consultationType: 'in_person',
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        closures: [],
        schedules: [],
        exceptions: [],
        clock: fixedClock,
      }).state,
    ).toBe('SCHEDULE_UNKNOWN');

    // 7. APPROVED_SESSION_AVAILABLE
    expect(
      evaluateAvailabilityState({
        settings: TEST_HOSPITAL_SETTINGS,
        speciality: activeOrtho,
        consultant: TEST_VERIFIED_CONSULTANT,
        consultationType: 'in_person',
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        closures: [],
        schedules: [TEST_APPROVED_SCHEDULE],
        exceptions: [],
        activeAllocationCountForSession: 1,
        clock: fixedClock,
      }).state,
    ).toBe('APPROVED_SESSION_AVAILABLE');

    // 8. APPROVED_SESSION_FULL
    expect(
      evaluateAvailabilityState({
        settings: TEST_HOSPITAL_SETTINGS,
        speciality: activeOrtho,
        consultant: TEST_VERIFIED_CONSULTANT,
        consultationType: 'in_person',
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        closures: [],
        schedules: [TEST_APPROVED_SCHEDULE],
        exceptions: [],
        activeAllocationCountForSession: 2,
        clock: fixedClock,
      }).state,
    ).toBe('APPROVED_SESSION_FULL');
  });

  it('rejects draft privacy versions, inactive specialities, cross-speciality mismatches, and overlapping schedules', () => {
    expect(() =>
      validateBookingEligibilityRules({
        settings: TEST_HOSPITAL_SETTINGS,
        privacyVersion: TEST_DRAFT_PRIVACY_VERSION,
        privacyAcknowledged: true,
        speciality: activeOrtho,
        consultant: null,
        consultationType: 'in_person',
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        closures: [],
        clock: fixedClock,
      }),
    ).toThrowError(/approved/i);

    expect(() =>
      validateBookingEligibilityRules({
        settings: TEST_HOSPITAL_SETTINGS,
        privacyVersion: TEST_APPROVED_PRIVACY_VERSION,
        privacyAcknowledged: true,
        speciality: inactiveSpec,
        consultant: null,
        consultationType: 'in_person',
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        closures: [],
        clock: fixedClock,
      }),
    ).toThrowError(/speciality/i);

    expect(() =>
      validateBookingEligibilityRules({
        settings: TEST_HOSPITAL_SETTINGS,
        privacyVersion: TEST_APPROVED_PRIVACY_VERSION,
        privacyAcknowledged: true,
        speciality: TEST_SPECIALITIES[1]!, // Dermatology, whereas consultant is Orthopaedics
        consultant: TEST_VERIFIED_CONSULTANT,
        requestedConsultantId: TEST_VERIFIED_CONSULTANT_ID,
        consultationType: 'in_person',
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        closures: [],
        clock: fixedClock,
      }),
    ).toThrowError(/speciality/i);

    expect(
      doScheduleRulesOverlap(TEST_APPROVED_SCHEDULE, {
        ...TEST_APPROVED_SCHEDULE,
        startTime24: '11:00',
        endTime24: '14:00',
      }),
    ).toBe(true);
    expect(
      doScheduleRulesOverlap(TEST_APPROVED_SCHEDULE, {
        ...TEST_APPROVED_SCHEDULE,
        startTime24: '16:00',
        endTime24: '19:30',
      }),
    ).toBe(false);
  });

  it('prevents duplicate identical submissions while preserving family shared telephone numbers', () => {
    const existing = [
      {
        id: 'appt-1',
        referenceCode: 'EH-20261129-ABCDEFGH',
        patientId: 'patient-parent',
        specialityId: TEST_ORTHO_SPEC_ID,
        requestedConsultantId: null,
        assignedConsultantId: null,
        consultationType: 'in_person' as const,
        requestSource: 'public_web' as const,
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING' as const,
        confirmedStartAt: null,
        confirmedEndAt: null,
        status: 'REQUESTED' as const,
        privacyAcknowledgementId: 'ack-1',
        patientFacingMessage: null,
        preferredLanguage: 'en' as const,
        receptionVerifiedBy: null,
        confirmedAt: null,
        cancelledAt: null,
        completedAt: null,
        retentionExpiresAt: null,
        createdAt: new Date('2026-11-29T05:45:00.000Z'),
        updatedAt: new Date('2026-11-29T05:45:00.000Z'),
        version: 1,
      },
    ];

    expect(
      hasBlockingDuplicateRequest({
        existingPatientAppointments: existing,
        patientId: 'patient-parent',
        specialityId: TEST_ORTHO_SPEC_ID,
        requestedConsultantId: null,
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        duplicateCooldownMinutes: 60,
        clock: fixedClock,
      }),
    ).toBe(true);

    // Different patientId sharing household telephone is NEVER blocked
    expect(
      hasBlockingDuplicateRequest({
        existingPatientAppointments: existing,
        patientId: 'patient-child',
        specialityId: TEST_ORTHO_SPEC_ID,
        requestedConsultantId: null,
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        duplicateCooldownMinutes: 60,
        clock: fixedClock,
      }),
    ).toBe(false);
  });
});

describe('Security, DTO isolation, retention governance & reference seeds', () => {
  it('hashes tokens one-way, enforces unconfigured encryption guard, and excludes PII from public DTOs', async () => {
    const raw = generateOpaqueAccessToken();
    const digest = await hashOpaqueToken(raw);
    expect(raw.length).toBeGreaterThanOrEqual(32);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(digest).not.toContain(raw);

    const unconfiguredEncryptor = createAesGcmFieldEncryptor(undefined, null);
    expect(unconfiguredEncryptor.isOperational).toBe(false);
    await expect(unconfiguredEncryptor.encrypt('sample')).rejects.toThrow();

    const dto = toPublicAppointmentDTO({
      appointment: {
        id: 'internal-uuid',
        referenceCode: 'EH-20261130-XYZ12345',
        patientId: 'secret-patient-uuid',
        specialityId: TEST_ORTHO_SPEC_ID,
        requestedConsultantId: TEST_UNPUBLISHED_CONSULTANT.id,
        assignedConsultantId: null,
        consultationType: 'in_person',
        requestSource: 'public_web',
        preferredDate: '2026-11-30',
        preferredSession: 'MORNING',
        confirmedStartAt: null,
        confirmedEndAt: null,
        status: 'REQUESTED',
        privacyAcknowledgementId: 'ack-secret',
        patientFacingMessage: null,
        preferredLanguage: 'en',
        receptionVerifiedBy: null,
        confirmedAt: null,
        cancelledAt: null,
        completedAt: null,
        retentionExpiresAt: null,
        createdAt: new Date('2026-11-29T06:00:00.000Z'),
        updatedAt: new Date('2026-11-29T06:00:00.000Z'),
        version: 1,
      },
      speciality: TEST_SPECIALITIES[0]!,
      consultant: TEST_UNPUBLISHED_CONSULTANT,
      locale: 'en',
    });

    const serialized = JSON.stringify(dto);
    expect(serialized).not.toContain('secret-patient-uuid');
    expect(serialized).not.toContain('ack-secret');
    expect(dto.consultantDisplayName).toBeNull(); // Unpublished consultant suppressed cleanly

    // Minimal patient table excludes Aadhaar, PAN, diagnosis, and insurance columns
    const patientCols = Object.keys(patients);
    expect(patientCols).not.toContain('aadhaarNumber');
    expect(patientCols).not.toContain('medicalDiagnosis');
    expect(patientCols).not.toContain('insurancePolicyNumber');
    expect(patientCols).not.toContain(TEST_INACTIVE_SPEC_ID);

    // Retention auto-deletion remains explicitly disabled pending legal sign-off
    expect(DEFAULT_RETENTION_POLICY.autoDeletionEnabled).toBe(false);
    expect(DEFAULT_RETENTION_POLICY.configuredPeriodsDays.appointmentsRetentionDays).toBeNull();

    // Non-destructive reference seed contains only 8 supplied specialities and draft/pending legal statuses
    const seedPlan = buildReferenceSeedPlan();
    expect(seedPlan.specialitySlugs).toHaveLength(8);
    expect(seedPlan.legalDocuments.every((d) => d.approvalStatus === 'pending_review')).toBe(
      true,
    );

    // Structured DomainError translates cleanly in EN & TE without exposing internal SQL details
    const err = new DomainError({
      code: 'APPOINTMENT_CAPACITY_EXCEEDED',
      internalMessage: 'SELECT count(*) constraint_xyz failed',
    });
    expect(err.toPublicErrorPayload('en').message).not.toContain('SELECT');
    expect(err.toPublicErrorPayload('te').message).toContain('నిండిపోయింది');
  });
});
