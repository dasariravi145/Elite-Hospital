import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PublicAppointmentDTO } from '@/domain/appointments/types';
import { AppointmentBookingFlow } from '@/components/appointments/appointment-booking-flow';
import { AppointmentPageIntro } from '@/components/appointments/appointment-page-intro';
import { AppointmentRequestAcknowledgement } from '@/components/appointments/appointment-acknowledgement';
import { AppointmentReviewStep } from '@/components/appointments/appointment-review-step';
import { BookingProgressIndicator } from '@/components/appointments/booking-progress-indicator';
import { BookingUnavailableState } from '@/components/appointments/booking-unavailable-state';
import { PatientDetailsStep } from '@/components/appointments/patient-details-step';
import { SpecialitySelectionStep } from '@/components/appointments/speciality-selection-step';
import { VisitPreferenceStep } from '@/components/appointments/visit-preference-step';
import { GeneralEnquiryForm } from '@/components/enquiries/general-enquiry-form';
import { createInitialBookingState } from '@/features/appointments/booking-state';
import { LanguageProvider } from '@/hooks/use-language';
import type {
  PublicBookingConfigurationDTO,
  PublicSpecialityClientItem,
} from '@/lib/api/client-contracts';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/appointments',
}));

const BASE_CONFIG: PublicBookingConfigurationDTO = {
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
  hospitalCurrentDateIso: '2026-11-26',
  requiredPrivacyPolicyVersionTag: 'v1.0-approved',
  approvedCommunicationOptions: ['phone_call'],
  receptionContact: {
    phoneDisplay: '077998 10077',
    phoneHref: 'tel:+917799810077',
  },
};

const TEST_SPECIALITIES: ReadonlyArray<PublicSpecialityClientItem> = [
  {
    id: 'spec-ortho',
    slug: 'orthopaedics',
    nameEn: 'Orthopaedics',
    nameTe: 'ఎముకలు మరియు కీళ్ల వైద్యం',
    shortDescriptionEn: 'Bone and joint consultations.',
    shortDescriptionTe: 'ఎముకలు మరియు కీళ్ల వైద్య సంప్రదింపులు.',
    appointmentRequestEligible: true,
  },
  {
    id: 'spec-inactive',
    slug: 'psychiatry',
    nameEn: 'Inactive Test Department',
    nameTe: 'నిష్క్రియ విభాగం',
    shortDescriptionEn: 'Should remain hidden.',
    shortDescriptionTe: 'చూపబడకూడదు.',
    appointmentRequestEligible: false,
  },
];

