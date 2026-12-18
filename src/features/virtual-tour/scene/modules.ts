import type { SceneModuleKey, VirtualTourSceneModulePlaceholder } from '../types';
import { VIRTUAL_TOUR_SCENE_MODULES } from '../config/tour-config';

export function getSceneModulePlaceholder(
  key: SceneModuleKey,
): VirtualTourSceneModulePlaceholder {
  return (
    VIRTUAL_TOUR_SCENE_MODULES.find((m) => m.key === key) ??
    VIRTUAL_TOUR_SCENE_MODULES[0]!
  );
}
