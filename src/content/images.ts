import type { HospitalImageAsset, ImageCategory } from '@/types/hospital';

function createPendingHospitalAsset(
  config: Pick<
    HospitalImageAsset,
    | 'id'
    | 'category'
    | 'title'
    | 'alt'
    | 'caption'
    | 'width'
    | 'height'
    | 'aspectRatio'
    | 'focalPoint'
    | 'preferredCrop'
    | 'consentStatus'
    | 'intendedDisplayLocation'
    | 'purpose'
    | 'priorityEligible'
    | 'editorialFallbackTitle'
    | 'editorialFallbackSubtitle'
    | 'internalLaunchNote'
  >,
): HospitalImageAsset {
  return {
    ...config,
    src: null,
    sourceKind: 'pending',
    ownershipAndLicense: 'Elite Hospital, Tirupati — asset verification pending',
    verificationStatus: 'missing_asset',
    variants: [],
    lastReviewDate: null,
  };
}

function createIllustrativeMedicalAsset(
  config: Pick<
    HospitalImageAsset,
    | 'id'
    | 'category'
    | 'title'
    | 'alt'
    | 'caption'
    | 'width'
    | 'height'
    | 'aspectRatio'
    | 'focalPoint'
    | 'preferredCrop'
    | 'intendedDisplayLocation'
    | 'purpose'
    | 'priorityEligible'
    | 'editorialFallbackTitle'
    | 'editorialFallbackSubtitle'
    | 'internalLaunchNote'
  > & { readonly src: string },
): HospitalImageAsset {
  return {
    ...config,
    sourceKind: 'licensed_medical_stock',
    ownershipAndLicense:
      'Illustrative medical consultation visual created for Elite Hospital, Tirupati (illustrative scene only — not a photograph of specific Elite Hospital staff or rooms)',
    verificationStatus: 'verified',
    consentStatus: 'not_applicable',
    publicationApproved: true,
    variants: [
      {
        format: 'webp',
        width: config.width,
        height: config.height,
        src: config.src,
      },
    ],
    lastReviewDate: '2026-11-26',
  };
}

/**
 * Central Image Asset Registry for Elite Hospital, Tirupati (37 curated placements).
 *
 * Strictly zero fabricated paths or unapproved external URLs are included.
 * Public fallback copy uses calm architectural & clinical phrasing without exposing
 * internal "missing asset" or "placeholder" terminology.
 */
