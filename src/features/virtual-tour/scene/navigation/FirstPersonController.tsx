'use client';

import { type MutableRefObject, type RefObject, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { DEFAULT_FIRST_PERSON_CONFIG } from '../../config/tour-config';
import type { ArchitecturalZoneId } from '../../types';
import {
  ZONE_FIRST_PERSON_BOUNDS,
  clampLookAngles,
  resolveFirstPersonMovement,
} from './collision-bounds';

export interface TouchMoveVector {
  forward: number;
  strafe: number;
}

export interface FirstPersonControllerProps {
  readonly activeZoneId: ArchitecturalZoneId;
  readonly prefersReducedMotion: boolean;
  readonly resetCounter: number;
  readonly viewportContainerRef: RefObject<HTMLDivElement | null>;
  readonly touchMoveRef: MutableRefObject<TouchMoveVector>;
  readonly pointerLockSignal: number;
  readonly onPointerLockChange: (locked: boolean) => void;
  readonly onPointerLockError: (message: string | null) => void;
}

interface KeyState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
}

const EMPTY_KEYS: KeyState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  sprint: false,
};

function isEditableInput(target: EventTarget | null): boolean {
  const active = document.activeElement as HTMLElement | null;
  const candidate = (target as HTMLElement | null) ?? active;
  if (!candidate) {
    return false;
  }
  const tag = candidate.tagName?.toLowerCase();
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    Boolean(candidate.isContentEditable)
  );
}

function isFocusOnExternalControl(viewportEl: HTMLDivElement | null): boolean {
  const active = document.activeElement as HTMLElement | null;
  if (!active || active === document.body) {
    return false;
  }
  if (viewportEl && viewportEl.contains(active)) {
    return false;
  }
  const tag = active.tagName?.toLowerCase();
  return tag === 'a' || tag === 'button' || active.getAttribute('role') === 'tab';
}

/**
 * First-person grounded walk & look controller running inside the R3F Canvas.
 * Supports WASD/Arrows, optional Shift brisk walk, explicit click Pointer Lock
 * with Escape unlock, fallback canvas drag-to-look, mobile touch drag-to-look,
 * external D-pad vectors, smooth zone-entry transitions, and strict AABB collision.
 */
