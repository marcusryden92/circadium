import {
  EventType,
  type Planner,
  type PlannerLifecycleState,
  type SimpleEvent,
} from "../contracts";
import { dateTimeService } from "../engine/utils/dateTimeService";
import { TIME_CONSTANTS } from "../engine/constants";
import {
  getDescendantLeaves,
  getTaskTreeIds,
  getTreeBottomLayer,
} from "./goalPageHandlers";
import { plannerCompletedEnd } from "./plannerCompletion";
import { isActive, lifecycleStateOf } from "./plannerLifecycle";

/**
 * Items needing triage in the capture queue: top-level, active, not
 * completed, not yet triaged. `isTriaged` is the explicit signal set by
 * Capture on save, which works uniformly across task/plan/goal regardless of
 * duration. A jot in Trash or the Parking Lot waits there instead.
 */
export function isUnprocessed(item: Planner): boolean {
  if (item.parentId) return false;
  if (!isActive(item)) return false;
  if (plannerCompletedEnd(item)) return false;
  return !item.isTriaged;
}

export function isItemOverdue(item: Planner, now: Date): boolean {
  if (!item.deadline) return false;
  if (plannerCompletedEnd(item)) return false;
  return new Date(item.deadline) < dateTimeService.startOfDay(now);
}

// The library views listing items outside the active state, one per state.
export type LifecycleView = "paused" | "parking-lot" | "archive" | "trash";

export type SmartView =
  | "today"
  | "this-week"
  | "inbox"
  | "overdue"
  | "all-goals"
  | "all-plans"
  | "done-7d"
  | LifecycleView;

export const LIFECYCLE_VIEW_STATE: Record<
  LifecycleView,
  PlannerLifecycleState
> = {
  paused: "PAUSED",
  "parking-lot": "PARKED",
  archive: "ARCHIVED",
  trash: "TRASHED",
};

export function isLifecycleView(view: SmartView): view is LifecycleView {
  return Object.prototype.hasOwnProperty.call(LIFECYCLE_VIEW_STATE, view);
}

// Whether a root item belongs to one of the library's smart views. The date
// and type views list active items only; a lifecycle view lists the roots in
// its state. Trash also lists single steps, which takes the parent to decide:
// see lifecycleViewRows.
export function isInSmartView(
  item: Planner,
  view: SmartView,
  now: Date,
): boolean {
  if (isLifecycleView(view)) {
    return (
      item.parentId == null &&
      lifecycleStateOf(item) === LIFECYCLE_VIEW_STATE[view]
    );
  }
  if (!isActive(item)) return false;
  const today = dateTimeService.startOfDay(now);
  const todayEnd = dateTimeService.endOfDay(now);
  const completedEnd = plannerCompletedEnd(item);
  switch (view) {
    case "today": {
      if (!item.deadline) return false;
      const dl = new Date(item.deadline);
      return dl >= today && dl <= todayEnd && !completedEnd;
    }
    case "this-week": {
      if (!item.deadline) return false;
      const weekEnd = dateTimeService.endOfDay(
        new Date(today.getTime() + 6 * TIME_CONSTANTS.MS_PER_DAY),
      );
      const dl = new Date(item.deadline);
      return dl >= today && dl <= weekEnd && !completedEnd;
    }
    case "inbox":
      return !item.categoryId && !completedEnd;
    case "overdue":
      return isItemOverdue(item, now);
    case "all-goals":
      return item.plannerType === "goal";
    case "all-plans":
      return item.plannerType === "plan";
    case "done-7d": {
      if (!completedEnd) return false;
      const cutoff = new Date(today.getTime() - 7 * TIME_CONSTANTS.MS_PER_DAY);
      return new Date(completedEnd) >= cutoff;
    }
  }
}

// A trashed row with its own entry in Trash: a root, or a step whose parent
// is not in Trash or was trashed in another batch. A row trashed together
// with its parent comes back with that parent and has no entry of its own.
export function isTrashEntry(
  row: Planner,
  byId: ReadonlyMap<string, Planner>,
): boolean {
  if (lifecycleStateOf(row) !== "TRASHED") return false;
  if (row.parentId == null) return true;
  const parent = byId.get(row.parentId);
  if (!parent || lifecycleStateOf(parent) !== "TRASHED") return true;
  return (parent.trashedAt ?? null) !== (row.trashedAt ?? null);
}