export const HOSPITAL_IMAGE_REGISTRY: ReadonlyArray<HospitalImageAsset> = [
  createPendingHospitalAsset({
    id: 'img-hospital-exterior',
    category: 'hospital_exterior',
    title: {
      en: 'Elite Hospital Exterior Facade',
      te: 'ఎలైట్ హాస్పిటల్ బాహ్య దృశ్యం',
    },
    alt: {
      en: "Exterior view of Elite Hospital at Reddy and Reddy's Colony, Tirupati",
      te: 'తిరుపతి రెడ్డి అండ్ రెడ్డిస్ కాలనీలోని ఎలైట్ హాస్పిటల్ భవనం',
    },
    caption: {
      en: "Elite Hospital campus in Reddy and Reddy's Colony, Tirupati.",
      te: 'రెడ్డి అండ్ రెడ్డిస్ కాలనీ, తిరుపతిలోని ఎలైట్ హాస్పిటల్ ప్రాంగణం.',
    },
    width: 1600,
    height: 1000,
    aspectRatio: '16:10',
    focalPoint: 'center',
    preferredCrop: 'editorial_wide',
    consentStatus: 'not_applicable',
    intendedDisplayLocation: 'Homepage hero, About, Contact',
    purpose: 'Primary authentic exterior landmark for Tirupati patients',
    priorityEligible: true,
    editorialFallbackTitle: {
      en: 'Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్, తిరుపతి',
    },
    editorialFallbackSubtitle: {
      en: "Plot No. 10-14-576/6, Reddy and Reddy's Colony · Tirupati 517501",
      te: 'రెడ్డి అండ్ రెడ్డిస్ కాలనీ · తిరుపతి 517501',
    },
    internalLaunchNote: 'Capture daylight exterior photo preserving authentic Elite Hospital signage.',
  }),
  createPendingHospitalAsset({
    id: 'img-hospital-signage',
    category: 'hospital_signage',
    title: {
      en: 'Elite Hospital Campus Signage',
      te: 'ఎలైట్ హాస్పిటల్ నామఫలకం',
    },
    alt: {
      en: 'Main entrance signage identifying Elite Hospital in Tirupati',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ ప్రధాన నామఫలకం',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'center',
    preferredCrop: 'landscape',
    consentStatus: 'not_applicable',
    intendedDisplayLocation: 'Contact & Directions, About',
    purpose: 'Helps first-time visitors identify the building from the street',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Campus Arrival Guide',
      te: 'ఆసుపత్రి ప్రవేశ మార్గదర్శి',
    },
    editorialFallbackSubtitle: {
      en: "Reddy and Reddy's Colony · Tirupati, Andhra Pradesh 517501",
      te: 'రెడ్డి అండ్ రెడ్డిస్ కాలనీ · తిరుపతి, ఆంధ్రప్రదేశ్ 517501',
    },
    internalLaunchNote: 'Photograph clear street-facing hospital name board without alterations.',
  }),
  createPendingHospitalAsset({
    id: 'img-hospital-entrance',
    category: 'hospital_entrance',
    title: {
      en: 'Main Entrance & Patient Arrival',
      te: 'ప్రధాన ద్వారం & రోగుల ప్రవేశ మార్గం',
    },
    alt: {
      en: 'Patient arrival and wheelchair-accessible entrance at Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ ప్రధాన ప్రవేశ ద్వారం',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'center',
    preferredCrop: 'landscape',
    consentStatus: 'not_applicable',
    intendedDisplayLocation: 'Emergency & Patient Guide pages',
    purpose: 'Shows calm drop-off and patient arrival zone',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Campus Patient Arrival',
      te: 'ఆసుపత్రి ప్రవేశ సహాయం',
    },
    editorialFallbackSubtitle: {
      en: 'General hospital reception on 077998 10077',
      te: 'సాధారణ రిసెప్షన్ ఫోన్: 077998 10077',
    },
    internalLaunchNote: 'Photograph main entrance ramp and emergency access bay.',
  }),
  createPendingHospitalAsset({
    id: 'img-reception-waiting',
    category: 'reception_waiting',
    title: {
      en: 'Reception & OPD Desk',
      te: 'రిసెప్షన్ & ఓపీడీ విభాగం',
    },
    alt: {
      en: 'OPD reception desk at Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ ఓపీడీ రిసెప్షన్',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'center',
    preferredCrop: 'landscape',
    consentStatus: 'pending_consent',
    intendedDisplayLocation: 'About, Appointments, Patient Guide',
    purpose: 'Demonstrates welcoming reception check-in experience',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'OPD Reception & Registration',
      te: 'ఓపీడీ రిసెప్షన్ & నమోదు',
    },
    editorialFallbackSubtitle: {
      en: 'Monday to Saturday · Morning 9:30 AM – 1:30 PM · Evening 4:00 PM – 7:30 PM',
      te: 'సోమవారం నుండి శనివారం · ఉదయం 9:30–1:30 · సాయంత్రం 4:00–7:30',
    },
    internalLaunchNote: 'Obtain staff consent if reception personnel are visible.',
  }),
  createPendingHospitalAsset({
    id: 'img-waiting-lounge',
    category: 'reception_waiting',
    title: {
      en: 'Patient & Attendant Waiting Lounge',
      te: 'రోగులు & సహాయకులు వేచి ఉండే ప్రదేశం',
    },
    alt: {
      en: 'Calm patient and attendant seating area inside Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ లోని వేచి ఉండే ప్రదేశం',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'center',
    preferredCrop: 'landscape',
    consentStatus: 'not_applicable',
    intendedDisplayLocation: 'Patient Guide, Facilities',
    purpose: 'Highlights clean, comfortable seating for families and senior citizens',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Patient & Family Waiting Area',
      te: 'రోగులు మరియు కుటుంబ సభ్యుల విశ్రాంతి ప్రాంతం',
    },
    editorialFallbackSubtitle: {
      en: 'Accessible seating designed for elderly patients and attendants',
      te: 'వృద్ధులు మరియు సహాయకులకు సౌకర్యవంతమైన వసతి',
    },
    internalLaunchNote: 'Shoot empty or consent-cleared seating area in soft daylight.',
  }),
  createPendingHospitalAsset({
    id: 'img-patient-rooms',
    category: 'patient_rooms',
    title: {
      en: 'Inpatient Care Rooms',
      te: 'ఇన్‌పేషెంట్ గదులు',
    },
    alt: {
      en: 'Inpatient ward and recovery room inside Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ లోని ఇన్‌పేషెంట్ వార్డు గది',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'center',
    preferredCrop: 'landscape',
    consentStatus: 'not_applicable',
    intendedDisplayLocation: 'Facilities, Patient Guide',
    purpose: 'Illustrates clean, restful inpatient accommodation',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Patient Wards & Inpatient Care',
      te: 'ఇన్‌పేషెంట్ చికిత్స గదులు',
    },
    editorialFallbackSubtitle: {
      en: 'Inpatient care guidance confirmed via hospital reception',
      te: 'ఇన్‌పేషెంట్ గదుల వివరాలు రిసెప్షన్ ద్వారా నిర్ధారించబడతాయి',
    },
    internalLaunchNote: 'Photograph sanitized unoccupied patient room.',
  }),
  createPendingHospitalAsset({
    id: 'img-icu-facilities',
    category: 'icu_facilities',
    title: {
      en: 'Intensive Care Unit (ICU)',
      te: 'ఇంటెన్సివ్ కేర్ యూనిట్ (ICU)',
    },
    alt: {
      en: 'Intensive Care Unit monitoring facility at Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ లోని ఐసీయూ విభాగం',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'center',
    preferredCrop: 'landscape',
    consentStatus: 'not_applicable',
    intendedDisplayLocation: 'Facilities, Emergency',
    purpose: 'Presents critical care readiness accurately',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Intensive Care Unit',
      te: 'ఇంటెన్సివ్ కేర్ యూనిట్ (ICU)',
    },
    editorialFallbackSubtitle: {
      en: 'Critical care admission details confirmed directly via reception',
      te: 'ఐసీయూ అడ్మిషన్ వివరాల కోసం రిసెప్షన్‌ను సంప్రదించండి',
    },
    internalLaunchNote: 'Requires clinical director clearance; ensure zero patient privacy exposure.',
  }),
  createPendingHospitalAsset({
    id: 'img-medical-equipment',
    category: 'medical_equipment',
    title: {
      en: 'Clinical Care & Monitoring Equipment',
      te: 'వైద్య పరికరాలు & పర్యవేక్షణ',
    },
    alt: {
      en: 'Clinical monitoring and diagnostic equipment inside Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ లోని వైద్య పర్యవేక్షణ పరికరాలు',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'center',
    preferredCrop: 'landscape',
    consentStatus: 'not_applicable',
    intendedDisplayLocation: 'Facilities, Gallery',
    purpose: 'Authentic representation of actual on-campus clinical equipment',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Clinical Care Support',
      te: 'క్లినికల్ సంరక్షణ సదుపాయాలు',
    },
    editorialFallbackSubtitle: {
      en: 'Equipped diagnostic and inpatient monitoring support',
      te: 'రోగ నిర్ధారణ మరియు పర్యవేక్షణ సహాయం',
    },
    internalLaunchNote: 'Only photograph verified hospital-owned equipment.',
  }),
  createPendingHospitalAsset({
    id: 'img-medical-consultations',
    category: 'medical_consultations',
    title: {
      en: 'Outpatient Consultation Room',
      te: 'ఓపీడీ వైద్య సంప్రదింపు గది',
    },
    alt: {
      en: 'Doctor consultation room at Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ లోని వైద్య సంప్రదింపు గది',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    consentStatus: 'pending_consent',
    intendedDisplayLocation: 'Homepage consultation section, Appointments',
    purpose: 'Communicates attentive, calm doctor-patient conversation',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Specialist OPD Consultations',
      te: 'వైద్య నిపుణుల ఓపీడీ సంప్రదింపులు',
    },
    editorialFallbackSubtitle: {
      en: 'Focused doctor consultations across 8 clinical departments',
      te: '8 వైద్య విభాగాలలో వ్యక్తిగత వైద్య సంప్రదింపులు',
    },
    internalLaunchNote: 'Obtain signed consent from participating clinician/model.',
  }),
  createPendingHospitalAsset({
    id: 'img-hospital-team',
    category: 'hospital_team',
    title: {
      en: 'Hospital Nursing & Care Team',
      te: 'ఆసుపత్రి నర్సింగ్ & సంరక్షణ బృందం',
    },
    alt: {
      en: 'Nursing and clinical care staff at Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ వైద్య మరియు నర్సింగ్ బృందం',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    consentStatus: 'pending_consent',
    intendedDisplayLocation: 'About, Homepage care values',
    purpose: 'Highlights human warmth and care team collaboration',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Caring Hands. Curing Hearts.',
      te: 'సంరక్షించే చేతులు. స్వస్థత చేకూర్చే హృదయాలు.',
    },
    editorialFallbackSubtitle: {
      en: 'Dedicated clinical and reception support in Tirupati',
      te: 'తిరుపతిలో నిబద్ధతతో కూడిన వైద్య మరియు సహాయక సేవలు',
    },
    internalLaunchNote: 'Obtain signed staff consent prior to publication.',
  }),
  createPendingHospitalAsset({
    id: 'img-pharmacy',
    category: 'pharmacy',
    title: {
      en: 'On-Campus Pharmacy',
      te: 'ఆసుపత్రి ఫార్మసీ',
    },
    alt: {
      en: 'In-house hospital pharmacy counter at Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ లోని ఫార్మసీ విభాగం',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'center',
    preferredCrop: 'landscape',
    consentStatus: 'not_applicable',
    intendedDisplayLocation: 'Facilities, Treatments & Services',
    purpose: 'Shows convenient on-campus prescription dispensing',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Hospital Pharmacy',
      te: 'ఫార్మసీ (మందుల విభాగం)',
    },
    editorialFallbackSubtitle: {
      en: 'On-campus prescription dispensing for outpatients and inpatients',
      te: 'ఓపీడీ మరియు ఇన్‌పేషెంట్ రోగుల కోసం మందుల విభాగం',
    },
    internalLaunchNote: 'Capture clean pharmacy counter without showing patient prescriptions.',
  }),
  createPendingHospitalAsset({
    id: 'img-radiology-xray',
    category: 'radiology_xray',
    title: {
      en: 'X-ray Diagnostic Service',
      te: 'ఎక్స్-రే రోగ నిర్ధారణ విభాగం',
    },
    alt: {
      en: 'On-site X-ray imaging facility at Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ ఎక్స్-రే విభాగం',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'center',
    preferredCrop: 'landscape',
    consentStatus: 'not_applicable',
    intendedDisplayLocation: 'Facilities, Orthopaedics, Treatments',
    purpose: 'Documents listed on-site radiographic service',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Diagnostic X-ray',
      te: 'ఎక్స్-రే సేవలు',
    },
    editorialFallbackSubtitle: {
      en: 'On-site imaging support for orthopaedic and medical assessment',
      te: 'ఆర్థోపెడిక్ మరియు సాధారణ వైద్య పరీక్షల కోసం ఎక్స్-రే',
    },
    internalLaunchNote: 'Photograph verified hospital X-ray room.',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-spec-orthopaedics',
    category: 'orthopaedics',
    src: '/images/specialities/orthopaedics-consultation.webp',
    title: { en: 'Orthopaedics Department', te: 'ఆర్థోపెడిక్స్ విభాగం' },
    alt: {
      en: 'Illustrative consultation showing an Indian orthopaedic specialist explaining a knee joint anatomical model to a patient',
      te: 'మోకాలి కీలు నమూనాతో ఆర్థోపెడిక్ సంప్రదింపును చూపే నమూనా వైద్య చిత్రం',
    },
    caption: {
      en: 'Illustrative orthopaedic consultation — confirm consultant availability with reception on 077998 10077.',
      te: 'నమూనా ఆర్థోపెడిక్ సంప్రదింపు చిత్రం — వైద్యుల వేళల కోసం 077998 10077 కు కాల్ చేయండి.',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Homepage Specialities, Specialities: Orthopaedics',
    purpose: 'Illustrative educational scene for orthopaedic bone and joint consultations',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Orthopaedics',
      te: 'ఆర్థోపెడిక్స్ (ఎముకలు & కీళ్ల వైద్యం)',
    },
    editorialFallbackSubtitle: {
      en: 'Bone, joint, and mobility consultations',
      te: 'ఎముకలు, కీళ్లు మరియు కదలిక సంరక్షణ',
    },
    internalLaunchNote: 'Illustrative WebP consultation image integrated (960x640).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-spec-gynaecology',
    category: 'gynaecology',
    src: '/images/specialities/gynaecology-consultation.webp',
    title: { en: 'Gynaecology and Obstetrics', te: 'గైనకాలజీ మరియు ప్రసూతి విభాగం' },
    alt: {
      en: 'Illustrative consultation showing an Indian female doctor speaking respectfully with an expectant mother',
      te: 'గర్భిణీతో మహిళా ప్రసూతి వైద్య నిపుణురాలు మాట్లాడుతున్న నమూనా సంప్రదింపు చిత్రం',
    },
    caption: {
      en: 'Illustrative maternal & women’s health consultation — confirm OPD timings with reception.',
      te: 'నమూనా మాతృ మరియు మహిళా ఆరోగ్య సంప్రదింపు చిత్రం — ఓపీడీ వేళల కోసం రిసెప్షన్‌ను సంప్రదించండి.',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Homepage Specialities, Specialities: Gynaecology & Obstetrics',
    purpose: 'Illustrative outpatient consultation scene for women’s health and maternity care',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Gynaecology and Obstetrics',
      te: 'గైనకాలజీ మరియు ప్రసూతి విభాగం',
    },
    editorialFallbackSubtitle: {
      en: 'Maternal care, antenatal OPD, and women’s health',
      te: 'మాతృ సంరక్షణ మరియు మహిళా ఆరోగ్య సేవలు',
    },
    internalLaunchNote: 'Illustrative WebP consultation image integrated (960x640); shared with maternity treatment view.',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-spec-general-medicine',
    category: 'general_medicine',
    src: '/images/specialities/general-medicine-consultation.webp',
    title: { en: 'General Medicine', te: 'జనరల్ మెడిసిన్ విభాగం' },
    alt: {
      en: 'Illustrative outpatient consultation showing an Indian physician measuring blood pressure',
      te: 'రక్తపోటు పరీక్షిస్తూ వైద్య సంప్రదింపు చేస్తున్న నమూనా జనరల్ మెడిసిన్ చిత్రం',
    },
    caption: {
      en: 'Illustrative general medicine consultation — call 077998 10077 for OPD guidance.',
      te: 'నమూనా జనరల్ మెడిసిన్ సంప్రదింపు చిత్రం — ఓపీడీ వివరాలకు 077998 10077 కు కాల్ చేయండి.',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Specialities directory hero, Homepage Specialities, General Medicine',
    purpose: 'Illustrative adult internal medicine consultation visual',
    priorityEligible: true,
    editorialFallbackTitle: {
      en: 'General Medicine',
      te: 'జనరల్ మెడిసిన్',
    },
    editorialFallbackSubtitle: {
      en: 'Primary internal medicine and chronic care OPD',
      te: 'ప్రాథమిక వైద్యం మరియు దీర్ఘకాలిక ఆరోగ్య సంరక్షణ',
    },
    internalLaunchNote: 'Illustrative WebP consultation image integrated (960x640).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-spec-dermatology',
    category: 'dermatology',
    src: '/images/specialities/dermatology-consultation.webp',
    title: { en: 'Dermatology', te: 'డెర్మటాలజీ విభాగం' },
    alt: {
      en: 'Illustrative consultation showing an Indian dermatologist examining forearm skin with a dermatoscope',
      te: 'డెర్మటోస్కోప్‌తో చర్మ పరీక్ష చేస్తున్న నమూనా డెర్మటాలజీ సంప్రదింపు చిత్రం',
    },
    caption: {
      en: 'Illustrative dermatology consultation — clinical assessment varies per patient.',
      te: 'నమూనా డెర్మటాలజీ సంప్రదింపు చిత్రం — వ్యక్తిగత పరీక్ష ఆధారంగా చికిత్స ఉంటుంది.',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Homepage Specialities, Specialities: Dermatology',
    purpose: 'Illustrative skin and allergy outpatient care visual',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Dermatology',
      te: 'డెర్మటాలజీ (చర్మ వైద్యం)',
    },
    editorialFallbackSubtitle: {
      en: 'Clinical skin, hair, and allergy care',
      te: 'చర్మం, జుట్టు మరియు అలర్జీ వైద్య సంరక్షణ',
    },
    internalLaunchNote: 'Illustrative WebP consultation image integrated (960x640).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-spec-endocrinology',
    category: 'endocrinology',
    src: '/images/specialities/endocrinology-consultation.webp',
    title: { en: 'Endocrinology', te: 'ఎండోక్రైనాలజీ విభాగం' },
    alt: {
      en: 'Illustrative consultation showing an Indian specialist explaining blood glucose management with a patient',
      te: 'మధుమేహ నియంత్రణ గురించి వివరిస్తున్న నమూనా ఎండోక్రైనాలజీ సంప్రదింపు చిత్రం',
    },
    caption: {
      en: 'Illustrative endocrine & metabolic care consultation — confirm specialist hours with reception.',
      te: 'నమూనా ఎండోక్రైనాలజీ సంప్రదింపు చిత్రం — వైద్యుల వేళల కోసం రిసెప్షన్‌ను సంప్రదించండి.',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Homepage Specialities, Specialities: Endocrinology',
    purpose: 'Illustrative diabetes, thyroid, and endocrine consultation scene',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Endocrinology',
      te: 'ఎండోక్రైనాలజీ (మధుమేహం & థైరాయిడ్)',
    },
    editorialFallbackSubtitle: {
      en: 'Diabetes, thyroid, and metabolic consultation care',
      te: 'మధుమేహం, థైరాయిడ్ మరియు హార్మోన్ సంరక్షణ',
    },
    internalLaunchNote: 'Illustrative WebP consultation image integrated (960x640).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-spec-physiotherapy',
    category: 'physiotherapy',
    src: '/images/specialities/physiotherapy-rehabilitation.webp',
    title: { en: 'Physiotherapy & Rehabilitation', te: 'ఫిజియోథెరపీ విభాగం' },
    alt: {
      en: 'Illustrative rehabilitation session showing an Indian physiotherapist guiding a supervised knee mobility exercise',
      te: 'సూపర్వైజ్డ్ కీళ్ల వ్యాయామాన్ని చూపే నమూనా ఫిజియోథెరపీ చిత్రం',
    },
    caption: {
      en: 'Illustrative supervised physiotherapy exercise — programmes are tailored after clinical review.',
      te: 'నమూనా ఫిజియోథెరపీ చిత్రం — వైద్య పరీక్ష ఆధారంగా వ్యాయామ ప్రణాళిక రూపొందించబడుతుంది.',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Homepage Specialities, Specialities: Physiotherapy',
    purpose: 'Illustrative movement rehabilitation and supervised recovery visual',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Physiotherapy',
      te: 'ఫిజియోథెరపీ (భౌతిక చికిత్స)',
    },
    editorialFallbackSubtitle: {
      en: 'Post-operative recovery and mobility rehabilitation',
      te: 'శస్త్రచికిత్స అనంతర కదలికల పునరుద్ధరణ చికిత్స',
    },
    internalLaunchNote: 'Illustrative WebP rehabilitation image integrated (960x640); shared with Physical Therapy guide.',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-spec-psychiatry',
    category: 'psychiatry',
    src: '/images/specialities/psychiatry-consultation.webp',
    title: { en: 'Psychiatry', te: 'సైకియాట్రీ విభాగం' },
    alt: {
      en: 'Illustrative confidential consultation showing an Indian mental health clinician listening attentively to a patient',
      te: 'ప్రశాంత వాతావరణంలో నమూనా మానసిక ఆరోగ్య సంప్రదింపు చిత్రం',
    },
    caption: {
      en: 'Illustrative supportive consultation scene — patient privacy is strictly respected.',
      te: 'నమూనా మానసిక ఆరోగ్య సంప్రదింపు చిత్రం — రోగుల గోప్యతకు పూర్తి ప్రాధాన్యత ఉంటుంది.',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Homepage Specialities, Specialities: Psychiatry',
    purpose: 'Respectful, private consultation environment visual',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Psychiatry',
      te: 'సైకియాట్రీ (మానసిక ఆరోగ్యం)',
    },
    editorialFallbackSubtitle: {
      en: 'Confidential evaluation and supportive care',
      te: 'గోప్యమైన మరియు గౌరవప్రదమైన మానసిక ఆరోగ్య సహాయం',
    },
    internalLaunchNote: 'Illustrative WebP consultation image integrated (960x640); patient shown privately from back angle.',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-spec-rheumatology',
    category: 'rheumatology',
    src: '/images/specialities/rheumatology-consultation.webp',
    title: { en: 'Rheumatology', te: 'రుమటాలజీ విభాగం' },
    alt: {
      en: 'Illustrative consultation showing an Indian doctor gently examining an elderly patient’s hand joints',
      te: 'వృద్ధ రోగి చేతి కీళ్లను పరీక్షిస్తున్న నమూనా రుమటాలజీ సంప్రదింపు చిత్రం',
    },
    caption: {
      en: 'Illustrative rheumatology joint examination — confirm specialist availability on 077998 10077.',
      te: 'నమూనా రుమటాలజీ సంప్రదింపు చిత్రం — వైద్యుల అందుబాటు కోసం 077998 10077 కు కాల్ చేయండి.',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Homepage Specialities, Specialities: Rheumatology',
    purpose: 'Illustrative arthritis and joint care consultation visual',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Rheumatology',
      te: 'రుమటాలజీ (కీళ్లవాతం & ఆటోఇమ్యూన్)',
    },
    editorialFallbackSubtitle: {
      en: 'Arthritis and joint inflammation evaluation',
      te: 'కీళ్లవాతం మరియు వాపు సమస్యల వైద్య సంరక్షణ',
    },
    internalLaunchNote: 'Illustrative WebP consultation image integrated (960x640).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-treatment-joint-care',
    category: 'treatment_procedures',
    src: '/images/treatments/joint-care-consultation.webp',
    title: {
      en: 'Joint & Mobility Surgical Care',
      te: 'కీళ్ల శస్త్రచికిత్స & కదలిక సంరక్షణ',
    },
    alt: {
      en: 'Illustrative orthopaedic consultation showing joint alignment model discussion with patient and family member',
      te: 'రోగి మరియు కుటుంబ సభ్యులతో కీళ్ల చికిత్స గురించి చర్చిస్తున్న నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative orthopaedic evaluation scene — surgical eligibility requires specialist review.',
      te: 'నమూనా కీళ్ల చికిత్స సంప్రదింపు చిత్రం — శస్త్రచికిత్స అర్హత వైద్య పరీక్షపై ఆధారపడి ఉంటుంది.',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Treatments Hero & Hip, Knee & Joint Replacement',
    purpose: 'Educational concept visual for orthopaedic treatments',
    priorityEligible: true,
    editorialFallbackTitle: {
      en: 'Joint & Orthopaedic Care',
      te: 'కీళ్ల మరియు ఎముకల చికిత్స',
    },
    editorialFallbackSubtitle: {
      en: 'Hip Replacement · Knee Replacement · Joint Replacement',
      te: 'తుంటి, మోకాలి మరియు కీళ్ల మార్పిడి సంప్రదింపులు',
    },
    internalLaunchNote: 'Illustrative WebP joint care consultation image integrated (960x640).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-treatment-maternity',
    category: 'treatment_procedures',
    src: '/images/specialities/maternal-antenatal-care.webp',
    title: {
      en: 'Maternal & Obstetric Care',
      te: 'మాతృ మరియు ప్రసూతి సంరక్షణ',
    },
    alt: {
      en: 'Illustrative antenatal consultation showing an Indian obstetrician speaking warmly with an expectant mother and her family',
      te: 'గర్భిణీ మరియు కుటుంబంతో ప్రసూతి వైద్యురాలు మాట్లాడుతున్న నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative maternal care consultation — obstetric pathways depend on individual assessment.',
      te: 'నమూనా ప్రసూతి సంప్రదింపు చిత్రం — వ్యక్తిగత వైద్య పరీక్ష ఆధారంగా ప్రణాళిక ఉంటుంది.',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Treatments: Caesarean Delivery & Gynaecology supporting scene',
    purpose: 'Dedicated maternal care consultation visual (illustrative WebP)',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Maternal & Obstetric Support',
      te: 'ప్రసూతి సంరక్షణ విభాగం',
    },
    editorialFallbackSubtitle: {
      en: 'Caesarean Delivery & Gynaecology OPD guidance',
      te: 'సిజేరియన్ ప్రసవం మరియు గైనకాలజీ సంప్రదింపులు',
    },
    internalLaunchNote: 'Dedicated maternal antenatal WebP integrated (1200x800).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-treatment-rehabilitation',
    category: 'treatment_procedures',
    src: '/images/specialities/physiotherapy-rehabilitation.webp',
    title: {
      en: 'Rehabilitation & Physical Therapy',
      te: 'పునరుద్ధరణ & ఫిజికల్ థెరపీ',
    },
    alt: {
      en: 'Illustrative physical therapy session showing guided joint mobility exercise',
      te: 'మార్గదర్శక వ్యాయామాన్ని చూపే నమూనా ఫిజికల్ థెరపీ చిత్రం',
    },
    caption: {
      en: 'Illustrative rehabilitation exercise — supervised recovery plans vary per patient.',
      te: 'నమూనా ఫిజికల్ థెరపీ చిత్రం — రోగి పరిస్థితిని బట్టి చికిత్స మారుతుంది.',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Treatments: Physical Therapy',
    purpose: 'Rehabilitation support visual (reuses verified Physiotherapy illustration)',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Guided Physical Therapy',
      te: 'భౌతిక చికిత్స & పునరుద్ధరణ',
    },
    editorialFallbackSubtitle: {
      en: 'Structured recovery plans aligned with orthopaedic care',
      te: 'ఆర్థోపెడిక్ సంరక్షణతో కూడిన ఫిజియోథెరపీ సహాయం',
    },
    internalLaunchNote: 'Reuses physiotherapy-rehabilitation.webp (960x640) to avoid duplicate assets.',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-treatment-metabolic-surgical',
    category: 'treatment_procedures',
    src: '/images/treatments/surgical-consultation.webp',
    title: {
      en: 'Surgical & Restorative Procedures',
      te: 'శస్త్రచికిత్స & పునర్నిర్మాణ విధానాలు',
    },
    alt: {
      en: 'Illustrative consultation showing an Indian specialist discussing procedure planning calmly with an adult patient',
      te: 'శస్త్రచికిత్స ప్రణాళిక గురించి రోగితో వైద్యులు చర్చిస్తున్న నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative specialist consultation — clinical evaluation is required before any surgical procedure.',
      te: 'నమూనా శస్త్రచికిత్స సంప్రదింపు చిత్రం — ఏదైనా చికిత్సకు ముందు వ్యక్తిగత వైద్య పరీక్ష అవసరం.',
    },
    width: 960,
    height: 640,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Treatments: Bariatric Surgery, Plastic Surgery, Skin Grafting',
    purpose: 'Non-graphic general surgical consultation visual',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Specialist Surgical Consultation',
      te: 'శస్త్రచికిత్స నిపుణుల సంప్రదింపు',
    },
    editorialFallbackSubtitle: {
      en: 'Clinical evaluation required prior to any surgical procedure',
      te: 'శస్త్రచికిత్సకు ముందు వ్యక్తిగత వైద్య పరీక్ష అవసరం',
    },
    internalLaunchNote: 'Illustrative WebP consultation image integrated (960x640).',
  }),
  createPendingHospitalAsset({
    id: 'img-consultant-portrait-template',
    category: 'consultant_portraits',
    title: {
      en: 'Consultant Portrait Frame',
      te: 'వైద్య నిపుణుల చిత్రం',
    },
    alt: {
      en: 'Elite Hospital consultant portrait frame',
      te: 'ఎలైట్ హాస్పిటల్ వైద్య నిపుణుల చిత్రం',
    },
    width: 600,
    height: 750,
    aspectRatio: '4:5',
    focalPoint: 'top',
    preferredCrop: 'portrait',
    consentStatus: 'pending_consent',
    intendedDisplayLocation: 'Doctors directory & Doctor detail pages',
    purpose: 'Strict 4:5 portrait framing for verified Elite Hospital doctors',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Consultant Profile',
      te: 'వైద్య నిపుణుల ప్రొఫైల్',
    },
    editorialFallbackSubtitle: {
      en: 'Elite Hospital · Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ · తిరుపతి',
    },
    internalLaunchNote: 'Never publish without signed consultant consent and credential verification.',
  }),
  createPendingHospitalAsset({
    id: 'img-hospital-gallery-slot',
    category: 'hospital_gallery',
    title: {
      en: 'Hospital Campus & Care Spaces',
      te: 'ఆసుపత్రి ప్రాంగణం & సంరక్షణ గదులు',
    },
    alt: {
      en: 'Elite Hospital campus and clinical interior view in Tirupati',
      te: 'తిరుపతి ఎలైట్ హాస్పిటల్ ప్రాంగణ దృశ్యం',
    },
    width: 1200,
    height: 900,
    aspectRatio: '4:3',
    focalPoint: 'center',
    preferredCrop: 'landscape',
    consentStatus: 'pending_consent',
    intendedDisplayLocation: 'Hospital Gallery page',
    purpose: 'Curated real hospital photographs only',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Elite Hospital Campus, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్ ప్రాంగణం, తిరుపతి',
    },
    editorialFallbackSubtitle: {
      en: "Reddy and Reddy's Colony · Andhra Pradesh 517501",
      te: 'రెడ్డి అండ్ రెడ్డిస్ కాలనీ · ఆంధ్రప్రదేశ్ 517501',
    },
    internalLaunchNote: 'Populate solely with genuine Elite Hospital photographs.',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-treat-hip-replacement',
    category: 'treatment_procedures',
    src: '/images/treatments/hip-replacement-consultation.webp',
    title: {
      en: 'Hip Joint Replacement Consultation',
      te: 'తుంటి కీలు మార్పిడి సంప్రదింపు',
    },
    alt: {
      en: 'Illustrative orthopaedic consultation showing a doctor explaining an anatomical hip joint model to a patient',
      te: 'రోగికి తుంటి కీలు నమూనాను ఆర్థోపెడిక్ వైద్యులు వివరిస్తున్న నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative hip care consultation — surgical suitability requires individual orthopaedic assessment.',
      te: 'నమూనా తుంటి సంరక్షణ చిత్రం — చికిత్సా అర్హత వ్యక్తిగత వైద్య పరీక్షపై ఆధారపడి ఉంటుంది.',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Treatments: Hip Replacement & Orthopaedics supporting scene',
    purpose: 'Dedicated non-graphic hip replacement consultation visual',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Hip Joint Consultation',
      te: 'తుంటి కీలు సంప్రదింపు',
    },
    editorialFallbackSubtitle: {
      en: 'Orthopaedic review required before surgical decisions',
      te: 'వైద్య పరీక్ష తర్వాత మాత్రమే చికిత్స నిర్ణయించబడుతుంది',
    },
    internalLaunchNote: 'Illustrative hip consultation WebP integrated (1200x800).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-treat-knee-replacement',
    category: 'treatment_procedures',
    src: '/images/treatments/knee-replacement-consultation.webp',
    title: {
      en: 'Knee Replacement Consultation',
      te: 'మోకాలి కీలు మార్పిడి సంప్రదింపు',
    },
    alt: {
      en: 'Illustrative orthopaedic consultation showing an Indian doctor explaining a knee joint model to an elderly patient and caregiver',
      te: 'వృద్ధ రోగి మరియు కుటుంబ సభ్యుడికి మోకాలి కీలు నమూనాను వైద్యులు వివరిస్తున్న నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative knee care consultation — surgical options vary based on clinical findings.',
      te: 'నమూనా మోకాలి సంరక్షణ చిత్రం — వ్యక్తిగత పరీక్ష ఆధారంగా చికిత్స సూచించబడుతుంది.',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Treatments: Knee Replacement hero visual',
    purpose: 'Dedicated non-graphic knee replacement consultation visual',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Knee Joint Consultation',
      te: 'మోకాలి కీలు సంప్రదింపు',
    },
    editorialFallbackSubtitle: {
      en: 'Confirm specialist schedule and surgical suitability at reception',
      te: 'వైద్యుల సమయాల కోసం రిసెప్షన్‌ను సంప్రదించండి',
    },
    internalLaunchNote: 'Illustrative knee consultation WebP integrated (1200x800).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-treat-bariatric-surgery',
    category: 'treatment_procedures',
    src: '/images/treatments/bariatric-consultation.webp',
    title: {
      en: 'Bariatric & Weight Care Consultation',
      te: 'అధిక బరువు సంబంధిత సంప్రదింపు',
    },
    alt: {
      en: 'Illustrative clinical consultation showing an Indian doctor conversing calmly with an adult patient at an uncluttered desk',
      te: 'రోగితో వైద్యులు ప్రశాంతంగా చర్చిస్తున్న నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative metabolic consultation — nutritional and clinical review is required before surgery.',
      te: 'నమూనా సంప్రదింపు చిత్రం — శస్త్రచికిత్సకు ముందు పూర్తి వైద్య పరీక్ష అవసరం.',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Treatments: Bariatric Surgery hero visual',
    purpose: 'Respectful, non-graphic weight management consultation scene',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Metabolic & Bariatric Assessment',
      te: 'జీవక్రియ & బరువు సంప్రదింపు',
    },
    editorialFallbackSubtitle: {
      en: 'Provisional consultation guidance awaiting department confirmation',
      te: 'విభాగ నిర్ధారణ కోసం సాధారణ సంప్రదింపు సమాచారం',
    },
    internalLaunchNote: 'Illustrative bariatric consultation WebP integrated (1200x800).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-treat-skin-grafting',
    category: 'treatment_procedures',
    src: '/images/treatments/skin-grafting-consultation.webp',
    title: {
      en: 'Reconstructive Skin Consultation',
      te: 'పునర్నిర్మాణ చర్మ సంరక్షణ సంప్రదింపు',
    },
    alt: {
      en: 'Illustrative medical consultation showing a female Indian doctor explaining an educational layered skin block model',
      te: 'రోగికి చర్మ నిర్మాణ నమూనాను వైద్యురాలు వివరిస్తున్న నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative skin healing explanation — wound reconstruction depends on individual medical review.',
      te: 'నమూనా చర్మ సంరక్షణ చిత్రం — వ్యక్తిగత వైద్య పరీక్ష తర్వాతే చికిత్స నిర్ణయించబడుతుంది.',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Treatments: Skin Grafting hero visual',
    purpose: 'Non-graphic skin anatomy model consultation visual',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Skin Structure & Reconstructive Review',
      te: 'చర్మ పునర్నిర్మాణ సంప్రదింపు',
    },
    editorialFallbackSubtitle: {
      en: 'Individual clinical assessment required',
      te: 'వ్యక్తిగత వైద్య పరీక్ష అవసరం',
    },
    internalLaunchNote: 'Illustrative skin-grafting model consultation WebP integrated (1200x800).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-spec-general-medicine-support',
    category: 'medical_consultations',
    src: '/images/specialities/physician-stethoscope-care.webp',
    title: {
      en: 'General Physician Consultation Care',
      te: 'సాధారణ వైద్య సంప్రదింపు',
    },
    alt: {
      en: 'Illustrative consultation showing an Indian general physician examining a seated senior patient with a stethoscope',
      te: 'సీనియర్ రోగిని స్టెతస్కోప్‌తో పరీక్షిస్తున్న వైద్యుని నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative compassionate OPD examination scene — not a photograph of named Elite Hospital doctors.',
      te: 'నమూనా ఓపీడీ పరీక్ష చిత్రం — నిర్దిష్ట వైద్యుల ఫోటో కాదు.',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'General Medicine supporting & About compassionate care section',
    purpose: 'Compassionate physician-patient examination scene (illustrative WebP)',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'General Physician Assessment',
      te: 'జనరల్ మెడిసిన్ పరీక్ష',
    },
    editorialFallbackSubtitle: {
      en: 'Monday to Saturday outpatient visits',
      te: 'సోమవారం నుండి శనివారం వరకు ఓపీడీ సేవలు',
    },
    internalLaunchNote: 'Illustrative stethoscope examination WebP integrated (1200x800).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-spec-dermatology-support',
    category: 'medical_consultations',
    src: '/images/specialities/dermatology-skin-check.webp',
    title: {
      en: 'Dermatology Consultation Discussion',
      te: 'చర్మ వైద్య సంప్రదింపు చర్చ',
    },
    alt: {
      en: 'Illustrative dermatology discussion showing an Indian female doctor speaking with a smiling adult patient across an uncluttered desk',
      te: 'రోగితో చర్మ వైద్యురాలు మాట్లాడుతున్న నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative dermatology follow-up scene — skin guidance is tailored during in-person evaluation.',
      te: 'నమూనా చర్మ వైద్య సంప్రదింపు చిత్రం — ప్రత్యక్ష పరీక్ష తర్వాతే సలహా ఇవ్వబడుతుంది.',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Dermatology detail & Skin Grafting supporting section',
    purpose: 'Supporting dermatology conversation scene (illustrative WebP)',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Dermatology Care Guidance',
      te: 'చర్మ సంరక్షణ సంప్రదింపు',
    },
    editorialFallbackSubtitle: {
      en: 'Clinical review of skin, hair, and nail health',
      te: 'చర్మం, జుట్టు మరియు గోళ్ల ఆరోగ్య పరీక్ష',
    },
    internalLaunchNote: 'Illustrative dermatology support WebP integrated (1200x800).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-spec-physiotherapy-support',
    category: 'medical_consultations',
    src: '/images/specialities/shoulder-mobility-rehab.webp',
    title: {
      en: 'Shoulder Mobility Rehabilitation',
      te: 'భుజం కదలిక పునరుద్ధరణ వ్యాయామం',
    },
    alt: {
      en: 'Illustrative physiotherapy session showing an Indian therapist guiding shoulder elevation exercise with an adult patient',
      te: 'రోగికి భుజం వ్యాయామం చేయించడంలో సహాయపడుతున్న ఫిజియోథెరపిస్ట్ నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative supervised mobility exercise — therapy plans are individualised after assessment.',
      te: 'నమూనా ఫిజియోథెరపీ వ్యాయామ చిత్రం — వ్యక్తిగత మూల్యాంకనం తర్వాత ప్రణాళిక రూపొందించబడుతుంది.',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Physiotherapy, Knee Replacement & Physical Therapy supporting sections',
    purpose: 'Supporting supervised shoulder rehabilitation scene (illustrative WebP)',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Supervised Rehabilitation Session',
      te: 'పర్యవేక్షణలో పునరుద్ధరణ చికిత్స',
    },
    editorialFallbackSubtitle: {
      en: 'Guided mobility exercises tailored to recovery pace',
      te: 'కోలుకునే వేగానికి అనుగుణంగా వ్యాయామ మార్గదర్శనం',
    },
    internalLaunchNote: 'Illustrative shoulder rehab WebP integrated (1200x800).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-health-checkup-screening',
    category: 'medical_consultations',
    src: '/images/health-checkups/preventive-health-screening.webp',
    title: {
      en: 'Preventive Health Checkup Consultation',
      te: 'ముందస్తు ఆరోగ్య పరీక్షల సంప్రదింపు',
    },
    alt: {
      en: 'Illustrative preventive consultation showing an Indian doctor discussing checkup notes beside a stethoscope and BP cuff',
      te: 'స్టెతస్కోప్ మరియు బీపీ పరికరంతో ఆరోగ్య పరీక్షల గురించి రోగితో వైద్యురాలు మాట్లాడుతున్న నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative preventive consultation — specific available screening panels must be confirmed with reception.',
      te: 'నమూనా ముందస్తు ఆరోగ్య సంప్రదింపు చిత్రం — అందుబాటులో ఉన్న పరీక్షల వివరాలకు రిసెప్షన్‌ను సంప్రదించండి.',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Health Checkups Hero & Bariatric supporting consultation',
    purpose: 'Preventive health screening hero visual (illustrative WebP)',
    priorityEligible: true,
    editorialFallbackTitle: {
      en: 'Preventive Checkup Enquiry',
      te: 'ఆరోగ్య పరీక్షల విచారణ',
    },
    editorialFallbackSubtitle: {
      en: 'Confirm current availability with hospital reception',
      te: 'లభ్యత కోసం రిసెప్షన్‌కు కాల్ చేయండి',
    },
    internalLaunchNote: 'Illustrative health checkup screening WebP integrated (1200x800).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-health-checkup-glucose',
    category: 'medical_consultations',
    src: '/images/health-checkups/blood-glucose-monitoring.webp',
    title: {
      en: 'Blood Glucose Checkup Guidance',
      te: 'రక్తంలో చక్కెర పరీక్ష మార్గదర్శనం',
    },
    alt: {
      en: 'Illustrative preventive check showing an Indian clinician demonstrating an unlabelled glucometer gently beside an elderly patient hand',
      te: 'వృద్ధ రోగికి గ్లూకోమీటర్ పరీక్షను వివరిస్తున్న వైద్య సిబ్బంది నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative blood sugar monitoring scene — diagnostic advice is guided by an evaluating doctor.',
      te: 'నమూనా రక్త చక్కెర పరీక్ష చిత్రం — వైద్యుల సమీక్ష ఆధారంగా పరీక్షలు సూచించబడతాయి.',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Health Checkups Preventive Principles & Endocrinology supporting section',
    purpose: 'Supporting blood glucose checkup scene (illustrative WebP)',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Blood Glucose & Metabolic Checkup',
      te: 'చక్కెర స్థాయి పరీక్ష సంప్రదింపు',
    },
    editorialFallbackSubtitle: {
      en: 'Reviewed alongside personal medical history',
      te: 'వ్యక్తిగత ఆరోగ్య చరిత్రతో సమీక్షించబడుతుంది',
    },
    internalLaunchNote: 'Illustrative glucose check WebP integrated (1200x800).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-patient-guide-assistance',
    category: 'medical_consultations',
    src: '/images/patient-care/patient-guide-assistance.webp',
    title: {
      en: 'Patient & Family Visit Assistance',
      te: 'రోగులు మరియు కుటుంబ సహాయం',
    },
    alt: {
      en: 'Illustrative care scene showing an Indian nurse politely explaining hospital visit preparation notes to an elderly patient and family member',
      te: 'వృద్ధ రోగి మరియు కుటుంబ సభ్యులకు ఆసుపత్రి సందర్శన సూచనలను నర్సు వివరిస్తున్న నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative patient assistance scene — not a photograph of actual Elite Hospital staff or lounge rooms.',
      te: 'నమూనా రోగుల సహాయ చిత్రం — ఇది అసలు ఆసుపత్రి సిబ్బంది ఫోటో కాదు.',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Homepage Patient Support, Patient Guide Hero & Admission supporting section',
    purpose: 'Supporting patient and family visit preparation scene (illustrative WebP)',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Patient & Visitor Support',
      te: 'రోగులు & సందర్శకుల సహాయం',
    },
    editorialFallbackSubtitle: {
      en: 'Preparation notes, OPD registration, and family guidance',
      te: 'సందర్శనకు ముందు అవసరమైన సమాచారం మరియు మార్గదర్శనం',
    },
    internalLaunchNote: 'Illustrative patient guide WebP integrated (1200x800).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-appointments-welcome',
    category: 'medical_consultations',
    src: '/images/appointments/patient-welcome-consultation.webp',
    title: {
      en: 'Patient Welcome & Administrative Guidance',
      te: 'రోగుల స్వాగతం & పరిపాలన సహాయం',
    },
    alt: {
      en: 'Illustrative reception scene showing a coordinator warmly welcoming a visitor and elderly family member across an uncluttered desk',
      te: 'సందర్శకుడిని మరియు వృద్ధ తల్లిని డెస్క్ వద్ద ఆహ్వానిస్తున్న సమన్వయకర్త నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative reception & administrative coordination scene — not a photograph of the Tirupati front desk.',
      te: 'నమూనా రిసెప్షన్ సహాయ చిత్రం — తిరుపతి ఆసుపత్రి డెస్క్ ఫోటో కాదు.',
    },
    width: 1200,
    height: 800,
    aspectRatio: '3:2',
    focalPoint: 'top',
    preferredCrop: 'landscape',
    intendedDisplayLocation: 'Appointments intro panel & Insurance/Billing guidance Hero',
    purpose: 'Welcoming front-desk coordination visual without private monitors or logos',
    priorityEligible: false,
    editorialFallbackTitle: {
      en: 'Reception & Enquiry Support',
      te: 'రిసెప్షన్ & విచారణ సహాయం',
    },
    editorialFallbackSubtitle: {
      en: 'Clear scheduling and documentation coordination',
      te: 'సులభమైన షెడ్యూలింగ్ మరియు పత్రాల సహాయం',
    },
    internalLaunchNote: 'Illustrative welcome & coordination WebP integrated (1200x800).',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-home-hero-consultation',
    category: 'medical_consultations',
    src: '/images/specialities/physician-stethoscope-care.webp',
    title: {
      en: 'Illustrative Outpatient Consultation',
      te: 'నమూనా ఓపీడీ వైద్య సంప్రదింపు',
    },
    alt: {
      en: 'Illustrative doctor-patient consultation showing an Indian physician attentively examining an elderly patient with a stethoscope',
      te: 'వృద్ధ రోగిని స్టెతస్కోప్‌తో శ్రద్ధగా పరీక్షిస్తున్న భారతీయ వైద్యుని నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative doctor-patient consultation scene — not a photograph of actual Elite Hospital exterior or staff.',
      te: 'నమూనా వైద్య సంప్రదింపు చిత్రం — ఇది ఎలైట్ హాస్పిటల్ భవనం లేదా వైద్యుల అసలు ఫోటో కాదు.',
    },
    width: 1600,
    height: 1000,
    aspectRatio: '16:10',
    focalPoint: 'top',
    preferredCrop: 'editorial_wide',
    intendedDisplayLocation: 'Homepage hero visual (16:10 fallback until campus exterior photograph is supplied)',
    purpose: 'Compassionate Indian doctor-patient consultation hero visual with illustrative disclosure',
    priorityEligible: true,
    editorialFallbackTitle: {
      en: 'Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్, తిరుపతి',
    },
    editorialFallbackSubtitle: {
      en: "Plot No. 10-14-576/6, Reddy and Reddy's Colony · Tirupati 517501",
      te: 'ప్లాట్ నం. 10-14-576/6, రెడ్డి అండ్ రెడ్డిస్ కాలనీ · తిరుపతి 517501',
    },
    internalLaunchNote: 'Reuses physician-stethoscope-care.webp in 16:10 hero frame until real exterior photo is supplied.',
  }),
  createIllustrativeMedicalAsset({
    id: 'img-about-hero-assistance',
    category: 'medical_consultations',
    src: '/images/patient-care/patient-guide-assistance.webp',
    title: {
      en: 'Illustrative Patient Assistance',
      te: 'నమూనా రోగుల సహాయ దృశ్యం',
    },
    alt: {
      en: 'Illustrative patient assistance scene showing an Indian nurse calmly guiding an elderly patient and family member',
      te: 'వృద్ధ రోగికి మరియు కుటుంబానికి నర్సు మార్గదర్శనం చేస్తున్న నమూనా చిత్రం',
    },
    caption: {
      en: 'Illustrative healthcare patient-assistance scene — not a photograph of actual Elite Hospital campus or staff.',
      te: 'నమూనా రోగుల సహాయ చిత్రం — ఇది ఎలైట్ హాస్పిటల్ ప్రాంగణం లేదా సిబ్బంది అసలు ఫోటో కాదు.',
    },
    width: 1600,
    height: 1000,
    aspectRatio: '16:10',
    focalPoint: 'top',
    preferredCrop: 'editorial_wide',
    intendedDisplayLocation: 'About Hospital hero visual (16:10 fallback until campus entrance/exterior photograph is supplied)',
    purpose: 'Professional Indian patient-assistance hero visual with illustrative disclosure',
    priorityEligible: true,
    editorialFallbackTitle: {
      en: 'Elite Hospital, Tirupati',
      te: 'ఎలైట్ హాస్పిటల్, తిరుపతి',
    },
    editorialFallbackSubtitle: {
      en: "Plot No. 10-14-576/6, Reddy and Reddy's Colony · Tirupati 517501",
      te: 'ప్లాట్ నం. 10-14-576/6, రెడ్డి అండ్ రెడ్డిస్ కాలనీ · తిరుపతి 517501',
    },
    internalLaunchNote: 'Reuses patient-guide-assistance.webp in 16:10 About hero frame until real entrance/exterior photo is supplied.',
  }),
];

