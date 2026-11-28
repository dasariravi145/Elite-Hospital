import { describe, expect, it } from 'vitest';
import {
  canTransitionAppointmentStatus,
  isSlotEligibleForConfirmation,
} from '@/features/appointments/appointment-lifecycle';
import {
  appointmentRequestSchema,
  appointmentStatusLookupSchema,
} from '@/validation/appointment';

describe('Appointment validation & lifecycle safeguards', () => {
  it('accepts valid Indian mobile formats and Monday-Saturday OPD dates', () => {
    const result = appointmentRequestSchema.safeParse({
      patientFullName: 'Lakshmi Narayana',
      patientPhone: '077998 10077',
      specialitySlug: 'orthopaedics',
      preferredDate: '2026-11-30', // Monday
      preferredSession: 'morning',
      visitReasonSummary: 'Right knee consultation',
      notificationPreference: {
        primaryChannel: 'whatsapp',
        allowWhatsappUpdates: true,
        allowEmailUpdates: false,
        preferredLanguage: 'te',
      },
      consent: {
        privacyPolicyAccepted: true,
        appointmentContactConsent: true,
        preferredLanguage: 'te',
        consentVersion: 'v1.0',
      },
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.patientPhone).toBe('+917799810077');
    }
  });

  it('rejects Sunday OPD dates and accidental 12-digit Aadhaar numbers', () => {
    const sundayResult = appointmentRequestSchema.safeParse({
      patientFullName: 'Srinivas Rao',
      patientPhone: '+91 9848012345',
      specialitySlug: 'general-medicine',
      preferredDate: '2026-11-29', // Sunday
      preferredSession: 'morning',
      visitReasonSummary: '1234 5678 9012',
      notificationPreference: {
        primaryChannel: 'phone_call',
        allowWhatsappUpdates: false,
        allowEmailUpdates: false,
        preferredLanguage: 'en',
      },
      consent: {
        privacyPolicyAccepted: true,
        appointmentContactConsent: true,
        preferredLanguage: 'en',
        consentVersion: 'v1.0',
      },
    });

    expect(sundayResult.success).toBe(false);
  });

  it('enforces reference code and last-4-digit verification for status lookup', () => {
    expect(
      appointmentStatusLookupSchema.safeParse({
        referenceCode: 'EH-20261130-AB12',
        phoneLastFourDigits: '0077',
      }).success,
    ).toBe(true);

    expect(
      appointmentStatusLookupSchema.safeParse({
        referenceCode: 'INVALID',
        phoneLastFourDigits: '77',
      }).success,
    ).toBe(false);
  });

  it('prevents invalid slot confirmation and illegal state transitions', () => {
    expect(
      isSlotEligibleForConfirmation({
        id: 'slot-1',
        consultantId: 'doc-1',
        specialitySlug: 'orthopaedics',
        slotDate: '2026-11-30',
        startTime: '10:00',
        endTime: '10:15',
        sessionId: 'morning',
        isBlocked: false,
        hasActiveBooking: true,
      }),
    ).toBe(false);

    expect(canTransitionAppointmentStatus('pending', 'confirmed')).toBe(true);
    expect(canTransitionAppointmentStatus('cancelled', 'confirmed')).toBe(false);
  });
});
