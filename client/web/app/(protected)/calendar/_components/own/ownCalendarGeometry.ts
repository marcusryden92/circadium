import { startOfDay } from "date-fns";
import {
  computeVisibleRange,
  enumerateDays,
  minutesToPx,
  dateToMinutes,
  type FirstDay,
} from "@circadium/shared/calendar-core/layout";
import type { WeekDayIntegers } from "@/types/calendarTypes";
import type { CalendarRange } from "@circadium/shared/calendar-core/model";
import { dateTimeService } from "@circadium/shared/engine/utils/dateTimeService";

// The main calendar's geometry: 30-minute slots of 2.4rem
// (2.8rem on mobile), opened scrolled to 05:00. The rem is the
// root 16px, so an hour is 76.8 / 89.6px.
export const HOUR_HEIGHT_DESKTOP = 2 * 2.4 * 16;
export const HOUR_HEIGHT_MOBILE = 2 * 2.8 * 16;
export const SCROLL_TIME_MINUTES = 5 * 60;

export type OwnViewType = "week" | "threeDay";

// Mobile swaps the 7-day week for a 3-day window: seven ~45px columns on a
// phone are unreadable and untappable.
export function selectViewType(isMobile: boolean): OwnViewType {
  return isMobile ? "threeDay" : "week";
}

export function viewDayCount(view: OwnViewType): number {
  return view === "week" ? 7 : 3;
}

// The date a view is anchored on: the week view on the week start, the 3-day
// view on the date itself.
export function anchorForView(
  view: OwnViewType,
  date: Date,
  weekStartDay: WeekDayIntegers,
): Date {
  return view === "week"
    ? dateTimeService.getWeekFirstDate(date, weekStartDay)
    : date;
}

// The week view snaps to the week containing the anchor; the 3-day view
// starts on the anchor day itself (the page re-anchors it to today on mobile).
export function viewRange(
  view: OwnViewType,
  anchor: Date,
  weekStartDay: number,
): CalendarRange {
  if (view === "week") {
    return computeVisibleRange({
      anchor,
      firstDay: weekStartDay as FirstDay,
      dayCount: 7,
    });
  }
  return computeVisibleRange({
    anchor,
    firstDay: anchor.getDay() as FirstDay,
    dayCount: 3,
  });
}

// The column index a date falls in, or -1 outside the range.
export function dayIndexForDate(range: CalendarRange, date: Date): number {
  const days = enumerateDays(range);
  const target = startOfDay(date).getTime();
  return days.findIndex((d) => d.getTime() === target);
}

export function hourHeightFor(isMobile: boolean): number {
  return isMobile ? HOUR_HEIGHT_MOBILE : HOUR_HEIGHT_DESKTOP;
}

// The least an hour may shrink to when the grid is fitted to its container:
// the 10.5px hour labels still clear each other and a 30-minute tile keeps a
// visible block. A container too short for 24 of these scrolls instead.
export const MIN_FIT_HOUR_HEIGHT = 16;

// The hour height at which all 24 hours fill `availablePx` (the height under
// the sticky header), never taller than `maxHourHeight` so a roomy container
// does not zoom past the normal grid, never shorter than `minHourHeight`.
// Rounded down to a quarter pixel so 24 hours can never overshoot the
// container by a sub-pixel and bring a scrollbar back.
export function fitHourHeight(
  availablePx: number,
  maxHourHeight: number,
  minHourHeight: number = MIN_FIT_HOUR_HEIGHT,
): number {
  if (!Number.isFinite(availablePx) || availablePx <= 0) return minHourHeight;
  const fitted = Math.floor((availablePx / 24) * 4) / 4;
  return Math.min(maxHourHeight, Math.max(minHourHeight, fitted));
}

export interface NowLinePosition {
  dayIndex: number;
  top: number;
}

export function nowLinePosition(
  now: Date,
  range: CalendarRange,
  hourHeight: number,
): NowLinePosition | null {
  const dayIndex = dayIndexForDate(range, now);
  if (dayIndex < 0) return null;
  return { dayIndex, top: minutesToPx(dateToMinutes(now), hourHeight) };
}
