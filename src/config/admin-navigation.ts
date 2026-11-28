import type { AdminPermissionCode } from '@/domain/admin/rbac';
import type { LocalizedText } from '@/types/i18n';

export type AdminModuleReadiness = 'implemented' | 'scheduled';

export interface AdminNavItem {
  readonly key: string;
  readonly href: string;
  readonly label: LocalizedText;
  readonly readiness: AdminModuleReadiness;
  readonly iconName:
    | 'layout-dashboard'
    | 'calendar-clock'
    | 'calendar-days'
    | 'message-square'
    | 'stethoscope'
    | 'building-2'
    | 'clock'
    | 'file-text'
    | 'book-open'
    | 'heart-handshake'
    | 'briefcase'
    | 'scale'
    | 'sparkles'
    | 'bell'
    | 'workflow'
    | 'bar-chart-3'
    | 'users'
    | 'shield-check'
    | 'scroll-text'
    | 'settings'
    | 'user-circle'
    | 'lock-keyhole'
    | 'laptop';
  /** Empty means accessible to all authenticated active staff accounts. */
  readonly anyOfPermissions: ReadonlyArray<AdminPermissionCode>;
}

export interface AdminNavGroup {
  readonly id:
    | 'overview'
    | 'patient_operations'
    | 'hospital_management'
    | 'website_management'
    | 'ai_and_automation'
    | 'administration'
    | 'account';
  readonly label: LocalizedText;
  readonly items: ReadonlyArray<AdminNavItem>;
}

