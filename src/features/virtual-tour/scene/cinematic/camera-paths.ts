import * as THREE from 'three';
import { ARCHITECTURAL_EVIDENCE_ZONES } from '../../data/architectural-evidence';
import type {
  ArchitecturalZoneId,
  AxisAlignedBox2D,
  CinematicChapterId,
  CinematicChapterSpec,
  CinematicKeyframe,
} from '../../types';
import { ZONE_FIRST_PERSON_BOUNDS } from '../navigation/collision-bounds';

export const CINEMATIC_CHAPTERS: ReadonlyArray<CinematicChapterSpec> = [
  {
    id: 'ch1-exterior-establishing',
    order: 1,
    zoneId: 'front-exterior-facade',
    sceneModuleKey: 'exterior-facade',
    title: {
      en: 'Exterior Establishing Elevation',
      te: 'ముందు బాహ్య భవన పరిచయం',
    },
    subtitle: {
      en: 'Three white upper floors, curved central window bays, glazed mezzanine, and Elite Hospital facade identity.',
      te: 'మూడు పై అంతస్తులు, వంపు తిరిగిన మధ్య కిటికీలు, మెజ్జనైన్ మరియు ఎలైట్ హాస్పిటల్ ప్రధాన నామఫలకం.',
    },
    evidenceBoundaryNote: {
      en: 'Front street-facing elevation reconstructed strictly from supplied exterior photographs; rear and side walls remain unmodelled.',
      te: 'అందుబాటులో ఉన్న ముందు భవన ఛాయాచిత్రాల ఆధారంగా మాత్రమే రూపొందించినది; ప్రక్క మరియు వెనుక భాగాలు నమూనా చేయబడలేదు.',
    },
    durationSeconds: 8.5,
    posterImage: '/images/architectural-preview/exterior-facade.webp',
    keyframes: [
      { t: 0, position: [-1.35, 6.95, 22.8], target: [0, 6.75, 0.2], fov: 42 },
      { t: 0.55, position: [0.1, 6.65, 19.6], target: [0, 6.25, 0.2], fov: 41 },
      { t: 1, position: [1.15, 6.45, 17.6], target: [0, 5.95, 0.2], fov: 40 },
    ],
  },
  {
    id: 'ch2-entrance-approach',
    order: 2,
    zoneId: 'entrance-steps-and-porch',
    sceneModuleKey: 'entrance-porch',
    title: {
      en: 'Entrance Porch & Signage Approach',
      te: 'ప్రధాన ప్రవేశ మెట్లు మరియు నామఫలకం',
    },
    subtitle: {
      en: 'Stepped front approach, stainless handrail, striped awning canopies, and lower-passage threshold.',
      te: 'ప్రవేశ మెట్ల మార్గం, స్టెయిన్‌లెస్ హ్యాండ్‌రైల్, చారల నీడ కప్పు మరియు దిగువ స్థాయి సహాయక ప్రవేశం.',
    },
    evidenceBoundaryNote: {
      en: 'Approaches the exterior porch only without crossing closed doorways into unverified interior reception rooms.',
      te: 'ధృవీకరించని లోపలి రిసెప్షన్ గదులలోకి ప్రవేశించకుండా బాహ్య ప్రవేశ మార్గాన్ని మాత్రమే చూపిస్తుంది.',
    },
    durationSeconds: 7.5,
    posterImage: '/images/architectural-preview/entrance-porch.webp',
    keyframes: [
      { t: 0, position: [1.05, 4.1, 11.8], target: [0.15, 3.65, 0.15], fov: 40 },
      { t: 0.5, position: [-0.25, 2.95, 9.4], target: [0.22, 2.5, 0.1], fov: 41 },
      { t: 1, position: [-1.25, 2.35, 7.6], target: [0.28, 2.0, 0.08], fov: 42 },
    ],
  },
  {
    id: 'ch3-waiting-corridor',
    order: 3,
    zoneId: 'waiting-corridor',
    sceneModuleKey: 'waiting-corridor',
    title: {
      en: 'Waiting & Consultation Corridor',
      te: 'వేచి ఉండే మరియు సంప్రదింపు కారిడార్',
    },
    subtitle: {
      en: 'Controlled glide along diamond-inlaid tiles, white glass partition, 3-seater waiting bench, and far corridor shrine.',
      te: 'డైమండ్ టైల్స్, గాజు పార్టిషన్ గోడ, మూడు సీట్ల బెంచ్ మరియు చివరి వెంకటేశ్వర స్వామి చిత్రపటం మీదుగా ప్రశాంత దృశ్యం.',
    },
    evidenceBoundaryNote: {
      en: 'Independent photographed corridor view kept empty for patient privacy; unseen opposite wall and rear doors stay unmodelled.',
      te: 'గోప్యత దృష్ట్యా ఖాళీగా ఉంచిన ఫోటో ఆధారిత కారిడార్; కనిపించని ఎదుటి గోడ మరియు గదులు నమూనా చేయబడలేదు.',
    },
    durationSeconds: 8.5,
    posterImage: '/images/architectural-preview/waiting-corridor.webp',
    keyframes: [
      { t: 0, position: [0.95, 1.54, 4.45], target: [-0.85, 1.38, 0.4], fov: 50 },
      { t: 0.52, position: [0.55, 1.52, 1.85], target: [-0.85, 1.35, -1.6], fov: 49 },
      { t: 1, position: [0.72, 1.54, -1.15], target: [0.15, 1.38, -4.7], fov: 48 },
    ],
  },
  {
    id: 'ch4-lower-passage',
    order: 4,
    zoneId: 'lower-level-passage',
    sceneModuleKey: 'lower-passage',
    title: {
      en: 'Lower-Level Support Passage',
      te: 'దిగువ స్థాయి సహాయ మార్గం',
    },
    subtitle: {
      en: 'Concrete staircase with stainless rail, beige tiled right wall, opaque pass-through windows, and overhead signboard.',
      te: 'ఎడమవైపు మెట్ల దారి, కుడివైపు టైల్స్ గోడ, కౌంటర్ కిటికీలు మరియు పై బోర్డు నిర్మాణ దృశ్యం.',
    },
    evidenceBoundaryNote: {
      en: 'Photographed signboard cues reflect wall signage only; hidden rooms behind opaque windows are not modelled.',
      te: 'గోడ బోర్డు ఫోటోలోని దృశ్యాన్ని మాత్రమే సూచిస్తుంది; లోపలి గదులు నమూనా చేయబడలేదు.',
    },
    durationSeconds: 7.5,
    posterImage: '/images/architectural-preview/lower-passage.webp',
    keyframes: [
      { t: 0, position: [-0.12, 2.04, 5.6], target: [-0.1, 1.72, 1.8], fov: 54 },
      { t: 0.5, position: [-0.04, 1.74, 3.85], target: [-0.02, 1.55, 0.1], fov: 53 },
      { t: 1, position: [0.06, 1.58, 2.15], target: [0.0, 1.48, -2.2], fov: 52 },
    ],
  },
  {
    id: 'ch5-patient-ward',
    order: 5,
    zoneId: 'patient-ward-icu',
    sceneModuleKey: 'patient-ward',
    title: {
      en: 'Photographed Patient Ward',
      te: 'ఫోటోలో కనిపించే పేషెంట్ వార్డ్',
    },
    subtitle: {
      en: 'Unoccupied multi-bed inpatient ward layout featuring teal mattresses, grid LED ceiling, AC units, and nursing desk.',
      te: 'ఖాళీగా ఉంచబడిన పేషెంట్ వార్డ్: టీల్ పరుపులతో కూడిన పడకలు, గ్రిడ్ ఎల్ఈడీ సీలింగ్, ఏసీలు మరియు నర్సింగ్ డెస్క్.',
    },
    evidenceBoundaryNote: {
      en: 'Rendered strictly empty to protect patient privacy. Photographed ward architecture only — not labelled as an operational ICU count.',
      te: 'గోప్యత రక్షణ కోసం ఖాళీగా చూపబడింది. ఇది ఫోటోగ్రఫీ ఆధారిత వార్డ్ దృశ్యం మాత్రమే — ఐసీయూ సామర్థ్య ప్రకటన కాదు.',
    },
    durationSeconds: 8.5,
    posterImage: '/images/architectural-preview/patient-ward.webp',
    keyframes: [
      { t: 0, position: [-0.25, 1.62, 4.35], target: [0.22, 1.24, -0.5], fov: 50 },
      { t: 0.5, position: [-0.25, 1.6, 3.05], target: [-0.18, 1.22, -1.85], fov: 49 },
      { t: 1, position: [-0.25, 1.58, 1.45], target: [0.0, 1.24, -3.4], fov: 48 },
    ],
  },
  {
    id: 'ch6-closing-frame',
    order: 6,
    zoneId: 'front-exterior-facade',
    sceneModuleKey: 'exterior-facade',
    title: {
      en: 'Architectural Closing Frame',
      te: 'సంపూర్ణ బాహ్య ముగింపు దృశ్యం',
    },
    subtitle: {
      en: 'Restrained pull-back settling on the verified front exterior facade ready for interactive exploration.',
      te: 'తదుపరి ఇంటరాక్టివ్ పరిశీలనకు సిద్ధంగా ఉన్న ప్రధాన ఆసుపత్రి భవన ముగింపు దృశ్యం.',
    },
    evidenceBoundaryNote: {
      en: 'Calm establishing rest frame anchored to verified street-facing exterior proportions.',
      te: 'నిర్ధారిత ముందు వీధి భవన నిష్పత్తులపై ఆధారపడిన స్థిర ముగింపు దృశ్యం.',
    },
    durationSeconds: 5.5,
    posterImage: '/images/architectural-preview/exterior-facade.webp',
    keyframes: [
      { t: 0, position: [0.75, 5.75, 17.5], target: [0, 5.95, 0], fov: 41 },
      { t: 1, position: [0, 7.0, 23.2], target: [0, 6.7, 0], fov: 42 },
    ],
  },
];

