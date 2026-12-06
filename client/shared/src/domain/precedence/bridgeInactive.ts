import type { Planner, PlannerDependency, Queue } from "../../contracts";
import { isActive } from "../plannerLifecycle";
import { plannerIsCompleted } from "../plannerCompletion";
import { compareBySortOrder } from "../queue-handlers/sortOrderKeys";
import {
  getRootParentId,
  getSortedTreeBottomLayer,
} from "../goalPageHandlers";
import {
  isValidDependencyEndpoint,
  isValidPrecedenceEndpoint,
} from "./endpoints";

// Ordering routes silently through items that are not active: with A then B
// then C and B paused, C is ordered after A. This rewrites the queues and
// dependencies the engine's GATED builder reads so that every non-active
// endpoint is contracted out and the order it carried survives between the
// active items around it. It feeds the gated input only. The validation graph
// (validationEdges.ts) keeps seeing non-active rows in full, so resuming an
// item can never bring back a latent cycle, and the two builders stay
// separate.
//
// The contraction follows the gated builder's own reading of the input: queue
// order joins consecutive members that flow (a valid endpoint, not completed,
// not an unready goal), and a dependency joins two valid endpoints unless its
// predecessor is completed, plus the step order inside a whole non-active
// item (addInternalOrder). Non-active rows are treated as ordinary nodes of
// that graph, then removed:
// - a non-active queue member leaves its queue, so its neighbours become
//   consecutive and the queue closes the gap itself;
// - a dependency touching a non-active endpoint is dropped, and for every
//   path P -> (non-active nodes) -> S between active P and S, through any mix
//   of queue order and dependencies, P -> S is added as a bridged dependency,
//   unless the bridged queues or the remaining dependencies already order P
//   directly before S.
// A bridged pair inside one item is skipped: sibling order already orders
// it, and the engine never sees a same-goal dependency otherwise.

export interface BridgedDependency {
  dependencyId: string;
  predecessorId: string;
  successorId: string;
  // The non-active items the order was carried through, in path order.
  through: string[];
}

export interface BridgedPrecedence {
  queues: Queue[];
  dependencies: PlannerDependency[];
  // The dependencies added by the bridge, for telling them apart from the
  // user's own in engine messages.
  bridged: BridgedDependency[];
}

export const bridgedDependencyId = (
  predecessorId: string,
  successorId: string,
): string => `bridge:${predecessorId}->${successorId}`;

export { detourSplicesTarget } from "./detourSplice";

// Order can enter a non-active item at one node and leave it at another: with
// A -> G and G's second step -> C, C follows A while G is active, because the
// step runs after G's first leaf. Within a whole item that is not active, a
// node the graph touches is therefore joined to every other such node of the
// same item that has unfinished work at or after its own first unfinished
// leaf, in the item's step order. Completed leaves carry no order, as in the
// engine's chain. A step trashed out of an active item gets no such edges:
// only the whole item is set aside, not its place among its siblings.
function addInternalOrder(
  planner: Planner[],
  successors: Map<string, string[]>,
  inactive: (id: string) => boolean,
  addEdge: (fromId: string, toId: string) => void,
): void {
  const byRoot = new Map<string, Set<string>>();
  const consider = (id: string) => {
    if (!inactive(id)) return;
    const rootId = getRootParentId(planner, id);
    if (rootId === undefined || !inactive(rootId)) return;
    const nodes = byRoot.get(rootId);
    if (nodes) nodes.add(id);
    else byRoot.set(rootId, new Set([id]));
  };
  for (const [fromId, toIds] of successors) {
    consider(fromId);
    for (const toId of toIds) consider(toId);
  }

  for (const [rootId, nodes] of byRoot) {
    if (nodes.size < 2) continue;
    const position = new Map<string, number>();
    getSortedTreeBottomLayer(planner, rootId)
      .filter((leaf) => !plannerIsCompleted(leaf))
      .forEach((leaf, i) => position.set(leaf.id, i));
    const span = new Map<string, { first: number; last: number }>();
    for (const id of nodes) {
      const at = getSortedTreeBottomLayer(planner, id)
        .map((leaf) => position.get(leaf.id))
        .filter((i): i is number => i !== undefined);
      if (at.length > 0) {
        span.set(id, { first: Math.min(...at), last: Math.max(...at) });
      }
    }
    for (const [fromId, from] of span) {
      for (const [toId, to] of span) {
        if (fromId !== toId && from.first <= to.last) addEdge(fromId, toId);
      }
    }
  }
}

const isUnreadyGoal = (row: Planner): boolean =>
  row.plannerType === "goal" && row.isReady !== true;