export const ADMIN_NAVIGATION_GROUPS: ReadonlyArray<AdminNavGroup> = [
  {
    id: 'overview',
    label: { en: 'Overview', te: 'సమీక్ష' },
    items: [
      {
        key: 'dashboard',
        href: '/admin',
        label: { en: 'Dashboard', te: 'డాష్‌బోర్డ్' },
        readiness: 'implemented',
        iconName: 'layout-dashboard',
        anyOfPermissions: [],
      },
    ],
  },
  {
    id: 'patient_operations',
    label: { en: 'Patient Operations', te: 'రోగుల కార్యకలాపాలు' },
    items: [
      {
        key: 'appointments',
        href: '/admin/appointments',
        label: { en: 'Appointments', te: 'అపాయింట్మెంట్లు' },
        readiness: 'implemented',
        iconName: 'calendar-clock',
        anyOfPermissions: ['appointments.read', 'appointments.read_assigned'],
      },
      {
        key: 'appointments_requests',
        href: '/admin/appointments/requests',
        label: { en: 'Requests Queue', te: 'కొత్త అభ్యర్థనలు' },
        readiness: 'implemented',
        iconName: 'clock',
        anyOfPermissions: ['appointments.read', 'appointments.review'],
      },
      {
        key: 'appointments_change_requests',
        href: '/admin/appointments/change-requests',
        label: { en: 'Change Requests', te: 'సమయ మార్పు & రద్దులు' },
        readiness: 'implemented',
        iconName: 'file-text',
        anyOfPermissions: ['appointments.read', 'appointments.read_assigned'],
      },
      {
        key: 'appointments_calendar',
        href: '/admin/appointments/calendar',
        label: { en: 'Appointment Calendar', te: 'అపాయింట్మెంట్ క్యాలెండర్' },
        readiness: 'implemented',
        iconName: 'calendar-days',
        anyOfPermissions: ['appointments.read', 'appointments.read_assigned'],
      },
      {
        key: 'appointments_queue',
        href: '/admin/appointments/queue',
        label: { en: 'OPD Check-In Queue', te: 'ఓపీడీ చెక్-ఇన్ క్యూ' },
        readiness: 'implemented',
        iconName: 'users',
        anyOfPermissions: [
          'appointments.read',
          'appointments.read_assigned',
          'appointments.check_in',
        ],
      },
      {
        key: 'enquiries',
        href: '/admin/enquiries',
        label: { en: 'Patient Enquiries', te: 'రోగుల విచారణలు' },
        readiness: 'implemented',
        iconName: 'message-square',
        anyOfPermissions: ['enquiries.read'],
      },
    ],
  },
  {
    id: 'hospital_management',
    label: { en: 'Hospital Management', te: 'ఆసుపత్రి నిర్వహణ' },
    items: [
      {
        key: 'consultants',
        href: '/admin/consultants',
        label: { en: 'Consultants', te: 'వైద్య నిపుణులు' },
        readiness: 'implemented',
        iconName: 'stethoscope',
        anyOfPermissions: ['consultants.read', 'consultants.read_own'],
      },
      {
        key: 'specialities',
        href: '/admin/specialities',
        label: { en: 'Medical Specialities', te: 'వైద్య విభాగాలు' },
        readiness: 'implemented',
        iconName: 'building-2',
        anyOfPermissions: ['specialities.read'],
      },
      {
        key: 'schedules',
        href: '/admin/schedules',
        label: { en: 'OPD Schedules & Leaves', te: 'ఓపీడీ సమయాలు & సెలవులు' },
        readiness: 'implemented',
        iconName: 'clock',
        anyOfPermissions: ['schedules.read', 'schedules.request_leave'],
      },
      {
        key: 'schedules_calendar',
        href: '/admin/schedules/calendar',
        label: { en: 'Schedule Calendar', te: 'ఓపీడీ క్యాలెండర్' },
        readiness: 'implemented',
        iconName: 'calendar-days',
        anyOfPermissions: ['schedules.read', 'schedules.request_leave'],
      },
      {
        key: 'schedules_leave_requests',
        href: '/admin/schedules/leave-requests',
        label: { en: 'Leave Requests', te: 'సెలవు అభ్యర్థనలు' },
        readiness: 'implemented',
        iconName: 'file-text',
        anyOfPermissions: ['schedules.read', 'schedules.request_leave'],
      },
      {
        key: 'schedules_conflicts',
        href: '/admin/schedules/conflicts',
        label: { en: 'Schedule Conflicts', te: 'సమయ ఘర్షణలు' },
        readiness: 'implemented',
        iconName: 'bell',
        anyOfPermissions: ['schedules.read', 'schedules.manage'],
      },
      {
        key: 'reports',
        href: '/admin/reports/appointments',
        label: { en: 'Operational Reports', te: 'కార్యాచరణ నివేదికలు' },
        readiness: 'implemented',
        iconName: 'bar-chart-3',
        anyOfPermissions: ['reports.read'],
      },
    ],
  },
  {
    id: 'website_management',
    label: { en: 'Website Management', te: 'వెబ్‌సైట్ నిర్వహణ' },
    items: [
      {
        key: 'content',
        href: '/admin/content',
        label: { en: 'Website Content', te: 'వెబ్‌సైట్ కంటెంట్' },
        readiness: 'implemented',
        iconName: 'file-text',
        anyOfPermissions: ['content.read'],
      },
      {
        key: 'content_approvals',
        href: '/admin/content/approvals',
        label: { en: 'Approvals & Facts', te: 'ఆమోదాలు & వాస్తవాలు' },
        readiness: 'implemented',
        iconName: 'shield-check',
        anyOfPermissions: ['content.review', 'medical_content.review', 'facts.verify'],
      },
      {
        key: 'media',
        href: '/admin/media',
        label: { en: 'Media Library', te: 'మీడియా లైబ్రరీ' },
        readiness: 'implemented',
        iconName: 'building-2',
        anyOfPermissions: ['content.read', 'media.manage'],
      },
      {
        key: 'gallery',
        href: '/admin/gallery',
        label: { en: 'Gallery Albums', te: 'గ్యాలరీ ఆల్బమ్‌లు' },
        readiness: 'implemented',
        iconName: 'building-2',
        anyOfPermissions: ['content.read'],
      },
      {
        key: 'health_library',
        href: '/admin/health-library',
        label: { en: 'Health Library', te: 'ఆరోగ్య సమాచారం' },
        readiness: 'implemented',
        iconName: 'book-open',
        anyOfPermissions: ['content.read', 'medical_content.review'],
      },
      {
        key: 'reviews',
        href: '/admin/reviews',
        label: { en: 'Patient Experiences', te: 'రోగుల అనుభవాలు' },
        readiness: 'implemented',
        iconName: 'heart-handshake',
        anyOfPermissions: ['content.read'],
      },
      {
        key: 'careers',
        href: '/admin/careers',
        label: { en: 'Careers', te: 'ఉద్యోగ అవకాశాలు' },
        readiness: 'implemented',
        iconName: 'briefcase',
        anyOfPermissions: ['content.read'],
      },
      {
        key: 'legal',
        href: '/admin/legal',
        label: { en: 'Legal Documents', te: 'చట్టపరమైన పత్రాలు' },
        readiness: 'implemented',
        iconName: 'scale',
        anyOfPermissions: ['content.read', 'legal_content.review', 'legal_content.publish'],
      },
    ],
  },
  {
    id: 'ai_and_automation',
    label: { en: 'AI & Automation', te: 'ఏఐ & ఆటోమేషన్' },
    items: [
      {
        key: 'ai_operations',
        href: '/admin/ai',
        label: { en: 'AI Control Centre', te: 'ఏఐ నియంత్రణ కేంద్రం' },
        readiness: 'implemented',
        iconName: 'sparkles',
        anyOfPermissions: ['ai_assistant.read', 'knowledge.read'],
      },
      {
        key: 'ai_knowledge',
        href: '/admin/ai/knowledge',
        label: { en: 'Knowledge Base', te: 'విజ్ఞాన నిధి' },
        readiness: 'implemented',
        iconName: 'book-open',
        anyOfPermissions: ['knowledge.read'],
      },
      {
        key: 'ai_ingestion',
        href: '/admin/ai/ingestion',
        label: { en: 'RAG Sync & Embeddings', te: 'రాగ్ సింక్ & ఎంబెడ్డింగ్‌లు' },
        readiness: 'implemented',
        iconName: 'workflow',
        anyOfPermissions: ['knowledge.read', 'knowledge.manage'],
      },
      {
        key: 'ai_prompts_eval',
        href: '/admin/ai/prompts',
        label: { en: 'Prompts & Evaluation', te: 'ప్రాంప్ట్‌లు & మూల్యాంకనం' },
        readiness: 'implemented',
        iconName: 'shield-check',
        anyOfPermissions: ['ai_assistant.read', 'ai.prompts.review', 'ai.evaluation.manage'],
      },
      {
        key: 'ai_feedback',
        href: '/admin/ai/feedback',
        label: { en: 'Assistant Feedback', te: 'అసిస్టెంట్ అభిప్రాయాలు' },
        readiness: 'implemented',
        iconName: 'message-square',
        anyOfPermissions: ['ai.feedback.review', 'ai_assistant.read'],
      },
      {
        key: 'ai_settings',
        href: '/admin/ai/settings',
        label: { en: 'Assistant Settings', te: 'అసిస్టెంట్ సెట్టింగ్‌లు' },
        readiness: 'implemented',
        iconName: 'settings',
        anyOfPermissions: ['ai_assistant.read', 'ai_assistant.manage'],
      },
      {
        key: 'automation',
        href: '/admin/automation',
        label: { en: 'n8n & Outbox Ops', te: 'n8n & అవుట్‌బాక్స్' },
        readiness: 'implemented',
        iconName: 'workflow',
        anyOfPermissions: ['automation.read'],
      },
      {
        key: 'communications',
        href: '/admin/communications',
        label: { en: 'Communications', te: 'సందేశాల నిర్వహణ' },
        readiness: 'implemented',
        iconName: 'bell',
        anyOfPermissions: ['notifications.read'],
      },
      {
        key: 'operations_costs',
        href: '/admin/operations/costs',
        label: { en: 'FinOps & Budgets', te: 'ఖర్చులు & బడ్జెట్‌లు' },
        readiness: 'implemented',
        iconName: 'bar-chart-3',
        anyOfPermissions: ['operations.costs.read', 'operations.budgets.manage'],
      },
      {
        key: 'operations_health',
        href: '/admin/operations/health',
        label: { en: 'System Health', te: 'సిస్టమ్ ఆరోగ్యం' },
        readiness: 'implemented',
        iconName: 'shield-check',
        anyOfPermissions: ['operations.health.read'],
      },
    ],
  },
  {
    id: 'administration',
    label: { en: 'Administration', te: 'పరిపాలన' },
    items: [
      {
        key: 'staff',
        href: '/admin/staff',
        label: { en: 'Staff Management', te: 'సిబ్బంది నిర్వహణ' },
        readiness: 'implemented',
        iconName: 'users',
        anyOfPermissions: ['staff.read'],
      },
      {
        key: 'roles',
        href: '/admin/roles',
        label: { en: 'Roles & Permissions', te: 'పాత్రలు మరియు అనుమతులు' },
        readiness: 'implemented',
        iconName: 'shield-check',
        anyOfPermissions: ['roles.read'],
      },
      {
        key: 'audit_logs',
        href: '/admin/audit-logs',
        label: { en: 'Audit Logs', te: 'ఆడిట్ లాగ్‌లు' },
        readiness: 'implemented',
        iconName: 'scroll-text',
        anyOfPermissions: ['audit.read'],
      },
      {
        key: 'settings',
        href: '/admin/settings',
        label: { en: 'Hospital Settings', te: 'ఆసుపత్రి సెట్టింగ్‌లు' },
        readiness: 'implemented',
        iconName: 'settings',
        anyOfPermissions: ['settings.read'],
      },
    ],
  },
  {
    id: 'account',
    label: { en: 'Account', te: 'ఖాతా' },
    items: [
      {
        key: 'profile',
        href: '/admin/profile',
        label: { en: 'My Profile', te: 'నా ప్రొఫైల్' },
        readiness: 'implemented',
        iconName: 'user-circle',
        anyOfPermissions: [],
      },
      {
        key: 'security',
        href: '/admin/security',
        label: { en: 'Account Security', te: 'ఖాతా భద్రత' },
        readiness: 'implemented',
        iconName: 'lock-keyhole',
        anyOfPermissions: [],
      },
      {
        key: 'sessions',
        href: '/admin/sessions',
        label: { en: 'Active Sessions', te: 'సక్రియ సెషన్లు' },
        readiness: 'implemented',
        iconName: 'laptop',
        anyOfPermissions: [],
      },
    ],
  },
];

