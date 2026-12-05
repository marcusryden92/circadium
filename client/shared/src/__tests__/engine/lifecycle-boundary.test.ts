import { generateCalendar } from "../../engine/calendarGeneration";
import { plannerIdFromEventId } from "../../domain/planRecurrence";
import { getScheduledLeafSequence } from "../../domain/goalPageHandlers";
import type {
  EngineMessage,
  EventTemplate,
  Planner,
  PlannerDependency,
  PlannerLifecycleState,
  Queue,
  SimpleEvent,
} from "../../contracts";

// The item lifecycle at the engine's input boundary: rows that are not active
// never schedule and leave no frozen tile behind, a goal archived as
// completed keeps its completed tiles, and queue, dependency and detour order
// runs through non-active items silently.

const FAKE_TODAY = new Date("2026-01-05T08:00:00"); // a Monday
const USER_ID = "test-user";
const TS = FAKE_TODAY.toISOString();

const SLEEP_TEMPLATES: EventTemplate[] = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
  id: `sleep-${d}`,
  title: "Sleep",
  startDay: d,
  startTime: "22:00",
  duration: 480,
  userId: USER_ID,
  color: null,
  locationId: null,
  createdAt: TS,
  updatedAt: TS,
})) as unknown as EventTemplate[];

function makePlanner(id: string, overrides: Partial<Planner> = {}): Planner {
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
    userId: USER_ID,
    color: null,
    locationId: null,
    useParentLocation: false,
    categoryId: null,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

// A ready goal with sequential steps `${id}-s1`, `${id}-s2`, ...
function makeGoal(
  id: string,
  stepCount: number,
  overrides: Partial<Planner> = {},
): Planner[] {
  const root = makePlanner(id, {
    plannerType: "goal",
    duration: 0,
    ...overrides,
  });
  const steps = Array.from({ length: stepCount }, (_, i) =>
    makePlanner(`${id}-s${i + 1}`, {
      parentId: id,
      sortOrder: (i + 1) * 1024,
      lifecycleState: overrides.lifecycleState,
    }),
  );
  return [root, ...steps];
}

// Stamps every row of an item, as the lifecycle transitions do.
function withState(
  rows: Planner[],
  state: PlannerLifecycleState,
  extra: Partial<Planner> = {},
): Planner[] {
  return rows.map((row) => ({
    ...row,
    lifecycleState: state,
    ...(row.parentId == null ? extra : {}),
  }));
}

function makeDependency(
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

function makeQueue(id: string, memberIds: string[]): Queue {
  return {
    id,
    title: id,
    sortOrder: 0,
    color: null,
    categoryId: null,
    userId: USER_ID,
    createdAt: TS,
    updatedAt: TS,
    members: memberIds.map((plannerId, i) => ({
      id: `${id}-m${i}`,
      sortOrder: (i + 1) * 1024,
      queueId: id,
      plannerId,
      userId: USER_ID,
      createdAt: TS,
      updatedAt: TS,
    })),
  };
}

function run(
  planners: Planner[],
  {
    dependencies = [],
    queues = [],
    previousCalendar = [],
  }: {
    dependencies?: PlannerDependency[];
    queues?: Queue[];
    previousCalendar?: SimpleEvent[];
  } = {},
) {
  return generateCalendar(
    USER_ID,
    1,
    SLEEP_TEMPLATES,
    planners,
    previousCalendar,
    {
      categories: [],
      injectTravelEvents: false,
      dependencies,
      queues,
      previousEngineMessages: [],
    },
  );
}

const startMs = (e: SimpleEvent) => new Date(e.start).getTime();
const endMs = (e: SimpleEvent) => new Date(e.end).getTime();

const eventsOf = (events: SimpleEvent[], plannerId: string) =>
  events.filter((e) => plannerIdFromEventId(e.id) === plannerId);

function eventFor(events: SimpleEvent[], plannerId: string): SimpleEvent {
  const found = eventsOf(events, plannerId);
  if (found.length === 0) throw new Error(`no event for ${plannerId}`);
  return found[0];
}

const orderMessages = (messages: EngineMessage[]) =>
  messages.filter(
    (m) =>
      m.type === "QUEUE_SEQUENCE_BROKEN" ||
      m.type === "DEPENDENCY_BROKEN" ||
      m.type === "SEQUENCE_PAST_HORIZON",
  );

// A past placement the engine froze on an earlier run.
function pastTile(plannerId: string, start: string, end: string): SimpleEvent {
  return {
    id: plannerId,
    userId: USER_ID,
    title: plannerId,
    start,
    end,
    backgroundColor: "#000000",
    borderColor: "",
    duration: null,
    rrule: null,
    extendedProps: {
      id: `ext-${plannerId}`,
      eventId: plannerId,
      plannerType: "task",
      eventType: "planner",
      parentId: null,
      completedStartTime: null,
      completedEndTime: null,
      trespassingStart: false,
      trespassingEnd: false,
    },
    createdAt: TS,
    updatedAt: TS,
  };
}

// An item that can only start on Thursday, so whatever is ordered after it
// visibly moves.
const LATE_START = "2026-01-08T00:00:00.000Z";
const late = (id: string) =>
  makePlanner(id, { earliestStartDate: LATE_START });

let consoleSpies: jest.SpyInstance[] = [];
beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ["queueMicrotask"] });
  jest.setSystemTime(FAKE_TODAY);
  consoleSpies = [
    jest.spyOn(console, "log").mockImplementation(() => {}),
    jest.spyOn(console, "warn").mockImplementation(() => {}),
    jest.spyOn(console, "info").mockImplementation(() => {}),
  ];
});
afterEach(() => {
  consoleSpies.forEach((s) => s.mockRestore());
  jest.useRealTimers();
});

