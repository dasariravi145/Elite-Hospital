import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PublicBookingConfigurationDTO } from '@/lib/api/client-contracts';
import { ApiClientError } from '@/lib/api/client-contracts';
import {
  appointmentBookingReducer,
  createInitialBookingState,
  parseSafeUrlPreselection,
} from '@/features/appointments/booking-state';
import { mapAppointmentSubmissionError } from '@/features/appointments/booking-error-mapper';
import {
  buildValidatedAppointmentApiPayload,
  isBookingDateWithinHospitalWindow,
  validateBookingStep,
} from '@/features/appointments/booking-validation';
import { buildSafeAppointmentHandoffHref } from '@/features/appointments/idempotency';
import type { ConsultantPublicDTO } from '@/types/consultants';

const SERVER_TODAY_IST = '2026-11-26'; // Thursday IST
const VALID_MONDAY_IST = '2026-11-30';
const PAST_DATE_IST = '2026-11-20';
const SUNDAY_IST = '2026-11-29';

const TEST_CONFIG: PublicBookingConfigurationDTO = {
  appointmentRequestsEnabled: true,
  onlineConsultationEnabled: false,
  patientVerificationEnabled: false,
  patientStatusLookupEnabled: false,
  selfServiceCancellationEnabled: false,
  rescheduleRequestsEnabled: false,
  generalEnquiriesEnabled: true,
  supportedConsultationTypes: ['in_person', 'follow_up'],
  supportedPreferredSessions: ['MORNING', 'EVENING', 'ANY_APPROVED_SESSION'],
  bookingWindowDays: 30,
  schedulingTimezone: 'Asia/Kolkata',
  hospitalCurrentDateIso: SERVER_TODAY_IST,
  requiredPrivacyPolicyVersionTag: 'v1.0-approved',
  approvedCommunicationOptions: ['phone_call'],
  receptionContact: {
    phoneDisplay: '077998 10077',
    phoneHref: 'tel:+917799810077',
  },
};

const ORTHO_CONSULTANT: ConsultantPublicDTO = {
  id: '22222222-2222-4222-8222-222222222222',
  slug: 'dr-verified-ortho',
  displayName: 'Dr. Verified Ortho',
  fullName: 'Verified Ortho',
  primarySpecialitySlug: 'orthopaedics',
  additionalSpecialitySlugs: [],
  qualifications: [],
  clinicalInterests: [],
  languagesSpoken: ['en', 'te'],
  consultationTypes: ['in_person', 'follow_up'],
  approvedFees: [],
  availabilityStatus: 'general_schedule_available',
  appointmentRequestEligible: true,
  onlineConsultationEligible: false,
  displayOrder: 1,
  isVerified: true,
  lastVerifiedAt: null,
};

