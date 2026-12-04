"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "@/components/ui";
import { logRange } from "@/utils/logScale";
import {
  useCanvasGestures,
  pinchZoomDelta,
  wheelZoomDelta,
  clientToCanvasPoint,
  type CanvasGesturePoint,
  type CanvasPinchInfo,
} from "@/hooks/useCanvasGestures";
import type { MindmapLayout } from "../../_lib/mindmapModel";
import {
  MINDMAP_ZOOM_MIN_SCALE,
  MINDMAP_ZOOM_MAX_SCALE,
} from "../../_lib/mindmapModel";
import {
  buildDrawList,
  computeFocus as computeFocusSet,
  hitTestEdge,
  hitTestNode,
  paintMindmap,
  panForScaleChange,
  panToCenter,
  resolveColors,
  worldToScreen,
  type Colors,
  type DrawList,
  type DrawNode,
} from "./mindmapDraw";
import {
  container as containerClass,
  canvas as canvasClass,
  openChip as openChipClass,
} from "./MindmapCanvas.css";

type MindmapCanvasProps = {
  layout: MindmapLayout;
  scale: number;
  // Bumped by the page when the layout mode switches, to re-center and refit.
  refitToken?: string | number;
  // Touch mode (mobile): the gesture recognizer owns pan/pinch/tap instead of
  // the mouse pan + hover focus.
  touch?: boolean;
  onZoomDelta: (delta: number) => void;
  onFit: (viewportWidth: number, viewportHeight: number) => void;
};

const MAX_DPR = 2;
const MINDMAP_LOG_RANGE = logRange(
  MINDMAP_ZOOM_MIN_SCALE,
  MINDMAP_ZOOM_MAX_SCALE,
);

// Leaving a node holds the dim for this long before everything brightens
// again, so a glance from one node to the next doesn't flash the whole map.
const FOCUS_CLEAR_DELAY_MS = 200;

