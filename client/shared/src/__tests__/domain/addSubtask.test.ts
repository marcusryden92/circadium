import type { Planner } from "../../contracts";
import { addSubtask } from "../../domain/goalPageHandlers";
import { calendarColors } from "../../domain/calendarColors";

const NOW = "2026-07-05T08:00:00.000Z";

function row(overrides: Partial<Planner>): Planner {
  return {
    id: "row",
    title: "Row",
    parentId: null,
    plannerType: "goal",
    isReady: true,
    isTriaged: true,
    duration: 0,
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
    userId: "user-1",
    color: "#123456",
    locationId: null,
    useParentLocation: false,
    categoryId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function runAddSubtask(
  planner: Planner[],
  task: Planner,
  taskDuration: number,
): { id: string | undefined; created: Planner | undefined } {
  let next: Planner[] = planner;
  const id = addSubtask({
    userId: "user-1",
    updatePlannerArray: (value) => {
      next = typeof value === "function" ? value(planner) : value;
    },
    task,
    taskDuration,
    taskTitle: "  Draft outline ",
    resetTaskState: () => {},
  });
  return { id, created: next.find((p) => p.id === id) };
}

describe("addSubtask", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(NOW));
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("appends the exact subtask row under a goal", () => {
    const goal = row({ id: "goal", priority: 6, color: "#abcdef" });
    const sibling = row({
      id: "sibling",
      parentId: "goal",
      plannerType: "task",
      sortOrder: 1024,
    });
    const { id, created } = runAddSubtask([goal, sibling], goal, 45);
    expect(typeof id).toBe("string");
    expect(created).toStrictEqual({
      title: "  Draft outline ",
      id,
      parentId: "goal",
      plannerType: "goal",
      isReady: true,
      isTriaged: true,
      duration: 45,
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
      sortOrder: 2048,
      completedStartTime: null,
      completedEndTime: null,
      priority: 6,
      color: "#abcdef",
      userId: "user-1",
      locationId: null,
      useParentLocation: true,
      categoryId: null,
      lifecycleState: "ACTIVE",
      archivedReason: null,
      pausedRemindAt: null,
      postponeCount: 0,
      parkPromptOptOut: false,
      trashedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
    });
  });

  it("floors a short duration and falls back to the first palette color and unready root", () => {
    const root = row({ id: "root", isReady: null, color: null });
    const { created } = runAddSubtask([root], root, 5);
    expect(created).toMatchObject({
      duration: 15,
      isReady: false,
      color: calendarColors[0],
      sortOrder: 1024,
    });
  });

  it("builds on the store's whole array, so hidden rows survive and keep their place", () => {
    const goal = row({ id: "goal" });
    const step = row({
      id: "step",
      parentId: "goal",
      plannerType: "task",
      sortOrder: 1024,
    });
    const trashedStep = row({
      id: "trashed-step",
      parentId: "goal",
      plannerType: "task",
      sortOrder: 2048,
      lifecycleState: "TRASHED",
      trashedAt: NOW,
    });
    const paused = row({ id: "paused", lifecycleState: "PAUSED" });
    const all = [goal, step, trashedStep, paused];
    let next: Planner[] = [];
    const id = addSubtask({
      userId: "user-1",
      updatePlannerArray: (value) => {
        next = typeof value === "function" ? value(all) : value;
      },
      task: goal,
      taskDuration: 30,
      taskTitle: "New step",
      resetTaskState: () => {},
    });
    expect(next.find((p) => p.id === "trashed-step")).toBe(trashedStep);
    expect(next.find((p) => p.id === "paused")).toBe(paused);
    expect(next.find((p) => p.id === id)?.sortOrder).toBe(3072);
  });

  it.each(["PAUSED", "PARKED"] as const)(
    "sets a step added to a %s item aside with it, at the root and under a step",
    (state) => {
      const goal = row({ id: "goal", lifecycleState: state });
      const step = row({
        id: "step",
        parentId: "goal",
        plannerType: "task",
        lifecycleState: state,
      });
      const active = row({ id: "active" });
      const all = [goal, step, active];

      const atRoot = runAddSubtask(all, goal, 30);
      expect(atRoot.created).toMatchObject({
        parentId: "goal",
        lifecycleState: state,
        trashedAt: null,
      });

      const underStep = runAddSubtask(all, step, 30);
      expect(underStep.created).toMatchObject({
        parentId: "step",
        lifecycleState: state,
        trashedAt: null,
      });
    },
  );

  it("reads the parent's state from the store, not from the row it was handed", () => {
    const stale = row({ id: "goal" });
    const stored = row({ id: "goal", lifecycleState: "PARKED" });
    const { created } = runAddSubtask([stored], stale, 30);
    expect(created?.lifecycleState).toBe("PARKED");
  });

  it("leaves a step added to an active item active", () => {
    const goal = row({ id: "goal" });
    const { created } = runAddSubtask([goal], goal, 30);
    expect(created?.lifecycleState).toBe("ACTIVE");
  });
});
