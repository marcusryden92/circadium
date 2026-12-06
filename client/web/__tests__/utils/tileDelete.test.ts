import type { Planner, SimpleEvent } from "@/types/prisma";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";
import { handleClickDelete } from "@/utils/calendarEventHandlers";

function row(id: string, overrides: Partial<Planner> = {}): Planner {
  return {
    id,
    title: id,
    parentId: null,
    plannerType: "task",
    isReady: true,
    duration: 60,
    completedStartTime: null,
    completedEndTime: null,
    ...overrides,
  } as Planner;
}

function run(store: Planner[], calendar: SimpleEvent[], event: TileEvent) {
  let planner: Planner[] | undefined;
  let events: SimpleEvent[] | undefined;
  let label: string | undefined;
  const updateAll = jest.fn(
    (
      nextPlanner?: Planner[] | ((prev: Planner[]) => Planner[]),
      nextEvents?: SimpleEvent[] | ((prev: SimpleEvent[]) => SimpleEvent[]),
      _template?: unknown,
      _categories?: unknown,
      _queues?: unknown,
      _dependencies?: unknown,
      options?: { label?: string },
    ) => {
      planner =
        typeof nextPlanner === "function" ? nextPlanner(store) : nextPlanner;
      events =
        typeof nextEvents === "function" ? nextEvents(calendar) : nextEvents;
      label = options?.label;
    },
  );
  handleClickDelete(event, updateAll);
  jest.runAllTimers();
  return { planner: planner!, events: events!, label, updateAll };
}

const byId = (rows: Planner[], id: string) => rows.find((r) => r.id === id)!;

describe("deleting from a calendar tile", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("sends a task to Trash and drops its tile", () => {
    const store = [row("task"), row("other")];
    const calendar = [{ id: "task" }, { id: "other" }] as SimpleEvent[];
    const { planner, events, label } = run(store, calendar, {
      id: "task",
      title: "Task",
    } as TileEvent);

    expect(planner).toHaveLength(2);
    expect(byId(planner, "task").lifecycleState).toBe("TRASHED");
    expect(byId(planner, "task").trashedAt).toEqual(expect.any(String));
    expect(byId(planner, "other")).toBe(store[1]);
    expect(events.map((e) => e.id)).toEqual(["other"]);
    expect(label).toBe("delete “Task”");
  });

  it("sends the owning row of a chunk tile to Trash", () => {
    const store = [row("split")];
    const { planner } = run(store, [], {
      id: "split|chunk:1",
      title: "Split",
    } as TileEvent);
    expect(byId(planner, "split").lifecycleState).toBe("TRASHED");
  });

  it("sends a step to Trash and leaves its goal unready when no live step is left", () => {
    const store = [
      row("G", { plannerType: "goal" }),
      row("S", { parentId: "G", plannerType: "goal" }),
    ];
    const { planner } = run(store, [], { id: "S", title: "S" } as TileEvent);
    expect(byId(planner, "S").lifecycleState).toBe("TRASHED");
    expect(byId(planner, "G").isReady).toBe(false);
    expect(byId(planner, "G").lifecycleState ?? "ACTIVE").toBe("ACTIVE");
  });
});
