import type { ArchitecturalEvidenceZone, UnknownArchitecturalArea } from '../types';

/**
 * Evidence-backed architectural zones derived strictly from the 7 verified
 * original reference files in `reference-originals/` (Prompt 2/12).
 *
 * No zone may invent unseen floors, rooms, equipment, or dimensions.
 */
export const ARCHITECTURAL_EVIDENCE_ZONES: ReadonlyArray<ArchitecturalEvidenceZone> = [
  {
    id: 'front-exterior-facade',
    sceneModuleKey: 'exterior-facade',
    order: 1,
    title: {
      en: 'Front Exterior Facade',
      te: 'ముందు బాహ్య భవన రూపం',
    },
    summary: {
      en: 'Five visible above-ground levels: raised entrance plinth, glazed mezzanine floor, and three white vertical-grooved upper floors featuring an outward-curved central bay with nine 2x2 dark-tinted windows.',
      te: 'భూమి పైన ఐదు కనిపించే అంతస్తులు: ప్రవేశ స్థాయి, గాజు మెజ్జనైన్ అంతస్తు మరియు మధ్యలో వంపు తిరిగిన భాగంతో కూడిన మూడు తెలుపు పై అంతస్తులు.',
    },
    confidence: 'high',
    sourceReferenceIds: ['ref-100334', 'ref-100806'],
    sourceFilenames: [
      'Screenshot 2026-12-18 100334.png',
      'Screenshot 2026-12-18 100806.png',
    ],
    verifiedFeatures: [
      'Narrow urban frontage between adjacent left pale-blue and right warm-toned buildings',
      'Three white vertical-grooved upper floors with outward-curved central bay',
      'Nine 2x2 dark-tinted windows (3 per floor across left, curved center, and right bays)',
      'Continuous dark-tinted glazed mezzanine band directly above the main signboard',
      'Roof parapet edge with subtle vertical recessed grooves',
    ],
    explicitRestrictions: [
      'Exclude people near lower steps',
      'Do not model unseen side, rear, or rooftop structures',
    ],
    unknownElements: [
      'Building depth, side walls, and rear elevation',
      'Rooftop equipment and terrace layout',
      'Exact physical measurements in meters',
    ],
    cameraPreset: {
      position: [0, 7.0, 23.2],
      target: [0, 6.7, 0],
      fov: 42,
    },
  },
  {
    id: 'main-signage-and-awning',
    sceneModuleKey: 'exterior-facade',
    order: 2,
    title: {
      en: 'Main Signage & Awning',
      te: 'ప్రధాన నామఫలకం మరియు నీడ కప్పు',
    },
    summary: {
      en: 'Full-width white fascia signboard displaying the dark green/teal curved cross emblem, raised 3D orange "Elite Hospital" lettering, italic tagline "Caring Hands... Curing Hearts", and striped awning below.',
      te: 'ఆకుపచ్చ/టీల్ వంపు క్రాస్ గుర్తు, ఎత్తైన నారింజ "Elite Hospital" అక్షరాలు, ట్యాగ్‌లైన్ మరియు చారల నీడ కప్పుతో కూడిన ప్రధాన సైన్‌బోర్డు.',
    },
    confidence: 'high',
    sourceReferenceIds: ['ref-100732', 'ref-100334', 'ref-100806'],
    sourceFilenames: [
      'Screenshot 2026-12-18 100732.png',
      'Screenshot 2026-12-18 100334.png',
      'Screenshot 2026-12-18 100806.png',
    ],
    verifiedFeatures: [
      'Dark green/teal curved 4-arm cross emblem on the left of the white fascia',
      'Raised 3D orange sans-serif "Elite Hospital" lettering (singular in 100732.png)',
      'Dark italic tagline "Caring Hands... Curing Hearts" and small Tirupati address line',
      'Striped awning directly beneath the signboard (beige/white in 100334/100806, orange/white in 100732)',
    ],
    explicitRestrictions: [
      'Preserve authentic signage proportions without redesigning logo or tagline',
      'Do not reproduce historical brochure text or portraits',
    ],
    unknownElements: ['Signboard backlighting hardware details'],
    cameraPreset: {
      position: [0.3, 4.4, 10.5],
      target: [0, 4.3, 0.25],
      fov: 38,
    },
  },
  {
    id: 'entrance-steps-and-porch',
    sceneModuleKey: 'entrance-porch',
    order: 3,
    title: {
      en: 'Entrance Steps & Porch',
      te: 'ప్రధాన ప్రవేశ మెట్లు మరియు పోర్చ్',
    },
    summary: {
      en: 'Raised ground-floor entry reached via reddish-brown tiled steps on the left-center with a stainless-steel right handrail, lime-green porch wall, and lower-right red "24 Hours" passage sign.',
      te: 'ఎరుపు-గోధుమ టైల్ మెట్లతో కూడిన ప్రవేశ ద్వారం, స్టెయిన్‌లెస్ స్టీల్ హ్యాండ్‌రెయిల్, ఆకుపచ్చ పోర్చ్ గోడ మరియు కుడివైపున దిగువ మార్గం సైన్.',
    },
    confidence: 'high',
    sourceReferenceIds: ['ref-100732', 'ref-100334', 'ref-100806'],
    sourceFilenames: [
      'Screenshot 2026-12-18 100732.png',
      'Screenshot 2026-12-18 100334.png',
      'Screenshot 2026-12-18 100806.png',
    ],
    verifiedFeatures: [
      'Reddish-brown tiled street-to-porch steps on left-center',
      'Stainless-steel handrail along the right edge of the entrance steps',
      'Lime-green painted left porch wall and dark-windowed cream right bay',
      'Lower-right red/white "24 Hours" board marking downward ramp/stair opening',
    ],
    explicitRestrictions: [
      'CRITICAL: Exclude pedestrians, parked two-wheelers, vehicle registration plates, and small doctor portraits on porch banner',
    ],
    unknownElements: [
      'Interior reception lobby immediately behind the entrance doorway',
      'Exact step rise/tread measurements',
    ],
    cameraPreset: {
      position: [-1.4, 2.3, 8.8],
      target: [0.3, 1.85, 0],
      fov: 42,
    },
  },
  {
    id: 'lower-level-passage',
    sceneModuleKey: 'lower-passage',
    order: 4,
    title: {
      en: 'Lower-Level Support Passage',
      te: 'దిగువ స్థాయి సహాయ మార్గం',
    },
    summary: {
      en: 'Lower corridor beneath the red/yellow "24/7 SERVICE" overhead signboard, flanked by a left concrete staircase with steel railing, terracotta floor tiles, beige right wall tiles with handrail, and pass-through windows.',
      te: 'దిగువ స్థాయి కారిడార్: ఎడమవైపు మెట్ల దారి, టెర్రకోట నేల టైల్స్, కుడివైపు హ్యాండ్‌రెయిల్ మరియు పైన 24/7 సేవల సైన్‌బోర్డు.',
    },
    confidence: 'medium-high',
    sourceReferenceIds: ['ref-100412'],
    sourceFilenames: ['Screenshot 2026-12-18 100412.png'],
    verifiedFeatures: [
      'Red/white overhead signboard ("24/7 SERVICE" with downward arrow and service list)',
      'Left-side concrete staircase with stainless-steel handrail',
      'Terracotta/brown tiled floor and beige tiled right wall with grab rail and sliding glass counter windows',
      'Parked wheeled patient trolleys and wall-mounted fire extinguisher',
    ],
    explicitRestrictions: [
      'Exclude all patients, visitors, camera watermarks, and parked two-wheeler',
      'Do not model unphotographed interior rooms behind pass-through windows',
    ],
    unknownElements: [
      'Deep rear end of the corridor',
      'Interior layouts of Pharmacy, Lab, Dialysis, or Emergency bays',
      'Full ground-floor lobby behind the upper glass partition',
    ],
    cameraPreset: {
      position: [-0.06, 2.1, 6.8],
      target: [-0.06, 1.65, 0.4],
      fov: 54,
    },
  },
  {
    id: 'waiting-corridor',
    sceneModuleKey: 'waiting-corridor',
    order: 5,
    title: {
      en: 'Waiting & Consultation Corridor',
      te: 'వేచి ఉండే మరియు సంప్రదింపు కారిడార్',
    },
    summary: {
      en: 'Interior corridor featuring glossy brown/cream diamond-inlay tile flooring, white-framed glass/acrylic left partition wall, 3-seater chrome-arm waiting bench, and Venkateswara mural at the far end.',
      te: 'డైమండ్ నమూనా నేల టైల్స్, తెలుపు ఫ్రేమ్ గాజు గోడ, మూడు సీట్ల వెయిటింగ్ బెంచ్ మరియు చివర వెంకటేశ్వర స్వామి చిత్రపటంతో కూడిన కారిడార్.',
    },
    confidence: 'medium',
    sourceReferenceIds: ['ref-100152'],
    sourceFilenames: ['Screenshot 2026-12-18 100152.png'],
    verifiedFeatures: [
      'Glossy dark brown/tan floor tiles with diagonal cream diamond inlay lines',
      'White modular glass/acrylic partition wall on left with lattice top transoms and slide-door decal',
      '3-seater silver/chrome curved metal waiting bench along the partition wall',
      'Backlit/wall mural at the far end of the corridor',
    ],
    explicitRestrictions: [
      'Remove Practo gallery overlays and centered watermark',
      'Do not invent the unseen opposite (right-hand) wall',
      'Do not fabricate obscured doctor names on glass doors',
    ],
    unknownElements: [
      'Opposite (right-hand) corridor wall and doorways',
      'Exact corridor width and rooms behind the partition',
    ],
    cameraPreset: {
      position: [1.32, 1.42, 5.15],
      target: [-0.45, 1.32, -1.4],
      fov: 50,
    },
  },
  {
    id: 'patient-ward-icu',
    sceneModuleKey: 'patient-ward',
    order: 6,
    title: {
      en: 'Photographed Patient Ward',
      te: 'ఫోటోలో కనిపించే పేషెంట్ వార్డ్',
    },
    summary: {
      en: 'Multi-bed rectangular patient ward room with white grid LED ceiling, two split AC units, barred sliding left windows, metal-rail beds with teal mattresses and striped sheets, and rear wooden nursing desk.',
      te: 'తెలుపు గ్రిడ్ ఎల్ఈడీ సీలింగ్, రెండు ఏసీ యూనిట్లు, కిటికీలు, టీల్ పరుపులతో కూడిన ఆసుపత్రి పడకలు మరియు వెనుక నర్సింగ్ డెస్క్ ఉన్న వార్డ్ గది.',
    },
    confidence: 'medium-high',
    sourceReferenceIds: ['ref-100506'],
    sourceFilenames: ['Screenshot 2026-12-18 100506.png'],
    verifiedFeatures: [
      'Cream walls and white grid drop ceiling with recessed LED panel lights',
      'Two wall-mounted split AC units and barred horizontal sliding windows on left wall',
      'White metal-rail hospital beds with teal-blue mattresses and striped sheets',
      'Rear wooden nursing desk with dark overhead wall cabinets and tall right storage cupboard',
    ],
    explicitRestrictions: [
      'CRITICAL: Reconstruct strictly empty beds/equipment—zero patient, attendant, or staff likenesses',
      'Do not invent the unseen fourth wall behind the camera',
    ],
    unknownElements: [
      'Camera-side (fourth) wall and entrance doorway',
      'Rooms behind the rear wooden door',
      'Total bed count outside camera field of view',
    ],
    cameraPreset: {
      position: [1.65, 1.58, 4.75],
      target: [-0.25, 1.25, -0.6],
      fov: 50,
    },
  },
];

