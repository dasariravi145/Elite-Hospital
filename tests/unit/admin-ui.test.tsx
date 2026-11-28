import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type {
  AdminDashboardSummaryDTO,
  AuthenticatedStaffContext,
} from '@/domain/admin/types';
import { getPermittedAdminNavigation } from '@/config/admin-navigation';
import { LanguageProvider } from '@/hooks/use-language';
import { AdminAccessDenied } from '@/components/admin/admin-access-denied';
import { AdminApplicationShell } from '@/components/admin/admin-application-shell';
import { AdminDashboardOverview } from '@/components/admin/admin-dashboard-overview';
import { AuditLogsWorkspace } from '@/components/admin/audit-logs-workspace';
import { HospitalSettingsWorkspace } from '@/components/admin/hospital-settings-workspace';
import { RoleMatrixWorkspace } from '@/components/admin/role-matrix-workspace';
import { StaffDirectoryWorkspace } from '@/components/admin/staff-directory-workspace';
import { StaffLoginPortal } from '@/components/admin/staff-login-portal';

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
  usePathname: () => '/admin',
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
}));

const MOCK_RECEPTION_CTX: AuthenticatedStaffContext = {
  sessionId: 'sess-rec-1',
  staff: {
    id: 'staff-rec-1',
    fullName: 'Lakshmi Desk Coordinator',
    normalizedLoginIdentifier: 'desk@elitehospital.example',
    workEmail: 'desk@elitehospital.example',
    workPhoneE164: '+917799810077',
    accountStatus: 'ACTIVE',
    mfaRequired: false,
    mfaEnrolled: false,
    linkedConsultantId: null,
    preferredLocale: 'en',
    lastLoginAtIso: null,
    passwordChangedAtIso: null,
  },
  roles: ['RECEPTIONIST'],
  permissions: ['appointments.read', 'enquiries.read', 'consultants.read', 'schedules.read'],
  session: {
    assuranceLevel: 'AAL1',
    mfaVerified: false,
    createdAtIso: '2026-11-26T04:00:00.000Z',
    lastActivityAtIso: '2026-11-26T04:10:00.000Z',
    lastAuthenticatedAtIso: '2026-11-26T04:00:00.000Z',
    idleExpiresAtIso: '2026-11-26T04:40:00.000Z',
    absoluteExpiresAtIso: '2026-11-26T12:00:00.000Z',
  },
};

const MOCK_SUMMARY: AdminDashboardSummaryDTO = {
  hospitalCurrentDateIso: '2026-11-26',
  schedulingTimezone: 'Asia/Kolkata',
  metrics: {
    awaitingReviewAppointments: { state: 'available', value: 0 },
    confirmedAppointmentsToday: { state: 'available', value: 4 },
    pendingRescheduleRequests: { state: 'permission_restricted' },
    pendingCancellationRequests: { state: 'unavailable' },
    openEnquiries: { state: 'available', value: 2 },
    activeVerifiedConsultants: { state: 'available', value: 3 },
  },
  serviceAvailability: {
    databaseConnected: true,
    appointmentRequestsEnabled: true,
    onlineConsultationEnabled: false,
    patientVerificationOperational: false,
    emailProviderConfigured: false,
  },
  recentAuditActivity: [],
};

