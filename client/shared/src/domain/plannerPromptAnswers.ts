import type { Planner } from "../contracts";
import { lifecycleStateOf } from "./plannerLifecycle";

// The answers the park bar and the paused-reminder bar write that the core
// lifecycle transitions do not cover. Each returns the same array when the
// row is missing or already holds the answer, so a repeated tap writes
// nothing to the sync diff.

function withRoot(
  planner: Planner[],
  rootId: string,
  patch: (row: Planner) => Planner | null,
): Planner[] {
  let changed = false;
  const next = planner.map((row) => {
    if (row.id !== rootId || row.parentId != null) return row;
    const patched = patch(row);
    if (!patched) return row;
    changed = true;
    return patched;
  });
  return changed ? next : planner;
}

// "No" to the park question: the count starts over, so the next question
// comes after another full round of postpones.
export function resetPostponeCount(
  planner: Planner[],
  rootId: string,
): Planner[] {
  return withRoot(planner, rootId, (row) =>
    (row.postponeCount ?? 0) === 0 ? null : { ...row, postponeCount: 0 },
  );
}

// "Don't ask again" to the park question.
export function optOutOfParkPrompt(
  planner: Planner[],
  rootId: string,
): Planner[] {
  return withRoot(planner, rootId, (row) =>
    row.parkPromptOptOut === true ? null : { ...row, parkPromptOptOut: true },
  );
}

// A paused item's new reminder date, the same ISO-of-local-midnight value a
// date picked for a deadline is stored as.
export function setPausedRemindAt(
  planner: Planner[],
  rootId: string,
  remindAt: string | null,
): Planner[] {
  return withRoot(planner, rootId, (row) =>
    lifecycleStateOf(row) !== "PAUSED" ||
    (row.pausedRemindAt ?? null) === remindAt
      ? null
      : { ...row, pausedRemindAt: remindAt },
  );
}

export type RemindOffset = "week" | "month";

// Local midnight a week or a month after `now`. A month clamps to the end of
// a shorter month instead of spilling into the one after.
export function remindDateFrom(now: Date, offset: RemindOffset): string {
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (offset === "week") {
    target.setDate(target.getDate() + 7);
  } else {
    const day = target.getDate();
    target.setDate(1);
    target.setMonth(target.getMonth() + 1);
    const daysInMonth = new Date(
      target.getFullYear(),
      target.getMonth() + 1,
      0,
    ).getDate();
    target.setDate(Math.min(day, daysInMonth));
  }
  return target.toISOString();
}
