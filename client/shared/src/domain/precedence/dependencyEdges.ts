import { v4 as uuidv4 } from "uuid";
import type { Planner, PlannerDependency } from "../../contracts";

// Adds a predecessor -> successor edge unless that exact pair already exists.
// Cycle and same-goal checks are the caller's job: they differ per surface.
export function appendDependencyEdge(
  prev: PlannerDependency[],
  predecessorId: string,
  successorId: string,
  userId: string,
  nowIso: string,
): PlannerDependency[] {
  if (
    prev.some(
      (d) => d.predecessorId === predecessorId && d.successorId === successorId,
    )
  ) {
    return prev;
  }
  return [
    ...prev,
    {
      id: uuidv4(),
      predecessorId,
      successorId,
      userId,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export function removeDependencyEdge(
  prev: PlannerDependency[],
  edgeId: string,
): PlannerDependency[] {
  return prev.filter((d) => d.id !== edgeId);
}

// Title of the edge's predecessor, the name the removal history entry uses.
export function dependencyEdgeLabel(
  edgeId: string,
  dependencies: PlannerDependency[],
  planner: Planner[],
): string | undefined {
  const predecessorId = dependencies.find((d) => d.id === edgeId)?.predecessorId;
  return planner.find((p) => p.id === predecessorId)?.title;
}