describe('Prompt 12 Booking State, Navigation & Dependent Reset Behaviour', () => {
  it('parses only whitelisted non-PII preselection URL params and builds safe handoff URLs', () => {
    const parsed = parseSafeUrlPreselection(
      {
        speciality: 'orthopaedics',
        consultant: ORTHO_CONSULTANT.id,
        date: VALID_MONDAY_IST,
        session: 'evening',
        type: 'follow_up',
      },
      SERVER_TODAY_IST,
    );
    expect(parsed.specialitySlug).toBe('orthopaedics');
    expect(parsed.requestedConsultantId).toBe(ORTHO_CONSULTANT.id);
    expect(parsed.preferredDate).toBe(VALID_MONDAY_IST);
    expect(parsed.preferredSession).toBe('EVENING');
    expect(parsed.consultationType).toBe('follow_up');

    // Rejects Sunday and past dates cleanly
    const rejectedDates = parseSafeUrlPreselection(
      {
        speciality: 'unknown-dept',
        consultant: 'not-a-uuid',
        date: SUNDAY_IST,
      },
      SERVER_TODAY_IST,
    );
    expect(rejectedDates.specialitySlug).toBeNull();
    expect(rejectedDates.requestedConsultantId).toBeNull();
    expect(rejectedDates.preferredDate).toBe('');

    const handoffHref = buildSafeAppointmentHandoffHref({
      specialitySlug: 'orthopaedics',
      consultantId: ORTHO_CONSULTANT.id,
      preferredSession: 'morning',
    });
    expect(handoffHref).toContain('speciality=orthopaedics');
    expect(handoffHref).toContain(`consultant=${ORTHO_CONSULTANT.id}`);
    expect(handoffHref).not.toContain('98480');
  });

  it('preserves valid patient details across step jumps & resets incompatible consultant on speciality change', () => {
    let state = createInitialBookingState({
      defaultLocale: 'en',
      serverTodayIst: SERVER_TODAY_IST,
    });

    state = appointmentBookingReducer(state, {
      type: 'SELECT_SPECIALITY',
      specialitySlug: 'orthopaedics',
    });
    state = appointmentBookingReducer(state, {
      type: 'SELECT_CONSULTANT',
      consultant: ORTHO_CONSULTANT,
      config: TEST_CONFIG,
    });
    state = appointmentBookingReducer(state, {
      type: 'SELECT_PREFERRED_DATE',
      preferredDate: VALID_MONDAY_IST,
    });
    state = appointmentBookingReducer(state, {
      type: 'UPDATE_PATIENT_DETAILS',
      patch: {
        patientFullName: 'లక్ష్మీ నారాయణ',
        patientPhone: '9848012345',
      },
    });
    state = appointmentBookingReducer(state, {
      type: 'COMPLETE_STEP_AND_ADVANCE',
      fromStep: 3,
      toStep: 4,
    });

    // Navigate back to Step 1 and change speciality
    state = appointmentBookingReducer(state, { type: 'GO_TO_STEP', step: 1 });
    const prevKey = state.idempotencyKey;
    state = appointmentBookingReducer(state, {
      type: 'SELECT_SPECIALITY',
      specialitySlug: 'general-medicine',
    });

    // Consultant reset cleanly; patient PII & date preserved without wiping entire form
    expect(state.requestedConsultantId).toBeNull();
    expect(state.patientDetails.patientFullName).toBe('లక్ష్మీ నారాయణ');
    expect(state.patientDetails.patientPhone).toBe('9848012345');
    expect(state.preferredDate).toBe(VALID_MONDAY_IST);
    expect(state.idempotencyKey).not.toBe(prevKey);

    // Reconciliation removes invalid preselected consultant UUID
    const invalidPreselected = {
      ...state,
      requestedConsultantId: '99999999-9999-4999-8999-999999999999',
    };
    const reconciled = appointmentBookingReducer(invalidPreselected, {
      type: 'RECONCILE_COMPATIBILITY',
      consultantsForSpeciality: [ORTHO_CONSULTANT],
      config: TEST_CONFIG,
    });
    expect(reconciled.requestedConsultantId).toBeNull();
  });

  it('preserves original idempotency key on uncertain outcome and wipes sensitive PII after confirmed persistence', () => {
    let state = createInitialBookingState({
      defaultLocale: 'en',
      serverTodayIst: SERVER_TODAY_IST,
    });
    state = appointmentBookingReducer(state, {
      type: 'SELECT_SPECIALITY',
      specialitySlug: 'orthopaedics',
    });
    state = appointmentBookingReducer(state, {
      type: 'SELECT_PREFERRED_DATE',
      preferredDate: VALID_MONDAY_IST,
    });
    state = appointmentBookingReducer(state, {
      type: 'UPDATE_PATIENT_DETAILS',
      patch: {
        patientFullName: 'Anitha Reddy',
        patientPhone: '9848012345',
        patientEmail: 'anitha@example.com',
      },
    });

    const originalKey = state.idempotencyKey;
    state = appointmentBookingReducer(state, { type: 'SUBMISSION_STARTED' });
    state = appointmentBookingReducer(state, {
      type: 'SUBMISSION_UNCERTAIN',
      title: 'Uncertain',
      message: 'Retry safely',
    });

    // Exact idempotency key MUST survive uncertain transport errors for safe replay
    expect(state.idempotencyKey).toBe(originalKey);
    expect(state.patientDetails.patientFullName).toBe('Anitha Reddy');

    // Confirmed API response MUST purge sensitive PII from transient React state
    state = appointmentBookingReducer(state, {
      type: 'SUBMISSION_SUCCEEDED',
      receipt: {
        acknowledgement: 'Received',
        appointment: {
          referenceCode: 'EH-20261130-ABCD1234',
          status: 'REQUESTED',
          statusLabel: 'Request Received',
          specialitySlug: 'orthopaedics',
          specialityName: 'Orthopaedics',
          consultantDisplayName: null,
          consultationType: 'in_person',
          preferredDate: VALID_MONDAY_IST,
          preferredSession: 'MORNING',
          confirmedStartAtIso: null,
          confirmedEndAtIso: null,
          patientFacingMessage: 'Request received for review.',
          createdAtIso: '2026-11-26T10:00:00.000Z',
        },
      },
    });

    expect(state.patientDetails.patientFullName).toBe('');
    expect(state.patientDetails.patientPhone).toBe('');
    expect(state.patientDetails.patientEmail).toBe('');
    expect(state.confirmedRequestReceipt?.appointment.status).toBe('REQUESTED');
    expect(state.confirmedRequestReceipt?.appointment.referenceCode).toBe(
      'EH-20261130-ABCD1234',
    );
  });
});

