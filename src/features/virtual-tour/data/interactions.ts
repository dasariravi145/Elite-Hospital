import type {
  NonInteractiveSafeguardItem,
  SceneInteractionId,
  SceneModuleKey,
  VerifiedSceneInteraction,
} from '../types';

/**
 * Evidence-backed interactive objects grounded strictly in the original
 * photographs in `reference-originals/`.
 *
 * Only the Waiting Corridor partition sliding door ("OPEN -> SLIDE DOOR" in
 * 100152.png) performs a physical animation, sliding strictly along its track
 * over an opaque privacy liner without exposing any unseen room.
 */
export const VERIFIED_SCENE_INTERACTIONS: ReadonlyArray<VerifiedSceneInteraction> = [
  {
    id: 'waiting-sliding-door',
    sceneModuleKeys: ['waiting-corridor'],
    kind: 'sliding-door',
    worldPosition: [-1.65, 1.5, 2.08],
    proximityRadius: 3.9,
    actionLabel: {
      en: 'Slide Partition Door',
      te: 'స్లైడింగ్ డోర్ కదల్చండి',
    },
    title: {
      en: 'Sliding Consultation Partition Door ("OPEN → SLIDE DOOR")',
      te: 'స్లైడింగ్ కన్సల్టేషన్ విభజన తలుపు',
    },
    sourceFilename: 'Screenshot 2026-12-18 100152.png',
    description: {
      en: 'Modular white-framed glazed door displaying an "OPEN → SLIDE DOOR" sticker on the corridor waist rail and monochrome prints above.',
      te: '"OPEN → SLIDE DOOR" స్టిక్కర్ మరియు మోనోక్రోమ్ చిత్రాలతో కూడిన గాజు విభజన తలుపు.',
    },
    boundaryNotice: {
      en: 'Slides strictly along the verified partition track over an opaque frosted privacy boundary; the room behind remains unphotographed and closed.',
      te: 'తలుపు వెనుక ఉన్న గదికి ఫోటో ఆధారాలు లేనందున అది మూసి ఉంచబడింది మరియు చూపబడదు.',
    },
  },
  {
    id: 'exterior-entrance-door',
    sceneModuleKeys: ['exterior-facade', 'entrance-porch'],
    kind: 'info-only',
    worldPosition: [0.45, 2.1, -0.78],
    proximityRadius: 7.5,
    actionLabel: {
      en: 'Inspect Main Entrance',
      te: 'ప్రధాన ప్రవేశం చూడండి',
    },
    title: {
      en: 'Raised Ground Entrance Doorway (Non-Opening)',
      te: 'ప్రధాన ప్రవేశ ద్వారం (తెరవబడదు)',
    },
    sourceFilename: 'Screenshot 2026-12-18 100732.png',
    description: {
      en: 'Dark-framed glass entrance doorway reached by reddish-brown tiled steps with a stainless-steel handrail and lime-green porch wall.',
      te: 'మెట్లు, స్టెయిన్‌లెస్ స్టీల్ హ్యాండ్‌రెయిల్ మరియు పచ్చని పోర్చ్ గోడతో కూడిన ప్రధాన గాజు ద్వారం.',
    },
    boundaryNotice: {
      en: 'Kept closed: the ground-floor reception interior behind this doorway is not independently photographed (reconstructed zones remain separate).',
      te: 'లోపలి రిసెప్షన్ ప్రాంతానికి ఫోటో ఆధారాలు లేనందున ఈ ద్వారం తెరవబడదు.',
    },
  },
  {
    id: 'exterior-main-signage',
    sceneModuleKeys: ['exterior-facade', 'entrance-porch'],
    kind: 'info-only',
    worldPosition: [0, 4.53, 0.27],
    proximityRadius: 11.5,
    actionLabel: {
      en: 'Inspect Hospital Fascia',
      te: 'సైన్‌బోర్డ్ వివరాలు చూడండి',
    },
    title: {
      en: 'Elite Hospital Main Fascia Signboard',
      te: 'ఎలైట్ హాస్పిటల్ ప్రధాన నామఫలకం',
    },
    sourceFilename: 'Screenshot 2026-12-18 100732.png',
    description: {
      en: 'Full-width street fascia featuring the teal four-arm cross mark, raised orange lettering, tagline "Caring Hands... Curing Hearts", and Tirupati street line.',
      te: 'టీల్ క్రాస్ గుర్తు, ఎలైట్ హాస్పిటల్ అక్షరాలు మరియు ట్యాగ్‌లైన్ ఉన్న ప్రధాన వీధి సైన్‌బోర్డు.',
    },
    boundaryNotice: {
      en: 'Informational marker only — building depth, roof structures, and side walls beyond the front street view remain unmodelled.',
      te: 'సమాచార సూచన మాత్రమే — భవనం లోతు మరియు ప్రక్క గోడలు మోడల్ చేయబడలేదు.',
    },
  },
  {
    id: 'lower-service-signage',
    sceneModuleKeys: ['lower-passage'],
    kind: 'info-only',
    worldPosition: [0.05, 2.95, 1.95],
    proximityRadius: 6.5,
    actionLabel: {
      en: 'Inspect Overhead Signboard',
      te: 'పై సైన్‌బోర్డ్ వివరాలు చూడండి',
    },
    title: {
      en: 'Overhead "24/7 SERVICE" Directional Fascia (Signage Disclosure)',
      te: 'పైభాగపు "24/7 SERVICE" సూచిక బోర్డు',
    },
    sourceFilename: 'Screenshot 2026-12-18 100412.png',
    description: {
      en: 'Photographed fascia reading "24/7 SERVICE" alongside labels "ALL EMERGENCY", "ICU", "ACCIDENT CARE", "PHARMACY", "DIALYSIS", and "LAB".',
      te: 'ఫోటోలో కనిపించే సేవల సూచిక బోర్డు మాత్రమే.',
    },
    boundaryNotice: {
      en: 'Signage disclosure: labels reflect photographed corridor text only and do not independently verify current 24/7 operation or provide open room interiors.',
      te: 'ఈ బోర్డు ఫోటోలోని వచనాన్ని మాత్రమే చూపుతుంది; లోపలి గదులు మోడల్ చేయబడలేదు.',
    },
  },
];

