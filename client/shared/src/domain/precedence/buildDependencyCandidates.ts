import type { Planner, PlannerDependency, Queue } from "../../contracts";
import { plannerIsCompleted } from "../plannerCompletion";
import { isActive } from "../plannerLifecycle";
import { getRootParentId } from "../goalPageHandlers";
import { isValidDependencyEndpoint } from "./endpoints";
import {
  collectValidationEdges,
  contractPrecedenceEdges,
  detourComponentMap,
  subtreeBoundaryLeaves,
} from "./validationEdges";

export type DependencyBlockedReason = "same-goal" | "loop";

export type DependencyCandidate = {
  planner: Planner;
  // "Goal > Sub > Item" for interior nodes; empty for roots.
  crumbs: string;
  blockedReason: DependencyBlockedReason | null;
};

export type BuildDependencyCandidatesArgs = {
  planner: Planner[];
  queues: Queue[];
  dependencies: PlannerDependency[];
  // The successor: picking a candidate makes it this item's prerequisite.
  anchorId: string;
  // Ids already linked to the anchor in either direction (hidden).
  linkedIds: ReadonlySet<string>;
};

// `planner` is every row: a loop through a hidden item still blocks, while
// only active items are offered.
//
// One reverse-reachability set instead of a cycle check per option: adding
// cand -> anchor closes a loop iff the anchor's expanded node already reaches
// cand's expanded node over the contracted graph.
export function buildDependencyCandidates({
  planner,
  queues,
  dependencies,
  anchorId,
  linkedIds,
}: BuildDependencyCandidatesArgs): DependencyCandidate[] {
  const byId = new Map(planner.map((p) => [p.id, p]));
  const anchorRoot = getRootParentId(planner, anchorId) ?? anchorId;

  const repr = detourComponentMap(planner);
  const contracted = (id: string) => repr.get(id) ?? id;
  const edges = contractPrecedenceEdges(
    collectValidationEdges(queues, dependencies, planner),
    repr,
  );
  const adjacency = new Map<string, string[]>();
  for (const edge of edges) {
    const list = adjacency.get(edge.fromId);
    if (list) list.push(edge.toId);
    else adjacency.set(edge.fromId, [edge.toId]);
  }
  const startNode = contracted(
    subtreeBoundaryLeaves(planner, anchorId).firstLeafId,
  );
  const reachable = new Set<string>([startNode]);
  const stack = [startNode];
  while (stack.length > 0) {
    const node = stack.pop()!;
    for (const next of adjacency.get(node) ?? []) {
      if (reachable.has(next)) continue;
      reachable.add(next);
      stack.push(next);
    }
  }

  const crumbsFor = (p: Planner): string => {
    if (!p.parentId) return "";
    const parts: string[] = [];
    const seen = new Set<string>([p.id]);
    let current = byId.get(p.parentId);
    while (current) {
      parts.unshift(current.title || "Untitled");
      if (!current.parentId || seen.has(current.parentId)) break;
      seen.add(current.parentId);
      current = byId.get(current.parentId);
    }
    return parts.join(" \u203A ");
  };

  return planner
    .filter(
      (p) =>
        isActive(p) &&
        p.id !== anchorId &&
        !linkedIds.has(p.id) &&
        !plannerIsCompleted(p) &&
        isValidDependencyEndpoint(byId, p.id),
    )
    .map((p): DependencyCandidate => {
      const sameGoal = (getRootParentId(planner, p.id) ?? p.id) === anchorRoot;
      const loop =
        !sameGoal &&
        reachable.has(
          contracted(subtreeBoundaryLeaves(planner, p.id).lastLeafId),
        );
      return {
        planner: p,
        crumbs: crumbsFor(p),
        blockedReason: sameGoal ? "same-goal" : loop ? "loop" : null,
      };
    })
    .sort(
      (a, b) =>
        (a.blockedReason ? 1 : 0) - (b.blockedReason ? 1 : 0) ||
        (a.planner.title || "").localeCompare(b.planner.title || ""),
    );
}
