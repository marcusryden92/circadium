import type {
  Habit,
  HabitItem,
  Planner,
  PlannerDependency,
  Queue,
} from "@/types/prisma";
import {
  activePlanner,
  isActive,
  lifecycleStateOf,
  restoreItem,
} from "@circadium/shared/domain/plannerLifecycle";
import { compareSiblings } from "@circadium/shared/domain/goal-handlers/sortOrderKeys";
import { plannerForestToJson } from "@circadium/shared/draft/plannerForestToJson";
import type { DraftForest } from "@circadium/shared/draft/plannerForestToJson";
import type { DraftNode } from "@circadium/shared/draft/plannerTreeToJson";
import { precedenceToDraft } from "@circadium/shared/draft/draftPrecedence";
import { habitsToDraftState } from "@circadium/shared/draft/draftHabits";
import { buildHabitChangeSet } from "@circadium/shared/draft/applyDraftHabits";
import { sortQueueMembers } from "@circadium/shared/domain/queue-handlers/mutateQueueMembers";
import {
  hiddenPlannerIds,
  withoutDraftHabitRefs,
  withoutHiddenHabitItems,
  withoutHiddenPrecedence,
} from "@circadium/shared/draft/hiddenScope";
import {
  applyDraftPlannerSave,
  type DraftPlannerSaveArgs,
} from "@circadium/shared/draft/applyDraftPlannerSave";

// The assistant's save as the modal runs it: the assistant is shown the
// active items, its deletes go to Trash, and every hidden row, queue slot,
// dependency and habit link comes through.

const USER_ID = "u";
const TS = "2026-01-01T00:00:00.000Z";
const NOW = "2026-07-13T12:00:00.000Z";
const WEEKLY = JSON.stringify({ freq: "weekly", interval: 1, until: null });
const DEADLINE = "2026-09-01T00:00:00.000Z";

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

const goal = (id: string, overrides: Partial<Planner> = {}) =>
  row(id, { plannerType: "goal", deadline: DEADLINE, ...overrides });
const step = (id: string, parentId: string, sortOrder: number) =>
  row(id, { parentId, sortOrder });
const trashedStep = (id: string, parentId: string, sortOrder: number) =>
  row(id, { parentId, sortOrder, lifecycleState: "TRASHED", trashedAt: TS });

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

function save(
  all: Planner[],
  edit: (canonical: DraftForest) => DraftForest,
  overrides: Partial<DraftPlannerSaveArgs> = {},
) {
  const canonicalForest = plannerForestToJson(activePlanner(all));
  return applyDraftPlannerSave({
    all,
    queues: [],
    dependencies: [],
    canonicalForest,
    workingForest: edit(canonicalForest),
    relocations: [],
    forestDirty: true,
    precedence: null,
    userId: USER_ID,
    validCategoryIds: new Set(),
    now: NOW,
    ...overrides,
  });
}

const mapGoal = (
  forest: DraftForest,
  id: string,
  edit: (node: DraftNode) => DraftNode,
): DraftForest => ({
  goals: forest.goals.map((g) => (g.id === id ? edit(g) : g)),
});
const withoutGoals = (forest: DraftForest, ...ids: string[]): DraftForest => ({
  goals: forest.goals.filter((g) => !ids.includes(g.id)),
});
function withoutLifecycle(p: Planner): Partial<Planner> {
  const {
    lifecycleState: _state,
    archivedReason: _reason,
    pausedRemindAt: _remind,
    trashedAt: _trashed,
    ...rest
  } = p;
  return rest;
}
const byId = (planner: Planner[], id: string) =>
  planner.find((p) => p.id === id);
const childOrder = (planner: Planner[], parentId: string) =>
  planner
    .filter((p) => p.parentId === parentId)
    .sort(compareSiblings)
    .map((p) => p.id);

