import type {
  HabitItem,
  Planner,
  PlannerDependency,
  Queue,
} from "../contracts";
import { isActive } from "../domain/plannerLifecycle";

// The assistant works on the active items only. Its working precedence and
// habit states are pruned against the forest it sees, and a save reads a
// reference that sits in canonical but not in working as a removal. So the
// canonical states it starts from leave out every reference to a hidden
// item: the save then treats those references as edits made elsewhere and
// keeps them.

export function hiddenPlannerIds(planner: Planner[]): Set<string> {
  return new Set(planner.filter((row) => !isActive(row)).map((row) => row.id));
}

export function withoutHiddenPrecedence(
  queues: Queue[],
  dependencies: PlannerDependency[],
  hidden: ReadonlySet<string>,
): { queues: Queue[]; dependencies: PlannerDependency[] } {
  if (hidden.size === 0) return { queues, dependencies };
  return {
    queues: queues.map((queue) =>
      queue.members.some((m) => hidden.has(m.plannerId))
        ? {
            ...queue,
            members: queue.members.filter((m) => !hidden.has(m.plannerId)),
          }
        : queue,
    ),
    dependencies: dependencies.filter(
      (d) => !hidden.has(d.predecessorId) && !hidden.has(d.successorId),
    ),
  };
}

export function withoutHiddenHabitItems(
  items: HabitItem[],
  hidden: ReadonlySet<string>,
): HabitItem[] {
  if (hidden.size === 0) return items;
  return items.filter((item) => !hidden.has(item.plannerId));
}
