import { v4 as uuidv4 } from "uuid";
import type { EventTemplate } from "@/types/prisma";
import type { WeekDayIntegers } from "@/types/calendarTypes";
import {
  END_OF_DAY,
  windowSpanMinutes,
} from "@circadium/shared/calendar-core/timeWindow";
import { hhmmToMinutes } from "@circadium/shared/engine/utils/dateTimeService";
import { orderedWeekDays } from "@circadium/shared/domain/weekdays";

export const ALL_WEEK_DAYS: WeekDayIntegers[] = orderedWeekDays(0);
export const WORKDAYS: WeekDayIntegers[] = [1, 2, 3, 4, 5];

// Navy from the calendar palette (@circadium/shared/domain/calendarColors):
// deep blue for night.
const SLEEP_COLOR = "#1D3557";

// The sleep-and-work step's whole form state. Lives in _lib (not the step
// component) because it is persisted in StoredProgress: without it, a resumed
// session would re-commit from defaults and silently delete previously
// committed blocks (weekTemplateIds survives a reload, so the reconcile is
// destructive).
export type WeekUIState = {
  sleepEnabled: boolean;
  sleepStart: string;
  sleepEnd: string;
  workEnabled: boolean;
  workStart: string;
  workEnd: string;
  workDays: WeekDayIntegers[];
  // Never asked for: auto-picked from a location named "Work" when one
  // exists, so work items inherit it without an extra decision.
  workLocationId: string | null;
};

export const DEFAULT_WEEK: WeekUIState = {
  sleepEnabled: true,
  sleepStart: "22:00",
  sleepEnd: "07:00",
  workEnabled: false,
  workStart: "09:00",
  workEnd: "17:00",
  workDays: [...WORKDAYS],
  workLocationId: null,
};

export type SleepInput = {
  start: string;
  end: string;
  locationId?: string | null;
};
export type WorkInput = {
  start: string;
  end: string;
  days: WeekDayIntegers[];
  locationId: string | null;
};

export type WeekFormInput = {
  sleep: SleepInput | null;
  work: WorkInput | null;
};

// Maps the persisted form to the builders' input. Sleep takes
// `homeLocationId`; work carries its own location. A disabled section maps to
// null.
export function weekFormFromState(
  week: WeekUIState,
  homeLocationId: string | null,
): WeekFormInput {
  return {
    sleep: week.sleepEnabled
      ? { start: week.sleepStart, end: week.sleepEnd, locationId: homeLocationId }
      : null,
    work: week.workEnabled
      ? {
          start: week.workStart,
          end: week.workEnd,
          days: week.workDays,
          locationId: week.workLocationId,
        }
      : null,
  };
}

type RawBlock = {
  startDay: WeekDayIntegers;
  startTime: string;
  duration: number;
};

// Expands a daily [start, end) range into one block per day.
//
// A within-day range (end after start) becomes a single same-day block. When
// end is not after start the range crosses midnight, and `allowOvernight`
// decides the treatment:
//   - true (sleep): kept as ONE block whose duration runs past 24:00. The
//     engine (masksToIntervals) and both calendar surfaces render a single
//     overnight block correctly, and one continuous Sleep block reads better
//     than the two split chips a midnight cut produced.
//   - false: an end that isn't after the start is user error — e.g. a "10:00"
//     meant as 10 PM — so the range is dropped rather than ballooned across
//     the whole day. (Work windows, which cannot be overnight in the grid, do
//     their own midnight split in workCategory.)
export function expandDailyRange(
  days: WeekDayIntegers[],
  start: string,
  end: string,
  allowOvernight: boolean = true,
): RawBlock[] {
  const crossesMidnight =
    end !== END_OF_DAY && hhmmToMinutes(end) <= hhmmToMinutes(start);
  if (crossesMidnight && !allowOvernight) return [];
  const duration = windowSpanMinutes(start, end);
  return days.map((day) => ({ startDay: day, startTime: start, duration }));
}

// Mints EventTemplate rows from the form. Only sleep is a template (a
// recurring committed block); work hours become time windows on a Work
// category instead — see applyWorkCategory.
export function buildWeekTemplates(
  input: WeekFormInput,
  userId: string,
  nowIso: string,
): EventTemplate[] {
  if (!input.sleep) return [];
  const locationId = input.sleep.locationId ?? null;
  return expandDailyRange(ALL_WEEK_DAYS, input.sleep.start, input.sleep.end).map(
    (block) => ({
      id: uuidv4(),
      title: "Sleep",
      startDay: block.startDay,
      startTime: block.startTime,
      duration: block.duration,
      color: SLEEP_COLOR,
      locationId,
      recurrenceExceptions: null,
      userId,
      createdAt: nowIso,
      updatedAt: nowIso,
    }),
  );
}

// Swaps freshly minted rows for the previously committed row when the block is
// unchanged, so a Back/forward pass through the step produces an empty sync
// diff instead of a delete+create per block. Matching consumes the pool so two
// identical blocks can't reuse the same previous row.
export function reconcileWeekTemplateRows(
  prevOwned: EventTemplate[],
  built: EventTemplate[],
): EventTemplate[] {
  const pool = [...prevOwned];
  return built.map((row) => {
    const idx = pool.findIndex(
      (p) =>
        p.title === row.title &&
        p.startDay === row.startDay &&
        p.startTime === row.startTime &&
        p.duration === row.duration &&
        p.color === row.color &&
        p.locationId === row.locationId,
    );
    if (idx === -1) return row;
    const [match] = pool.splice(idx, 1);
    return match;
  });
}
