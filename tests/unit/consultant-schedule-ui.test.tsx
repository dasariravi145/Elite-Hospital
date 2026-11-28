import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { AdminConsultantDossierDTO, AdminSpecialityGovernanceDTO } from '@/domain/admin/consultant-types';
import type { AuthenticatedStaffContext } from '@/domain/admin/types';
import { getSystemRoleDefinition } from '@/domain/admin/rbac';
import { LanguageProvider } from '@/hooks/use-language';
import { ConsultantDirectoryWorkspace } from '@/components/admin/consultants/consultant-directory-workspace';
import { ConsultantDossierWorkspace } from '@/components/admin/consultants/consultant-dossier-workspace';
import { ConsultantProfileEditorWorkspace } from '@/components/admin/consultants/consultant-profile-editor-workspace';
import {
  SpecialitiesDirectoryAdminWorkspace,
  SpecialityDetailAdminWorkspace,
} from '@/components/admin/specialities/speciality-governance-workspaces';
import { ConsultantScheduleEditorWorkspace } from '@/components/admin/schedules/consultant-schedule-editor-workspace';
import {
  ConsolidatedCalendarWorkspace,
  HospitalClosuresWorkspace,
  LeaveRequestsWorkspace,
  OpdCapacitySettingsWorkspace,
  ScheduleConflictsWorkspace,
  ScheduleExceptionsWorkspace,
  SchedulesOverviewWorkspace,
} from '@/components/admin/schedules/schedule-operations-workspaces';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode;[k: string]: unknown }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/consultants',
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
}));