describe('Prompt 12 Appointment Booking UI Components (English, Telugu, Accessibility & Safety)', () => {
  it('renders signature appointment introduction, progress indicator, and unavailable fallback cleanly', () => {
    const introHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <AppointmentPageIntro locale="en" />
        <BookingProgressIndicator
          currentStep={2}
          completedSteps={[1]}
          locale="en"
          onSelectStep={() => {}}
        />
        <BookingUnavailableState locale="en" reason="booking_disabled" />
      </LanguageProvider>,
    );

    expect(introHtml).toContain('APPOINTMENT REQUEST');
    expect(introHtml).toContain('Your care begins with a conversation.');
    expect(introHtml).toContain('077998 10077');
    expect(introHtml).toContain('Call 112');
    expect(introHtml).toContain('aria-current="step"');
    expect(introHtml).toContain('Choose Your Visit');
    expect(introHtml).toContain('Please contact our reception team.');
    expect(introHtml).not.toContain('Instant Confirmation');
    expect(introHtml).not.toContain('Guaranteed Availability');

    const teluguProgress = renderToStaticMarkup(
      <BookingProgressIndicator
        currentStep={1}
        completedSteps={[]}
        locale="te"
        onSelectStep={() => {}}
      />,
    );
    expect(teluguProgress).toContain('వైద్య విభాగాన్ని ఎంచుకోండి');
  });

  it('renders Step 1 specialities (excluding inactive), consultant empty state, and omits unapproved online consultation', () => {
    const html = renderToStaticMarkup(
      <SpecialitySelectionStep
        specialities={TEST_SPECIALITIES}
        selectedSpecialitySlug="orthopaedics"
        consultants={[]}
        consultantsLoading={false}
        selectedConsultantId={null}
        consultationType="in_person"
        bookingConfig={BASE_CONFIG}
        locale="en"
        onSelectSpeciality={() => {}}
        onSelectConsultant={() => {}}
        onSelectConsultationType={() => {}}
      />,
    );

    expect(html).toContain('Orthopaedics');
    expect(html).not.toContain('Inactive Test Department');
    expect(html).toContain('No specific consultant preference.');
    expect(html).toContain('Let our team assist with consultant selection.');
    expect(html).not.toContain('Online Consultation Request');
  });

  it('renders Step 2 Asia/Kolkata date calendar, general OPD notice, availability states, and non-reservation disclaimer', () => {
    const html = renderToStaticMarkup(
      <VisitPreferenceStep
        preferredDate="2026-11-30"
        preferredSession="MORNING"
        serverTodayIst="2026-11-26"
        bookingWindowDays={30}
        availability={{
          state: 'CONFIRMATION_REQUIRED',
          canAcceptRequest: true,
          preferredDate: '2026-11-30',
          preferredSession: 'MORNING',
          consultationType: 'in_person',
          generalHospitalOpdNotice: 'Mon–Sat OPD',
          reservationDisclaimer:
            'Checking consultation availability does not hold or guarantee an appointment slot prior to hospital confirmation.',
        }}
        availabilityLoading={false}
        availabilityError={null}
        locale="en"
        onSelectDate={() => {}}
        onSelectSession={() => {}}
        onRetryAvailability={() => {}}
      />,
    );

    expect(html).toContain('Morning Session');
    expect(html).toContain('9:30 AM – 1:30 PM');
    expect(html).toContain('Hospital reception confirmation required');
    expect(html).toContain('does not reserve or guarantee an appointment slot');
    expect(html).not.toContain('09:40'); // Must never fabricate time slots
  });

  it('renders Step 3 minimal fields, Step 4 review notice, honest acknowledgement, and enquiry SSR shell', () => {
    const state = createInitialBookingState({
      defaultLocale: 'en',
      serverTodayIst: '2026-11-26',
    });

    const step3Html = renderToStaticMarkup(
      <PatientDetailsStep
        patientDetails={{
          ...state.patientDetails,
          patientFullName: 'Sita Ramaiah',
          patientPhone: '9848012345',
        }}
        communicationPreferences={state.communicationPreferences}
        honeypot=""
        bookingConfig={BASE_CONFIG}
        fieldErrors={[]}
        locale="en"
        onUpdatePatientDetails={() => {}}
        onUpdateCommPreferences={() => {}}
        onChangeHoneypot={() => {}}
      />,
    );
    expect(step3Html).toContain('Patient Name');
    expect(step3Html).toContain('Contact Number');
    expect(step3Html).not.toContain('SMS appointment status notices'); // Unconfigured provider hidden
    expect(step3Html).not.toContain('Aadhaar upload');

    const step4Html = renderToStaticMarkup(
      <AppointmentReviewStep
        state={{
          ...state,
          specialitySlug: 'orthopaedics',
          preferredDate: '2026-11-30',
          patientDetails: {
            ...state.patientDetails,
            patientFullName: 'Sita Ramaiah',
            patientPhone: '9848012345',
          },
        }}
        specialities={TEST_SPECIALITIES}
        selectedConsultant={null}
        bookingConfig={BASE_CONFIG}
        locale="en"
        onEditStep={() => {}}
        onTogglePrivacyAcknowledged={() => {}}
        onSubmitRequest={() => {}}
        onBackToDetails={() => {}}
      />,
    );
    expect(step4Html).toContain('Submit Appointment Request');
    expect(step4Html).toContain('confirmed only after the hospital reviews');
    expect(step4Html).not.toContain('Confirm Appointment');

    const createdDto: PublicAppointmentDTO = {
      referenceCode: 'EH-20261130-XYZ98765',
      status: 'REQUESTED',
      statusLabel: 'Request Received',
      specialitySlug: 'orthopaedics',
      specialityName: 'Orthopaedics',
      consultantDisplayName: null,
      consultationType: 'in_person',
      preferredDate: '2026-11-30',
      preferredSession: 'MORNING',
      confirmedStartAtIso: null,
      confirmedEndAtIso: null,
      patientFacingMessage: 'Your appointment request has been received.',
      createdAtIso: '2026-11-26T10:00:00.000Z',
    };
    const ackHtml = renderToStaticMarkup(
      <AppointmentRequestAcknowledgement
        appointment={createdDto}
        serverAcknowledgement="Your appointment request has been received."
        specialities={TEST_SPECIALITIES}
        bookingConfig={BASE_CONFIG}
        locale="en"
        onSubmitAnother={() => {}}
      />,
    );
    expect(ackHtml).toContain('Your appointment request has been received.');
    expect(ackHtml).toContain('Awaiting Hospital Confirmation');
    expect(ackHtml).toContain('EH-20261130-XYZ98765');
    expect(ackHtml).toContain('Copy Appointment Reference');

    const flowBootHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <AppointmentBookingFlow
          serverTodayIst="2026-11-26"
          initialSpecialities={TEST_SPECIALITIES}
        />
        <GeneralEnquiryForm />
      </LanguageProvider>,
    );
    expect(flowBootHtml).toContain('Loading Elite Hospital booking configuration');
  });
});
