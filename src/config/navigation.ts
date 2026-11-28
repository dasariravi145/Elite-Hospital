import { getRouteDefinition } from '@/config/routes';
import type { LocalizedText } from '@/types/i18n';

export interface NavItem {
  key: string;
  routeKey: string;
  href: string;
  label: LocalizedText;
  description?: LocalizedText;
  menuType?: 'specialities' | 'treatments' | 'patient-guide';
}

export interface TreatmentNavGroup {
  key: string;
  title: LocalizedText;
  items: ReadonlyArray<{
    slug: string;
    routeKey: string;
    href: string;
    label: LocalizedText;
    isSupportService?: boolean;
  }>;
}

export const LAYOUT_FEATURE_FLAGS = {
  enableChatbotLauncher: true,
} as const;

export const DESKTOP_PRIMARY_NAV: ReadonlyArray<NavItem> = [
  {
    key: 'home',
    routeKey: 'home',
    href: '/',
    label: { en: 'Home', te: 'హోమ్' },
  },
  {
    key: 'about',
    routeKey: 'about',
    href: '/about',
    label: { en: 'About', te: 'మా గురించి' },
  },
  {
    key: 'specialities',
    routeKey: 'specialities',
    href: '/specialities',
    label: { en: 'Specialities', te: 'వైద్య విభాగాలు' },
    menuType: 'specialities',
  },
  {
    key: 'doctors',
    routeKey: 'doctors',
    href: '/doctors',
    label: { en: 'Doctors', te: 'వైద్యులు' },
  },
  {
    key: 'treatments',
    routeKey: 'treatments',
    href: '/treatments',
    label: { en: 'Treatments', te: 'చికిత్సలు' },
    menuType: 'treatments',
  },
  {
    key: 'patient-guide',
    routeKey: 'patientGuide',
    href: '/patient-guide',
    label: { en: 'Patient Guide', te: 'రోగుల మార్గదర్శి' },
    menuType: 'patient-guide',
  },
  {
    key: 'contact',
    routeKey: 'contact',
    href: '/contact',
    label: { en: 'Contact', te: 'సంప్రదించండి' },
  },
];

export const TREATMENT_NAV_GROUPS: ReadonlyArray<TreatmentNavGroup> = [
  {
    key: 'orthopaedic-rehab',
    title: {
      en: 'Joint & Mobility Care',
      te: 'కీళ్ల & కదలిక చికిత్సలు',
    },
    items: [
      {
        slug: 'hip-replacement',
        routeKey: 'treatmentDetail',
        href: '/treatments/hip-replacement',
        label: { en: 'Hip Replacement', te: 'తుంటి కీలు మార్పిడి' },
      },
      {
        slug: 'knee-replacement',
        routeKey: 'treatmentDetail',
        href: '/treatments/knee-replacement',
        label: { en: 'Knee Replacement', te: 'మోకాలి కీలు మార్పిడి' },
      },
      {
        slug: 'joint-replacement',
        routeKey: 'treatmentDetail',
        href: '/treatments/joint-replacement',
        label: { en: 'Joint Replacement', te: 'కీలు మార్పిడి' },
      },
      {
        slug: 'physical-therapy',
        routeKey: 'treatmentDetail',
        href: '/treatments/physical-therapy',
        label: { en: 'Physical Therapy', te: 'ఫిజియోథెరపీ' },
      },
    ],
  },
  {
    key: 'surgical-maternity',
    title: {
      en: 'Surgical & Maternity Care',
      te: 'శస్త్రచికిత్స & ప్రసూతి సేవలు',
    },
    items: [
      {
        slug: 'caesarean-delivery',
        routeKey: 'treatmentDetail',
        href: '/treatments/caesarean-delivery',
        label: { en: 'Caesarean Delivery', te: 'సిజేరియన్ ప్రసవం' },
      },
      {
        slug: 'bariatric-surgery',
        routeKey: 'treatmentDetail',
        href: '/treatments/bariatric-surgery',
        label: {
          en: 'Bariatric Surgery',
          te: 'అధిక బరువు తగ్గించేందుకు చేసే శస్త్రచికిత్స',
        },
      },
      {
        slug: 'plastic-surgery',
        routeKey: 'treatmentDetail',
        href: '/treatments/plastic-surgery',
        label: { en: 'Plastic Surgery', te: 'ప్లాస్టిక్ సర్జరీ' },
      },
      {
        slug: 'skin-grafting',
        routeKey: 'treatmentDetail',
        href: '/treatments/skin-grafting',
        label: { en: 'Skin Grafting', te: 'చర్మ మార్పిడి' },
      },
    ],
  },
  {
    key: 'campus-support',
    title: {
      en: 'On-Campus Support Services',
      te: 'ఆసుపత్రి సహాయక సేవలు',
    },
    items: [
      {
        slug: 'pharmacy',
        routeKey: 'facilities',
        href: '/facilities#pharmacy',
        label: { en: 'Pharmacy', te: 'ఫార్మసీ' },
        isSupportService: true,
      },
      {
        slug: 'x-ray',
        routeKey: 'facilities',
        href: '/facilities#x-ray',
        label: { en: 'X-ray', te: 'ఎక్స్-రే' },
        isSupportService: true,
      },
    ],
  },
];

