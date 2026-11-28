'use client';

import { useEffect, type RefObject } from 'react';

export interface UseMenuDismissOptions {
  isOpen: boolean;
  onClose: () => void;
  containerRef: RefObject<HTMLElement | null>;
  triggerRef?: RefObject<HTMLElement | null>;
  restoreFocusOnEscape?: boolean;
}

/**
 * Handles Escape-key dismissal (with trigger focus restoration) and
 * outside pointer interaction for dropdowns and mega menus.
 */
export function useMenuDismiss({
  isOpen,
  onClose,
  containerRef,
  triggerRef,
  restoreFocusOnEscape = true,
}: UseMenuDismissOptions) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        if (restoreFocusOnEscape) {
          triggerRef?.current?.focus();
        }
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen, onClose, containerRef, triggerRef, restoreFocusOnEscape]);
}
