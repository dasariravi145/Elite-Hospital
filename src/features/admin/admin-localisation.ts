import type { StaffAccountStatus } from '@/domain/admin/types';
import type { LocalizedText } from '@/types/i18n';

/**
 * Bilingual English & Telugu administrative interface strings.
 * Note: Telugu translations are draft copy pending formal hospital editorial review.
 */
export const ADMIN_UI_COPY = {
  brand: {
    workspaceName: {
      en: 'Elite Operations Workspace',
      te: 'ఎలైట్ ఆసుపత్రి నిర్వహణ స్థలం',
    },
    hospitalLocation: {
      en: 'Elite Hospital · Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ · తిరుపతి',
    },
    signOut: { en: 'Sign Out', te: 'లాగ్ అవుట్' },
    signingOut: { en: 'Signing Out…', te: 'లాగ్ అవుట్ అవుతోంది…' },
    returnPublicSite: { en: 'Return to Public Website', te: 'పబ్లిక్ వెబ్‌సైట్‌కు వెళ్లండి' },
    draftTranslationNotice: {
      en: 'Telugu administrative terminology is draft copy awaiting formal editorial sign-off.',
      te: 'తెలుగు పరిపాలన పదాలు ఆసుపత్రి తుది సమీక్షకు లోబడి ఉన్న ముసాయిదా అనువాదాలు మాత్రమే.',
    },
  },
  login: {
    title: { en: 'Elite Hospital Staff Portal', te: 'ఎలైట్ హాస్పిటల్ సిబ్బంది పోర్టల్' },
    subtitle: {
      en: 'Secure access for authorised hospital personnel.',
      te: 'అధీకృత ఆసుపత్రి సిబ్బందికి మాత్రమే సురక్షిత ప్రవేశం.',
    },
    identifierLabel: {
      en: 'Staff Work Email or Login Identifier',
      te: 'సిబ్బంది పని ఇమెయిల్ లేదా లాగిన్ సూచిక',
    },
    passwordLabel: { en: 'Password / Passphrase', te: 'పాస్‌వర్డ్' },
    signInAction: { en: 'Sign In to Workspace', te: 'పోర్టల్‌లోకి లాగిన్ అవ్వండి' },
    showPassword: { en: 'Show', te: 'చూపించు' },
    hidePassword: { en: 'Hide', te: 'దాచు' },
    authorizedUseNotice: {
      en: 'Access is restricted to authorised Elite Hospital staff. All authentication and administrative actions are logged under hospital governance policies.',
      te: 'అధీకృత ఎలైట్ హాస్పిటల్ సిబ్బందికి మాత్రమే ప్రవేశం. అన్ని లాగిన్ చర్యలు భద్రతా నిబంధనల ప్రకారం నమోదు చేయబడతాయి.',
    },
    recoveryLink: {
      en: 'Need account recovery help?',
      te: 'ఖాతా పునరుద్ధరణ సహాయం కావాలా?',
    },
    mfaHeading: {
      en: 'Multi-Factor Verification Required',
      te: 'మల్టీ-ఫ్యాక్టర్ ధృవీకరణ అవసరం',
    },
    mfaPrompt: {
      en: 'Enter the 6-digit verification code from your authenticator app or submit an emergency recovery code.',
      te: 'మీ అథెంటికేటర్ యాప్‌లోని 6 అంకెల కోడ్ లేదా రికవరీ కోడ్‌ను నమోదు చేయండి.',
    },
    mfaEnrolHeading: {
      en: 'Complete Mandatory MFA Setup',
      te: 'తప్పనిసరి MFA సెటప్ పూర్తి చేయండి',
    },
    mfaEnrolPrompt: {
      en: 'Your assigned hospital role requires multi-factor authentication. Set up an authenticator application below before entering the workspace.',
      te: 'మీ పాత్రకు అథెంటికేటర్ యాప్ MFA తప్పనిసరి. దయచేసి క్రింది సెటప్ పూర్తి చేయండి.',
    },
  },
  dashboard: {
    heading: { en: 'Hospital Operations', te: 'ఆసుపత్రి కార్యకలాపాలు' },
    subtitle: {
      en: 'Authorised real-time operational overview aligned to Indian Standard Time (Asia/Kolkata).',
      te: 'భారత ప్రామాణిక సమయం (Asia/Kolkata) ప్రకారం ఆసుపత్రి కార్యకలాపాల సారాంశం.',
    },
    metrics: {
      awaitingReview: {
        en: 'Appointment Requests Awaiting Review',
        te: 'సమీక్ష కోసం వేచి ఉన్న అభ్యర్థనలు',
      },
      confirmedToday: {
        en: 'Confirmed Appointments Today (IST)',
        te: 'నేడు నిర్ధారిత అపాయింట్మెంట్లు',
      },
      pendingReschedules: {
        en: 'Pending Rescheduling Requests',
        te: 'పెండింగ్ సమయ మార్పు అభ్యర్థనలు',
      },
      pendingCancellations: {
        en: 'Pending Cancellation Requests',
        te: 'పెండింగ్ రద్దు అభ్యర్థనలు',
      },
      openEnquiries: { en: 'Open Patient Enquiries', te: 'తెరిచి ఉన్న రోగుల విచారణలు' },
      verifiedConsultants: {
        en: 'Approved Active Consultants',
        te: 'ఆమోదించబడిన సక్రియ వైద్యులు',
      },
    },
    availabilityStates: {
      permission_restricted: {
        en: 'Restricted for your role',
        te: 'మీ పాత్రకు పరిమితం చేయబడింది',
      },
      unavailable: {
        en: 'Data unavailable — check database connection',
        te: 'డేటా అందుబాటులో లేదు',
      },
      module_not_operational: {
        en: 'Module not active',
        te: 'మాడ్యూల్ ఇంకా ప్రారంభించబడలేదు',
      },
    },
  },
  staffStatusLabels: {
    INVITED: { en: 'Invited', te: 'ఆహ్వానించబడిన' },
    ACTIVE: { en: 'Active', te: 'సక్రియ' },
    SUSPENDED: { en: 'Suspended', te: 'తాత్కాలిక నిలిపివేత' },
    DISABLED: { en: 'Disabled', te: 'డిసేబుల్ చేయబడింది' },
    ARCHIVED: { en: 'Archived', te: 'ఆర్కైవ్ చేయబడింది' },
  } as Record<StaffAccountStatus, LocalizedText>,
  accessDenied: {
    heading: {
      en: "You don't have access to this section.",
      te: 'మీకు ఈ విభాగంలో ప్రవేశ అనుమతి లేదు.',
    },
    explanation: {
      en: 'Your active staff role does not include permission for this administrative workspace. If you need operational access, ask an authorised Super Administrator to review your role assignment.',
      te: 'మీ ప్రస్తుత సిబ్బంది పాత్రకు ఈ విభాగాన్ని చూసే అనుమతి లేదు. అవసరమైతే దయచేసి సూపర్ అడ్మినిస్ట్రేటర్‌ను సంప్రదించండి.',
    },
    returnDashboard: { en: 'Return to Dashboard', te: 'డాష్‌బోర్డ్‌కు వెళ్లండి' },
  },
  sessionExpired: {
    heading: {
      en: 'Your secure session has ended',
      te: 'మీ సురక్షిత సెషన్ ముగిసింది',
    },
    message: {
      en: 'For hospital data privacy, inactive or expired administrative sessions are automatically closed. Please sign in again to continue.',
      te: 'ఆసుపత్రి డేటా భద్రత కోసం కాలపరిమితి ముగిసిన సెషన్లు మూసివేయబడతాయి. కొనసాగడానికి మళ్లీ లాగిన్ అవ్వండి.',
    },
    signInAgain: { en: 'Sign In Again', te: 'మళ్లీ లాగిన్ అవ్వండి' },
  },
  appointmentsOps: {
    pageTitle: {
      en: 'Appointment Operations Directory',
      te: 'అపాయింట్మెంట్ కార్యకలాపాల జాబితా',
    },
    pageSubtitle: {
      en: 'Review requests, confirm OPD schedules, manage walk-ins, and coordinate patient flow across Elite Hospital.',
      te: 'అపాయింట్మెంట్ అభ్యర్థనల సమీక్ష, ఓపీడీ సమయ నిర్ధారణ, మరియు రోగుల సమన్వయ కేంద్రం.',
    },
    newBookingTitle: {
      en: 'Record Assisted Appointment Request',
      te: 'సహాయక అపాయింట్మెంట్ నమోదు',
    },
    newBookingSubtitle: {
      en: 'Register walk-in, telephone, or reception-assisted consultation requests under hospital privacy notice governance.',
      te: 'రిసెప్షన్, టెలిఫోన్ లేదా నేరుగా వచ్చిన రోగుల అపాయింట్మెంట్ అభ్యర్థనను నమోదు చేయండి.',
    },
    requestsQueueTitle: {
      en: 'Unreviewed Appointment Requests',
      te: 'సమీక్షించాల్సిన కొత్త అభ్యర్థనలు',
    },
    changeRequestsTitle: {
      en: 'Patient Reschedule & Cancellation Requests',
      te: 'రోగుల సమయ మార్పు మరియు రద్దు అభ్యర్థనలు',
    },
    calendarTitle: {
      en: 'OPD Consultation Calendar (IST)',
      te: 'ఓపీడీ సంప్రదింపు క్యాలెండర్ (IST)',
    },
    queueTitle: {
      en: 'Today Check-In & Consultation Queue',
      te: 'నేటి చెక్-ఇన్ మరియు క్యూ నిర్వహణ',
    },
    enquiriesTitle: {
      en: 'Patient Enquiries Workspace',
      te: 'రోగుల విచారణల నిర్వహణ',
    },
    reportsTitle: {
      en: 'Appointment & Operations Reports',
      te: 'అపాయింట్మెంట్ మరియు కార్యాచరణ నివేదికలు',
    },
    actions: {
      moveToReview: { en: 'Move to Under Review', te: 'సమీక్ష దశకు మార్చండి' },
      confirmSlot: { en: 'Confirm Consultant & Time', te: 'వైద్యుడు & సమయాన్ని నిర్ధారించండి' },
      proposeReschedule: { en: 'Propose Reschedule', te: 'సమయ మార్పును ప్రతిపాదించండి' },
      withdrawProposal: { en: 'Withdraw Pending Proposal', te: 'ప్రతిపాదనను ఉపసంహరించండి' },
      checkIn: { en: 'Check In Patient', te: 'రోగి చెక్-ఇన్ చేయండి' },
      completeConsultation: { en: 'Mark Completed', te: 'పూర్తయినట్లు గుర్తించండి' },
      markNoShow: { en: 'Mark No-Show', te: 'రానిదిగా (No-Show) గుర్తించండి' },
      cancelBooking: { en: 'Cancel Appointment', te: 'అపాయింట్మెంట్ రద్దు చేయండి' },
      declineRequest: { en: 'Decline Request', te: 'అభ్యర్థనను తిరస్కరించండి' },
      addNote: { en: 'Add Operational Note', te: 'అంతర్గత గమనిక చేర్చండి' },
    },
    warnings: {
      nonClinicalNotesOnly: {
        en: 'Operational reception notes only — never record clinical symptoms, diagnoses, prescriptions, or Aadhaar/PAN numbers.',
        te: 'రిసెప్షన్ సమన్వయ గమనికలు మాత్రమే — వైద్య లక్షణాలు, రోగ నిర్ధారణలు లేదా ఆధార్/పాన్ వివరాలు నమోదు చేయవద్దు.',
      },
      maskedContactDirectory: {
        en: 'Full contact phone numbers are concealed in directory views and visible only on authorised detail screens.',
        te: 'గోప్యత కోసం జాబితాలో ఫోన్ నంబర్లు పాక్షికంగా దాచబడ్డాయి.',
      },
    },
  },
  consultantGovernance: {
    directoryTitle: { en: 'Consultant Management', te: 'వైద్య నిపుణుల నిర్వహణ' },
    directorySubtitle: {
      en: 'Manage verified doctor identities, qualifications, registrations, schedules, and controlled public website publication.',
      te: 'ధృవీకరించబడిన వైద్యుల ప్రొఫైళ్లు, అర్హతలు, రిజిస్ట్రేషన్ మరియు ఓపీడీ వేళల నిర్వహణ.',
    },
    specialitiesTitle: { en: 'Medical Specialities', te: 'వైద్య విభాగాలు' },
    qualifications: { en: 'Professional Qualifications', te: 'వైద్య అర్హతలు' },
    verificationStatus: { en: 'Verification Status', te: 'ధృవీకరణ స్థితి' },
    publishProfile: { en: 'Publish Profile', te: 'ప్రొఫైల్ ప్రచురించండి' },
    unpublishProfile: { en: 'Unpublish Profile', te: 'ప్రచురణ ఉపసంహరించండి' },
    consultationSchedule: { en: 'Consultation Schedule', te: 'ఓపీడీ సంప్రదింపు వేళలు' },
    opdTimings: { en: 'OPD Timings (IST)', te: 'ఓపీడీ వేళలు (IST)' },
    consultationCapacity: { en: 'Consultation Capacity', te: 'సంప్రదింపు సామర్థ్యం' },
    leaveRequest: { en: 'Leave Request', te: 'సెలవు అభ్యర్థన' },
    approveLeave: { en: 'Approve Leave', te: 'సెలవు ఆమోదించండి' },
    scheduleException: { en: 'Schedule Exception', te: 'సమయ మినహాయింపు' },
    hospitalClosure: { en: 'Hospital Closure', te: 'ఆసుపత్రి సెలవు / మూసివేత' },
    schedulingConflict: { en: 'Scheduling Conflict', te: 'షెడ్యూల్ వైరుధ్యం' },
    appointmentEligibility: { en: 'Appointment Eligibility', te: 'అపాయింట్మెంట్ అర్హత' },
    draftCopyDisclaimer: {
      en: 'Draft bilingual translations require editorial and authorised clinical review before public publication.',
      te: 'ముసాయిదా అనువాదాలకు తుది సంపాదకీయ మరియు వైద్య సమీక్ష ఆమోదం అవసరం.',
    },
    consultantsHeading: { en: 'Consultant Profiles', te: 'వైద్య నిపుణుల ప్రొఫైళ్లు' },
    specialitiesHeading: { en: 'Medical Specialities', te: 'వైద్య విభాగాలు' },
    schedulesHeading: { en: 'OPD Timetables', te: 'ఓపీడీ వేళల పట్టిక' },
    newConsultant: { en: 'Add Consultant', te: 'కొత్త వైద్యుడిని చేర్చండి' },
    labels: {
      verificationState: { en: 'Verification', te: 'ధృవీకరణ' },
      publicationStatus: { en: 'Publication', te: 'ప్రచురణ' },
      operationalStatus: { en: 'Operational Status', te: 'కార్యాచరణ స్థితి' },
      schedulingMode: { en: 'Scheduling Mode', te: 'షెడ్యూల్ విధానం' },
      draftIsolationNotice: {
        en: 'Draft consultant edits stay private until verified and published.',
        te: 'ధృవీకరణ మరియు ప్రచురణ ఆమోదం వరకు మార్పులు పబ్లిక్‌లో కనిపించవు.',
      },
      portraitStorageNotice: {
        en: 'Consultant portraits require signed consent and approved media publication.',
        te: 'వైద్యుల చిత్రాలకు అనుమతి పత్రం మరియు మీడియా ఆమోదం తప్పనిసరి.',
      },
    },
    states: {
      noConsultants: {
        en: 'No consultant records match the selected filters.',
        te: 'ఎంచుకున్న ఫిల్టర్లకు సరిపోయే వైద్యుల రికార్డులు లేవు.',
      },
    },
    actions: {
      addScheduleRule: { en: 'Add Schedule Rule', te: 'షెడ్యూల్ నియమం చేర్చండి' },
      approveClinicalContent: {
        en: 'Approve Clinical Content',
        te: 'వైద్య సమాచారాన్ని ఆమోదించండి',
      },
      approveLeave: { en: 'Approve Leave', te: 'సెలవు ఆమోదించండి' },
      archive: { en: 'Archive', te: 'ఆర్కైవ్ చేయండి' },
      publish: { en: 'Publish', te: 'ప్రచురించండి' },
      requestLeave: { en: 'Request Leave', te: 'సెలవు అభ్యర్థించండి' },
      saveDraft: { en: 'Save Draft', te: 'ముసాయిదా సేవ్ చేయండి' },
      submitForReview: { en: 'Submit for Review', te: 'సమీక్షకు పంపండి' },
      unpublish: { en: 'Unpublish', te: 'ప్రచురణ నిలిపివేయండి' },
      verifyRegistration: {
        en: 'Verify Registration',
        te: 'రిజిస్ట్రేషన్ ధృవీకరించండి',
      },
    },
  },
  cmsGovernance: {
    overviewHeading: {
      en: 'Website & Content Governance CMS',
      te: 'వెబ్‌సైట్ & కంటెంట్ నిర్వహణ వ్యవస్థ (CMS)',
    },
    overviewSubtitle: {
      en: 'Manage approved public hospital information, clinical health guides, verified facts, media consent, and legal policy versions without redeployment.',
      te: 'ఆసుపత్రి పబ్లిక్ సమాచారం, వైద్య వ్యాసాలు, మీడియా సమ్మతి మరియు చట్టపరమైన పత్రాల వెర్షన్లను సురక్షితంగా నిర్వహించండి.',
    },
    provisionalFactNotice: {
      en: 'Unverified hospital facts remain marked provisional until explicitly verified by an authorised Hospital Administrator or Medical Reviewer.',
      te: 'ధృవీకరించబడని ఆసుపత్రి వివరాలు అధికారిక ఆమోదం వరకు తాత్కాలికంగానే ఉంటాయి.',
    },
    clinicalReviewGate: {
      en: 'Independent clinical sign-off is mandatory before medical articles, treatment descriptions, or clinical FAQs become public.',
      te: 'ఆరోగ్య వ్యాసాలు మరియు చికిత్స వివరాలు ప్రచురించబడే ముందు స్వతంత్ర వైద్య సమీక్ష తప్పనిసరి.',
    },
    storageUnavailableBanner: {
      en: 'Cloudflare R2 media storage credentials are not provisioned in this environment; media metadata and registry bindings operate in offline storage-unavailable mode.',
      te: 'ఈ వాతావరణంలో Cloudflare R2 నిల్వ ఆధారాలు కాన్ఫిగర్ చేయబడలేదు; మీడియా మెటాడేటా మాత్రమే అందుబాటులో ఉంది.',
    },
    legalImmutableNotice: {
      en: 'Published legal policy versions are immutable so existing patient privacy acknowledgements retain permanent version integrity.',
      te: 'ప్రచురించబడిన చట్టపరమైన పత్రాల వెర్షన్లు మార్చలేనివి; కొత్త మార్పుల కోసం కొత్త వెర్షన్‌ను సృష్టించండి.',
    },
  },
  aiAndAutomation: {
    aiControlTitle: {
      en: 'AI & Knowledge Control Centre',
      te: 'ఏఐ & విజ్ఞాన నిర్వహణ కేంద్రం',
    },
    knowledgeManagementTitle: {
      en: 'Hospital Knowledge Base & RAG Sync',
      te: 'ఆసుపత్రి విజ్ఞాన ఆధారం & RAG సమకాలీకరణ',
    },
    automationMonitoringTitle: {
      en: 'n8n Workflow & Automation Monitoring',
      te: 'n8n ఆటోమేషన్ & పర్యవేక్షణ',
    },
    communicationsTitle: {
      en: 'Patient Communication & Templates',
      te: 'రోగుల సందేశాలు & టెంప్లేట్ నిర్వహణ',
    },
    finopsTitle: {
      en: 'Operational Cost & Budget Controls (INR)',
      te: 'ఖర్చు మరియు బడ్జెట్ నియంత్రణ (INR)',
    },
    systemHealthTitle: {
      en: 'System Health & Diagnostics',
      te: 'సిస్టమ్ ఆరోగ్యం & పనితీరు తనిఖీ',
    },
    auditHistoryTitle: {
      en: 'Immutable Staff Audit History',
      te: 'మార్చలేని సిబ్బంది ఆడిట్ చరిత్ర',
    },
    staffAdminTitle: {
      en: 'Staff Accounts & Role Permissions',
      te: 'సిబ్బంది ఖాతాలు & పాత్రల అనుమతులు',
    },
  },
} as const;