// The rows a lifecycle view lists, read from every row: whole items for
// Paused, Parking Lot and Archive; every trash entry for Trash, single steps
// included. Input order is kept.
export function lifecycleViewRows(
  planner: Planner[],
  view: LifecycleView,
): Planner[] {
  if (view === "trash") {
    const byId = new Map(planner.map((row) => [row.id, row]));
    return planner.filter((row) => isTrashEntry(row, byId));
  }
  const state = LIFECYCLE_VIEW_STATE[view];
  return planner.filter(
    (row) => row.parentId == null && lifecycleStateOf(row) === state,
  );
}

/**
 * Leaf-duration totals for an item's subtree: the sum of all leaf durations
 * and the sum over completed leaves. A childless item is its own only leaf,
 * so its totals are its own duration.
 */
export function getLeafDurationTotals(
  itemId: string,
  allItems: Planner[],
): { total: number; completed: number } {
  let total = 0;
  let completed = 0;
  for (const leaf of getTreeBottomLayer(allItems, itemId)) {
    const duration = leaf.duration ?? 0;
    total += duration;
    if (plannerCompletedEnd(leaf)) completed += duration;
  }
  return { total, completed };
}

/**
 * Duration-weighted progress for a goal: completed-leaf duration over
 * all-leaf duration across the goal's subtree. Returns null for non-goals.
 * A goal whose subtree has zero total duration falls back to the goal's own
 * completion (0 or 1).
 */
export function getGoalDurationProgress(
  goal: Planner,
  allItems: Planner[],
): number | null {
  if (goal.plannerType !== "goal") return null;

  const { total, completed } = getLeafDurationTotals(goal.id, allItems);
  if (total === 0) {
    return plannerCompletedEnd(goal) ? 1 : 0;
  }
  return completed / total;
}

/**
 * Total remaining duration for an item with descendants: sum of leaf
 * durations whose `completedEndTime` is unset. Returns null for items with
 * no children (caller should fall back to the item's own duration).
 */
export function getRolledUpRemainingDuration(
  item: Planner,
  allItems: Planner[],
): number | null {
  if (getDescendantLeaves(allItems, item.id).length === 0) return null;

  const { total, completed } = getLeafDurationTotals(item.id, allItems);
  return total - completed;
}

/**
 * Leaf-count progress for a goal's descendant subtree: {done, total} where
 * done is the number of leaves with completedEndTime set. The goal itself
 * is excluded when it has no children (so a leaf goal returns 0/0). Pairs
 * with getGoalDurationProgress when the UI wants a count rather than a
 * duration ratio.
 */
export function getGoalLeafCounts(
  goal: Planner,
  allItems: Planner[],
): { done: number; total: number } {
  const leaves = getDescendantLeaves(allItems, goal.id);
  const done = leaves.filter((leaf) => plannerCompletedEnd(leaf)).length;
  return { done, total: leaves.length };
}

/**
 * Earliest planner-type SimpleEvent at or after `now` whose event id maps
 * to a descendant of `goal` (engine emits planner events with
 * `event.id === planner.id`). Used to surface "what's the next thing
 * scheduled toward this goal."
 */
export function getNextScheduledForGoal(
  goal: Planner,
  allItems: Planner[],
  calendar: SimpleEvent[],
  now: Date,
): SimpleEvent | undefined {
  const descendants = new Set(getTaskTreeIds(allItems, goal.id));

  const nowMs = now.getTime();
  let best: { event: SimpleEvent; startMs: number } | undefined;
  for (const event of calendar) {
    if (event.extendedProps?.eventType !== EventType.planner) continue;
    if (!descendants.has(event.id)) continue;
    const startMs = new Date(event.start).getTime();
    if (startMs < nowMs) continue;
    if (!best || startMs < best.startMs) best = { event, startMs };
  }
  return best?.event;
}

/**
 * True when the item itself or anything beneath it has completed work.
 * Un-readying is refused while this holds.
 */
export function subtreeHasCompletedWork(
  planner: Planner[],
  rootId: string,
): boolean {
  const treeIds = new Set(getTaskTreeIds(planner, rootId));
  return planner.some((p) => treeIds.has(p.id) && !!plannerCompletedEnd(p));
}

/** Rounded whole-number percentage of `part` in `total`; 0 when total is 0. */
export function percentOf(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}
