import { makeStore } from "../../state/store";
import {
  resolveSourceUpdate,
  updateAllCalendarStates,
  undoCalendarState,
  redoCalendarState,
} from "../../state/thunks/calendarThunks";
import {
  hydrateSource,
  type SourceSnapshot,
} from "../../state/slices/calendarSourceSlice";
import { hydrateEngineOutput } from "../../state/slices/engineOutputSlice";
import { setUser } from "../../state/slices/userSlice";
import { runEngineCalculation } from "../../engine/engineWorkerClient";
import { toggleSubtaskCompletion } from "../../domain/goal-handlers/subtaskCompletion";
import { lifecycleStateOf } from "../../domain/plannerLifecycle";
import { plannerIsCompleted } from "../../domain/plannerCompletion";
import type { Planner } from "../../contracts";

jest.mock("../../engine/engineWorkerClient", () => ({
  runEngineCalculation: jest.fn(),
}));

const runEngine = runEngineCalculation as jest.MockedFunction<
  typeof runEngineCalculation
>;

const row = (id: string, overrides: Partial<Planner> = {}): Planner =>
  ({
    id,
    title: id,
    plannerType: "task",
    parentId: null,
    isReady: true,
    isTriaged: true,
    recurrence: null,
    linkedItemId: null,
    duration: 30,
    completedStartTime: null,
    completedEndTime: null,
    completedSegments: null,
    ...overrides,
  }) as Planner;

const done = {
  completedStartTime: "2026-07-05T09:00:00.000Z",
  completedEndTime: "2026-07-05T10:00:00.000Z",
};

const emptySource: SourceSnapshot = {
  planner: [],
  template: [],
  categories: [],
  queues: [],
  dependencies: [],
};

function setup(planner: Planner[]) {
  const store = makeStore();
  store.dispatch(setUser({ id: "user-1" }));
  store.dispatch(hydrateSource({ ...emptySource, planner }));
  store.dispatch(
    hydrateEngineOutput({
      calendar: [],
      categoryEvents: [],
      travelEvents: [],
      engineMessages: [],
    }),
  );
  return store;
}

const goal = (store: ReturnType<typeof setup>) =>
  store.getState().calendarSource.planner.find((p) => p.id === "G")!;

beforeEach(() => {
  runEngine.mockReset();
  runEngine.mockResolvedValue(null);
});

describe("completion coupling in the central update", () => {
  it("archives a goal when its last step is completed, and undo brings it back active and incomplete", async () => {
    const store = setup([
      row("G", { plannerType: "goal" }),
      row("S1", { parentId: "G", ...done }),
      row("S2", { parentId: "G" }),
    ]);

    await store.dispatch(
      updateAllCalendarStates({
        planner: (prev) => toggleSubtaskCompletion(prev, "S2"),
        label: "complete S2",
      }),
    );
    expect(lifecycleStateOf(goal(store))).toBe("ARCHIVED");
    expect(goal(store).archivedReason).toBe("COMPLETED");
    expect(store.getState().calendarSource.past).toHaveLength(1);

    await store.dispatch(undoCalendarState());
    expect(lifecycleStateOf(goal(store))).toBe("ACTIVE");
    expect(plannerIsCompleted(goal(store))).toBe(false);
    const step = store
      .getState()
      .calendarSource.planner.find((p) => p.id === "S2")!;
    expect(plannerIsCompleted(step)).toBe(false);
    expect(lifecycleStateOf(step)).toBe("ACTIVE");

    await store.dispatch(redoCalendarState());
    expect(lifecycleStateOf(goal(store))).toBe("ARCHIVED");
  });

  it("an undo restores a snapshot as it was, even one a coupled edit would change", async () => {
    // A goal completed before goals archived: the first edit archives it,
    // and undoing that edit must give it back exactly.
    const loaded = [
      row("G", { plannerType: "goal", ...done }),
      row("S1", { parentId: "G", ...done }),
      row("T"),
    ];
    const store = setup(loaded);

    await store.dispatch(
      updateAllCalendarStates({
        planner: (prev) =>
          prev.map((p) => (p.id === "G" ? { ...p, notes: "n" } : p)),
        label: "edit notes",
      }),
    );
    expect(lifecycleStateOf(goal(store))).toBe("ARCHIVED");

    await store.dispatch(undoCalendarState());
    expect(store.getState().calendarSource.planner).toEqual(loaded);
    expect(lifecycleStateOf(goal(store))).toBe("ACTIVE");
  });

  it("resolveSourceUpdate keeps the store's array when a write changes nothing", () => {
    const planner = [row("G", { plannerType: "goal" }), row("S", { parentId: "G" })];
    const current: SourceSnapshot = { ...emptySource, planner };
    expect(resolveSourceUpdate(current, { planner: (prev) => prev }).planner).toBe(
      planner,
    );
  });
});