export function staffHasAnyPermission(
  userPermissions: ReadonlyArray<AdminPermissionCode>,
  requiredAny: ReadonlyArray<AdminPermissionCode>,
): boolean {
  if (requiredAny.length === 0) return true;
  return requiredAny.some((p) => userPermissions.includes(p));
}

/**
 * Returns ONLY implemented navigation destinations explicitly permitted for the current user's
 * permissions. Never renders unimplemented future modules or unauthorised restricted routes.
 */
export function getPermittedAdminNavigation(
  userPermissions: ReadonlyArray<AdminPermissionCode>,
): ReadonlyArray<AdminNavGroup> {
  return ADMIN_NAVIGATION_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        item.readiness === 'implemented' &&
        staffHasAnyPermission(userPermissions, item.anyOfPermissions),
    ),
  })).filter((group) => group.items.length > 0);
}

/**
 * Returns future scheduled modules the user holds permissions for, displayed only as
 * non-interactive roadmap context where appropriate and never as broken working links.
 */
export function getPermittedScheduledRoadmapItems(
  userPermissions: ReadonlyArray<AdminPermissionCode>,
): ReadonlyArray<AdminNavItem> {
  return ADMIN_NAVIGATION_GROUPS.flatMap((group) =>
    group.items.filter(
      (item) =>
        item.readiness === 'scheduled' &&
        staffHasAnyPermission(userPermissions, item.anyOfPermissions),
    ),
  );
}
