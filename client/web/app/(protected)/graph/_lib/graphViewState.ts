import { logSliderToValue, valueToLogSlider } from "@/utils/logScale";
import { clamp } from "@/utils/clamp";
import {
  ZOOM_MIN_PX_PER_DAY,
  ZOOM_MAX_PX_PER_DAY,
  type GraphTickUnits,
} from "./graphModel";

// Days of timeline the initial view fits into the viewport (now → now + 1 week).
const DEFAULT_HORIZON_DAYS = 7;

// Fallback zoom before the viewport width is measured (~30 px/day).
export const DEFAULT_ZOOM = 32;

export const DEFAULT_MARKERS: GraphTickUnits = {
  hour: true,
  day: true,
  week: true,
  month: true,
};

export const clampZoom = (t: number): number => clamp(t, 0, 100);

export const zoomToPxPerDay = (t: number): number =>
  Math.round(logSliderToValue(t, ZOOM_MIN_PX_PER_DAY, ZOOM_MAX_PX_PER_DAY));

// The slider position that fits the default horizon into the viewport.
export const fitWeekZoom = (viewportWidth: number): number =>
  valueToLogSlider(
    viewportWidth / DEFAULT_HORIZON_DAYS,
    ZOOM_MIN_PX_PER_DAY,
    ZOOM_MAX_PX_PER_DAY,
  );

export type SavedGraphViewState = {
  zoom?: number;
  showCompleted?: boolean;
  showLooseTasks?: boolean;
  leafView?: boolean;
  hoverLabels?: boolean;
  // Present whenever the blob carries a markers object, even an empty one.
  markers?: Partial<GraphTickUnits>;
};

// The well-typed fields of a saved view-state blob; anything else keeps its
// default.
export function parseGraphViewState(raw: string): SavedGraphViewState {
  try {
    const saved = JSON.parse(raw) as Record<string, unknown>;
    const result: SavedGraphViewState = {};
    if (typeof saved.zoom === "number") result.zoom = clampZoom(saved.zoom);
    if (typeof saved.showCompleted === "boolean")
      result.showCompleted = saved.showCompleted;
    if (typeof saved.showLooseTasks === "boolean")
      result.showLooseTasks = saved.showLooseTasks;
    if (typeof saved.leafView === "boolean") result.leafView = saved.leafView;
    if (typeof saved.hoverLabels === "boolean")
      result.hoverLabels = saved.hoverLabels;
    if (saved.markers && typeof saved.markers === "object") {
      const savedMarkers = saved.markers as Record<string, unknown>;
      const markers: Partial<GraphTickUnits> = {};
      for (const key of Object.keys(DEFAULT_MARKERS) as Array<
        keyof GraphTickUnits
      >) {
        const value = savedMarkers[key];
        if (typeof value === "boolean") markers[key] = value;
      }
      result.markers = markers;
    }
    return result;
  } catch {
    // Malformed blob: keep defaults.
    return {};
  }
}
