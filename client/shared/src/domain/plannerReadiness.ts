import { PlannerType, type Planner } from "../contracts";
import { plannerHasFlexibleRecurrence } from "./planRecurrence";

// Readiness (isReady === true) is the universal scheduling gate. A task or
// plan is ready to schedule the moment it is created; a goal stays unready
// until it has subtasks and a deadline (that gate is enforced at the item
// detail, capture, and AI-apply surfaces). This is the single default every
// create surface should use.
export function defaultReadyForType(plannerType: PlannerType): boolean {
  return plannerType !== PlannerType.goal;
}

// What a goal still lacks before it can be marked ready, as phrases that read
// after "needs". A repeat rule stands in for the deadline: each period's end
// bounds that period's occurrence, so a recurring goal needs no date of its
// own. Empty when the goal passes the subtask-and-date gate.
export function goalReadinessBlockers(
  goal: Planner,
  planner: Planner[],
): string[] {
  const blockers: string[] = [];
  if (!planner.some((p) => p.parentId === goal.id)) {
    blockers.push("at least one subtask");
  }
  if (!goal.deadline && !plannerHasFlexibleRecurrence(goal)) {
    blockers.push("a deadline or a repeat rule");
  }
  return blockers;
}
