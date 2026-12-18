import { generateCalendar } from "../../engine/calendarGeneration";
import {
  isChunkEventId,
  serializeTaskSplitting,
} from "../../domain/taskSplitting";
import { plannerIdFromEventId } from "../../domain/planRecurrence";
import type { EventTemplate, Planner, SimpleEvent } from "../../contracts";

// A goal's gap between steps: consecutive direct children of a goal with
// childGapMinutes set start at least that long after the previous child ends
// (a split child's last chunk included). The gap is the goal's own — a nested
// goal is untouched unless it sets one — and it holds after a step completed
// just now, across a step that could not place, and around a detour splice.

const FAKE_TODAY = new Date("2026-01-05T08:00:00"); // a Monday
const USER_ID = "test-user";

const SLEEP_TEMPLATES: EventTemplate[] = [0, 1, 2, 3, 4, 5, 6].map((d) => ({
  id: `sleep-${d}`,
  title: "Sleep",
  startDay: d,
  startTime: "22:00",
  duration: 480,
  userId: USER_ID,
  color: null,
  locationId: null,
  createdAt: FAKE_TODAY.toISOString(),
  updatedAt: FAKE_TODAY.toISOString(),
})) as unknown as EventTemplate[];

function makePlanner(id: string, overrides: Partial<Planner>): Planner {
  const ts = FAKE_TODAY.toISOString();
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
    childGapMinutes: null,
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
    createdAt: ts,
    updatedAt: ts,
    ...overrides,
  };
}

function run(planners: Planner[], previousCalendar: SimpleEvent[] = []) {
  return generateCalendar(
    USER_ID,
    1,
    SLEEP_TEMPLATES,
    planners,
    previousCalendar,
    { categories: [], injectTravelEvents: false },
  );
}

// Every event a planner placed (whole block or chunks), in time order.
function placementsOf(events: SimpleEvent[], plannerId: string): SimpleEvent[] {
  return events
    .filter(
      (e) =>
        e.id === plannerId ||
        (isChunkEventId(e.id) && plannerIdFromEventId(e.id) === plannerId),
    )
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}

function firstStartMs(events: SimpleEvent[], plannerId: string): number {
  const placed = placementsOf(events, plannerId);
  if (placed.length === 0) throw new Error(`nothing placed for ${plannerId}`);
  return new Date(placed[0].start).getTime();
}

function lastEndMs(events: SimpleEvent[], plannerId: string): number {
  const placed = placementsOf(events, plannerId);
  if (placed.length === 0) throw new Error(`nothing placed for ${plannerId}`);
  return Math.max(...placed.map((e) => new Date(e.end).getTime()));
}

// Minutes between the end of one planner's placements and the start of the
// next one's.
function gapMinutes(events: SimpleEvent[], fromId: string, toId: string): number {
  return (firstStartMs(events, toId) - lastEndMs(events, fromId)) / 60000;
}

const goal = (id: string, overrides: Partial<Planner> = {}) =>
  makePlanner(id, { plannerType: "goal", duration: 0, ...overrides });

const step = (id: string, parentId: string, sortOrder: number, overrides: Partial<Planner> = {}) =>
  makePlanner(id, { parentId, sortOrder, duration: 60, ...overrides });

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

describe("gap between steps", () => {
  it("places consecutive children close together when no gap is set", () => {
    const { events } = run([
      goal("root"),
      step("a", "root", 1024),
      step("b", "root", 2048),
    ]);

    expect(gapMinutes(events, "a", "b")).toBeGreaterThanOrEqual(0);
    expect(gapMinutes(events, "a", "b")).toBeLessThan(90);
  });

  it("holds the goal's gap between every pair of consecutive children", () => {
    const { events } = run([
      goal("root", { childGapMinutes: 90 }),
      step("a", "root", 1024),
      step("b", "root", 2048),
      step("c", "root", 3072),
    ]);

    expect(gapMinutes(events, "a", "b")).toBeGreaterThanOrEqual(90);
    expect(gapMinutes(events, "b", "c")).toBeGreaterThanOrEqual(90);
  });

  it("holds the gap from a split child's last chunk to the next child's first chunk", () => {
    const splitting = serializeTaskSplitting({
      minMinutes: 30,
      maxMinutes: 30,
      maxMinutesPerDay: null,
      minSpacingMinutes: 60,
    });
    const { events } = run([
      goal("root", { childGapMinutes: 60 }),
      step("a", "root", 1024, { duration: 90, splitting }),
      step("b", "root", 2048, { duration: 90, splitting }),
    ]);

    const chunksA = placementsOf(events, "a");
    const chunksB = placementsOf(events, "b");
    expect(chunksA).toHaveLength(3);
    expect(chunksB).toHaveLength(3);
    expect(gapMinutes(events, "a", "b")).toBeGreaterThanOrEqual(60);
  });

  it("does not carry a goal's gap down into a nested goal", () => {
    const { events } = run([
      goal("root", { childGapMinutes: 90 }),
      goal("nested", { parentId: "root", sortOrder: 1024 }),
      step("n1", "nested", 1024),
      step("n2", "nested", 2048),
      step("b", "root", 2048),
    ]);

    expect(gapMinutes(events, "n1", "n2")).toBeLessThan(90);
    expect(gapMinutes(events, "n2", "b")).toBeGreaterThanOrEqual(90);
  });

  it("applies a nested goal's own gap between its own children only", () => {
    const { events } = run([
      goal("root"),
      goal("nested", { parentId: "root", sortOrder: 1024, childGapMinutes: 120 }),
      step("n1", "nested", 1024),
      step("n2", "nested", 2048),
      step("b", "root", 2048),
    ]);

    expect(gapMinutes(events, "n1", "n2")).toBeGreaterThanOrEqual(120);
    expect(gapMinutes(events, "n2", "b")).toBeLessThan(120);
  });

  it("holds the gap after a step that was completed just now", () => {
    const { events } = run([
      goal("root", { childGapMinutes: 60 }),
      step("a", "root", 1024, {
        completedStartTime: new Date("2026-01-05T07:00:00").toISOString(),
        completedEndTime: FAKE_TODAY.toISOString(),
      }),
      step("b", "root", 2048),
    ]);

    expect(firstStartMs(events, "b")).toBeGreaterThanOrEqual(
      FAKE_TODAY.getTime() + 60 * 60000,
    );
  });

  it("owes one gap, not two, across a step that cannot be placed", () => {
    const { events } = run([
      goal("root", { childGapMinutes: 60 }),
      step("a", "root", 1024),
      step("too-big", "root", 2048, { duration: 2000 }),
      step("c", "root", 3072),
    ]);

    expect(placementsOf(events, "too-big")).toHaveLength(0);
    expect(gapMinutes(events, "a", "c")).toBeGreaterThanOrEqual(60);
    expect(gapMinutes(events, "a", "c")).toBeLessThan(120);
  });

  it("uses the host's gap into and out of a detour splice, and the target's own inside it", () => {
    const { events } = run([
      goal("host", { childGapMinutes: 60 }),
      step("h1", "host", 1024),
      step("ph", "host", 2048, { duration: 15, linkedItemId: "target" }),
      step("h2", "host", 3072),
      goal("target"),
      step("t1", "target", 1024),
      step("t2", "target", 2048),
    ]);

    expect(gapMinutes(events, "h1", "t1")).toBeGreaterThanOrEqual(60);
    expect(gapMinutes(events, "t1", "t2")).toBeLessThan(60);
    expect(gapMinutes(events, "t2", "h2")).toBeGreaterThanOrEqual(60);
  });
});
