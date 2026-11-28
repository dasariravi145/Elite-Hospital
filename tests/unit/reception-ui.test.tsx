import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { SYSTEM_ROLE_DEFINITIONS } from '@/domain/admin/rbac';
import { LanguageProvider } from '@/hooks/use-language';
import { AppointmentsDirectoryWorkspace } from '@/components/admin/appointments/appointments-directory-workspace';
import { NewAssistedBookingForm } from '@/components/admin/appointments/new-assisted-booking-form';
import { AppointmentDetailWorkspace } from '@/components/admin/appointments/appointment-detail-workspace';
import { AppointmentsCalendarWorkspace } from '@/components/admin/appointments/appointments-calendar-workspace';
import { ChangeRequestsWorkspace } from '@/components/admin/appointments/change-requests-workspace';
import { DailyQueueWorkspace } from '@/components/admin/appointments/daily-queue-workspace';
import { EnquiriesDirectoryWorkspace } from '@/components/admin/enquiries/enquiries-directory-workspace';
import { EnquiryDetailWorkspace } from '@/components/admin/enquiries/enquiry-detail-workspace';
import { AppointmentReportsWorkspace } from '@/components/admin/reports/appointment-reports-workspace';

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
  usePathname: () => '/admin/appointments',
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
}));

function callerForRole(
  roleCode: 'RECEPTIONIST' | 'CONSULTANT' | 'AUDITOR',
): AuthenticatedStaffContext {
  const def = SYSTEM_ROLE_DEFINITIONS.find((r) => r.code === roleCode)!;
  return {
    sessionId: `sess-${roleCode}`,
    staff: {
      id: `staff-${roleCode}`,
      fullName: `Staff ${roleCode}`,
      normalizedLoginIdentifier: `${roleCode}@elitehospital.example`,
      workEmail: `${roleCode}@elitehospital.example`,
      workPhoneE164: '+917799810077',
      accountStatus: 'ACTIVE',
      mfaRequired: def.mfaRequired,
      mfaEnrolled: def.mfaRequired,
      linkedConsultantId:
        roleCode === 'CONSULTANT' ? 'cons-1' : null,
      preferredLocale: 'en',
      lastLoginAtIso: null,
      passwordChangedAtIso: null,
    },
    roles: [roleCode],
    permissions: def.permissions,
    session: {
      assuranceLevel: 'AAL1',
      mfaVerified: false,
      createdAtIso: '2026-11-26T04:00:00.000Z',
      lastActivityAtIso: '2026-11-26T04:05:00.000Z',
      lastAuthenticatedAtIso: '2026-11-26T04:00:00.000Z',
      idleExpiresAtIso: '2026-11-26T05:00:00.000Z',
      absoluteExpiresAtIso: '2026-11-26T12:00:00.000Z',
    },
  };
}

