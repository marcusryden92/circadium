import type { Planner } from "../contracts";

// A goal's "gap between steps": the minimum break the scheduler holds between
// consecutive direct children of that goal. It applies only at the goal's own
// child boundaries — a nested goal sets its own, nothing is inherited — and it
// composes with a split child's own chunk spacing (that one holds between the
// child's chunks, this one between the child and its siblings).

export function normalizeChildGapMinutes(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : null;
}

// The gap between two leaves that follow each other in a scheduled sequence,
// given each leaf's walk path (node ids from the walk entry down to the leaf;
// see getScheduledLeafSequence). The deepest node both paths share is the one
// whose children the step crosses between, so its own gap is the one that
// applies. A detour placeholder sits on the path of every spliced leaf, which
// makes a step into or out of a splice read the gap of the node holding the
// placeholder, exactly like a step between two ordinary children.
export function boundaryGapMinutes(
  fromPath: readonly string[],
  toPath: readonly string[],
  plannersById: ReadonlyMap<string, Planner>,
): number {
  let shared = 0;
  while (
    shared < fromPath.length &&
    shared < toPath.length &&
    fromPath[shared] === toPath[shared]
  ) {
    shared++;
  }
  if (shared === 0) return 0;
  const crossed = plannersById.get(fromPath[shared - 1]);
  return normalizeChildGapMinutes(crossed?.childGapMinutes) ?? 0;
}