export const TOTAL_CINEMATIC_DURATION_SECONDS = CINEMATIC_CHAPTERS.reduce(
  (sum, chapter) => sum + chapter.durationSeconds,
  0,
);

export function getCinematicChapterById(
  id: CinematicChapterId,
): CinematicChapterSpec {
  return (
    CINEMATIC_CHAPTERS.find((chapter) => chapter.id === id) ??
    CINEMATIC_CHAPTERS[0]!
  );
}

export function getCinematicChapterIndex(id: CinematicChapterId): number {
  const idx = CINEMATIC_CHAPTERS.findIndex((chapter) => chapter.id === id);
  return idx >= 0 ? idx : 0;
}

/**
 * Computes normalized camera position, look-target, and FOV for a chapter
 * at normalized local progress `localT` in `[0, 1]` using smoothstep easing
 * across contiguous keyframe segments to avoid spline overshoot.
 */
export function sampleChapterCameraPose(
  chapter: CinematicChapterSpec,
  localT: number,
  outPos = new THREE.Vector3(),
  outTarget = new THREE.Vector3(),
): {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
} {
  const clampedT = Math.max(0, Math.min(1, Number.isFinite(localT) ? localT : 0));
  const frames = chapter.keyframes;

  if (frames.length === 0) {
    return { position: outPos.set(0, 7, 23.2), target: outTarget.set(0, 6.7, 0), fov: 42 };
  }
  if (frames.length === 1 || clampedT <= frames[0]!.t) {
    const first = frames[0]!;
    return {
      position: outPos.set(...first.position),
      target: outTarget.set(...first.target),
      fov: first.fov ?? 42,
    };
  }
  const last = frames[frames.length - 1]!;
  if (clampedT >= last.t) {
    return {
      position: outPos.set(...last.position),
      target: outTarget.set(...last.target),
      fov: last.fov ?? 42,
    };
  }

  let segStart: CinematicKeyframe = frames[0]!;
  let segEnd: CinematicKeyframe = last;
  for (let i = 0; i < frames.length - 1; i += 1) {
    const a = frames[i]!;
    const b = frames[i + 1]!;
    if (clampedT >= a.t && clampedT <= b.t) {
      segStart = a;
      segEnd = b;
      break;
    }
  }

  const span = Math.max(0.0001, segEnd.t - segStart.t);
  const rawSegT = (clampedT - segStart.t) / span;
  const eased = THREE.MathUtils.smoothstep(rawSegT, 0, 1);

  outPos.set(
    THREE.MathUtils.lerp(segStart.position[0], segEnd.position[0], eased),
    THREE.MathUtils.lerp(segStart.position[1], segEnd.position[1], eased),
    THREE.MathUtils.lerp(segStart.position[2], segEnd.position[2], eased),
  );
  outTarget.set(
    THREE.MathUtils.lerp(segStart.target[0], segEnd.target[0], eased),
    THREE.MathUtils.lerp(segStart.target[1], segEnd.target[1], eased),
    THREE.MathUtils.lerp(segStart.target[2], segEnd.target[2], eased),
  );

  const startFov = segStart.fov ?? 42;
  const endFov = segEnd.fov ?? startFov;
  const fov = THREE.MathUtils.lerp(startFov, endFov, eased);

  return { position: outPos, target: outTarget, fov };
}

