import { makeStore } from "../../state/store";
import {
  resolveSourceUpdate,
  updateAllCalendarStates,
  refreshCalendarState,
  undoCalendarState,
  redoCalendarState,
} from "../../state/thunks/calendarThunks";
import {
  hydrateSource,
  type SourceSnapshot,
} from "../../state/slices/calendarSourceSlice";
import { hydrateEngineOutput } from "../../state/slices/engineOutputSlice";
import { hydrateExternalCalendar } from "../../state/slices/externalCalendarSlice";
import { setUser } from "../../state/slices/userSlice";
import { setStrategyWeights } from "../../state/slices/schedulingSettingsSlice";
import { runEngineCalculation } from "../../engine/engineWorkerClient";
import type {
  ExternalCalendarSource,
  ExternalEvent,
  Planner,
  PlannerDependency,
  SimpleEvent,
} from "../../contracts";

jest.mock("../../engine/engineWorkerClient", () => ({
  runEngineCalculation: jest.fn(),
}));

const runEngine = runEngineCalculation as jest.MockedFunction<
  typeof runEngineCalculation
>;
type EngineResult = NonNullable<Awaited<ReturnType<typeof runEngineCalculation>>>;

const task = (id: string, overrides: Partial<Planner> = {}): Planner =>
  ({
    id,
    title: id,
    plannerType: "task",
    parentId: null,
    isTriaged: true,
    recurrence: null,
    linkedItemId: null,
    ...overrides,
  }) as Planner;

const event = (id: string, start: string): SimpleEvent =>
  ({ id, start, end: start }) as unknown as SimpleEvent;

const dependency = (
  predecessorId: string,
  successorId: string,
): PlannerDependency =>
  ({
    id: `${predecessorId}>${successorId}`,
    predecessorId,
    successorId,
  }) as PlannerDependency;

const engineResult = (events: SimpleEvent[] = []): EngineResult =>
  ({
    events,
    categoryEvents: [],
    travelEvents: [],
    messages: [],
    plannerScores: {},
  });

// One enabled BUSY source with one timed event: the store derives a single
// busy block from it for every engine request.
const externalSource = {
  id: "source-1",
  enabled: true,
  mode: "BUSY",
  modeExceptions: null,
  locationId: null,
  locationExceptions: null,
} as ExternalCalendarSource;
const externalEvent = {
  id: "busy",
  sourceId: "source-1",
  userId: "user-1",
  uid: "uid-busy",
  title: "Busy",
  start: "2030-01-01T10:00:00.000Z",
  end: "2030-01-01T11:00:00.000Z",
  allDay: false,
} as ExternalEvent;

const emptySource: SourceSnapshot = {
  planner: [],
  template: [],
  categories: [],
  queues: [],
  dependencies: [],
};

function setup({
  source = {},
  calendar = [],
  userId = "user-1",
}: {
  source?: Partial<SourceSnapshot>;
  calendar?: SimpleEvent[];
  userId?: string | null;
} = {}) {
  const store = makeStore();
  store.dispatch(
    hydrateExternalCalendar({
      sources: [externalSource],
      events: [externalEvent],
    }),
  );
  if (userId) store.dispatch(setUser({ id: userId }));
  store.dispatch(hydrateSource({ ...emptySource, ...source }));
  store.dispatch(
    hydrateEngineOutput({
      calendar,
      categoryEvents: [],
      travelEvents: [],
      engineMessages: [],
    }),
  );
  return store;
}

const lastRequest = () => runEngine.mock.calls[runEngine.mock.calls.length - 1];

beforeEach(() => {
  runEngine.mockReset();
  runEngine.mockResolvedValue(engineResult());
});

