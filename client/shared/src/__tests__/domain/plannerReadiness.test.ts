import { goalReadinessBlockers } from "../../domain/plannerReadiness";
import { newPlannerRow } from "../../domain/plannerFactory";
import { serializePlanRecurrence } from "../../domain/planRecurrence";
import type { Planner } from "../../contracts";

function row(id: string, overrides: Partial<Planner> = {}): Planner {
  return {
    ...newPlannerRow({
      id,
      title: id,
      parentId: null,
      plannerType: "goal",
      isReady: false,
      isTriaged: true,
      duration: 30,
      sortOrder: 0,
      priority: 3,
      userId: "user-1",
      color: "#336699",
      useParentLocation: false,
      nowIso: "2026-07-05T08:00:00.000Z",
    }),
    ...overrides,
  };
}

const DEADLINE = "2026-08-01T10:00:00.000Z";
const weekly = serializePlanRecurrence({
  freq: "weekly",
  interval: 1,
  until: null,
});

describe("goalReadinessBlockers", () => {
  it("lists both gaps for an empty goal with no date", () => {
    const goal = row("g");
    expect(goalReadinessBlockers(goal, [goal])).toStrictEqual([
      "at least one subtask",
      "a deadline or a repeat rule",
    ]);
  });

  it("is empty with a subtask and a deadline", () => {
    const goal = row("g", { deadline: DEADLINE });
    const child = row("c", { parentId: "g" });
    expect(goalReadinessBlockers(goal, [goal, child])).toStrictEqual([]);
  });

  it("accepts a repeat rule in place of a deadline", () => {
    const goal = row("g", { recurrence: weekly });
    const child = row("c", { parentId: "g" });
    expect(goalReadinessBlockers(goal, [goal, child])).toStrictEqual([]);
  });

  it("reports only the missing subtask when a date is set", () => {
    const goal = row("g", { deadline: DEADLINE });
    expect(goalReadinessBlockers(goal, [goal])).toStrictEqual([
      "at least one subtask",
    ]);
  });
});