export function FirstPersonController({
  activeZoneId,
  prefersReducedMotion,
  resetCounter,
  viewportContainerRef,
  touchMoveRef,
  pointerLockSignal,
  onPointerLockChange,
  onPointerLockError,
}: FirstPersonControllerProps) {
  const { camera, gl } = useThree();
  const bounds = ZONE_FIRST_PERSON_BOUNDS[activeZoneId];

  const keysRef = useRef<KeyState>({ ...EMPTY_KEYS });
  const yawRef = useRef(bounds.startYaw);
  const pitchRef = useRef(bounds.startPitch);
  const posRef = useRef(new THREE.Vector3(...bounds.startPosition));
  const velocityRef = useRef(new THREE.Vector2(0, 0));
  const eulerRef = useRef(new THREE.Euler(bounds.startPitch, bounds.startYaw, 0, 'YXZ'));

  const isTransitioningRef = useRef(true);
  const transitionStartPos = useRef(new THREE.Vector3());
  const transitionStartQuat = useRef(new THREE.Quaternion());
  const transitionProgress = useRef(0);
  const targetStartQuat = useRef(new THREE.Quaternion());

  const dragStateRef = useRef<{ active: boolean; pointerId: number | null; lastX: number; lastY: number }>({
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0,
  });

  // Reset / enter first-person pose smoothly when active zone or reset counter changes
  useEffect(() => {
    const zBounds = ZONE_FIRST_PERSON_BOUNDS[activeZoneId];
    keysRef.current = { ...EMPTY_KEYS };
    velocityRef.current.set(0, 0);

    posRef.current.set(...zBounds.startPosition);
    yawRef.current = zBounds.startYaw;
    pitchRef.current = zBounds.startPitch;

    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = 56;
      camera.updateProjectionMatrix();
    }

    eulerRef.current.set(zBounds.startPitch, zBounds.startYaw, 0, 'YXZ');
    targetStartQuat.current.setFromEuler(eulerRef.current);

    if (prefersReducedMotion) {
      camera.position.copy(posRef.current);
      camera.quaternion.copy(targetStartQuat.current);
      isTransitioningRef.current = false;
      transitionProgress.current = 1;
    } else {
      transitionStartPos.current.copy(camera.position);
      transitionStartQuat.current.copy(camera.quaternion);
      transitionProgress.current = 0;
      isTransitioningRef.current = true;
    }
  }, [activeZoneId, resetCounter, prefersReducedMotion, camera]);

  // Trigger explicit Pointer Lock when requested by user button click
  useEffect(() => {
    if (pointerLockSignal <= 0) {
      return;
    }
    const domEl = gl.domElement;
    if (typeof domEl.requestPointerLock !== 'function') {
      onPointerLockError('Pointer lock is not supported in this browser; drag directly on the view to look around.');
      return;
    }
    try {
      const maybePromise = domEl.requestPointerLock() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          onPointerLockError('Pointer lock was blocked or declined. You can still drag the view to look around.');
        });
      }
      onPointerLockError(null);
    } catch {
      onPointerLockError('Pointer lock could not be activated. Drag directly on the view to look around.');
    }
  }, [pointerLockSignal, gl, onPointerLockError]);

  // Keyboard, Pointer Lock, Window Blur, and Drag-to-Look listeners
  useEffect(() => {
    const domEl = gl.domElement;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isEditableInput(e.target)) {
        return;
      }

      const code = e.code;
      const isArrowKey = code.startsWith('Arrow');
      if (
        isArrowKey &&
        document.pointerLockElement !== domEl &&
        isFocusOnExternalControl(viewportContainerRef.current)
      ) {
        return;
      }
      let handled = true;
      if (code === 'KeyW' || code === 'ArrowUp') keysRef.current.forward = true;
      else if (code === 'KeyS' || code === 'ArrowDown') keysRef.current.backward = true;
      else if (code === 'KeyA' || code === 'ArrowLeft') keysRef.current.left = true;
      else if (code === 'KeyD' || code === 'ArrowRight') keysRef.current.right = true;
      else if (code === 'ShiftLeft' || code === 'ShiftRight') keysRef.current.sprint = true;
      else handled = false;

      if (handled && code.startsWith('Arrow')) {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') keysRef.current.forward = false;
      else if (code === 'KeyS' || code === 'ArrowDown') keysRef.current.backward = false;
      else if (code === 'KeyA' || code === 'ArrowLeft') keysRef.current.left = false;
      else if (code === 'KeyD' || code === 'ArrowRight') keysRef.current.right = false;
      else if (code === 'ShiftLeft' || code === 'ShiftRight') keysRef.current.sprint = false;
    };

    const resetAllInput = () => {
      keysRef.current = { ...EMPTY_KEYS };
      dragStateRef.current.active = false;
      dragStateRef.current.pointerId = null;
    };

    const handlePointerLockChange = () => {
      const locked = document.pointerLockElement === domEl;
      onPointerLockChange(locked);
      if (locked) {
        onPointerLockError(null);
      } else {
        resetAllInput();
      }
    };

    const handlePointerLockError = () => {
      onPointerLockChange(false);
      onPointerLockError('Pointer lock unavailable. Drag on the scene directly to look around.');
    };

    const handleMouseMoveLocked = (e: MouseEvent) => {
      if (document.pointerLockElement !== domEl) {
        return;
      }
      isTransitioningRef.current = false;
      const sens = DEFAULT_FIRST_PERSON_CONFIG.mouseSensitivity;
      const clamped = clampLookAngles(
        yawRef.current - e.movementX * sens,
        pitchRef.current - e.movementY * sens,
        ZONE_FIRST_PERSON_BOUNDS[activeZoneId].lookBounds,
      );
      yawRef.current = clamped.yaw;
      pitchRef.current = clamped.pitch;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (document.pointerLockElement === domEl) {
        return;
      }
      dragStateRef.current = {
        active: true,
        pointerId: e.pointerId,
        lastX: e.clientX,
        lastY: e.clientY,
      };
      try {
        domEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported in synthetic browser environments
      }
    };

    const handlePointerMoveDrag = (e: PointerEvent) => {
      if (
        !dragStateRef.current.active ||
        dragStateRef.current.pointerId !== e.pointerId ||
        document.pointerLockElement === domEl
      ) {
        return;
      }
      isTransitioningRef.current = false;
      const dx = e.clientX - dragStateRef.current.lastX;
      const dy = e.clientY - dragStateRef.current.lastY;
      dragStateRef.current.lastX = e.clientX;
      dragStateRef.current.lastY = e.clientY;

      const sens =
        e.pointerType === 'touch'
          ? DEFAULT_FIRST_PERSON_CONFIG.touchLookSensitivity
          : DEFAULT_FIRST_PERSON_CONFIG.mouseSensitivity * 1.3;
      const clamped = clampLookAngles(
        yawRef.current + dx * sens * 0.85,
        pitchRef.current + dy * sens * 0.85,
        ZONE_FIRST_PERSON_BOUNDS[activeZoneId].lookBounds,
      );
      yawRef.current = clamped.yaw;
      pitchRef.current = clamped.pitch;
    };

    const handlePointerEnd = (e: PointerEvent) => {
      if (dragStateRef.current.pointerId === e.pointerId) {
        dragStateRef.current.active = false;
        dragStateRef.current.pointerId = null;
        try {
          if (domEl.hasPointerCapture(e.pointerId)) {
            domEl.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release failure
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', resetAllInput);
    document.addEventListener('pointerlockchange', handlePointerLockChange);
    document.addEventListener('pointerlockerror', handlePointerLockError);
    document.addEventListener('mousemove', handleMouseMoveLocked);
    domEl.addEventListener('pointerdown', handlePointerDown);
    domEl.addEventListener('pointermove', handlePointerMoveDrag);
    domEl.addEventListener('pointerup', handlePointerEnd);
    domEl.addEventListener('pointercancel', handlePointerEnd);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', resetAllInput);
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      document.removeEventListener('pointerlockerror', handlePointerLockError);
      document.removeEventListener('mousemove', handleMouseMoveLocked);
      domEl.removeEventListener('pointerdown', handlePointerDown);
      domEl.removeEventListener('pointermove', handlePointerMoveDrag);
      domEl.removeEventListener('pointerup', handlePointerEnd);
      domEl.removeEventListener('pointercancel', handlePointerEnd);

      if (document.pointerLockElement === domEl) {
        try {
          document.exitPointerLock();
        } catch {
          // Safe cleanup on unmount or mode exit
        }
      }
    };
  }, [activeZoneId, gl, viewportContainerRef, onPointerLockChange, onPointerLockError]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const zBounds = ZONE_FIRST_PERSON_BOUNDS[activeZoneId];

    // Smooth entry camera interpolation from orbit view into human eye level
    if (isTransitioningRef.current) {
      transitionProgress.current = Math.min(1, transitionProgress.current + delta * 2.4);
      const t = 1 - Math.pow(1 - transitionProgress.current, 3);
      camera.position.lerpVectors(transitionStartPos.current, posRef.current, t);
      camera.quaternion.slerpQuaternions(transitionStartQuat.current, targetStartQuat.current, t);
      if (transitionProgress.current >= 1) {
        isTransitioningRef.current = false;
      }
      return;
    }

    // Read desktop keyboard & mobile touch pad input
    const keys = keysRef.current;
    const touch = touchMoveRef.current;
    const inputForward = (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0) + touch.forward;
    const inputStrafe = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + touch.strafe;

    const clampedForward = Math.max(-1, Math.min(1, inputForward));
    const clampedStrafe = Math.max(-1, Math.min(1, inputStrafe));
    const hasMovementInput = clampedForward !== 0 || clampedStrafe !== 0;

    if (hasMovementInput) {
      const length = Math.hypot(clampedForward, clampedStrafe);
      const normF = length > 1 ? clampedForward / length : clampedForward;
      const normS = length > 1 ? clampedStrafe / length : clampedStrafe;
      const speed =
        DEFAULT_FIRST_PERSON_CONFIG.walkSpeed *
        (keys.sprint ? DEFAULT_FIRST_PERSON_CONFIG.sprintMultiplier : 1);

      const sinY = Math.sin(yawRef.current);
      const cosY = Math.cos(yawRef.current);
      // Forward vector in XZ for yaw: (-sin(yaw), -cos(yaw)); Right vector: (cos(yaw), -sin(yaw))
      const targetVx = (-sinY * normF + cosY * normS) * speed;
      const targetVz = (-cosY * normF - sinY * normS) * speed;

      if (prefersReducedMotion) {
        velocityRef.current.set(targetVx, targetVz);
      } else {
        const accel = 1 - Math.exp(-DEFAULT_FIRST_PERSON_CONFIG.transitionSmoothing * delta);
        velocityRef.current.x = THREE.MathUtils.lerp(velocityRef.current.x, targetVx, accel);
        velocityRef.current.y = THREE.MathUtils.lerp(velocityRef.current.y, targetVz, accel);
      }
    } else if (prefersReducedMotion) {
      velocityRef.current.set(0, 0);
    } else {
      const decel = 1 - Math.exp(-10.0 * delta);
      velocityRef.current.x = THREE.MathUtils.lerp(velocityRef.current.x, 0, decel);
      velocityRef.current.y = THREE.MathUtils.lerp(velocityRef.current.y, 0, decel);
      if (velocityRef.current.lengthSq() < 0.0001) {
        velocityRef.current.set(0, 0);
      }
    }

    if (velocityRef.current.x !== 0 || velocityRef.current.y !== 0) {
      const resolved = resolveFirstPersonMovement({
        currentX: posRef.current.x,
        currentZ: posRef.current.z,
        deltaX: velocityRef.current.x * delta,
        deltaZ: velocityRef.current.y * delta,
        bounds: zBounds,
        radius: 0.2,
      });
      posRef.current.x = resolved.x;
      posRef.current.z = resolved.z;
    }

    posRef.current.y = zBounds.walkBounds.eyeY;
    camera.position.copy(posRef.current);
    eulerRef.current.set(pitchRef.current, yawRef.current, 0, 'YXZ');
    camera.quaternion.setFromEuler(eulerRef.current);
  });

  return null;
}
