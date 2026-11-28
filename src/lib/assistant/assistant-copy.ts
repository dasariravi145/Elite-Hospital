import type { ChatCapabilityState, FeedbackRatingCategory } from '@/domain/assistant/types';
import type { Locale } from '@/types/i18n';

export interface AssistantUiLocaleCopy {
  readonly launcherLabel: string;
  readonly launcherCompactLabel: string;
  readonly welcomeTitle: string;
  readonly welcomeMessage: string;
  readonly welcomeDismiss: string;
  readonly welcomeOpenAction: string;
  readonly headerAiBadge: string;
  readonly headerMinimize: string;
  readonly headerClose: string;
  readonly headerNewChat: string;
  readonly headerPrivacyLink: string;
  readonly languageToggleLabel: string;
  readonly composerLabel: string;
  readonly composerPlaceholder: string;
  readonly composerSend: string;
  readonly composerCancel: string;
  readonly composerEnterHint: string;
  readonly privacyReminder: string;
  readonly loadingStatus: string;
  readonly quickActionsHeading: string;
  readonly showMoreQuickActions: string;
  readonly showFewerQuickActions: string;
  readonly sourcesHeading: string;
  readonly sourcesCaveat: string;
  readonly humanAssistanceHeading: string;
  readonly humanAssistanceNote: string;
  readonly emergencyHeading: string;
  readonly emergencySubnote: string;
  readonly medicalBoundaryHeading: string;
  readonly unavailableHeading: string;
  readonly provisionalDataLabel: string;
  readonly callReceptionLabel: string;
  readonly contactPageLabel: string;
  readonly directionsLabel: string;
  readonly viewProfileLabel: string;
  readonly requestAppointmentLabel: string;
  readonly retrySendLabel: string;
  readonly feedbackPrompt: string;
  readonly feedbackSubmitted: string;
  readonly feedbackOptions: ReadonlyArray<{
    readonly category: FeedbackRatingCategory;
    readonly label: string;
  }>;
  readonly validationEmpty: string;
  readonly validationTooLong: string;
  readonly genericErrorText: string;
  readonly capabilityMessages: Record<ChatCapabilityState, string>;
}

