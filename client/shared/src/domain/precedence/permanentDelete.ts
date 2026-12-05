import { v4 as uuidv4 } from "uuid";
import type { Planner, PlannerDependency, Queue } from "../../contracts";
import { trashPurgeAt } from "../plannerLifecycle";
import { isValidDependencyEndpoint } from "./endpoints";
import { wouldCreateCycleAddingNodeDependency } from "./findCycle";

// Deleting items for good (Delete permanently, or the Trash purge) keeps the
// order they carried: with dependencies A -> B -> C, deleting B leaves A -> C.
// Rows are removed with their whole subtrees. Then, for every dependency path
// X -> D1 -> ... -> Dn -> Y whose middle endpoints are all deleted and whose
// ends survive, X -> Y is added, unless that would be wrong or redundant:
// - X and Y are the same item, or inside the same item (sibling order
//   already orders them, and a same-item dependency is refused everywhere);
// - X -> Y already exists;
// - an end is no longer a valid dependency endpoint;
// - adding it would close a cycle in the validation graph (findCycle, with
//   detours contracted), checked against the edges already added.
// A pair is carried only through one and the same deleted endpoint at each
// step. Order that ran through a queue, or between two different deleted
// nodes of one item's step list, is not turned into a dependency: a queue's
// order can change later and a dependency cannot, so writing one would freeze
// an order the user never set. Such dependencies are dropped and listed in
// `removedDependencies`.
//
// Queue members of deleted items leave their queues (the remaining members
// close the gap), and a detour placeholder pointing at a deleted item loses
// its link. The result describes every change for the confirm dialog.

export interface RepointedDependency {
  predecessorId: string;
  successorId: string;
  // The deleted endpoints the order ran through, in path order.
  through: string[];
}

export type RepointRefusal =
  | "same-item"
  | "exists"
  | "invalid-endpoint"
  | "cycle";

export interface RefusedRepoint extends RepointedDependency {
  reason: RepointRefusal;
}

export interface PermanentDeleteResult {
  planner: Planner[];
  queues: Queue[];
  dependencies: PlannerDependency[];
  // Every row removed, the given ids' subtrees included.
  deletedIds: string[];
  repointed: RepointedDependency[];
  refused: RefusedRepoint[];
  // Dependencies that touched a deleted row and are gone.
  removedDependencies: PlannerDependency[];
  removedQueueMembers: { queueId: string; plannerId: string }[];
  // Surviving placeholders whose link to a deleted item was cleared.
  clearedDetourPlaceholderIds: string[];
}

function collectDeletedIds(planner: Planner[], ids: string[]): Set<string> {
  const children = new Map<string, string[]>();
  for (const row of planner) {
    if (row.parentId == null) continue;
    const siblings = children.get(row.parentId);
    if (siblings) siblings.push(row.id);
    else children.set(row.parentId, [row.id]);
  }
  const known = new Set(planner.map((row) => row.id));
  const deleted = new Set<string>();
  const stack = ids.filter((id) => known.has(id));
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (deleted.has(id)) continue;
    deleted.add(id);
    for (const child of children.get(id) ?? []) stack.push(child);
  }
  return deleted;
}

function rootIdOf(byId: Map<string, Planner>, id: string): string {
  const seen = new Set<string>();
  let current = byId.get(id);
  while (current && current.parentId != null && !seen.has(current.id)) {
    seen.add(current.id);
    current = byId.get(current.parentId);
  }
  return current?.id ?? id;
}

