import type { Planner, PlannerDependency, Queue } from "../contracts";
import { getTaskTreeIds } from "./goalPageHandlers";
import {
  lifecycleStateOf,
  restoreItem,
  trashItem,
} from "./plannerLifecycle";
import {
  repointOnPermanentDelete,
  type PermanentDeleteResult,
} from "./precedence/permanentDelete";

function collectTreeIds(
  planner: Planner[],
  rootIds: string[],
): Set<string> {
  const ids = new Set<string>();
  for (const rootId of rootIds) {
    for (const id of getTaskTreeIds(planner, rootId)) ids.add(id);
  }
  return ids;
}

// Deleting from the library moves items to Trash, where they stay
// restorable until the purge. All of them share one stamp; each item is
// still restored on its own, since restore matches the stamp within the
// restored item only.
export function trashSubtrees(
  planner: Planner[],
  ids: string[],
  trashedAt: string,
): Planner[] {
  return ids.reduce((next, id) => trashItem(next, id, trashedAt), planner);
}

// Parents first: a step in Trash under a parent also in Trash can only come
// back once that parent has, so restoring both together works in one go.
export function restoreSubtrees(planner: Planner[], ids: string[]): Planner[] {
  const byId = new Map(planner.map((row) => [row.id, row]));
  const depthOf = (id: string): number => {
    const seen = new Set<string>();
    let depth = 0;
    let current = byId.get(id);
    while (current?.parentId != null && !seen.has(current.id)) {
      seen.add(current.id);
      depth += 1;
      current = byId.get(current.parentId);
    }
    return depth;
  };
  const ordered = [...ids].sort((a, b) => depthOf(a) - depthOf(b));
  return ordered.reduce((next, id) => restoreItem(next, id), planner);
}

// The ids that may be deleted for good: rows in Trash whose whole subtree is
// in Trash. Anything else is left alone, so a hard delete can never take a
// live, paused, parked or archived row with it.
export function permanentDeleteTargets(
  planner: Planner[],
  ids: string[],
): string[] {
  const byId = new Map(planner.map((row) => [row.id, row]));
  const children = new Map<string, Planner[]>();
  for (const row of planner) {
    if (row.parentId == null) continue;
    const siblings = children.get(row.parentId);
    if (siblings) siblings.push(row);
    else children.set(row.parentId, [row]);
  }
  const wholeSubtreeTrashed = (id: string): boolean => {
    const seen = new Set<string>();
    const stack = [byId.get(id)!];
    while (stack.length > 0) {
      const row = stack.pop()!;
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      if (lifecycleStateOf(row) !== "TRASHED") return false;
      stack.push(...(children.get(row.id) ?? []));
    }
    return true;
  };
  return [...new Set(ids)].filter(
    (id) => byId.has(id) && wholeSubtreeTrashed(id),
  );
}

// Delete permanently, from Trash only: removes the rows with their subtrees
// and repoints the order they carried (see repointOnPermanentDelete). The
// result describes every change, for the confirm dialog, and carries the
// planner, queues and dependencies to write together.
export function deletePermanently(
  planner: Planner[],
  queues: Queue[],
  dependencies: PlannerDependency[],
  ids: string[],
  nowIso: string,
): PermanentDeleteResult {
  return repointOnPermanentDelete(
    planner,
    queues,
    dependencies,
    permanentDeleteTargets(planner, ids),
    nowIso,
  );
}

// Category lives on the root only; descendants are cleared so they inherit via
// the parent-chain walk. When the new category carries a location, rows
// without their own location switch to inheriting it.
export function assignCategoryToSubtrees(
  planner: Planner[],
  rootIds: string[],
  categoryId: string | null,
  categoryHasLocation: boolean,
): Planner[] {
  const now = new Date().toISOString();
  const roots = new Set(rootIds);
  const descendants = collectTreeIds(planner, rootIds);
  for (const id of roots) descendants.delete(id);

  return planner.map((p) => {
    if (roots.has(p.id)) {
      const updated: Planner = { ...p, categoryId, updatedAt: now };
      if (categoryHasLocation && !p.locationId) {
        updated.useParentLocation = true;
      }
      return updated;
    }
    if (!descendants.has(p.id)) return p;
    const inheritLocation =
      categoryHasLocation && !p.locationId && !p.useParentLocation;
    if (p.categoryId === null && !inheritLocation) return p;
    const updated: Planner = { ...p, categoryId: null, updatedAt: now };
    if (inheritLocation) updated.useParentLocation = true;
    return updated;
  });
}

// A goal and its subtasks read as one block on the calendar, so color cascades
// over the whole subtree.
export function setColorOnSubtrees(
  planner: Planner[],
  rootIds: string[],
  color: string,
): Planner[] {
  const now = new Date().toISOString();
  const ids = collectTreeIds(planner, rootIds);
  return planner.map((p) =>
    ids.has(p.id) && p.color !== color
      ? { ...p, color, updatedAt: now }
      : p,
  );
}

export function setPriorityOnRoots(
  planner: Planner[],
  rootIds: string[],
  priority: number,
): Planner[] {
  const roots = new Set(rootIds);
  const now = new Date().toISOString();
  return planner.map((p) =>
    roots.has(p.id) && p.priority !== priority
      ? { ...p, priority, updatedAt: now }
      : p,
  );
}
