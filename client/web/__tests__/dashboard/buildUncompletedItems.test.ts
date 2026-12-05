import { buildUncompletedItems } from "@/app/(protected)/dashboard/_data/buildUncompletedItems";
import type { Category, Planner, SimpleEvent } from "@/types/prisma";

const USER_ID = "test-user";
const NOW = new Date(2026, 0, 10, 12, 0, 0);

function planner(overrides: Partial<Planner> & { id: string }): Planner {
  return {
    title: overrides.id,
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
    userId: USER_ID,
    color: null,
    locationId: null,
    useParentLocation: false,
    categoryId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function event(args: {
  id: string;
  start: Date;
  end: Date;
  completed?: boolean;
  eventType?: string;
}): SimpleEvent {
  return {
    id: args.id,
    title: args.id,
    start: args.start.toISOString(),
    end: args.end.toISOString(),
    duration: null,
    userId: USER_ID,
    rrule: null,
    backgroundColor: "#123456",
    borderColor: "",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    extendedProps: {
      id: `xp-${args.id}`,
      eventId: args.id,
      plannerType: "task",
      eventType: args.eventType ?? "planner",
      completedStartTime: args.completed ? args.start.toISOString() : null,
      completedEndTime: args.completed ? args.end.toISOString() : null,
      parentId: null,
    },
  } as unknown as SimpleEvent;
}

function category(id: string, name: string): Category {
  return { id, name, color: "#112233", parentId: null } as Category;
}

function build(
  planners: Planner[],
  calendar: SimpleEvent[],
  extra: {
    categories?: Category[];
    queueCategoryByRootId?: Map<string, string>;
  } = {},
) {
  const { recent, older } = buildSplit(planners, calendar, extra);
  return [...recent, ...older].sort(
    (x, y) => y.scheduledEnd.getTime() - x.scheduledEnd.getTime(),
  );
}

function buildSplit(
  planners: Planner[],
  calendar: SimpleEvent[],
  extra: {
    categories?: Category[];
    queueCategoryByRootId?: Map<string, string>;
    windowDays?: number;
  } = {},
) {
  return buildUncompletedItems({
    now: NOW,
    planners,
    categories: extra.categories ?? [],
    calendar,
    queueCategoryByRootId: extra.queueCategoryByRootId,
    windowDays: extra.windowDays,
  });
}

const at = (day: number, hour: number) => new Date(2026, 0, day, hour, 0, 0);

describe("buildUncompletedItems", () => {
  it("lists a past planner event whose item is not completed, with days ago", () => {
    const rows = build(
      [planner({ id: "t1" })],
      [event({ id: "t1", start: at(8, 9), end: at(8, 10) })],
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      plannerId: "t1",
      eventId: "t1",
      daysAgo: 2,
      kind: "task",
    });
  });

  it("skips future events, plans, completed items and non-planner events", () => {
    const rows = build(
      [
        planner({ id: "future" }),
        planner({ id: "plan", plannerType: "plan" }),
        planner({
          id: "done",
          completedStartTime: at(9, 9).toISOString(),
          completedEndTime: at(9, 10).toISOString(),
        }),
        planner({ id: "template" }),
      ],
      [
        event({ id: "future", start: at(10, 14), end: at(10, 15) }),
        event({ id: "plan", start: at(9, 9), end: at(9, 10) }),
        event({ id: "done", start: at(9, 9), end: at(9, 10) }),
        event({
          id: "template",
          start: at(9, 9),
          end: at(9, 10),
          eventType: "template",
        }),
      ],
    );

    expect(rows).toEqual([]);
  });

  it("lists a missed split-task chunk under its planner row", () => {
    const rows = build(
      [planner({ id: "split" })],
      [event({ id: "split|chunk:1", start: at(9, 9), end: at(9, 10) })],
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      plannerId: "split",
      eventId: "split|chunk:1",
      title: "split",
    });
  });

  it("does not list a frozen completed segment", () => {
    const rows = build(
      [planner({ id: "split" })],
      [
        event({
          id: "split|done:2026-01-09T09:00:00.000Z",
          start: at(9, 9),
          end: at(9, 10),
        }),
      ],
    );

    expect(rows).toEqual([]);
  });

  it("lists a missed recurring occurrence and skips a completed one", () => {
    const habit = planner({
      id: "habit",
      recurrence: JSON.stringify({ freq: "daily", interval: 1 }),
    });
    const rows = build(
      [habit],
      [
        event({
          id: "habit|2026-01-08T09:00",
          start: at(8, 9),
          end: at(8, 10),
        }),
        event({
          id: "habit|2026-01-09T09:00",
          start: at(9, 9),
          end: at(9, 10),
          completed: true,
        }),
      ],
    );

    expect(rows).toHaveLength(1);
    expect(rows[0].eventId).toBe("habit|2026-01-08T09:00");
  });

  it("gives an item with several missed events one row, for the latest miss", () => {
    const habit = planner({
      id: "habit",
      recurrence: JSON.stringify({ freq: "daily", interval: 1 }),
    });
    const split = planner({ id: "split" });
    const rows = build(
      [habit, split],
      [
        event({
          id: "habit|2026-01-07T09:00",
          start: at(7, 9),
          end: at(7, 10),
        }),
        event({
          id: "habit|2026-01-09T09:00",
          start: at(9, 9),
          end: at(9, 10),
        }),
        event({
          id: "habit|2026-01-08T09:00",
          start: at(8, 9),
          end: at(8, 10),
        }),
        event({ id: "split|chunk:1", start: at(8, 13), end: at(8, 14) }),
        event({ id: "split|chunk:2", start: at(9, 13), end: at(9, 14) }),
      ],
    );

    expect(rows.map((r) => [r.plannerId, r.eventId])).toEqual([
      ["split", "split|chunk:2"],
      ["habit", "habit|2026-01-09T09:00"],
    ]);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
  });

  it("sorts rows most recently missed first", () => {
    const rows = build(
      [planner({ id: "a" }), planner({ id: "b" })],
      [
        event({ id: "a", start: at(7, 9), end: at(7, 10) }),
        event({ id: "b", start: at(9, 9), end: at(9, 10) }),
      ],
    );

    expect(rows.map((r) => r.plannerId)).toEqual(["b", "a"]);
  });

  it("takes the category from the parent chain, then the queue default", () => {
    const planners = [
      planner({ id: "root", plannerType: "goal", categoryId: "c1" }),
      planner({ id: "child", parentId: "root" }),
      planner({ id: "queued" }),
    ];
    const rows = build(
      planners,
      [
        event({ id: "child", start: at(9, 9), end: at(9, 10) }),
        event({ id: "queued", start: at(8, 9), end: at(8, 10) }),
      ],
      {
        categories: [category("c1", "Work"), category("c2", "Chores")],
        queueCategoryByRootId: new Map([["queued", "c2"]]),
      },
    );

    expect(rows.map((r) => r.categoryName)).toEqual(["Work", "Chores"]);
  });

  describe("the Agenda window", () => {
    it("keeps rows ended within the window and returns older ones separately", () => {
      const { recent, older } = buildSplit(
        [
          planner({ id: "today" }),
          planner({ id: "edge" }),
          planner({ id: "old" }),
          planner({ id: "ancient" }),
        ],
        [
          event({ id: "today", start: at(10, 9), end: at(10, 10) }),
          event({ id: "edge", start: at(7, 9), end: at(7, 10) }),
          event({ id: "old", start: at(6, 9), end: at(6, 10) }),
          event({ id: "ancient", start: at(1, 9), end: at(1, 10) }),
        ],
      );

      expect(recent.map((r) => r.plannerId)).toEqual(["today", "edge"]);
      expect(older.map((r) => r.plannerId)).toEqual(["old", "ancient"]);
    });

    it("follows an explicit window", () => {
      const { recent, older } = buildSplit(
        [planner({ id: "a" }), planner({ id: "b" })],
        [
          event({ id: "a", start: at(9, 9), end: at(9, 10) }),
          event({ id: "b", start: at(8, 9), end: at(8, 10) }),
        ],
        { windowDays: 1 },
      );

      expect(recent.map((r) => r.plannerId)).toEqual(["a"]);
      expect(older.map((r) => r.plannerId)).toEqual(["b"]);
    });

    it("keeps the older rows most recent first", () => {
      const { older } = buildSplit(
        [planner({ id: "a" }), planner({ id: "b" })],
        [
          event({ id: "a", start: at(2, 9), end: at(2, 10) }),
          event({ id: "b", start: at(4, 9), end: at(4, 10) }),
        ],
      );

      expect(older.map((r) => r.plannerId)).toEqual(["b", "a"]);
    });

    it("names the goal a step belongs to", () => {
      const { recent } = buildSplit(
        [
          planner({ id: "g", plannerType: "goal", title: "Learn Spanish" }),
          planner({ id: "mid", parentId: "g", plannerType: "goal" }),
          planner({ id: "step", parentId: "mid" }),
          planner({ id: "loose" }),
        ],
        [
          event({ id: "step", start: at(9, 9), end: at(9, 10) }),
          event({ id: "loose", start: at(8, 9), end: at(8, 10) }),
        ],
      );

      expect(recent.find((r) => r.plannerId === "step")?.goalTitle).toBe(
        "Learn Spanish",
      );
      expect(
        recent.find((r) => r.plannerId === "loose")?.goalTitle,
      ).toBeUndefined();
    });
  });
});
