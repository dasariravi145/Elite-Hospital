import type { LocalizedText } from '@/types/i18n';

export type ReferenceConfidenceLevel = 'high' | 'medium-high' | 'medium' | 'low' | 'unknown';

export type ReferencePrivacyRisk = 'high' | 'medium-high' | 'medium' | 'low-medium' | 'low';

export type ReferenceCategory =
  | 'exterior_building_facade'
  | 'hospital_name_board_and_entrance'
  | 'reception_and_waiting_area'
  | 'interior_corridor_or_atrium'
  | 'patient_ward'
  | 'brochure_and_branding'
  | 'other_visible_space';

export type ReferenceSourceType =
  | 'web_gallery_screenshot'
  | 'cropped_exterior_screenshot'
  | 'phone_camera_screenshot'
  | 'brochure_screenshot';

export type ReferenceOrientation = 'landscape' | 'portrait' | 'square_ish';

export interface OriginalReferenceAsset {
  readonly id: string;
  readonly originalFilename: string;
  readonly category: ReferenceCategory;
  readonly dimensions: {
    readonly width: number;
    readonly height: number;
  };
  readonly format: 'png';
  readonly fileSizeBytes: number;
  readonly orientation: ReferenceOrientation;
  readonly sourceType: ReferenceSourceType;
  readonly overlaysOrWatermarks: ReadonlyArray<string>;
  readonly intendedArchitecturalUse: string;
  readonly confidence: ReferenceConfidenceLevel;
  readonly privacyRisk: ReferencePrivacyRisk;
  readonly permittedUsage: string;
  readonly explicitRestrictions: ReadonlyArray<string>;
  readonly unknownAreas: ReadonlyArray<string>;
}

export type ArchitecturalZoneId =
  | 'front-exterior-facade'
  | 'main-signage-and-awning'
  | 'entrance-steps-and-porch'
  | 'lower-level-passage'
  | 'waiting-corridor'
  | 'patient-ward-icu';

export type SceneModuleKey =
  | 'exterior-facade'
  | 'entrance-porch'
  | 'lower-passage'
  | 'waiting-corridor'
  | 'patient-ward';

export interface CameraPresetConfig {
  readonly position: readonly [number, number, number];
  readonly target: readonly [number, number, number];
  readonly fov: number;
}

export interface ArchitecturalEvidenceZone {
  readonly id: ArchitecturalZoneId;
  readonly sceneModuleKey: SceneModuleKey;
  readonly order: number;
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly confidence: ReferenceConfidenceLevel;
  readonly sourceReferenceIds: ReadonlyArray<string>;
  readonly sourceFilenames: ReadonlyArray<string>;
  readonly verifiedFeatures: ReadonlyArray<string>;
  readonly explicitRestrictions: ReadonlyArray<string>;
  readonly unknownElements: ReadonlyArray<string>;
  readonly cameraPreset: CameraPresetConfig;
}

export interface UnknownArchitecturalArea {
  readonly id: string;
  readonly title: LocalizedText;
  readonly reason: string;
  readonly mustNotModel: boolean;
}

export type VirtualTourViewMode = '3d' | '2d-reference';

export type VirtualTourExperienceMode = 'cinematic' | 'interactive';

export type NavigationMode = 'orbit' | 'first-person';

export type CinematicPlaybackStatus =
  | 'idle'
  | 'playing'
  | 'paused'
  | 'transitioning'
  | 'completed'
  | 'error';

export type CinematicChapterId =
  | 'ch1-exterior-establishing'
  | 'ch2-entrance-approach'
  | 'ch3-waiting-corridor'
  | 'ch4-lower-passage'
  | 'ch5-patient-ward'
  | 'ch6-closing-frame';

export interface CinematicKeyframe {
  readonly t: number;
  readonly position: readonly [number, number, number];
  readonly target: readonly [number, number, number];
  readonly fov?: number;
}

export interface CinematicChapterSpec {
  readonly id: CinematicChapterId;
  readonly order: number;
  readonly zoneId: ArchitecturalZoneId;
  readonly sceneModuleKey: SceneModuleKey;
  readonly title: LocalizedText;
  readonly subtitle: LocalizedText;
  readonly evidenceBoundaryNote: LocalizedText;
  readonly durationSeconds: number;
  readonly posterImage: string;
  readonly keyframes: ReadonlyArray<CinematicKeyframe>;
}

export interface AxisAlignedBox2D {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly label: string;
}

export interface FirstPersonZoneBounds {
  readonly startPosition: readonly [number, number, number];
  readonly startYaw: number;
  readonly startPitch: number;
  readonly walkBounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
    readonly eyeY: number;
  };
  readonly lookBounds: {
    readonly minYaw: number;
    readonly maxYaw: number;
    readonly minPitch: number;
    readonly maxPitch: number;
  };
  readonly obstacles: ReadonlyArray<AxisAlignedBox2D>;
}

export type SceneInteractionId =
  | 'waiting-sliding-door'
  | 'exterior-entrance-door'
  | 'exterior-main-signage'
  | 'lower-service-signage';

export type SceneInteractionKind = 'sliding-door' | 'info-only';

export interface VerifiedSceneInteraction {
  readonly id: SceneInteractionId;
  readonly sceneModuleKeys: ReadonlyArray<SceneModuleKey>;
  readonly kind: SceneInteractionKind;
  readonly worldPosition: readonly [number, number, number];
  readonly proximityRadius: number;
  readonly actionLabel: LocalizedText;
  readonly title: LocalizedText;
  readonly sourceFilename: string;
  readonly description: LocalizedText;
  readonly boundaryNotice: LocalizedText;
}

export interface NonInteractiveSafeguardItem {
  readonly id: string;
  readonly label: LocalizedText;
  readonly zoneTitle: LocalizedText;
  readonly reason: LocalizedText;
}

export interface VirtualTourCapabilities {
  readonly webglAvailable: boolean;
  readonly prefersReducedMotion: boolean;
  readonly maxDpr: number;
}

export type SceneModuleStatus =
  | 'reconstructed_exterior'
  | 'reconstructed_interior'
  | 'architecture_shell_only';

export interface VirtualTourSceneModulePlaceholder {
  readonly key: SceneModuleKey;
  readonly zoneIds: ReadonlyArray<ArchitecturalZoneId>;
  readonly label: LocalizedText;
  readonly status: SceneModuleStatus;
  readonly sourceFilenames: ReadonlyArray<string>;
}
