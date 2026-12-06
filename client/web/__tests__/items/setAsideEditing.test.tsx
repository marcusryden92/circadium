import React, { useMemo } from "react";
import { act, renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { makeStore, type AppStore } from "@circadium/shared/state/store";
import { hydrateSource } from "@circadium/shared/state/slices/calendarSourceSlice";
import { hydrateEngineOutput } from "@circadium/shared/state/slices/engineOutputSlice";
import { setUser } from "@circadium/shared/state/slices/userSlice";
import { runEngineCalculation } from "@circadium/shared/engine/engineWorkerClient";
import {
  activePlanner,
  lifecycleStateOf,
  restoreItem,
  resumeItem,
} from "@circadium/shared/domain/plannerLifecycle";
import {
  addSubtask,
  deleteGoal,
} from "@circadium/shared/domain/goalPageHandlers";
import {
  moveToEdge,
  moveToMiddle,
} from "@circadium/shared/domain/goal-handlers/moveItem";
import {
  setSubtaskCompletedAt,
  toggleSubtaskCompletion,
} from "@circadium/shared/domain/goal-handlers/subtaskCompletion";
import { plannerIsCompleted } from "@circadium/shared/domain/plannerCompletion";
import useCalendarStateActions from "@/hooks/useCalendarStateActions";
import { useAllPlanner } from "@/hooks/useCalendarData";
import { PlannerViewContext, usePlannerView } from "@/hooks/usePlannerView";
import { useItemHandlers } from "@/app/(protected)/items/[id]/_hooks/useItemHandlers";
import { useSubtaskEditor } from "@/app/(protected)/items/[id]/subtasks/_components/EditDrawer/_hooks/useSubtaskEditor";
import { itemViewRows } from "@/app/(protected)/items/[id]/_utils/itemLifecycle";
import type { Category, Planner } from "@/types/prisma";

// The writes a paused or parked item's detail page makes, run through the
// store's update thunk the way the page runs them. The store also holds
// another paused goal, a parked item, an archived and a trashed one, and a
// step trashed on its own: an edit built on a filtered read would drop them,
// and the sync would then delete them on the server.

jest.mock("@circadium/shared/engine/engineWorkerClient", () => ({
  runEngineCalculation: jest.fn(),
}));
const runEngine = runEngineCalculation as jest.MockedFunction<
  typeof runEngineCalculation
>;

let mockActions: ReturnType<typeof useCalendarStateActions>;
jest.mock("../../context/CalendarProvider", () => ({
  useCalendarActions: () => mockActions,
  useCalendarLookups: () => ({
    queueCategoryByRootId: new Map(),
    queueByPlannerId: new Map(),
  }),
  useCalendarUserId: () => "u",
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));
jest.mock("../../components/draggable/DraggableContext", () => ({
  useDraggableContext: () => ({ setFocusedTask: jest.fn() }),
}));
// Only its new-row title is read; the component itself needs the build's
// styles.
jest.mock("../../components/tasks/task-item-subcomponents/TaskHeader", () => ({
  NEW_SUBTASK_TITLE: "New subtask",
}));

const TS = "2026-11-01T00:00:00.000Z";
const TRASHED_AT = "2026-11-20T00:00:00.000Z";
const DEADLINE = "2026-12-31T00:00:00.000Z";
const done = {
  completedStartTime: "2026-11-30T09:00:00.000Z",
  completedEndTime: "2026-11-30T09:30:00.000Z",
};
const paused = { lifecycleState: "PAUSED" } as const;
const parked = { lifecycleState: "PARKED" } as const;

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
    userId: "u",
    color: null,
    locationId: null,
    useParentLocation: false,
    categoryId: null,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

// PG: a paused goal under way (PA done; PB with its own step PB1; PC open;
// PT trashed on its own before the pause). KG: a parked goal, KT a parked
// task. Around them: another paused goal, an active goal and task, an
// archived goal and a trashed task.
const storeRows = (): Planner[] => [
  row("PG", {
    plannerType: "goal",
    deadline: DEADLINE,
    pausedRemindAt: "2026-12-10T00:00:00.000Z",
    ...paused,
  }),
  row("PA", { parentId: "PG", sortOrder: 1024, ...done, ...paused }),
  row("PB", { parentId: "PG", plannerType: "goal", sortOrder: 2048, ...paused }),
  row("PB1", { parentId: "PB", sortOrder: 1024, ...paused }),
  row("PC", { parentId: "PG", sortOrder: 3072, ...paused }),
  row("PT", {
    parentId: "PG",
    sortOrder: 4096,
    lifecycleState: "TRASHED",
    trashedAt: TRASHED_AT,
  }),
  row("KG", { plannerType: "goal", deadline: DEADLINE, ...parked }),
  row("KA", { parentId: "KG", sortOrder: 1024, ...parked }),
  row("KB", { parentId: "KG", sortOrder: 2048, ...parked }),
  row("KT", parked),
  row("OG", { plannerType: "goal", deadline: DEADLINE, ...paused }),
  row("OS", { parentId: "OG", ...done, ...paused }),
  row("AG", { plannerType: "goal", deadline: DEADLINE }),
  row("AS", { parentId: "AG" }),
  row("T"),
  row("RG", {
    plannerType: "goal",
    lifecycleState: "ARCHIVED",
    archivedReason: "LET_GO",
  }),
  row("RS", { parentId: "RG", lifecycleState: "ARCHIVED" }),
  row("X", { lifecycleState: "TRASHED", trashedAt: TRASHED_AT }),
];

const category: Category = {
  id: "c1",
  name: "Home",
  locationId: "loc-home",
} as Category;

function setup() {
  const store = makeStore();
  store.dispatch(setUser({ id: "u" }));
  store.dispatch(
    hydrateSource({
      planner: storeRows(),
      template: [],
      categories: [category],
      queues: [],
      dependencies: [],
    }),
  );
  store.dispatch(
    hydrateEngineOutput({
      calendar: [],
      categoryEvents: [],
      travelEvents: [],
      engineMessages: [],
    }),
  );
  // The app's own setters over the store's thunk.
  mockActions = renderHook(() => useCalendarStateActions(store.dispatch))
    .result.current;
  const planners = () => store.getState().calendarSource.planner;
  const byId = (id: string) => planners().find((p) => p.id === id)!;
  return { store, planners, byId, actions: mockActions };
}

function subtreeIds(all: Planner[], rootId: string): Set<string> {
  const ids = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of all) {
      if (p.parentId && ids.has(p.parentId) && !ids.has(p.id)) {
        ids.add(p.id);
        grew = true;
      }
    }
  }
  return ids;
}

