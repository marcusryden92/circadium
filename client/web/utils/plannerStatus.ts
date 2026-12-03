import type { Planner, SimpleEvent } from "@/types/prisma";
import { EventType } from "@/types/prisma";
import { startOfDay } from "@/utils/dateUtils";
import {
  getTaskTreeIds,
  getTreeBottomLayer,
} from "@circadium/shared/domain/goalPageHandlers";
import { plannerCompletedEnd } from "@circadium/shared/domain/plannerCompletion";

/**
 * Items needing triage in the capture queue: top-level, not completed, not
 * yet triaged. `isTriaged` is the explicit signal set by Capture on save,
 * which works uniformly across task/plan/goal regardless of duration.
 */
export function isUnprocessed(item: Planner): boolean {
  if (item.parentId) return false;
  if (plannerCompletedEnd(item)) return false;
  return !item.isTriaged;
}

export function isItemOverdue(item: Planner, now: Date): boolean {
  if (!item.deadline) return false;
  if (plannerCompletedEnd(item)) return false;
  return new Date(item.deadline) < startOfDay(now);
}

// The shared tree index treats a childless item as its own bottom layer.
// The rollups that describe descendants only drop that row.
function descendantLeaves(item: Planner, allItems: Planner[]): Planner[] {
  return getTreeBottomLayer(allItems, item.id).filter(
    (leaf) => leaf.id !== item.id,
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
  if (descendantLeaves(item, allItems).length === 0) return null;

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
  const leaves = descendantLeaves(goal, allItems);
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
