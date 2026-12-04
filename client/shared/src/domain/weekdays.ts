import type { WeekDayIntegers } from "../contracts";

// Short weekday labels, indexed by weekday integer (0 = Sunday).
export const WEEKDAY_SHORT_LABELS: readonly string[] = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
];

// Full weekday names, same indexing.
export const WEEKDAY_LONG_LABELS: readonly string[] = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

// Single-letter weekday labels for day toggles, same indexing.
export const WEEKDAY_LETTER_LABELS: readonly string[] = [
  "S",
  "M",
  "T",
  "W",
  "T",
  "F",
  "S",
];

// Two-letter weekday labels for compact day headers, same indexing.
export const WEEKDAY_TWO_LETTER_LABELS: readonly string[] = [
  "Su",
  "Mo",
  "Tu",
  "We",
  "Th",
  "Fr",
  "Sa",
];

// Clamp an arbitrary number into a valid weekday (0=Sunday .. 6=Saturday),
// defaulting to Monday for anything out of range or non-integral.
export const normalizeWeekStartDay = (value: number): WeekDayIntegers =>
  Number.isInteger(value) && value >= 0 && value <= 6
    ? (value as WeekDayIntegers)
    : 1;

// The seven weekdays in display order for a given week start day.
export const orderedWeekDays = (
  weekStartDay: WeekDayIntegers,
): WeekDayIntegers[] =>
  Array.from(
    { length: 7 },
    (_, i) => ((weekStartDay + i) % 7) as WeekDayIntegers,
  );