/**
 * Validates that an image `src` is safe for public rendering and does not point to
 * private storage endpoints, internal admin paths, or unsafe URI schemes.
 */
export function isSafePublicImageSrc(src: string | null | undefined): boolean {
  if (!src) {
    return false;
  }

  const trimmed = src.trim();
  if (!trimmed || /[\s\\]/.test(trimmed) || trimmed.includes('..')) {
    return false;
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('data:') ||
    lower.startsWith('javascript:') ||
    lower.startsWith('file:') ||
    lower.includes('r2.cloudflarestorage.com') ||
    lower.includes('/private/') ||
    lower.includes('/internal/') ||
    lower.includes('/admin/')
  ) {
    return false;
  }

  if (trimmed.startsWith('/images/') || trimmed.startsWith('/brand/')) {
    return true;
  }

  if (lower.startsWith('https://')) {
    return (
      !lower.includes('://localhost') &&
      !lower.includes('://127.0.0.1') &&
      !lower.includes('://0.0.0.0')
    );
  }

  return false;
}

/**
 * Enforces authenticity, verification, safe public source, and consent gates before an asset
 * may ever be rendered via Next.js Image.
 */
export function isImageAssetRenderable(asset: HospitalImageAsset): boolean {
  if (!isSafePublicImageSrc(asset.src)) {
    return false;
  }
  if (asset.verificationStatus !== 'verified') {
    return false;
  }
  if (asset.sourceKind === 'rejected' || asset.sourceKind === 'pending') {
    return false;
  }
  if (asset.consentStatus === 'pending_consent') {
    return false;
  }
  if (asset.publicationApproved === false) {
    return false;
  }
  return true;
}