describe("non-active rows at the engine boundary", () => {
  it.each<PlannerLifecycleState>(["PAUSED", "PARKED", "ARCHIVED", "TRASHED"])(
    "a %s task does not schedule",
    (state) => {
      const planner = [
        makePlanner("active"),
        makePlanner("hidden", { lifecycleState: state }),
      ];

      const { events, messages } = run(planner);

      expect(eventsOf(events, "active")).toHaveLength(1);
      expect(eventsOf(events, "hidden")).toEqual([]);
      expect(
        messages.filter((m) => JSON.stringify(m.payload).includes("hidden")),
      ).toEqual([]);
    },
  );

  it("a paused goal's steps do not schedule", () => {
    const planner = [
      ...withState(makeGoal("paused-goal", 2), "PAUSED"),
      ...makeGoal("live-goal", 1),
    ];

    const { events } = run(planner);

    expect(eventsOf(events, "paused-goal-s1")).toEqual([]);
    expect(eventsOf(events, "paused-goal-s2")).toEqual([]);
    expect(eventsOf(events, "live-goal-s1")).toHaveLength(1);
  });

  it("a live row under a paused root does not surface as an item of its own", () => {
    const [root, step] = makeGoal("paused-goal", 1);
    const planner = [{ ...root, lifecycleState: "PAUSED" as const }, step];

    const { events } = run(planner);

    expect(eventsOf(events, step.id)).toEqual([]);
  });

  it("a trashed step leaves the rest of its goal scheduling", () => {
    const [root, s1, s2, s3] = makeGoal("goal", 3);
    const planner = [root, s1, { ...s2, lifecycleState: "TRASHED" as const }, s3];

    const { events } = run(planner);

    expect(eventsOf(events, "goal-s1")).toHaveLength(1);
    expect(eventsOf(events, "goal-s2")).toEqual([]);
    expect(eventsOf(events, "goal-s3")).toHaveLength(1);
  });
});

describe("no orphan tile after a pause", () => {
  // A whole task placed yesterday and never completed is frozen as a past
  // tile while the task is active.
  const yesterday = pastTile(
    "missed",
    "2026-01-04T09:00:00.000Z",
    "2026-01-04T10:00:00.000Z",
  );

  it("keeps the frozen tile while the item is active", () => {
    const { events } = run([makePlanner("missed")], {
      previousCalendar: [yesterday],
    });

    expect(eventsOf(events, "missed")).toEqual([yesterday]);
  });

  it.each<PlannerLifecycleState>(["PAUSED", "PARKED", "ARCHIVED", "TRASHED"])(
    "drops it once the item is %s",
    (state) => {
      const { events } = run(
        [makePlanner("missed", { lifecycleState: state })],
        { previousCalendar: [yesterday] },
      );

      expect(eventsOf(events, "missed")).toEqual([]);
    },
  );

  it("drops the frozen tile of a step of a paused goal", () => {
    const goal = makeGoal("goal", 1);
    const stepTile = pastTile(
      "goal-s1",
      "2026-01-04T09:00:00.000Z",
      "2026-01-04T10:00:00.000Z",
    );

    const active = run(goal, { previousCalendar: [stepTile] });
    const paused = run(withState(goal, "PAUSED"), {
      previousCalendar: active.events,
    });

    expect(eventsOf(active.events, "goal-s1")).toEqual([stepTile]);
    expect(eventsOf(paused.events, "goal-s1")).toEqual([]);
  });
});