/**
 * Architectural elements inspected in Prompt 9 and intentionally kept non-interactive
 * so unseen rooms, clinical areas, and unphotographed reception layouts are never exposed.
 */
export const NON_INTERACTIVE_SAFEGUARDS: ReadonlyArray<NonInteractiveSafeguardItem> = [
  {
    id: 'lower-counter-windows',
    label: {
      en: 'Two Sliding Glass Counter Windows',
      te: 'రెండు స్లైడింగ్ గ్లాస్ కౌంటర్ కిటికీలు',
    },
    zoneTitle: {
      en: 'Lower-Level Support Passage (100412.png)',
      te: 'దిగువ స్థాయి మార్గం',
    },
    reason: {
      en: 'Deliberately sealed and non-opening: Pharmacy, Lab, Dialysis, and interior service counters behind the windows have no verified interior photographs.',
      te: 'కిటికీల వెనుక ఉన్న ఫార్మసీ/ల్యాబ్ గదులకు ఫోటో ఆధారాలు లేనందున తెరవబడవు.',
    },
  },
  {
    id: 'patient-ward-rear-doors',
    label: {
      en: 'Rear Wooden Doors & Nursing Desk',
      te: 'వెనుక చెక్క తలుపులు మరియు నర్సింగ్ డెస్క్',
    },
    zoneTitle: {
      en: 'Photographed Patient Ward (100506.png)',
      te: 'ఫోటోలో కనిపించే పేషెంట్ వార్డ్ (100506.png)',
    },
    reason: {
      en: 'Kept closed and non-interactive to protect patient privacy boundaries and avoid inventing rooms behind the doors or behind the unseen 4th wall.',
      te: 'తలుపుల వెనుక గదులు మరియు 4వ గోడకు ఆధారాలు లేనందున మార్పులు చేయబడలేదు.',
    },
  },
  {
    id: 'reception-glimpse-assessment',
    label: {
      en: 'Reception Desk / Upper Window Interior Glimpse',
      te: 'రిసెప్షన్ ప్రాంతం (అసంపూర్ణ ఆధారం)',
    },
    zoneTitle: {
      en: 'Exterior & Upper Glazed Landing (100732 / 100412.png)',
      te: 'బాహ్య మరియు పై అంతస్తు గాజు భాగం',
    },
    reason: {
      en: 'Reception Assessment: Only a ceiling fan and wall decal edge appear indirectly; zero reception desk, staff counter, or check-in kiosk is invented.',
      te: 'రిసెప్షన్ డెస్క్ గురించి స్పష్టమైన ఫోటో ఆధారం లేనందున అది మోడల్ చేయబడలేదు.',
    },
  },
];

export const SIGNAGE_REFERENCED_SERVICE_LABELS = [
  '24/7 Service Fascia',
  'All Emergency',
  'ICU',
  'Accident Care',
  'Pharmacy',
  'Dialysis',
  'Lab (Biochem, Microbiology, Pathology)',
] as const;

export function getInteractionsForModule(
  moduleKey: SceneModuleKey,
): ReadonlyArray<VerifiedSceneInteraction> {
  return VERIFIED_SCENE_INTERACTIONS.filter((item) =>
    item.sceneModuleKeys.includes(moduleKey),
  );
}

export function getInteractionById(
  id: SceneInteractionId | null,
): VerifiedSceneInteraction | undefined {
  if (!id) {
    return undefined;
  }
  return VERIFIED_SCENE_INTERACTIONS.find((item) => item.id === id);
}
