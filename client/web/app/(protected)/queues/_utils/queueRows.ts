import type { Planner, Queue } from "@/types/prisma";
import { nextDenseSortOrder } from "@circadium/shared/domain/categoryTree";
import { clamp } from "@/utils/clamp";

export const NEW_QUEUE_TITLE = "New queue";

export function plannerTitle(
  planner: Planner[],
  plannerId: string,
): string | undefined {
  return planner.find((p) => p.id === plannerId)?.title;
}

export function buildNewQueueRow(args: {
  id: string;
  userId: string;
  queues: Queue[];
  now: string;
}): Queue {
  return {
    id: args.id,
    title: NEW_QUEUE_TITLE,
    sortOrder: nextDenseSortOrder(args.queues),
    color: null,
    categoryId: null,
    userId: args.userId,
    members: [],
    createdAt: args.now,
    updatedAt: args.now,
  };
}

// The rail order after moving one queue; `toIndex` addresses the order with
// the moved queue removed, clamped into range. Null when the id is unknown.
export function reorderedQueues(
  orderedQueues: Queue[],
  queueId: string,
  toIndex: number,
): Queue[] | null {
  const moved = orderedQueues.find((q) => q.id === queueId);
  if (!moved) return null;
  const without = orderedQueues.filter((q) => q.id !== queueId);
  without.splice(clamp(toIndex, 0, without.length), 0, moved);
  return without;
}

// Dense whole-number keys, matching the categories rail; rows already at
// their index keep their identity so the diff touches only moved rows.
export function renumberQueuesDense(prev: Queue[], ordered: Queue[]): Queue[] {
  return prev.map((q) => {
    const index = ordered.findIndex((w) => w.id === q.id);
    if (index === -1 || q.sortOrder === index) return q;
    return { ...q, sortOrder: index };
  });
}

export function selectionAfterDelete(
  orderedQueues: Queue[],
  deletedId: string,
): string | null {
  return orderedQueues.filter((q) => q.id !== deletedId)[0]?.id ?? null;
}