describe("a goal archived as completed keeps its history", () => {
  const completed = (start: string, end: string): Partial<Planner> => ({
    completedStartTime: start,
    completedEndTime: end,
  });
  // A finished goal: both steps done yesterday, the root derived from them.
  const finishedGoal = (): Planner[] => {
    const [root, s1, s2] = makeGoal("done-goal", 2);
    return [
      {
        ...root,
        ...completed("2026-01-04T09:00:00.000Z", "2026-01-04T12:00:00.000Z"),
      },
      { ...s1, ...completed("2026-01-04T09:00:00.000Z", "2026-01-04T10:00:00.000Z") },
      { ...s2, ...completed("2026-01-04T11:00:00.000Z", "2026-01-04T12:00:00.000Z") },
    ];
  };
  const completedTiles = (events: SimpleEvent[]) =>
    events
      .filter((e) => e.extendedProps?.completedEndTime)
      .sort((a, b) => a.id.localeCompare(b.id));

  it("renders the same completed tiles as while it was active", () => {
    const active = run(finishedGoal());
    const archived = run(
      withState(finishedGoal(), "ARCHIVED", { archivedReason: "COMPLETED" }),
      { previousCalendar: active.events },
    );

    expect(completedTiles(active.events).map((e) => e.id)).toEqual(
      expect.arrayContaining(["done-goal-s1", "done-goal-s2"]),
    );
    // Same tiles, same identity: nothing for the sync to write.
    expect(completedTiles(archived.events)).toEqual(
      completedTiles(active.events),
    );
  });

  it("a goal let go loses its tiles", () => {
    const { events } = run(
      withState(finishedGoal(), "ARCHIVED", { archivedReason: "LET_GO" }),
    );

    expect(completedTiles(events)).toEqual([]);
  });

  it("can only ever emit completed tiles, never schedule", () => {
    // Completed at the goal row only: one step is still open, and the item
    // also had a frozen past placement of that step.
    const [root, s1, s2] = makeGoal("done-goal", 2);
    const rows = withState(
      [
        {
          ...root,
          ...completed("2026-01-04T09:00:00.000Z", "2026-01-04T10:00:00.000Z"),
        },
        {
          ...s1,
          ...completed("2026-01-04T09:00:00.000Z", "2026-01-04T10:00:00.000Z"),
        },
        s2,
      ],
      "ARCHIVED",
      { archivedReason: "COMPLETED" },
    );
    const s2Tile = pastTile(
      "done-goal-s2",
      "2026-01-03T09:00:00.000Z",
      "2026-01-03T10:00:00.000Z",
    );

    const { events } = run(rows, { previousCalendar: [s2Tile] });

    expect(eventsOf(events, "done-goal-s1")).toHaveLength(1);
    expect(eventsOf(events, "done-goal-s1")[0].extendedProps?.completedEndTime)
      .toBe("2026-01-04T10:00:00.000Z");
    expect(eventsOf(events, "done-goal-s2")).toEqual([]);
  });

  it("an archived item that is ready and unfinished still does not schedule", () => {
    const { events } = run([
      makePlanner("archived-task", {
        lifecycleState: "ARCHIVED",
        archivedReason: "COMPLETED",
      }),
    ]);

    expect(eventsOf(events, "archived-task")).toEqual([]);
  });
});

