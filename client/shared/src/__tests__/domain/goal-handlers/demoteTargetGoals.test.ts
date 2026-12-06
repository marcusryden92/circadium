import type { Planner } from "../../../contracts";
import { demoteTargetGoals } from "../../../domain/goal-handlers/demoteTargetGoals";

const TS = "2026-01-01T00:00:00.000Z";

function row(overrides: Partial<Planner> & { id: string }): Planner {
  return {
    title: overrides.id,
    parentId: null,
    plannerType: "goal",
    isReady: null,
    isTriaged: true,
    duration: 30,
    deadline: null,
    starts: null,
    recurrence: null,
    recurrenceExceptions: null,
    splitting: null,
    completedSegments: null,
    maxMinutesPerDay: null,
    earliestStartDate: null,
    allowedTimes: null,
    linkedItemId: null,
    notes: null,
    sortOrder: 0,
    completedStartTime: null,
    completedEndTime: null,
    priority: 4,
    userId: "test-user",
    color: null,
    locationId: null,
    useParentLocation: false,
    categoryId: null,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

const ids = (planner: Planner[], exclude: string[] = []) =>
  demoteTargetGoals(planner, new Set(exclude)).map((t) => t.goal.id);

describe("demoteTargetGoals", () => {
  it("offers triaged top-level goals sorted by title", () => {
    const planner = [
      row({ id: "b", title: "Beta" }),
      row({ id: "a", title: "Alpha" }),
      row({ id: "untitled", title: "" }),
    ];
    expect(ids(planner)).toEqual(["untitled", "a", "b"]);
  });

  it("skips tasks, plans, nested goals and untriaged goals", () => {
    const planner = [
      row({ id: "goal" }),
      row({ id: "task", plannerType: "task" }),
      row({ id: "plan", plannerType: "plan", starts: TS }),
      row({ id: "nested", parentId: "goal" }),
      row({ id: "draft", isTriaged: false }),
    ];
    expect(ids(planner)).toEqual(["goal"]);
  });

  it("excludes the nested items themselves but keeps their subtree out via the root rule", () => {
    const planner = [
      row({ id: "self" }),
      row({ id: "self-child", parentId: "self" }),
      row({ id: "other" }),
    ];
    expect(ids(planner, ["self"])).toEqual(["other"]);
    expect(ids(planner, ["self", "other"])).toEqual([]);
  });

  it("keeps completed goals selectable and flags them", () => {
    const planner = [
      row({ id: "open", title: "A" }),
      row({
        id: "done",
        title: "B",
        completedStartTime: TS,
        completedEndTime: "2026-01-02T00:00:00.000Z",
      }),
    ];
    const targets = demoteTargetGoals(planner, new Set());
    expect(targets.map((t) => [t.goal.id, t.completed])).toEqual([
      ["open", false],
      ["done", true],
    ]);
  });
});
