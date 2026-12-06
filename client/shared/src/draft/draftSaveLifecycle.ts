import type { Planner } from "../contracts";
import {
  isActive,
  lifecycleStateOf,
  trashItem,
} from "../domain/plannerLifecycle";
import {
  compareSiblings,
  SORT_ORDER_STEP,
} from "../domain/goal-handlers/sortOrderKeys";

export interface DraftSaveMerge {
  planner: Planner[];
  // The rows this save moved to Trash: what the assistant deleted.
  trashedIds: ReadonlySet<string>;
}

// The forest apply works on the active rows the assistant was shown. It
// leaves out a row the assistant deleted, and re-mints a row the assistant
// moved across goals (the old id leaves, the new one is reported in
// nodeIdMap). Writing that result as is would hard-delete both the deleted
// rows and every hidden row the assistant never saw. This turns it into a
// write of the whole store:
//
// - A deleted row goes to Trash with trashItem, at its place, so it can be
//   restored. Its descendants go with it; a step trashed earlier keeps its
//   own stamp.
// - A hidden row, or a deleted one, whose parent was re-minted follows the
//   parent to its new id. Any other hidden row is carried through by object
//   identity.
// - The apply stamps fresh sibling keys over the visible rows of a goal it
//   changed. A non-active row in such a group is re-keyed to sit right after
//   the sibling it followed before, so restoring it brings it back where it
//   was. Its key is kept when it already sits there.
//
// `all` is the store's array before the save, `before` the active rows the
// apply started from, `after` the apply's result.
export function mergeDraftSaveIntoStore({
  all,
  before,
  after,
  nodeIdMap,
  now,
}: {
  all: Planner[];
  before: Planner[];
  after: Planner[];
  nodeIdMap: ReadonlyMap<string, string>;
  now: string;
}): DraftSaveMerge {
  const afterIds = new Set(after.map((row) => row.id));
  const beforeIds = new Set(before.map((row) => row.id));
  const moved = new Map<string, string>();
  const deleted: Planner[] = [];
  for (const row of before) {
    if (afterIds.has(row.id)) continue;
    const to = nodeIdMap.get(row.id);
    if (to !== undefined && afterIds.has(to)) moved.set(row.id, to);
    else deleted.push(row);
  }
  const hidden = all.filter(
    (row) => !beforeIds.has(row.id) && !afterIds.has(row.id),
  );
  if (deleted.length === 0 && hidden.length === 0) {
    return { planner: after, trashedIds: new Set() };
  }

  const follow = (row: Planner): Planner => {
    const parentId = row.parentId == null ? undefined : moved.get(row.parentId);
    return parentId === undefined ? row : { ...row, parentId, updatedAt: now };
  };
  let planner = [...after, ...deleted.map(follow), ...hidden.map(follow)];

  const deletedIds = new Set(deleted.map((row) => row.id));
  const wasTrashed = new Set(
    planner
      .filter((row) => lifecycleStateOf(row) === "TRASHED")
      .map((row) => row.id),
  );
  for (const row of deleted) {
    // A deleted row under a deleted parent goes to Trash with the parent.
    if (row.parentId != null && deletedIds.has(row.parentId)) continue;
    planner = trashItem(planner, row.id, now);
  }
  const trashedIds = new Set(
    planner
      .filter(
        (row) => lifecycleStateOf(row) === "TRASHED" && !wasTrashed.has(row.id),
      )
      .map((row) => row.id),
  );

  return {
    planner: keepInactiveSiblingPlaces(planner, all, moved, now),
    trashedIds,
  };
}

// Re-keys the non-active rows of every sibling group whose order no longer
// matches where they sat among their siblings in `all`.
function keepInactiveSiblingPlaces(
  planner: Planner[],
  all: Planner[],
  moved: ReadonlyMap<string, string>,
  now: string,
): Planner[] {
  const groups = childrenByParent(planner);
  const oldGroups = childrenByParent(all);
  const movedFrom = new Map<string, string[]>();
  for (const [from, to] of moved) {
    const list = movedFrom.get(to);
    if (list) list.push(from);
    else movedFrom.set(to, [from]);
  }

  const keys = new Map<string, number>();
  for (const [parentId, rows] of groups) {
    const inactive = rows.filter((row) => !isActive(row));
    if (inactive.length === 0 || inactive.length === rows.length) continue;
    const oldOrder = [parentId, ...(movedFrom.get(parentId) ?? [])]
      .flatMap((id) => oldGroups.get(id) ?? [])
      .sort(compareSiblings)
      .map((row) => moved.get(row.id) ?? row.id);

    const order = rows.filter(isActive).sort(compareSiblings);
    const waiting = new Map(inactive.map((row) => [row.id, row]));
    oldOrder.forEach((id, index) => {
      const row = waiting.get(id);
      if (!row) return;
      let at = 0;
      for (let j = index - 1; j >= 0; j--) {
        const found = order.findIndex((r) => r.id === oldOrder[j]);
        if (found !== -1) {
          at = found + 1;
          break;
        }
      }
      order.splice(at, 0, row);
      waiting.delete(id);
    });
    order.push(...[...waiting.values()].sort(compareSiblings));

    for (const [id, key] of rekeyInactiveRuns(order)) keys.set(id, key);
  }
  if (keys.size === 0) return planner;
  return planner.map((row) => {
    const key = keys.get(row.id);
    return key === undefined ? row : { ...row, sortOrder: key, updatedAt: now };
  });
}

// Keys for the runs of non-active rows in `order` (which holds at least one
// active row) that do not already sort between their active neighbours.
function rekeyInactiveRuns(order: Planner[]): Map<string, number> {
  const keys = new Map<string, number>();
  let i = 0;
  while (i < order.length) {
    if (isActive(order[i])) {
      i += 1;
      continue;
    }
    let j = i;
    while (j < order.length && !isActive(order[j])) j += 1;
    const run = order.slice(i, j);
    const lo = i > 0 ? order[i - 1] : undefined;
    const hi = j < order.length ? order[j] : undefined;
    const inPlace = run.every(
      (row, k) =>
        (k === 0 ? !lo || compareSiblings(lo, row) < 0 : true) &&
        (k > 0 ? compareSiblings(run[k - 1], row) < 0 : true) &&
        (k === run.length - 1 ? !hi || compareSiblings(row, hi) < 0 : true),
    );
    if (!inPlace) {
      const from = lo ? lo.sortOrder : hi!.sortOrder - SORT_ORDER_STEP;
      const to = hi ? hi.sortOrder : lo!.sortOrder + SORT_ORDER_STEP;
      run.forEach((row, k) => {
        keys.set(row.id, from + ((to - from) * (k + 1)) / (run.length + 1));
      });
    }
    i = j;
  }
  return keys;
}

function childrenByParent(planner: Planner[]): Map<string, Planner[]> {
  const groups = new Map<string, Planner[]>();
  for (const row of planner) {
    if (row.parentId == null) continue;
    const list = groups.get(row.parentId);
    if (list) list.push(row);
    else groups.set(row.parentId, [row]);
  }
  return groups;
}