describe("dependencies route through non-active items", () => {
  it("control: without the dependency C would start before A", () => {
    const { events } = run([late("A"), makePlanner("C")]);

    expect(startMs(eventFor(events, "C"))).toBeLessThan(
      startMs(eventFor(events, "A")),
    );
  });

  it("orders C after A when B between them is paused", () => {
    const planner = [
      late("A"),
      makePlanner("B", { lifecycleState: "PAUSED" }),
      makePlanner("C"),
    ];
    const dependencies = [makeDependency("A", "B"), makeDependency("B", "C")];

    const { events, messages } = run(planner, { dependencies });

    expect(eventsOf(events, "B")).toEqual([]);
    expect(startMs(eventFor(events, "C"))).toBeGreaterThanOrEqual(
      endMs(eventFor(events, "A")),
    );
    expect(orderMessages(messages)).toEqual([]);
  });

  it("carries order through a chain of non-active items", () => {
    const planner = [
      late("A"),
      makePlanner("B", { lifecycleState: "PAUSED" }),
      ...withState(makeGoal("D", 2), "PARKED"),
      makePlanner("C"),
    ];
    const dependencies = [
      makeDependency("A", "B"),
      makeDependency("B", "D"),
      makeDependency("D", "C"),
    ];

    const { events, messages } = run(planner, { dependencies });

    expect(startMs(eventFor(events, "C"))).toBeGreaterThanOrEqual(
      endMs(eventFor(events, "A")),
    );
    expect(orderMessages(messages)).toEqual([]);
  });

  it("joins every predecessor of a trashed item to its successor", () => {
    const planner = [
      makePlanner("A1"),
      late("A2"),
      makePlanner("B", { lifecycleState: "TRASHED", trashedAt: TS }),
      makePlanner("C"),
    ];
    const dependencies = [
      makeDependency("A1", "B"),
      makeDependency("A2", "B"),
      makeDependency("B", "C"),
    ];

    const { events, messages } = run(planner, { dependencies });

    const c = eventFor(events, "C");
    expect(startMs(c)).toBeGreaterThanOrEqual(endMs(eventFor(events, "A1")));
    expect(startMs(c)).toBeGreaterThanOrEqual(endMs(eventFor(events, "A2")));
    expect(orderMessages(messages)).toEqual([]);
  });

  it("routes a node-level dependency through a trashed step", () => {
    const [root, s1, s2, s3] = makeGoal("G", 3);
    const planner = [
      late("A"),
      root,
      s1,
      { ...s2, lifecycleState: "TRASHED" as const, trashedAt: TS },
      s3,
      makePlanner("C"),
    ];
    const dependencies = [makeDependency("A", "G-s2"), makeDependency("G-s2", "C")];

    const { events, messages } = run(planner, { dependencies });

    expect(eventsOf(events, "G-s2")).toEqual([]);
    expect(startMs(eventFor(events, "C"))).toBeGreaterThanOrEqual(
      endMs(eventFor(events, "A")),
    );
    expect(orderMessages(messages)).toEqual([]);
  });

  it("routes order entering and leaving a paused goal at different steps", () => {
    const planner = [
      late("A"),
      ...withState(makeGoal("P", 3), "PAUSED"),
      makePlanner("C"),
    ];
    const dependencies = [makeDependency("A", "P"), makeDependency("P-s2", "C")];

    const { events, messages } = run(planner, { dependencies });

    expect(startMs(eventFor(events, "C"))).toBeGreaterThanOrEqual(
      endMs(eventFor(events, "A")),
    );
    expect(orderMessages(messages)).toEqual([]);
  });

  it("does not order backwards through an earlier step of a paused goal", () => {
    // A gates step 2; step 1 comes before step 2, so C after step 1 says
    // nothing about A.
    const planner = [
      late("A"),
      ...withState(makeGoal("P", 2), "PAUSED"),
      makePlanner("C"),
    ];
    const dependencies = [
      makeDependency("A", "P-s2"),
      makeDependency("P-s1", "C"),
    ];

    const { events } = run(planner, { dependencies });

    expect(startMs(eventFor(events, "C"))).toBeLessThan(
      startMs(eventFor(events, "A")),
    );
  });

  it("is silent where a hidden prerequisite would have been loud", () => {
    // An unready goal as a prerequisite breaks the dependency loudly while it
    // is active; once paused it is simply out of the way.
    const unready = makeGoal("U", 1, { isReady: false });
    const planner = [...unready, makePlanner("C")];
    const dependencies = [makeDependency("U", "C")];

    const active = run(planner, { dependencies });
    const paused = run(
      [...withState(unready, "PAUSED"), makePlanner("C")],
      { dependencies },
    );

    expect(
      active.messages.filter((m) => m.type === "DEPENDENCY_BROKEN"),
    ).toHaveLength(1);
    expect(orderMessages(paused.messages)).toEqual([]);
    expect(eventsOf(paused.events, "C")).toHaveLength(1);
  });
});

