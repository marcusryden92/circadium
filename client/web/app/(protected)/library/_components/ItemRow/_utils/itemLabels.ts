import { plannerCompletedEnd } from "@circadium/shared/domain/plannerCompletion";
import { formatDurationCompact, formatShortDate } from "@/utils/timeFormatting";
import type { Planner } from "@/types/prisma";

// Draftness is the untriaged state, not readiness. A triaged item is either
// ready to schedule or deliberately held off the calendar ("Not ready").
export function itemStatusLabel(item: Planner): string {
  if (plannerCompletedEnd(item)) return "Done";
  if (!item.isTriaged) return "Draft";
  return item.isReady ? "Ready" : "Not ready";
}

// The table shows a dash for a zero duration; the mobile card hides the chip.
export function itemDurationLabel(
  item: Planner,
  remainingDuration: number | undefined,
  mobile: boolean,
): string | null {
  const minutes = remainingDuration != null ? remainingDuration : item.duration;
  if (!mobile) return formatDurationCompact(minutes);
  return minutes > 0 ? formatDurationCompact(minutes) : null;
}

// The table always shows the year; the mobile card only outside the current one.
export function itemDeadlineLabel(
  item: Planner,
  mobile: boolean,
  now: Date,
): string | null {
  if (!mobile) {
    return item.deadline
      ? formatShortDate(item.deadline, { withYear: "always", fallback: "—" })
      : "—";
  }
  return item.deadline
    ? formatShortDate(item.deadline, {
        withYear: "notCurrent",
        now,
        fallback: null,
      })
    : null;
}