const MOCK_ADMIN_CTX: AuthenticatedStaffContext = {
  sessionId: 'sess-ui-1',
  staff: {
    id: 'staff-ui-1',
    fullName: 'Dr. Governance Admin',
    normalizedLoginIdentifier: 'gov@elitehospital.example',
    workEmail: 'gov@elitehospital.example',
    workPhoneE164: '+917799810077',
    accountStatus: 'ACTIVE',
    mfaRequired: true,
    mfaEnrolled: true,
    linkedConsultantId: null,
    preferredLocale: 'en',
    lastLoginAtIso: '2026-11-26T04:00:00.000Z',
    passwordChangedAtIso: '2026-11-26T04:00:00.000Z',
  },
  roles: ['HOSPITAL_ADMIN', 'MEDICAL_REVIEWER'],
  permissions: Array.from(
    new Set([
      ...(getSystemRoleDefinition('HOSPITAL_ADMIN')?.permissions ?? []),
      ...(getSystemRoleDefinition('MEDICAL_REVIEWER')?.permissions ?? []),
    ]),
  ),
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

const MOCK_SPEC: AdminSpecialityGovernanceDTO = {
  id: '33333333-3333-4333-8333-333333333333',
  slug: 'orthopaedics',
  name: { en: 'Orthopaedics', te: 'ఎముకలు మరియు కీళ్ల వైద్యం' },
  summary: { en: 'Bone and joint consultations.', te: 'కీళ్ల సంప్రదింపులు.' },
  displayOrder: 1,
  verificationStatus: 'verified',
  publicationStatus: 'published',
  appointmentRequestEligible: true,
  isActive: true,
  headline: { en: 'Orthopaedics Care', te: 'ఆర్థోపెడిక్ సంరక్షణ' },
  introduction: [{ en: 'Outpatient and fracture consultation.', te: 'ఓపీడీ మరియు ఎముకల సంప్రదింపులు.' }],
  approvedServices: [{ en: 'Joint Care', te: 'కీళ్ల చికిత్స' }],
  faqs: [],
  heroImageAssetId: null,
  seo: { title: null, description: null },
  medicalReviewStatus: 'reviewed',
  reviewedByStaffId: 'rev-1',
  lastReviewedAtIso: '2026-11-25T00:00:00.000Z',
  assignedConsultantCount: 1,
  assignedConsultants: [],
  version: 1,
};

const MOCK_DOSSIER: AdminConsultantDossierDTO = {
  id: '66666666-6666-4666-8666-666666666666',
  slug: 'dr-test-ortho',
  displayName: 'Dr. Synthetic Consultant',
  fullName: 'Synthetic Consultant',
  approvedTitle: 'Dr.',
  designation: { en: 'Senior Orthopaedic Surgeon', te: 'సీనియర్ ఆర్థోపెడిక్ సర్జన్' },
  primarySpecialityId: MOCK_SPEC.id,
  primarySpecialityName: MOCK_SPEC.name,
  additionalSpecialities: [],
  portraitAssetKey: null,
  portraitConsentApproved: false,
  registrationVerificationState: 'VERIFIED',
  verificationStatus: 'verified',
  publicationStatus: 'published',
  profileWorkflowStatus: 'PUBLISHED',
  operationalStatus: 'ACTIVE',
  isActive: true,
  appointmentRequestEligible: true,
  updatedAtIso: '2026-11-25T00:00:00.000Z',
  version: 1,
  qualificationsSummary: 'MBBS, MS (Orthopaedics)',
  qualifications: [],
  specialityAssignments: [],
  biography: { en: 'Experienced clinician in Tirupati.', te: 'తిరుపతిలో అనుభవజ్ఞులైన వైద్యులు.' },
  verifiedYearsOfExperience: 14,
  clinicalInterests: [],
  languagesSpoken: ['en', 'te'],
  consultationTypes: ['in_person'],
  schedulingMode: 'session_based',
  onlineConsultationEligible: false,
  generalConsultationSchedule: null,
  portraitAlt: null,
  seo: { title: null, description: null },
  registrationPrivate: {
    registrationNumber: 'APMC-1102',
    registrationAuthority: 'AP Medical Council',
    verificationSource: 'Official Verification Portal',
    registrationDisplayApproved: true,
    reverificationDueAtIso: null,
    verifiedByStaffId: 'staff-ui-1',
    verifiedAtIso: '2026-11-25T00:00:00.000Z',
    internalVerificationNotes: 'CONFIDENTIAL_PRIVATE_NOTE',
  },
  fees: [],
  schedules: [],
  exceptions: [],
  leaveRequests: [],
  capacityRules: [],
  profileChangeRequests: [],
  hasPublishedSnapshot: true,
  approvedPublicSnapshotDto: null,
  publicPreviewDto: {
    id: '66666666-6666-4666-8666-666666666666',
    slug: 'dr-test-ortho',
    displayName: 'Dr. Synthetic Consultant',
    fullName: 'Synthetic Consultant',
    approvedTitle: 'Dr.',
    designation: { en: 'Senior Orthopaedic Surgeon', te: 'సీనియర్ ఆర్థోపెడిక్ సర్జన్' },
    primarySpecialitySlug: 'orthopaedics',
    additionalSpecialitySlugs: [],
    qualifications: [],
    qualificationsSummary: 'MBBS, MS (Orthopaedics)',
    clinicalInterests: [],
    languagesSpoken: ['en', 'te'],
    consultationTypes: ['in_person'],
    approvedFees: [],
    availabilityStatus: 'requires_confirmation',
    appointmentRequestEligible: true,
    onlineConsultationEligible: false,
    displayOrder: 1,
    isVerified: true,
    lastVerifiedAt: '2026-11-25T00:00:00.000Z',
  },
};

describe('Prompt 16 Admin UI SSR Components (EN & TE)', () => {
  it('renders Consultant Directory, Editor, Dossier Preview, and Specialities cleanly in EN and TE', () => {
    const dirEn = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <ConsultantDirectoryWorkspace
          context={MOCK_ADMIN_CTX}
          initialItems={[MOCK_DOSSIER]}
          initialTotal={1}
          specialities={[MOCK_SPEC]}
        />
      </LanguageProvider>,
    );
    expect(dirEn).toContain('Dr. Synthetic Consultant');
    expect(dirEn).toContain('Consultant Profiles');

    const dirTe = renderToStaticMarkup(
      <LanguageProvider initialLocale="te">
        <ConsultantDirectoryWorkspace
          context={MOCK_ADMIN_CTX}
          initialItems={[MOCK_DOSSIER]}
          initialTotal={1}
          specialities={[MOCK_SPEC]}
        />
      </LanguageProvider>,
    );
    expect(dirTe).toContain('వైద్య నిపుణుల ప్రొఫైళ్లు');

    const dossierHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <ConsultantDossierWorkspace context={MOCK_ADMIN_CTX} initialDossier={MOCK_DOSSIER} />
      </LanguageProvider>,
    );
    expect(dossierHtml).toContain('Dr. Synthetic Consultant');
    expect(dossierHtml).toContain('Profile Governance');

    const editorHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <ConsultantProfileEditorWorkspace
          context={MOCK_ADMIN_CTX}
          mode="edit"
          dossier={MOCK_DOSSIER}
          specialities={[MOCK_SPEC]}
          mediaAssets={[]}
        />
      </LanguageProvider>,
    );
    expect(editorHtml).toContain('Structured Qualifications');
    expect(editorHtml).toContain('Consultation Fee Proposals');

    const specHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <SpecialitiesDirectoryAdminWorkspace context={MOCK_ADMIN_CTX} specialities={[MOCK_SPEC]} />
        <SpecialityDetailAdminWorkspace context={MOCK_ADMIN_CTX} initialSpeciality={MOCK_SPEC} />
      </LanguageProvider>,
    );
    expect(specHtml).toContain('Orthopaedics');
    expect(specHtml).toContain('Approve Clinical Content');
  });

  it('renders all Scheduling, Calendar, Leave, Exceptions, Closures, Conflicts & Capacity workspaces cleanly', () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <ConsultantScheduleEditorWorkspace
          context={MOCK_ADMIN_CTX}
          dossier={MOCK_DOSSIER}
          initialSchedules={[]}
          initialCapacityRules={[]}
          initialExceptions={[]}
        />
        <SchedulesOverviewWorkspace
          context={MOCK_ADMIN_CTX}
          openConflictCount={0}
          pendingLeaveCount={0}
          settings={null}
        />
        <ConsolidatedCalendarWorkspace
          context={MOCK_ADMIN_CTX}
          initialCalendar={{
            viewMode: 'week',
            dateFromIso: '2026-12-07',
            dateToIso: '2026-12-13',
            dates: ['2026-12-07'],
            consultants: [{ id: MOCK_DOSSIER.id, displayName: MOCK_DOSSIER.displayName, primarySpecialityId: MOCK_SPEC.id, operationalStatus: 'ACTIVE' }],
            specialities: [{ id: MOCK_SPEC.id, name: MOCK_SPEC.name }],
            schedules: [],
            leaveRequests: [],
            exceptions: [],
            closures: [],
            capacityRules: [],
            activeAllocationsCountByKey: {},
          }}
        />
        <LeaveRequestsWorkspace
          context={MOCK_ADMIN_CTX}
          consultants={[MOCK_DOSSIER]}
          initialLeaves={[]}
        />
        <ScheduleExceptionsWorkspace
          context={MOCK_ADMIN_CTX}
          consultants={[MOCK_DOSSIER]}
          initialExceptions={[]}
        />
        <HospitalClosuresWorkspace context={MOCK_ADMIN_CTX} initialClosures={[]} />
        <ScheduleConflictsWorkspace context={MOCK_ADMIN_CTX} initialConflicts={[]} />
        <OpdCapacitySettingsWorkspace context={MOCK_ADMIN_CTX} initialSettings={null} capacityRules={[]} />
      </LanguageProvider>,
    );
    expect(html).toContain('Recurring Weekly OPD Schedules');
    expect(html).toContain('Hospital emergency contact');
    expect(html).toContain('112 / 077998 10077');
    expect(html).toContain('OPD Operating Hours');
  });
});
