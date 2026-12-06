import { addDays, addMonths, startOfDay } from "date-fns";
import {
  activePlanner,
  isActive,
  lifecycleStateOf,
  restoreBlocker,
  trashPurgeAt,
} from "@circadium/shared/domain/plannerLifecycle";
import { getRootItem } from "@circadium/shared/domain/goalPageHandlers";
import { dateTimeService } from "@circadium/shared/engine/utils/dateTimeService";
import type { PlannerLifecycleState } from "@circadium/shared/contracts";
import type { Planner } from "@/types/prisma";

// The rows the detail page of `item` reads, its tabs and the task list under
// them included. An active item sees the active rows, like every other
// surface. A non-active one sees, on top of those, the rows of its own tree
// that share its state (and, in Trash, its batch), so a paused goal shows its
// paused steps but not a step trashed before the pause. Never a base for a
// write: an edit computed on these goes back through withHiddenRows.
export function itemViewRows(all: Planner[], item: Planner): Planner[] {
  if (isActive(item)) return activePlanner(all);
  const state = lifecycleStateOf(item);
  const rootId = getRootItem(all, item.id)?.id ?? item.id;
  const byId = new Map(all.map((row) => [row.id, row]));
  const rootOf = (row: Planner): string | undefined => {
    const seen = new Set<string>();
    let current: Planner | undefined = row;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      if (current.parentId == null) return current.id;
      current = byId.get(current.parentId);
    }
    return undefined;
  };
  return all.filter(
    (row) =>
      isActive(row) ||
      (lifecycleStateOf(row) === state &&
        (state !== "TRASHED" || row.trashedAt === item.trashedAt) &&
        rootOf(row) === rootId),
  );
}

// A paused or parked item is set aside, not finished with: its page stays
// fully editable while it stays hidden everywhere else. An archived or
// trashed item is read-only until it is restored.
export function isSetAside(item: Planner): boolean {
  const state = lifecycleStateOf(item);
  return state === "PAUSED" || state === "PARKED";
}

export function isItemEditable(item: Planner): boolean {
  return isActive(item) || isSetAside(item);
}

// Moves across the item's boundary (promoting a step to its own item,
// nesting the item under another goal) are offered on active items only: on
// a set-aside one they would leave an active root over set-aside steps, or a
// set-aside item that was never paused or parked as one.
export function canMoveAcrossItems(item: Planner): boolean {
  return isActive(item);
}

// What the Schedule and Alerts tabs and the Next on calendar card say for a
// set-aside item, which has nothing on the calendar; null otherwise.
export function notScheduledNote(item: Planner): string | null {
  const state = lifecycleStateOf(item);
  if (state === "PAUSED") return "Not scheduled while it is paused.";
  if (state === "PARKED") {
    return "Not scheduled while it is in the Parking Lot.";
  }
  return null;
}

export type LifecycleView = {
  state: Exclude<PlannerLifecycleState, "ACTIVE">;
  // The badge: one of the user-facing state names.
  label: string;
  // A quieter line beside it, or null.
  detail: string | null;
  // The row Restore acts on: the item itself when it is in Trash or a root,
  // otherwise its root, since a paused, parked or archived item comes back
  // whole.
  restoreTargetId: string;
  restoreLabel: "Resume" | "Restore";
  // Set when Restore cannot act: the trashed parent that has to come back
  // first.
  blockedBy: Planner | null;
  // For a step in Trash on its own: the item it was a step of, whose
  // subtasks it rejoins on Restore. The Trash view links a single step here.
  stepOf: Planner | null;
};

const STATE_LABELS: Record<LifecycleView["state"], string> = {
  PAUSED: "Paused",
  PARKED: "Parking Lot",
  ARCHIVED: "Archive",
  TRASHED: "Trash",
};

const quoted = (row: Planner) => `“${row.title || "Untitled"}”`;

// What the header shows for a non-active item, or null for an active one.
export function lifecycleView(
  all: Planner[],
  item: Planner,
  formatDate: (date: Date) => string,
): LifecycleView | null {
  if (isActive(item)) return null;
  const state = lifecycleStateOf(item) as LifecycleView["state"];
  const root = getRootItem(all, item.id) ?? item;
  const isRoot = root.id === item.id;

  if (state === "TRASHED") {
    const blockerId = restoreBlocker(all, item.id);
    const blockedBy = blockerId
      ? (all.find((row) => row.id === blockerId) ?? null)
      : null;
    const purgeAt = trashPurgeAt(item);
    return {
      state,
      label: STATE_LABELS.TRASHED,
      detail: blockedBy
        ? `Its parent ${quoted(blockedBy)} is in Trash too. Restore that first.`
        : purgeAt
          ? `Deleted for good on ${formatDate(purgeAt)}`
          : null,
      restoreTargetId: item.id,
      restoreLabel: "Restore",
      blockedBy,
      stepOf: !isRoot && !blockedBy ? root : null,
    };
  }

  let detail: string | null = isRoot ? null : `Part of ${quoted(root)}`;
  if (isRoot && state === "ARCHIVED") {
    detail =
      root.archivedReason === "COMPLETED"
        ? "Completed"
        : root.archivedReason === "LET_GO"
          ? "Let go"
          : null;
  }
  return {
    state,
    label: STATE_LABELS[state],
    detail,
    restoreTargetId: root.id,
    restoreLabel: state === "PAUSED" ? "Resume" : "Restore",
    blockedBy: null,
    stepOf: null,
  };
}

// Reminder dates are kept as the start of the chosen local day, an ISO
// string like a deadline.
export function remindAtFromDayKey(dayKey: string): string | null {
  const [y, m, d] = dayKey.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d).toISOString();
}

// The "YYYY-MM-DD" a date picker shows for a stored reminder, "" when unset.
export function dayKeyFromRemindAt(remindAt: string | null | undefined): string {
  if (!remindAt) return "";
  const date = new Date(remindAt);
  return Number.isNaN(date.getTime()) ? "" : dateTimeService.getDayKey(date);
}

export function reminderPresets(now: Date): {
  nextWeek: string;
  nextMonth: string;
} {
  return {
    nextWeek: startOfDay(addDays(now, 7)).toISOString(),
    nextMonth: startOfDay(addMonths(now, 1)).toISOString(),
  };
}

// Sets the reminder of a paused root; any other row is left alone.
export function setPausedReminder(
  planner: Planner[],
  rootId: string,
  remindAt: string | null,
): Planner[] {
  const root = planner.find((row) => row.id === rootId);
  if (
    !root ||
    lifecycleStateOf(root) !== "PAUSED" ||
    (root.pausedRemindAt ?? null) === remindAt
  ) {
    return planner;
  }
  return planner.map((row) =>
    row.id === rootId ? { ...row, pausedRemindAt: remindAt } : row,
  );
}
