import { makeStore } from "@circadium/shared/state/store";
import { updateAllCalendarStates } from "@circadium/shared/state/thunks/calendarThunks";
import {
  hydrateSource,
  type SourceSnapshot,
} from "@circadium/shared/state/slices/calendarSourceSlice";
import { hydrateEngineOutput } from "@circadium/shared/state/slices/engineOutputSlice";
import { setUser } from "@circadium/shared/state/slices/userSlice";
import { runEngineCalculation } from "@circadium/shared/engine/engineWorkerClient";
import type { UpdateAllFn } from "@circadium/shared/calendar-core/eventHandlers";
import {
  activePlanner,
  archiveItem,
  lifecycleStateOf,
  parkItem,
  pauseItem,
  trashItem,
} from "@circadium/shared/domain/plannerLifecycle";
import { restoreSubtrees } from "@circadium/shared/domain/plannerBulkActions";
import { getPlannerAndCalendarForCompletedTask } from "@circadium/shared/domain/goal-handlers/completeFromTile";
import type { LifecycleView } from "@circadium/shared/domain/plannerStatus";
import { handlePostponeTask } from "@/utils/calendarEventHandlers";
import { buildLifecycleBar } from "@/app/(protected)/dashboard/_data/buildLifecycleBar";
import { decideDrop } from "@/app/(protected)/dashboard/_data/dropDecision";
import { buildLifecycleRows } from "@/app/(protected)/library/_lib/lifecycleRows";
import {
  remindAtFromDayKey,
  setPausedReminder,
} from "@/app/(protected)/items/[id]/_utils/itemLifecycle";
import { planArchiveSweep } from "@/hooks/useArchiveSweepOnLoad";
import type { Planner, SimpleEvent } from "@/types/prisma";

// The surfaces' own write paths, run through the store's update thunk the
// way the app runs them, and read back the way the dashboard, the library
// and every active-only surface read them.

jest.mock("@circadium/shared/engine/engineWorkerClient", () => ({
  runEngineCalculation: jest.fn(),
}));
const runEngine = runEngineCalculation as jest.MockedFunction<
  typeof runEngineCalculation
>;

const TS = "2026-11-01T00:00:00.000Z";
const done = {
  completedStartTime: "2026-12-01T09:00:00.000Z",
  completedEndTime: "2026-12-01T10:00:00.000Z",
};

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

const goalWithOpenStep = (): Planner[] => [
  row("G", { plannerType: "goal", deadline: "2026-12-31T00:00:00.000Z" }),
  row("s1", { parentId: "G", sortOrder: 1024, ...done }),
  row("s2", { parentId: "G", sortOrder: 2048 }),
  row("T"),
];

const tile = (id: string): SimpleEvent =>
  ({
    id,
    title: id,
    start: "2026-12-02T09:00:00.000Z",
    end: "2026-12-02T09:30:00.000Z",
  }) as unknown as SimpleEvent;

function setup(planner: Planner[], calendar: SimpleEvent[] = []) {
  const store = makeStore();
  store.dispatch(setUser({ id: "u" }));
  const source: SourceSnapshot = {
    planner,
    template: [],
    categories: [],
    queues: [],
    dependencies: [],
  };
  store.dispatch(hydrateSource(source));
  store.dispatch(
    hydrateEngineOutput({
      calendar,
      categoryEvents: [],
      travelEvents: [],
      engineMessages: [],
    }),
  );
  // The app's updateAll, over the store's thunk.
  const updateAll: UpdateAllFn = (
    planner,
    calendar,
    template,
    categories,
    queues,
    dependencies,
    options,
  ) =>
    void store.dispatch(
      updateAllCalendarStates({
        planner,
        calendar,
        template,
        categories,
        queues,
        dependencies,
        label: options?.label,
      }),
    );
  const planners = () => store.getState().calendarSource.planner;
  const byId = (id: string) => planners().find((p) => p.id === id)!;
  return { store, updateAll, planners, byId };
}

const libraryRows = (planner: Planner[], view: LifecycleView) =>
  buildLifecycleRows(planner, view, { search: "", typeFilter: "all" });

beforeEach(() => {
  runEngine.mockReset();
  runEngine.mockResolvedValue(null);
});

