export const enDictionary = {
  common: {
    skipToContent: 'Skip to main content',
    hospitalName: 'Elite Hospital',
    teluguName: 'ఎలైట్ హాస్పిటల్',
    tagline: 'Caring Hands. Curing Hearts.',
    locationShort: 'Tirupati, Andhra Pradesh',
    provisionalBadge: 'Provisional — Pending Management Confirmation',
    verifiedBadge: 'Verified by Hospital Management',
    emergencyLabel: 'Urgent Assistance & 112 Info',
    emergencyShortLabel: 'Urgent Help',
    emergencyPromptHeading: 'Need urgent medical assistance?',
    emergencyCallAction: 'Call Elite Hospital',
    emergencyNationalNote:
      'If this is a medical emergency, seek immediate emergency medical assistance or call 112. 077998 10077 is Elite Hospital’s general hospital contact.',
    callHospital: 'Call Hospital',
    bookConsultation: 'Book a Consultation',
    bookAppointment: 'Book Appointment',
    getDirections: 'Get Directions',
    speakToTeam: 'Speak to Our Team',
    planYourVisit: 'Plan Your Visit',
    findDoctor: 'Find a Doctor',
    languageLabel: 'Language',
    switchToEnglish: 'English',
    switchToTelugu: 'తెలుగు',
    loadingText: 'Loading hospital information…',
    retryAction: 'Try again',
    closeModal: 'Close dialog',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    logoPendingNote: 'Official emblem pending verification',
  },
  navigation: {
    primaryNavLabel: 'Primary navigation',
    mobileNavLabel: 'Mobile navigation',
    utilityBarLabel: 'Hospital contact and location bar',
    quickActionsLabel: 'Quick patient actions',
    specialitiesHeading: 'Find the right care.',
    specialitiesSubheading:
      'Explore our medical specialities and find the department you need.',
    viewAllSpecialities: 'Explore Our Specialities',
    viewAllTreatments: 'View all listed treatments',
    treatmentsPendingNote:
      'Listed treatments require an in-person doctor consultation to confirm suitability.',
    patientGuidePendingNote:
      'Detailed visitor policies, admission checklists, and insurance panels await hospital management confirmation.',
    scheduledNoticeEyebrow: 'Scheduled Page · Upcoming Release',
    scheduledNoticeTitle: 'Online access for this section is being prepared',
    scheduledNoticeBody:
      'This section is part of the Elite Hospital platform roadmap and is not yet open as a live self-service page. For verified hospital timings, consultation bookings, or department enquiries today, please speak directly with our reception desk.',
    scheduledNoticeCallLabel: 'Call Reception',
    scheduledNoticeDirectionsLabel: 'Get Directions to Tirupati Campus',
  },
  opd: {
    heading: 'Hospital Timings',
    daysLabel: 'OPD Days',
    morningLabel: 'Morning OPD',
    eveningLabel: 'Evening OPD',
    sundayNote: 'Sunday OPD hours are subject to emergency and on-call confirmation.',
    timezoneNote: 'All timings follow Indian Standard Time (IST, Asia/Kolkata).',
    consultantDisclaimer:
      'General OPD hours are provisional; individual consultant schedules vary by speciality.',
  },
  doctors: {
    findDoctor: 'Find a Doctor',
    ourConsultants: 'OUR CONSULTANTS',
    medicalSpeciality: 'Medical Speciality',
    qualifications: 'Qualifications',
    professionalExperience: 'Professional Experience',
    languagesSpoken: 'Languages Spoken',
    consultationTimings: 'Consultation Timings',
    consultationFee: 'Consultation Fee',
    requestAppointment: 'Request an Appointment',
    contactReception: 'Contact Reception',
    availabilityInformation: 'Availability Information',
    searchResults: 'Search Results',
    noResults: 'No matching consultants found',
    clearFilters: 'Clear Filters',
    consultantProfile: 'Consultant Profile',
    generalOpdTimings: 'General OPD Timings',
  },
  treatments: {
    heroEyebrow: 'TREATMENTS AND PROCEDURES',
    heroHeadline: 'Understand your treatment options.',
    directoryTitle: 'Treatments and Procedures',
    emergencyAssistance: 'Emergency Assistance',
    healthCheckups: 'Health Checkups',
    billingGuidanceNotice:
      'Please contact the hospital for current treatment and billing information.',
    translationDraftNote:
      'Telugu treatment labels are patient-friendly draft terminology awaiting formal medical and language review.',
  },
  publicPages: {
    patientGuide: 'Patient Guide',
    insurance: 'Insurance',
    admission: 'Admission',
    contact: 'Contact',
    healthLibrary: 'Health Library',
    patientExperiences: 'Patient Experiences',
    onlineConsultation: 'Online Consultation',
    careers: 'Careers',
    faq: 'Frequently Asked Questions',
    privacyPolicy: 'Privacy Policy',
    termsAndConditions: 'Terms and Conditions',
    accessibility: 'Accessibility',
    teluguReviewDisclaimer:
      'Telugu labels across hospital guides are draft patient-friendly translations subject to professional clinical and legal language review.',
  },
  foundationNotice: {
    eyebrow: 'Platform Foundation · Phase 02 Layout',
    heading: 'Elite Signature Care — Global Navigation & Patient Access',
    summary:
      'This shell establishes the bilingual navigation architecture, emergency contact access, mobile patient quick-action bar, and signature footer for Elite Hospital, Tirupati.',
    statusNote:
      'Full public pages, live consultant directories, online appointment booking, and the bilingual assistant will open in upcoming phases once hospital management confirms provisional records.',
    receptionCta:
      'For immediate doctor consultation or OPD guidance, please call reception at 077998 10077.',
  },
  admin: {
    heading: 'Hospital Administration & Reception Boundary',
    restrictedNotice:
      'This area is strictly restricted to authorised Elite Hospital staff and is excluded from search engine indexing.',
    authRequiredTitle: 'Staff Authentication Required',
    authRequiredDescription:
      'Sign-in, role-based access enforcement, and reception scheduling tools are configured behind server-side session verification.',
  },
  assistant: {
    name: 'Elite Care Assistant',
    safetyNotice:
      'Informational guidance only. Elite Care Assistant does not diagnose conditions, prescribe medicines, or interpret medical reports.',
  },
  footer: {
    openingHeading: 'Here when you need us.',
    openingCopy:
      'For appointments, hospital information or assistance with your visit, speak to our reception team.',
    brandIntro:
      'Elite Hospital brings specialist consultations, medical treatment and patient support together in Tirupati.',
    exploreHeading: 'Explore',
    assistanceHeading: 'Patient Assistance',
    addressHeading: 'Hospital Contact',
    contactHeading: 'Reception & Emergency',
    hoursHeading: 'Consultation Timings',
    governanceHeading: 'Information Accuracy',
    governanceCopy:
      'Hospital capacity, OPD timings, and listed services are currently marked provisional until formally confirmed by Elite Hospital management. No unverified doctor profiles or medical claims are published.',
    accessibilityLabel: 'Accessibility Note (WCAG 2.2 AA Target)',
    copyrightPrefix: 'Elite Hospital, Tirupati',
  },
} as const;

export type Dictionary = typeof enDictionary;
