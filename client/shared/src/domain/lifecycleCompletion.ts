import type { Planner } from "../contracts";
import { plannerIsCompleted } from "./plannerCompletion";
import {
  archiveOnCompletion,
  isActive,
  lifecycleStateOf,
  reactivateOnUncompletion,
} from "./plannerLifecycle";
import { recomputeAncestorCompletion } from "./goal-handlers/subtaskCompletion";

// Completion and the item lifecycle are coupled for every planner write, from
// whichever surface it came: item detail, a calendar tile, the dashboard, the
// library or the assistant. `prev` is the store's array before the write and
// `next` the array the write produced.
//
// 1. A parent's completion is derived from its live children. Writers that
//    toggle a step re-derive it themselves; a tile or a trash does not, so a
//    row whose completion or trash state changed has its ancestors re-derived
//    here. Dropping the last open step of a goal therefore completes it, and
//    bringing back an open one reopens it.
// 2. A row that was complete and no longer is returns its goal from the
//    Archive when the goal was archived as completed.
// 3. A root touched by the write that is now an active goal, complete, with
//    every step answered moves to the Archive as completed.
//
// Same array when nothing changes, and untouched rows keep their identity.
export function coupleCompletionAndLifecycle(
  prev: Planner[],
  next: Planner[],
): Planner[] {
  if (prev === next) return next;
  const prevById = new Map(prev.map((row) => [row.id, row]));

  const changed: Planner[] = [];
  const rederiveFrom = new Set<string>();
  for (const row of next) {
    const before = prevById.get(row.id);
    if (before === row) continue;
    changed.push(row);
    if (!before || row.parentId == null) continue;
    if (
      completionChanged(before, row) ||
      isTrashed(before) !== isTrashed(row)
    ) {
      rederiveFrom.add(row.parentId);
    }
  }
  if (changed.length === 0) return next;

  let planner = next;
  for (const parentId of rederiveFrom) {
    planner = recomputeAncestorCompletion(planner, parentId);
  }

  let byId = indexById(planner);
  for (const row of planner) {
    const before = prevById.get(row.id);
    if (!before || !plannerIsCompleted(before) || plannerIsCompleted(row)) {
      continue;
    }
    const root = byId.get(rootIdOf(byId, row.id) ?? "");
    if (
      root &&
      lifecycleStateOf(root) === "ARCHIVED" &&
      root.archivedReason === "COMPLETED"
    ) {
      planner = reactivateOnUncompletion(planner, row.id);
      byId = indexById(planner);
    }
  }

  const roots = new Set<string>();
  for (const row of changed) {
    const rootId = rootIdOf(byId, row.id);
    if (rootId !== undefined) roots.add(rootId);
  }
  for (const rootId of roots) {
    const root = byId.get(rootId);
    if (
      !root ||
      root.plannerType !== "goal" ||
      !isActive(root) ||
      !plannerIsCompleted(root)
    ) {
      continue;
    }
    planner = archiveOnCompletion(planner, rootId);
  }

  return planner;
}

// The coupling above only sees the goals a write touches. A goal that is
// complete with every step answered but still active, because no write has
// touched it since it completed, is archived as completed by the load-time
// sweep through this. A goal restored from the Archive had its own completion
// cleared by restoreItem, so the sweep does not catch it again. Same array
// when no goal qualifies.
export function archiveCompletedGoals(planner: Planner[]): Planner[] {
  let next = planner;
  for (const row of planner) {
    if (
      row.parentId != null ||
      row.plannerType !== "goal" ||
      !isActive(row) ||
      !plannerIsCompleted(row)
    ) {
      continue;
    }
    next = archiveOnCompletion(next, row.id);
  }
  return next;
}

const isTrashed = (row: Planner) => lifecycleStateOf(row) === "TRASHED";

const completionChanged = (before: Planner, after: Planner) =>
  before.completedStartTime !== after.completedStartTime ||
  before.completedEndTime !== after.completedEndTime ||
  before.completedSegments !== after.completedSegments;

const indexById = (planner: Planner[]) =>
  new Map(planner.map((row) => [row.id, row]));

// Guarded against a parent cycle in stale data.
function rootIdOf(
  byId: Map<string, Planner>,
  itemId: string,
): string | undefined {
  const seen = new Set<string>();
  let current = byId.get(itemId);
  while (current) {
    if (seen.has(current.id)) return undefined;
    seen.add(current.id);
    if (current.parentId == null) return current.id;
    current = byId.get(current.parentId);
  }
  return undefined;
}
