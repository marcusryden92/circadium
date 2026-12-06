import type {
  Habit,
  HabitBucket,
  HabitItem,
  Planner,
  PlannerDependency,
  Queue,
} from "@/types/prisma";
import {
  activePlanner,
  withHiddenRows,
} from "@circadium/shared/domain/plannerLifecycle";
import { plannerForestToJson } from "@circadium/shared/draft/plannerForestToJson";
import { applyDraftForestToPlanner } from "@circadium/shared/draft/applyDraftForestToPlanner";
import { applyDraftPrecedence } from "@circadium/shared/draft/applyDraftPrecedence";
import { precedenceToDraft } from "@circadium/shared/draft/draftPrecedence";
import { habitsToDraftState } from "@circadium/shared/draft/draftHabits";
import { buildHabitChangeSet } from "@circadium/shared/draft/applyDraftHabits";
import { sortQueueMembers } from "@circadium/shared/domain/queue-handlers/mutateQueueMembers";
import {
  hiddenPlannerIds,
  restoreHiddenQueueSlots,
  withoutHiddenHabitItems,
  withoutHiddenPrecedence,
} from "@circadium/shared/draft/hiddenScope";

// The assistant's save, as the modal runs it: the assistant sees the active
// items only, so its canonical states leave hidden references out, and the
// planner it writes is merged back with the hidden rows.

const USER_ID = "u";
const TS = "2026-01-01T00:00:00.000Z";
const NOW = "2026-07-13T12:00:00.000Z";
const WEEKLY = JSON.stringify({ freq: "weekly", interval: 1, until: null });

