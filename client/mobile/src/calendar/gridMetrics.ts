import {
  HOUR_HEIGHT_MOBILE,
  SCROLL_TIME_MINUTES,
} from "@circadium/shared/calendar-core/grid";
import {
  dayColumnHeight,
  minutesToPx,
} from "@circadium/shared/calendar-core/layout";
import { borderWidth } from "@circadium/shared/theme/tokens";

export const GUTTER_WIDTH = 48;
export const HOUR_HEIGHT = HOUR_HEIGHT_MOBILE;
export const GRID_HEIGHT = dayColumnHeight(HOUR_HEIGHT);
export const OPENING_OFFSET = minutesToPx(SCROLL_TIME_MINUTES, HOUR_HEIGHT);

// The events area's insets inside a column, as on web.
export const EVENTS_INSET_LEFT = 2;
export const EVENTS_INSET_RIGHT_SHARE = 0.025;

export type GridMetrics = {
  columnWidth: number;
  pageWidth: number;
  /** The events area of one column, which tile percentages refer to. */
  eventsWidth: number;
};

/** Columns end on whole device pixels, so header, pages and lines agree. */
export function gridMetrics(input: {
  width: number;
  columns: number;
  pixelRatio: number;
}): GridMetrics {
  const { width, columns, pixelRatio } = input;
  const available = Math.max(0, width - GUTTER_WIDTH);
  const columnPixels = Math.floor((available * pixelRatio) / columns);
  const columnWidth = Math.max(1, columnPixels) / pixelRatio;
  const inner = columnWidth - borderWidth.hairline;
  return {
    columnWidth,
    pageWidth: columnWidth * columns,
    eventsWidth: Math.max(
      0,
      inner - EVENTS_INSET_LEFT - inner * EVENTS_INSET_RIGHT_SHARE,
    ),
  };
}