/**
 * Explicit registry of architectural areas that lack photographic proof in
 * `reference-originals/` and MUST remain unmodelled until verified references arrive.
 */
export const UNKNOWN_ARCHITECTURAL_AREAS: ReadonlyArray<UnknownArchitecturalArea> = [
  {
    id: 'unknown-side-rear-elevations',
    title: {
      en: 'Side & Rear Building Elevations',
      te: 'భవనం ప్రక్క మరియు వెనుక భాగాలు',
    },
    reason: 'Only front street-facing elevation photographs exist.',
    mustNotModel: true,
  },
  {
    id: 'unknown-rooftop',
    title: {
      en: 'Rooftop Construction',
      te: 'పైకప్పు నిర్మాణం',
    },
    reason: 'No aerial or rooftop reference photographs exist.',
    mustNotModel: true,
  },
  {
    id: 'unknown-reception-lobby',
    title: {
      en: 'Main Reception Desk & Complete Lobby Layout',
      te: 'ప్రధాన రిసెప్షన్ కౌంటర్ మరియు పూర్తి లాబీ నమూనా',
    },
    reason:
      'Only an indirect ceiling fan, plants, and wall decal glimpse is visible through an upper window in 100412.png.',
    mustNotModel: true,
  },
  {
    id: 'unknown-opposite-corridor-wall',
    title: {
      en: 'Opposite Waiting Corridor Wall',
      te: 'వేచి ఉండే కారిడార్ ఎదురు గోడ',
    },
    reason: 'Outside camera field of view in 100152.png.',
    mustNotModel: true,
  },
  {
    id: 'unknown-ward-camera-wall',
    title: {
      en: 'Ward Camera-Side Wall',
      te: 'వార్డ్ కెమెరా వైపు గోడ',
    },
    reason: 'Outside camera field of view in 100506.png.',
    mustNotModel: true,
  },
  {
    id: 'unknown-unphotographed-rooms',
    title: {
      en: 'Pharmacy, Laboratory, Dialysis, OT, X-Ray & Consultation Rooms',
      te: 'ఫార్మసీ, ల్యాబ్, డయాలసిస్, ఆపరేషన్ థియేటర్, ఎక్స్-రే మరియు సంప్రదింపు గదులు',
    },
    reason:
      'Referenced only on directional signage or historical brochure text; no interior photographs supplied.',
    mustNotModel: true,
  },
  {
    id: 'unknown-lift-and-upper-circulation',
    title: {
      en: 'Lift & Upper-Floor Circulation',
      te: 'లిఫ్ట్ మరియు పై అంతస్తుల నడవడిక',
    },
    reason: 'No photographs of lifts or upper-floor hallways supplied.',
    mustNotModel: true,
  },
  {
    id: 'unknown-measurements',
    title: {
      en: 'Exact Floor Plan & Architectural Measurements',
      te: 'ఖచ్చితమైన ఫ్లోర్ ప్లాన్ మరియు భవన కొలతలు',
    },
    reason: 'No architectural CAD drawings or tape measurements supplied.',
    mustNotModel: true,
  },
];
