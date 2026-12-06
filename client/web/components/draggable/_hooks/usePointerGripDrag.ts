"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  AUTO_SCROLL_EDGE_PX,
  getScrollParent,
  speedForDistance,
} from "@/components/draggable/_utils/autoScroll";

const DRAG_THRESHOLD_PX = 8;

interface UsePointerGripDragOptions<Target> {
  // Whether a pointerdown on the grip may start a gesture (pointer type, button).
  acceptPointer: (e: React.PointerEvent) => boolean;
  // Runs after the pointer is accepted and no gesture is active, before the
  // gesture starts.
  onPress?: (e: React.PointerEvent) => void;
  // Hit-test at a viewport point; null when nothing droppable is under it.
  resolveTarget: (x: number, y: number) => Target | null;
  sameTarget: (a: Target, b: Target) => boolean;
  onTargetChange: (target: Target | null) => void;
  // The pointer moved past the drag threshold.
  onStart: () => void;
  // The gesture finished in any way (drop, cancel, unmount mid-drag).
  onEnd: () => void;
  onDrop: (target: Target) => void;
}

// Grip-initiated pointer drag: the grip's pointer is tracked through window
// listeners, the viewport auto-scrolls near the scroll parent's edges, and the
// drop target is re-resolved on every move and after every auto-scroll step.
// Callers own what a target is and what a drop does.
export function usePointerGripDrag<Target>(
  options: UsePointerGripDragOptions<Target>,
) {
  // Window listeners bind at pointerdown; the ref keeps the latest callbacks
  // reachable from those closures across re-renders.
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const pointerIdRef = useRef<number | null>(null);
  const draggingRef = useRef(false);
  const dragOccurredRef = useRef(false);
  const lastPointRef = useRef({ x: 0, y: 0 });
  const dropTargetRef = useRef<Target | null>(null);
  const scrollParentRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const removeListenersRef = useRef<(() => void) | null>(null);

  const endGesture = useCallback(() => {
    pointerIdRef.current = null;
    draggingRef.current = false;
    removeListenersRef.current?.();
    removeListenersRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    scrollParentRef.current = null;
    dropTargetRef.current = null;
    optionsRef.current.onEnd();
  }, []);

  useEffect(
    () => () => {
      if (pointerIdRef.current !== null) endGesture();
    },
    [endGesture],
  );

  const updateDropTarget = useCallback((x: number, y: number) => {
    const { resolveTarget, sameTarget, onTargetChange } = optionsRef.current;
    const next = resolveTarget(x, y);
    const prev = dropTargetRef.current;
    const unchanged =
      prev === next || (!!prev && !!next && sameTarget(prev, next));
    if (!unchanged) {
      dropTargetRef.current = next;
      onTargetChange(next);
    }
  }, []);

  const autoScrollStep = useCallback(() => {
    const scrollParent = scrollParentRef.current;
    if (scrollParent) {
      const isRoot = scrollParent === document.scrollingElement;
      const rect = isRoot ? null : scrollParent.getBoundingClientRect();
      const top = Math.max(rect?.top ?? 0, 0);
      const bottom = Math.min(rect?.bottom ?? Infinity, window.innerHeight);
      const y = lastPointRef.current.y;

      let delta = 0;
      if (y - top < AUTO_SCROLL_EDGE_PX) {
        delta = -speedForDistance(y - top);
      } else if (bottom - y < AUTO_SCROLL_EDGE_PX) {
        delta = speedForDistance(bottom - y);
      }

      if (delta !== 0) {
        const before = scrollParent.scrollTop;
        scrollParent.scrollTop = before + delta;
        // Content moved under a stationary pointer; re-resolve the target.
        if (scrollParent.scrollTop !== before)
          updateDropTarget(lastPointRef.current.x, lastPointRef.current.y);
      }
    }
    rafRef.current = requestAnimationFrame(autoScrollStep);
  }, [updateDropTarget]);

  const onGripPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!optionsRef.current.acceptPointer(e)) return;
      if (pointerIdRef.current !== null) return;
      optionsRef.current.onPress?.(e);

      pointerIdRef.current = e.pointerId;
      draggingRef.current = false;
      dragOccurredRef.current = false;
      const start = { x: e.clientX, y: e.clientY };
      lastPointRef.current = start;
      const gripEl = e.currentTarget as HTMLElement;

      const handleMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerIdRef.current) return;
        lastPointRef.current = { x: ev.clientX, y: ev.clientY };

        if (!draggingRef.current) {
          const dx = ev.clientX - start.x;
          const dy = ev.clientY - start.y;
          if (dx * dx + dy * dy <= DRAG_THRESHOLD_PX * DRAG_THRESHOLD_PX)
            return;
          draggingRef.current = true;
          dragOccurredRef.current = true;
          optionsRef.current.onStart();
          scrollParentRef.current = getScrollParent(gripEl);
          rafRef.current = requestAnimationFrame(autoScrollStep);
        }
        updateDropTarget(ev.clientX, ev.clientY);
      };

      const handleUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerIdRef.current) return;
        const wasDragging = draggingRef.current;
        const target = dropTargetRef.current;
        endGesture();
        if (!wasDragging || !target) return;
        optionsRef.current.onDrop(target);
      };

      const handleCancel = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerIdRef.current) return;
        endGesture();
      };

      window.addEventListener("pointermove", handleMove);
      window.addEventListener("pointerup", handleUp);
      window.addEventListener("pointercancel", handleCancel);
      removeListenersRef.current = () => {
        window.removeEventListener("pointermove", handleMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleCancel);
      };
    },
    [updateDropTarget, autoScrollStep, endGesture],
  );

  // The browser synthesizes a click on the grip after touchend; a real drag
  // must not trigger the grip's click action on drop.
  const consumeDragClick = useCallback(() => {
    const occurred = dragOccurredRef.current;
    dragOccurredRef.current = false;
    return occurred;
  }, []);

  return { onGripPointerDown, consumeDragClick };
}
