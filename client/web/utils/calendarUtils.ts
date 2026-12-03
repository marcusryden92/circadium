import { WeekDayIntegers, WeekDayType } from "@/types/calendarTypes";
import { SimpleEvent } from "@/types/prisma";
import { format } from "date-fns";
import { startOfDay } from "./dateUtils";

// 300ms keeps scroll-flicks scrolling (movement cancels the pending drag)
// while beating iOS's ~500ms system long-press gestures. Shared by the main
// calendar and the WeekStructureModal.
export const CALENDAR_LONG_PRESS_DELAY_MS = 300;

const WEEKDAY_NAME_BY_INT: readonly WeekDayType[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
const WEEKDAY_INT_BY_NAME: Record<WeekDayType, WeekDayIntegers> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

export const weekdayToInt = (d: WeekDayType): WeekDayIntegers =>
  WEEKDAY_INT_BY_NAME[d];

export const intToWeekday = (i: WeekDayIntegers): WeekDayType =>
  WEEKDAY_NAME_BY_INT[i];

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
    const dayKey = format(date, "yyyy-MM-dd");
    const bucket = map.get(dayKey);
    if (bucket) {
      bucket.events.push(e);
    } else {
      map.set(dayKey, { dayKey, date: startOfDay(date), events: [e] });
    }
  }
  return Array.from(map.values());
}
