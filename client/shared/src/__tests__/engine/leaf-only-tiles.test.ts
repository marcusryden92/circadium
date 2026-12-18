import { generateCalendar } from "../../engine/calendarGeneration";
import { plannerIdFromEventId } from "../../domain/planRecurrence";
import type {
  EventTemplate,
  Planner,
  PlannerLifecycleState,
  SimpleEvent,
} from "../../contracts";

// Only leaves render. A row with children stands for its steps: its
// completion window is derived from theirs and spans the first step's start
// to the last one's end, so a tile of its own would cover every step between.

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

const completed = (start: string, end: string): Partial<Planner> => ({
  completedStartTime: start,
  completedEndTime: end,
});

function run(planners: Planner[], previousCalendar: SimpleEvent[] = []) {
  return generateCalendar(
    USER_ID,
    1,
    SLEEP_TEMPLATES,
    planners,
    previousCalendar,
    {
      categories: [],
      injectTravelEvents: false,
      previousEngineMessages: [],
    },
  );
}

const eventsOf = (events: SimpleEvent[], plannerId: string) =>
  events.filter((e) => plannerIdFromEventId(e.id) === plannerId);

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

describe("a goal's derived completion draws no tile", () => {
  // Both steps done yesterday, the goal's window derived from them.
  const finishedGoal = (
    state: PlannerLifecycleState = "ACTIVE",
  ): Planner[] => {
    const root = {
      lifecycleState: state,
      ...(state === "ARCHIVED" ? { archivedReason: "COMPLETED" as const } : {}),
    };
    return [
      makePlanner("goal", {
        plannerType: "goal",
        duration: 0,
        ...root,
        ...completed("2026-01-04T09:00:00.000Z", "2026-01-04T15:00:00.000Z"),
      }),
      makePlanner("goal-s1", {
        parentId: "goal",
        sortOrder: 1024,
        lifecycleState: state,
        ...completed("2026-01-04T09:00:00.000Z", "2026-01-04T10:00:00.000Z"),
      }),
      makePlanner("goal-s2", {
        parentId: "goal",
        sortOrder: 2048,
        lifecycleState: state,
        ...completed("2026-01-04T14:00:00.000Z", "2026-01-04T15:00:00.000Z"),
      }),
    ];
  };

  it.each<PlannerLifecycleState>(["ACTIVE", "ARCHIVED"])(
    "renders only the steps of a finished goal (%s)",
    (state) => {
      const { events } = run(finishedGoal(state));

      expect(eventsOf(events, "goal")).toEqual([]);
      expect(eventsOf(events, "goal-s1")).toHaveLength(1);
      expect(eventsOf(events, "goal-s2")).toHaveLength(1);
    },
  );

  it("renders no tile for a finished step group inside an open goal", () => {
    const rows = [
      makePlanner("project", { plannerType: "goal", duration: 0 }),
      makePlanner("project-a", {
        parentId: "project",
        plannerType: "goal",
        duration: 0,
        sortOrder: 1024,
        ...completed("2026-01-04T09:00:00.000Z", "2026-01-04T15:00:00.000Z"),
      }),
      makePlanner("project-a-1", {
        parentId: "project-a",
        sortOrder: 1024,
        ...completed("2026-01-04T09:00:00.000Z", "2026-01-04T10:00:00.000Z"),
      }),
      makePlanner("project-a-2", {
        parentId: "project-a",
        sortOrder: 2048,
        ...completed("2026-01-04T14:00:00.000Z", "2026-01-04T15:00:00.000Z"),
      }),
      makePlanner("project-b", { parentId: "project", sortOrder: 2048 }),
    ];

    const { events } = run(rows);

    expect(eventsOf(events, "project")).toEqual([]);
    expect(eventsOf(events, "project-a")).toEqual([]);
    expect(eventsOf(events, "project-a-1")).toHaveLength(1);
    expect(eventsOf(events, "project-a-2")).toHaveLength(1);
    expect(eventsOf(events, "project-b")).toHaveLength(1);
  });
});

describe("a past block of a row that has since gained steps", () => {
  // Placed yesterday as a task, never completed, then given a step.
  const oldBlock = pastTile(
    "grown",
    "2026-01-04T09:00:00.000Z",
    "2026-01-04T10:00:00.000Z",
  );
  const rows = [
    makePlanner("grown", { plannerType: "goal", duration: 0 }),
    makePlanner("grown-s1", { parentId: "grown", sortOrder: 1024 }),
  ];

  it("is dropped, and the row's steps schedule", () => {
    const { events } = run(rows, [oldBlock]);

    expect(eventsOf(events, "grown")).toEqual([]);
    expect(eventsOf(events, "grown-s1")).toHaveLength(1);
  });
});
