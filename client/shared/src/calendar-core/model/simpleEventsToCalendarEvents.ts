import { EventType, type SimpleEvent } from "../../contracts";
import { isChunkEventId } from "../../domain/taskSplitting";
import type { PlannerCalendarEvent } from "./calendarEvent";

// Persisted engine output (plans + scheduled tasks). A row whose start or end
// does not parse has no place on a time grid and is dropped.
//
// A scheduled chunk of a split task is not editable: the engine sizes and
// places chunks afresh on every run, so a drag has nothing to move, and a
// resize would write the chunk's length into the task's total duration. A
// completed chunk is a segment the user owns, so it stays editable.
export function simpleEventsToCalendarEvents(
  events: SimpleEvent[],
): PlannerCalendarEvent[] {
  const result: PlannerCalendarEvent[] = [];
  for (const event of events) {
    const start = new Date(event.start);
    const end = new Date(event.end);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
    result.push({
      kind: EventType.planner,
      id: event.id,
      title: event.title,
      start,
      end,
      editable: !isChunkEventId(event.id),
      color: event.backgroundColor,
      borderColor: event.borderColor,
      props: event.extendedProps,
    });
  }
  return result;
}