const flowsInQueue = (row: Planner | undefined): row is Planner =>
  isValidPrecedenceEndpoint(row) && !plannerIsCompleted(row) && !isUnreadyGoal(row);

export function bridgeInactiveEndpoints(
  planner: Planner[],
  queues: Queue[],
  dependencies: PlannerDependency[],
): BridgedPrecedence {
  const byId = new Map(planner.map((row) => [row.id, row]));
  const inactive = (id: string): boolean => {
    const row = byId.get(id);
    return row !== undefined && !isActive(row);
  };
  if (!planner.some((row) => !isActive(row))) {
    return { queues, dependencies, bridged: [] };
  }

  // The gated graph over the full input, non-active rows included.
  const successors = new Map<string, string[]>();
  const addEdge = (fromId: string, toId: string) => {
    const list = successors.get(fromId);
    if (list) list.push(toId);
    else successors.set(fromId, [toId]);
  };
  // Pairs the bridged input already orders directly.
  const direct = new Set<string>();
  const pairKey = (fromId: string, toId: string) => `${fromId}\u0000${toId}`;

  for (const queue of queues) {
    const flowing = [...queue.members]
      .sort(compareBySortOrder)
      .map((member) => byId.get(member.plannerId))
      .filter(flowsInQueue);
    for (let i = 1; i < flowing.length; i++) {
      addEdge(flowing[i - 1].id, flowing[i].id);
    }
    const remaining = flowing.filter((row) => isActive(row));
    for (let i = 1; i < remaining.length; i++) {
      direct.add(pairKey(remaining[i - 1].id, remaining[i].id));
    }
  }
  for (const dependency of dependencies) {
    if (
      !isValidDependencyEndpoint(byId, dependency.predecessorId) ||
      !isValidDependencyEndpoint(byId, dependency.successorId)
    ) {
      continue;
    }
    if (plannerIsCompleted(byId.get(dependency.predecessorId)!)) continue;
    addEdge(dependency.predecessorId, dependency.successorId);
  }
  addInternalOrder(planner, successors, inactive, addEdge);

  const keptDependencies = dependencies.filter(
    (d) => !inactive(d.predecessorId) && !inactive(d.successorId),
  );
  for (const dependency of keptDependencies) {
    direct.add(pairKey(dependency.predecessorId, dependency.successorId));
  }

  // Active successors reachable from `startId` through non-active nodes
  // only, each with the first path found.
  const reachThrough = (startId: string): Map<string, string[]> => {
    const reached = new Map<string, string[]>();
    const visited = new Set<string>();
    const walk = (id: string, path: string[]) => {
      if (visited.has(id)) return;
      visited.add(id);
      const through = [...path, id];
      for (const next of successors.get(id) ?? []) {
        if (inactive(next)) walk(next, through);
        else if (!reached.has(next)) reached.set(next, through);
      }
    };
    walk(startId, []);
    return reached;
  };

  const bridged: BridgedDependency[] = [];
  const added = new Set<string>();
  const rootOf = (id: string) => getRootParentId(planner, id) ?? id;
  const sources = [...successors.keys()]
    .filter((id) => !inactive(id))
    .sort();
  for (const predecessorId of sources) {
    for (const next of successors.get(predecessorId) ?? []) {
      if (!inactive(next)) continue;
      for (const [successorId, through] of reachThrough(next)) {
        const key = pairKey(predecessorId, successorId);
        if (
          predecessorId === successorId ||
          direct.has(key) ||
          added.has(key) ||
          rootOf(predecessorId) === rootOf(successorId)
        ) {
          continue;
        }
        added.add(key);
        bridged.push({
          dependencyId: bridgedDependencyId(predecessorId, successorId),
          predecessorId,
          successorId,
          through,
        });
      }
    }
  }

  let queuesChanged = false;
  const nextQueues = queues.map((queue) => {
    const members = queue.members.filter((m) => !inactive(m.plannerId));
    if (members.length === queue.members.length) return queue;
    queuesChanged = true;
    return { ...queue, members };
  });

  const bridgedRows: PlannerDependency[] = bridged.map((b) => {
    const predecessor = byId.get(b.predecessorId)!;
    return {
      id: b.dependencyId,
      predecessorId: b.predecessorId,
      successorId: b.successorId,
      userId: predecessor.userId,
      createdAt: predecessor.createdAt,
      updatedAt: predecessor.createdAt,
    };
  });
  const dependenciesChanged =
    keptDependencies.length !== dependencies.length || bridgedRows.length > 0;

  return {
    queues: queuesChanged ? nextQueues : queues,
    dependencies: dependenciesChanged
      ? [...keptDependencies, ...bridgedRows]
      : dependencies,
    bridged,
  };
}