const activeIds = (all: Planner[]) =>
  activePlanner(all)
    .map((p) => p.id)
    .sort();

// A write on the item rooted at `rootId`: every row outside its tree is the
// same object as before, no row is gone, and nothing joins or leaves the
// active rows every other surface reads.
function expectOnlyItemTouched(
  before: Planner[],
  after: Planner[],
  rootId: string,
) {
  const tree = subtreeIds(before, rootId);
  const afterById = new Map(after.map((p) => [p.id, p]));
  for (const p of before) {
    expect(afterById.has(p.id)).toBe(true);
    if (!tree.has(p.id)) expect(afterById.get(p.id)).toBe(p);
  }
  expect(activeIds(after)).toEqual(activeIds(before));
}

// The page provides its rows to everything under it, as ItemDetailLayout
// does.
function pageWrapper(store: AppStore, itemId: string) {
  function ItemPageRows({ children }: { children: React.ReactNode }) {
    const all = useAllPlanner();
    const item = all.find((p) => p.id === itemId)!;
    const view = useMemo(() => itemViewRows(all, item), [all, item]);
    return (
      <PlannerViewContext.Provider value={view}>
        {children}
      </PlannerViewContext.Provider>
    );
  }
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <Provider store={store}>
        <ItemPageRows>{children}</ItemPageRows>
      </Provider>
    );
  };
}

beforeEach(() => {
  runEngine.mockReset();
  runEngine.mockResolvedValue(null);
});

describe("the rows a set-aside item's page reads", () => {
  it("are the item's own rows on top of the active ones, and the active rows elsewhere", () => {
    const { store } = setup();
    const onPage = renderHook(() => usePlannerView(), {
      wrapper: pageWrapper(store, "PG"),
    });
    expect(onPage.result.current.map((p) => p.id).sort()).toEqual(
      ["AG", "AS", "PA", "PB", "PB1", "PC", "PG", "T"].sort(),
    );
    const elsewhere = renderHook(() => usePlannerView(), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });
    expect(elsewhere.result.current.map((p) => p.id).sort()).toEqual(
      ["AG", "AS", "T"].sort(),
    );
  });
});

