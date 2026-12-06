import { format } from "date-fns";
import { TIME_CONSTANTS } from "@circadium/shared/engine/constants";
import { dateTimeService } from "@circadium/shared/engine/utils/dateTimeService";

const { MS_PER_SECOND, MS_PER_MINUTE, SECONDS_PER_MINUTE, MINUTES_PER_HOUR } =
  TIME_CONSTANTS;
const HOURS_PER_DAY = 24;

// Compact relative-age label: "12s", "5m", "3h", "2d". Capped at days.
// Use when the bucket matters more than precision (inbox queue ordering,
// activity timestamps next to a row title).
export function ageLabel(createdAt: string | Date): string {
  const created =
    typeof createdAt === "string" ? new Date(createdAt) : createdAt;
  const ms = Date.now() - created.getTime();
  const s = Math.max(0, Math.floor(ms / MS_PER_SECOND));
  if (s < SECONDS_PER_MINUTE) return `${s}s`;
  const m = Math.floor(s / SECONDS_PER_MINUTE);
  if (m < MINUTES_PER_HOUR) return `${m}m`;
  const h = Math.floor(m / MINUTES_PER_HOUR);
  if (h < HOURS_PER_DAY) return `${h}h`;
  const d = Math.floor(h / HOURS_PER_DAY);
  return `${d}d`;
}

// Duration label: "45m", "1h", "1h 30m". Zero is a real value here ("0m"),
// for places where it is a quantity the user reads ("0m of 2h done").
export function formatDurationWithZero(minutes: number): string {
  if (minutes < MINUTES_PER_HOUR) return `${minutes}m`;
  const h = Math.floor(minutes / MINUTES_PER_HOUR);
  const m = minutes % MINUTES_PER_HOUR;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

// Same label, but empty/<=0 renders "—": for list metadata where a zero
// duration means "not set".
export function formatDurationCompact(minutes: number): string {
  return minutes <= 0 ? "—" : formatDurationWithZero(minutes);
}

// Time-of-day in user-readable 12h form: "9:30 AM".
export function formatTimeOfDay(date: Date): string {
  return format(date, "h:mm a");
}

// Long-form date: "Monday, June 29".
export function formatLongDate(date: Date): string {
  return format(date, "EEEE, MMMM d");
}

type DateInput = string | number | Date;

function parseValidDate(value: DateInput): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// "Jan 5". withYear "always" appends ", 2026"; "notCurrent" appends it only
// when the year differs from `now`'s. An unparseable value yields `fallback`,
// which the caller chooses to match what it shows for a missing value.
export function formatShortDate<F>(
  value: DateInput,
  options: {
    fallback: F;
    withYear?: "always" | "notCurrent";
    now?: Date;
  },
): string | F {
  const date = parseValidDate(value);
  if (!date) return options.fallback;
  const showYear =
    options.withYear === "always" ||
    (options.withYear === "notCurrent" &&
      date.getFullYear() !== (options.now ?? new Date()).getFullYear());
  return format(date, showYear ? "MMM d, yyyy" : "MMM d");
}

// "Jan 5, 14:30" (24h).
export function formatShortDateTime<F>(
  value: DateInput,
  options: { fallback: F },
): string | F {
  const date = parseValidDate(value);
  return date ? format(date, "MMM d, HH:mm") : options.fallback;
}

// Date picker display: "Mon 5 Jan 2026 · 14:30", or without the time when
// dateOnly is set.
export function formatPickerDateTime<F>(
  value: DateInput,
  options: { fallback: F; dateOnly?: boolean },
): string | F {
  const date = parseValidDate(value);
  if (!date) return options.fallback;
  return format(
    date,
    options.dateOnly ? "EEE d MMM yyyy" : "EEE d MMM yyyy · HH:mm",
  );
}

// "Jan 5 – Jan 11" (en dash).
export function formatDateRange<F>(
  start: DateInput,
  end: DateInput,
  options: { fallback: F },
): string | F {
  const from = parseValidDate(start);
  const to = parseValidDate(end);
  if (!from || !to) return options.fallback;
  return `${format(from, "MMM d")} – ${format(to, "MMM d")}`;
}

// Short relative-day label for upcoming/past dates: "Today", "Tomorrow",
// "Yesterday", "In 3d", "4d ago". Returns null for dates more than a week
// out — callers fall back to the absolute date.
export function relativeDayLabel(
  date: Date,
  now: Date = new Date(),
): string | null {
  const diff = Math.round(
    (dateTimeService.startOfDay(date).getTime() -
      dateTimeService.startOfDay(now).getTime()) /
      TIME_CONSTANTS.MS_PER_DAY,
  );
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 0 && diff < 7) return `In ${diff}d`;
  if (diff < 0 && diff > -7) return `${-diff}d ago`;
  return null;
}

// Time-of-day greeting, optionally personalized with the first name.
// Brackets: <5 night, <12 morning, <17 afternoon, <21 evening, else night.
export function greetingForHour(hour: number, name?: string | null): string {
  const period =
    hour < 5
      ? "Good night"
      : hour < 12
        ? "Good morning"
        : hour < 17
          ? "Good afternoon"
          : hour < 21
            ? "Good evening"
            : "Good night";
  const firstName = name?.split(" ")[0]?.trim();
  return firstName ? `${period}, ${firstName}` : period;
}
// Compact relative timestamp for the console header. Null means the engine
// hasn't run this session (cold load renders persisted output only).
export function formatLastRun(iso: string | null): string {
  if (!iso) return "—";
  const deltaMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(deltaMs / MS_PER_MINUTE);
  if (minutes < 1) return "just now";
  if (minutes < MINUTES_PER_HOUR) return `${minutes}m ago`;
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  if (hours < HOURS_PER_DAY) return `${hours}h ago`;
  return `${Math.floor(hours / HOURS_PER_DAY)}d ago`;
}

export function padTwo(n: number): string {
  return String(n).padStart(2, "0");
}
