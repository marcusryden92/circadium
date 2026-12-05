import type { Planner, SimpleEvent } from "@/types/prisma";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";
import { handleClickCompleteTask } from "@/utils/calendarEventHandlers";

function row(id: string, overrides: Partial<Planner> = {}): Planner {
  return {
    id,
    title: id,
    parentId: null,
    plannerType: "task",
    duration: 60,
    completedStartTime: null,
    completedEndTime: null,
    ...overrides,
  } as Planner;
}

describe("completing a task from its tile", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-07-05T12:00:00.000Z"));
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("applies the completion to the store's whole array, so hidden rows are kept", () => {
    const store = [
      row("task"),
      row("paused", { lifecycleState: "PAUSED" }),
      row("trashed", { lifecycleState: "TRASHED" }),
    ];
    const calendar = [{ id: "task" }, { id: "other" }] as SimpleEvent[];
    const event = {
      id: "task",
      title: "task",
      start: new Date("2026-07-05T09:00:00.000Z"),
      end: new Date("2026-07-05T10:00:00.000Z"),
    } as TileEvent;
    let nextPlanner: Planner[] | undefined;
    let nextCalendar: SimpleEvent[] | undefined;
    const updateAll = jest.fn(
      (
        planner?: Planner[] | ((prev: Planner[]) => Planner[]),
        events?: SimpleEvent[] | ((prev: SimpleEvent[]) => SimpleEvent[]),
      ) => {
        nextPlanner = typeof planner === "function" ? planner(store) : planner;
        nextCalendar = typeof events === "function" ? events(calendar) : events;
      },
    );

    handleClickCompleteTask(event, false, () => {}, calendar, updateAll);
    jest.runAllTimers();

    expect(updateAll).toHaveBeenCalledTimes(1);
    expect(nextPlanner?.find((p) => p.id === "paused")).toBe(store[1]);
    expect(nextPlanner?.find((p) => p.id === "trashed")).toBe(store[2]);
    expect(nextPlanner?.find((p) => p.id === "task")).toMatchObject({
      completedStartTime: "2026-07-05T09:00:00.000Z",
      completedEndTime: "2026-07-05T10:00:00.000Z",
    });
    expect(nextCalendar?.map((e) => e.id)).toEqual(["other"]);
  });
});
