import type { Planner, SimpleEvent } from "@/types/prisma";
import { getTaskTreeIds } from "@circadium/shared/domain/goalPageHandlers";
import { plannerIdFromEventId } from "@circadium/shared/domain/planRecurrence";
import { dateTimeService } from "@circadium/shared/engine/utils/dateTimeService";

// 300ms keeps scroll-flicks scrolling (movement cancels the pending drag)
// while beating iOS's ~500ms system long-press gestures. Shared by the main
// calendar and the WeekStructureModal.
export const CALENDAR_LONG_PRESS_DELAY_MS = 300;

// Bucket calendar events into per-day groups, preserving input order within
// each day. Day key is YYYY-MM-DD in local time, and `date` is the day-start
// Date so callers can format it without re-parsing. Used by per-item schedule
// views and dashboard "upcoming" lists.
export type EventDayBucket = {
  dayKey: string;
  date: Date;
  events: SimpleEvent[];
};

export function bucketEventsByDay(events: SimpleEvent[]): EventDayBucket[] {
  const map = new Map<string, EventDayBucket>();
  for (const e of events) {
    const date = new Date(e.start);
    const dayKey = dateTimeService.getDayKey(date);
    const bucket = map.get(dayKey);
    if (bucket) {
      bucket.events.push(e);
    } else {
      map.set(dayKey, { dayKey, date: dateTimeService.startOfDay(date), events: [e] });
    }
  }
  return Array.from(map.values());
}

// Calendar events that belong to an item: its own events plus those of its
// whole subtree when it is a goal (an event belongs to a node by its planner
// id, or by the parentId the engine stamps on subtask placements). Sorted by
// start. `startsAtOrAfter` (epoch ms) keeps only events starting at or after
// that instant; the caller owns any other time split.
export function eventsForItem(
  calendar: SimpleEvent[],
  planner: Planner[],
  item: Pick<Planner, "id" | "plannerType">,
  options: { startsAtOrAfter?: number } = {},
): SimpleEvent[] {
  const treeIds =
    item.plannerType === "goal"
      ? new Set(getTaskTreeIds(planner, item.id))
      : new Set([item.id]);
  const { startsAtOrAfter } = options;
  return calendar
    .filter((e) => {
      if (
        startsAtOrAfter !== undefined &&
        new Date(e.start).getTime() < startsAtOrAfter
      ) {
        return false;
      }
      if (treeIds.has(plannerIdFromEventId(e.id))) return true;
      const ext = e.extendedProps as { parentId?: string | null } | undefined;
      return !!ext?.parentId && treeIds.has(ext.parentId);
    })
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}