describe.each([
  ["paused", "PG", "PAUSED", "PC"],
  ["parked", "KG", "PARKED", "KB"],
] as const)("editing a %s item", (_label, rootId, state, stepId) => {
  it("writes every overview field on the item alone", () => {
    const { store, planners, byId, actions } = setup();
    const handlers = () => {
      const all = planners();
      const item = byId(rootId);
      return renderHook(() =>
        useItemHandlers(
          item,
          itemViewRows(all, item),
          actions.updatePlannerArray,
          () => actions.updateAll(),
          true,
          [category],
        ),
      ).result.current;
    };
    const writes: [string, (h: ReturnType<typeof handlers>) => void][] = [
      ["title", (h) => h.handleSaveTitle("Renamed")],
      ["priority", (h) => h.handleUpdateField("priority", 6)],
      ["notes", (h) => h.handleUpdateField("notes", "Some notes")],
      ["color", (h) => h.handleColorChange("#00aa00")],
      ["deadline", (h) => h.handleDateChange(new Date(2027, 0, 5))],
      ["category", (h) => h.handleCategoryChange("c1")],
      ["location", (h) => h.handleLocationChange("loc-work")],
      ["location override", (h) => h.handleToggleLocationOverride()],
      ["reset locations", (h) => h.confirmResetSubgoalLocations()],
    ];
    for (const [, write] of writes) {
      const h = handlers();
      const before = planners();
      act(() => write(h));
      expectOnlyItemTouched(before, planners(), rootId);
    }
    expect(byId(rootId)).toMatchObject({
      title: "Renamed",
      priority: 6,
      notes: "Some notes",
      color: "#00aa00",
      categoryId: "c1",
      locationId: "loc-work",
    });
    for (const id of subtreeIds(planners(), rootId)) {
      if (id === "PT") continue;
      expect(lifecycleStateOf(byId(id))).toBe(state);
    }
    expect(store.getState().calendarSource.planner).toBe(planners());
  });

  it("adds, nests, reorders, completes and deletes its steps on the item alone", () => {
    const { planners, byId, actions } = setup();
    const run = (write: () => void) => {
      const before = planners();
      act(write);
      expectOnlyItemTouched(before, planners(), rootId);
    };
    let added: string | undefined;
    let nested: string | undefined;
    run(() => {
      added = addSubtask({
        userId: "u",
        updatePlannerArray: actions.updatePlannerArray,
        task: byId(rootId),
        taskDuration: 30,
        taskTitle: "Added at the root",
        resetTaskState: () => {},
      });
    });
    run(() => {
      nested = addSubtask({
        userId: "u",
        updatePlannerArray: actions.updatePlannerArray,
        task: byId(stepId),
        taskDuration: 15,
        taskTitle: "Added under a step",
        resetTaskState: () => {},
      });
    });
    expect(byId(added!)).toMatchObject({ parentId: rootId, lifecycleState: state });
    expect(byId(nested!)).toMatchObject({ parentId: stepId, lifecycleState: state });

    const guard = { queues: [], dependencies: [] };
    run(() => {
      moveToEdge({
        planner: planners(),
        updatePlannerArray: actions.updatePlannerArray,
        currentlyClickedItem: { taskId: added!, taskTitle: "Added at the root" },
        targetId: stepId,
        mouseLocationInItem: "top",
        precedence: guard,
      });
    });
    run(() => {
      moveToMiddle({
        planner: planners(),
        updatePlannerArray: actions.updatePlannerArray,
        currentlyClickedItem: { taskId: added!, taskTitle: "Added at the root" },
        currentlyHoveredItem: stepId,
        precedence: guard,
      });
    });
    expect(byId(added!).parentId).toBe(stepId);

    run(() =>
      actions.updatePlannerArray(
        (prev) => toggleSubtaskCompletion(prev, nested!),
        "complete",
      ),
    );
    expect(plannerIsCompleted(byId(nested!))).toBe(true);

    run(() =>
      deleteGoal({
        updateAll: actions.updateAll,
        taskId: added!,
        title: "Added at the root",
      }),
    );
    expect(lifecycleStateOf(byId(added!))).toBe("TRASHED");
    expect(lifecycleStateOf(byId(stepId))).toBe(state);
  });

  it("edits, completes, duplicates and deletes a step from the edit drawer on the item alone", () => {
    const { store, planners, byId } = setup();
    const drawer = renderHook(({ task }) => useSubtaskEditor(task), {
      initialProps: { task: byId(stepId) },
      wrapper: pageWrapper(store, rootId),
    });
    const run = (write: (editor: typeof drawer.result.current) => void) => {
      drawer.rerender({ task: byId(stepId) });
      const before = planners();
      act(() => write(drawer.result.current));
      expectOnlyItemTouched(before, planners(), rootId);
    };

    expect(drawer.result.current.canPromote).toBe(false);
    run((editor) => editor.setDuration(45));
    run((editor) => editor.onDateInput("2027-01-05T10:00"));
    run((editor) => editor.toggleCompletion());
    expect(byId(stepId)).toMatchObject({ duration: 45, lifecycleState: state });
    expect(plannerIsCompleted(byId(stepId))).toBe(true);

    const beforeDuplicate = planners();
    run((editor) => editor.handleDuplicate());
    const copies = planners().filter(
      (p) => !beforeDuplicate.some((b) => b.id === p.id),
    );
    expect(copies).toHaveLength(1);
    expect(copies[0]).toMatchObject({ parentId: rootId, lifecycleState: state });

    run((editor) => editor.handleDelete());
    expect(lifecycleStateOf(byId(stepId))).toBe("TRASHED");
  });
});

