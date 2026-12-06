import type { Planner } from "@/types/prisma";
import {
  isRecurrenceOccurrenceId,
  occurrenceKeyFromEventId,
  plannerHasFlexibleRecurrence,
} from "@circadium/shared/domain/planRecurrence";
import type { UncompletedItem } from "./types";

export type DropDecision =
  | { kind: "trash"; itemId: string }
  | { kind: "skipOccurrence"; rootId: string; occurrenceKey: string };

// What Drop means for an uncompleted row. One period of a repeating task or
// goal is skipped, which is what the calendar's "delete just this occurrence"
// does, because trashing the row would take the whole repeating item with it.
// Anything else, a split chunk included, sends its item to Trash.
export function decideDrop(
  item: Pick<UncompletedItem, "plannerId" | "eventId">,
  planners: Planner[],
): DropDecision {
  const trash: DropDecision = { kind: "trash", itemId: item.plannerId };
  const key = occurrenceKeyFromEventId(item.eventId);
  if (!isRecurrenceOccurrenceId(item.eventId) || key === null) return trash;

  // The repeat rule lives on the root; a recurring goal's leaf occurrences
  // carry their own row id, so walk up to the row that holds the rule.
  const byId = new Map(planners.map((row) => [row.id, row]));
  const seen = new Set<string>();
  let current = byId.get(item.plannerId);
  while (current && !seen.has(current.id)) {
    if (plannerHasFlexibleRecurrence(current)) {
      return { kind: "skipOccurrence", rootId: current.id, occurrenceKey: key };
    }
    seen.add(current.id);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return trash;
}
