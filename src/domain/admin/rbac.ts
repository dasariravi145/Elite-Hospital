import type { Locale, LocalizedText } from '@/types/i18n';

export const ADMIN_PERMISSION_GROUPS = [
  'staff_management',
  'role_management',
  'appointments',
  'consultants_and_schedules',
  'enquiries',
  'website_content',
  'clinical_and_legal_governance',
  'operations_and_security',
] as const;

export type AdminPermissionGroup = (typeof ADMIN_PERMISSION_GROUPS)[number];

export const ADMIN_PERMISSION_CODES = [
  // Staff management
  'staff.read',
  'staff.invite',
  'staff.update',
  'staff.suspend',
  'staff.reactivate',
  'staff.sessions.revoke',
  // Role management
  'roles.read',
  'roles.assign',
  'roles.manage',
  // Appointments
  'appointments.read',
  'appointments.read_assigned',
  'appointments.create',
  'appointments.review',
  'appointments.confirm',
  'appointments.reschedule',
  'appointments.cancel',
  'appointments.check_in',
  'appointments.complete',
  // Consultants & schedules
  'consultants.read',
  'consultants.read_own',
  'consultants.write',
  'consultants.manage',
  'consultants.verify',
  'consultants.publish',
  'consultants.archive',
  'consultants.request_profile_update',
  'fees.approve',
  'specialities.read',
  'specialities.write',
  'specialities.publish',
  'schedules.read',
  'schedules.manage',
  'schedules.request_leave',
  'schedules.review_leave',
  // Enquiries
  'enquiries.read',
  'enquiries.assign',
  'enquiries.respond',
  'enquiries.close',
  // Content
  'content.read',
  'content.create',
  'content.update',
  'content.review',
  'content.publish',
  'content.archive',
  'media.manage',
  'seo.manage',
  'facts.verify',
  // Clinical & legal governance (explicit qualification required — never auto-granted)
  'medical_content.review',
  'legal_content.review',
  'legal_content.publish',
  // Operational management
  'reports.read',
  'audit.read',
  'settings.read',
  'settings.manage',
  'notifications.read',
  'notifications.manage',
  'automation.read',
  'automation.manage',
  'ai_assistant.read',
  'ai_assistant.manage',
  'ai.prompts.review',
  'ai.prompts.activate',
  'ai.evaluation.manage',
  'ai.feedback.review',
  'knowledge.read',
  'knowledge.manage',
  'communications.templates.approve',
  'operations.costs.read',
  'operations.budgets.manage',
  'operations.health.read',
] as const;

export type AdminPermissionCode = (typeof ADMIN_PERMISSION_CODES)[number];

export interface AdminPermissionDefinition {
  readonly code: AdminPermissionCode;
  readonly group: AdminPermissionGroup;
  readonly description: LocalizedText;
  /** True for clinical review permissions requiring medical credential verification. */
  readonly requiresClinicalAuthority: boolean;
  /** True for legal review/publication permissions requiring hospital legal counsel sign-off. */
  readonly requiresLegalAuthority: boolean;
}

export const SYSTEM_ROLE_CODES = [
  'SUPER_ADMIN',
  'HOSPITAL_ADMIN',
  'MEDICAL_REVIEWER',
  'LEGAL_REVIEWER',
  'RECEPTIONIST',
  'CONSULTANT',
  'CONTENT_MANAGER',
  'AUDITOR',
] as const;

export type SystemRoleCode = (typeof SYSTEM_ROLE_CODES)[number];

export interface SystemRoleDefinition {
  readonly code: SystemRoleCode;
  readonly name: LocalizedText;
  readonly description: LocalizedText;
  readonly isSystemRole: true;
  readonly mfaRequired: boolean;
  readonly approvalStatusNote: LocalizedText;
  readonly permissions: ReadonlyArray<AdminPermissionCode>;
}