export const ASSISTANT_UI_COPY: Record<Locale, AssistantUiLocaleCopy> = {
  en: {
    launcherLabel: 'Open Elite Care Assistant',
    launcherCompactLabel: 'Care Assistant',
    welcomeTitle: 'Elite Care Assistant',
    welcomeMessage:
      "Welcome to Elite Hospital. I'm your digital care assistant. How can I help you today?",
    welcomeDismiss: 'Dismiss introduction',
    welcomeOpenAction: 'Ask a question',
    headerAiBadge: 'AI Hospital Guide',
    headerMinimize: 'Minimise assistant',
    headerClose: 'Close assistant',
    headerNewChat: 'New chat',
    headerPrivacyLink: 'Privacy notice',
    languageToggleLabel: 'Assistant language',
    composerLabel: 'Type your hospital question',
    composerPlaceholder: 'Ask about specialities, timings, location, or appointments…',
    composerSend: 'Send message',
    composerCancel: 'Stop',
    composerEnterHint: 'Enter to send · Shift+Enter for new line',
    privacyReminder:
      'Privacy reminder: Please do not share OTPs, phone numbers, Aadhaar, passwords, or medical reports in chat.',
    loadingStatus: 'Finding relevant hospital information...',
    quickActionsHeading: 'Quick hospital navigation',
    showMoreQuickActions: 'More topics',
    showFewerQuickActions: 'Fewer topics',
    sourcesHeading: 'Verified & public sources referenced',
    sourcesCaveat: 'References indicate hospital pages consulted; confirm clinical or billing specifics with reception.',
    humanAssistanceHeading: 'Hospital Reception Assistance',
    humanAssistanceNote:
      'I am an AI guide and cannot connect a live human agent here. You can call our reception desk or send an enquiry directly:',
    emergencyHeading: 'Urgent Medical Assistance — Call 112',
    emergencySubnote:
      'Do not use online booking for emergencies. Dedicated 24-hour emergency services are not verified online.',
    medicalBoundaryHeading: 'Medical Guidance Boundary',
    unavailableHeading: 'Verification Needed',
    provisionalDataLabel: 'Provisional directory info — confirm with reception',
    callReceptionLabel: 'Call Reception',
    contactPageLabel: 'Contact & Enquiry Form',
    directionsLabel: 'Directions to Tirupati Campus',
    viewProfileLabel: 'View Profile',
    requestAppointmentLabel: 'Request Appointment',
    retrySendLabel: 'Retry request',
    feedbackPrompt: 'Was this helpful?',
    feedbackSubmitted: 'Thank you for your feedback.',
    feedbackOptions: [
      { category: 'HELPFUL', label: 'Helpful' },
      { category: 'NOT_HELPFUL', label: 'Not helpful' },
      { category: 'INCORRECT_INFORMATION', label: 'Incorrect information' },
      { category: 'LANGUAGE_ISSUE', label: 'Language issue' },
    ],
    validationEmpty: 'Please enter a short hospital question first.',
    validationTooLong: 'Your message exceeds the allowed character limit.',
    genericErrorText:
      'We could not complete your request right now. You can use the quick links above or call Elite Hospital reception at 077998 10077.',
    capabilityMessages: {
      CHAT_AVAILABLE: 'AI information guide active (verified hospital records)',
      DETERMINISTIC_ONLY:
        'Guided mode active: verified hospital facts, FAQs, and appointment navigation available.',
      AI_TEMPORARILY_UNAVAILABLE:
        'Conversational synthesis is temporarily paused. Quick navigation, hospital facts, and reception contacts remain available.',
      KNOWLEDGE_UNAVAILABLE:
        'Hospital knowledge search is temporarily limited. Please call 077998 10077 for confirmed details.',
      BUDGET_LIMIT_REACHED:
        'Daily AI limit reached. Verified hospital facts, navigation links, and reception phone support remain active.',
      CHAT_DISABLED:
        'Assistant chat is currently disabled. Please call Elite Hospital reception at 077998 10077.',
    },
  },
  te: {
    launcherLabel: 'ఎలైట్ కేర్ అసిస్టెంట్‌ను తెరవండి',
    launcherCompactLabel: 'కేర్ అసిస్టెంట్',
    welcomeTitle: 'ఎలైట్ కేర్ అసిస్టెంట్',
    welcomeMessage:
      'ఎలైట్ హాస్పిటల్కు స్వాగతం. మీకు అవసరమైన హాస్పిటల్ సమాచారం అందించడానికి నేను సిద్ధంగా ఉన్నాను. మీకు ఎలా సహాయం చేయగలను?',
    welcomeDismiss: 'పరిచయాన్ని మూసివేయండి',
    welcomeOpenAction: 'ప్రశ్న అడగండి',
    headerAiBadge: 'AI సమాచార సహాయకుడు',
    headerMinimize: 'తగ్గించండి',
    headerClose: 'మూసివేయండి',
    headerNewChat: 'కొత్త సంభాషణ',
    headerPrivacyLink: 'గోప్యతా విధానం',
    languageToggleLabel: 'సహాయకుని భాష',
    composerLabel: 'మీ ఆసుపత్రి సందేహాన్ని టైప్ చేయండి',
    composerPlaceholder: 'వైద్య విభాగాలు, ఓపీడీ వేళలు, చిరునామా లేదా అపాయింట్‌మెంట్ గురించి అడగండి…',
    composerSend: 'పంపండి',
    composerCancel: 'ఆపండి',
    composerEnterHint: 'పంపడానికి Enter · కొత్త లైన్ కోసం Shift+Enter',
    privacyReminder:
      'గోప్యతా సూచన: దయచేసి చాట్‌లో ఓటీపీలు, ఫోన్ నంబర్లు, ఆధార్ లేదా వైద్య నివేదికలను పంచుకోకండి.',
    loadingStatus: 'సంబంధిత ఆసుపత్రి సమాచారాన్ని శోధిస్తోంది...',
    quickActionsHeading: 'త్వరిత ఆసుపత్రి మార్గదర్శనం',
    showMoreQuickActions: 'మరిన్ని అంశాలు',
    showFewerQuickActions: 'తక్కువ చూపించు',
    sourcesHeading: 'చూపిన ఆసుపత్రి సమాచార వనరులు',
    sourcesCaveat: 'వివరాల నిర్ధారణ కోసం దయచేసి ఆసుపత్రి రిసెప్షన్‌ను సంప్రదించండి.',
    humanAssistanceHeading: 'ఆసుపత్రి రిసెప్షన్ సహాయం',
    humanAssistanceNote:
      'నేను AI సమాచార సహాయకుడిని మాత్రమే. రిసెప్షన్ బృందంతో నేరుగా మాట్లాడటానికి క్రింది ఎంపికలను ఉపయోగించండి:',
    emergencyHeading: 'తక్షణ వైద్య అత్యవసరం — 112 కు కాల్ చేయండి',
    emergencySubnote:
      'అత్యవసర పరిస్థితులకు ఆన్‌లైన్ అపాయింట్‌మెంట్ బుకింగ్ ఉపయోగించవద్దు. 24 గంటల ఎమర్జెన్సీ సేవలు ఆన్‌లైన్‌లో ధృవీకరించబడలేదు.',
    medicalBoundaryHeading: 'వైద్య సలహా పరిమితి',
    unavailableHeading: 'రిసెప్షన్ నిర్ధారణ అవసరం',
    provisionalDataLabel: 'ప్రాథమిక సమాచారం — రిసెప్షన్‌లో నిర్ధారించుకోండి',
    callReceptionLabel: 'రిసెప్షన్‌కు కాల్ చేయండి',
    contactPageLabel: 'సంప్రదింపు & విచారణ పేజీ',
    directionsLabel: 'తిరుపతి ఆసుపత్రికి దారి',
    viewProfileLabel: 'ప్రొఫైల్ చూడండి',
    requestAppointmentLabel: 'అపాయింట్‌మెంట్ అభ్యర్థించండి',
    retrySendLabel: 'మళ్లీ ప్రయత్నించండి',
    feedbackPrompt: 'ఈ సమాధానం ఉపయోగపడిందా?',
    feedbackSubmitted: 'మీ అభిప్రాయానికి ధన్యవాదాలు.',
    feedbackOptions: [
      { category: 'HELPFUL', label: 'ఉపయోగకరం' },
      { category: 'NOT_HELPFUL', label: 'ఉపయోగపడలేదు' },
      { category: 'INCORRECT_INFORMATION', label: 'సమాచారం సరిగా లేదు' },
      { category: 'LANGUAGE_ISSUE', label: 'భాషా సమస్య' },
    ],
    validationEmpty: 'దయచేసి ముందుగా మీ ప్రశ్నను టైప్ చేయండి.',
    validationTooLong: 'మీ సందేశం అనుమతించిన అక్షరాల పరిమితిని మించింది.',
    genericErrorText:
      'ప్రస్తుతం అభ్యర్థనను పూర్తి చేయలేకపోయాము. దయచేసి 077998 10077 లో రిసెప్షన్‌కు కాల్ చేయండి.',
    capabilityMessages: {
      CHAT_AVAILABLE: 'AI సమాచార సహాయకుడు సిద్ధంగా ఉంది',
      DETERMINISTIC_ONLY:
        'గైడెడ్ మోడ్: ఆమోదించబడిన ఆసుపత్రి సమాచారం, తరచుగా అడిగే ప్రశ్నలు మరియు అపాయింట్‌మెంట్ మార్గదర్శనం అందుబాటులో ఉన్నాయి.',
      AI_TEMPORARILY_UNAVAILABLE:
        'AI సమాధాన సేవ తాత్కాలికంగా నిలిపివేయబడింది. త్వరిత లింక్‌లు మరియు రిసెప్షన్ నంబర్ అందుబాటులో ఉన్నాయి.',
      KNOWLEDGE_UNAVAILABLE:
        'సమాచార శోధన తాత్కాలికంగా పరిమితం చేయబడింది. వివరాలకు 077998 10077 కు కాల్ చేయండి.',
      BUDGET_LIMIT_REACHED:
        'రోజువారీ AI పరిమితి చేరుకుంది. ఆసుపత్రి ప్రాథమిక సమాచారం మరియు రిసెప్షన్ సహాయం అందుబాటులో ఉన్నాయి.',
      CHAT_DISABLED:
        'చాట్ సహాయకుడు ప్రస్తుతం నిలిపివేయబడింది. దయచేసి 077998 10077 కు కాల్ చేయండి.',
    },
  },
};
