import type { Category, Planner, Queue } from "@/types/prisma";
import {
  plannerCompletedEnd,
  plannerIsCompleted,
} from "@circadium/shared/domain/plannerCompletion";
import { isActive } from "@circadium/shared/domain/plannerLifecycle";
import { sortQueueMembers } from "@circadium/shared/domain/queue-handlers/mutateQueueMembers";

export type QueueRowSplit = {
  // Full member order, completed and non-active included: drop-index math
  // addresses it because those members are hidden but still hold their
  // place in the queue.
  rows: Planner[];
  activeRows: Planner[];
  // Oldest first, newest last.
  completedRows: Planner[];
};

export function splitQueueRows(
  queue: Queue,
  plannerById: Map<string, Planner>,
): QueueRowSplit {
  const rows = sortQueueMembers(queue.members)
    .map((m) => plannerById.get(m.plannerId))
    .filter((p): p is Planner => !!p);

  const shown = rows.filter(isActive);
  const activeRows = shown.filter((p) => !plannerIsCompleted(p));
  const completedRows = shown
    .filter((p) => plannerIsCompleted(p))
    .sort((a, b) =>
      (plannerCompletedEnd(a) ?? a.updatedAt).localeCompare(
        plannerCompletedEnd(b) ?? b.updatedAt,
      ),
    );
  return { rows, activeRows, completedRows };
}

// The members the queue's list shows, in progress and completed, by queue
// id: the counts on the queues page match what the list holds, while a
// hidden member keeps its place in the order.
export function countVisibleMembers(
  queues: Queue[],
  plannerById: Map<string, Planner>,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const queue of queues) {
    let count = 0;
    for (const member of queue.members) {
      const item = plannerById.get(member.plannerId);
      if (item && isActive(item)) count += 1;
    }
    counts.set(queue.id, count);
  }
  return counts;
}

export function resolveMemberCategory(
  item: Planner,
  categoryById: Map<string, Category>,
  queueCategory: Category | undefined,
): { category: Category | undefined; isInherited: boolean } {
  const own = item.categoryId ? categoryById.get(item.categoryId) : undefined;
  return {
    category: own ?? queueCategory,
    isInherited: !own && !!queueCategory,
  };
}