export const PATIENT_GUIDE_NAV_ITEMS: ReadonlyArray<NavItem> = [
  {
    key: 'appointment-info',
    routeKey: 'appointments',
    href: '/appointments',
    label: { en: 'Request an Appointment', te: 'అపాయింట్మెంట్ అభ్యర్థన' },
    description: {
      en: 'How OPD consultation requests and reception confirmations work.',
      te: 'ఓపీడీ అపాయింట్‌మెంట్ అభ్యర్థన మరియు రిసెప్షన్ ధృవీకరణ వివరాలు.',
    },
  },
  {
    key: 'track-appointment',
    routeKey: 'appointmentStatus',
    href: '/appointments/status',
    label: { en: 'Track Appointment', te: 'అపాయింట్మెంట్ స్థితిని తెలుసుకోండి' },
    description: {
      en: 'Check request status, confirmation timing, or reschedule options.',
      te: 'అపాయింట్మెంట్ స్థితి, ఖరారైన సమయం లేదా మార్పు ఎంపికలను చూడండి.',
    },
  },
  {
    key: 'admission-guidance',
    routeKey: 'admission',
    href: '/admission',
    label: { en: 'Hospital Admission Guidance', te: 'అడ్మిషన్ మార్గదర్శకాలు' },
    description: {
      en: 'Preparation notes for planned inpatient admission and attendants.',
      te: 'ఆసుపత్రి అడ్మిషన్ మరియు సహాయకుల కోసం మార్గదర్శకాలు.',
    },
  },
  {
    key: 'visitor-info',
    routeKey: 'patientGuide',
    href: '/patient-guide',
    label: { en: 'Patient and Visitor Information', te: 'రోగులు & సందర్శకుల సమాచారం' },
    description: {
      en: 'Guidance for patients and attendants visiting Tirupati campus.',
      te: 'ఆసుపత్రికి వచ్చే రోగులు మరియు కుటుంబ సభ్యుల కోసం సమాచారం.',
    },
  },
  {
    key: 'insurance-billing',
    routeKey: 'insurance',
    href: '/insurance',
    label: { en: 'Insurance and Billing Enquiries', te: 'ఇన్సూరెన్స్ & బిల్లింగ్ వివరాలు' },
    description: {
      en: 'Billing desk support and reception verification steps.',
      te: 'బిల్లింగ్ మరియు ఇన్సూరెన్స్ విచారణ సహాయం.',
    },
  },
  {
    key: 'hospital-facilities',
    routeKey: 'facilities',
    href: '/facilities',
    label: { en: 'Hospital Facilities', te: 'ఆసుపత్రి సౌకర్యాలు' },
    description: {
      en: 'Inpatient beds, ICU care, Pharmacy, and X-ray overview.',
      te: 'పడకలు, ఐసీయూ, ఫార్మసీ మరియు ఎక్స్-రే సౌకర్యాల వివరాలు.',
    },
  },
  {
    key: 'faq',
    routeKey: 'faq',
    href: '/faq',
    label: { en: 'Frequently Asked Questions', te: 'తరచుగా అడిగే ప్రశ్నలు' },
    description: {
      en: 'Answers on OPD timings, emergency contact, and appointments.',
      te: 'ఓపీడీ వేళలు మరియు అపాయింట్‌మెంట్ సాధారణ ప్రశ్నలు.',
    },
  },
  {
    key: 'contact-directions',
    routeKey: 'contact',
    href: '/contact',
    label: { en: 'Contact and Directions', te: 'సంప్రదింపు & చిరునామా' },
    description: {
      en: "Directions to Reddy and Reddy's Colony, Tirupati.",
      te: 'తిరుపతి రెడ్డి అండ్ రెడ్డిస్ కాలనీ చిరునామా మరియు మార్గం.',
    },
  },
];

