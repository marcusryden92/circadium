import type { Planner, PlannerDependency, Queue } from "@/types/prisma";
import { plannerIsCompleted } from "@circadium/shared/domain/plannerCompletion";
import { isActive } from "@circadium/shared/domain/plannerLifecycle";
import { isValidPrecedenceEndpoint } from "@circadium/shared/domain/precedence/endpoints";
import { wouldCreateCycleAddingQueueMember } from "@circadium/shared/domain/precedence/findCycle";
import { matchScore, rankByMatch } from "@/utils/matchScore";

const MAX_CANDIDATES = 30;

// `planner` is every row, so a loop through a hidden item still excludes a
// candidate; only active items are offered.
export function findMemberCandidates(args: {
  planner: Planner[];
  queues: Queue[];
  dependencies: PlannerDependency[];
  queueId: string;
  query: string;
}): Planner[] {
  const { planner, queues, dependencies, queueId, query } = args;
  const inAnyQueue = new Set(
    queues.flatMap((q) => q.members.map((m) => m.plannerId)),
  );
  const base = planner.filter(
    (p) =>
      isActive(p) &&
      isValidPrecedenceEndpoint(p) &&
      !plannerIsCompleted(p) &&
      !inAnyQueue.has(p.id) &&
      // Members append to the end; anything that would close a cycle
      // through an external dependency or detour path is excluded outright.
      !wouldCreateCycleAddingQueueMember(
        queues,
        dependencies,
        queueId,
        p.id,
        undefined,
        planner,
      ),
  );
  const q = query.trim();
  if (!q) {
    return [...base]
      .sort((a, b) => (a.title || "").localeCompare(b.title || ""))
      .slice(0, MAX_CANDIDATES);
  }
  return rankByMatch(
    base,
    q,
    (p, needle) => matchScore(p.title ?? "", needle),
    MAX_CANDIDATES,
  );
}