describe('Enterprise Admin Workspace SSR & Permission-Aware UI', () => {
  it('renders /admin/login cleanly without public self-registration, default passwords, or patient data', () => {
    const html = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <StaffLoginPortal databaseConfigured={true} />
      </LanguageProvider>,
    );
    expect(html).toContain('Elite Hospital Staff Portal');
    expect(html).toContain('Public self-registration is disabled');
    expect(html).not.toContain('default password');
  });

  it('hides restricted and unimplemented routes from sidebar navigation while displaying genuine metrics and states', () => {
    const permittedNav = getPermittedAdminNavigation(MOCK_RECEPTION_CTX.permissions);
    const navHrefs = permittedNav.flatMap((g) => g.items.map((i) => i.href));
    expect(navHrefs).toContain('/admin');
    expect(navHrefs).toContain('/admin/security');
    // Permitted & implemented Prompt 15-16 modules included; unpermitted & scheduled modules excluded
    expect(navHrefs).toContain('/admin/appointments');
    expect(navHrefs).toContain('/admin/enquiries');
    expect(navHrefs).toContain('/admin/consultants');
    expect(navHrefs).toContain('/admin/schedules');
    expect(navHrefs).not.toContain('/admin/staff');
    expect(navHrefs).not.toContain('/admin/roles');
    expect(navHrefs).not.toContain('/admin/content');
    expect(navHrefs).not.toContain('/admin/careers');

    const shellHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <AdminApplicationShell context={MOCK_RECEPTION_CTX} pageTitle="Hospital Operations">
          <AdminDashboardOverview context={MOCK_RECEPTION_CTX} summary={MOCK_SUMMARY} />
        </AdminApplicationShell>
      </LanguageProvider>,
    );
    expect(shellHtml).toContain('Hospital Operations');
    expect(shellHtml).toContain('Asia/Kolkata');
    expect(shellHtml).toContain('Restricted for your role');
    expect(shellHtml).toContain('Data unavailable');
    expect(shellHtml).not.toContain('Staff Management');
  });

  it('renders Staff Directory, Role Matrix with governance gates, Audit Table, Settings & Access Denied cleanly', () => {
    const staffHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <StaffDirectoryWorkspace
          context={{
            ...MOCK_RECEPTION_CTX,
            roles: ['SUPER_ADMIN'],
            permissions: ['staff.read', 'staff.invite', 'roles.assign'],
          }}
          initialItems={[
            {
              id: 's1',
              fullName: 'Dr. Anand Tirupati',
              workEmail: 'anand@elitehospital.example',
              workPhoneE164: null,
              accountStatus: 'ACTIVE',
              roles: ['CONSULTANT'],
              mfaRequired: false,
              mfaEnrolled: true,
              linkedConsultantId: null,
              preferredLocale: 'en',
              lastLoginAtIso: null,
              createdAtIso: '2026-11-25T10:00:00.000Z',
              version: 1,
            },
          ]}
          initialTotalCount={1}
        />
      </LanguageProvider>,
    );
    expect(staffHtml).toContain('Dr. Anand Tirupati');
    expect(staffHtml).toContain('Invite Staff Member');

    const roleHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <RoleMatrixWorkspace
          roles={[
            {
              id: 'r1',
              code: 'CONSULTANT',
              nameEn: 'Medical Consultant',
              nameTe: 'వైద్య నిపుణులు',
              descriptionEn: 'Own schedule and assigned appointments.',
              descriptionTe: 'స్వంత సమయాలు.',
              isSystemRole: true,
              isApprovedForUse: true,
              mfaRequired: false,
              permissions: ['schedules.read'],
              activeStaffCount: 1,
            },
          ]}
          permissionsCatalog={[
            {
              code: 'medical_content.review',
              moduleGroup: 'clinical_and_legal_governance',
              descriptionEn: 'Clinical review sign-off.',
              descriptionTe: 'వైద్య సమీక్ష.',
              requiresClinicalAuthority: true,
              requiresLegalAuthority: false,
            },
          ]}
        />
      </LanguageProvider>,
    );
    expect(roleHtml).toContain('Clinical Qualification Gate');

    const auditHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <AuditLogsWorkspace initialItems={[]} initialTotalCount={0} />
      </LanguageProvider>,
    );
    expect(auditHtml).toContain('Audit records store only redacted non-secret metadata');

    const settingsHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="en">
        <HospitalSettingsWorkspace
          initialSettings={{
            hospitalIdentity: {
              brandName: 'Elite Hospital',
              teluguName: 'ఎలైట్ హాస్పిటల్',
              generalTelephoneDisplay: '077998 10077',
              approvedAddressEn: "Plot No. 10-14-576/6, Reddy and Reddy's Colony, Tirupati",
              approvedAddressTe: 'తిరుపతి',
              schedulingTimezone: 'Asia/Kolkata',
              verificationStatus: 'provisional',
            },
            opdConfiguration: {
              generalOpeningInfo: { en: 'Monday to Saturday', te: 'సోమ–శని' },
              generalOpdInfo: { en: '9:30 AM – 1:30 PM', te: '9:30 AM – 1:30 PM' },
              bookingWindowDays: 30,
              appointmentRequestsEnabled: false,
              onlineConsultationEnabled: false,
              settingsVersion: null,
            },
            securityAndFeatureFlags: {
              canEditSettings: true,
              environment: 'development',
              appointmentRequestsEnvEnabled: false,
              patientVerificationEnabled: false,
              patientStatusLookupEnabled: false,
              selfServiceCancellationEnabled: false,
              rescheduleRequestsEnabled: false,
              generalEnquiriesEnabled: false,
              externalAiEnabled: false,
              n8nWebhooksEnabled: false,
              operationalVerificationChannels: [],
              staffIdleTimeoutMinutes: 30,
              staffAbsoluteSessionHours: 8,
              staffMinPasswordLength: 12,
              mfaKeyConfigured: false,
              initialBootstrapLocked: false,
            },
          }}
        />
      </LanguageProvider>,
    );
    expect(settingsHtml).toContain('Pending Provisioning');

    const deniedHtml = renderToStaticMarkup(
      <LanguageProvider initialLocale="te">
        <AdminAccessDenied />
      </LanguageProvider>,
    );
    expect(deniedHtml).toContain('మీకు ఈ విభాగంలో ప్రవేశ అనుమతి లేదు.');
  });
});