describe("a save with hidden items present", () => {
  const all: Planner[] = [
    row("A"),
    row("B"),
    goal("G"),
    step("g1", "G", 1024),
    trashedStep("gT", "G", 1536),
    step("g2", "G", 2048),
    goal("P", { lifecycleState: "PAUSED" }),
    row("p1", { parentId: "P", lifecycleState: "PAUSED" }),
    row("R", { recurrence: WEEKLY, lifecycleState: "PARKED" }),
  ];
  const hidden = hiddenPlannerIds(all);
  const queues = [queue("q1", ["A", "P", "B"])];
  const dependencies = [dependency("P", "A"), dependency("B", "gT")];

  it("changes nothing about them: rows, queue slots, edges and habit links", () => {
    const visible = withoutHiddenPrecedence(queues, dependencies, hidden);
    const canonicalPrecedence = precedenceToDraft(
      visible.queues,
      visible.dependencies,
    );
    const saved = save(
      all,
      (forest) =>
        mapGoal(
          mapGoal(forest, "A", (a) => ({ ...a, title: "A edited" })),
          "G",
          (g) => ({
            ...g,
            children: g.children.map((c) => ({ ...c, title: `${c.title}!` })),
          }),
        ),
      {
        queues,
        dependencies,
        precedence: {
          canonical: canonicalPrecedence,
          working: {
            ...canonicalPrecedence,
            queues: [
              { ...canonicalPrecedence.queues[0], memberPlannerIds: ["B", "A"] },
            ],
          },
        },
      },
    );
    const planner = saved.planner!;
    for (const id of ["gT", "P", "p1", "R"]) {
      expect(byId(planner, id)).toBe(byId(all, id));
    }
    expect(byId(planner, "A")?.title).toBe("A edited");
    expect(childOrder(planner, "G")).toEqual(["g1", "gT", "g2"]);
    expect(
      sortQueueMembers(saved.queues![0].members).map((m) => m.plannerId),
    ).toEqual(["B", "A", "P"]);
    expect(saved.dependencies).toEqual(dependencies);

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
      { id: "i1", habitId: "h1", plannerId: "R", userId: USER_ID, createdAt: TS },
    ];
    const canonicalHabits = habitsToDraftState(
      [],
      habits,
      withoutHiddenHabitItems(items, hidden),
    );
    const changes = buildHabitChangeSet({
      canonical: withoutDraftHabitRefs(canonicalHabits, saved.keptIds),
      working: {
        ...canonicalHabits,
        habits: [{ ...canonicalHabits.habits[0], name: "Renamed" }],
      },
      currentBuckets: [],
      currentHabits: habits,
      currentItems: items,
      nextPlanner: planner,
      nodeIdMap: saved.nodeIdMap,
    });
    expect(changes?.removeItems).toEqual([]);
  });

  it("leaves a hidden root's readiness alone when the readiness clamp runs", () => {
    const withBlocker: Planner[] = [
      ...all,
      goal("U", { isReady: false }),
      step("u1", "U", 1024),
    ];
    const pausedReady = withBlocker.map((p) =>
      p.id === "P" ? { ...p, isReady: true } : p,
    );
    const deps = [dependency("u1", "P")];
    const canonical = precedenceToDraft([], []);
    const saved = save(pausedReady, (forest) => forest, {
      forestDirty: false,
      dependencies: deps,
      precedence: {
        canonical,
        working: {
          ...canonical,
          dependencies: [{ predecessorId: "A", successorId: "B" }],
        },
      },
    });
    expect(saved.dependencies).toHaveLength(2);
    expect(saved.planner).toBeUndefined();
  });
});

