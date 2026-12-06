import type {
  Planner,
  PlannerArchivedReason,
  PlannerLifecycleState,
} from "../contracts";
import { plannerIsCompleted } from "./plannerCompletion";
import {
  planIsRecurring,
  plannerHasFlexibleRecurrence,
} from "./planRecurrence";
import {
  PARK_PROMPT_POSTPONE_THRESHOLD,
  TRASH_RETENTION_DAYS,
} from "./plannerLifecycleConstants";

// The item lifecycle over planner rows. A transition stamps EVERY row of the
// affected subtree, so whether a row is active is a row-local question and no
// reader has to walk up to an ancestor. Each transition touches only the rows
// in its source state: a step trashed on its own keeps its own state and
// stamp while its root is paused, parked or resumed around it.
//
// isReady and isTriaged are never written here, so a resumed or restored item
// comes back exactly as it was. The one exception is the delete rule trashing
// a single step inherits: a root left without a live direct child becomes
// unready, and restoring the step does not re-ready it.
//
// Every function returns untouched rows, and the array itself when nothing
// changes, by object identity: the sync diff compares whole rows, so a fresh
// copy of an unchanged row would be written back as an update.
//
// The root-only fields (pausedRemindAt, postponeCount, parkPromptOptOut,
// archivedReason) live on the root row; steps never carry them.

const DAY_MS = 24 * 60 * 60 * 1000;

// Rows built before the lifecycle columns carry no state; they are active.
export function lifecycleStateOf(row: Planner): PlannerLifecycleState {
  return row.lifecycleState ?? "ACTIVE";
}

export function isActive(row: Planner): boolean {
  return lifecycleStateOf(row) === "ACTIVE";
}

// The rows every scheduling and browsing surface works with. Same array when
// nothing is filtered out, so a memoized reader stays stable.
export function activePlanner(planner: Planner[]): Planner[] {
  return planner.every(isActive) ? planner : planner.filter(isActive);
}

// For an edit computed on the active rows only (`next`, built from
// activePlanner(all)): the rows hidden from that read come back, untouched,
// so writing `next` does not delete them. A hidden row whose parent the edit
// removed goes with it, as a hard delete of the parent takes its whole
// subtree. Same array when nothing was hidden.
export function withHiddenRows(all: Planner[], next: Planner[]): Planner[] {
  const nextIds = new Set(next.map((row) => row.id));
  const hidden = all.filter((row) => !isActive(row) && !nextIds.has(row.id));
  if (hidden.length === 0) return next;
  const allIds = new Set(all.map((row) => row.id));
  const kept = new Set(nextIds);
  let carried: Planner[] = [];
  let pending = hidden;
  let progressed = true;
  while (progressed) {
    progressed = false;
    const waiting: Planner[] = [];
    for (const row of pending) {
      if (
        row.parentId == null ||
        kept.has(row.parentId) ||
        !allIds.has(row.parentId)
      ) {
        kept.add(row.id);
        carried.push(row);
        progressed = true;
      } else {
        waiting.push(row);
      }
    }
    pending = waiting;
  }
  // Original order among the carried rows, for a stable array.
  const carriedIds = new Set(carried.map((row) => row.id));
  carried = hidden.filter((row) => carriedIds.has(row.id));
  return [...next, ...carried];
}

// The lifecycle columns of a row created under `parent`: the parent's own, so
// a step added to a paused or parked item is set aside with it and comes back
// with it, instead of showing up on its own wherever active rows are listed.
// A row with no parent starts active.
export function lifecycleOfChild(
  parent: Planner | undefined,
): Pick<Planner, "lifecycleState" | "trashedAt"> {
  return {
    lifecycleState: parent ? lifecycleStateOf(parent) : "ACTIVE",
    trashedAt: parent?.trashedAt ?? null,
  };
}