describe("resolveSourceUpdate", () => {
  const a = task("a");
  const b = task("b");
  const current: SourceSnapshot = {
    ...emptySource,
    planner: [a, b],
    dependencies: [dependency("a", "b")],
  };

  it("returns every array by identity when nothing is updated", () => {
    const next = resolveSourceUpdate(current, {});
    expect(next.planner).toBe(current.planner);
    expect(next.template).toBe(current.template);
    expect(next.categories).toBe(current.categories);
    expect(next.queues).toBe(current.queues);
    expect(next.dependencies).toBe(current.dependencies);
  });

  it("applies a replacement array and a functional update", () => {
    const c = task("c");
    expect(resolveSourceUpdate(current, { planner: [c] }).planner).toEqual([c]);
    expect(
      resolveSourceUpdate(current, { planner: (prev) => [...prev, c] }).planner,
    ).toEqual([a, b, c]);
  });

  it("drops a dependency whose endpoint the same edit deleted", () => {
    const next = resolveSourceUpdate(current, { planner: [a] });
    expect(next.dependencies).toEqual([]);
  });

  it("clears a detour link whose target is gone", () => {
    const host = task("host", { parentId: "a", linkedItemId: "b" });
    const next = resolveSourceUpdate(
      { ...current, planner: [a, b, host] },
      { planner: (prev) => prev.filter((p) => p.id !== "b") },
    );
    expect(next.planner.find((p) => p.id === "host")?.linkedItemId).toBeNull();
  });
});

describe("updateAllCalendarStates", () => {
  it("commits the source before the engine answers", async () => {
    const oldCalendar = [event("old", "2020-01-01T10:00:00.000Z")];
    const newCalendar = [event("new", "2020-01-02T10:00:00.000Z")];
    const store = setup({ calendar: oldCalendar });
    let answer: (result: EngineResult) => void = () => {};
    runEngine.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );

    const planner = [task("a")];
    const pending = store.dispatch(
      updateAllCalendarStates({ planner, label: "add task" }),
    );

    expect(store.getState().calendarSource.planner).toBe(planner);
    expect(store.getState().engineOutput.calendar).toBe(oldCalendar);

    answer(engineResult(newCalendar));
    await pending;
    expect(store.getState().engineOutput.calendar).toBe(newCalendar);
  });

  it("chains consecutive functional updates off fresh state", async () => {
    const store = setup();
    const first = store.dispatch(
      updateAllCalendarStates({ planner: (prev) => [...prev, task("a")] }),
    );
    const second = store.dispatch(
      updateAllCalendarStates({ planner: (prev) => [...prev, task("b")] }),
    );
    await Promise.all([first, second]);

    expect(store.getState().calendarSource.planner.map((p) => p.id)).toEqual([
      "a",
      "b",
    ]);
  });

  it("records one labelled history entry per source change", async () => {
    const original = [task("a")];
    const store = setup({ source: { planner: original } });

    await store.dispatch(
      updateAllCalendarStates({ planner: [task("b")], label: "swap task" }),
    );

    const { past } = store.getState().calendarSource;
    expect(past).toHaveLength(1);
    expect(past[0].label).toBe("swap task");
    expect(past[0].planner).toBe(original);
  });

  it("lands a whole edit, history included, as one store update", () => {
    const a = task("a");
    const b = task("b");
    const store = setup({
      source: { planner: [a, b], dependencies: [dependency("a", "b")] },
    });
    runEngine.mockReturnValue(new Promise(() => {}));
    let updates = 0;
    store.subscribe(() => {
      updates += 1;
    });

    void store.dispatch(updateAllCalendarStates({ planner: [a] }));

    expect(updates).toBe(1);
    const { planner, dependencies, past } = store.getState().calendarSource;
    expect(planner).toEqual([a]);
    expect(dependencies).toEqual([]);
    expect(past).toHaveLength(1);
  });

  it("falls back to a generic label", async () => {
    const store = setup();
    await store.dispatch(updateAllCalendarStates({ planner: [task("a")] }));
    expect(store.getState().calendarSource.past[0].label).toBe("change");
  });

  it("records nothing for a regen that leaves the source untouched", async () => {
    const store = setup({ source: { planner: [task("a")] } });
    let updates = 0;
    store.subscribe(() => {
      updates += 1;
    });
    runEngine.mockResolvedValue(null);

    await store.dispatch(updateAllCalendarStates({}));

    expect(updates).toBe(0);
    expect(store.getState().calendarSource.past).toHaveLength(0);
    expect(runEngine).toHaveBeenCalledTimes(1);
  });

  it("records nothing when history is skipped", async () => {
    const store = setup();
    await store.dispatch(
      updateAllCalendarStates({ planner: [task("a")], history: "skip" }),
    );
    expect(store.getState().calendarSource.past).toHaveLength(0);
  });

  it("keeps the edit and skips the engine while the user id is missing", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const store = setup({ userId: null });
    const planner = [task("a")];

    await store.dispatch(updateAllCalendarStates({ planner }));

    expect(store.getState().calendarSource.planner).toBe(planner);
    expect(runEngine).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("leaves the engine output alone when the run was superseded", async () => {
    const calendar = [event("old", "2020-01-01T10:00:00.000Z")];
    const store = setup({ calendar });
    runEngine.mockResolvedValue(null);

    await store.dispatch(updateAllCalendarStates({ planner: [task("a")] }));

    expect(store.getState().engineOutput.calendar).toBe(calendar);
    expect(store.getState().engineOutput.lastEngineRunAt).toBeNull();
  });

  it("keeps the edit when the engine throws", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const store = setup();
    const planner = [task("a")];
    runEngine.mockImplementation(() => {
      throw new Error("engine blew up");
    });

    await expect(
      store.dispatch(updateAllCalendarStates({ planner })),
    ).resolves.toBeUndefined();

    expect(store.getState().calendarSource.planner).toBe(planner);
    expect(store.getState().toasts.items).toHaveLength(1);
    error.mockRestore();
  });

  it("builds the engine request from the resolved source and the store", async () => {
    const stored = [event("stored", "2020-01-01T10:00:00.000Z")];
    const override = [event("override", "2020-01-02T10:00:00.000Z")];
    const store = setup({ calendar: stored });
    store.dispatch(setStrategyWeights({ earliestSlot: 7 }));
    const planner = [task("a")];

    await store.dispatch(
      updateAllCalendarStates({
        planner,
        calendar: override,
        engineMode: "inline",
      }),
    );

    const [request, mode] = lastRequest();
    expect(mode).toBe("inline");
    expect(request.userId).toBe("user-1");
    expect(request.planner).toBe(planner);
    expect(request.prevCalendar).toBe(override);
    expect(request.options.strategyWeights?.earliestSlot).toBe(7);
    expect(request.options.externalBusyEvents?.map((e) => e.id)).toEqual([
      "busy",
    ]);
    // The override is engine input only; the stored calendar is engine output.
    expect(store.getState().engineOutput.calendar).not.toBe(override);
  });

  it("defaults to the stored calendar and the worker", async () => {
    const stored = [event("stored", "2020-01-01T10:00:00.000Z")];
    const store = setup({ calendar: stored });

    await store.dispatch(updateAllCalendarStates({}));

    const [request, mode] = lastRequest();
    expect(mode).toBe("worker");
    expect(request.prevCalendar).toBe(stored);
  });
});