describe("an assistant delete", () => {
  const all: Planner[] = [
    row("A"),
    row("B"),
    row("W", { recurrence: WEEKLY }),
    goal("G"),
    step("g1", "G", 1024),
    trashedStep("gT", "G", 2048),
    step("g2", "G", 3072),
  ];
  const queues = [queue("q1", ["A", "B"])];
  const dependencies = [dependency("G", "A")];

  it("sends a deleted root to Trash with its queue slot, dependencies and habit links", () => {
    const canonicalPrecedence = precedenceToDraft(queues, dependencies);
    const saved = save(all, (forest) => withoutGoals(forest, "G", "B", "W"), {
      queues,
      dependencies,
      precedence: {
        canonical: canonicalPrecedence,
        working: {
          queues: [{ ...canonicalPrecedence.queues[0], memberPlannerIds: ["A"] }],
          dependencies: [],
        },
      },
    });
    const planner = saved.planner!;
    for (const id of ["G", "g1", "g2", "B", "W"]) {
      expect(lifecycleStateOf(byId(planner, id)!)).toBe("TRASHED");
      expect(byId(planner, id)?.trashedAt).toBe(NOW);
    }
    expect(byId(planner, "gT")).toBe(byId(all, "gT"));
    expect(
      sortQueueMembers(saved.queues![0].members).map((m) => m.plannerId),
    ).toEqual(["A", "B"]);
    expect(saved.dependencies).toEqual(dependencies);
    expect(saved.keptIds.has("W")).toBe(true);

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
      { id: "i1", habitId: "h1", plannerId: "W", userId: USER_ID, createdAt: TS },
    ];
    const canonicalHabits = habitsToDraftState([], habits, items);
    const changes = buildHabitChangeSet({
      canonical: withoutDraftHabitRefs(canonicalHabits, saved.keptIds),
      working: {
        ...canonicalHabits,
        habits: [{ ...canonicalHabits.habits[0], itemPlannerIds: [] }],
      },
      currentBuckets: [],
      currentHabits: habits,
      currentItems: items,
      nextPlanner: planner,
      nodeIdMap: saved.nodeIdMap,
    });
    expect(changes?.removeItems ?? []).toEqual([]);
  });

  it("is restorable from Trash, a step trashed earlier staying there", () => {
    const saved = save(all, (forest) => withoutGoals(forest, "G"));
    const restored = restoreItem(saved.planner!, "G");
    for (const id of ["G", "g1", "g2"]) {
      const before = byId(all, id)!;
      const after = byId(restored, id)!;
      expect(isActive(after)).toBe(true);
      expect(after.trashedAt).toBeNull();
      expect(withoutLifecycle(after)).toEqual(withoutLifecycle(before));
    }
    expect(lifecycleStateOf(byId(restored, "gT")!)).toBe("TRASHED");
  });

  it("sends a step the assistant dropped to Trash at its place", () => {
    const saved = save(all, (forest) =>
      mapGoal(forest, "G", (g) => ({
        ...g,
        children: g.children.filter((c) => c.id !== "g2"),
      })),
    );
    const planner = saved.planner!;
    expect(lifecycleStateOf(byId(planner, "g2")!)).toBe("TRASHED");
    expect(byId(planner, "g2")?.parentId).toBe("G");
    expect([...saved.keptIds].sort()).toEqual(["g2", "gT"]);
    const restored = restoreItem(planner, "g2");
    expect(childOrder(restored, "G")).toEqual(["g1", "gT", "g2"]);
    expect(isActive(byId(restored, "g2")!)).toBe(true);
  });
});