describe("the lifecycle pieces fit", () => {
  it("pausing from item detail with a reminder brings the reminder bar on its date", () => {
    const { updateAll, planners } = setup([
      row("T", { recurrence: JSON.stringify({ freq: "daily", interval: 1 }) }),
    ]);
    updateAll((prev) => pauseItem(prev, "T"));
    updateAll((prev) =>
      setPausedReminder(prev, "T", remindAtFromDayKey("2026-12-10")),
    );
    expect(activePlanner(planners()).map((p) => p.id)).toEqual([]);
    expect(libraryRows(planners(), "paused").map((r) => r.item.id)).toEqual([
      "T",
    ]);

    const barOn = (day: number) =>
      buildLifecycleBar({
        now: new Date(2026, 11, day, 8, 0),
        planners: planners(),
        olderCount: 0,
      });
    expect(barOn(9)).toBeNull();
    expect(barOn(10)).toMatchObject({
      kind: "pausedReminder",
      plannerId: "T",
      text: "You paused “T” until today.",
    });
    expect(barOn(12)?.text).toBe("You paused “T” until Dec 10.");
  });

  it("three postpones of a step bring the park bar for its item", () => {
    const { updateAll, planners, store } = setup(goalWithOpenStep(), [
      tile("s2"),
      tile("T"),
    ]);
    const bar = () =>
      buildLifecycleBar({
        now: new Date(2026, 11, 5, 12, 0),
        planners: planners(),
        olderCount: 0,
      });
    for (let i = 0; i < 3; i++) {
      expect(bar()).toBeNull();
      handlePostponeTask(
        { id: "s2", title: "s2" },
        store.getState().engineOutput.calendar,
        updateAll,
      );
    }
    expect(bar()).toMatchObject({ kind: "park", plannerId: "G" });
    updateAll((prev) => parkItem(prev, "G"));
    expect(bar()).toBeNull();
    expect(libraryRows(planners(), "parking-lot").map((r) => r.item.id)).toEqual(
      ["G"],
    );
  });

  it("completing the last open step from the dashboard archives the goal as done", () => {
    const { updateAll, planners, byId } = setup(goalWithOpenStep());
    updateAll(
      (prev) =>
        getPlannerAndCalendarForCompletedTask(prev, [], {
          id: "s2",
          start: new Date("2026-12-02T09:00:00.000Z"),
          end: new Date("2026-12-02T09:30:00.000Z"),
        })?.manuallyUpdatedTaskArray ?? prev,
    );
    expect(lifecycleStateOf(byId("G"))).toBe("ARCHIVED");
    const archive = libraryRows(planners(), "archive");
    expect(archive.map((r) => r.item.id)).toEqual(["G"]);
    expect(archive[0].archivedReason).toBe("COMPLETED");
    expect(activePlanner(planners()).map((p) => p.id)).toEqual(["T"]);
  });

  it("dropping the last open step from the dashboard archives the goal as done", () => {
    const { updateAll, planners, byId } = setup(goalWithOpenStep());
    const decision = decideDrop({ plannerId: "s2", eventId: "s2" }, planners());
    expect(decision).toEqual({ kind: "trash", itemId: "s2" });
    updateAll((prev) => trashItem(prev, "s2", "2026-12-05T12:00:00.000Z"));
    expect(lifecycleStateOf(byId("s2"))).toBe("TRASHED");
    expect(byId("G").archivedReason).toBe("COMPLETED");
    expect(libraryRows(planners(), "archive").map((r) => r.item.id)).toEqual([
      "G",
    ]);
  });

  it.each([
    ["paused", (p: Planner[]) => pauseItem(p, "G")],
    ["parking-lot", (p: Planner[]) => parkItem(p, "G")],
    ["archive", (p: Planner[]) => archiveItem(p, "G", "LET_GO")],
    ["trash", (p: Planner[]) => trashItem(p, "G", "2026-12-05T12:00:00.000Z")],
  ] as const)(
    "Restore from the %s view returns the item to every surface",
    (view, setAside) => {
      const { updateAll, planners } = setup(goalWithOpenStep());
      const before = planners();
      updateAll(setAside);
      expect(libraryRows(planners(), view).map((r) => r.item.id)).toEqual([
        "G",
      ]);
      expect(activePlanner(planners()).map((p) => p.id)).toEqual(["T"]);

      updateAll((prev) => restoreSubtrees(prev, ["G"]));
      expect(libraryRows(planners(), view)).toEqual([]);
      expect(activePlanner(planners()).map((p) => p.id)).toEqual(
        before.map((p) => p.id),
      );
    },
  );

  it("Restore from the Archive reopens a completed goal, and neither a write nor the load sweep archives it again", () => {
    const { updateAll, planners, byId } = setup(goalWithOpenStep());
    updateAll(
      (prev) =>
        getPlannerAndCalendarForCompletedTask(prev, [], {
          id: "s2",
          start: new Date("2026-12-02T09:00:00.000Z"),
          end: new Date("2026-12-02T09:30:00.000Z"),
        })?.manuallyUpdatedTaskArray ?? prev,
    );
    expect(byId("G").archivedReason).toBe("COMPLETED");
    updateAll((prev) => restoreSubtrees(prev, ["G"]));
    expect(lifecycleStateOf(byId("G"))).toBe("ACTIVE");
    expect(byId("G").completedEndTime).toBeNull();
    expect(byId("s2").completedEndTime).not.toBeNull();
    expect(planArchiveSweep(planners())).toBeNull();
  });
});