function row(id: string, overrides: Partial<Planner> = {}): Planner {
  return {
    id,
    title: id,
    parentId: null,
    plannerType: "task",
    isReady: true,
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
    userId: USER_ID,
    color: "#336699",
    locationId: null,
    useParentLocation: false,
    categoryId: null,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

function queue(id: string, memberIds: string[]): Queue {
  return {
    id,
    title: id,
    sortOrder: 1,
    color: null,
    categoryId: null,
    userId: USER_ID,
    createdAt: TS,
    updatedAt: TS,
    members: memberIds.map((plannerId, i) => ({
      id: `${id}-${plannerId}`,
      sortOrder: (i + 1) * 1024,
      queueId: id,
      plannerId,
      userId: USER_ID,
      createdAt: TS,
      updatedAt: TS,
    })),
  };
}

function dependency(
  predecessorId: string,
  successorId: string,
): PlannerDependency {
  return {
    id: `dep-${predecessorId}-${successorId}`,
    predecessorId,
    successorId,
    userId: USER_ID,
    createdAt: TS,
    updatedAt: TS,
  };
}

const all: Planner[] = [
  row("A"),
  row("B"),
  row("C"),
  row("G", { plannerType: "goal", deadline: "2026-09-01T00:00:00.000Z" }),
  row("g1", { parentId: "G", sortOrder: 1024 }),
  row("gT", {
    parentId: "G",
    sortOrder: 2048,
    lifecycleState: "TRASHED",
    trashedAt: TS,
  }),
  row("P", { plannerType: "goal", lifecycleState: "PAUSED" }),
  row("p1", { parentId: "P", lifecycleState: "PAUSED" }),
  row("R", { recurrence: WEEKLY, lifecycleState: "PARKED" }),
];
const active = activePlanner(all);
const hidden = hiddenPlannerIds(all);

describe("the assistant's save keeps hidden items", () => {
  it("carries every hidden row through a forest edit untouched", () => {
    const canonical = plannerForestToJson(active);
    expect(canonical.goals.map((g) => g.id)).not.toContain("P");
    const working = {
      goals: canonical.goals.map((goal) =>
        goal.id === "G"
          ? {
              ...goal,
              children: goal.children.map((child) => ({
                ...child,
                title: `${child.title} edited`,
              })),
            }
          : goal.id === "A"
            ? { ...goal, title: "A edited" }
            : goal,
      ),
    };
    const applied = applyDraftForestToPlanner({
      planner: active,
      workingForest: working,
      userId: USER_ID,
      validCategoryIds: new Set(),
    });
    const saved = withHiddenRows(all, applied);
    for (const id of ["gT", "P", "p1", "R"]) {
      expect(saved.find((p) => p.id === id)).toBe(all.find((p) => p.id === id));
    }
    expect(saved.find((p) => p.id === "A")?.title).toBe("A edited");
    expect(saved.find((p) => p.id === "g1")?.title).toBe("g1 edited");
  });

  it("keeps a hidden queue member in its place and the dependencies of hidden items through a queue edit", () => {
    const queues = [queue("q1", ["A", "P", "B", "C"])];
    const dependencies = [dependency("P", "G"), dependency("B", "gT")];
    const visible = withoutHiddenPrecedence(queues, dependencies, hidden);
    const canonical = precedenceToDraft(visible.queues, visible.dependencies);
    expect(canonical.queues[0].memberPlannerIds).toEqual(["A", "B", "C"]);
    expect(canonical.dependencies).toEqual([]);
    const working = {
      ...canonical,
      queues: [{ ...canonical.queues[0], memberPlannerIds: ["A", "C", "B"] }],
    };
    const result = applyDraftPrecedence({
      currentQueues: queues,
      currentDependencies: dependencies,
      canonical,
      working,
      nodeIdMap: new Map(),
      nextPlanner: all,
      validCategoryIds: new Set(),
      userId: USER_ID,
      now: NOW,
    });
    expect(result.dependencies).toBe(dependencies);
    const order = (qs: Queue[]) =>
      sortQueueMembers(qs[0].members).map((m) => m.plannerId);
    expect(order(result.queues)).toEqual(["A", "C", "B", "P"]);
    const restored = restoreHiddenQueueSlots(
      queues,
      result.queues,
      result.dependencies,
      all,
      hidden,
      NOW,
    );
    expect(order(restored)).toEqual(["A", "P", "C", "B"]);
  });

  it("leaves the hidden member at the end when its old place would close a loop", () => {
    const before = [queue("q1", ["A", "P", "B", "C"])];
    const after = [queue("q1", ["A", "C", "B", "P"])];
    const restored = restoreHiddenQueueSlots(
      before,
      after,
      [dependency("C", "P")],
      all,
      hidden,
      NOW,
    );
    expect(restored).toBe(after);
  });

  it("changes nothing when no queue holds a hidden member", () => {
    const after = [queue("q1", ["A", "B"])];
    expect(
      restoreHiddenQueueSlots(after, after, [], all, hidden, NOW),
    ).toBe(after);
  });

  it("would drop them if the canonical state still listed them", () => {
    const queues = [queue("q1", ["A", "P", "B"])];
    const dependencies = [dependency("P", "A")];
    const canonical = precedenceToDraft(queues, dependencies);
    const working = {
      queues: [{ ...canonical.queues[0], memberPlannerIds: ["B", "A"] }],
      dependencies: [],
    };
    const result = applyDraftPrecedence({
      currentQueues: queues,
      currentDependencies: dependencies,
      canonical,
      working,
      nodeIdMap: new Map(),
      nextPlanner: all,
      validCategoryIds: new Set(),
      userId: USER_ID,
      now: NOW,
    });
    expect(result.queues[0].members.map((m) => m.plannerId)).not.toContain("P");
    expect(result.dependencies).toEqual([]);
  });

  it("keeps a hidden item tracked by a habit through a habit edit", () => {
    const buckets: HabitBucket[] = [];
    const habits: Habit[] = [
      {
        id: "h1",
        userId: USER_ID,
        name: "Habit",
        color: null,
        bucketId: null,
        sortOrder: 0,
        createdAt: TS,
        updatedAt: TS,
      },
    ];
    const items: HabitItem[] = [
      {
        id: "h1|R",
        habitId: "h1",
        plannerId: "R",
        userId: USER_ID,
        createdAt: TS,
      },
    ];
    const canonical = habitsToDraftState(
      buckets,
      habits,
      withoutHiddenHabitItems(items, hidden),
    );
    expect(canonical.habits[0].itemPlannerIds).toEqual([]);
    const working = {
      ...canonical,
      habits: [{ ...canonical.habits[0], name: "Renamed" }],
    };
    const changes = buildHabitChangeSet({
      canonical,
      working,
      currentBuckets: buckets,
      currentHabits: habits,
      currentItems: items,
      nextPlanner: all,
      nodeIdMap: new Map(),
    });
    expect(changes?.removeItems).toEqual([]);
    expect(changes?.updates).toHaveLength(1);
  });
});
