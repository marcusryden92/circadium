import {
  EVENT_MIN_HEIGHT,
  compareSegments,
  spanSegments,
  tileBox,
  type PreviewSegment,
  type TileBox,
} from "@circadium/shared/calendar-core/grid";
import {
  enumerateDays,
  layoutEvents,
} from "@circadium/shared/calendar-core/layout";
import {
  buildCalendarEvents,
  type CalendarEvent,
  type CalendarRange,
  type CategoryCalendarEvent,
} from "@circadium/shared/calendar-core/model";
import { EventType } from "@circadium/shared/contracts/enums";
import type { CalendarSource } from "@/calendar/useCalendarSource";

export type DayLayout = {
  day: Date;
  /** Category windows: full column width, behind the tiles. */
  windows: {
    key: string;
    event: CategoryCalendarEvent;
    segment: PreviewSegment;
  }[];
  tiles: { key: string; event: CalendarEvent; box: TileBox }[];
};

/** The builders range-filter templates only; a page must not slice the rest. */
export function overlapsRange(
  event: Pick<CalendarEvent, "start" | "end">,
  range: CalendarRange,
): boolean {
  return event.start < range.end && event.end > range.start;
}

/** Everything one page draws, by day. */
export function layoutPage(
  source: CalendarSource,
  range: CalendarRange,
  hourHeight: number,
): DayLayout[] {
  const days: DayLayout[] = enumerateDays(range).map((day) => ({
    day,
    windows: [],
    tiles: [],
  }));
  const indexByTime = new Map(days.map(({ day }, i) => [day.getTime(), i]));

  const foreground: CalendarEvent[] = [];
  for (const event of buildCalendarEvents({ ...source, range })) {
    if (!overlapsRange(event, range)) continue;
    if (event.kind !== EventType.category) {
      foreground.push(event);
      continue;
    }
    for (const segment of spanSegments(event, range, hourHeight)) {
      if (segment.dayIndex < 0) continue;
      const column = days[segment.dayIndex];
      column.windows.push({ key: tileKey(event, column.day), event, segment });
    }
  }

  for (const tile of layoutEvents(
    foreground,
    range,
    hourHeight,
    compareSegments,
    EVENT_MIN_HEIGHT,
  )) {
    const index = indexByTime.get(tile.day.getTime());
    if (index === undefined) continue;
    days[index].tiles.push({
      key: tileKey(tile.event, tile.day),
      event: tile.event,
      box: tileBox(tile),
    });
  }
  return days;
}

// An overnight event has one tile in each of its days.
function tileKey(event: CalendarEvent, day: Date): string {
  return `${event.id}@${day.getTime()}`;
}