/**
 * Applies smooth quaternion look-at orientation cleanly without roll or flipping.
 */
const _lookMatrix = new THREE.Matrix4();
const _worldUp = new THREE.Vector3(0, 1, 0);

export function applyCameraPose(
  camera: THREE.Camera,
  position: THREE.Vector3,
  target: THREE.Vector3,
  fov: number,
): void {
  camera.position.copy(position);
  _lookMatrix.lookAt(position, target, _worldUp);
  camera.quaternion.setFromRotationMatrix(_lookMatrix);
  if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

function pointHitsBox2D(x: number, z: number, box: AxisAlignedBox2D, margin: number): boolean {
  return (
    x > box.minX - margin &&
    x < box.maxX + margin &&
    z > box.minZ - margin &&
    z < box.maxZ + margin
  );
}

export interface PathValidationIssue {
  readonly chapterId: CinematicChapterId;
  readonly reason: string;
}

/**
 * Pure validation helper confirming every cinematic chapter references a valid
 * evidence zone, contains finite coordinates/durations, and clears all mapped
 * interior furniture obstacles along sampled playback points.
 */
export function validateAllCinematicPaths(): ReadonlyArray<PathValidationIssue> {
  const issues: PathValidationIssue[] = [];
  const validZoneIds = new Set<ArchitecturalZoneId>(
    ARCHITECTURAL_EVIDENCE_ZONES.map((z) => z.id),
  );

  const posVec = new THREE.Vector3();
  const tgtVec = new THREE.Vector3();

  for (const chapter of CINEMATIC_CHAPTERS) {
    if (!validZoneIds.has(chapter.zoneId)) {
      issues.push({ chapterId: chapter.id, reason: `Unknown zoneId: ${chapter.zoneId}` });
      continue;
    }
    if (!Number.isFinite(chapter.durationSeconds) || chapter.durationSeconds <= 0) {
      issues.push({ chapterId: chapter.id, reason: 'Invalid durationSeconds' });
    }
    if (chapter.keyframes.length < 2) {
      issues.push({ chapterId: chapter.id, reason: 'At least 2 keyframes required' });
      continue;
    }

    const bounds = ZONE_FIRST_PERSON_BOUNDS[chapter.zoneId];
    const isInterior =
      chapter.sceneModuleKey === 'waiting-corridor' ||
      chapter.sceneModuleKey === 'lower-passage' ||
      chapter.sceneModuleKey === 'patient-ward';

    for (let step = 0; step <= 20; step += 1) {
      const sample = sampleChapterCameraPose(chapter, step / 20, posVec, tgtVec);
      const coords = [
        sample.position.x,
        sample.position.y,
        sample.position.z,
        sample.target.x,
        sample.target.y,
        sample.target.z,
        sample.fov,
      ];
      if (coords.some((n) => !Number.isFinite(n))) {
        issues.push({ chapterId: chapter.id, reason: `Non-finite pose at sample ${step}` });
        break;
      }

      if (isInterior) {
        if (sample.position.x < bounds.walkBounds.minX || sample.position.x > bounds.walkBounds.maxX) {
          issues.push({
            chapterId: chapter.id,
            reason: `X out of interior bounds (${sample.position.x.toFixed(2)}) at step ${step}`,
          });
          break;
        }
        for (const obstacle of bounds.obstacles) {
          if (pointHitsBox2D(sample.position.x, sample.position.z, obstacle, 0.14)) {
            issues.push({
              chapterId: chapter.id,
              reason: `Intersects obstacle "${obstacle.label}" at (${sample.position.x.toFixed(2)}, ${sample.position.z.toFixed(2)})`,
            });
            break;
          }
        }
      }
    }
  }

  return issues;
}
