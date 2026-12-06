import type { Planner } from "../../contracts";
import { PlannerType } from "../../contracts";
import { plannerCompletedEnd } from "../plannerCompletion";
import { lifecycleStateOf } from "../plannerLifecycle";
import { parseCompletedSegments } from "../taskSplitting";

// Toggling completion for a leaf subtask is a two-step process: flip the
// leaf's own completedStartTime/completedEndTime, then walk up the parent
// chain re-deriving each ancestor's completion from its immediate live
// children. All-complete children -> parent is complete (end = max child end,
// start = min child start). Anything not complete -> parent is cleared.

export function toggleSubtaskCompletion(
  planner: Planner[],
  taskId: string,
): Planner[] {
  const task = planner.find((p) => p.id === taskId);
  if (!task || task.plannerType === PlannerType.plan) return planner;

  const willComplete = !task.completedEndTime;
  const now = new Date();

  const next = planner.map((p) => {
    if (p.id !== taskId) return p;
    if (!willComplete) {
      return {
        ...p,
        completedStartTime: null,
        completedEndTime: null,
        updatedAt: now.toISOString(),
      };
    }
    const end = now;
    const start = new Date(end.getTime() - (p.duration ?? 0) * 60_000);
    return {
      ...p,
      completedStartTime: start.toISOString(),
      completedEndTime: end.toISOString(),
      updatedAt: now.toISOString(),
    };
  });

  return recomputeAncestorCompletion(next, task.parentId);
}

export function setSubtaskCompletedAt(
  planner: Planner[],
  taskId: string,
  endIso: string | null,
): Planner[] {
  const task = planner.find((p) => p.id === taskId);
  if (!task || task.plannerType === PlannerType.plan) return planner;

  const now = new Date();
  const next = planner.map((p) => {
    if (p.id !== taskId) return p;
    if (!endIso) {
      return {
        ...p,
        completedStartTime: null,
        completedEndTime: null,
        updatedAt: now.toISOString(),
      };
    }
    const end = new Date(endIso);
    const start = new Date(end.getTime() - (p.duration ?? 0) * 60_000);
    return {
      ...p,
      completedStartTime: start.toISOString(),
      completedEndTime: end.toISOString(),
      updatedAt: now.toISOString(),
    };
  });

  return recomputeAncestorCompletion(next, task.parentId);
}

// Re-time an already-completed leaf by dragging/resizing its calendar tile:
// write the dragged window verbatim (unlike setSubtaskCompletedAt, which
// derives the start from duration), then re-derive ancestor completion.
export function setCompletedWindow(
  planner: Planner[],
  taskId: string,
  startIso: string,
  endIso: string,
): Planner[] {
  const task = planner.find((p) => p.id === taskId);
  if (!task || task.plannerType === PlannerType.plan) return planner;

  const now = new Date();
  const next = planner.map((p) =>
    p.id === taskId
      ? {
          ...p,
          completedStartTime: startIso,
          completedEndTime: endIso,
          updatedAt: now.toISOString(),
        }
      : p,
  );

  return recomputeAncestorCompletion(next, task.parentId);
}

// Walks up from `startParentId`, re-deriving each ancestor's completion from
// its live children: a trashed child was dropped and has no say. An ancestor
// left without a live child keeps whatever completion it has. An ancestor
// already carrying its derived window is left as it is, so a recompute that
// changes nothing returns the same array.
export function recomputeAncestorCompletion(
  planner: Planner[],
  startParentId: string | null,
): Planner[] {
  let next = planner;
  let currentId: string | null = startParentId;
  const visited = new Set<string>();
  const now = new Date();

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const parent = next.find((p) => p.id === currentId);
    if (!parent) break;

    const children = next.filter(
      (p) => p.parentId === currentId && lifecycleStateOf(p) !== "TRASHED",
    );
    if (children.length === 0) {
      currentId = parent.parentId;
      continue;
    }

    const ends = children.map((c) => plannerCompletedEnd(c));

    if (ends.every((end) => !!end)) {
      const maxEnd = Math.max(
        ...ends.map((end) => new Date(end as string).getTime()),
      );
      const minStart = Math.min(
        ...children.map((c, i) =>
          new Date(completedStartOf(c) ?? (ends[i] as string)).getTime(),
        ),
      );
      if (
        timeOf(parent.completedStartTime) !== minStart ||
        timeOf(parent.completedEndTime) !== maxEnd
      ) {
        next = next.map((p) =>
          p.id === parent.id
            ? {
                ...p,
                completedStartTime: new Date(minStart).toISOString(),
                completedEndTime: new Date(maxEnd).toISOString(),
                updatedAt: now.toISOString(),
              }
            : p,
        );
      }
    } else if (parent.completedEndTime) {
      next = next.map((p) =>
        p.id === parent.id
          ? {
              ...p,
              completedStartTime: null,
              completedEndTime: null,
              updatedAt: now.toISOString(),
            }
          : p,
      );
    }

    currentId = parent.parentId;
  }

  return next;
}

const timeOf = (iso: string | null | undefined): number | null =>
  iso ? new Date(iso).getTime() : null;

// A split task finished through its chunks carries no completion window of
// its own; its work began with the earliest chunk.
function completedStartOf(row: Planner): string | null {
  if (row.completedStartTime) return row.completedStartTime;
  const segments = parseCompletedSegments(row.completedSegments);
  if (segments.length === 0) return null;
  return segments.reduce(
    (earliest, s) =>
      new Date(s.start).getTime() < new Date(earliest).getTime()
        ? s.start
        : earliest,
    segments[0].start,
  );
}