export function MindmapCanvas({
  layout,
  scale,
  refitToken,
  touch = false,
  onZoomDelta,
  onFit,
}: MindmapCanvasProps) {
  const { dark } = useTheme();
  const router = useRouter();

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const measureRef = useRef<CanvasRenderingContext2D | null>(null);

  const [colors, setColors] = useState<Colors | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const selectedNodeIdRef = useRef<string | null>(null);
  selectedNodeIdRef.current = selectedNodeId;
  const chipRef = useRef<HTMLButtonElement>(null);
  const selectedDrawNodeRef = useRef<DrawNode | null>(null);

  const panRef = useRef({ x: 0, y: 0 });
  const scaleRef = useRef(scale);
  const prevScaleRef = useRef<number | null>(null);
  const sizeRef = useRef({ w: 0, h: 0 });
  const dprRef = useRef(1);
  const pivotRef = useRef<{ x: number; y: number } | null>(null);
  const focusRef = useRef<Set<string> | null>(null);
  const hoverIdRef = useRef<string | null>(null);
  const clearFocusTimerRef = useRef<number | null>(null);
  const isPanningRef = useRef(false);
  const didInitRef = useRef(false);
  const rafRef = useRef(0);
  const onFitRef = useRef(onFit);
  onFitRef.current = onFit;
  const onZoomDeltaRef = useRef(onZoomDelta);
  onZoomDeltaRef.current = onZoomDelta;

  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const panTeardownRef = useRef<(() => void) | null>(null);

  const drawListRef = useRef<DrawList | null>(null);
  const parentById = useMemo(() => {
    const map = new Map<string, string>();
    for (const edge of layout.edges) map.set(edge.toId, edge.fromId);
    return map;
  }, [layout]);
  const nodeById = layout.nodeById;

  const drawList = useMemo(() => {
    if (!colors) return null;
    let mctx = measureRef.current;
    if (!mctx) {
      mctx = document.createElement("canvas").getContext("2d");
      measureRef.current = mctx;
    }
    return mctx ? buildDrawList(layout, colors, mctx) : null;
  }, [layout, colors]);
  drawListRef.current = drawList;

  // The Open chip tracks its node through pan/zoom: projected world->screen
  // each frame, offset just past the node's right edge and vertically centred.
  const positionChip = useCallback(() => {
    const chip = chipRef.current;
    const sel = selectedDrawNodeRef.current;
    if (!chip || !sel) return;
    const { x: sx, y: sy } = worldToScreen(
      { x: sel.x + sel.w, y: sel.cy },
      { scale: scaleRef.current, pan: panRef.current },
    );
    chip.style.transform = `translate(${Math.round(sx + 8)}px, ${Math.round(sy)}px) translateY(-50%)`;
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const list = drawListRef.current;
    if (!canvas || !list) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { w, h } = sizeRef.current;
    paintMindmap(ctx, list, {
      w,
      h,
      dpr: dprRef.current,
      view: { scale: scaleRef.current, pan: panRef.current },
      focus: focusRef.current,
    });
    positionChip();
  }, [positionChip]);

  const scheduleDraw = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      draw();
    });
  }, [draw]);

  const cancelClearTimer = useCallback(() => {
    if (clearFocusTimerRef.current !== null) {
      clearTimeout(clearFocusTimerRef.current);
      clearFocusTimerRef.current = null;
    }
  }, []);

  // Un-dim after a grace period rather than instantly, so passing off a node
  // into empty space (or a brief exit) doesn't strobe the map. A fresh hover
  // cancels this before it fires, switching focus with no flash between.
  const scheduleFocusClear = useCallback(() => {
    if (hoverIdRef.current === null || clearFocusTimerRef.current !== null)
      return;
    clearFocusTimerRef.current = window.setTimeout(() => {
      clearFocusTimerRef.current = null;
      hoverIdRef.current = null;
      focusRef.current = null;
      scheduleDraw();
    }, FOCUS_CLEAR_DELAY_MS);
  }, [scheduleDraw]);

  // Reads layout through a ref so it stays identity-stable — a [layout] dep
  // would churn the size effect, re-subscribing the observer and reallocating
  // (clearing) the canvas on every toggle/data change.
  const centerOnMe = useCallback((s: number) => {
    const { w, h } = sizeRef.current;
    const l = layoutRef.current;
    panRef.current = panToCenter(
      { w, h },
      { x: l.centerX, y: l.centerY },
      s,
    );
  }, []);

  const recenterAndFit = useCallback(
    (w: number, h: number) => {
      centerOnMe(scaleRef.current);
      onFitRef.current(w, h);
    },
    [centerOnMe],
  );

  // Resolve theme colors on mount and whenever the theme flips.
  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;
    setColors(resolveColors(host));
  }, [dark]);

  // Redraw once fonts settle — the first draw may use fallback metrics.
  useEffect(() => {
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) {
        // Re-bake labels against the real font, then repaint.
        setColors((prev) => (prev ? { ...prev } : prev));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Size the canvas to its container (DPR-aware) and, on the first real size,
  // center on "Me" and report the viewport so the page can pick a fit zoom.
  useEffect(() => {
    const host = containerRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const syncSize = () => {
      // Layout metrics, not getBoundingClientRect: the backing store must
      // track the element's layout size, unaffected by ancestor transforms.
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w === 0 || h === 0) return;
      sizeRef.current = { w, h };
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      dprRef.current = dpr;
      const pxW = Math.round(w * dpr);
      const pxH = Math.round(h * dpr);
      // Assigning canvas.width/height clears the backing store, so only touch
      // it when the pixel size actually changed — otherwise the map blanks
      // for a frame on every unrelated resize notification.
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }
      if (!didInitRef.current) {
        didInitRef.current = true;
        prevScaleRef.current = scaleRef.current;
        recenterAndFit(w, h);
      }
      scheduleDraw();
    };
    const observer = new ResizeObserver(syncSize);
    observer.observe(host);
    syncSize();

    // A devicePixelRatio change with no CSS-size change (dragging between
    // mixed-DPR monitors) never fires the ResizeObserver — watch it directly.
    let mql: MediaQueryList | null = null;
    const onDprChange = () => {
      mql?.removeEventListener("change", onDprChange);
      syncSize();
      watchDpr();
    };
    const watchDpr = () => {
      mql = window.matchMedia(
        `(resolution: ${window.devicePixelRatio || 1}dppx)`,
      );
      mql.addEventListener("change", onDprChange);
    };
    watchDpr();

    return () => {
      observer.disconnect();
      mql?.removeEventListener("change", onDprChange);
    };
  }, [recenterAndFit, scheduleDraw]);

  // Re-center and refit when the page switches layout mode — the geometry
  // changes wholesale, so the old zoom would frame it poorly. Skips the first
  // run (the size effect already fits on mount).
  const refitFirstRef = useRef(true);
  useEffect(() => {
    if (refitFirstRef.current) {
      refitFirstRef.current = false;
      return;
    }
    const { w, h } = sizeRef.current;
    if (w <= 0 || h <= 0) return;
    recenterAndFit(w, h);
    scheduleDraw();
  }, [refitToken, recenterAndFit, scheduleDraw]);

  // Apply a scale change: pivot the view on the cursor (or the viewport center
  // for the slider) so the point under the pivot stays fixed.
  useEffect(() => {
    scaleRef.current = scale;
    const prev = prevScaleRef.current;
    if (prev === null || prev === scale) {
      prevScaleRef.current = scale;
      scheduleDraw();
      return;
    }
    const { w, h } = sizeRef.current;
    const pivot = pivotRef.current ?? { x: w / 2, y: h / 2 };
    pivotRef.current = null;
    panRef.current = panForScaleChange(pivot, panRef.current, prev, scale);
    prevScaleRef.current = scale;
    scheduleDraw();
  }, [scale, scheduleDraw]);

  // A rebuilt layout invalidates the hovered id set (it references old nodes),
  // so drop the focus before repainting or dimming lands on stale ids.
  useEffect(() => {
    cancelClearTimer();
    hoverIdRef.current = null;
    focusRef.current = null;
    setSelectedNodeId(null);
    scheduleDraw();
  }, [drawList, cancelClearTimer, scheduleDraw]);

  // Native, non-passive wheel: ctrl/meta (or pinch) zooms at the cursor,
  // everything else pans.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      const step = e.deltaMode === 1 ? 16 : 1;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        pivotRef.current = clientToCanvasPoint(rect, e.clientX, e.clientY);
        onZoomDeltaRef.current(wheelZoomDelta(e));
        // A clamped no-op zoom won't re-run the scale effect to consume the
        // pivot; drop it next frame so a later slider zoom uses the center.
        requestAnimationFrame(() => {
          pivotRef.current = null;
        });
        return;
      }
      e.preventDefault();
      panRef.current = {
        x: panRef.current.x - e.deltaX * step,
        y: panRef.current.y - e.deltaY * step,
      };
      scheduleDraw();
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [scheduleDraw]);

  // Reset the ref, not just cancel — StrictMode's dev mount/unmount/remount
  // runs this cleanup mid-flight, and a stale non-zero rafRef would make
  // scheduleDraw think a frame is forever pending and never repaint.
  useEffect(
    () => () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      if (clearFocusTimerRef.current !== null) {
        clearTimeout(clearFocusTimerRef.current);
        clearFocusTimerRef.current = null;
      }
      panTeardownRef.current?.();
    },
    [],
  );

  const hitTest = useCallback(
    (screenX: number, screenY: number): DrawNode | null => {
      const list = drawListRef.current;
      if (!list) return null;
      return hitTestNode(
        list,
        { x: screenX, y: screenY },
        { scale: scaleRef.current, pan: panRef.current },
      );
    },
    [],
  );

  // Nearest branch under the cursor (its child-node id), or null.
  const edgeHitTest = useCallback(
    (screenX: number, screenY: number): string | null => {
      const list = drawListRef.current;
      if (!list) return null;
      return hitTestEdge(
        list,
        { x: screenX, y: screenY },
        { scale: scaleRef.current, pan: panRef.current },
      );
    },
    [],
  );

  const computeFocus = useCallback(
    (id: string): Set<string> => computeFocusSet(id, parentById, nodeById),
    [parentById, nodeById],
  );

  const handleHover = useCallback(
    (e: React.PointerEvent) => {
      // Touch never hovers — the tap handler owns focus on mobile.
      if (e.pointerType === "touch") return;
      if (isPanningRef.current) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const { x: localX, y: localY } = clientToCanvasPoint(
        rect,
        e.clientX,
        e.clientY,
      );
      const nodeHit = hitTest(localX, localY);
      canvas.style.cursor = nodeHit?.href ? "pointer" : "grab";
      // A node wins over its branches; otherwise the nearest branch focuses the
      // object it feeds, so hovering a connector lights the same lineage.
      const id = nodeHit?.id ?? edgeHitTest(localX, localY);
      if (id !== null) {
        // Landing on something cancels any pending un-dim and focuses at once.
        cancelClearTimer();
        if (id !== hoverIdRef.current) {
          hoverIdRef.current = id;
          focusRef.current = computeFocus(id);
          scheduleDraw();
        }
      } else {
        scheduleFocusClear();
      }
    },
    [
      hitTest,
      edgeHitTest,
      computeFocus,
      scheduleDraw,
      cancelClearTimer,
      scheduleFocusClear,
    ],
  );

  const clearHover = useCallback(() => {
    scheduleFocusClear();
  }, [scheduleFocusClear]);

  const beginPan = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      // On touch, the gesture recognizer owns pan/tap; mouse still pans here.
      if (touch && e.pointerType === "touch") return;
      const host = containerRef.current;
      if (!host) return;
      const startX = e.clientX;
      const startY = e.clientY;
      const panStart = { ...panRef.current };
      let active = false;

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!active) {
          if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
          active = true;
          isPanningRef.current = true;
          host.dataset.panning = "true";
          if (canvasRef.current) canvasRef.current.style.cursor = "grabbing";
        }
        panRef.current = { x: panStart.x + dx, y: panStart.y + dy };
        scheduleDraw();
      };
      // Also runs on unmount (via panTeardownRef) so a drag interrupted by
      // navigating away doesn't leak these window listeners.
      const teardown = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        panTeardownRef.current = null;
        if (active) {
          isPanningRef.current = false;
          delete host.dataset.panning;
          if (canvasRef.current) canvasRef.current.style.cursor = "grab";
        }
      };
      const finish = (ev: PointerEvent, allowClick: boolean) => {
        const wasActive = active;
        teardown();
        if (!wasActive && allowClick) {
          const canvas = canvasRef.current;
          if (canvas) {
            const rect = canvas.getBoundingClientRect();
            const point = clientToCanvasPoint(rect, ev.clientX, ev.clientY);
            const hit = hitTest(point.x, point.y);
            if (hit?.href) router.push(hit.href);
          }
        }
      };
      const onUp = (ev: PointerEvent) => finish(ev, true);
      const onCancel = (ev: PointerEvent) => finish(ev, false);
      panTeardownRef.current = teardown;
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    },
    [scheduleDraw, hitTest, router, touch],
  );

  const handleTouchPan = useCallback(
    (dx: number, dy: number) => {
      panRef.current = { x: panRef.current.x + dx, y: panRef.current.y + dy };
      scheduleDraw();
    },
    [scheduleDraw],
  );

  // A tap focuses the tapped node's lineage and, for a node that opens
  // somewhere, surfaces the Open chip; a second tap on the same node (or the
  // chip) navigates. A tap on empty space clears the selection.
  const handleTouchTap = useCallback(
    (pt: CanvasGesturePoint) => {
      const hit = hitTest(pt.x, pt.y);
      if (!hit) {
        if (selectedNodeIdRef.current !== null) setSelectedNodeId(null);
        hoverIdRef.current = null;
        focusRef.current = null;
        scheduleDraw();
        return;
      }
      if (hit.href && selectedNodeIdRef.current === hit.id) {
        router.push(hit.href);
        return;
      }
      hoverIdRef.current = hit.id;
      focusRef.current = computeFocus(hit.id);
      setSelectedNodeId(hit.id);
      scheduleDraw();
    },
    [hitTest, computeFocus, scheduleDraw, router],
  );

  const handleTouchPinch = useCallback(({ scaleFactor, centroid }: CanvasPinchInfo) => {
    pivotRef.current = centroid;
    onZoomDeltaRef.current(pinchZoomDelta(scaleFactor, MINDMAP_LOG_RANGE));
  }, []);

  // Drop the pinch pivot once the gesture ends so a later slider zoom re-centres
  // on the viewport rather than the last pinch centroid.
  const handlePinchEnd = useCallback(() => {
    pivotRef.current = null;
  }, []);

  useCanvasGestures(containerRef, {
    enabled: touch,
    onTap: handleTouchTap,
    onDragMove: handleTouchPan,
    onPinch: handleTouchPinch,
    onPinchEnd: handlePinchEnd,
  });

  const selectedNode =
    selectedNodeId && drawList
      ? drawList.nodes.find((n) => n.id === selectedNodeId && !!n.href) ?? null
      : null;
  selectedDrawNodeRef.current = selectedNode;

  // Position the freshly mounted chip before paint so it never flashes at the
  // origin; subsequent pan/zoom frames keep it in place via draw().
  useLayoutEffect(() => {
    positionChip();
  }, [selectedNodeId, positionChip]);

  return (
    <div
      ref={containerRef}
      className={containerClass}
      onPointerDown={beginPan}
      onPointerMove={handleHover}
      onPointerLeave={clearHover}
    >
      <canvas ref={canvasRef} className={canvasClass} />
      {selectedNode?.href && (
        <button
          ref={chipRef}
          type="button"
          data-gesture-skip
          className={openChipClass}
          onClick={() => router.push(selectedNode.href as string)}
        >
          Open →
        </button>
      )}
    </div>
  );
}