export const FOOTER_EXPLORE_LINKS: ReadonlyArray<NavItem> = [
  {
    key: 'footer-about',
    routeKey: 'about',
    href: '/about',
    label: { en: 'About Elite Hospital', te: 'ఎలైట్ హాస్పిటల్ గురించి' },
  },
  {
    key: 'footer-specialities',
    routeKey: 'specialities',
    href: '/specialities',
    label: { en: 'Our Specialities', te: 'మా వైద్య విభాగాలు' },
  },
  {
    key: 'footer-doctors',
    routeKey: 'doctors',
    href: '/doctors',
    label: { en: 'Find a Doctor', te: 'వైద్యులను కనుగొనండి' },
  },
  {
    key: 'footer-treatments',
    routeKey: 'treatments',
    href: '/treatments',
    label: { en: 'Treatments', te: 'చికిత్సలు' },
  },
  {
    key: 'footer-facilities',
    routeKey: 'facilities',
    href: '/facilities',
    label: { en: 'Hospital Facilities', te: 'ఆసుపత్రి సౌకర్యాలు' },
  },
  {
    key: 'footer-contact',
    routeKey: 'contact',
    href: '/contact',
    label: { en: 'Contact', te: 'సంప్రదించండి' },
  },
];

export const FOOTER_PATIENT_ASSISTANCE_LINKS: ReadonlyArray<NavItem> = [
  {
    key: 'footer-book',
    routeKey: 'appointments',
    href: '/appointments',
    label: { en: 'Book an Appointment', te: 'అపాయింట్‌మెంట్ బుక్ చేయండి' },
  },
  {
    key: 'footer-status',
    routeKey: 'appointmentStatus',
    href: '/appointments/status',
    label: { en: 'Appointment Status', te: 'అపాయింట్‌మెంట్ స్థితి' },
  },
  {
    key: 'footer-patient-guide',
    routeKey: 'patientGuide',
    href: '/patient-guide',
    label: { en: 'Patient Guide', te: 'రోగుల మార్గదర్శి' },
  },
  {
    key: 'footer-insurance',
    routeKey: 'insurance',
    href: '/insurance',
    label: { en: 'Insurance Enquiries', te: 'ఇన్సూరెన్స్ సమాచారం' },
  },
  {
    key: 'footer-faq',
    routeKey: 'faq',
    href: '/faq',
    label: { en: 'Frequently Asked Questions', te: 'తరచుగా అడిగే ప్రశ్నలు' },
  },
];

export const FOOTER_LEGAL_LINKS: ReadonlyArray<NavItem> = [
  {
    key: 'footer-privacy',
    routeKey: 'privacy',
    href: '/privacy-policy',
    label: { en: 'Privacy Policy', te: 'గోప్యతా విధానం' },
  },
  {
    key: 'footer-terms',
    routeKey: 'terms',
    href: '/terms-and-conditions',
    label: { en: 'Terms of Use', te: 'నిబంధనలు మరియు షరతులు' },
  },
];

export const ADMIN_NAV: ReadonlyArray<NavItem> = [
  {
    key: 'admin-overview',
    routeKey: 'admin',
    href: '/admin',
    label: {
      en: 'Security & Access Boundary',
      te: 'భద్రత & యాక్సెస్',
    },
  },
];

export function isRouteAvailable(routeKey: string): boolean {
  const definition = getRouteDefinition(routeKey);
  return Boolean(definition && definition.status !== 'scheduled');
}

/**
 * Matches current Next.js pathname cleanly on segment boundaries so `/specialities/orthopaedics`
 * highlights `/specialities` without falsely activating unrelated prefixes.
 */
export function isPathActive(currentPathname: string, targetHref: string): boolean {
  const cleanTarget = targetHref.split('#')[0] ?? '/';
  if (cleanTarget === '/') {
    return currentPathname === '/';
  }
  return (
    currentPathname === cleanTarget || currentPathname.startsWith(`${cleanTarget}/`)
  );
}
