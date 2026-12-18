import type { VirtualTourSceneModulePlaceholder } from '../types';

export const VIRTUAL_TOUR_CONFIG = {
  routePath: '/virtual-tour',
  maxDevicePixelRatio: 1.5,
  minDevicePixelRatio: 1,
  useWasmDecoders: false,
  useBlobWorkers: false,
  allowExternalAssetUrls: false,
  defaultViewMode: '3d' as const,
  fallbackViewMode: '2d-reference' as const,
} as const;

export const DEFAULT_FIRST_PERSON_CONFIG = {
  eyeHeight: 1.6,
  walkSpeed: 2.3,
  sprintMultiplier: 1.55,
  mouseSensitivity: 0.0022,
  touchLookSensitivity: 0.0044,
  playerRadius: 0.24,
  transitionSmoothing: 7.0,
} as const;

export const VIRTUAL_TOUR_SCENE_MODULES: ReadonlyArray<VirtualTourSceneModulePlaceholder> = [
  {
    key: 'exterior-facade',
    zoneIds: ['front-exterior-facade', 'main-signage-and-awning'],
    label: {
      en: 'Exterior Facade Module',
      te: 'బాహ్య భవన మాడ్యూల్',
    },
    status: 'reconstructed_exterior',
    sourceFilenames: [
      'Screenshot 2026-12-18 100334.png',
      'Screenshot 2026-12-18 100806.png',
      'Screenshot 2026-12-18 100732.png',
    ],
  },
  {
    key: 'entrance-porch',
    zoneIds: ['entrance-steps-and-porch'],
    label: {
      en: 'Entrance & Porch Module',
      te: 'ప్రవేశం మరియు పోర్చ్ మాడ్యూల్',
    },
    status: 'reconstructed_exterior',
    sourceFilenames: [
      'Screenshot 2026-12-18 100732.png',
      'Screenshot 2026-12-18 100334.png',
      'Screenshot 2026-12-18 100806.png',
    ],
  },
  {
    key: 'lower-passage',
    zoneIds: ['lower-level-passage'],
    label: {
      en: 'Lower-Level Passage Module',
      te: 'దిగువ స్థాయి మార్గం మాడ్యూల్',
    },
    status: 'reconstructed_interior',
    sourceFilenames: ['Screenshot 2026-12-18 100412.png'],
  },
  {
    key: 'waiting-corridor',
    zoneIds: ['waiting-corridor'],
    label: {
      en: 'Waiting Corridor Module',
      te: 'వేచి ఉండే కారిడార్ మాడ్యూల్',
    },
    status: 'reconstructed_interior',
    sourceFilenames: ['Screenshot 2026-12-18 100152.png'],
  },
  {
    key: 'patient-ward',
    zoneIds: ['patient-ward-icu'],
    label: {
      en: 'Patient Ward Module',
      te: 'ఇన్‌పేషెంట్ వార్డ్ మాడ్యూల్',
    },
    status: 'reconstructed_interior',
    sourceFilenames: ['Screenshot 2026-12-18 100506.png'],
  },
];