// The ids of `itemId` and everything under it. Guarded against a parent cycle
// in stale data, which would otherwise never end.
function subtreeIds(planner: Planner[], itemId: string): Set<string> {
  const children = new Map<string, string[]>();
  for (const row of planner) {
    if (row.parentId == null) continue;
    const siblings = children.get(row.parentId);
    if (siblings) siblings.push(row.id);
    else children.set(row.parentId, [row.id]);
  }
  const ids = new Set<string>();
  const stack = [itemId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (ids.has(id)) continue;
    ids.add(id);
    for (const child of children.get(id) ?? []) stack.push(child);
  }
  return ids;
}

// The root of `itemId`'s tree, or undefined for an unknown id, an orphaned
// row or a parent cycle.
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

const indexById = (planner: Planner[]): Map<string, Planner> =>
  new Map(planner.map((row) => [row.id, row]));

// Rewrites the rows of `itemId`'s subtree that `select` picks.
function stampSubtree(
  planner: Planner[],
  itemId: string,
  select: (row: Planner) => boolean,
  stamp: (row: Planner) => Planner,
): Planner[] {
  const ids = subtreeIds(planner, itemId);
  let changed = false;
  const next = planner.map((row) => {
    if (!ids.has(row.id) || !select(row)) return row;
    changed = true;
    return stamp(row);
  });
  return changed ? next : planner;
}

// A row moved into `state`. On the root, a reminder only belongs to a paused
// item and a reason only to an archived one, so leaving either state clears
// it.
function withState(
  row: Planner,
  state: PlannerLifecycleState,
  rootId: string | undefined,
): Planner {
  const next: Planner = { ...row, lifecycleState: state };
  if (row.id === rootId) {
    if (state !== "PAUSED") next.pausedRemindAt = null;
    if (state !== "ARCHIVED") next.archivedReason = null;
  }
  return next;
}

// Pause, park and archive act on whole items: `rootId` must be a root in one
// of the `from` states, and the rows sharing the root's state move with it.
function moveWholeItem(
  planner: Planner[],
  rootId: string,
  from: readonly PlannerLifecycleState[],
  to: PlannerLifecycleState,
  rootFields: Partial<Planner> = {},
): Planner[] {
  const root = planner.find((row) => row.id === rootId);
  if (!root || root.parentId != null) return planner;
  const source = lifecycleStateOf(root);
  if (source === to || !from.includes(source)) return planner;
  return stampSubtree(
    planner,
    rootId,
    (row) => lifecycleStateOf(row) === source,
    (row) => {
      const next = withState(row, to, rootId);
      return row.id === rootId ? { ...next, ...rootFields } : next;
    },
  );
}

// Pausing is for work with a place to come back to: a goal already under way
// (a step done, the goal itself not finished) or an item that repeats.
// Anything else has nothing to resume and is parked instead. The completed
// steps are counted from the rows directly because plannerStatus imports this
// module, so reusing its helper would make the two import each other.
export function canPause(planner: Planner[], rootId: string): boolean {
  const root = planner.find((row) => row.id === rootId);
  if (!root || root.parentId != null || !isActive(root)) return false;
  if (plannerHasFlexibleRecurrence(root)) return true;
  if (root.plannerType === "plan") return planIsRecurring(root);
  if (root.plannerType !== "goal" || plannerIsCompleted(root)) return false;
  const ids = subtreeIds(planner, rootId);
  return planner.some(
    (row) =>
      row.id !== rootId &&
      ids.has(row.id) &&
      lifecycleStateOf(row) !== "TRASHED" &&
      plannerIsCompleted(row),
  );
}

export function pauseItem(
  planner: Planner[],
  rootId: string,
  remindAt: string | null = null,
): Planner[] {
  if (!canPause(planner, rootId)) return planner;
  return moveWholeItem(planner, rootId, ["ACTIVE"], "PAUSED", {
    pausedRemindAt: remindAt,
  });
}

export function resumeItem(planner: Planner[], rootId: string): Planner[] {
  return moveWholeItem(planner, rootId, ["PAUSED"], "ACTIVE");
}

// A paused item can be parked straight from its reminder.
export function parkItem(planner: Planner[], rootId: string): Planner[] {
  return moveWholeItem(planner, rootId, ["ACTIVE", "PAUSED"], "PARKED");
}