describe("refreshCalendarState", () => {
  it("hands the engine only past placements of finished work", async () => {
    const past = "2020-01-01T10:00:00.000Z";
    const future = "2999-01-01T10:00:00.000Z";
    const done = task("done", {
      completedStartTime: past,
      completedEndTime: past,
    });
    const open = task("open");
    const store = setup({
      source: { planner: [done, open] },
      calendar: [
        event("done", past),
        event("open", past),
        event("done-later", future),
      ],
    });

    await store.dispatch(refreshCalendarState());

    const [request] = lastRequest();
    expect(request.prevCalendar.map((e) => e.id)).toEqual(["done"]);
    expect(store.getState().calendarSource.past).toHaveLength(0);
  });
});

describe("undo and redo", () => {
  it("restores the snapshot through the update path without recording it", async () => {
    const before = [task("a")];
    const after = [task("b")];
    const store = setup({ source: { planner: before } });
    await store.dispatch(
      updateAllCalendarStates({ planner: after, label: "swap task" }),
    );

    await store.dispatch(undoCalendarState());

    let state = store.getState();
    expect(state.calendarSource.planner).toBe(before);
    expect(state.calendarSource.past).toHaveLength(0);
    expect(state.calendarSource.future).toHaveLength(1);
    expect(state.toasts.items.map((t) => t.text)).toEqual([
      'Undid "swap task"',
    ]);

    await store.dispatch(redoCalendarState());

    state = store.getState();
    expect(state.calendarSource.planner).toBe(after);
    expect(state.calendarSource.past).toHaveLength(1);
    expect(state.calendarSource.future).toHaveLength(0);
    expect(state.toasts.items[1].text).toBe('Redid "swap task"');
    // Edit, undo, redo: three regens.
    expect(runEngine).toHaveBeenCalledTimes(3);
  });

  it("does nothing with an empty stack", async () => {
    const store = setup();
    await store.dispatch(undoCalendarState());
    await store.dispatch(redoCalendarState());
    expect(runEngine).not.toHaveBeenCalled();
    expect(store.getState().toasts.items).toHaveLength(0);
  });
});
