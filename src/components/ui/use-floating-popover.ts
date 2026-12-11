'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import {
  computeFloatingPopoverPosition,
  isTriggerOutOfBounds,
  type FloatingPopoverPosition,
} from '@/lib/floating-position';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export type FloatingAlignOption = 'left' | 'right' | 'responsive-right';

export interface UseFloatingPopoverOptions {
  isOpen: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
  menuRef: RefObject<HTMLElement | null>;
  preferredWidth: number | 'trigger';
  minWidth?: number;
  estimatedHeight: number;
  align?: FloatingAlignOption;
  margin?: number;
  gap?: number;
  restoreFocusOnEscape?: boolean;
}

export interface UseFloatingPopoverResult {
  portalTarget: HTMLElement | null;
  position: FloatingPopoverPosition | null;
}

function resolveAlign(align: FloatingAlignOption, viewportWidth: number): 'left' | 'right' {
  if (align === 'responsive-right') {
    return viewportWidth >= 640 ? 'right' : 'left';
  }
  return align;
}

export function useFloatingPopover({
  isOpen,
  onClose,
  triggerRef,
  menuRef,
  preferredWidth,
  minWidth = 0,
  estimatedHeight,
  align = 'left',
  margin = 8,
  gap = 6,
  restoreFocusOnEscape = true,
}: UseFloatingPopoverOptions): UseFloatingPopoverResult {
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const [position, setPosition] = useState<FloatingPopoverPosition | null>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const updatePosition = useCallback(
    (closeIfOutOfView: boolean) => {
      const trigger = triggerRef.current;
      if (!trigger || typeof window === 'undefined') {
        return;
      }

      const rect = trigger.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      if (closeIfOutOfView) {
        if (
          isTriggerOutOfBounds(rect, {
            top: 0,
            bottom: viewportHeight,
            left: 0,
            right: viewportWidth,
          })
        ) {
          onCloseRef.current();
          return;
        }

        const dialogScrollBody = trigger.closest<HTMLElement>('[data-dialog-scroll-body="true"]');
        if (dialogScrollBody) {
          const bodyRect = dialogScrollBody.getBoundingClientRect();
          if (isTriggerOutOfBounds(rect, bodyRect)) {
            onCloseRef.current();
            return;
          }
        }
      }

      const resolvedPreferredWidth =
        preferredWidth === 'trigger' ? Math.max(rect.width, minWidth) : preferredWidth;

      const nextPosition = computeFloatingPopoverPosition({
        triggerRect: {
          top: rect.top,
          bottom: rect.bottom,
          left: rect.left,
          right: rect.right,
          width: rect.width,
          height: rect.height,
        },
        preferredWidth: resolvedPreferredWidth,
        estimatedHeight,
        viewportWidth,
        viewportHeight,
        margin,
        gap,
        align: resolveAlign(align, viewportWidth),
      });

      setPosition((prev) => {
        if (
          prev &&
          prev.top === nextPosition.top &&
          prev.anchorBottom === nextPosition.anchorBottom &&
          prev.left === nextPosition.left &&
          prev.width === nextPosition.width &&
          prev.maxHeight === nextPosition.maxHeight &&
          prev.placement === nextPosition.placement
        ) {
          return prev;
        }
        return nextPosition;
      });
    },
    [align, estimatedHeight, gap, margin, minWidth, preferredWidth, triggerRef],
  );

  useIsomorphicLayoutEffect(() => {
    if (!isOpen || typeof document === 'undefined') {
      return;
    }

    const trigger = triggerRef.current;
    const dialog = trigger?.closest('dialog') ?? null;
    setPortalTarget(dialog ?? document.body);
    updatePosition(false);
  }, [isOpen, triggerRef, updatePosition]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let rafId: number | null = null;

    const scheduleReposition = (closeIfOutOfView: boolean) => {
      if (rafId !== null) {
        return;
      }
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updatePosition(closeIfOutOfView);
      });
    };

    const handleScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && menuRef.current?.contains(target)) {
        return;
      }
      scheduleReposition(true);
    };

    const handleResize = () => {
      scheduleReposition(false);
    };

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      onCloseRef.current();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        if (restoreFocusOnEscape) {
          triggerRef.current?.focus();
        }
      }
    };

    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, menuRef, restoreFocusOnEscape, triggerRef, updatePosition]);

  return { portalTarget, position };
}