export function repointOnPermanentDelete(
  planner: Planner[],
  queues: Queue[],
  dependencies: PlannerDependency[],
  ids: string[],
  nowIso: string,
): PermanentDeleteResult {
  const deleted = collectDeletedIds(planner, ids);
  if (deleted.size === 0) {
    return {
      planner,
      queues,
      dependencies,
      deletedIds: [],
      repointed: [],
      refused: [],
      removedDependencies: [],
      removedQueueMembers: [],
      clearedDetourPlaceholderIds: [],
    };
  }

  const clearedDetourPlaceholderIds: string[] = [];
  const nextPlanner: Planner[] = [];
  for (const row of planner) {
    if (deleted.has(row.id)) continue;
    if (row.linkedItemId && deleted.has(row.linkedItemId)) {
      clearedDetourPlaceholderIds.push(row.id);
      nextPlanner.push({ ...row, linkedItemId: null });
    } else {
      nextPlanner.push(row);
    }
  }

  const removedQueueMembers: { queueId: string; plannerId: string }[] = [];
  let queuesChanged = false;
  const mappedQueues = queues.map((queue) => {
    const members = queue.members.filter((member) => {
      if (!deleted.has(member.plannerId)) return true;
      removedQueueMembers.push({ queueId: queue.id, plannerId: member.plannerId });
      return false;
    });
    if (members.length === queue.members.length) return queue;
    queuesChanged = true;
    return { ...queue, members };
  });
  const nextQueues = queuesChanged ? mappedQueues : queues;

  const touchesDeleted = (d: PlannerDependency) =>
    deleted.has(d.predecessorId) || deleted.has(d.successorId);
  const removedDependencies = dependencies.filter(touchesDeleted);
  let nextDependencies = dependencies.filter((d) => !touchesDeleted(d));

  // Successors of each deleted endpoint, over the original dependencies.
  const successorsOf = new Map<string, string[]>();
  for (const d of removedDependencies) {
    if (!deleted.has(d.predecessorId)) continue;
    const list = successorsOf.get(d.predecessorId);
    if (list) list.push(d.successorId);
    else successorsOf.set(d.predecessorId, [d.successorId]);
  }

  // Surviving ends reachable from a deleted endpoint through deleted
  // endpoints only, each with the first path found.
  const reachThrough = (startId: string): Map<string, string[]> => {
    const reached = new Map<string, string[]>();
    const visited = new Set<string>();
    const walk = (id: string, path: string[]) => {
      if (visited.has(id)) return;
      visited.add(id);
      const through = [...path, id];
      for (const next of successorsOf.get(id) ?? []) {
        if (deleted.has(next)) walk(next, through);
        else if (!reached.has(next)) reached.set(next, through);
      }
    };
    walk(startId, []);
    return reached;
  };

  const candidates: RepointedDependency[] = [];
  const seenPairs = new Set<string>();
  for (const d of removedDependencies) {
    if (deleted.has(d.predecessorId) || !deleted.has(d.successorId)) continue;
    for (const [successorId, through] of reachThrough(d.successorId)) {
      const key = `${d.predecessorId}\u0000${successorId}`;
      if (seenPairs.has(key)) continue;
      seenPairs.add(key);
      candidates.push({ predecessorId: d.predecessorId, successorId, through });
    }
  }

  const byId = new Map(nextPlanner.map((row) => [row.id, row]));
  const repointed: RepointedDependency[] = [];
  const refused: RefusedRepoint[] = [];
  for (const candidate of candidates) {
    const { predecessorId, successorId } = candidate;
    let reason: RepointRefusal | null = null;
    if (
      predecessorId === successorId ||
      rootIdOf(byId, predecessorId) === rootIdOf(byId, successorId)
    ) {
      reason = "same-item";
    } else if (
      nextDependencies.some(
        (d) => d.predecessorId === predecessorId && d.successorId === successorId,
      )
    ) {
      reason = "exists";
    } else if (
      !isValidDependencyEndpoint(byId, predecessorId) ||
      !isValidDependencyEndpoint(byId, successorId)
    ) {
      reason = "invalid-endpoint";
    } else {
      const cycle = wouldCreateCycleAddingNodeDependency(
        nextPlanner,
        nextQueues,
        nextDependencies,
        predecessorId,
        successorId,
      );
      if (cycle === "same-root") reason = "same-item";
      else if (cycle !== null) reason = "cycle";
    }
    if (reason !== null) {
      refused.push({ ...candidate, reason });
      continue;
    }
    nextDependencies = [
      ...nextDependencies,
      {
        id: uuidv4(),
        predecessorId,
        successorId,
        userId: byId.get(predecessorId)!.userId,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ];
    repointed.push(candidate);
  }

  return {
    planner: nextPlanner,
    queues: nextQueues,
    dependencies: removedDependencies.length === 0 ? dependencies : nextDependencies,
    deletedIds: [...deleted],
    repointed,
    refused,
    removedDependencies,
    removedQueueMembers,
    clearedDetourPlaceholderIds,
  };
}

// Deletes for good every trashed row whose retention has run out, with the
// same repointing as Delete permanently. Nothing changes, and the arrays come
// back as they were, when nothing has expired.
export function purgeExpiredTrash(
  planner: Planner[],
  queues: Queue[],
  dependencies: PlannerDependency[],
  now: Date,
): PermanentDeleteResult {
  const expired = planner
    .filter((row) => {
      const purgeAt = trashPurgeAt(row);
      return purgeAt !== null && purgeAt.getTime() <= now.getTime();
    })
    .map((row) => row.id);
  return repointOnPermanentDelete(
    planner,
    queues,
    dependencies,
    expired,
    now.toISOString(),
  );
}
