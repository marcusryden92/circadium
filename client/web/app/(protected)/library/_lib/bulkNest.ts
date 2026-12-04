import {
  buildDemoteLossManifest,
  demoteRootIntoGoal,
} from "@circadium/shared/domain/goal-handlers/demoteRootIntoGoal";
import type { Planner, PlannerDependency, Queue } from "@/types/prisma";

export type NestManifest = {
  queueLeavers: number;
  queueTitles: string[];
  inboundLosers: number;
};

// Aggregated loss preview for the bulk nest confirm — the per-item version
// (NestIntoGoalCard) enumerates everything, but across N items that reads
// as a wall of text, so this collapses to counts.
export function buildNestManifest(
  targetIds: string[],
  planner: Planner[],
  queues: Queue[],
  dependencies: PlannerDependency[],
): NestManifest {
  let queueLeavers = 0;
  const queueTitles = new Set<string>();
  let inboundLosers = 0;
  for (const id of targetIds) {
    const manifest = buildDemoteLossManifest(
      planner,
      queues,
      dependencies,
      id,
    );
    if (manifest.queueTitle) {
      queueLeavers += 1;
      queueTitles.add(manifest.queueTitle);
    }
    if (manifest.inboundHostTitles.length > 0) inboundLosers += 1;
  }
  return { queueLeavers, queueTitles: [...queueTitles], inboundLosers };
}

// Demotes each id under the target in turn; a refusal skips that item and is
// reported, the rest still nest. `next === planner` means nothing moved.
export function nestRootsUnder(
  planner: Planner[],
  targetIds: string[],
  targetRootId: string,
  queues: Queue[],
  dependencies: PlannerDependency[],
  titleOf: (id: string) => string | undefined,
): { next: Planner[]; failures: string[] } {
  let next = planner;
  const failures: string[] = [];
  for (const id of targetIds) {
    if (id === targetRootId) continue;
    const result = demoteRootIntoGoal(
      next,
      id,
      targetRootId,
      queues,
      dependencies,
    );
    if (Array.isArray(result)) {
      next = result;
    } else {
      const title = titleOf(id) || "Untitled";
      failures.push(`"${title}" — ${result.error}`);
    }
  }
  return { next, failures };
}
