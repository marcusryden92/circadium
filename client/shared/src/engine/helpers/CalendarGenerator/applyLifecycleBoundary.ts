import type {
  Planner,
  PlannerDependency,
  Queue,
  SimpleEvent,
} from "../../../contracts";
import { isActive, lifecycleStateOf } from "../../../domain/plannerLifecycle";
import { bridgeInactiveEndpoints } from "../../../domain/precedence/bridgeInactive";
import { plannerIsCompleted } from "../../../domain/plannerCompletion";
import { plannerIdFromEventId } from "../../../domain/planRecurrence";
import {
  parseCompletedSegments,
  taskIsSplittable,
} from "../../../domain/taskSplitting";

// The item lifecycle at the engine's input boundary. A row that is not active
// (paused, parked, archived, trashed) never schedules, and its past
// placements do not survive in the previous calendar, so a paused item leaves
// no frozen tile behind. Queues and dependencies are rewritten so order runs
// through such rows (bridgeInactiveEndpoints) instead of breaking at them.
//
// One exception: a goal archived as COMPLETED keeps its completed work as
// past calendar history. Its rows that carry completed work pass through,
// unready, so the only thing the engine can make of them is a completed tile.
//
// Rows are stamped with their item's state, so a row-local check is enough.
// A live row under a hidden ancestor would otherwise surface on its own as an
// orphan root, so hiding follows the parent chain as well.

export interface LifecycleBoundary {
  planners: Planner[];
  queues: Queue[];
  dependencies: PlannerDependency[];
  previousCalendar: SimpleEvent[];
}

const carriesCompletedWork = (row: Planner): boolean =>
  plannerIsCompleted(row) ||
  (taskIsSplittable(row) &&
    parseCompletedSegments(row.completedSegments).length > 0);

// For each hidden row, the non-active row that hides it: itself, or its
// nearest non-active ancestor.
function hiddenBy(planner: Planner[]): Map<string, Planner> {
  const byId = new Map(planner.map((row) => [row.id, row]));
  const resolved = new Map<string, Planner | null>();
  const resolve = (row: Planner): Planner | null => {
    const known = resolved.get(row.id);
    if (known !== undefined) return known;
    const chain: Planner[] = [];
    let current: Planner | undefined = row;
    let hider: Planner | null = null;
    const seen = new Set<string>();
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      const cached = resolved.get(current.id);
      if (cached !== undefined) {
        hider = cached;
        break;
      }
      chain.push(current);
      if (!isActive(current)) {
        hider = current;
        break;
      }
      current =
        current.parentId == null ? undefined : byId.get(current.parentId);
    }
    // Every row walked shares the answer: the first non-active row on the
    // way up hides everything below it.
    for (const walked of chain) {
      resolved.set(walked.id, isActive(walked) ? hider : walked);
    }
    return resolved.get(row.id) ?? null;
  };
  const hidden = new Map<string, Planner>();
  for (const row of planner) {
    const hider = resolve(row);
    if (hider) hidden.set(row.id, hider);
  }
  return hidden;
}

function rootOf(byId: Map<string, Planner>, row: Planner): Planner {
  const seen = new Set<string>([row.id]);
  let current = row;
  while (current.parentId != null) {
    const parent = byId.get(current.parentId);
    if (!parent || seen.has(parent.id)) break;
    seen.add(parent.id);
    current = parent;
  }
  return current;
}

export function applyLifecycleBoundary(
  planner: Planner[],
  queues: Queue[],
  dependencies: PlannerDependency[],
  previousCalendar: SimpleEvent[],
): LifecycleBoundary {
  if (planner.every(isActive)) {
    return { planners: planner, queues, dependencies, previousCalendar };
  }

  const hidden = hiddenBy(planner);
  const byId = new Map(planner.map((row) => [row.id, row]));

  // The bridge reads activity row by row, so a live row under a hidden
  // ancestor is shown to it in that ancestor's state.
  const bridgeInput = planner.some(
    (row) => isActive(row) && hidden.has(row.id),
  )
    ? planner.map((row) => {
        const hider = hidden.get(row.id);
        return hider && isActive(row)
          ? { ...row, lifecycleState: lifecycleStateOf(hider) }
          : row;
      })
    : planner;
  const bridged = bridgeInactiveEndpoints(bridgeInput, queues, dependencies);

  const completedHistory = new Set<string>();
  const planners: Planner[] = [];
  for (const row of planner) {
    if (!hidden.has(row.id)) {
      planners.push(row);
      continue;
    }
    const root = rootOf(byId, row);
    if (
      lifecycleStateOf(row) === "ARCHIVED" &&
      lifecycleStateOf(root) === "ARCHIVED" &&
      root.archivedReason === "COMPLETED" &&
      row.plannerType !== "plan" &&
      carriesCompletedWork(row)
    ) {
      completedHistory.add(row.id);
      planners.push(row.isReady === false ? row : { ...row, isReady: false });
    }
  }

  // A completed tile of the kept history stays, so the re-emitted tile reuses
  // its identity and diffs as unchanged. Everything else a hidden row placed
  // goes, or the engine would freeze it as a past placement.
  const previous = previousCalendar.filter((event) => {
    const plannerId = plannerIdFromEventId(event.id);
    if (!hidden.has(plannerId)) return true;
    return (
      completedHistory.has(plannerId) && !!event.extendedProps?.completedEndTime
    );
  });

  return {
    planners,
    queues: bridged.queues,
    dependencies: bridged.dependencies,
    previousCalendar:
      previous.length === previousCalendar.length ? previousCalendar : previous,
  };
}