export function archiveItem(
  planner: Planner[],
  rootId: string,
  reason: PlannerArchivedReason,
): Planner[] {
  return moveWholeItem(
    planner,
    rootId,
    ["ACTIVE", "PAUSED", "PARKED"],
    "ARCHIVED",
    { archivedReason: reason },
  );
}

// Restore matches on the stamp within the restored subtree, so a stamp that
// rows already in Trash there carry (two trashes in the same millisecond) is
// moved on until it is unique; otherwise restoring the later batch would also
// bring back the earlier one.
function distinctStamp(
  planner: Planner[],
  ids: Set<string>,
  trashedAt: string,
): string {
  const taken = new Set<string>();
  for (const row of planner) {
    if (ids.has(row.id) && row.trashedAt) taken.add(row.trashedAt);
  }
  if (!taken.has(trashedAt)) return trashedAt;
  let ms = Date.parse(trashedAt);
  if (Number.isNaN(ms)) return trashedAt;
  let candidate = trashedAt;
  while (taken.has(candidate)) {
    ms += 1;
    candidate = new Date(ms).toISOString();
  }
  return candidate;
}

// The delete rule a single step's trash keeps: a root with no live direct
// child left is no longer ready.
function unreadyWhenNoLiveChildren(
  planner: Planner[],
  rootId: string,
): Planner[] {
  const root = planner.find((row) => row.id === rootId);
  if (!root || root.isReady === false) return planner;
  const hasLiveChild = planner.some(
    (row) => row.parentId === rootId && lifecycleStateOf(row) !== "TRASHED",
  );
  if (hasLiveChild) return planner;
  return planner.map((row) =>
    row.id === rootId ? { ...row, isReady: false } : row,
  );
}

// Trash takes a root or a single step. Every row under it that is not
// already in Trash, whatever its state, is stamped with one shared trashedAt
// so Restore can bring back exactly this batch.
export function trashItem(
  planner: Planner[],
  itemId: string,
  trashedAt: string,
): Planner[] {
  const byId = indexById(planner);
  const item = byId.get(itemId);
  if (!item || lifecycleStateOf(item) === "TRASHED") return planner;
  const rootId = rootIdOf(byId, itemId);
  const stamp = distinctStamp(planner, subtreeIds(planner, itemId), trashedAt);
  const next = stampSubtree(
    planner,
    itemId,
    (row) => lifecycleStateOf(row) !== "TRASHED",
    (row) => ({ ...withState(row, "TRASHED", rootId), trashedAt: stamp }),
  );
  if (rootId === undefined || rootId === itemId) return next;
  return unreadyWhenNoLiveChildren(next, rootId);
}

// A trashed step whose parent is itself in Trash cannot come back on its own:
// it would be a live row under a trashed one. Returns that parent's id, or
// null when `itemId` can be restored.
export function restoreBlocker(
  planner: Planner[],
  itemId: string,
): string | null {
  const byId = indexById(planner);
  const item = byId.get(itemId);
  if (!item || lifecycleStateOf(item) !== "TRASHED" || item.parentId == null) {
    return null;
  }
  const parent = byId.get(item.parentId);
  return parent && lifecycleStateOf(parent) === "TRASHED" ? parent.id : null;
}

// Brings a non-active item back. A paused, parked or archived item is a whole
// item and is restored from its root. A trashed root or step brings back only
// the rows of its own batch (its trashedAt); rows trashed separately before it
// stay in Trash. A restored step rejoins its parent's state, so a step
// restored under a paused root is paused with it and resumes with it.
export function restoreItem(planner: Planner[], itemId: string): Planner[] {
  const byId = indexById(planner);
  const item = byId.get(itemId);
  if (!item) return planner;
  const state = lifecycleStateOf(item);
  if (state === "ACTIVE") return planner;
  if (state !== "TRASHED") {
    if (item.parentId != null) return planner;
    // A complete goal with every step answered belongs in the Archive, so
    // bringing one back reopens it: the goal's own completion is cleared and
    // its steps keep theirs. Otherwise it would be archived again at once.
    const reopen =
      state === "ARCHIVED" && item.archivedReason === "COMPLETED"
        ? { completedStartTime: null, completedEndTime: null }
        : {};
    return moveWholeItem(planner, itemId, [state], "ACTIVE", reopen);
  }
  if (restoreBlocker(planner, itemId) !== null) return planner;
  const parent = item.parentId == null ? undefined : byId.get(item.parentId);
  const target = parent ? lifecycleStateOf(parent) : "ACTIVE";
  const batch = item.trashedAt ?? null;
  const rootId = rootIdOf(byId, itemId);
  return stampSubtree(
    planner,
    itemId,
    (row) =>
      lifecycleStateOf(row) === "TRASHED" && (row.trashedAt ?? null) === batch,
    (row) => ({ ...withState(row, target, rootId), trashedAt: null }),
  );
}

