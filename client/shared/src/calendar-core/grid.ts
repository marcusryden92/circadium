import { addDays, startOfDay } from "date-fns";
import type { CalendarEvent, CalendarRange } from "./model";
import {
  computeVisibleRange,
  dateToMinutes,
  enumerateDays,
  minutesToPx,
  sliceEventIntoDays,
  type FirstDay,
  type SegmentComparator,
  type TileGeometry,
} from "./layout";

// What a time grid draws, whichever renderer draws it: which days, where each
// tile's box sits, the now line and the hour labels. Read-only geometry; drag
// spans and intents belong to the renderer that has a pointer.

// The main calendar's geometry: 30-minute slots of 2.4rem
// (2.8rem on mobile), opened scrolled to 05:00. The rem is the
// root 16px, so an hour is 76.8 / 89.6px.
export const HOUR_HEIGHT_DESKTOP = 2 * 2.4 * 16;
export const HOUR_HEIGHT_MOBILE = 2 * 2.8 * 16;
export const SCROLL_TIME_MINUTES = 5 * 60;
export const EVENT_MIN_HEIGHT = 15;

export type GridViewType = "week" | "threeDay";

export function viewDayCount(view: GridViewType): number {
  return view === "week" ? 7 : 3;
}

// The week view snaps to the week containing the anchor; the 3-day view
// starts on the anchor day itself (the caller anchors it to today).
export function viewRange(
  view: GridViewType,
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
  const start = startOfDay(anchor);
  return { start, end: addDays(start, 3) };
}

// The column index a date falls in, or -1 outside the range.
export function dayIndexForDate(range: CalendarRange, date: Date): number {
  const days = enumerateDays(range);
  const target = startOfDay(date).getTime();
  return days.findIndex((d) => d.getTime() === target);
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

// Longest event first, then earliest. Duration is the whole event's, not the
// day slice's, so both halves of an overnight event sort the same way. Ties
// keep input order (stable sort), which is buildCalendarEvents' stream order.
export const compareSegments: SegmentComparator = (a, b) => {
  const durationA = a.event.end.getTime() - a.event.start.getTime();
  const durationB = b.event.end.getTime() - b.event.start.getTime();
  if (durationA !== durationB) return durationB - durationA;
  return a.event.start.getTime() - b.event.start.getTime();
};

export interface TileBox {
  top: number;
  height: number;
  // Percentages of the column's events area.
  left: number;
  right: number;
  zIndex: number;
}

// The placement fractions to a drawn box, the way FullCalendar draws them with
// its default slotEventOverlap: each tile's width doubled (capped at the column
// edge) so later levels overlap earlier ones, stacked by depth.
export function tileBox(tile: TileGeometry, minHeight = EVENT_MIN_HEIGHT): TileBox {
  const near = tile.left;
  const far = Math.min(1, near + tile.width * 2);
  return {
    top: tile.top,
    height: Math.max(tile.height, minHeight),
    left: near * 100,
    right: (1 - far) * 100,
    zIndex: tile.stackDepth + 1,
  };
}

// Whether a day slice holds the event's real start / end, which is where the
// matching resize handle belongs (an overnight event's first slice has no end
// handle, its continuation no start handle).
export function sliceEdges(
  event: Pick<CalendarEvent, "end">,
  slice: { day: Date; isOvernightContinuation: boolean },
): { isStart: boolean; isEnd: boolean } {
  return {
    isStart: !slice.isOvernightContinuation,
    isEnd: event.end.getTime() <= addDays(slice.day, 1).getTime(),
  };
}

export interface TimeSpan {
  start: Date;
  end: Date;
}

export interface PreviewSegment {
  dayIndex: number;
  top: number;
  height: number;
  isStart: boolean;
  isEnd: boolean;
}

// A span cut into the visible columns: category windows, the drag mirror, the
// create highlight, and any tile held at its drop position share it.
export function spanSegments(
  span: TimeSpan,
  range: CalendarRange,
  hourHeight: number,
): PreviewSegment[] {
  const days = enumerateDays(range);
  return sliceEventIntoDays(span.start, span.end, range).map((slice) => ({
    dayIndex: days.findIndex((d) => d.getTime() === slice.day.getTime()),
    top: minutesToPx(slice.startMinutes, hourHeight),
    height: minutesToPx(slice.endMinutes - slice.startMinutes, hourHeight),
    isStart: !slice.isOvernightContinuation,
    isEnd: span.end.getTime() <= addDays(slice.day, 1).getTime(),
  }));
}

// Every hour is labeled, vertically centered in the hour's first 30-minute
// slot.
export function hourLabels(): { hour: number; label: string }[] {
  return Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
  }));
}
