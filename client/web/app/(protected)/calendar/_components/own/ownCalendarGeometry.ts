import { enumerateDays } from "@circadium/shared/calendar-core/layout";
import type { CalendarRange } from "@circadium/shared/calendar-core/model";
import {
  HOUR_HEIGHT_DESKTOP,
  HOUR_HEIGHT_MOBILE,
  type GridViewType,
} from "@circadium/shared/calendar-core/grid";

export {
  HOUR_HEIGHT_DESKTOP,
  HOUR_HEIGHT_MOBILE,
  SCROLL_TIME_MINUTES,
  dayIndexForDate,
  nowLinePosition,
  viewDayCount,
  viewRange,
  type NowLinePosition,
} from "@circadium/shared/calendar-core/grid";

export const SNAP_MINUTES = 5;

export type OwnViewType = GridViewType;

// Mobile swaps the 7-day week for a 3-day window: seven ~45px columns on a
// phone are unreadable and untappable.
export function selectViewType(isMobile: boolean): OwnViewType {
  return isMobile ? "threeDay" : "week";
}

export function rangeDays(range: CalendarRange): Date[] {
  return enumerateDays(range);
}

export function hourHeightFor(isMobile: boolean): number {
  return isMobile ? HOUR_HEIGHT_MOBILE : HOUR_HEIGHT_DESKTOP;
}