// When a trashed row is deleted for good. Null for a row not in Trash or one
// whose stamp cannot be read, which is then never purged.
export function trashPurgeAt(row: Planner): Date | null {
  if (lifecycleStateOf(row) !== "TRASHED" || !row.trashedAt) return null;
  const trashed = Date.parse(row.trashedAt);
  if (Number.isNaN(trashed)) return null;
  return new Date(trashed + TRASH_RETENTION_DAYS * DAY_MS);
}

// One explicit postpone or "not yet" answer, counted on the item's root
// whichever of its steps was postponed.
export function postponeItem(planner: Planner[], itemId: string): Planner[] {
  const rootId = rootIdOf(indexById(planner), itemId);
  if (rootId === undefined) return planner;
  return planner.map((row) =>
    row.id === rootId
      ? { ...row, postponeCount: (row.postponeCount ?? 0) + 1 }
      : row,
  );
}

// Whether the park bar should ask about this root now.
export function isParkPromptDue(root: Planner): boolean {
  return (
    root.parentId == null &&
    isActive(root) &&
    root.parkPromptOptOut !== true &&
    (root.postponeCount ?? 0) >= PARK_PROMPT_POSTPONE_THRESHOLD
  );
}

// Whether every step under `rootId` has been answered. Completing a goal does
// not answer for its steps: a step still waiting for "done" or "drop" keeps
// the goal out of the Archive, where its question would be hidden. A trashed
// step was dropped, and a plan carries no completion question.
function everyStepAnswered(planner: Planner[], rootId: string): boolean {
  const ids = subtreeIds(planner, rootId);
  return planner.every(
    (row) =>
      !ids.has(row.id) ||
      row.id === rootId ||
      lifecycleStateOf(row) === "TRASHED" ||
      row.plannerType === "plan" ||
      plannerIsCompleted(row),
  );
}

// Called after a completion write: an active root goal that is now complete,
// with every step answered, moves to the Archive as COMPLETED. Tasks stay
// where they are, and a repeating goal is never wholesale-complete.
export function archiveOnCompletion(
  planner: Planner[],
  itemId: string,
): Planner[] {
  const byId = indexById(planner);
  const rootId = rootIdOf(byId, itemId);
  const root = rootId === undefined ? undefined : byId.get(rootId);
  if (
    !root ||
    root.plannerType !== "goal" ||
    !isActive(root) ||
    !plannerIsCompleted(root) ||
    !everyStepAnswered(planner, root.id)
  ) {
    return planner;
  }
  return archiveItem(planner, root.id, "COMPLETED");
}

// Called after an un-completion write: un-completing any step of a goal
// archived as completed, or the goal itself, returns the goal to active. A
// goal that was let go stays archived.
export function reactivateOnUncompletion(
  planner: Planner[],
  itemId: string,
): Planner[] {
  const byId = indexById(planner);
  const item = byId.get(itemId);
  const rootId = rootIdOf(byId, itemId);
  const root = rootId === undefined ? undefined : byId.get(rootId);
  if (
    !item ||
    !root ||
    plannerIsCompleted(item) ||
    lifecycleStateOf(root) !== "ARCHIVED" ||
    root.archivedReason !== "COMPLETED"
  ) {
    return planner;
  }
  return moveWholeItem(planner, root.id, ["ARCHIVED"], "ACTIVE");
}
