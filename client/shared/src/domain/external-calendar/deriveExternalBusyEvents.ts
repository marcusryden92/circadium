import {
  EventType,
  type ExternalCalendarSource,
  type ExternalEvent,
  type SimpleEvent,
} from "../../contracts";
import { dateTimeService } from "../../engine/utils/dateTimeService";
import { externalEventIsBusy } from "./externalBusy";
import {
  locationFromExceptions,
  parseLocationExceptions,
} from "./locationExceptions";
import { parseModeExceptions } from "./modeExceptions";

// Resolves which imported events actually block the engine: a BUSY source's
// events minus its exceptions, plus a VISUAL source's excepted events. All-day
// events never block in v1. The result is SimpleEvent-shaped so the blocks
// ride the engine's fixed-event pathway; they are filtered back out of the
// engine's persisted output at final assembly (eventType external).
export function deriveExternalBusyEvents(
  sources: ExternalCalendarSource[],
  events: ExternalEvent[],
): SimpleEvent[] {
  if (events.length === 0) return [];
  const sourceById = new Map(
    sources.map((source) => [
      source.id,
      {
        source,
        exceptions: new Set(parseModeExceptions(source.modeExceptions)),
        locationExceptions: parseLocationExceptions(source.locationExceptions),
      },
    ]),
  );

  const busy: SimpleEvent[] = [];
  for (const event of events) {
    const entry = sourceById.get(event.sourceId);
    if (!entry) continue;
    if (!externalEventIsBusy(entry.source, event, entry.exceptions)) continue;
    if (event.end <= event.start) continue;
    const locationId = locationFromExceptions(
      entry.locationExceptions,
      event.uid,
      entry.source.locationId ?? null,
    );
    busy.push({
      id: event.id,
      title: event.title,
      start: event.start,
      end: event.end,
      duration: dateTimeService.getDuration(event.start, event.end),
      userId: event.userId,
      rrule: null,
      backgroundColor: "",
      borderColor: "",
      createdAt: event.start,
      updatedAt: event.start,
      extendedProps: {
        id: event.id,
        plannerType: null,
        eventType: EventType.external,
        completedStartTime: null,
        completedEndTime: null,
        parentId: null,
        eventId: event.id,
        locationId,
      },
    });
  }
  return busy;
}
