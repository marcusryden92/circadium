import type FullCalendar from "@fullcalendar/react";
import type { DateSelectArg } from "@fullcalendar/core/index.js";
import { EventTemplate } from "@/types/prisma";
import { WeekDayIntegers } from "@/types/calendarTypes";
import { calendarColors } from "@/data/calendarColors";
import { historyMessages } from "../historyMessages";

import { wallDuration } from "@circadium/shared/calendar-core/layout";
import {
  hasMovedException,
  occurrenceKeyFromEventId,
  plannerIdFromEventId,
} from "../planRecurrence";
import { getTimeFromDate } from "../templateBuilderUtils";

import { v4 as uuidv4 } from "uuid";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";

const dayOfWeek = (d: Date): WeekDayIntegers => d.getDay() as WeekDayIntegers;

type UpdateTemplateArrayFn = (
  template: EventTemplate[] | ((prev: EventTemplate[]) => EventTemplate[]),
  label: string,
  options?: { engineMode?: "inline" | "worker"; label?: string },
) => void;

export const handleTemplateSelect = (
  userId: string | undefined,
  calendarRef: React.RefObject<FullCalendar>,
  updateTemplateArray: UpdateTemplateArrayFn,
  selectInfo: DateSelectArg,
) => {
  const { start, end } = selectInfo;
  const title = prompt("Enter event title:", "New Event");

  const startDay = dayOfWeek(start);
  const startTime = getTimeFromDate(start);

  if (userId && title && calendarRef.current) {
    const now = new Date();

    // Calculate duration in minutes
    const durationMinutes = Math.round(
      (end.getTime() - start.getTime()) / (1000 * 60)
    );

    // Create new EventTemplate object
    const newEvent: EventTemplate = {
      userId: userId,
      title,
      id: uuidv4(),
      startDay, // Assuming startDate is a Date object
      startTime, // Assuming startDate is a Date object
      duration: durationMinutes, // Add duration in minutes
      color: calendarColors[0],
      locationId: null,
      recurrenceExceptions: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    updateTemplateArray(
      (prevEvents) => [...prevEvents, newEvent],
      historyMessages.template.create(title),
    );
  }
};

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
      ? Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60))
      : wallDuration(startDate, endDate);
  };

  // Create new EventTemplate object, copying locationId from original event
  const newEvent: Omit<EventTemplate, "duration"> = {
    userId: userId,
    title: event.title,
    id: uuidv4(),
    startDay: dayOfWeek(startDate),
    startTime: getTimeFromDate(startDate),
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
