import type { AvailabilityEvaluationState, ConsultationSessionPreference, ConsultationTypeCode } from '@/domain/appointments/types';
import type { Locale } from '@/types/i18n';

export type BilingualPair = {
  readonly en: string;
  readonly te: string;
};

/**
 * Bilingual English & Telugu UI dictionary for the `/appointments` booking flow.
 * Draft Telugu terminology follows patient-friendly clarity guidelines and remains
 * subject to clinical & regional language review before final publication.
 */
export const APPOINTMENT_BOOKING_COPY = {
  seo: {
    title: {
      en: 'Request an Appointment | Elite Hospital Tirupati',
      te: 'అపాయింట్మెంట్ కోసం అభ్యర్థించండి | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Request a consultation at Elite Hospital, Tirupati. Choose your preferred medical speciality, consultant, date and session for hospital confirmation.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో వైద్య సంప్రదింపు కోసం అభ్యర్థించండి. మీకు నచ్చిన వైద్య విభాగం, వైద్యులు, తేదీ మరియు సమయాన్ని ఎంచుకోండి.',
    },
  },
  intro: {
    eyebrow: {
      en: 'APPOINTMENT REQUEST',
      te: 'అపాయింట్మెంట్ అభ్యర్థన',
    },
    headline: {
      en: 'Your care begins with a conversation.',
      te: 'మీ ఆరోగ్య సంరక్షణ ఒక సంభాషణతో మొదలవుతుంది.',
    },
    supportingCopy: {
      en: 'Choose a medical speciality, tell us your preferred consultation date and submit an appointment request. Our hospital team will review your request and confirm availability.',
      te: 'మీకు అవసరమైన వైద్య విభాగాన్ని మరియు మీకు అనుకూలమైన తేదీని ఎంచుకొని అపాయింట్మెంట్ కోసం అభ్యర్థించండి. మా ఆసుపత్రి బృందం మీ అభ్యర్థనను పరిశీలించి అందుబాటును నిర్ధారిస్తుంది.',
    },
    processPoints: [
      {
        en: '1. Select your department, optional consultant preference, and preferred OPD window.',
        te: '1. మీకు అవసరమైన వైద్య విభాగం, ఐచ్ఛికంగా వైద్యుల ఎంపిక మరియు ఓపీడీ సమయాన్ని ఎంచుకోండి.',
      },
      {
        en: '2. Provide minimum contact details — no symptoms, Aadhaar numbers, or medical reports required.',
        te: '2. కనీస సంప్రదింపు వివరాలను నమోదు చేయండి — ఆధార్ సంఖ్య లేదా వైద్య నివేదికలు అవసరం లేదు.',
      },
      {
        en: '3. Receive an appointment reference while hospital reception reviews and confirms availability.',
        te: '3. ఆసుపత్రి రిసెప్షన్ మీ అభ్యర్థనను సమీక్షించి నిర్ధారించే ముందు మీకు అపాయింట్మెంట్ రిఫరెన్స్ నంబర్ వస్తుంది.',
      },
    ],
    privacyNote: {
      en: 'Your contact details are held in transient session state during entry and submitted only with your explicit acknowledgement.',
      te: 'మీరు వివరాలను పంపే వరకు మీ సమాచారం సురక్షితంగా ఉంటుంది మరియు మీ సమ్మతితో మాత్రమే స్వీకరించబడుతుంది.',
    },
  },
  steps: {
    1: {
      shortTitle: {
        en: 'Choose Your Care',
        te: 'వైద్య విభాగాన్ని ఎంచుకోండి',
      },
      fullLabel: {
        en: 'Step 01 — Choose Your Care',
        te: 'దశ 01 — వైద్య విభాగాన్ని ఎంచుకోండి',
      },
    },
    2: {
      shortTitle: {
        en: 'Choose Your Visit',
        te: 'సందర్శన తేదీ & సమయం',
      },
      fullLabel: {
        en: 'Step 02 — Choose Your Visit',
        te: 'దశ 02 — మీ సందర్శన సమయాన్ని ఎంచుకోండి',
      },
    },
    3: {
      shortTitle: {
        en: 'Your Details',
        te: 'మీ వివరాలు',
      },
      fullLabel: {
        en: 'Step 03 — Your Details',
        te: 'దశ 03 — రోగి & సంప్రదింపు వివరాలు',
      },
    },
    4: {
      shortTitle: {
        en: 'Review & Submit',
        te: 'పరిశీలించి పంపండి',
      },
      fullLabel: {
        en: 'Step 04 — Review & Submit',
        te: 'దశ 04 — మీ అభ్యర్థనను పరిశీలించండి',
      },
    },
  },
  step1: {
    specialityHeading: {
      en: 'Select Medical Speciality',
      te: 'వైద్య విభాగాన్ని ఎంచుకోండి',
    },
    specialitySearchLabel: {
      en: 'Filter specialities',
      te: 'వైద్య విభాగాలను వెతకండి',
    },
    specialitySearchPlaceholder: {
      en: 'Type speciality name (e.g. Orthopaedics, General Medicine)',
      te: 'విభాగం పేరు రాయండి',
    },
    unsureHelpTitle: {
      en: 'Unsure which department to choose?',
      te: 'ఏ విభాగాన్ని ఎంచుకోవాలో తెలియదా?',
    },
    unsureHelpBody: {
      en: 'Speak to hospital reception for guidance before selecting a medical speciality.',
      te: 'వైద్య విభాగాన్ని ఎంచుకోవడంలో సహాయం కోసం రిసెప్షన్ను సంప్రదించండి.',
    },
    consultantHeading: {
      en: 'Select a Consultant (Optional)',
      te: 'వైద్యుడిని ఎంచుకోండి (ఐచ్ఛికం)',
    },
    noPreferenceTitle: {
      en: 'No specific consultant preference.',
      te: 'నిర్దిష్ట వైద్యుడి ఎంపిక లేదు.',
    },
    noPreferenceDesc: {
      en: 'Allow our hospital reception team to review your request and coordinate an available specialist.',
      te: 'మా ఆసుపత్రి రిసెప్షన్ బృందం మీ అభ్యర్థనను పరిశీలించి అందుబాటులో ఉన్న వైద్య నిపుణులతో సమన్వయం చేస్తుంది.',
    },
    emptyConsultantHeading: {
      en: 'Let our team assist with consultant selection.',
      te: 'వైద్యుడిని ఎంచుకోవడంలో మా బృందం సహాయం చేస్తుంది.',
    },
    emptyConsultantBody: {
      en: 'You can continue with your preferred medical speciality. The hospital team will review your request and assist with consultant availability.',
      te: 'మీరు ఎంచుకున్న వైద్య విభాగంతో ముందుకు వెళ్లవచ్చు. మా ఆసుపత్రి బృందం మీ అభ్యర్థనను పరిశీలించి వైద్యుల అందుబాటు గురించి తెలియజేస్తుంది.',
    },
    viewProfile: {
      en: 'View Consultant Profile',
      te: 'వైద్యుల వివరాలు చూడండి',
    },
    consultationTypeHeading: {
      en: 'Consultation Type',
      te: 'సంప్రదింపు విధానం',
    },
    consultationTypes: {
      in_person: {
        label: {
          en: 'In-person Consultation',
          te: 'ప్రత్యక్ష ఆసుపత్రి సంప్రదింపు',
        },
        description: {
          en: 'Visit Elite Hospital, Reddy and Reddy’s Colony, Tirupati in person.',
          te: 'తిరుపతి ఎలైట్ హాస్పిటల్‌కు నేరుగా వచ్చి వైద్యుడిని కలవండి.',
        },
      },
      follow_up: {
        label: {
          en: 'Follow-up Consultation',
          te: 'తదుపరి సమీక్ష సంప్రదింపు',
        },
        description: {
          en: 'Request an in-person follow-up review with the department.',
          te: 'మునుపటి సంప్రదింపుకు కొనసాగింపుగా తిరిగి సమీక్ష కోసం అభ్యర్థించండి.',
        },
      },
      online: {
        label: {
          en: 'Online Consultation Request',
          te: 'ఆన్‌లైన్ సంప్రదింపు అభ్యర్థన',
        },
        description: {
          en: 'Request reception confirmation for remote telephone or approved tele-coordination.',
          te: 'అందుబాటును బట్టి ఆన్‌లైన్/దూర సంప్రదింపు సమన్వయం కోసం రిసెప్షన్ నిర్ధారణ కోరండి.',
        },
      },
    } satisfies Record<ConsultationTypeCode, { label: BilingualPair; description: BilingualPair }>,
  },
  step2: {
    dateHeading: {
      en: 'Preferred Consultation Date',
      te: 'మీకు అనుకూలమైన తేదీ',
    },
    dateNotice: {
      en: 'All consultation dates follow Indian Standard Time (IST, Asia/Kolkata). Sunday falls outside general hospital OPD hours.',
      te: 'అన్ని తేదీలు భారత ప్రామాణిక సమయం (IST, Asia/Kolkata) ప్రకారం లెక్కించబడతాయి. ఆదివారం సాధారణ ఓపీడీ ఉండదు.',
    },
    sessionHeading: {
      en: 'Preferred Consultation Session',
      te: 'మీకు అనుకూలమైన సమయం',
    },
    generalOpdBadge: {
      en: 'General Hospital OPD Timings — Monday to Saturday (Provisional)',
      te: 'సాధారణ ఆసుపత్రి ఓపీడీ వేళలు — సోమవారం నుండి శనివారం',
    },
    sessionHelper: {
      en: 'Choose your preferred consultation session. The hospital team will confirm the actual appointment time.',
      te: 'మీకు అనుకూలమైన సమయాన్ని ఎంచుకోండి. ఆసుపత్రి బృందం అసలు సంప్రదింపు సమయాన్ని నిర్ధారిస్తుంది.',
    },
    sessions: {
      MORNING: {
        label: {
          en: 'Morning Session',
          te: 'ఉదయం సమయం',
        },
        timing: {
          en: '9:30 AM – 1:30 PM',
          te: 'ఉదయం 9:30 – మధ్యాహ్నం 1:30',
        },
      },
      EVENING: {
        label: {
          en: 'Evening Session',
          te: 'సాయంత్రం సమయం',
        },
        timing: {
          en: '4:00 PM – 7:30 PM',
          te: 'సాయంత్రం 4:00 – రాత్రి 7:30',
        },
      },
      ANY_APPROVED_SESSION: {
        label: {
          en: 'Any Approved Session',
          te: 'అందుబాటులో ఉన్న ఏ సమయమైనా',
        },
        timing: {
          en: 'Morning or Evening OPD',
          te: 'ఉదయం లేదా సాయంత్రం ఓపీడీ',
        },
      },
    } satisfies Record<ConsultationSessionPreference, { label: BilingualPair; timing: BilingualPair }>,
    availabilityHeading: {
      en: 'Schedule & Availability Check',
      te: 'షెడ్యూల్ మరియు అందుబాటు సమాచారం',
    },
    availabilityDisclaimer: {
      en: 'Checking consultation availability does not reserve or guarantee an appointment slot prior to hospital confirmation.',
      te: 'అందుబాటును తనిఖీ చేయడం వల్ల అపాయింట్మెంట్ నిర్ధారించబడదు; ఆసుపత్రి నిర్ధారణ తర్వాతే ఖరారవుతుంది.',
    },
    availabilityStates: {
      REQUESTS_DISABLED: {
        title: {
          en: 'Online appointment requests unavailable',
          te: 'ఆన్‌లైన్ అపాయింట్మెంట్ అభ్యర్థనలు ప్రస్తుతం అందుబాటులో లేవు',
        },
        body: {
          en: 'Online appointment requests are currently paused. Please call hospital reception at 077998 10077.',
          te: 'ఆన్‌లైన్ అభ్యర్థనలు ప్రస్తుతం నిలిపివేయబడ్డాయి. దయచేసి 077998 10077 లో రిసెప్షన్‌కు కాల్ చేయండి.',
        },
      },
      CONSULTANT_NOT_ELIGIBLE: {
        title: {
          en: 'Selected consultant not eligible for this combination',
          te: 'ఎంచుకున్న వైద్యులు ఈ ఎంపికకు అందుబాటులో లేరు',
        },
        body: {
          en: 'Please select "No specific consultant preference." or adjust the consultation type/speciality.',
          te: 'దయచేసి "నిర్దిష్ట వైద్యుడి ఎంపిక లేదు" ఎంచుకోండి లేదా సంప్రదింపు రకాన్ని మార్చండి.',
        },
      },
      SCHEDULE_UNKNOWN: {
        title: {
          en: 'Individual schedule unconfirmed — Reception review required',
          te: 'వ్యక్తిగత సమయం నిర్ధారించబడలేదు — రిసెప్షన్ సమీక్ష అవసరం',
        },
        body: {
          en: 'Specific consultant schedule records are not published for this selection. If permitted, reception will review your request and confirm.',
          te: 'ఈ ఎంపికకు ప్రత్యేక వైద్యుల వేళలు నమోదు కాలేదు. మా బృందం మీ అభ్యర్థనను పరిశీలించి అందుబాటును తెలియజేస్తుంది.',
        },
      },
      CONFIRMATION_REQUIRED: {
        title: {
          en: 'Hospital reception confirmation required',
          te: 'ఆసుపత్రి రిసెప్షన్ నిర్ధారణ అవసరం',
        },
        body: {
          en: 'Your preferred date and session are open for appointment request submission. Reception will confirm exact consultant availability.',
          te: 'మీరు ఎంచుకున్న తేదీ మరియు సమయం అభ్యర్థనకు అనుకూలంగా ఉంది. ఆసుపత్రి బృందం ఖచ్చితమైన సమయాన్ని నిర్ధారిస్తుంది.',
        },
      },
      APPROVED_SESSION_AVAILABLE: {
        title: {
          en: 'Approved session open for request',
          te: 'ఆమోదించబడిన సమయం అభ్యర్థనకు అందుబాటులో ఉంది',
        },
        body: {
          en: 'An approved consultation session covers this date. Submitting creates an appointment request subject to final reception confirmation.',
          te: 'ఈ తేదీలో ఆమోదించబడిన సమయం ఉంది. అభ్యర్థన పంపిన తర్వాత రిసెప్షన్ తుది నిర్ధారణ చేస్తుంది.',
        },
      },
      APPROVED_SESSION_FULL: {
        title: {
          en: 'Approved session requests full',
          te: 'ఈ సమయ విభాగం నిండిపోయింది',
        },
        body: {
          en: 'Capacity for this session has been reached. Please select another session/date or contact 077998 10077.',
          te: 'ఈ సమయానికి అభ్యర్థనల పరిమితి పూర్తయింది. దయచేసి వేరే తేదీ లేదా సమయాన్ని ఎంచుకోండి.',
        },
      },
      CONSULTANT_UNAVAILABLE: {
        title: {
          en: 'Consultant unavailable on selected date',
          te: 'ఎంచుకున్న తేదీలో వైద్యులు అందుబాటులో లేరు',
        },
        body: {
          en: 'Please choose another date, switch to "No specific consultant preference.", or call reception for assistance.',
          te: 'దయచేసి వేరే తేదీని ఎంచుకోండి లేదా "నిర్దిష్ట వైద్యుడి ఎంపిక లేదు" ఎంచుకోండి.',
        },
      },
      OPD_CLOSED: {
        title: {
          en: 'OPD closed on selected date/session',
          te: 'ఎంచుకున్న తేదీలో ఓపీడీ మూసివేయబడింది',
        },
        body: {
          en: 'Hospital OPD is closed for this date or session. Regular OPD operates Monday to Saturday excluding approved closures.',
          te: 'ఈ తేదీ లేదా సమయంలో ఆసుపత్రి ఓపీడీ సేవలు లేవు. దయచేసి సోమవారం నుండి శనివారం లోపు మరో తేదీని ఎంచుకోండి.',
        },
      },
    } satisfies Record<AvailabilityEvaluationState, { title: BilingualPair; body: BilingualPair }>,
  },
  step3: {
    heading: {
      en: 'Patient Contact Details',
      te: 'రోగి సంప్రదింపు వివరాలు',
    },
    patientNameLabel: {
      en: 'Patient Name',
      te: 'రోగి పేరు',
    },
    patientNameHint: {
      en: 'Full name in English or Telugu script (no Aadhaar or ID digits). Family members may submit on the patient’s behalf.',
      te: 'పూర్తి పేరు ఇంగ్లీష్ లేదా తెలుగులో రాయండి (ఆధార్ లేదా గుర్తింపు సంఖ్యలు రాయవద్దు).',
    },
    representedLabel: {
      en: 'I am requesting this appointment on behalf of the patient (Parent / Guardian / Family Member)',
      te: 'నేను రోగి తరపున (తల్లిదండ్రులు / సంరక్షకులు / కుటుంబ సభ్యులు) ఈ అభ్యర్థన చేస్తున్నాను',
    },
    representativeNameLabel: {
      en: 'Contact Person / Representative Name',
      te: 'సంప్రదింపు వ్యక్తి పేరు',
    },
    representativeRelationLabel: {
      en: 'Relationship to Patient',
      te: 'రోగితో సంబంధం',
    },
    phoneLabel: {
      en: 'Contact Number',
      te: 'సంప్రదింపు నంబర్',
    },
    phoneHint: {
      en: '10-digit Indian mobile/telephone number (e.g. 98480 12345 or +91 98480 12345). Multiple family members may share one number.',
      te: '10 అంకెల భారతీయ ఫోన్ నంబర్. కుటుంబ సభ్యుల ఫోన్ నంబర్ కూడా ఇవ్వవచ్చు.',
    },
    emailLabel: {
      en: 'Email Address (Optional)',
      te: 'ఇమెయిల్ చిరునామా (ఐచ్ఛికం)',
    },
    languageLabel: {
      en: 'Preferred Communication Language',
      te: 'సంప్రదింపు భాష ప్రాధాన్యత',
    },
    minimisationNotice: {
      en: 'Information minimisation: Please do NOT enter symptoms, diagnoses, medical reports, Aadhaar, PAN, residential addresses, or insurance numbers.',
      te: 'సమాచార తగ్గింపు నియమం: దయచేసి వ్యాధి లక్షణాలు, వైద్య నివేదికలు, ఆధార్, పాన్, చిరునామా లేదా బీమా సంఖ్యలను నమోదు చేయవద్దు.',
    },
    commHeading: {
      en: 'Communication Preferences',
      te: 'సమాచార మార్పిడి ప్రాధాన్యతలు',
    },
    phoneCallPrefLabel: {
      en: 'Telephone call from Elite Hospital reception (Primary coordination)',
      te: 'ఎలైట్ హాస్పిటల్ రిసెప్షన్ నుండి ఫోన్ కాల్ (ప్రధాన సమన్వయం)',
    },
    smsPrefLabel: {
      en: 'SMS appointment status notices',
      te: 'ఎస్ఎంఎస్ (SMS) ద్వారా సమాచారం',
    },
    emailPrefLabel: {
      en: 'Email confirmation & schedule notices',
      te: 'ఇమెయిల్ ద్వారా సమాచారం',
    },
    whatsappPrefLabel: {
      en: 'WhatsApp transactional appointment messages (if available)',
      te: 'వాట్సాప్ (WhatsApp) అపాయింట్మెంట్ సందేశాలు (అందుబాటులో ఉన్నప్పుడు)',
    },
    providerUnavailableNote: {
      en: 'Only telephone coordination is currently active unless additional digital messaging providers are configured.',
      te: 'ప్రస్తుతం ప్రధానంగా ఫోన్ ద్వారా రిసెప్షన్ సంప్రదింపు అందుబాటులో ఉంది.',
    },
    optionalUpdatesLabel: {
      en: 'Optional: Receive occasional hospital health-awareness announcements (never required for medical care).',
      te: 'ఐచ్ఛికం: ఆసుపత్రి ఆరోగ్య అవగాహన సమాచారాన్ని పొందడానికి అంగీకరిస్తున్నాను (వైద్య సేవలకు ఇది తప్పనిసరి కాదు).',
    },
  },
  step4: {
    heading: {
      en: 'Review Your Request',
      te: 'మీ అభ్యర్థనను పరిశీలించండి',
    },
    notice: {
      en: 'Submitting this form creates an appointment request. Your appointment is confirmed only after the hospital reviews and confirms availability.',
      te: 'ఈ ఫారమ్ పంపడం ద్వారా అపాయింట్మెంట్ అభ్యర్థన మాత్రమే నమోదవుతుంది. ఆసుపత్రి పరిశీలించి నిర్ధారించిన తర్వాతే అపాయింట్మెంట్ ఖరారవుతుంది.',
    },
    privacyCheckbox: {
      en: 'I acknowledge the privacy information and understand that the details provided will be used to process my appointment request.',
      te: 'గోప్యతా విధానాన్ని నేను గమనించాను మరియు ఇచ్చిన వివరాలు నా అపాయింట్మెంట్ అభ్యర్థన ప్రక్రియ కోసం మాత్రమే ఉపయోగించబడతాయని అర్థం చేసుకున్నాను.',
    },
    privacyLinkText: {
      en: 'Read Privacy Policy',
      te: 'గోప్యతా విధానం చదవండి',
    },
    submitLabel: {
      en: 'Submit Appointment Request',
      te: 'అపాయింట్మెంట్ అభ్యర్థనను పంపండి',
    },
    backLabel: {
      en: 'Back to Details',
      te: 'వివరాలకు తిరిగి వెళ్లండి',
    },
    submittingLabel: {
      en: 'Submitting your appointment request...',
      te: 'మీ అపాయింట్మెంట్ అభ్యర్థన పంపబడుతోంది...',
    },
    uncertainTitle: {
      en: 'Could not verify submission response',
      te: 'అభ్యర్థన స్థితిని ధృవీకరించలేకపోయాము',
    },
    uncertainMessage: {
      en: 'We could not confirm whether your request was received. Please retry safely or contact hospital reception.',
      te: 'మీ అభ్యర్థన ఆసుపత్రి సర్వర్‌కు చేరిందో లేదో నిర్ధారించలేకపోయాము. దయచేసి మళ్లీ సురక్షితంగా ప్రయత్నించండి లేదా రిసెప్షన్‌కు కాల్ చేయండి.',
    },
    retrySafeButton: {
      en: 'Retry Submission Safely',
      te: 'మళ్లీ సురక్షితంగా పంపండి',
    },
  },
  acknowledgement: {
    headline: {
      en: 'Your appointment request has been received.',
      te: 'మీ అపాయింట్మెంట్ అభ్యర్థన అందింది.',
    },
    statusLabel: {
      en: 'Awaiting Hospital Confirmation',
      te: 'ఆసుపత్రి నిర్ధారణ కోసం వేచి ఉంది',
    },
    supportingCopy: {
      en: 'The Elite Hospital team will review your request and confirm consultation availability. Your preferred date and session are not yet a confirmed appointment.',
      te: 'మీ అపాయింట్మెంట్ అభ్యర్థన అందింది. ఎలైట్ హాస్పిటల్ సిబ్బంది మీ అభ్యర్థనను పరిశీలించి, వైద్య సంప్రదింపు అందుబాటును నిర్ధారిస్తారు. మీరు ఎంచుకున్న తేదీ మరియు సమయం ఇంకా ఖరారు కాలేదు.',
    },
    referenceLabel: {
      en: 'Appointment Reference',
      te: 'అపాయింట్మెంట్ రిఫరెన్స్ నంబర్',
    },
    copyReference: {
      en: 'Copy Appointment Reference',
      te: 'రిఫరెన్స్ నంబర్ కాపీ చేయండి',
    },
    copiedReference: {
      en: 'Reference Copied',
      te: 'నంబర్ కాపీ చేయబడింది',
    },
    checkStatus: {
      en: 'Check Appointment Status',
      te: 'అపాయింట్మెంట్ స్థితిని తనిఖీ చేయండి',
    },
    trackingUnavailableNotice: {
      en: 'Online self-service status tracking will open soon. Until then, keep your appointment reference ready when speaking with hospital reception at 077998 10077.',
      te: 'ఆన్‌లైన్ స్థితి తనిఖీ సేవ త్వరలో ప్రారంభమవుతుంది. ఈలోగా 077998 10077 లో రిసెప్షన్‌తో మాట్లాడేటప్పుడు మీ రిఫరెన్స్ నంబర్‌ను సిద్ధంగా ఉంచుకోండి.',
    },
    newRequest: {
      en: 'Submit Another Request',
      te: 'మరొక అభ్యర్థన పంపండి',
    },
  },
  unavailable: {
    heading: {
      en: 'Please contact our reception team.',
      te: 'దయచేసి మా రిసెప్షన్ బృందాన్ని సంప్రదించండి.',
    },
    body: {
      en: 'Online appointment requests are currently unavailable. You can contact Elite Hospital for consultation information and appointment assistance.',
      te: 'ఆన్‌లైన్ అపాయింట్మెంట్ అభ్యర్థనలు ప్రస్తుతం అందుబాటులో లేవు. సంప్రదింపు సమాచారం మరియు సహాయం కోసం ఎలైట్ హాస్పిటల్ రిసెప్షన్‌కు కాల్ చేయండి.',
    },
    legalMissingNote: {
      en: 'Online booking awaits approved hospital privacy policy & operational activation. Direct reception telephone support remains available.',
      te: 'ఆన్‌లైన్ బుకింగ్ ఆసుపత్రి గోప్యతా విధాన తుది ఆమోదం కోసం వేచి ఉంది. రిసెప్షన్ ఫోన్ సహాయం అందుబాటులో ఉంది.',
    },
  },
  emergency: {
    notice: {
      en: 'For a life-threatening emergency, call 112 or seek immediate emergency medical assistance. Do not wait for an online appointment response.',
      te: 'ప్రాణాపాయ అత్యవసర పరిస్థితుల్లో వెంటనే 112 కు కాల్ చేయండి లేదా తక్షణ అత్యవసర వైద్య సహాయం పొందండి. ఆన్‌లైన్ అపాయింట్మెంట్ ప్రతిస్పందన కోసం వేచి ఉండకండి.',
    },
  },
  reception: {
    heading: {
      en: 'Contact Reception',
      te: 'రిసెప్షన్ను సంప్రదించండి',
    },
    assistanceCopy: {
      en: 'Prefer booking by telephone or unsure about department timings? Call Elite Hospital reception directly.',
      te: 'ఫోన్ ద్వారా సహాయం లేదా విభాగ సమయాల గురించి తెలుసుకోవడానికి నేరుగా ఎలైట్ హాస్పిటల్ రిసెప్షన్‌కు కాల్ చేయండి.',
    },
  },
} as const;

export function pickAppointmentCopy(pair: BilingualPair, locale: Locale): string {
  return pair[locale];
}
