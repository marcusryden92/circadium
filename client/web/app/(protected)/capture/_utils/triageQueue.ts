import { isUnprocessed } from "@circadium/shared/domain/plannerStatus";
import type { Planner } from "@/types/prisma";

// The untriaged jots, oldest first.
export function buildTriageQueue(planner: Planner[]): Planner[] {
  return planner
    .filter(isUnprocessed)
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
}