describe("queues route through non-active items", () => {
  it("orders C after A when B between them in the queue is parked", () => {
    const planner = [
      late("A"),
      makePlanner("B", { lifecycleState: "PARKED" }),
      makePlanner("C"),
    ];

    const { events, messages } = run(planner, {
      queues: [makeQueue("q", ["A", "B", "C"])],
    });

    expect(eventsOf(events, "B")).toEqual([]);
    expect(startMs(eventFor(events, "C"))).toBeGreaterThanOrEqual(
      endMs(eventFor(events, "A")),
    );
    expect(orderMessages(messages)).toEqual([]);
  });

  it("does not break the queue loudly on a hidden member that could not place", () => {
    const planner = [
      makePlanner("A"),
      makePlanner("too-large", { duration: 100000 }),
      makePlanner("C"),
    ];
    const queues = [makeQueue("q", ["A", "too-large", "C"])];

    const active = run(planner, { queues });
    const paused = run(
      planner.map((p) =>
        p.id === "too-large" ? { ...p, lifecycleState: "PAUSED" as const } : p,
      ),
      { queues },
    );

    expect(
      active.messages.filter((m) => m.type === "QUEUE_SEQUENCE_BROKEN"),
    ).toHaveLength(1);
    expect(orderMessages(paused.messages)).toEqual([]);
  });

  it("carries queue order on into a dependency through a hidden member", () => {
    const planner = [
      late("A"),
      makePlanner("B", { lifecycleState: "PAUSED" }),
      makePlanner("C"),
    ];

    const { events, messages } = run(planner, {
      queues: [makeQueue("q", ["A", "B"])],
      dependencies: [makeDependency("B", "C")],
    });

    expect(startMs(eventFor(events, "C"))).toBeGreaterThanOrEqual(
      endMs(eventFor(events, "A")),
    );
    expect(orderMessages(messages)).toEqual([]);
  });
});

describe("detours route through non-active targets", () => {
  // Host goal: leaf-a, [placeholder -> target], leaf-b. Target goal: t1, t2.
  const buildDetour = (targetState: PlannerLifecycleState): Planner[] => {
    const host = makePlanner("host", { plannerType: "goal", duration: 0 });
    const leafA = makePlanner("leaf-a", { parentId: "host", sortOrder: 1024 });
    const placeholder = makePlanner("ph", {
      parentId: "host",
      duration: 15,
      sortOrder: 2048,
      linkedItemId: "target",
    });
    const leafB = makePlanner("leaf-b", { parentId: "host", sortOrder: 3072 });
    const target = withState(makeGoal("target", 2), targetState);
    return [host, leafA, placeholder, leafB, ...target];
  };

  it("splices nothing for a paused target and keeps the host scheduling", () => {
    const planner = buildDetour("PAUSED");

    const { events, messages } = run(planner);

    expect(eventsOf(events, "leaf-a")).toHaveLength(1);
    expect(eventsOf(events, "leaf-b")).toHaveLength(1);
    expect(eventsOf(events, "target-s1")).toEqual([]);
    expect(eventsOf(events, "target-s2")).toEqual([]);
    expect(eventsOf(events, "ph")).toEqual([]);
    expect(startMs(eventFor(events, "leaf-b"))).toBeGreaterThanOrEqual(
      endMs(eventFor(events, "leaf-a")),
    );
    expect(orderMessages(messages)).toEqual([]);
    // The engine reads the link and leaves it in place.
    expect(planner.find((p) => p.id === "ph")?.linkedItemId).toBe("target");
  });

  it("the detour enumerator skips a non-active target the planner still holds", () => {
    const planner = buildDetour("PARKED");

    expect(
      getScheduledLeafSequence(planner, "host").map((leaf) => leaf.id),
    ).toEqual(["leaf-a", "leaf-b"]);
    expect(
      getScheduledLeafSequence(buildDetour("ACTIVE"), "host").map(
        (leaf) => leaf.id,
      ),
    ).toEqual(["leaf-a", "target-s1", "target-s2", "leaf-b"]);
  });
});