describe('Prompt 15 Reception & Appointment Operations Workspace SSR UI', () => {
  it('renders Appointment Directory cleanly with masked phones & role-based action gating', () => {
    const receptionist = callerForRole('RECEPTIONIST');
    const consultant = callerForRole('CONSULTANT');

    const sharedItem = {
      id: 'appt-1',
      referenceCode: 'EH-20261126-ABCD1234',
      status: 'CONFIRMED' as const,
      requestSource: 'WALK_IN' as const,
      consultationType: 'in_person' as const,
      patientSummary: {
        id: 'pat-1',
        fullName: 'Venkatesh Iyer',
        maskedPhone: '+91 ******3210',
        phoneLast4: '3210',
        preferredLanguage: 'en' as const,
        isRepresentedPatient: false,
        representativeName: null,
      },
      specialityId: 'spec-1',
      specialitySlug: 'orthopaedics' as const,
      specialityName: { en: 'Orthopaedics', te: 'ఎముకలు' },
      requestedConsultantId: 'cons-1',
      assignedConsultantId: 'cons-1',
      consultantDisplayName: 'Dr. Ramesh Babu',
      preferredDate: '2026-11-26',
      preferredSession: 'MORNING' as const,
      confirmedStartAtIso: '2026-11-26T04:30:00.000Z',
      confirmedEndAtIso: '2026-11-26T04:45:00.000Z',
      hasPendingChangeRequest: false,
      hasPendingRescheduleProposal: false,
      queueEntry: null,
      version: 2,
      createdAtIso: '2026-11-26T03:00:00.000Z',
      updatedAtIso: '2026-11-26T03:15:00.000Z',
    };

    const recHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <AppointmentsDirectoryWorkspace
          caller={receptionist}
          initialData={{
            items: [sharedItem],
            totalCount: 1,
            specialities: [
              { id: 'spec-1', slug: 'orthopaedics', name: { en: 'Orthopaedics', te: 'ఎముకలు' } },
            ],
            consultants: [
              {
                id: 'cons-1',
                displayName: 'Dr. Ramesh Babu',
                primarySpecialityId: 'spec-1',
                additionalSpecialityIds: [],
              },
            ],
            scopeMode: 'full',
          }}
        />
      </LanguageProvider>,
    );
    expect(recHtml).toContain('EH-20261126-ABCD1234');
    expect(recHtml).toContain('+91 ******3210');
    expect(recHtml).toContain('Record Assisted Booking');

    const consHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <AppointmentsDirectoryWorkspace
          caller={consultant}
          initialData={{
            items: [sharedItem],
            totalCount: 1,
            specialities: [],
            consultants: [],
            scopeMode: 'consultant_scoped',
          }}
        />
      </LanguageProvider>,
    );
    expect(consHtml).toContain('Scoped to Your Assigned Consultations Only');
    expect(consHtml).not.toContain('Record Assisted Booking');
  });

  it('renders New Booking, Appointment Dossier, Calendar, Change Requests, Daily Queue, Enquiries & Reports', () => {
    const receptionist = callerForRole('RECEPTIONIST');

    const newHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <NewAssistedBookingForm
          defaultIstDate="2026-11-26"
          specialities={[
            { id: 'spec-1', slug: 'orthopaedics', name: { en: 'Orthopaedics', te: 'ఎముకలు' } },
          ]}
          consultants={[
            {
              id: 'cons-1',
              displayName: 'Dr. Ramesh Babu',
              primarySpecialityId: 'spec-1',
              additionalSpecialityIds: [],
            },
          ]}
        />
      </LanguageProvider>,
    );
    expect(newHtml).toContain('Booking Origin Source');
    expect(newHtml).toContain('Walk-In Desk');

    const detailHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <AppointmentDetailWorkspace
          caller={receptionist}
          consultants={[
            {
              id: 'cons-1',
              displayName: 'Dr. Ramesh Babu',
              primarySpecialityId: 'spec-1',
              additionalSpecialityIds: [],
            },
          ]}
          initialDetail={{
            id: 'appt-1',
            referenceCode: 'EH-20261126-ABCD1234',
            status: 'CONFIRMED',
            requestSource: 'RECEPTION',
            consultationType: 'in_person',
            patientSummary: {
              id: 'pat-1',
              fullName: 'Venkatesh Iyer',
              maskedPhone: '+91 ******3210',
              phoneLast4: '3210',
              preferredLanguage: 'en',
              isRepresentedPatient: false,
              representativeName: null,
            },
            patientContact: {
              id: 'pat-1',
              fullName: 'Venkatesh Iyer',
              phoneE164: '+919876543210',
              maskedPhone: '+91 ******3210',
              email: null,
              preferredLanguage: 'en',
              isRepresentedPatient: false,
              representativeName: null,
              representativeRelationship: null,
              version: 1,
            },
            specialityId: 'spec-1',
            specialitySlug: 'orthopaedics',
            specialityName: { en: 'Orthopaedics', te: 'ఎముకలు' },
            requestedConsultantId: 'cons-1',
            assignedConsultantId: 'cons-1',
            consultantDisplayName: 'Dr. Ramesh Babu',
            preferredDate: '2026-11-26',
            preferredSession: 'MORNING',
            confirmedStartAtIso: '2026-11-26T04:30:00.000Z',
            confirmedEndAtIso: '2026-11-26T04:45:00.000Z',
            hasPendingChangeRequest: false,
            hasPendingRescheduleProposal: false,
            queueEntry: null,
            privacyAcknowledgementId: 'ack-1',
            patientFacingMessage: null,
            receptionVerifiedBy: 'staff-1',
            confirmedAtIso: '2026-11-26T03:15:00.000Z',
            cancelledAtIso: null,
            completedAtIso: null,
            allocations: [],
            statusHistory: [],
            changeRequests: [],
            rescheduleProposals: [],
            operationalNotes: [],
            version: 2,
            createdAtIso: '2026-11-26T03:00:00.000Z',
            updatedAtIso: '2026-11-26T03:15:00.000Z',
          }}
        />
      </LanguageProvider>,
    );
    expect(detailHtml).toContain('keeps the existing confirmed appointment');
    expect(detailHtml).toContain('Internal Operational Notes (Non-Clinical)');

    const calHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <AppointmentsCalendarWorkspace
          caller={receptionist}
          initialDateIso="2026-11-26"
          initialData={{
            viewMode: 'day',
            dateFromIso: '2026-11-26',
            dateToIso: '2026-11-26',
            dates: ['2026-11-26'],
            events: [],
            scheduleSummaries: [],
            specialities: [],
            consultants: [],
          }}
        />
      </LanguageProvider>,
    );
    expect(calHtml).toContain('IST Window: 2026-11-26 to 2026-11-26');

    const crHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <ChangeRequestsWorkspace
          caller={receptionist}
          initialData={{ items: [], totalCount: 0 }}
        />
      </LanguageProvider>,
    );
    expect(crHtml).toContain('No matching change requests');

    const qHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <DailyQueueWorkspace
          caller={receptionist}
          initialData={{
            queueDateIst: '2026-11-26',
            queueRows: [],
            awaitingCheckIn: [],
            consultants: [],
          }}
        />
      </LanguageProvider>,
    );
    expect(qHtml).toContain('IST Queue Date: 2026-11-26');

    const enqDirHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <EnquiriesDirectoryWorkspace
          initialData={{ items: [], totalCount: 0, assignableStaff: [] }}
        />
      </LanguageProvider>,
    );
    expect(enqDirHtml).toContain('Contact details are masked');

    const enqDetHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <EnquiryDetailWorkspace
          caller={receptionist}
          assignableStaff={[]}
          initialEnquiry={{
            id: 'enq-1',
            referenceCode: 'ENQ-20261126-WXYZ1234',
            contactName: 'Kiran Kumar',
            maskedPhone: '+91 ******1223',
            phoneE164: '+919885511223',
            email: null,
            category: 'admission_information',
            status: 'UNDER_REVIEW',
            preferredLanguage: 'en',
            assignedStaffId: null,
            assignedStaffName: null,
            hasMessage: true,
            messageBody: 'Visiting hours enquiry.',
            privacyAcknowledgementId: 'ack-2',
            statusHistory: [],
            responses: [],
            createdAtIso: '2026-11-26T03:00:00.000Z',
            updatedAtIso: '2026-11-26T03:05:00.000Z',
            version: 1,
          }}
        />
      </LanguageProvider>,
    );
    expect(enqDetHtml).toContain('ENQ-20261126-WXYZ1234');
    expect(enqDetHtml).toContain('Record Staff Follow-Up');

    const unavailableReportHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <AppointmentReportsWorkspace
          initialReport={{
            state: 'unavailable',
            timezone: 'Asia/Kolkata',
            dateFromIso: '2026-10-27',
            dateToIso: '2026-11-26',
            generatedAtIso: '2026-11-26T04:00:00.000Z',
            totals: {
              totalRequests: 0,
              confirmed: 0,
              checkedIn: 0,
              completed: 0,
              cancelled: 0,
              declined: 0,
              noShow: 0,
              expired: 0,
              pendingReview: 0,
              rescheduleProposed: 0,
            },
            byStatus: [],
            bySource: [],
            bySpeciality: [],
            byConsultant: [],
            changeRequestsSummary: { pending: 0, approved: 0, declined: 0 },
            enquiriesSummary: { total: 0, open: 0, responded: 0, closed: 0, spam: 0 },
          }}
        />
      </LanguageProvider>,
    );
    expect(unavailableReportHtml).toContain('Aggregate Report Data Unavailable');
    expect(unavailableReportHtml).toContain('Zero Patient PII');
  });
});