describe("completing on a set-aside item", () => {
  it("checks off a parked task from its overview on the task alone", () => {
    const { planners, byId, actions } = setup();
    let before = planners();
    act(() =>
      actions.updatePlannerArray(
        (prev) => toggleSubtaskCompletion(prev, "KT"),
        "complete",
      ),
    );
    expectOnlyItemTouched(before, planners(), "KT");
    before = planners();
    act(() =>
      actions.updatePlannerArray(
        (prev) => setSubtaskCompletedAt(prev, "KT", "2026-12-01T10:00:00.000Z"),
        "completion time",
      ),
    );
    expectOnlyItemTouched(before, planners(), "KT");
    expect(byId("KT")).toMatchObject({
      completedEndTime: "2026-12-01T10:00:00.000Z",
      lifecycleState: "PARKED",
    });
  });

  it("completes a paused goal with its last open step and leaves it paused, and Resume then files it in the Archive as completed", () => {
    const { planners, byId, actions } = setup();
    const before = planners();
    for (const id of ["PB1", "PC"]) {
      act(() =>
        actions.updatePlannerArray(
          (prev) => toggleSubtaskCompletion(prev, id),
          "complete",
        ),
      );
    }
    expectOnlyItemTouched(before, planners(), "PG");
    expect(plannerIsCompleted(byId("PB"))).toBe(true);
    expect(plannerIsCompleted(byId("PG"))).toBe(true);
    for (const id of ["PG", "PA", "PB", "PB1", "PC"]) {
      expect(lifecycleStateOf(byId(id))).toBe("PAUSED");
    }
    expect(byId("PG").pausedRemindAt).toBe("2026-12-10T00:00:00.000Z");
    expect(lifecycleStateOf(byId("PT"))).toBe("TRASHED");

    act(() =>
      actions.updatePlannerArray((prev) => resumeItem(prev, "PG"), "resume"),
    );
    expect(byId("PG")).toMatchObject({
      lifecycleState: "ARCHIVED",
      archivedReason: "COMPLETED",
    });
    expect(lifecycleStateOf(byId("PT"))).toBe("TRASHED");
  });

  it("does the same for a parked goal on Restore", () => {
    const { planners, byId, actions } = setup();
    const before = planners();
    for (const id of ["KA", "KB"]) {
      act(() =>
        actions.updatePlannerArray(
          (prev) => toggleSubtaskCompletion(prev, id),
          "complete",
        ),
      );
    }
    expectOnlyItemTouched(before, planners(), "KG");
    expect(byId("KG")).toMatchObject({ lifecycleState: "PARKED" });
    expect(plannerIsCompleted(byId("KG"))).toBe(true);

    act(() =>
      actions.updatePlannerArray((prev) => restoreItem(prev, "KG"), "restore"),
    );
    expect(byId("KG")).toMatchObject({
      lifecycleState: "ARCHIVED",
      archivedReason: "COMPLETED",
    });
  });
});
