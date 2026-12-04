import { Planner, PlannerType } from "../../contracts";
import { plannerCompletedEnd } from "../plannerCompletion";

export interface NestTarget {
  goal: Planner;
  // A completed goal stays a valid target; surfaces mark it so the user knows
  // they are filing work under something already done.
  completed: boolean;
}

// Triaged top-level goals an item can be nested under with
// demoteRootIntoGoal, in title order. `excludeIds` are the items being
// nested: an item (and, in the library, every other selected row) is never
// offered as its own target.
export function demoteTargetGoals(
  planner: Planner[],
  excludeIds: ReadonlySet<string>,
): NestTarget[] {
  return planner
    .filter(
      (p) =>
        p.parentId == null &&
        p.isTriaged &&
        p.plannerType === PlannerType.goal &&
        !excludeIds.has(p.id),
    )
    .sort((a, b) => (a.title || "").localeCompare(b.title || ""))
    .map((goal) => ({ goal, completed: plannerCompletedEnd(goal) !== null }));
}
