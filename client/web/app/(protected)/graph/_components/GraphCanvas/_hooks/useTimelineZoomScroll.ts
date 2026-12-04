import { useEffect, useRef, type RefObject } from "react";
import { logRange } from "@/utils/logScale";
import {
  pinchZoomDelta,
  wheelZoomDelta,
  clientToCanvasPoint,
  type CanvasPinchInfo,
} from "@/hooks/useCanvasGestures";
import {
  ZOOM_MIN_PX_PER_DAY,
  ZOOM_MAX_PX_PER_DAY,
  type GraphLayout,
} from "../../../_lib/graphModel";

const GRAPH_LOG_RANGE = logRange(ZOOM_MIN_PX_PER_DAY, ZOOM_MAX_PX_PER_DAY);

// Keeps the timeline anchored while the zoom changes, remaps the wheel
// (pan, shift for vertical, ctrl/meta to zoom) and feeds pinch zoom.
export function useTimelineZoomScroll(
  scrollerRef: RefObject<HTMLDivElement | null>,
  layout: GraphLayout,
  layoutRef: RefObject<GraphLayout>,
  onZoomDelta: (delta: number) => void,
  onFitWeek: (viewportWidth: number) => void,
) {
  const onZoomDeltaRef = useRef(onZoomDelta);
  onZoomDeltaRef.current = onZoomDelta;
  const onFitWeekRef = useRef(onFitWeek);
  onFitWeekRef.current = onFitWeek;

  // Zoom pivots on a fixed anchor: the cursor for ctrl+wheel, else the
  // viewport center, pinned to the domain start while touching the far left.
  const prevPxPerDayRef = useRef<number | null>(null);
  const zoomAnchorRef = useRef<number | null>(null);
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const prev = prevPxPerDayRef.current;
    prevPxPerDayRef.current = layout.pxPerDay;
    if (prev === null) {
      el.scrollLeft = Math.max(0, layoutRef.current.nowX);
      zoomAnchorRef.current = 0;
      onFitWeekRef.current(el.clientWidth);
      return;
    }
    if (prev === layout.pxPerDay) return;
    const anchor =
      zoomAnchorRef.current ?? (el.scrollLeft <= 0 ? 0 : el.clientWidth / 2);
    zoomAnchorRef.current = null;
    const ratio = layout.pxPerDay / prev;
    el.scrollLeft = Math.max(0, (el.scrollLeft + anchor) * ratio - anchor);
  }, [layout.pxPerDay]);

  // Attached natively — React root wheel listeners are passive.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const scale = e.deltaMode === 1 ? 16 : 1;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        zoomAnchorRef.current = clientToCanvasPoint(
          el.getBoundingClientRect(),
          e.clientX,
          e.clientY,
        ).x;
        onZoomDeltaRef.current(wheelZoomDelta(e));
        return;
      }
      if (e.shiftKey) {
        e.preventDefault();
        el.scrollTop += (e.deltaY !== 0 ? e.deltaY : e.deltaX) * scale;
        return;
      }
      e.preventDefault();
      el.scrollLeft += (e.deltaY + e.deltaX) * scale;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const handleTouchPinch = ({ scaleFactor, centroid }: CanvasPinchInfo) => {
    zoomAnchorRef.current = centroid.x;
    onZoomDeltaRef.current(pinchZoomDelta(scaleFactor, GRAPH_LOG_RANGE));
  };

  // Drop the anchor so a clamped pinch at the zoom extremes doesn't leak its
  // centroid into a later slider zoom (the pxPerDay effect only clears it when
  // the zoom actually changes).
  const handleTouchPinchEnd = () => {
    zoomAnchorRef.current = null;
  };

  // data-zooming disables position easing — zoom moves every node per frame.
  const settledPxPerDayRef = useRef(layout.pxPerDay);
  const zooming = settledPxPerDayRef.current !== layout.pxPerDay;
  useEffect(() => {
    settledPxPerDayRef.current = layout.pxPerDay;
  });

  return { zooming, handleTouchPinch, handleTouchPinchEnd };
}