export const ADMIN_PERMISSION_DEFINITIONS: ReadonlyArray<AdminPermissionDefinition> = [
  {
    code: 'staff.read',
    group: 'staff_management',
    description: {
      en: 'View approved staff directory entries, account states, and role assignments.',
      te: 'ఆమోదించబడిన సిబ్బంది జాబితా మరియు ఖాతా స్థితిని చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'staff.invite',
    group: 'staff_management',
    description: {
      en: 'Create time-limited invitation tokens for approved hospital staff accounts.',
      te: 'అధీకృత ఆసుపత్రి సిబ్బంది ఖాతాలకు ఆహ్వానాలు పంపండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'staff.update',
    group: 'staff_management',
    description: {
      en: 'Update approved work contact details and linked consultant identifiers on staff records.',
      te: 'సిబ్బంది ఆమోదించబడిన సంప్రదింపు వివరాలను నవీకరించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'staff.suspend',
    group: 'staff_management',
    description: {
      en: 'Suspend, disable, or archive non-final staff accounts and revoke active sessions.',
      te: 'సిబ్బంది ఖాతాను తాత్కాలికంగా నిలిపివేయండి లేదా డిసేబుల్ చేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'staff.reactivate',
    group: 'staff_management',
    description: {
      en: 'Reactivate a suspended staff account once authorised by management.',
      te: 'తాత్కాలికంగా నిలిపివేసిన సిబ్బంది ఖాతాను తిరిగి సక్రియం చేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'staff.sessions.revoke',
    group: 'staff_management',
    description: {
      en: 'Revoke active staff authentication sessions across the administration workspace.',
      te: 'సిబ్బంది యొక్క సక్రియ లాగిన్ సెషన్లను రద్దు చేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'roles.read',
    group: 'role_management',
    description: {
      en: 'Inspect proposed operational roles and granular module permission mappings.',
      te: 'పాత్రలు మరియు మాడ్యూల్ అనుమతుల పట్టికను చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'roles.assign',
    group: 'role_management',
    description: {
      en: 'Assign approved operational roles to staff accounts without exceeding caller authority.',
      te: 'సిబ్బందికి ఆమోదించబడిన పాత్రలను కేటాయించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'roles.manage',
    group: 'role_management',
    description: {
      en: 'Approve custom role configurations once hospital governance policy enables them.',
      te: 'అనుమతించబడిన పాత్రల నిబంధనలను నిర్వహించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'appointments.read',
    group: 'appointments',
    description: {
      en: 'Read appointment request queues and confirmed OPD appointment summaries.',
      te: 'అపాయింట్మెంట్ అభ్యర్థనలు మరియు నిర్ధారిత వివరాలను చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'appointments.read_assigned',
    group: 'appointments',
    description: {
      en: 'Read only appointments assigned to the signed-in verified consultant account.',
      te: 'మీకు కేటాయించబడిన రోగుల అపాయింట్మెంట్లను మాత్రమే చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'appointments.create',
    group: 'appointments',
    description: {
      en: 'Record walk-in or telephone consultation requests at reception desk.',
      te: 'రిసెప్షన్ వద్ద కొత్త అపాయింట్మెంట్ అభ్యర్థనను నమోదు చేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'appointments.review',
    group: 'appointments',
    description: {
      en: 'Move new appointment requests into reception review.',
      te: 'అభ్యర్థనలను రిసెప్షన్ సమీక్ష దశకు మార్చండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'appointments.confirm',
    group: 'appointments',
    description: {
      en: 'Confirm consultant schedules and allocate OPD slots transactionally.',
      te: 'వైద్యుల సమయాన్ని నిర్ధారించి అపాయింట్మెంట్ కేటాయించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'appointments.reschedule',
    group: 'appointments',
    description: {
      en: 'Propose or process hospital reschedule changes with patient confirmation.',
      te: 'సమయ మార్పు ప్రతిపాదనలను లేదా అభ్యర్థనలను ప్రాసెస్ చేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'appointments.cancel',
    group: 'appointments',
    description: {
      en: 'Approve cancellation requests and release allocated schedule capacity.',
      te: 'రద్దు అభ్యర్థనలను ఆమోదించి స్లాట్‌ను ఖాళీ చేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'appointments.check_in',
    group: 'appointments',
    description: {
      en: 'Record patient arrival at the hospital reception counter.',
      te: 'ఆసుపత్రి వద్ద రోగి హాజరు (చెక్-ఇన్) నమోదు చేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'appointments.complete',
    group: 'appointments',
    description: {
      en: 'Mark completed OPD consultations or record no-show outcomes.',
      te: 'సంప్రదింపు పూర్తయినట్లు లేదా నో-షోగా నమోదు చేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'consultants.read',
    group: 'consultants_and_schedules',
    description: {
      en: 'Inspect internal consultant records, verification state, and publication readiness.',
      te: 'వైద్యుల ప్రొఫైల్ మరియు ధృవీకరణ స్థితిని చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'consultants.manage',
    group: 'consultants_and_schedules',
    description: {
      en: 'Prepare updates to consultant qualifications, consultation types, and fee drafts.',
      te: 'వైద్యుల అర్హతలు మరియు సంప్రదింపు వివరాలను నిర్వహించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'consultants.publish',
    group: 'consultants_and_schedules',
    description: {
      en: 'Approve verified consultant records for public website visibility.',
      te: 'ధృవీకరించబడిన వైద్యుల ప్రొఫైల్‌ను వెబ్‌సైట్‌లో ప్రచురించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'consultants.verify',
    group: 'clinical_and_legal_governance',
    description: {
      en: 'Perform formal verification of consultant qualifications and medical registration evidence.',
      te: 'వైద్యుల అర్హతలు మరియు వైద్య రిజిస్ట్రేషన్ పత్రాలను ధృవీకరించండి.',
    },
    requiresClinicalAuthority: true,
    requiresLegalAuthority: false,
  },
  {
    code: 'consultants.request_profile_update',
    group: 'consultants_and_schedules',
    description: {
      en: 'Submit own consultant profile change requests for authorised hospital review.',
      te: 'స్వంత ప్రొఫైల్ మార్పు అభ్యర్థనలను సమీక్ష కోసం పంపండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'consultants.read_own',
    group: 'consultants_and_schedules',
    description: {
      en: 'Read own linked verified consultant profile and OPD schedule details.',
      te: 'స్వంత లింక్ చేసిన వైద్య ప్రొఫైల్ మరియు ఓపీడీ వేళలను చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'consultants.write',
    group: 'consultants_and_schedules',
    description: {
      en: 'Create and edit draft consultant profiles, designations, and speciality assignments.',
      te: 'వైద్యుల ముసాయిదా ప్రొఫైల్ మరియు విభాగ వివరాలను రూపొందించండి లేదా సవరించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'consultants.archive',
    group: 'consultants_and_schedules',
    description: {
      en: 'Archive inactive consultant records safely without removing appointment history.',
      te: 'నిష్క్రియ వైద్యుల రికార్డులను భద్రంగా ఆర్కైవ్ చేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'fees.approve',
    group: 'consultants_and_schedules',
    description: {
      en: 'Approve public consultation fee disclosures once confirmed by hospital management.',
      te: 'యాజమాన్యం ధృవీకరించిన వైద్య సంప్రదింపు రుసుము వివరాలను ఆమోదించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'specialities.read',
    group: 'consultants_and_schedules',
    description: {
      en: 'Read hospital medical speciality governance entries and descriptions.',
      te: 'వైద్య విభాగాల పాలన మరియు వివరణలను చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'specialities.write',
    group: 'consultants_and_schedules',
    description: {
      en: 'Edit medical speciality titles, summaries, and patient guidance drafts.',
      te: 'వైద్య విభాగాల పేర్లు మరియు సారాంశాలను సవరించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'specialities.publish',
    group: 'consultants_and_schedules',
    description: {
      en: 'Publish verified medical speciality pages to the public directory.',
      te: 'ధృవీకరించబడిన వైద్య విభాగాలను వెబ్‌సైట్‌లో ప్రచురించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'schedules.read',
    group: 'consultants_and_schedules',
    description: {
      en: 'Inspect OPD consultation schedules, capacities, and approved exceptions.',
      te: 'ఓపీడీ సంప్రదింపు వేళలు మరియు మినహాయింపులను చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'schedules.manage',
    group: 'consultants_and_schedules',
    description: {
      en: 'Manage approved consultant timetable templates, capacity rules, and closures.',
      te: 'వైద్యుల ఓపీడీ సమయాలు, సామర్థ్యం మరియు సెలవు మినహాయింపులను నిర్వహించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'schedules.request_leave',
    group: 'consultants_and_schedules',
    description: {
      en: 'Submit own consultant leave requests for administrative operational approval.',
      te: 'స్వంత సెలవు అభ్యర్థనలను ఆమోదం కోసం పంపండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'schedules.review_leave',
    group: 'consultants_and_schedules',
    description: {
      en: 'Review consultant leave requests and evaluate scheduling conflict impact.',
      te: 'వైద్యుల సెలవు అభ్యర్థనలను సమీక్షించి ప్రభావాన్ని తనిఖీ చేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'enquiries.read',
    group: 'enquiries',
    description: {
      en: 'View general patient enquiries submitted via contact, admission, or insurance pages.',
      te: 'రోగుల సాధారణ విచారణలను చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'enquiries.assign',
    group: 'enquiries',
    description: {
      en: 'Assign general enquiries to authorised reception or administrative coordinators.',
      te: 'విచారణలను సంబంధిత సిబ్బందికి కేటాయించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'enquiries.respond',
    group: 'enquiries',
    description: {
      en: 'Record response status transitions on non-medical hospital enquiries.',
      te: 'విచారణలకు ప్రతిస్పందన స్థితిని నవీకరించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'enquiries.close',
    group: 'enquiries',
    description: {
      en: 'Close resolved or spam enquiries with audited status transitions.',
      te: 'పరిష్కరించబడిన విచారణలను మూసివేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'content.read',
    group: 'website_content',
    description: {
      en: 'Inspect draft and approved public website copy, specialities, FAQs, and media entries.',
      te: 'వెబ్‌సైట్ కంటెంట్, విభాగాలు మరియు మీడియా వివరాలను చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'content.create',
    group: 'website_content',
    description: {
      en: 'Create new draft health articles, FAQs, or career announcements.',
      te: 'కొత్త ఆరోగ్య వ్యాసాలు లేదా ప్రకటనల ముసాయిదాలను సృష్టించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'content.update',
    group: 'website_content',
    description: {
      en: 'Edit unapproved content drafts and bilingual copy metadata.',
      te: 'కంటెంట్ ముసాయిదాలు మరియు అనువాదాలను సవరించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'content.review',
    group: 'website_content',
    description: {
      en: 'Submit drafted educational or informational content for editorial review.',
      te: 'సమీక్ష కోసం కంటెంట్ ముసాయిదాలను సమర్పించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'content.publish',
    group: 'website_content',
    description: {
      en: 'Publish non-clinical approved website updates after governance checks pass.',
      te: 'ఆమోదించబడిన వెబ్‌సైట్ సమాచారాన్ని ప్రచురించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'content.archive',
    group: 'website_content',
    description: {
      en: 'Archive outdated notices or inactive public content items safely.',
      te: 'పాత ప్రకటనలు లేదా సమాచారాన్ని ఆర్కైవ్ చేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'medical_content.review',
    group: 'clinical_and_legal_governance',
    description: {
      en: 'Qualified clinical sign-off on patient health library and clinical treatment copy (never auto-granted).',
      te: 'వైద్యపరమైన సమాచారానికి అర్హత కలిగిన వైద్య సమీక్ష ఆమోదం (స్వయంచాలకంగా ఇవ్వబడదు).',
    },
    requiresClinicalAuthority: true,
    requiresLegalAuthority: false,
  },
  {
    code: 'legal_content.review',
    group: 'clinical_and_legal_governance',
    description: {
      en: 'Qualified legal counsel review of draft Privacy Policy, Terms, and accessibility notices.',
      te: 'గోప్యతా విధానం మరియు నిబంధనల న్యాయపరమైన సమీక్ష.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: true,
  },
  {
    code: 'legal_content.publish',
    group: 'clinical_and_legal_governance',
    description: {
      en: 'Publish formally approved legal policy versions required for patient consent workflows.',
      te: 'ఆమోదించబడిన చట్టపరమైన పత్రాలను ప్రచురించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: true,
  },
  {
    code: 'reports.read',
    group: 'operations_and_security',
    description: {
      en: 'View aggregated, de-identified operational volume and appointment status summaries.',
      te: 'వ్యక్తిగత వివరాలు లేని ఆసుపత్రి కార్యాచరణ నివేదికలను చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'audit.read',
    group: 'operations_and_security',
    description: {
      en: 'Inspect sanitised security, authentication, and mutation audit trails.',
      te: 'సురక్షితమైన ఆడిట్ మరియు భద్రతా లాగ్‌లను సమీక్షించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'settings.read',
    group: 'operations_and_security',
    description: {
      en: 'Inspect non-secret hospital configuration, OPD timings, and feature availability state.',
      te: 'ఆసుపత్రి సెట్టింగ్‌లు మరియు సేవల లభ్యతను చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'settings.manage',
    group: 'operations_and_security',
    description: {
      en: 'Update permitted non-secret hospital operational configuration flags and OPD bounds.',
      te: 'అనుమతించబడిన ఆసుపత్రి సెట్టింగ్‌లను నవీకరించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'notifications.read',
    group: 'operations_and_security',
    description: {
      en: 'Inspect sanitised notification outbox delivery states without raw patient payloads.',
      te: 'సందేశ పంపిణీ స్థితిని చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'notifications.manage',
    group: 'operations_and_security',
    description: {
      en: 'Configure approved non-secret notification channel preferences and retry governance.',
      te: 'నోటిఫికేషన్ ఛానల్ నియంత్రణలను నిర్వహించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'automation.read',
    group: 'operations_and_security',
    description: {
      en: 'Inspect n8n automation workflow integration health and webhook status.',
      te: 'ఆటోమేషన్ వర్క్‌ఫ్లో స్థితిని చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'automation.manage',
    group: 'operations_and_security',
    description: {
      en: 'Pause or resume permitted automation webhook workflows.',
      te: 'ఆటోమేషన్ వర్క్‌ఫ్లోలను నియంత్రించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'ai_assistant.read',
    group: 'operations_and_security',
    description: {
      en: 'Inspect approved assistant knowledge status and anonymised usage metrics.',
      te: 'సహాయక అసిస్టెంట్ విజ్ఞాన స్థితి మరియు వినియోగ సారాంశాన్ని చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'ai_assistant.manage',
    group: 'operations_and_security',
    description: {
      en: 'Manage approved assistant operational boundaries without accessing patient chats with PII.',
      te: 'అసిస్టెంట్ సమాచార నియమాలను నిర్వహించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'media.manage',
    group: 'website_content',
    description: {
      en: 'Register, annotate, replace, and archive approved hospital and consultant media assets.',
      te: 'ఆసుపత్రి మరియు వైద్యుల మీడియా ఆస్తుల మెటాడేటాను నిర్వహించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'seo.manage',
    group: 'website_content',
    description: {
      en: 'Edit approved public page SEO titles, meta descriptions, canonical rules, and safe redirects.',
      te: 'అనుమతించబడిన పేజీ SEO మెటాడేటా మరియు రీడైరెక్ట్ నియమాలను నిర్వహించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'facts.verify',
    group: 'clinical_and_legal_governance',
    description: {
      en: 'Verify and certify central hospital operational facts before public display.',
      te: 'ప్రధాన ఆసుపత్రి వాస్తవ వివరాలను ప్రచురణకు ముందు ధృవీకరించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'knowledge.read',
    group: 'operations_and_security',
    description: {
      en: 'Inspect knowledge sources, indexing revisions, embedding usage counters, and retrieval evaluations.',
      te: 'విజ్ఞాన వనరులు, ఇండెక్సింగ్ స్థితి మరియు మూల్యాంకన నివేదికలను చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'knowledge.manage',
    group: 'operations_and_security',
    description: {
      en: 'Trigger authorised knowledge re-indexing, job retries, and controlled index version transitions.',
      te: 'అధీకృత విజ్ఞాన రీ-ఇండెక్సింగ్ మరియు జాబ్ నిర్వహణ చర్యలు తీసుకోండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'ai.prompts.review',
    group: 'operations_and_security',
    description: {
      en: 'Author draft editable assistant instruction sections and submit or review prompt versions.',
      te: 'అసిస్టెంట్ సూచనల ముసాయిదాలను రూపొందించండి మరియు సమీక్షించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'ai.prompts.activate',
    group: 'operations_and_security',
    description: {
      en: 'Approve, activate, or roll back reviewed AI prompt versions.',
      te: 'సమీక్షించిన ఏఐ ప్రాంప్ట్ వెర్షన్లను ఆమోదించి సక్రియం చేయండి లేదా వెనక్కి తీసుకోండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'ai.evaluation.manage',
    group: 'operations_and_security',
    description: {
      en: 'Inspect and schedule authorised AI quality and RAG evaluation runs.',
      te: 'ఏఐ నాణ్యత మరియు రాగ్ మూల్యాంకన నివేదికలను నిర్వహించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'ai.feedback.review',
    group: 'operations_and_security',
    description: {
      en: 'Review anonymised chatbot feedback and create approved CMS correction tasks.',
      te: 'అనామక చాట్‌బాట్ అభిప్రాయాలను సమీక్షించి కంటెంట్ సవరణ పనులను సృష్టించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'communications.templates.approve',
    group: 'operations_and_security',
    description: {
      en: 'Approve, disable, or retire versioned WhatsApp, Email, and SMS templates.',
      te: 'వాట్సాప్, ఇమెయిల్ మరియు SMS టెంప్లేట్‌లను ఆమోదించండి లేదా నిలిపివేయండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'operations.costs.read',
    group: 'operations_and_security',
    description: {
      en: 'Inspect consolidated AI, knowledge, communication, and automation expenditure insights.',
      te: 'ఏఐ, విజ్ఞానం మరియు నోటిఫికేషన్ల ఖర్చు నివేదికలను చూడండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'operations.budgets.manage',
    group: 'operations_and_security',
    description: {
      en: 'Configure authorised daily request caps, monthly INR budget limits, and alert thresholds.',
      te: 'రోజువారీ పరిమితులు మరియు నెలవారీ బడ్జెట్ గరిష్ట పరిధులను నిర్వహించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
  {
    code: 'operations.health.read',
    group: 'operations_and_security',
    description: {
      en: 'Monitor unified system health alerts, provider readiness metadata, and backlog status.',
      te: 'సిస్టమ్ ఆరోగ్య హెచ్చరికలు మరియు ప్రొవైడర్ స్థితిని పర్యవేక్షించండి.',
    },
    requiresClinicalAuthority: false,
    requiresLegalAuthority: false,
  },
];

/**
 * Proposed operational roles implementing strict least privilege.
 * Note: Clinical (`medical_content.review`) and legal (`legal_content.*`) permissions
 * are intentionally omitted from automatic role defaults and require dedicated hospital sign-off.
 */
export const SYSTEM_ROLE_DEFINITIONS: ReadonlyArray<SystemRoleDefinition> = [
  {
    code: 'SUPER_ADMIN',
    name: {
      en: 'Super Administrator',
      te: 'సూపర్ అడ్మినిస్ట్రేటర్',
    },
    description: {
      en: 'Staff access, role assignment, security configuration, audit oversight, and emergency recovery.',
      te: 'సిబ్బంది యాక్సెస్, పాత్రల నిర్వహణ, భద్రతా సెట్టింగ్‌లు మరియు ఆడిట్ పర్యవేక్షణ.',
    },
    isSystemRole: true,
    mfaRequired: true,
    approvalStatusNote: {
      en: 'Proposed role requiring MFA enforcement and explicit hospital management bootstrap.',
      te: 'ఎంఎఫ్ఏ (MFA) తప్పనిసరి మరియు యాజమాన్య ఆమోదం అవసరమైన ప్రతిపాదిత పాత్ర.',
    },
    permissions: [
      'staff.read',
      'staff.invite',
      'staff.update',
      'staff.suspend',
      'staff.reactivate',
      'staff.sessions.revoke',
      'roles.read',
      'roles.assign',
      'roles.manage',
      'appointments.read',
      'consultants.read',
      'consultants.write',
      'consultants.archive',
      'consultants.manage',
      'consultants.publish',
      'fees.approve',
      'specialities.read',
      'specialities.write',
      'specialities.publish',
      'schedules.read',
      'enquiries.read',
      'content.read',
      'reports.read',
      'audit.read',
      'settings.read',
      'settings.manage',
      'notifications.read',
      'notifications.manage',
      'automation.read',
      'automation.manage',
      'ai_assistant.read',
      'ai_assistant.manage',
      'ai.prompts.review',
      'ai.prompts.activate',
      'ai.evaluation.manage',
      'ai.feedback.review',
      'knowledge.read',
      'knowledge.manage',
      'communications.templates.approve',
      'operations.costs.read',
      'operations.budgets.manage',
      'operations.health.read',
    ],
  },
  {
    code: 'HOSPITAL_ADMIN',
    name: {
      en: 'Hospital Administrator',
      te: 'ఆసుపత్రి నిర్వాహకుడు',
    },
    description: {
      en: 'Hospital operational oversight across appointments, consultants, schedules, enquiries, and approved content publication.',
      te: 'అపాయింట్మెంట్ పర్యవేక్షణ, వైద్యుల జాబితా, వేళలు, విచారణలు మరియు ఆమోదించబడిన కంటెంట్ ప్రచురణ.',
    },
    isSystemRole: true,
    mfaRequired: true,
    approvalStatusNote: {
      en: 'Proposed operational role; requires hospital management appointment before production use.',
      te: 'యాజమాన్య ధృవీకరణ అవసరమైన ప్రతిపాదిత కార్యాచరణ పాత్ర.',
    },
    permissions: [
      'staff.read',
      'roles.read',
      'appointments.read',
      'appointments.review',
      'appointments.confirm',
      'appointments.reschedule',
      'appointments.cancel',
      'appointments.check_in',
      'appointments.complete',
      'consultants.read',
      'consultants.write',
      'consultants.archive',
      'consultants.manage',
      'consultants.publish',
      'fees.approve',
      'specialities.read',
      'specialities.write',
      'specialities.publish',
      'schedules.read',
      'schedules.manage',
      'schedules.review_leave',
      'enquiries.read',
      'enquiries.assign',
      'enquiries.respond',
      'enquiries.close',
      'content.read',
      'content.create',
      'content.update',
      'content.review',
      'content.publish',
      'content.archive',
      'media.manage',
      'seo.manage',
      'facts.verify',
      'reports.read',
      'audit.read',
      'settings.read',
      'notifications.read',
      'automation.read',
      'ai_assistant.read',
      'ai.prompts.review',
      'ai.feedback.review',
      'knowledge.read',
      'knowledge.manage',
      'operations.costs.read',
      'operations.budgets.manage',
      'operations.health.read',
    ],
  },
  {
    code: 'MEDICAL_REVIEWER',
    name: {
      en: 'Authorised Medical Reviewer',
      te: 'వైద్య సమీక్ష అధికారి',
    },
    description: {
      en: 'Reviews consultant qualifications, medical registrations, and clinical claims within hospital governance authority.',
      te: 'వైద్యుల అర్హతలు, రిజిస్ట్రేషన్ మరియు వైద్య సమాచార ఖచ్చితత్వాన్ని సమీక్షిస్తారు.',
    },
    isSystemRole: true,
    mfaRequired: true,
    approvalStatusNote: {
      en: 'Restricted clinical governance authority; requires medical leadership authorisation and MFA.',
      te: 'వైద్య నాయకత్వ ఆమోదం మరియు MFA తప్పనిసరి.',
    },
    permissions: [
      'consultants.read',
      'consultants.verify',
      'specialities.read',
      'content.read',
      'medical_content.review',
      'facts.verify',
      'schedules.read',
      'knowledge.read',
      'ai.prompts.review',
      'ai.feedback.review',
    ],
  },
  {
    code: 'LEGAL_REVIEWER',
    name: {
      en: 'Authorised Legal Reviewer',
      te: 'చట్టపరమైన సమీక్ష అధికారి',
    },
    description: {
      en: 'Reviews and approves legal, privacy policy, terms, and consent wording prior to publication.',
      te: 'గోప్యతా విధానం, నిబంధనలు మరియు చట్టపరమైన పత్రాలను సమీక్షించి ఆమోదిస్తారు.',
    },
    isSystemRole: true,
    mfaRequired: true,
    approvalStatusNote: {
      en: 'Restricted legal governance role requiring formal hospital legal authority sign-off and MFA.',
      te: 'చట్టపరమైన అధికారం మరియు MFA తప్పనిసరి.',
    },
    permissions: [
      'content.read',
      'legal_content.review',
      'legal_content.publish',
      'audit.read',
    ],
  },
  {
    code: 'RECEPTIONIST',
    name: {
      en: 'Reception Desk Coordinator',
      te: 'రిసెప్షన్ కోఆర్డినేటర్',
    },
    description: {
      en: 'Handles daily OPD appointment requests, confirmations, rescheduling, arrivals, and patient enquiries.',
      te: 'రోజువారీ ఓపీడీ అపాయింట్మెంట్లు, నిర్ధారణలు, హాజరు మరియు రోగుల విచారణల నిర్వహణ.',
    },
    isSystemRole: true,
    mfaRequired: false,
    approvalStatusNote: {
      en: 'Proposed front-desk role; MFA configurable by hospital security policy.',
      te: 'ప్రతిపాదిత రిసెప్షన్ విభాగ పాత్ర.',
    },
    permissions: [
      'appointments.read',
      'appointments.create',
      'appointments.review',
      'appointments.confirm',
      'appointments.reschedule',
      'appointments.cancel',
      'appointments.check_in',
      'appointments.complete',
      'consultants.read',
      'schedules.read',
      'enquiries.read',
      'enquiries.respond',
      'enquiries.close',
    ],
  },
  {
    code: 'CONSULTANT',
    name: {
      en: 'Medical Consultant',
      te: 'వైద్య నిపుణులు',
    },
    description: {
      en: 'Accesses only assigned appointments and own approved OPD schedule. Does not automatically confer editorial medical review authority.',
      te: 'కేటాయించబడిన అపాయింట్మెంట్లు మరియు స్వంత ఓపీడీ సమయాలను మాత్రమే చూడగలరు.',
    },
    isSystemRole: true,
    mfaRequired: false,
    approvalStatusNote: {
      en: 'Strictly scoped to the verified linkedConsultantId on the staff account.',
      te: 'ధృవీకరించబడిన లింక్ చేసిన వైద్యుల ఖాతాకు మాత్రమే పరిమితం.',
    },
    permissions: [
      'appointments.read_assigned',
      'consultants.read',
      'consultants.read_own',
      'consultants.request_profile_update',
      'specialities.read',
      'schedules.read',
      'schedules.request_leave',
    ],
  },
  {
    code: 'CONTENT_MANAGER',
    name: {
      en: 'Website Content Coordinator',
      te: 'వెబ్‌సైట్ కంటెంట్ సమన్వయకర్త',
    },
    description: {
      en: 'Prepares speciality text, health library drafts, FAQs, and media metadata for formal approval.',
      te: 'వైద్య విభాగాల వివరాలు, ఆరోగ్య వ్యాసాలు మరియు ఎఫ్ఏక్యూ ముసాయిదాల తయారీ.',
    },
    isSystemRole: true,
    mfaRequired: false,
    approvalStatusNote: {
      en: 'Requires clinical or administrative sign-off before medical or legal publication.',
      te: 'వైద్య లేదా చట్టపరమైన ప్రచురణకు ముందు సంబంధిత ఆమోదం అవసరం.',
    },
    permissions: [
      'consultants.read',
      'consultants.write',
      'specialities.read',
      'specialities.write',
      'content.read',
      'content.create',
      'content.update',
      'content.review',
      'media.manage',
      'seo.manage',
      'ai_assistant.read',
      'knowledge.read',
      'ai.feedback.review',
    ],
  },
  {
    code: 'AUDITOR',
    name: {
      en: 'Security & Compliance Auditor',
      te: 'భద్రతా మరియు ఆడిట్ అధికారి',
    },
    description: {
      en: 'Read-only access to redacted operational audit logs, security events, role matrix, and reports.',
      te: 'ఆడిట్ లాగ్‌లు, భద్రతా కార్యకలాపాలు మరియు నివేదికలను మాత్రమే చూడగలరు (మార్పులు అనుమతించబడవు).',
    },
    isSystemRole: true,
    mfaRequired: true,
    approvalStatusNote: {
      en: 'Read-only oversight role with mandatory MFA enforcement.',
      te: 'MFA తప్పనిసరిగా ఉన్న రీడ్-ఓన్లీ ఆడిట్ పాత్ర.',
    },
    permissions: [
      'audit.read',
      'reports.read',
      'roles.read',
      'staff.read',
      'settings.read',
      'knowledge.read',
      'ai_assistant.read',
      'notifications.read',
      'automation.read',
      'operations.costs.read',
      'operations.health.read',
    ],
  },
];

const ROLE_LOOKUP = new Map<string, SystemRoleDefinition>(
  SYSTEM_ROLE_DEFINITIONS.map((role) => [role.code, role]),
);

const PERMISSION_LOOKUP = new Map<AdminPermissionCode, AdminPermissionDefinition>(
  ADMIN_PERMISSION_DEFINITIONS.map((perm) => [perm.code, perm]),
);

export function getSystemRoleDefinition(code: string): SystemRoleDefinition | undefined {
  return ROLE_LOOKUP.get(code.toUpperCase());
}

export function getAdminPermissionDefinition(
  code: string,
): AdminPermissionDefinition | undefined {
  return PERMISSION_LOOKUP.get(code as AdminPermissionCode);
}

export function isPrivilegedMfaRequiredRole(roleCodes: ReadonlyArray<string>): boolean {
  return roleCodes.some((code) => {
    const def = ROLE_LOOKUP.get(code.toUpperCase());
    return Boolean(def?.mfaRequired);
  });
}

export function getPermissionLabel(code: AdminPermissionCode, locale: Locale): string {
  const def = PERMISSION_LOOKUP.get(code);
  return def ? def.description[locale] : code;
}

export const PERMISSION_GROUP_LABELS: Record<AdminPermissionGroup, LocalizedText> = {
  staff_management: {
    en: 'Staff Access Management',
    te: 'సిబ్బంది యాక్సెస్ నిర్వహణ',
  },
  role_management: {
    en: 'Roles & Authority Boundaries',
    te: 'పాత్రలు మరియు అధికార పరిధులు',
  },
  appointments: {
    en: 'Appointment Operations',
    te: 'అపాయింట్మెంట్ కార్యకలాపాలు',
  },
  consultants_and_schedules: {
    en: 'Consultants & OPD Schedules',
    te: 'వైద్యులు మరియు ఓపీడీ వేళలు',
  },
  enquiries: {
    en: 'Patient Enquiries',
    te: 'రోగుల విచారణలు',
  },
  website_content: {
    en: 'Website Content Governance',
    te: 'వెబ్‌సైట్ కంటెంట్ నిర్వహణ',
  },
  clinical_and_legal_governance: {
    en: 'Clinical & Legal Sign-Off (Requires Qualification Approval)',
    te: 'వైద్య మరియు న్యాయ ఆమోదం (ప్రత్యేక అర్హత అవసరం)',
  },
  operations_and_security: {
    en: 'Operations, Audit, Settings & Automation',
    te: 'కార్యకలాపాలు, ఆడిట్, సెట్టింగ్‌లు & ఆటోమేషన్',
  },
};

export function resolveEffectivePermissionsFromRoleCodes(
  roleCodes: ReadonlyArray<string>,
): ReadonlyArray<AdminPermissionCode> {
  const granted = new Set<AdminPermissionCode>();
  for (const code of roleCodes) {
    const def = ROLE_LOOKUP.get(code.toUpperCase());
    if (def) {
      for (const perm of def.permissions) {
        granted.add(perm);
      }
    }
  }
  return Array.from(granted);
}
