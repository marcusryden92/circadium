import type { Planner, PlannerDependency, Queue } from "@/types/prisma";
import {
  assignCategoryToSubtrees,
  deletePermanently,
  permanentDeleteTargets,
  restoreSubtrees,
  setColorOnSubtrees,
  setPriorityOnRoots,
  trashSubtrees,
} from "@circadium/shared/domain/plannerBulkActions";
import { pauseItem, trashItem } from "@circadium/shared/domain/plannerLifecycle";

const TS = "2026-01-01T00:00:00.000Z";

function row(overrides: Partial<Planner> & { id: string }): Planner {
  return {
    title: overrides.id,
    parentId: null,
    plannerType: "task",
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
    priority: 0,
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

function makePlanner(): Planner[] {
  return [
    row({ id: "goal-a", plannerType: "goal", categoryId: "cat-1" }),
    row({ id: "a1", parentId: "goal-a", categoryId: "cat-1", sortOrder: 1024 }),
    row({ id: "a2", parentId: "goal-a", sortOrder: 2048 }),
    row({ id: "task-b", priority: 3 }),
    row({ id: "goal-c", plannerType: "goal" }),
    row({
      id: "c1",
      parentId: "goal-c",
      sortOrder: 1024,
      completedStartTime: TS,
      completedEndTime: "2026-01-01T01:00:00.000Z",
    }),
  ];
}

const byId = (planner: Planner[], id: string) =>
  planner.find((p) => p.id === id);

const T1 = "2026-03-01T10:00:00.000Z";
const T2 = "2026-03-02T10:00:00.000Z";
const stateOf = (planner: Planner[], id: string) =>
  byId(planner, id)!.lifecycleState ?? "ACTIVE";

describe("trashSubtrees", () => {
  it("moves the selected items and their subtrees to Trash, deleting nothing", () => {
    const result = trashSubtrees(makePlanner(), ["goal-a", "task-b"], T1);
    expect(result).toHaveLength(6);
    for (const id of ["goal-a", "a1", "a2", "task-b"]) {
      expect(stateOf(result, id)).toBe("TRASHED");
      expect(byId(result, id)!.trashedAt).toBe(T1);
    }
    expect(stateOf(result, "goal-c")).toBe("ACTIVE");
    expect(stateOf(result, "c1")).toBe("ACTIVE");
  });

  it("leaves rows outside the selection untouched by identity", () => {
    const planner = makePlanner();
    const result = trashSubtrees(planner, ["task-b"], T1);
    expect(byId(result, "goal-c")).toBe(byId(planner, "goal-c"));
    expect(byId(result, "a1")).toBe(byId(planner, "a1"));
  });
});

describe("restoreSubtrees", () => {
  it("restores a parent before its separately trashed step, so both come back", () => {
    const stepFirst = trashItem(makePlanner(), "a1", T1);
    const both = trashItem(stepFirst, "goal-a", T2);
    const result = restoreSubtrees(both, ["a1", "goal-a"]);
    for (const id of ["goal-a", "a1", "a2"]) {
      expect(stateOf(result, id)).toBe("ACTIVE");
    }
  });

  it("skips a step whose parent stays in Trash", () => {
    const stepFirst = trashItem(makePlanner(), "a1", T1);
    const both = trashItem(stepFirst, "goal-a", T2);
    const result = restoreSubtrees(both, ["a1"]);
    expect(result).toBe(both);
  });

  it("resumes a paused item", () => {
    const paused = pauseItem(makePlanner(), "goal-c");
    const result = restoreSubtrees(paused, ["goal-c"]);
    expect(stateOf(result, "goal-c")).toBe("ACTIVE");
    expect(stateOf(result, "c1")).toBe("ACTIVE");
  });
});

describe("permanentDeleteTargets", () => {
  it("accepts only rows in Trash whose whole subtree is in Trash", () => {
    const trashed = trashSubtrees(makePlanner(), ["goal-a", "task-b"], T1);
    expect(
      permanentDeleteTargets(trashed, ["goal-a", "task-b", "goal-c", "nope"]),
    ).toEqual(["goal-a", "task-b"]);
  });

  it("refuses a trashed row with a live row under it", () => {
    const trashed = trashSubtrees(makePlanner(), ["goal-a"], T1);
    const corrupt = trashed.map((p) =>
      p.id === "a2" ? { ...p, lifecycleState: "ACTIVE" as const } : p,
    );
    expect(permanentDeleteTargets(corrupt, ["goal-a", "a1"])).toEqual(["a1"]);
  });

  it("refuses live, paused and archived items", () => {
    const paused = pauseItem(makePlanner(), "goal-c");
    expect(permanentDeleteTargets(paused, ["goal-c", "task-b"])).toEqual([]);
  });
});

describe("deletePermanently", () => {
  const queue = (members: string[]): Queue => ({
    id: "q",
    title: "Queue",
    sortOrder: 0,
    color: null,
    categoryId: null,
    userId: "test-user",
    createdAt: TS,
    updatedAt: TS,
    members: members.map((plannerId, i) => ({
      id: `m-${plannerId}`,
      sortOrder: (i + 1) * 1024,
      queueId: "q",
      plannerId,
      userId: "test-user",
      createdAt: TS,
      updatedAt: TS,
    })),
  });
  const dep = (predecessorId: string, successorId: string): PlannerDependency => ({
    id: `${predecessorId}->${successorId}`,
    predecessorId,
    successorId,
    userId: "test-user",
    createdAt: TS,
    updatedAt: TS,
  });

  it("removes trashed rows for good and repoints the order through them", () => {
    const trashed = trashSubtrees(makePlanner(), ["task-b"], T1);
    const result = deletePermanently(
      trashed,
      [queue(["goal-a", "task-b", "goal-c"])],
      [dep("goal-a", "task-b"), dep("task-b", "goal-c")],
      ["task-b"],
      T2,
    );
    expect(result.deletedIds).toEqual(["task-b"]);
    expect(result.planner.map((p) => p.id)).not.toContain("task-b");
    expect(result.queues[0].members.map((m) => m.plannerId)).toEqual([
      "goal-a",
      "goal-c",
    ]);
    expect(
      result.dependencies.map((d) => [d.predecessorId, d.successorId]),
    ).toEqual([["goal-a", "goal-c"]]);
  });

  it("deletes nothing that is not in Trash", () => {
    const planner = makePlanner();
    const deps = [dep("goal-a", "task-b")];
    const result = deletePermanently(planner, [], deps, ["task-b"], T2);
    expect(result.deletedIds).toEqual([]);
    expect(result.planner).toBe(planner);
    expect(result.dependencies).toBe(deps);
  });
});

describe("assignCategoryToSubtrees", () => {
  it("sets the category on roots and clears explicit values on descendants", () => {
    const result = assignCategoryToSubtrees(
      makePlanner(),
      ["goal-a", "task-b"],
      "cat-2",
      false,
    );
    expect(byId(result, "goal-a")!.categoryId).toBe("cat-2");
    expect(byId(result, "task-b")!.categoryId).toBe("cat-2");
    expect(byId(result, "a1")!.categoryId).toBeNull();
    expect(byId(result, "a2")!.categoryId).toBeNull();
    expect(byId(result, "goal-c")!.categoryId).toBeNull();
  });

  it("keeps untouched rows by object identity", () => {
    const planner = makePlanner();
    const result = assignCategoryToSubtrees(planner, ["goal-a"], "cat-2", false);
    // a2 already had a null category and no location change: no new object.
    expect(byId(result, "a2")).toBe(byId(planner, "a2"));
    expect(byId(result, "goal-c")).toBe(byId(planner, "goal-c"));
  });

  it("switches locationless rows to inherit a located category", () => {
    const planner = makePlanner().map((p) =>
      p.id === "a1" ? { ...p, locationId: "loc-1" } : p,
    );
    const result = assignCategoryToSubtrees(planner, ["goal-a"], "cat-2", true);
    expect(byId(result, "goal-a")!.useParentLocation).toBe(true);
    // Own location wins over inheritance.
    expect(byId(result, "a1")!.useParentLocation).toBe(false);
    expect(byId(result, "a2")!.useParentLocation).toBe(true);
  });
});

describe("setColorOnSubtrees", () => {
  it("cascades over the whole subtree and leaves others untouched", () => {
    const planner = makePlanner();
    const result = setColorOnSubtrees(planner, ["goal-a"], "#3B82F6");
    expect(byId(result, "goal-a")!.color).toBe("#3B82F6");
    expect(byId(result, "a1")!.color).toBe("#3B82F6");
    expect(byId(result, "a2")!.color).toBe("#3B82F6");
    expect(byId(result, "goal-c")).toBe(byId(planner, "goal-c"));
  });
});

describe("setPriorityOnRoots", () => {
  it("stamps roots only and skips rows already at the value", () => {
    const planner = makePlanner();
    const result = setPriorityOnRoots(planner, ["goal-a", "task-b"], 3);
    expect(byId(result, "goal-a")!.priority).toBe(3);
    expect(byId(result, "a1")!.priority).toBe(0);
    // task-b was already priority 3: identity preserved, no updatedAt churn.
    expect(byId(result, "task-b")).toBe(byId(planner, "task-b"));
  });
});
