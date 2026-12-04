import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import {
  clientToCanvasPoint,
  type CanvasGesturePoint,
} from "@/hooks/useCanvasGestures";
import {
  buildReorderPreview,
  findReorderTarget,
  reorderDropIndex,
  type GraphLayout,
  type ReorderPreview,
  type ReorderTarget,
} from "../../../_lib/graphModel";
import {
  localToContentPoint,
  type ReorderState,
} from "../_utils/graphCanvasHelpers";

// Dragging a queue member sideways within its lane reorders the queue: the
// grabbed node follows the pointer x-locked over a live bubble preview, and on
// release the preview holds until the regen's layout lands. Pointer-driven on
// desktop; touch grabs through the gesture recognizer's long-press.
export function useLaneReorder({
  layout,
  layoutRef,
  scrollerRef,
  contentRef,
  touch,
  linkDragActive,
  onReorderMember,
}: {
  layout: GraphLayout;
  layoutRef: RefObject<GraphLayout>;
  scrollerRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  touch: boolean;
  linkDragActive: boolean;
  onReorderMember: (
    queueId: string,
    plannerId: string,
    toIndex: number,
  ) => void;
}) {
  const [reorder, setReorder] = useState<ReorderState | null>(null);
  const [dragOver, setDragOver] = useState<ReorderTarget | null>(null);
  const reorderRef = useRef<ReorderState | null>(null);
  const dragOverRef = useRef<ReorderTarget | null>(null);
  const didReorderDragRef = useRef(false);
  const reorderTeardownRef = useRef<(() => void) | null>(null);
  const touchReorderRef = useRef<{
    draggedId: string;
    laneKey: string;
    grabX: number;
  } | null>(null);

  const applyReorder = (
    next: ReorderState | null,
    over: ReorderTarget | null,
  ) => {
    reorderRef.current = next;
    dragOverRef.current = over;
    setReorder(next);
    setDragOver(over);
  };

  // The click that ends a drag is swallowed; the flag clears on the next tick.
  const releaseClickSuppression = () => {
    window.setTimeout(() => {
      didReorderDragRef.current = false;
    }, 0);
  };

  useEffect(() => () => reorderTeardownRef.current?.(), []);

  // The regen actually moved the node — release the held preview before paint.
  useLayoutEffect(() => {
    const state = reorderRef.current;
    if (state?.phase !== "settle") return;
    const laid = layout.nodeById.get(state.id);
    const held = state.held;
    if (!laid || !held || laid.x !== held.x || laid.w !== held.w) {
      applyReorder(null, null);
    }
  }, [layout]);

  const settling = reorder?.phase === "settle";
  useEffect(() => {
    if (!settling) return;
    const timer = window.setTimeout(() => {
      if (reorderRef.current?.phase === "settle") applyReorder(null, null);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [settling]);

  const reorderPreview = useMemo<ReorderPreview | null>(
    () =>
      reorder
        ? buildReorderPreview(layout, reorder.laneKey, reorder.id, dragOver)
        : null,
    [layout, reorder, dragOver],
  );
  const reorderPreviewRef = useRef(reorderPreview);
  reorderPreviewRef.current = reorderPreview;

  // During settle, render the preview frozen at drop time — the optimistic
  // queue update reorders the lane arrays, which would collapse a live one.
  const activePreview =
    reorder?.phase === "settle" ? (reorder.frozen ?? null) : reorderPreview;

  const commitReorder = () => {
    const state = reorderRef.current;
    const over = dragOverRef.current;
    if (!state || state.phase !== "drag") return;
    const laidLane = layoutRef.current.lanes.find(
      (l) => l.lane.key === state.laneKey,
    );
    const queue = laidLane?.lane.queue;
    if (!laidLane || !queue || !over) {
      applyReorder(null, null);
      return;
    }
    const toIndex = reorderDropIndex(laidLane, state.id, over);
    if (toIndex === null) {
      applyReorder(null, null);
      return;
    }
    onReorderMember(queue.id, state.id, toIndex);
    const laid = layoutRef.current.nodeById.get(state.id);
    applyReorder(
      {
        ...state,
        phase: "settle",
        held: laid ? { x: laid.x, w: laid.w } : null,
        frozen: reorderPreviewRef.current,
      },
      over,
    );
  };

  const beginReorder = (
    e: ReactPointerEvent<HTMLDivElement>,
    draggedId: string,
    laneKey: string,
  ) => {
    // Touch drives reorder through the gesture recognizer (long-press to grab).
    if (touch) return;
    if (e.button !== 0 || linkDragActive) return;
    if (reorderRef.current?.phase === "drag") return;
    const contentEl = contentRef.current;
    if (!contentEl) return;
    const nodeEl = e.currentTarget;
    const pointerId = e.pointerId;
    const grabX = clientToCanvasPoint(
      contentEl.getBoundingClientRect(),
      e.clientX,
      e.clientY,
    ).x;
    let active = false;
    let lastClientX = e.clientX;

    const update = (clientX: number) => {
      lastClientX = clientX;
      const x = clientToCanvasPoint(
        contentEl.getBoundingClientRect(),
        clientX,
        0,
      ).x;
      const dx = x - grabX;
      if (!active) {
        if (Math.abs(dx) < 5) return;
        active = true;
        didReorderDragRef.current = true;
        dragOverRef.current = null;
        try {
          nodeEl.setPointerCapture(pointerId);
        } catch {
          // pointer already released
        }
      }
      // Keep the last target while over the grabbed node's own slot or a gap.
      const found = findReorderTarget(layoutRef.current, laneKey, x, draggedId);
      const over = found ?? dragOverRef.current;
      applyReorder({ id: draggedId, laneKey, dx, phase: "drag" }, over);
    };

    const finish = (commit: boolean) => {
      reorderTeardownRef.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
      scrollerRef.current?.removeEventListener("scroll", onScroll);
      try {
        nodeEl.releasePointerCapture(pointerId);
      } catch {
        // never captured
      }
      if (!active) return;
      releaseClickSuppression();
      if (commit) commitReorder();
      else applyReorder(null, null);
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) update(ev.clientX);
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) finish(true);
    };
    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) finish(false);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") finish(false);
    };
    const onScroll = () => {
      if (active) update(lastClientX);
    };

    reorderTeardownRef.current = () => finish(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
    scrollerRef.current?.addEventListener("scroll", onScroll, {
      passive: true,
    });
  };

  const startTouchReorder = (
    draggedId: string,
    laneKey: string,
    grabX: number,
  ) => {
    touchReorderRef.current = { draggedId, laneKey, grabX };
    didReorderDragRef.current = true;
    applyReorder({ id: draggedId, laneKey, dx: 0, phase: "drag" }, null);
  };

  // False when no touch reorder is active, so the drag pans instead.
  const dragTouchReorder = (pt: CanvasGesturePoint): boolean => {
    const active = touchReorderRef.current;
    if (!active) return false;
    const cp = localToContentPoint(scrollerRef.current, contentRef.current, pt);
    const over =
      findReorderTarget(
        layoutRef.current,
        active.laneKey,
        cp.x,
        active.draggedId,
      ) ?? dragOverRef.current;
    applyReorder(
      {
        id: active.draggedId,
        laneKey: active.laneKey,
        dx: cp.x - active.grabX,
        phase: "drag",
      },
      over,
    );
    return true;
  };

  const endTouchReorder = () => {
    if (!touchReorderRef.current) return;
    touchReorderRef.current = null;
    commitReorder();
    releaseClickSuppression();
  };

  return {
    reorder,
    activePreview,
    didReorderDragRef,
    beginReorder,
    startTouchReorder,
    dragTouchReorder,
    endTouchReorder,
  };
}
