import { EventTemplate } from "@/types/prisma";
import { WeekDayIntegers } from "@/types/calendarTypes";
import { historyMessages } from "@circadium/shared/domain/historyMessages";

import { wallDuration } from "@circadium/shared/calendar-core/layout";
import {
  hasMovedException,
  occurrenceKeyFromEventId,
  plannerIdFromEventId,
} from "@circadium/shared/domain/planRecurrence";
import { dateTimeService } from "@circadium/shared/engine/utils/dateTimeService";
import { timeFromDate } from "@circadium/shared/calendar-core/timeWindow";

import { v4 as uuidv4 } from "uuid";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";

const dayOfWeek = (d: Date): WeekDayIntegers => d.getDay() as WeekDayIntegers;

type UpdateTemplateArrayFn = (
  template: EventTemplate[] | ((prev: EventTemplate[]) => EventTemplate[]),
  label: string,
  options?: { engineMode?: "inline" | "worker"; label?: string },
) => void;

export const handleTemplateEventCopy = (
  updateTemplateArray: UpdateTemplateArrayFn,
  event: TileEvent,
  userId: string,
) => {
  const now = new Date();

  if (!event.start || !event.end)
    throw new Error(
      "Missing event.start or event.end in handleTemplateEventCopy"
    );

  const startDate = new Date(event.start);
  const endDate = new Date(event.end);

  // A moved occurrence's span is elapsed minutes, a regular one's is clock
  // time (see expandTemplateOccurrences); the copy must not inherit a DST
  // night's extra or missing hour.
  const templateId = plannerIdFromEventId(event.id);
  const key = occurrenceKeyFromEventId(event.id);
  const copyDuration = (templates: EventTemplate[]) => {
    const source = templates.find((t) => t.id === templateId);
    const moved =
      key !== null &&
      hasMovedException(source?.recurrenceExceptions ?? null, key);
    return moved
      ? dateTimeService.getDuration(startDate, endDate)
      : wallDuration(startDate, endDate);
  };

  // Create new EventTemplate object, copying locationId from original event
  const newEvent: Omit<EventTemplate, "duration"> = {
    userId: userId,
    title: event.title,
    id: uuidv4(),
    startDay: dayOfWeek(startDate),
    startTime: timeFromDate(startDate),
    color: event.backgroundColor,
    locationId: (event.extendedProps?.locationId as string | null) ?? null,
    recurrenceExceptions: null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  updateTemplateArray(
    (prevEvents) => [
      ...prevEvents,
      { ...newEvent, duration: copyDuration(prevEvents) },
    ],
    historyMessages.template.duplicate(event.title),
  );
};

export const handleTemplateEventDelete = (
  updateTemplateArray: UpdateTemplateArrayFn,
  eventId: string,
  title?: string | null,
) => {
  updateTemplateArray(
    (prevEvents) => prevEvents.filter((ev) => ev.id !== eventId),
    historyMessages.template.delete(title),
  );
};

export const handleTemplateEventEdit = (
  updateTemplateArray: UpdateTemplateArrayFn,
  eventTitle: string,
  eventId: string,
) => {
  updateTemplateArray(
    (prevEvents) =>
      prevEvents.map((ev) =>
        ev.id === eventId ? { ...ev, title: eventTitle } : ev
      ),
    historyMessages.template.rename(eventTitle),
  );
};
