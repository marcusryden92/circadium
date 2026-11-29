import {
  viewDayCount,
  viewRange,
  type GridViewType,
} from "@circadium/shared/calendar-core/grid";
import type { CalendarRange } from "@circadium/shared/calendar-core/model";
import { addDays, format, startOfDay } from "date-fns";

// A long fixed list, so paging never has to re-center under a finger: ten years
// of weeks, or four of 3-day windows, each way.
export const PAGES_EACH_SIDE = 520;
export const PAGE_COUNT = PAGES_EACH_SIDE * 2 + 1;

/** Where the pager is: `index` counts pages from the one holding `anchor`. */
export type PagePosition = {
  view: GridViewType;
  anchor: Date;
  index: number;
  /** Moves when the pages are laid out anew rather than paged to. */
  revision: number;
};

export function openPosition(now: Date): PagePosition {
  return { view: "threeDay", anchor: startOfDay(now), index: 0, revision: 0 };
}

/** Steps whole calendar days, so no page drifts an hour at a DST change. */
export function pageRange(
  view: GridViewType,
  anchor: Date,
  weekStartDay: number,
  index: number,
): CalendarRange {
  const day = addDays(startOfDay(anchor), index * viewDayCount(view));
  return viewRange(view, day, weekStartDay);
}

export function positionRange(
  position: PagePosition,
  weekStartDay: number,
): CalendarRange {
  const { view, anchor, index } = position;
  return pageRange(view, anchor, weekStartDay, index);
}

/** The page holding `day`, in the same view. */
export function goToDay(position: PagePosition, day: Date): PagePosition {
  return {
    ...position,
    anchor: startOfDay(day),
    index: 0,
    revision: position.revision + 1,
  };
}

/**
 * The first visible day carries over. A week that was not paged away from still
 * stands for the day it was opened on, so going to the week and back returns to
 * the same three days.
 */
export function switchView(
  position: PagePosition,
  view: GridViewType,
  weekStartDay: number,
): PagePosition {
  if (view === position.view) return position;
  const day =
    position.index === 0
      ? position.anchor
      : positionRange(position, weekStartDay).start;
  return { ...goToDay(position, day), view };
}

/** The index of the page nearest to a horizontal scroll offset. */
export function pageIndexAt(offset: number, pageWidth: number): number {
  const page = Math.round(offset / pageWidth);
  return Math.min(PAGE_COUNT - 1, Math.max(0, page)) - PAGES_EACH_SIDE;
}

export function pageOffset(index: number, pageWidth: number): number {
  return (index + PAGES_EACH_SIDE) * pageWidth;
}

export function rangeTitle(range: CalendarRange): string {
  const lastDay = addDays(range.end, -1);
  return `${format(range.start, "MMM d")} – ${format(lastDay, "MMM d")}`;
}
