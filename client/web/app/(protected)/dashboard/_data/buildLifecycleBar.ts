import type { Planner } from "@/types/prisma";
import {
  isParkPromptDue,
  lifecycleStateOf,
} from "@circadium/shared/domain/plannerLifecycle";
import { CATCH_UP_MIN_OLDER_ITEMS } from "@circadium/shared/domain/plannerLifecycleConstants";
import { formatShortDate } from "@/utils/timeFormatting";
import type { LifecycleBarModel } from "./types";

// Seconds a person needs to answer one catch-up card; sets the "about a
// minute" estimate.
const SECONDS_PER_CARD = 5;

export function catchUpDurationText(count: number): string {
  const minutes = Math.max(1, Math.round((count * SECONDS_PER_CARD) / 60));
  return minutes === 1 ? "about a minute" : `about ${minutes} minutes`;
}

function startOfLocalDay(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

function endOfLocalDay(now: Date): number {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
  ).getTime();
}

// The paused roots whose reminder day has come, earliest reminder first.
function reminderDue(planners: Planner[], now: Date): Planner[] {
  const limit = endOfLocalDay(now);
  return planners
    .filter((row) => {
      if (row.parentId != null || lifecycleStateOf(row) !== "PAUSED") {
        return false;
      }
      if (!row.pausedRemindAt) return false;
      const at = Date.parse(row.pausedRemindAt);
      return !Number.isNaN(at) && at < limit;
    })
    .sort(
      (a, b) =>
        Date.parse(a.pausedRemindAt as string) -
          Date.parse(b.pausedRemindAt as string) || a.id.localeCompare(b.id),
    );
}

// The one message the Agenda card's bar shows, or null when there is nothing
// to say. Order: older unanswered items, then a repeatedly postponed item,
// then a paused item whose reminder arrived. `planners` is every row, since
// a paused item is hidden from the planner selector.
export function buildLifecycleBar(args: {
  now: Date;
  planners: Planner[];
  olderCount: number;
}): LifecycleBarModel | null {
  const { now, planners, olderCount } = args;

  if (olderCount >= CATCH_UP_MIN_OLDER_ITEMS) {
    return {
      kind: "catchUp",
      count: olderCount,
      text: `${olderCount} older items, ${catchUpDurationText(olderCount)} to clear`,
    };
  }

  const parkDue = planners
    .filter(isParkPromptDue)
    .sort(
      (a, b) =>
        (b.postponeCount ?? 0) - (a.postponeCount ?? 0) ||
        a.id.localeCompare(b.id),
    )[0];
  if (parkDue) {
    return {
      kind: "park",
      plannerId: parkDue.id,
      title: parkDue.title,
      text: `You have postponed ${quoted(parkDue.title)} ${postponeWords(parkDue.postponeCount ?? 0)}. Park it?`,
    };
  }

  const paused = reminderDue(planners, now)[0];
  if (paused) {
    return {
      kind: "pausedReminder",
      plannerId: paused.id,
      title: paused.title,
      text: `You paused ${quoted(paused.title)} until ${reminderDayWords(paused, now)}.`,
    };
  }

  return null;
}

// A title can be a sentence of its own, so it is set off from the bar's.
function quoted(title: string): string {
  return `“${title}”`;
}

// "today" on the reminder day itself; a reminder that passed unanswered
// names the day it was set for.
function reminderDayWords(paused: Planner, now: Date): string {
  const at = Date.parse(paused.pausedRemindAt as string);
  if (at >= startOfLocalDay(now)) return "today";
  return formatShortDate(new Date(at), {
    fallback: "today",
    withYear: "notCurrent",
    now,
  });
}

function postponeWords(count: number): string {
  if (count === 3) return "three times";
  return `${count} times`;
}
