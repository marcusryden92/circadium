import { makeStore } from "../../state/store";
import {
  resolveSourceUpdate,
  updateAllCalendarStates,
  undoCalendarState,
} from "../../state/thunks/calendarThunks";
import {
  hydrateSource,
  type SourceSnapshot,
} from "../../state/slices/calendarSourceSlice";
import { setUser } from "../../state/slices/userSlice";
import { runEngineCalculation } from "../../engine/engineWorkerClient";
import {
  archiveItem,
  parkItem,
  pauseItem,
  restoreItem,
  trashItem,
} from "../../domain/plannerLifecycle";
import type { Planner, PlannerDependency, Queue } from "../../contracts";

// Central pruning runs on every edit and is destructive: a queue member,
// dependency edge or detour link whose endpoint stops qualifying is dropped
// for good. Non-active rows must keep qualifying, so pausing (or parking,
// archiving, trashing) an item and bringing it back leaves its queue slot,
// its dependencies and the detours pointing at it exactly as they were.

jest.mock("../../engine/engineWorkerClient", () => ({
  runEngineCalculation: jest.fn(),
}));
const runEngine = runEngineCalculation as jest.MockedFunction<
  typeof runEngineCalculation
>;

const TS = "2026-07-01T00:00:00.000Z";
const TRASHED_AT = "2026-07-02T00:00:00.000Z";

function row(id: string, overrides: Partial<Planner> = {}): Planner {
  return {
    id,
    title: id,
    parentId: null,
    plannerType: "task",
    isReady: true,
    isTriaged: true,
    duration: 60,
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
    priority: 5,
    userId: "u",
    color: null,
    locationId: null,
    useParentLocation: false,
    categoryId: null,
    createdAt: TS,
    updatedAt: TS,
    // As the server sends a row: every lifecycle column present.
    lifecycleState: "ACTIVE",
    archivedReason: null,
    pausedRemindAt: null,
    postponeCount: 0,
    parkPromptOptOut: false,
    trashedAt: null,
    ...overrides,
  };
}

const dep = (predecessorId: string, successorId: string): PlannerDependency => ({
  id: `${predecessorId}>${successorId}`,
  predecessorId,
  successorId,
  userId: "u",
  createdAt: TS,
  updatedAt: TS,
});

const queue: Queue = {
  id: "q",
  title: "q",
  sortOrder: 0,
  color: null,
  categoryId: null,
  userId: "u",
  createdAt: TS,
  updatedAt: TS,
  members: ["A", "B", "C"].map((plannerId, i) => ({
    id: `q-${plannerId}`,
    sortOrder: (i + 1) * 1024,
    queueId: "q",
    plannerId,
    userId: "u",
    createdAt: TS,
    updatedAt: TS,
  })),
};

// B is a goal in the middle of everything: a queue member between A and C,
// a dependency endpoint at its root and at a step, and a detour target of
// H's placeholder.
const planner: Planner[] = [
  row("A"),
  row("B", { plannerType: "goal", duration: 0 }),
  row("B1", {
    parentId: "B",
    sortOrder: 1024,
    isReady: null,
    completedStartTime: TS,
    completedEndTime: "2026-07-01T01:00:00.000Z",
  }),
  row("B2", { parentId: "B", sortOrder: 2048, isReady: null }),
  row("B3", { parentId: "B", sortOrder: 3072, isReady: null }),
  row("C"),
  row("E"),
  row("H", { plannerType: "goal", duration: 0 }),
  row("H-ph", { parentId: "H", sortOrder: 1024, linkedItemId: "B" }),
];
const dependencies = [dep("A", "B"), dep("B", "C"), dep("B2", "E")];

const source: SourceSnapshot = {
  planner,
  template: [],
  categories: [],
  queues: [queue],
  dependencies,
};

const edit = (current: SourceSnapshot, fn: (prev: Planner[]) => Planner[]) =>
  resolveSourceUpdate(current, { planner: fn });

const transitions: [string, (prev: Planner[]) => Planner[]][] = [
  ["pause", (prev) => pauseItem(prev, "B", "2026-08-01")],
  ["park", (prev) => parkItem(prev, "B")],
  ["archive", (prev) => archiveItem(prev, "B", "LET_GO")],
  ["trash", (prev) => trashItem(prev, "B", TRASHED_AT)],
];

describe("pruning keeps a non-active item's order", () => {
  it.each(transitions)(
    "%s keeps B's queue slot, dependencies and detour link",
    (_, setAside) => {
      const next = edit(source, setAside);

      expect(next.planner.find((p) => p.id === "B")?.lifecycleState).not.toBe(
        "ACTIVE",
      );
      expect(next.queues).toBe(source.queues);
      expect(next.dependencies).toBe(source.dependencies);
      expect(next.planner.find((p) => p.id === "H-ph")?.linkedItemId).toBe("B");
    },
  );

  it.each(transitions)(
    "%s then restore leaves every array as it was",
    (_, setAside) => {
      const asideSource = edit(source, setAside);
      // An unrelated edit while B is set aside runs the pruning again.
      const edited = edit(asideSource, (prev) =>
        prev.map((p) => (p.id === "A" ? { ...p, title: "A renamed" } : p)),
      );
      const restored = edit(edited, (prev) =>
        prev.map((p) => (p.id === "A" ? { ...p, title: "A" } : p)),
      );
      const back = edit(restored, (prev) => restoreItem(prev, "B"));

      expect(back.planner).toEqual(source.planner);
      expect(back.queues).toBe(source.queues);
      expect(back.dependencies).toBe(source.dependencies);
    },
  );

  it("a trashed step keeps its node-level dependency until it is restored", () => {
    const trashed = edit(source, (prev) => trashItem(prev, "B2", TRASHED_AT));
    expect(trashed.dependencies).toBe(source.dependencies);

    const back = edit(trashed, (prev) => restoreItem(prev, "B2"));
    expect(back.planner).toEqual(source.planner);
    expect(back.dependencies).toBe(source.dependencies);
  });
});

describe("the calendar thunk with a paused item", () => {
  beforeEach(() => {
    runEngine.mockReset();
    runEngine.mockResolvedValue({
      events: [],
      categoryEvents: [],
      travelEvents: [],
      messages: [],
      plannerScores: {},
    });
  });

  function setup() {
    const store = makeStore();
    store.dispatch(setUser({ id: "u" }));
    store.dispatch(hydrateSource(source));
    return store;
  }

  it("hands the engine the full arrays, non-active rows included", async () => {
    const store = setup();

    await store.dispatch(
      updateAllCalendarStates({
        planner: (prev) => pauseItem(prev, "B"),
        label: "pause",
      }),
    );

    const [request] = runEngine.mock.calls[runEngine.mock.calls.length - 1];
    const state = store.getState().calendarSource;
    expect(request.planner).toBe(state.planner);
    expect(request.planner.filter((p) => p.lifecycleState === "PAUSED")).toHaveLength(4);
    expect(request.options.queues).toBe(source.queues);
    expect(request.options.dependencies).toBe(source.dependencies);
  });

  it("undoing a pause brings the item back with everything it carried", async () => {
    const store = setup();

    await store.dispatch(
      updateAllCalendarStates({
        planner: (prev) => pauseItem(prev, "B"),
        label: "pause",
      }),
    );
    await store.dispatch(undoCalendarState());

    const state = store.getState().calendarSource;
    expect(state.planner).toEqual(source.planner);
    expect(state.queues).toBe(source.queues);
    expect(state.dependencies).toBe(source.dependencies);
  });
});