describe('Prompt 12 Validation, Asia/Kolkata Bounds, Error Mapping & Frontend Privacy Boundaries', () => {
  it('enforces Asia/Kolkata date rules, Telugu/English names, shared phone normalization, and Aadhaar rejection', () => {
    expect(isBookingDateWithinHospitalWindow(VALID_MONDAY_IST, SERVER_TODAY_IST, 30)).toBe(true);
    expect(isBookingDateWithinHospitalWindow(PAST_DATE_IST, SERVER_TODAY_IST, 30)).toBe(false);

    let state = createInitialBookingState({
      defaultLocale: 'te',
      serverTodayIst: SERVER_TODAY_IST,
    });
    state = appointmentBookingReducer(state, {
      type: 'SELECT_SPECIALITY',
      specialitySlug: 'orthopaedics',
    });

    // Sunday OPD rejected cleanly
    state = appointmentBookingReducer(state, {
      type: 'SELECT_PREFERRED_DATE',
      preferredDate: SUNDAY_IST,
    });
    expect(
      validateBookingStep({
        step: 2,
        state,
        config: TEST_CONFIG,
        serverTodayIst: SERVER_TODAY_IST,
        locale: 'te',
      }).valid,
    ).toBe(false);

    // Past date rejected cleanly
    state = appointmentBookingReducer(state, {
      type: 'SELECT_PREFERRED_DATE',
      preferredDate: PAST_DATE_IST,
    });
    expect(
      validateBookingStep({
        step: 2,
        state,
        config: TEST_CONFIG,
        serverTodayIst: SERVER_TODAY_IST,
        locale: 'en',
      }).valid,
    ).toBe(false);

    // Valid future date & Telugu patient name pass without mandatory email
    state = appointmentBookingReducer(state, {
      type: 'SELECT_PREFERRED_DATE',
      preferredDate: VALID_MONDAY_IST,
    });
    state = appointmentBookingReducer(state, {
      type: 'UPDATE_PATIENT_DETAILS',
      patch: {
        patientFullName: 'శ్రీనివాస రావు',
        patientPhone: '98480 12345',
        patientEmail: '',
        preferredLanguage: 'te',
      },
    });

    expect(
      validateBookingStep({
        step: 3,
        state,
        config: TEST_CONFIG,
        serverTodayIst: SERVER_TODAY_IST,
        locale: 'te',
      }).valid,
    ).toBe(true);

    // Aadhaar embedded in name rejected cleanly
    const badNameState = appointmentBookingReducer(state, {
      type: 'UPDATE_PATIENT_DETAILS',
      patch: { patientFullName: 'Ramesh 1234 5678 9012' },
    });
    expect(
      validateBookingStep({
        step: 3,
        state: badNameState,
        config: TEST_CONFIG,
        serverTodayIst: SERVER_TODAY_IST,
        locale: 'en',
      }).valid,
    ).toBe(false);

    // Step 4 fails without privacy acknowledgement & builds valid API payload when checked
    expect(
      validateBookingStep({
        step: 4,
        state,
        config: TEST_CONFIG,
        serverTodayIst: SERVER_TODAY_IST,
        locale: 'en',
      }).valid,
    ).toBe(false);

    const readyState = appointmentBookingReducer(state, {
      type: 'SET_PRIVACY_ACKNOWLEDGED',
      acknowledged: true,
    });
    const built = buildValidatedAppointmentApiPayload(readyState, TEST_CONFIG);
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.payload.patientPhone).toBe('+919848012345');
      expect(built.payload.privacyPolicyVersionTag).toBe('v1.0-approved');
      expect(built.payload.communicationPreferences.allowMarketingCommunications).toBe(false);
    }
  });

  it('maps API failure codes to safe bilingual guidance without leaking internal messages', () => {
    const timeoutErr = new ApiClientError({
      code: 'REQUEST_TIMEOUT',
      message: 'ETIMEDOUT db.internal.local',
      httpStatus: 0,
    });
    const uncertain = mapAppointmentSubmissionError(timeoutErr, 'en');
    expect(uncertain.outcome).toBe('uncertain');
    expect(uncertain.message).not.toContain('db.internal');

    const consultantErr = new ApiClientError({
      code: 'CONSULTANT_NOT_ELIGIBLE',
      message: 'SELECT * FROM consultants failed',
      httpStatus: 400,
    });
    const mappedConsultant = mapAppointmentSubmissionError(consultantErr, 'en');
    expect(mappedConsultant.outcome).toBe('error');
    expect(mappedConsultant.navigateToStep).toBe(1);
    expect(mappedConsultant.message).not.toContain('SELECT *');

    const dbDownErr = new ApiClientError({
      code: 'DATABASE_UNAVAILABLE',
      message: 'postgres connection refused',
      httpStatus: 503,
    });
    const mappedDb = mapAppointmentSubmissionError(dbDownErr, 'te');
    expect(mappedDb.outcome).toBe('error');
    expect(mappedDb.message).not.toContain('postgres');
  });

  it('verifies appointment booking UI & state modules never persist patient PII in browser storage', () => {
    const folders = [
      path.resolve(process.cwd(), 'src/features/appointments'),
      path.resolve(process.cwd(), 'src/components/appointments'),
    ];
    for (const dir of folders) {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.ts') || f.endsWith('.tsx'));
      for (const file of files) {
        const content = fs.readFileSync(path.join(dir, file), 'utf8');
        expect(content).not.toMatch(/(?:window\.|globalThis\.)?(?:localStorage|sessionStorage)\s*(?:\.\w|\[)/);
        expect(content).not.toContain('DATABASE_URL');
      }
    }
  });
});
