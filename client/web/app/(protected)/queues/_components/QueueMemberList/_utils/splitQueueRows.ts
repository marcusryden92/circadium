import type { Category, Planner, Queue } from "@/types/prisma";
import {
  plannerCompletedEnd,
  plannerIsCompleted,
} from "@circadium/shared/domain/plannerCompletion";
import { sortQueueMembers } from "@circadium/shared/domain/queue-handlers/mutateQueueMembers";

export type QueueRowSplit = {
  // Full member order, completed included: drop-index math addresses it
  // because completed members are hidden but still transparent chain links.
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

  const activeRows = rows.filter((p) => !plannerIsCompleted(p));
  const completedRows = rows
    .filter((p) => plannerIsCompleted(p))
    .sort((a, b) =>
      (plannerCompletedEnd(a) ?? a.updatedAt).localeCompare(
        plannerCompletedEnd(b) ?? b.updatedAt,
      ),
    );
  return { rows, activeRows, completedRows };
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
