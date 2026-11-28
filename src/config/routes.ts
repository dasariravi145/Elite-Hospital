import type { LocalizedText } from '@/types/i18n';

export type RouteBoundary = 'public' | 'admin';
export type RouteImplementationStatus = 'foundation' | 'implemented' | 'scheduled';

export interface AppRouteDefinition {
  key: string;
  path: string;
  boundary: RouteBoundary;
  indexable: boolean;
  status: RouteImplementationStatus;
  title: LocalizedText;
  description: LocalizedText;
  sitemapPriority?: number;
}

/**
 * Central route architecture covering all 26 planned public and administrative paths.
 * Routes marked "scheduled" are reserved for upcoming development phases and are excluded
 * from search engine indexing and active clickable navigation until implemented.
 */
export const APP_ROUTES: ReadonlyArray<AppRouteDefinition> = [
  {
    key: 'home',
    path: '/',
    boundary: 'public',
    indexable: true,
    status: 'foundation',
    title: {
      en: 'Elite Hospital Tirupati | Multispeciality Care & Doctor Consultations',
      te: 'ఎలైట్ హాస్పిటల్ తిరుపతి | మల్టీస్పెషాలిటీ వైద్య సంరక్షణ & సంప్రదింపులు',
    },
    description: {
      en: "Find medical specialities, hospital information and consultation assistance at Elite Hospital, Reddy and Reddy's Colony, Tirupati, Andhra Pradesh.",
      te: 'ఆంధ్రప్రదేశ్, తిరుపతిలోని రెడ్డి అండ్ రెడ్డిస్ కాలనీలో ఉన్న ఎలైట్ హాస్పిటల్ వద్ద వైద్య విభాగాలు, ఆసుపత్రి వివరాలు మరియు సంప్రదింపు సహాయం పొందండి.',
    },
    sitemapPriority: 1.0,
  },
  {
    key: 'about',
    path: '/about',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'About Elite Hospital | Tirupati, Andhra Pradesh',
      te: 'ఎలైట్ హాస్పిటల్ గురించి | తిరుపతి, ఆంధ్రప్రదేశ్',
    },
    description: {
      en: "Learn about Elite Hospital in Reddy and Reddy's Colony, Tirupati, our listed specialities, patient communication principles, and reception contact details.",
      te: 'ఆంధ్రప్రదేశ్, తిరుపతి రెడ్డి అండ్ రెడ్డిస్ కాలనీలోని ఎలైట్ హాస్పిటల్, మా వైద్య విభాగాలు మరియు సంప్రదింపు వివరాల గురించి తెలుసుకోండి.',
    },
    sitemapPriority: 0.8,
  },
  {
    key: 'specialities',
    path: '/specialities',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Medical Specialities | Elite Hospital Tirupati',
      te: 'వైద్య విభాగాలు | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Explore the eight medical specialities listed at Elite Hospital, Tirupati: Orthopaedics, Gynaecology and Obstetrics, General Medicine, Dermatology, Endocrinology, Physiotherapy, Psychiatry, and Rheumatology.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో జాబితా చేయబడిన ఎనిమిది వైద్య విభాగాలు మరియు సంప్రదింపు సమాచారాన్ని చూడండి.',
    },
    sitemapPriority: 0.9,
  },
  {
    key: 'specialityDetail',
    path: '/specialities/[slug]',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Medical Speciality Consultation | Elite Hospital Tirupati',
      te: 'స్పెషాలిటీ వైద్య సంప్రదింపు | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Department overview, OPD consultation schedule, and listed procedures at Elite Hospital, Tirupati.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లోని సంబంధిత వైద్య విభాగం వివరాలు మరియు ఓపీడీ వేళలు.',
    },
  },
  {
    key: 'doctors',
    path: '/doctors',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Find a Doctor | Elite Hospital Tirupati',
      te: 'వైద్య నిపుణులు | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Explore approved consultant information and medical specialities at Elite Hospital, Tirupati. Contact the hospital for consultation timings and appointment assistance.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లోని ఆమోదించబడిన వైద్య నిపుణులు, వైద్య విభాగాలు మరియు సంప్రదింపు సమయాల సమాచారాన్ని చూడండి.',
    },
    sitemapPriority: 0.85,
  },
  {
    key: 'doctorDetail',
    path: '/doctors/[slug]',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Consultant Profile | Elite Hospital Tirupati',
      te: 'వైద్యుల వివరాలు | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Verified qualifications, medical speciality, and consultation information at Elite Hospital, Tirupati.',
      te: 'వైద్యుల అర్హతలు, విభాగం మరియు సంప్రదింపు సమయాల వివరాలు.',
    },
  },
  {
    key: 'appointments',
    path: '/appointments',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Request an Appointment | Elite Hospital Tirupati',
      te: 'అపాయింట్మెంట్ కోసం అభ్యర్థించండి | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Request a consultation at Elite Hospital, Tirupati. Choose your preferred medical speciality, consultant, date and session for hospital confirmation.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో వైద్య సంప్రదింపు కోసం అపాయింట్మెంట్ అభ్యర్థించండి.',
    },
    sitemapPriority: 0.9,
  },
  {
    key: 'appointmentStatus',
    path: '/appointments/status',
    boundary: 'public',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Track Your Appointment | Elite Hospital Tirupati',
      te: 'అపాయింట్మెంట్ స్థితిని తెలుసుకోండి | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Securely check your Elite Hospital appointment request, consultation status and available appointment management options.',
      te: 'మీ ఎలైట్ హాస్పిటల్ అపాయింట్మెంట్ అభ్యర్థన స్థితి మరియు సంప్రదింపు వివరాలను సురక్షితంగా చూడండి.',
    },
  },
  {
    key: 'treatments',
    path: '/treatments',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Treatments and Procedures | Elite Hospital Tirupati',
      te: 'చికిత్సలు మరియు శస్త్రచికిత్సలు | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Explore listed surgical and therapeutic procedures, consultation guidance, and reception contact details at Elite Hospital, Tirupati.',
      te: 'ఎలైట్ హాస్పిటల్ లో జాబితా చేయబడిన చికిత్సలు మరియు సంప్రదింపు మార్గదర్శి వివరాలు.',
    },
    sitemapPriority: 0.85,
  },
  {
    key: 'treatmentDetail',
    path: '/treatments/[slug]',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Procedure Information | Elite Hospital Tirupati',
      te: 'చికిత్స వివరాలు | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'General educational information about listed procedures and consultation steps at Elite Hospital, Tirupati.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లోని చికిత్సా విధానాలు మరియు సంప్రదింపు సమాచారం.',
    },
  },
  {
    key: 'emergency',
    path: '/emergency',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Emergency Assistance Information | Elite Hospital Tirupati',
      te: 'అత్యవసర సహాయం సమాచారం | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Immediate emergency helpline guidance (112), hospital general phone 077998 10077, and directions to Elite Hospital, Tirupati.',
      te: 'జాతీయ అత్యవసర నంబర్ 112, ఆసుపత్రి ఫోన్ 077998 10077 మరియు తిరుపతి చిరునామా వివరాలు.',
    },
    sitemapPriority: 0.9,
  },
  {
    key: 'facilities',
    path: '/facilities',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Hospital Facilities | Elite Hospital Tirupati',
      te: 'ఆసుపత్రి సౌకర్యాలు | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Explore hospital bed capacity, ICU information, on-campus pharmacy, X-ray services, and 24-hour emergency contact at Elite Hospital, Tirupati.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లోని ఆసుపత్రి పడకలు, ఐసీయూ సమాచారం, ఫార్మసీ, ఎక్స్-రే మరియు 24 గంటల అత్యవసర సహాయం వివరాలు.',
    },
    sitemapPriority: 0.8,
  },
  {
    key: 'patientGuide',
    path: '/patient-guide',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Patient Guide | Elite Hospital Tirupati',
      te: 'రోగుల మార్గదర్శిని | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Practical visit preparation guidance, first-visit overview, general OPD timings, and reception support at Elite Hospital, Tirupati.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ సందర్శనకు ముందు అవసరమైన సాధారణ సమాచారం మరియు ఓపీడీ మార్గదర్శిని.',
    },
    sitemapPriority: 0.75,
  },
  {
    key: 'admission',
    path: '/admission',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Hospital Admission Information | Elite Hospital Tirupati',
      te: 'ఆసుపత్రిలో చేరిక సమాచారం | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Inpatient admission enquiry guidance, provisional capacity context, and reception confirmation steps at Elite Hospital, Tirupati.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో ఇన్‌పేషెంట్ అడ్మిషన్ విచారణ మరియు రిసెప్షన్ సహాయ వివరాలు.',
    },
    sitemapPriority: 0.7,
  },
  {
    key: 'insurance',
    path: '/insurance',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Insurance and Billing Enquiries | Elite Hospital Tirupati',
      te: 'ఆరోగ్య బీమా మరియు బిల్లింగ్ | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Contact Elite Hospital reception in Tirupati for enquiries about insurance documentation, billing, and reimbursement paperwork.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో ఆరోగ్య బీమా మరియు బిల్లింగ్ వివరాల కోసం రిసెప్షన్ సహాయం.',
    },
    sitemapPriority: 0.7,
  },
  {
    key: 'healthCheckups',
    path: '/health-checkups',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Health Checkup Enquiries | Elite Hospital Tirupati',
      te: 'ఆరోగ్య పరీక్షల విచారణలు | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Preventive healthcare enquiry guidance and General Medicine consultation information at Elite Hospital, Tirupati.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో ఆరోగ్య పరీక్షల విచారణ మరియు జనరల్ మెడిసిన్ సంప్రదింపు వివరాలు.',
    },
    sitemapPriority: 0.75,
  },
  {
    key: 'patientExperiences',
    path: '/patient-experiences',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Patient Experiences | Elite Hospital Tirupati',
      te: 'రోగుల అనుభవాలు | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Patient feedback governance and provisional listing overview for Elite Hospital, Tirupati.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ రోగుల అనుభవాల సమాచారం.',
    },
    sitemapPriority: 0.65,
  },
  {
    key: 'gallery',
    path: '/gallery',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Hospital Photo Gallery | Elite Hospital Tirupati',
      te: 'ఆసుపత్రి చిత్రమాలిక | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: "View verified photographs of Elite Hospital in Reddy and Reddy's Colony, Tirupati, Andhra Pradesh.",
      te: 'తిరుపతి రెడ్డి అండ్ రెడ్డిస్ కాలనీలోని ఎలైట్ హాస్పిటల్ ధృవీకరించబడిన ఛాయాచిత్రాలు.',
    },
    sitemapPriority: 0.65,
  },
  {
    key: 'healthLibrary',
    path: '/health-library',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Health Information Library | Elite Hospital Tirupati',
      te: 'ఆరోగ్య సమాచారం | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Medically reviewed health articles and visit preparation resources from Elite Hospital, Tirupati.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ వైద్య ఆరోగ్య సమాచారం మరియు సందర్శన మార్గదర్శకాలు.',
    },
    sitemapPriority: 0.7,
  },
  {
    key: 'healthLibraryArticle',
    path: '/health-library/[slug]',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Health Article | Elite Hospital Tirupati',
      te: 'ఆరోగ్య వ్యాసం | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Educational health article prepared for patients and families in Tirupati.',
      te: 'రోగులు మరియు కుటుంబాల కోసం ఆరోగ్య అవగాహన సమాచారం.',
    },
  },
  {
    key: 'onlineConsultation',
    path: '/online-consultation',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Online Consultation Enquiries | Elite Hospital Tirupati',
      te: 'ఆన్లైన్ వైద్య సంప్రదింపులు | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Enquire with Elite Hospital reception in Tirupati regarding whether online consultations are available.',
      te: 'ఆన్లైన్ వైద్య సంప్రదింపుల లభ్యత గురించి రిసెప్షన్‌ను సంప్రదించండి.',
    },
    sitemapPriority: 0.65,
  },
  {
    key: 'contact',
    path: '/contact',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Contact Elite Hospital | Tirupati',
      te: 'సంప్రదించండి | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: "Contact Elite Hospital at Plot No. 10-14-576/6, Reddy and Reddy's Colony, Tirupati or call 077998 10077.",
      te: 'రెడ్డి అండ్ రెడ్డిస్ కాలనీ, తిరుపతి చిరునామా మరియు 077998 10077 సంప్రదింపు వివరాలు.',
    },
    sitemapPriority: 0.85,
  },
  {
    key: 'faq',
    path: '/faq',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Frequently Asked Questions | Elite Hospital Tirupati',
      te: 'తరచుగా అడిగే ప్రశ్నలు | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Search answers about general OPD timings, hospital enquiries, specialities, emergency guidance, and privacy at Elite Hospital, Tirupati.',
      te: 'ఓపీడీ వేళలు, వైద్య విభాగాలు, అత్యవసర సహాయం మరియు అపాయింట్‌మెంట్ సందేహాలకు సమాధానాలు.',
    },
    sitemapPriority: 0.75,
  },
  {
    key: 'careers',
    path: '/careers',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Careers | Elite Hospital Tirupati',
      te: 'ఉద్యోగ అవకాశాలు | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Hospital recruitment enquiries and verified vacancy listings at Elite Hospital, Tirupati.',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ లో ఉద్యోగ అవకాశాల సమాచారం.',
    },
    sitemapPriority: 0.55,
  },
  {
    key: 'privacy',
    path: '/privacy-policy',
    boundary: 'public',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Privacy Policy | Elite Hospital',
      te: 'గోప్యతా విధానం | ఎలైట్ హాస్పిటల్',
    },
    description: {
      en: 'Draft privacy policy covering hospital website enquiries and personal data protection governance.',
      te: 'రోగుల సమాచారం గోప్యత మరియు డేటా భద్రతా విధానం (ముసాయిదా).',
    },
  },
  {
    key: 'terms',
    path: '/terms-and-conditions',
    boundary: 'public',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Terms and Conditions | Elite Hospital',
      te: 'నిబంధనలు మరియు షరతులు | ఎలైట్ హాస్పిటల్',
    },
    description: {
      en: 'Draft website terms of use, medical information limitations, and consultation enquiry guidelines.',
      te: 'వెబ్‌సైట్ వినియోగ నిబంధనలు మరియు షరతులు (ముసాయిదా).',
    },
  },
  {
    key: 'accessibility',
    path: '/accessibility',
    boundary: 'public',
    indexable: true,
    status: 'implemented',
    title: {
      en: 'Accessibility Information | Elite Hospital',
      te: 'అందరికీ అందుబాటు | ఎలైట్ హాస్పిటల్',
    },
    description: {
      en: 'Digital accessibility objectives targeting WCAG 2.2 AA and hospital contact assistance for Elite Hospital, Tirupati.',
      te: 'WCAG 2.2 AA లక్ష్యాలతో కూడిన వెబ్‌సైట్ యాక్సెసిబిలిటీ సమాచారం.',
    },
    sitemapPriority: 0.5,
  },
  {
    key: 'admin',
    path: '/admin',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Hospital Operations | Elite Hospital Administration',
      te: 'ఆసుపత్రి కార్యకలాపాలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Restricted reception and hospital administration workspace.',
      te: 'అధీకృత ఆసుపత్రి సిబ్బందికి మాత్రమే పరిమితమైన పోర్టల్.',
    },
  },
  {
    key: 'adminLogin',
    path: '/admin/login',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Staff Portal Sign-In | Elite Hospital Tirupati',
      te: 'సిబ్బంది లాగిన్ | ఎలైట్ హాస్పిటల్ తిరుపతి',
    },
    description: {
      en: 'Secure authentication portal for authorised Elite Hospital staff.',
      te: 'అధీకృత ఎలైట్ హాస్పిటల్ సిబ్బంది కోసం సురక్షిత లాగిన్.',
    },
  },
  {
    key: 'adminProfile',
    path: '/admin/profile',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'My Staff Profile | Elite Hospital Administration',
      te: 'నా ప్రొఫైల్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Authorised staff contact preferences and account details.',
      te: 'అధీకృత సిబ్బంది సంప్రదింపు మరియు ఖాతా వివరాలు.',
    },
  },
  {
    key: 'adminSecurity',
    path: '/admin/security',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Account Security & MFA | Elite Hospital Administration',
      te: 'ఖాతా భద్రత & MFA | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage staff password updates, authenticator MFA, recovery codes, and recent security activity.',
      te: 'పాస్‌వర్డ్ మార్పు, MFA మరియు భద్రతా సెట్టింగ్‌లను నిర్వహించండి.',
    },
  },
  {
    key: 'adminStaff',
    path: '/admin/staff',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Staff Management | Elite Hospital Administration',
      te: 'సిబ్బంది నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Authorised staff directory, invitations, and account status controls.',
      te: 'అధీకృత సిబ్బంది జాబితా మరియు ఖాతా స్థితి నియంత్రణలు.',
    },
  },
  {
    key: 'adminStaffDetail',
    path: '/admin/staff/[id]',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Staff Account Detail | Elite Hospital Administration',
      te: 'సిబ్బంది ఖాతా వివరాలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Detailed staff lifecycle, role assignments, sessions, and audit inspection.',
      te: 'సిబ్బంది ఖాతా జీవితచక్రం, పాత్రలు మరియు సెషన్ల వివరాలు.',
    },
  },
  {
    key: 'adminRoles',
    path: '/admin/roles',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Roles & Permission Matrix | Elite Hospital Administration',
      te: 'పాత్రలు మరియు అనుమతులు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Operational RBAC role definitions and granular permission boundaries.',
      te: 'పాత్రల ఆధారిత అనుమతుల పట్టిక మరియు భద్రతా పరిధులు.',
    },
  },
  {
    key: 'adminSessions',
    path: '/admin/sessions',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Active Sessions | Elite Hospital Administration',
      te: 'సక్రియ సెషన్లు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Review and revoke active staff authentication sessions.',
      te: 'సక్రియ లాగిన్ సెషన్లను సమీక్షించి రద్దు చేయండి.',
    },
  },
  {
    key: 'adminAuditLogs',
    path: '/admin/audit-logs',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Operational Audit Logs | Elite Hospital Administration',
      te: 'ఆడిట్ లాగ్‌లు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Sanitised authentication, lifecycle, and security audit trail review.',
      te: 'సురక్షితమైన ఆడిట్ మరియు భద్రతా సంఘటనల సమీక్ష.',
    },
  },
  {
    key: 'adminSettings',
    path: '/admin/settings',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Hospital Settings | Elite Hospital Administration',
      te: 'ఆసుపత్రి సెట్టింగ్‌లు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Authorised hospital operations, OPD timings, and security defaults.',
      te: 'అధీకృత ఆసుపత్రి సెట్టింగ్‌లు మరియు ఓపీడీ నియమాలు.',
    },
  },
  {
    key: 'adminAccessDenied',
    path: '/admin/access-denied',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Access Restricted | Elite Hospital Administration',
      te: 'ప్రవేశ అనుమతి లేదు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Authorisation boundary notice for restricted hospital administrative modules.',
      te: 'పరిమిత ఆసుపత్రి విభాగ అనుమతి నోటీసు.',
    },
  },
  {
    key: 'adminAppointments',
    path: '/admin/appointments',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Appointments Directory | Elite Hospital Administration',
      te: 'అపాయింట్మెంట్లు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Reception appointment operations, request queue, confirmation, and lifecycle tracking.',
      te: 'రిసెప్షన్ అపాయింట్మెంట్ కార్యకలాపాలు, సమీక్ష మరియు నిర్ధారణ.',
    },
  },
  {
    key: 'adminAppointmentsNew',
    path: '/admin/appointments/new',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'New Assisted Booking | Elite Hospital Administration',
      te: 'కొత్త సహాయక అపాయింట్మెంట్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Record walk-in, telephone, or reception-assisted OPD appointment requests.',
      te: 'రిసెప్షన్ లేదా టెలిఫోన్ ద్వారా కొత్త అపాయింట్మెంట్ అభ్యర్థనను నమోదు చేయండి.',
    },
  },
  {
    key: 'adminAppointmentDetail',
    path: '/admin/appointments/[id]',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Appointment Dossier | Elite Hospital Administration',
      te: 'అపాయింట్మెంట్ వివరాలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Detailed consultation allocation, schedule history, change requests, and operational notes.',
      te: 'అపాయింట్మెంట్ సమయ కేటాయింపు, స్థితి మార్పులు మరియు గమనికల వివరాలు.',
    },
  },
  {
    key: 'adminAppointmentsRequests',
    path: '/admin/appointments/requests',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Appointment Requests Queue | Elite Hospital Administration',
      te: 'అపాయింట్మెంట్ అభ్యర్థనల క్యూ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Triage new public and assisted consultation requests awaiting review.',
      te: 'సమీక్ష కోసం వేచి ఉన్న కొత్త అపాయింట్మెంట్ అభ్యర్థనలు.',
    },
  },
  {
    key: 'adminAppointmentsChangeRequests',
    path: '/admin/appointments/change-requests',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Patient Change Requests | Elite Hospital Administration',
      te: 'సమయ మార్పు & రద్దు అభ్యర్థనలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Review patient reschedule and cancellation requests with slot integrity.',
      te: 'రోగుల సమయ మార్పు మరియు రద్దు అభ్యర్థనలను పరిశీలించండి.',
    },
  },
  {
    key: 'adminAppointmentsQueue',
    path: '/admin/appointments/queue',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'OPD Check-In & Consultation Queue | Elite Hospital Administration',
      te: 'ఓపీడీ చెక్-ఇన్ & క్యూ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Daily IST patient arrival check-in, sequential queue tokens, and completion desk.',
      te: 'రోజువారీ ఓపీడీ చెక్-ఇన్ మరియు క్యూ టోకెన్ నిర్వహణ.',
    },
  },
  {
    key: 'adminAppointmentsCalendar',
    path: '/admin/appointments/calendar',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Appointment Calendar (IST) | Elite Hospital Administration',
      te: 'అపాయింట్మెంట్ క్యాలెండర్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Day, week, and month consultant OPD calendar and capacity overview.',
      te: 'రోజు, వారం మరియు నెలవారీ వైద్యుల ఓపీడీ క్యాలెండర్.',
    },
  },
  {
    key: 'adminConsultants',
    path: '/admin/consultants',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Consultants Directory | Elite Hospital Administration',
      te: 'వైద్య నిపుణుల నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage verified consultant dossiers, qualifications, registration status, and public visibility.',
      te: 'వైద్య నిపుణుల వివరాలు, అర్హతలు మరియు ప్రచురణ నిర్వహణ.',
    },
  },
  {
    key: 'adminConsultantNew',
    path: '/admin/consultants/new',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'New Consultant Profile | Elite Hospital Administration',
      te: 'కొత్త వైద్యుల ప్రొఫైల్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Create a governed draft consultant profile with bilingual details and speciality links.',
      te: 'కొత్త వైద్య నిపుణుల డ్రాఫ్ట్ ప్రొఫైల్ సృష్టించండి.',
    },
  },
  {
    key: 'adminConsultantDetail',
    path: '/admin/consultants/[id]',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Consultant Dossier | Elite Hospital Administration',
      te: 'వైద్యుల ప్రొఫైల్ వివరాలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Full clinical governance dossier, verification history, fees, public preview, and publication controls.',
      te: 'వైద్యుల పూర్తి ప్రొఫైల్, ధృవీకరణ మరియు ప్రచురణ నియంత్రణలు.',
    },
  },
  {
    key: 'adminConsultantEdit',
    path: '/admin/consultants/[id]/edit',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Edit Consultant Profile | Elite Hospital Administration',
      te: 'వైద్యుల ప్రొఫైల్ సవరణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Edit bilingual consultant details, qualifications, portrait metadata, and fee proposals.',
      te: 'వైద్యుల ప్రొఫైల్ మరియు అర్హతలను సవరించండి.',
    },
  },
  {
    key: 'adminConsultantSchedule',
    path: '/admin/consultants/[id]/schedule',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Consultant OPD Schedule & Capacity | Elite Hospital Administration',
      te: 'వైద్యుల ఓపీడీ సమయాలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Configure recurring weekly schedules, slot modes, session capacities, and exceptions.',
      te: 'వారపు ఓపీడీ సమయాలు మరియు సామర్థ్య నియమాలు.',
    },
  },
  {
    key: 'adminConsultantLeave',
    path: '/admin/consultants/[id]/leave',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Consultant Leave Management | Elite Hospital Administration',
      te: 'వైద్యుల సెలవు నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Submit or review planned and emergency leave dates with booking impact checks.',
      te: 'సెలవు అభ్యర్థనలు మరియు ప్రభావిత అపాయింట్మెంట్ల పరిశీలన.',
    },
  },
  {
    key: 'adminSpecialities',
    path: '/admin/specialities',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Medical Specialities | Elite Hospital Administration',
      te: 'వైద్య విభాగాలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Govern all approved medical specialities, clinical content review states, and public availability.',
      te: 'వైద్య విభాగాల కంటెంట్ సమీక్ష మరియు ప్రచురణ నిర్వహణ.',
    },
  },
  {
    key: 'adminSpecialityDetail',
    path: '/admin/specialities/[id]',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Speciality Governance | Elite Hospital Administration',
      te: 'వైద్య విభాగ నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Edit speciality overview, approved services, FAQs, medical review gate, and consultant links.',
      te: 'వైద్య విభాగ వివరాలు, వైద్య సమీక్ష మరియు ప్రచురణ నియంత్రణలు.',
    },
  },
  {
    key: 'adminSchedules',
    path: '/admin/schedules',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'OPD Schedules & Availability Overview | Elite Hospital Administration',
      te: 'ఓపీడీ సమయాల నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Central OPD timing, consultant schedules, leave queues, closures, and conflict triage.',
      te: 'ఆసుపత్రి ఓపీడీ వేళలు, సెలవులు మరియు సమయ ఘర్షణల నిర్వహణ.',
    },
  },
  {
    key: 'adminSchedulesCalendar',
    path: '/admin/schedules/calendar',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Consolidated OPD Schedule Calendar | Elite Hospital Administration',
      te: 'ఏకీకృత ఓపీడీ క్యాలెండర్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Day, week, and month view of consultant schedules, approved leaves, closures, and occupancy.',
      te: 'రోజు, వారం మరియు నెలవారీ ఏకీకృత ఓపీడీ క్యాలెండర్.',
    },
  },
  {
    key: 'adminSchedulesExceptions',
    path: '/admin/schedules/exceptions',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Date Schedule Exceptions | Elite Hospital Administration',
      te: 'తేదీల వారీగా సమయ మార్పులు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage single-date schedule overrides, extra sessions, and temporary absences.',
      te: 'ప్రత్యేక తేదీల సమయ మార్పులు మరియు అదనపు ఓపీడీ సెషన్లు.',
    },
  },
  {
    key: 'adminSchedulesLeaveRequests',
    path: '/admin/schedules/leave-requests',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Leave Approval Queue | Elite Hospital Administration',
      te: 'సెలవు అభ్యర్థనల క్యూ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Review consultant leave requests with live affected-booking counts and conflict flagging.',
      te: 'ప్రభావిత బుకింగ్‌ల లెక్కతో సెలవు అభ్యర్థనల ఆమోదం.',
    },
  },
  {
    key: 'adminSchedulesClosures',
    path: '/admin/schedules/closures',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Hospital Closures & Holidays | Elite Hospital Administration',
      te: 'ఆసుపత్రి సెలవు దినాలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage OPD holiday closures and speciality-level service notices while keeping emergency access active.',
      te: 'ఓపీడీ సెలవు దినాలు మరియు అత్యవసర సేవల నోటీసులు.',
    },
  },
  {
    key: 'adminSchedulesConflicts',
    path: '/admin/schedules/conflicts',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Schedule Conflict Resolution | Elite Hospital Administration',
      te: 'సమయ ఘర్షణల పరిష్కారం | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Resolve confirmed patient bookings affected by leave, schedule edits, or closures via reception workflows.',
      te: 'సెలవుల వల్ల ప్రభావితమైన అపాయింట్మెంట్ల రీషెడ్యూల్ నిర్వహణ.',
    },
  },
  {
    key: 'adminSchedulesCapacity',
    path: '/admin/schedules/capacity',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'OPD Capacity & General Timing Settings | Elite Hospital Administration',
      te: 'ఓపీడీ సామర్థ్యం & సాధారణ వేళలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Configure hospital OPD session timings, booking windows, and consultant slot capacity caps.',
      te: 'ఆసుపత్రి సాధారణ ఓపీడీ సమయాలు మరియు సెషన్ సామర్థ్య నియమాలు.',
    },
  },
  {
    key: 'adminEnquiries',
    path: '/admin/enquiries',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Patient Enquiries | Elite Hospital Administration',
      te: 'రోగుల విచారణలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Non-medical patient enquiry triage, staff assignment, and response logging.',
      te: 'రోగుల సాధారణ విచారణల సమన్వయం మరియు సమాధాన నమోదు.',
    },
  },
  {
    key: 'adminEnquiryDetail',
    path: '/admin/enquiries/[id]',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Enquiry Dossier | Elite Hospital Administration',
      te: 'విచారణ వివరాలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Detailed enquiry correspondence history, staff assignment, and status updates.',
      te: 'విచారణ స్థితి చరిత్ర, కేటాయింపు మరియు ప్రతిస్పందన వివరాలు.',
    },
  },
  {
    key: 'adminContent',
    path: '/admin/content',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Website Content CMS | Elite Hospital Administration',
      te: 'వెబ్‌సైట్ కంటెంట్ నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Enterprise healthcare CMS overview, content approvals, hospital facts registry, and publication lifecycle.',
      te: 'ఆసుపత్రి వెబ్‌సైట్ కంటెంట్, వాస్తవాల ధృవీకరణ మరియు ప్రచురణ నిర్వహణ.',
    },
  },
  {
    key: 'adminContentPages',
    path: '/admin/content/pages',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Website Pages | Elite Hospital Administration',
      te: 'వెబ్‌సైట్ పేజీలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage structured editorial pages, drafts, clinical review states, and live publication.',
      te: 'నిర్మాణాత్మక వెబ్‌సైట్ పేజీలు మరియు ముసాయిదాల నిర్వహణ.',
    },
  },
  {
    key: 'adminContentPageDetail',
    path: '/admin/content/pages/[id]',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Structured Page Editor | Elite Hospital Administration',
      te: 'పేజీ ఎడిటర్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Bilingual block editor, desktop/mobile authenticated preview, revisions, and approval actions.',
      te: 'ద్విభాషా బ్లాక్ ఎడిటర్, ప్రివ్యూ మరియు సమీక్ష ఆమోదాలు.',
    },
  },
  {
    key: 'adminContentHomepage',
    path: '/admin/content/homepage',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Homepage Content & Facts | Elite Hospital Administration',
      te: 'హోమ్‌పేజీ కంటెంట్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Govern homepage structured sections and verified Tirupati hospital indicators.',
      te: 'హోమ్‌పేజీ విభాగాలు మరియు ధృవీకరించబడిన ఆసుపత్రి వివరాల నిర్వహణ.',
    },
  },
  {
    key: 'adminContentAbout',
    path: '/admin/content/about',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'About Hospital Content | Elite Hospital Administration',
      te: 'ఆసుపత్రి గురించి కంటెంట్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage About Elite Hospital sections and verified hospital facts.',
      te: 'ఎలైట్ హాస్పిటల్ పరిచయ పేజీ కంటెంట్ నిర్వహణ.',
    },
  },
  {
    key: 'adminContentTreatments',
    path: '/admin/content/treatments',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Treatments & Procedures CMS | Elite Hospital Administration',
      te: 'చికిత్సల కంటెంట్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage procedures with clinical review gates, speciality links, and FAQs.',
      te: 'వైద్య సమీక్షతో చికిత్సలు మరియు శస్త్రచికిత్సల సమాచార నిర్వహణ.',
    },
  },
  {
    key: 'adminContentFacilities',
    path: '/admin/content/facilities',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Hospital Facilities CMS | Elite Hospital Administration',
      te: 'ఆసుపత్రి సౌకర్యాల నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage verified inpatient wards, ICU, diagnostics, and pharmacy entries.',
      te: 'వార్డులు, ఐసీయూ, డయాగ్నోస్టిక్స్ మరియు ఫార్మసీ వివరాల నిర్వహణ.',
    },
  },
  {
    key: 'adminContentAnnouncements',
    path: '/admin/content/announcements',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Hospital Announcements & Notices | Elite Hospital Administration',
      te: 'ఆసుపత్రి ప్రకటనలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Publish time-bounded operational announcements and holiday OPD alerts.',
      te: 'సమయ-నిర్ధారిత ఆసుపత్రి ప్రకటనలు మరియు ఓపీడీ నోటీసులు.',
    },
  },
  {
    key: 'adminContentPatientGuide',
    path: '/admin/content/patient-guide',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Patient Guide CMS | Elite Hospital Administration',
      te: 'రోగుల మార్గదర్శి కంటెంట్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage pre-visit checklist, OPD arrival guidance, and structured blocks.',
      te: 'ఆసుపత్రి సందర్శన సూచనల పేజీ కంటెంట్ నిర్వహణ.',
    },
  },
  {
    key: 'adminContentInsurance',
    path: '/admin/content/insurance',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Insurance & Billing CMS | Elite Hospital Administration',
      te: 'బీమా మరియు బిల్లింగ్ కంటెంట్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Govern verified cashless panel notices and billing guidance.',
      te: 'బీమా ప్యానెల్ మరియు బిల్లింగ్ మార్గదర్శకాల నిర్వహణ.',
    },
  },
  {
    key: 'adminContentHealthCheckups',
    path: '/admin/content/health-checkups',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Preventive Health Checkups CMS | Elite Hospital Administration',
      te: 'ఆరోగ్య పరీక్షల కంటెంట్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage preventive health package guidance and enquiry copy.',
      te: 'నివారణ ఆరోగ్య పరీక్షల ప్యాకేజీ కంటెంట్ నిర్వహణ.',
    },
  },
  {
    key: 'adminContentContact',
    path: '/admin/content/contact',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Contact & Verified Identity Facts | Elite Hospital Administration',
      te: 'సంప్రదింపు మరియు ఆసుపత్రి వాస్తవాలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage Tirupati hospital address, phone, timings, and emergency 112 facts.',
      te: 'ఆసుపత్రి చిరునామా, ఫోన్ మరియు ఓపీడీ వేళల వాస్తవాల నిర్వహణ.',
    },
  },
  {
    key: 'adminContentFaqs',
    path: '/admin/content/faqs',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Central FAQs Governance | Elite Hospital Administration',
      te: 'ప్రశ్నలు & సమాధానాల నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage bilingual FAQs across 10 hospital categories with medical review gates and knowledge readiness.',
      te: '10 విభాగాల్లో ద్విభాషా ప్రశ్నలు మరియు సమాధానాల నిర్వహణ.',
    },
  },
  {
    key: 'adminContentNavigation',
    path: '/admin/content/navigation',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Navigation Governance | Elite Hospital Administration',
      te: 'నావిగేషన్ నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Review approved header/footer links and structured navigation labels.',
      te: 'వెబ్‌సైట్ హెడర్ మరియు ఫుటర్ లింకుల నిర్వహణ.',
    },
  },
  {
    key: 'adminContentSeo',
    path: '/admin/content/seo',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'SEO, Sitemap & Redirects | Elite Hospital Administration',
      te: 'SEO మరియు రీడైరెక్టులు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage public metadata overrides, noindex flags, safe redirects, and verified AI knowledge source contracts.',
      te: 'పబ్లిక్ SEO మెటాడేటా, సేఫ్ రీడైరెక్టులు మరియు నాలెడ్జ్ అవుట్‌బాక్స్ పర్యవేక్షణ.',
    },
  },
  {
    key: 'adminContentTranslations',
    path: '/admin/content/translations',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Bilingual Translation Queue (EN / TE) | Elite Hospital Administration',
      te: 'ద్విభాషా అనువాదాల సమీక్ష | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Track missing Telugu translations and bilingual review readiness.',
      te: 'తెలుగు మరియు ఆంగ్ల అనువాదాల సమీక్ష జాబితా.',
    },
  },
  {
    key: 'adminContentRevisions',
    path: '/admin/content/revisions',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Content Revisions History | Elite Hospital Administration',
      te: 'కంటెంట్ రివిజన్ చరిత్ర | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Inspect immutable revision history snapshots and safely restore historical states to draft.',
      te: 'పాత రివిజన్ స్నాప్‌షాట్‌ల పరిశీలన మరియు ముసాయిదా పునరుద్ధరణ.',
    },
  },
  {
    key: 'adminContentApprovals',
    path: '/admin/content/approvals',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Content Approvals & Fact Verification | Elite Hospital Administration',
      te: 'కంటెంట్ ఆమోదాలు & వాస్తవాల ధృవీకరణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Editorial, clinical, legal approval queues and verified hospital facts registry.',
      te: 'సంపాదకీయ, వైద్య మరియు న్యాయ సమీక్ష ఆమోదాల క్యూ.',
    },
  },
  {
    key: 'adminMedia',
    path: '/admin/media',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Hospital Media Library | Elite Hospital Administration',
      te: 'హాస్పిటల్ మీడియా లైబ్రరీ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage verified hospital media assets, R2 storage readiness, checksum deduplication, and consent status.',
      te: 'ఆసుపత్రి చిత్రాల నిర్వహణ, సమ్మతి స్థితి మరియు నిల్వ తనిఖీ.',
    },
  },
  {
    key: 'adminMediaDetail',
    path: '/admin/media/[id]',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Media Asset Details | Elite Hospital Administration',
      te: 'మీడియా ఆస్తి వివరాలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Inspect media provenance, consent records, active references, and archival guard.',
      te: 'చిత్రం యొక్క ప్రామాణికత, సమ్మతి మరియు వినియోగ వివరాల పరిశీలన.',
    },
  },
  {
    key: 'adminGallery',
    path: '/admin/gallery',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Hospital Gallery Albums | Elite Hospital Administration',
      te: 'ఆసుపత్రి గ్యాలరీ ఆల్బమ్‌లు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Curate public campus albums solely from consented, verified hospital media assets.',
      te: 'ఆమోదించబడిన ఆసుపత్రి ఫోటో ఆల్బమ్‌ల నిర్వహణ.',
    },
  },
  {
    key: 'adminHealthLibrary',
    path: '/admin/health-library',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Health Library Governance | Elite Hospital Administration',
      te: 'ఆరోగ్య సమాచార నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage patient awareness articles with clinical review sign-off and expiry dates.',
      te: 'వైద్య సమీక్ష మరియు కాలపరిమితితో కూడిన ఆరోగ్య వ్యాసాల నిర్వహణ.',
    },
  },
  {
    key: 'adminHealthLibraryNew',
    path: '/admin/health-library/new',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Author Health Library Article | Elite Hospital Administration',
      te: 'కొత్త ఆరోగ్య వ్యాసం | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Create a structured bilingual health awareness article for independent clinical review.',
      te: 'వైద్య సమీక్ష కోసం ద్విభాషా ఆరోగ్య అవగాహన వ్యాసాన్ని రూపొందించండి.',
    },
  },
  {
    key: 'adminHealthLibraryDetail',
    path: '/admin/health-library/[id]',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Health Article Review & Publication | Elite Hospital Administration',
      te: 'ఆరోగ్య వ్యాసం సమీక్ష | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Perform independent medical sign-off, expiry configuration, or controlled publication.',
      te: 'వ్యాసం యొక్క వైద్య సమీక్ష, ప్రచురణ మరియు ఆర్కైవల్ నియంత్రణలు.',
    },
  },
  {
    key: 'adminReviews',
    path: '/admin/reviews',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Patient Experiences Governance | Elite Hospital Administration',
      te: 'రోగుల అనుభవాల నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Moderate consented patient experience excerpts with explicit verification requirements.',
      te: 'రోగుల అనుమతి మరియు ధృవీకరణతో కూడిన అనుభవాల నిర్వహణ.',
    },
  },
  {
    key: 'adminCareers',
    path: '/admin/careers',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Careers Administration | Elite Hospital Administration',
      te: 'ఉద్యోగ ప్రకటనల నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage genuine hospital vacancies without fabricated openings.',
      te: 'నిజమైన ఆసుపత్రి ఉద్యోగ అవకాశాలు మరియు నియామక వివరాల నిర్వహణ.',
    },
  },
  {
    key: 'adminLegal',
    path: '/admin/legal',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Legal Documents & Policy Versions | Elite Hospital Administration',
      te: 'చట్టపరమైన పత్రాలు & వెర్షన్లు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Manage immutable Privacy Policy, Terms, and Accessibility policy versions preserving patient acknowledgements.',
      te: 'రోగుల ఆమోద రికార్డులను రక్షిస్తూ చట్టపరమైన పత్రాల వెర్షన్ల నిర్వహణ.',
    },
  },
  {
    key: 'adminNotifications',
    path: '/admin/communications',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Communications Operations | Elite Hospital Administration',
      te: 'సందేశాల నిర్వహణ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Authorised WhatsApp, email, SMS, template, and reminder operations.',
      te: 'అధీకృత వాట్సాప్, ఇమెయిల్, SMS, టెంప్లేట్ మరియు రిమైండర్ కార్యకలాపాలు.',
    },
  },
  {
    key: 'adminAutomation',
    path: '/admin/automation',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'n8n & Outbox Automation | Elite Hospital Administration',
      te: 'n8n & అవుట్‌బాక్స్ ఆటోమేషన్ | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'n8n workflow telemetry, transactional outbox events, and failure recovery.',
      te: 'n8n వర్క్‌ఫ్లోలు, అవుట్‌బాక్స్ ఈవెంట్లు మరియు వైఫల్య పరిష్కార కేంద్రం.',
    },
  },
  {
    key: 'adminAiAssistant',
    path: '/admin/ai',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'AI & Knowledge Control Centre | Elite Hospital Administration',
      te: 'ఏఐ & విజ్ఞాన నియంత్రణ కేంద్రం | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Elite Care Assistant telemetry, hospital RAG knowledge, prompts, and evaluations.',
      te: 'ఎలైట్ కేర్ అసిస్టెంట్ గణాంకాలు, విజ్ఞాన నిధి, ప్రాంప్ట్‌లు మరియు మూల్యాంకనాలు.',
    },
  },
  {
    key: 'adminOperationsCosts',
    path: '/admin/operations/costs',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'FinOps & Budget Controls | Elite Hospital Administration',
      te: 'ఖర్చులు & బడ్జెట్ నియంత్రణలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Consolidated AI, embedding, communication, and automation expenditure monitoring.',
      te: 'ఏఐ, ఎంబెడ్డింగ్ మరియు నోటిఫికేషన్ల ఖర్చు మరియు బడ్జెట్ నియంత్రణలు.',
    },
  },
  {
    key: 'adminOperationsHealth',
    path: '/admin/operations/health',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Operational Health & Alerts | Elite Hospital Administration',
      te: 'సిస్టమ్ ఆరోగ్యం & హెచ్చరికలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Unified service health indicators, provider readiness, and alert acknowledgements.',
      te: 'ఏకీకృత సిస్టమ్ ఆరోగ్య సూచికలు, ప్రొవైడర్ స్థితి మరియు హెచ్చరికలు.',
    },
  },
  {
    key: 'adminAppointmentReports',
    path: '/admin/reports/appointments',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Appointment Operational Reports | Elite Hospital Administration',
      te: 'అపాయింట్మెంట్ కార్యాచరణ నివేదికలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Aggregate IST appointment status, source, speciality, and enquiry operational counts.',
      te: 'భారత ప్రామాణిక సమయం ఆధారిత అపాయింట్మెంట్ మరియు విచారణ గణాంకాలు.',
    },
  },
  {
    key: 'adminReports',
    path: '/admin/reports',
    boundary: 'admin',
    indexable: false,
    status: 'implemented',
    title: {
      en: 'Operational Reports | Elite Hospital Administration',
      te: 'కార్యాచరణ నివేదికలు | ఎలైట్ హాస్పిటల్ పరిపాలన',
    },
    description: {
      en: 'Authorised hospital operations aggregate reporting hub.',
      te: 'అధీకృత ఆసుపత్రి కార్యకలాపాల నివేదికలు.',
    },
  },
];

export function getRouteDefinition(key: string): AppRouteDefinition | undefined {
  return APP_ROUTES.find((route) => route.key === key);
}