describe("hidden steps under a goal the assistant restructures", () => {
  it("keep their place after the step they followed when the siblings are restamped", () => {
    const all: Planner[] = [
      goal("G"),
      step("g1", "G", 1024),
      trashedStep("gT", "G", 1536),
      step("g2", "G", 2048),
    ];
    const saved = save(all, (forest) =>
      mapGoal(forest, "G", (g) => {
        const [g1, g2] = g.children;
        return {
          ...g,
          children: [{ ...g1, id: "", title: "new first", children: [] }, g1, g2],
        };
      }),
    );
    const planner = saved.planner!;
    const visible = childOrder(activePlanner(planner), "G");
    expect(visible.slice(1)).toEqual(["g1", "g2"]);
    expect(childOrder(planner, "G")).toEqual([visible[0], "g1", "gT", "g2"]);
    expect(lifecycleStateOf(byId(planner, "gT")!)).toBe("TRASHED");
    expect(byId(planner, "gT")?.trashedAt).toBe(TS);
  });

  it("keep their place after a reorder", () => {
    const all: Planner[] = [
      goal("G"),
      step("g1", "G", 1024),
      trashedStep("gT", "G", 1536),
      step("g2", "G", 2048),
    ];
    const saved = save(all, (forest) =>
      mapGoal(forest, "G", (g) => ({
        ...g,
        children: [...g.children].reverse(),
      })),
    );
    expect(childOrder(saved.planner!, "G")).toEqual(["g2", "g1", "gT"]);
  });

  it("follow a parent the save re-mints into another goal", () => {
    const all: Planner[] = [
      goal("G"),
      step("g1", "G", 1024),
      goal("X", { parentId: "G", sortOrder: 2048, deadline: null }),
      step("x1", "X", 1024),
      trashedStep("xT", "X", 2048),
      goal("H"),
      step("h1", "H", 1024),
    ];
    const saved = save(all, (forest) => {
      const x = forest.goals
        .find((g) => g.id === "G")!
        .children.find((c) => c.id === "X")!;
      return mapGoal(
        mapGoal(forest, "G", (g) => ({
          ...g,
          children: g.children.filter((c) => c.id !== "X"),
        })),
        "H",
        (h) => ({ ...h, children: [...h.children, x] }),
      );
    });
    const planner = saved.planner!;
    const newX = saved.nodeIdMap.get("X")!;
    const newX1 = saved.nodeIdMap.get("x1")!;
    expect(byId(planner, "X")).toBeUndefined();
    expect(byId(planner, newX)?.parentId).toBe("H");
    expect(byId(planner, "xT")?.parentId).toBe(newX);
    expect(byId(planner, "xT")?.trashedAt).toBe(TS);
    expect(childOrder(planner, newX)).toEqual([newX1, "xT"]);
    expect(saved.keptIds.has("X")).toBe(false);
  });

  it("go to Trash with a parent the assistant deleted, keeping their own stamp", () => {
    const all: Planner[] = [
      goal("G"),
      step("g1", "G", 1024),
      goal("Y", { parentId: "G", sortOrder: 2048, deadline: null }),
      step("y1", "Y", 1024),
      trashedStep("yT", "Y", 2048),
    ];
    const saved = save(all, (forest) =>
      mapGoal(forest, "G", (g) => ({
        ...g,
        children: g.children.filter((c) => c.id !== "Y"),
      })),
    );
    const planner = saved.planner!;
    expect(byId(planner, "Y")?.trashedAt).toBe(NOW);
    expect(byId(planner, "y1")?.trashedAt).toBe(NOW);
    expect(byId(planner, "yT")).toBe(byId(all, "yT"));
    const restored = restoreItem(planner, "Y");
    expect(isActive(byId(restored, "y1")!)).toBe(true);
    expect(lifecycleStateOf(byId(restored, "yT")!)).toBe("TRASHED");
  });
});

describe("rows the assistant writes", () => {
  it("start active, and a retained row keeps its lifecycle fields", () => {
    const all: Planner[] = [
      row("A", { postponeCount: 2, parkPromptOptOut: true }),
      row("Z", { lifecycleState: "ARCHIVED", archivedReason: "LET_GO" }),
    ];
    const saved = save(all, (forest) => ({
      goals: [
        { ...forest.goals[0], title: "A edited" },
        {
          ...forest.goals[0],
          id: "",
          title: "New",
          children: [{ ...forest.goals[0], id: "", title: "Step", children: [] }],
          plannerType: "goal",
        },
      ],
    }));
    const planner = saved.planner!;
    const a = byId(planner, "A")!;
    expect(a.title).toBe("A edited");
    expect(a.postponeCount).toBe(2);
    expect(a.parkPromptOptOut).toBe(true);
    expect(byId(planner, "Z")).toBe(all[1]);
    const created = planner.filter((p) => p.title === "New" || p.title === "Step");
    expect(created).toHaveLength(2);
    for (const p of created) {
      expect(p).toMatchObject({
        lifecycleState: "ACTIVE",
        archivedReason: null,
        pausedRemindAt: null,
        postponeCount: 0,
        parkPromptOptOut: false,
        trashedAt: null,
      });
    }
  });
});
