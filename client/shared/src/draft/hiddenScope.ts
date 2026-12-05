import type {
  HabitItem,
  Planner,
  PlannerDependency,
  Queue,
  QueueMember,
} from "../contracts";
import { isActive } from "../domain/plannerLifecycle";
import type { DraftHabitsState } from "./draftHabits";
import type { DraftPrecedenceState } from "./draftPrecedence";
import { sortQueueMembers } from "../domain/queue-handlers/mutateQueueMembers";
import { SORT_ORDER_STEP } from "../domain/queue-handlers/sortOrderKeys";
import { findCycleInGraph } from "../domain/precedence/findCycle";
import {
  collectValidationEdges,
  contractPrecedenceEdges,
  detourComponentMap,
} from "../domain/precedence/validationEdges";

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

// The same for a canonical draft state the assistant already holds. A save
// that sends items to Trash leaves the references to them out this way: the
// working states dropped them when the assistant deleted the items, and Trash
// keeps an item's queue slot, dependencies and habit links for its Restore.
export function withoutDraftPrecedenceRefs(
  state: DraftPrecedenceState,
  ids: ReadonlySet<string>,
): DraftPrecedenceState {
  if (ids.size === 0) return state;
  return {
    queues: state.queues.map((queue) =>
      queue.memberPlannerIds.some((id) => ids.has(id))
        ? {
            ...queue,
            memberPlannerIds: queue.memberPlannerIds.filter(
              (id) => !ids.has(id),
            ),
          }
        : queue,
    ),
    dependencies: state.dependencies.filter(
      (d) => !ids.has(d.predecessorId) && !ids.has(d.successorId),
    ),
  };
}

export function withoutDraftHabitRefs(
  state: DraftHabitsState,
  ids: ReadonlySet<string>,
): DraftHabitsState {
  if (ids.size === 0) return state;
  return {
    buckets: state.buckets,
    habits: state.habits.map((habit) =>
      habit.itemPlannerIds.some((id) => ids.has(id))
        ? {
            ...habit,
            itemPlannerIds: habit.itemPlannerIds.filter((id) => !ids.has(id)),
          }
        : habit,
    ),
  };
}

// The save keeps a hidden member of a queue the assistant edited, but as an
// edit made elsewhere it lands at the end. Put it back right after the member
// it followed before, so resuming the item finds its old place. The appended
// order stays when the restored one would close a loop.
export function restoreHiddenQueueSlots(
  before: Queue[],
  after: Queue[],
  dependencies: PlannerDependency[],
  planner: Planner[],
  hidden: ReadonlySet<string>,
  now: string,
): Queue[] {
  if (hidden.size === 0) return after;
  const beforeById = new Map(before.map((queue) => [queue.id, queue]));
  let changed = false;
  const restored = after.map((queue) => {
    const previous = beforeById.get(queue.id);
    if (!previous) return queue;
    const previousOrder = sortQueueMembers(previous.members).map(
      (m) => m.plannerId,
    );
    if (!previousOrder.some((id) => hidden.has(id))) return queue;
    const current = sortQueueMembers(queue.members);
    const hiddenMembers = new Map(
      current
        .filter((m) => hidden.has(m.plannerId))
        .map((m) => [m.plannerId, m]),
    );
    const order: QueueMember[] = current.filter(
      (m) => !hidden.has(m.plannerId),
    );
    previousOrder.forEach((plannerId, index) => {
      const member = hiddenMembers.get(plannerId);
      if (!member) return;
      let at = 0;
      for (let j = index - 1; j >= 0; j--) {
        const found = order.findIndex((m) => m.plannerId === previousOrder[j]);
        if (found !== -1) {
          at = found + 1;
          break;
        }
      }
      order.splice(at, 0, member);
      hiddenMembers.delete(plannerId);
    });
    order.push(...hiddenMembers.values());
    if (order.every((m, i) => m === current[i])) return queue;
    changed = true;
    return {
      ...queue,
      members: order.map((member, i) => {
        const sortOrder = (i + 1) * SORT_ORDER_STEP;
        return member.sortOrder === sortOrder
          ? member
          : { ...member, sortOrder, updatedAt: now };
      }),
    };
  });
  if (!changed) return after;
  const loop = findCycleInGraph(
    contractPrecedenceEdges(
      collectValidationEdges(restored, dependencies, planner),
      detourComponentMap(planner),
    ),
  );
  return loop ? after : restored;
}