export function isDecorativeOrIllustrativeAsset(asset: HospitalImageAsset): boolean {
  return (
    asset.sourceKind === 'decorative_brand' ||
    asset.sourceKind === 'licensed_medical_stock'
  );
}

export interface MissingAuthenticAssetRequirement {
  id: string;
  category: ImageCategory;
  intendedDisplayLocation: string;
  aspectRatio: string;
  priorityEligible: boolean;
}

export function getMissingAuthenticAssetRequirements(): ReadonlyArray<MissingAuthenticAssetRequirement> {
  return HOSPITAL_IMAGE_REGISTRY.filter((asset) => !isImageAssetRenderable(asset)).map(
    (asset) => ({
      id: asset.id,
      category: asset.category,
      intendedDisplayLocation: asset.intendedDisplayLocation,
      aspectRatio: asset.aspectRatio,
      priorityEligible: asset.priorityEligible,
    }),
  );
}

export function getImageAssetByCategory(
  category: ImageCategory,
): HospitalImageAsset | undefined {
  return HOSPITAL_IMAGE_REGISTRY.find((asset) => asset.category === category);
}

export function getImageAssetById(id: string): HospitalImageAsset | undefined {
  return HOSPITAL_IMAGE_REGISTRY.find((asset) => asset.id === id);
}
