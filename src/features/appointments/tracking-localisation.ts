import type { AppointmentLifecycleStatus } from '@/domain/appointments/types';
import type { BilingualPair } from '@/features/appointments/appointment-localisation';

/**
 * English and Telugu dictionary for `/appointments/status`.
 * Telugu copy represents draft patient-friendly terminology subject to formal
 * clinical and regional language review prior to production launch.
 */
export const APPOINTMENT_TRACKING_COPY = {
  seo: {
    title: {
      en: 'Track Your Appointment | Elite Hospital Tirupati',
      te: 'అపాయింట్మెంట్ స్థితిని తెలుసుకోండి | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Securely check your Elite Hospital appointment request, consultation status and available appointment management options.',
      te: 'మీ ఎలైట్ హాస్పిటల్ అపాయింట్మెంట్ అభ్యర్థన స్థితి, సంప్రదింపు వివరాలు మరియు అనుమతించబడిన మార్పు ఎంపికలను సురక్షితంగా చూడండి.',
    },
  },
  intro: {
    eyebrow: {
      en: 'MANAGE YOUR APPOINTMENT',
      te: 'మీ అపాయింట్మెంట్ నిర్వహణ',
    },
    headline: {
      en: 'Stay informed about your hospital visit.',
      te: 'మీ ఆసుపత్రి సందర్శన సమాచారాన్ని సురక్షితంగా తెలుసుకోండి.',
    },
    supportingCopy: {
      en: 'Use your appointment reference and complete secure verification to check your request, review consultation details or manage your appointment.',
      te: 'మీ అపాయింట్మెంట్ రిఫరెన్స్ నంబర్ మరియు సురక్షిత ధృవీకరణతో మీ అభ్యర్థన స్థితి, సంప్రదింపు వివరాలు చూడండి లేదా అపాయింట్మెంట్‌ను నిర్వహించండి.',
    },
    howItWorksHeading: {
      en: 'How appointment tracking works',
      te: 'అపాయింట్మెంట్ ట్రాకింగ్ ఎలా పనిచేస్తుంది',
    },
    steps: [
      {
        en: '01. Enter the appointment reference given when you submitted your request (format: EH-YYYYMMDD-XXXXXXXX).',
        te: '01. మీరు అపాయింట్మెంట్ అభ్యర్థన పంపినప్పుడు వచ్చిన రిఫరెన్స్ నంబర్‌ను నమోదు చేయండి.',
      },
      {
        en: '02. Request a one-time 6-digit verification code sent via an active approved hospital channel.',
        te: '02. ఆమోదించబడిన ఆసుపత్రి ఛానల్ ద్వారా 6 అంకెల ధృవీకరణ కోడ్‌ను పొందండి.',
      },
      {
        en: '03. Review hospital status updates, confirmed appointment timings, or submit change requests securely.',
        te: '03. ఆసుపత్రి నిర్ధారణ స్థితి, ఖరారైన సమయం లేదా మార్పు అభ్యర్థనలను సురక్షితంగా చూడండి.',
      },
    ],
  },
  labels: {
    trackAppointment: {
      en: 'Track Appointment',
      te: 'అపాయింట్మెంట్ స్థితిని తెలుసుకోండి',
    },
    appointmentReference: {
      en: 'Appointment Reference',
      te: 'అపాయింట్మెంట్ రిఫరెన్స్ నంబర్',
    },
    verifyYourAccess: {
      en: 'Verify Your Access',
      te: 'మీ యాక్సెస్ను ధృవీకరించండి',
    },
    verificationCode: {
      en: 'Verification Code',
      te: 'ధృవీకరణ కోడ్',
    },
    resendCode: {
      en: 'Resend Code',
      te: 'కోడ్ను మళ్లీ పంపండి',
    },
    cancelAppointment: {
      en: 'Cancel Appointment',
      te: 'అపాయింట్మెంట్ రద్దు చేయండి',
    },
    requestRescheduling: {
      en: 'Request Rescheduling',
      te: 'అపాయింట్మెంట్ తేదీ మార్పు కోసం అభ్యర్థించండి',
    },
    acceptProposedAppointment: {
      en: 'Accept Proposed Appointment',
      te: 'ప్రతిపాదించిన అపాయింట్మెంట్ను అంగీకరించండి',
    },
    declineProposal: {
      en: 'Decline Proposal',
      te: 'ప్రతిపాదనను తిరస్కరించండి',
    },
    contactReception: {
      en: 'Contact Reception',
      te: 'రిసెప్షన్ను సంప్రదించండి',
    },
    endSecureSession: {
      en: 'End Secure Session',
      te: 'సురక్షిత సెషన్ను ముగించండి',
    },
  },
  referenceStep: {
    heading: {
      en: 'Enter Appointment Reference',
      te: 'అపాయింట్మెంట్ రిఫరెన్స్ నంబర్‌ను నమోదు చేయండి',
    },
    hint: {
      en: 'Shown on your appointment acknowledgement screen (for example: EH-20261130-ABCD1234).',
      te: 'మీ అపాయింట్మెంట్ రసీదుపై కనిపించే నంబర్ (ఉదాహరణ: EH-20261130-ABCD1234).',
    },
    channelHeading: {
      en: 'Choose Verification Method',
      te: 'ధృవీకరణ పద్ధతిని ఎంచుకోండి',
    },
    channelNotice: {
      en: 'Verification codes are dispatched only to the registered contact linked with the appointment inside hospital records.',
      te: 'ఆసుపత్రి రికార్డులో నమోదైన సంప్రదింపు వివరాలకు మాత్రమే ధృవీకరణ కోడ్ పంపబడుతుంది.',
    },
    continueAction: {
      en: 'Request Verification Code',
      te: 'ధృవీకరణ కోడ్ పొందండి',
    },
    lostHeading: {
      en: "Can't find your appointment reference?",
      te: 'మీ అపాయింట్మెంట్ రిఫరెన్స్ నంబర్ దొరకడం లేదా?',
    },
    lostBody: {
      en: 'Check your original appointment request acknowledgement or contact Elite Hospital reception for assistance.',
      te: 'మీరు అభ్యర్థన పంపినప్పుడు వచ్చిన అపాయింట్మెంట్ రసీదును చూడండి లేదా సహాయం కోసం ఎలైట్ హాస్పిటల్ రిసెప్షన్‌ను సంప్రదించండి.',
    },
  },
  verificationStep: {
    heading: {
      en: 'Verify your appointment access.',
      te: 'మీ అపాయింట్మెంట్ యాక్సెస్‌ను ధృవీకరించండి.',
    },
    genericSentMessage: {
      en: 'If verification is available for the information provided, a code will be sent through the approved contact method.',
      te: 'మీరు ఇచ్చిన సమాచారం ప్రకారం అపాయింట్మెంట్ అందుబాటులో ఉంటే, ఆమోదించబడిన పద్ధతి ద్వారా ధృవీకరణ కోడ్ పంపబడుతుంది.',
    },
    codeHint: {
      en: 'Enter the 6-digit numeric verification code. Verification defaults expire after 5 minutes (up to 5 attempts).',
      te: '6 అంకెల కోడ్‌ను నమోదు చేయండి. సాధారణంగా కోడ్ గడువు 5 నిమిషాలు ఉంటుంది (గరిష్టంగా 5 ప్రయత్నాలు).',
    },
    verifyButton: {
      en: 'Verify & View Appointment',
      te: 'ధృవీకరించి వివరాలు చూడండి',
    },
    verifyingLabel: {
      en: 'Verifying your access...',
      te: 'మీ యాక్సెస్ ధృవీకరించబడుతోంది...',
    },
    changeReference: {
      en: 'Change Appointment Reference',
      te: 'రిఫరెన్స్ నంబర్ మార్చండి',
    },
  },
  statuses: {
    REQUESTED: {
      label: { en: 'Request Received', te: 'అభ్యర్థన అందింది' },
      headline: {
        en: 'Appointment request received.',
        te: 'అపాయింట్మెంట్ అభ్యర్థన అందింది.',
      },
    },
    UNDER_REVIEW: {
      label: { en: 'Under Review', te: 'పరిశీలనలో ఉంది' },
      headline: {
        en: 'Your request is being reviewed.',
        te: 'మీ అభ్యర్థన రిసెప్షన్ పరిశీలనలో ఉంది.',
      },
    },
    RESCHEDULE_PROPOSED: {
      label: { en: 'Alternative Proposed', te: 'ప్రత్యామ్నాయ సమయం సూచించబడింది' },
      headline: {
        en: 'An alternative consultation time has been proposed.',
        te: 'ప్రత్యామ్నాయ వైద్య సంప్రదింపు సమయం ప్రతిపాదించబడింది.',
      },
    },
    CONFIRMED: {
      label: { en: 'Appointment Confirmed', te: 'అపాయింట్మెంట్ నిర్ధారించబడింది' },
      headline: {
        en: 'Your appointment is confirmed.',
        te: 'మీ అపాయింట్మెంట్ నిర్ధారించబడింది.',
      },
    },
    CHECKED_IN: {
      label: { en: 'Checked In', te: 'హాజరు నమోదైంది' },
      headline: {
        en: 'Your arrival has been recorded.',
        te: 'ఆసుపత్రికి మీ రాక నమోదు చేయబడింది.',
      },
    },
    COMPLETED: {
      label: { en: 'Completed', te: 'పూర్తయింది' },
      headline: {
        en: 'Your consultation has been marked as completed.',
        te: 'మీ వైద్య సంప్రదింపు పూర్తయినట్లు నమోదు చేయబడింది.',
      },
    },
    CANCELLED: {
      label: { en: 'Cancelled', te: 'రద్దు చేయబడింది' },
      headline: {
        en: 'Your appointment has been cancelled.',
        te: 'మీ అపాయింట్మెంట్ రద్దు చేయబడింది.',
      },
    },
    DECLINED: {
      label: { en: 'Unable to Accommodate', te: 'నిర్ధారించలేకపోయాము' },
      headline: {
        en: 'The hospital could not confirm your appointment request.',
        te: 'మీ అపాయింట్మెంట్ అభ్యర్థనను ఆసుపత్రి నిర్ధారించలేకపోయింది.',
      },
    },
    NO_SHOW: {
      label: { en: 'Not Attended', te: 'హాజరు కాలేదు' },
      headline: {
        en: 'The appointment was marked as not attended.',
        te: 'ఈ అపాయింట్మెంట్‌కు హాజరు నమోదు కాలేదు.',
      },
    },
    EXPIRED: {
      label: { en: 'Expired', te: 'గడువు ముగిసింది' },
      headline: {
        en: 'This appointment request is no longer active.',
        te: 'ఈ అపాయింట్మెంట్ అభ్యర్థన గడువు ముగిసింది.',
      },
    },
  } satisfies Record<AppointmentLifecycleStatus, { label: BilingualPair; headline: BilingualPair }>,
  dashboard: {
    refreshButton: {
      en: 'Refresh Status',
      te: 'స్థితిని రిఫ్రెష్ చేయండి',
    },
    calendarExportButton: {
      en: 'Download Calendar Event (.ics)',
      te: 'క్యాలెండర్ ఈవెంట్ డౌన్‌లోడ్ (.ics)',
    },
    calendarExportNote: {
      en: 'Downloads a privacy-minimal neutral "Hospital Appointment" entry in Asia/Kolkata timezone. Exported events do not auto-update if reception reschedules later.',
      te: 'గోప్యతా రక్షణ కోసం "Hospital Appointment" అనే సాధారణ క్యాలెండర్ ఫైల్ మాత్రమే డౌన్‌లోడ్ అవుతుంది. ఆసుపత్రి తర్వాత సమయాన్ని మార్చితే ఇది ఆటోమేటిక్‌గా మారదు.',
    },
    preparationHeading: {
      en: 'General Visit Preparation',
      te: 'సందర్శన ముందు సాధారణ సిద్ధత',
    },
    preparationItems: [
      {
        en: 'Carry your appointment reference number for reception check-in.',
        te: 'రిసెప్షన్ వద్ద చూపించడానికి మీ అపాయింట్మెంట్ రిఫరెన్స్ నంబర్‌ను సిద్ధంగా ఉంచుకోండి.',
      },
      {
        en: 'Bring relevant previous medical records and current medication lists if available.',
        te: 'అందుబాటులో ఉంటే మునుపటి వైద్య నివేదికలు మరియు ప్రస్తుత మందుల వివరాలను తీసుకురండి.',
      },
      {
        en: 'Confirm any specific departmental preparation instructions with Elite Hospital reception before travelling.',
        te: 'ఆసుపత్రికి వచ్చే ముందు ఏవైనా ప్రత్యేక సూచనలు ఉంటే రిసెప్షన్‌లో నిర్ధారించుకోండి.',
      },
    ],
  },
  cancellation: {
    heading: {
      en: 'Request Appointment Cancellation',
      te: 'అపాయింట్మెంట్ రద్దు కోసం అభ్యర్థించండి',
    },
    notice: {
      en: 'Submitting a cancellation request does not necessarily cancel your appointment immediately. Please check the updated appointment status.',
      te: 'రద్దు అభ్యర్థన పంపిన వెంటనే మీ అపాయింట్మెంట్ రద్దు కావాలని లేదు. దయచేసి తాజా స్థితిని తనిఖీ చేయండి.',
    },
    reviewAck: {
      en: 'Your cancellation request has been received and is awaiting hospital review.',
      te: 'మీ రద్దు అభ్యర్థన అందింది మరియు ఆసుపత్రి పరిశీలనలో ఉంది.',
    },
    completedAck: {
      en: 'Your appointment has been cancelled.',
      te: 'మీ అపాయింట్మెంట్ రద్దు చేయబడింది.',
    },
    keepButton: {
      en: 'Keep Appointment',
      te: 'అపాయింట్మెంట్ కొనసాగించండి',
    },
    submitButton: {
      en: 'Submit Cancellation Request',
      te: 'రద్దు అభ్యర్థనను పంపండి',
    },
  },
  reschedule: {
    heading: {
      en: 'Request Rescheduling',
      te: 'అపాయింట్మెంట్ తేదీ మార్పు కోసం అభ్యర్థించండి',
    },
    unchangedNotice: {
      en: 'Your existing confirmed appointment remains unchanged until the hospital completes the rescheduling process.',
      te: 'ఆసుపత్రి మార్పు ప్రక్రియను పూర్తి చేసే వరకు మీ ప్రస్తుత నిర్ధారిత అపాయింట్మెంట్ మారదు.',
    },
    submitButton: {
      en: 'Submit Rescheduling Request',
      te: 'సమయ మార్పు అభ్యర్థనను పంపండి',
    },
    proposalHeading: {
      en: 'Alternative Appointment Proposal from Reception',
      te: 'రిసెప్షన్ సూచించిన ప్రత్యామ్నాయ అపాయింట్మెంట్ సమయం',
    },
  },
  session: {
    expiredMessage: {
      en: 'For your privacy, this appointment tracking session has ended. Please verify your access again.',
      te: 'మీ గోప్యత కోసం ఈ అపాయింట్మెంట్ ట్రాకింగ్ సెషన్ ముగిసింది. దయచేసి మీ యాక్సెస్‌ను మళ్లీ ధృవీకరించండి.',
    },
    reverifyButton: {
      en: 'Verify Access Again',
      te: 'మళ్లీ ధృవీకరించండి',
    },
  },
  unavailable: {
    heading: {
      en: 'Let our reception team assist you.',
      te: 'దయచేసి మా రిసెప్షన్ బృందం సహాయం పొందండి.',
    },
    body: {
      en: 'Online appointment tracking is currently unavailable. Please contact Elite Hospital with your appointment reference for assistance.',
      te: 'ఆన్‌లైన్ అపాయింట్మెంట్ ట్రాకింగ్ ప్రస్తుతం అందుబాటులో లేదు. సహాయం కోసం దయచేసి మీ రిఫరెన్స్ నంబర్‌తో ఎలైట్ హాస్పిటల్ రిసెప్షన్‌ను సంప్రదించండి.',
    },
  },
  emergency: {
    notice: {
      en: 'For a life-threatening emergency, call 112 or seek immediate emergency medical assistance. Do not wait for an appointment status update.',
      te: 'ప్రాణాపాయ అత్యవసర పరిస్థితుల్లో వెంటనే 112 కు కాల్ చేయండి లేదా అత్యవసర వైద్య సహాయం పొందండి. అపాయింట్మెంట్ స్థితి కోసం వేచి ఉండకండి.',
    },
  },
} as const;
