import {
  isTrashEntry,
  lifecycleViewRows,
  type LifecycleView,
} from "@circadium/shared/domain/plannerStatus";
import {
  restoreBlocker,
  trashPurgeAt,
} from "@circadium/shared/domain/plannerLifecycle";
import type { PlannerArchivedReason } from "@circadium/shared/contracts";
import type { Planner } from "@/types/prisma";
import type { TypeFilter } from "./libraryFilters";

export type LifecycleRow = {
  item: Planner;
  // The item a trashed step belonged to, named in its row.
  parentItem: Planner | null;
  // The Trash entry to restore first, when this one cannot come back on its
  // own because its parent is in Trash as well.
  blockedBy: Planner | null;
  remindAt: string | null;
  archivedReason: PlannerArchivedReason | null;
  purgeAt: Date | null;
};

function rootOf(byId: Map<string, Planner>, row: Planner): Planner {
  const seen = new Set<string>();
  let current = row;
  while (current.parentId != null && !seen.has(current.id)) {
    seen.add(current.id);
    const parent = byId.get(current.parentId);
    if (!parent) break;
    current = parent;
  }
  return current;
}

// restoreBlocker names the parent; the user restores the Trash entry that
// brings that parent back, which may sit further up.
function blockingEntry(
  planner: Planner[],
  byId: Map<string, Planner>,
  itemId: string,
): Planner | null {
  const parentId = restoreBlocker(planner, itemId);
  if (parentId === null) return null;
  const seen = new Set<string>();
  let current = byId.get(parentId);
  while (current && !isTrashEntry(current, byId) && !seen.has(current.id)) {
    seen.add(current.id);
    current = current.parentId == null ? undefined : byId.get(current.parentId);
  }
  return current ?? byId.get(parentId) ?? null;
}

const createdDesc = (a: Planner, b: Planner) =>
  Date.parse(b.createdAt) - Date.parse(a.createdAt);

const timeOrNull = (value: string | null | undefined): number | null => {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
};

// Trash lists the latest deletions first; Paused the nearest reminder first,
// items without one after; the others the newest items first.
function compareRows(view: LifecycleView) {
  return (a: Planner, b: Planner): number => {
    if (view === "trash") {
      const diff =
        (timeOrNull(b.trashedAt) ?? 0) - (timeOrNull(a.trashedAt) ?? 0);
      if (diff !== 0) return diff;
    }
    if (view === "paused") {
      const ra = timeOrNull(a.pausedRemindAt);
      const rb = timeOrNull(b.pausedRemindAt);
      if (ra !== rb) {
        if (ra === null) return 1;
        if (rb === null) return -1;
        return ra - rb;
      }
    }
    return createdDesc(a, b);
  };
}

// The rows of a lifecycle view, read from every row, narrowed by the title
// search and the type filter.
export function buildLifecycleRows(
  planner: Planner[],
  view: LifecycleView,
  filters: { search: string; typeFilter: TypeFilter },
): LifecycleRow[] {
  const byId = new Map(planner.map((row) => [row.id, row]));
  const q = filters.search.trim().toLowerCase();
  return lifecycleViewRows(planner, view)
    .filter((row) => !q || row.title.toLowerCase().includes(q))
    .filter(
      (row) =>
        filters.typeFilter === "all" || row.plannerType === filters.typeFilter,
    )
    .sort(compareRows(view))
    .map((item) => ({
      item,
      parentItem: item.parentId == null ? null : rootOf(byId, item),
      blockedBy: view === "trash" ? blockingEntry(planner, byId, item.id) : null,
      remindAt: view === "paused" ? (item.pausedRemindAt ?? null) : null,
      archivedReason:
        view === "archive" ? (item.archivedReason ?? null) : null,
      purgeAt: view === "trash" ? trashPurgeAt(item) : null,
    }));
}
