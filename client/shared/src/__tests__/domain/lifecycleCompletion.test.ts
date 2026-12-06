import type { Planner } from "../../contracts";
import {
  archiveCompletedGoals,
  coupleCompletionAndLifecycle,
} from "../../domain/lifecycleCompletion";
import {
  archiveItem,
  lifecycleStateOf,
  restoreItem,
  trashItem,
} from "../../domain/plannerLifecycle";
import { plannerIsCompleted } from "../../domain/plannerCompletion";
import {
  recomputeAncestorCompletion,
  toggleSubtaskCompletion,
} from "../../domain/goal-handlers/subtaskCompletion";
import { deleteGoal } from "../../domain/goalPageHandlers";

const TS = "2026-07-01T00:00:00.000Z";
const DONE_START = "2026-07-05T09:00:00.000Z";
const DONE_END = "2026-07-05T10:00:00.000Z";
const TRASHED_AT = "2026-07-10T12:00:00.000Z";

function row(id: string, overrides: Partial<Planner> = {}): Planner {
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

const done = { completedStartTime: DONE_START, completedEndTime: DONE_END };

// Goal G: S1 done, S2 open. An unrelated task T.
function goalWithOpenStep(): Planner[] {
  return [
    row("G", { plannerType: "goal", deadline: "2026-08-01T00:00:00.000Z" }),
    row("S1", { parentId: "G", ...done }),
    row("S2", { parentId: "G" }),
    row("T"),
  ];
}

const byId = (planner: Planner[], id: string): Planner =>
  planner.find((p) => p.id === id)!;

// One write through the coupling, as the central update applies it.
const write = (prev: Planner[], edit: (p: Planner[]) => Planner[]) =>
  coupleCompletionAndLifecycle(prev, edit(prev));

describe("coupleCompletionAndLifecycle", () => {
  it("returns the written array itself when nothing coupled changes", () => {
    const prev = goalWithOpenStep();
    const renamed = prev.map((p) =>
      p.id === "T" ? { ...p, title: "renamed" } : p,
    );
    expect(coupleCompletionAndLifecycle(prev, renamed)).toBe(renamed);
    expect(coupleCompletionAndLifecycle(prev, prev)).toBe(prev);
  });

  it("dropping the last open step completes the goal and archives it", () => {
    const prev = goalWithOpenStep();
    const next = write(prev, (p) => trashItem(p, "S2", TRASHED_AT));

    expect(plannerIsCompleted(byId(next, "G"))).toBe(true);
    expect(byId(next, "G").completedEndTime).toBe(DONE_END);
    expect(lifecycleStateOf(byId(next, "G"))).toBe("ARCHIVED");
    expect(byId(next, "G").archivedReason).toBe("COMPLETED");
    expect(lifecycleStateOf(byId(next, "S1"))).toBe("ARCHIVED");
    expect(lifecycleStateOf(byId(next, "S2"))).toBe("TRASHED");
    expect(byId(next, "T")).toBe(byId(prev, "T"));
  });

  it("trash and restore of a step re-derive the goal's completion", () => {
    const start = goalWithOpenStep();
    const trashed = write(start, (p) => trashItem(p, "S2", TRASHED_AT));
    expect(plannerIsCompleted(byId(trashed, "G"))).toBe(true);

    const restored = write(trashed, (p) => restoreItem(p, "S2"));
    expect(plannerIsCompleted(byId(restored, "G"))).toBe(false);
    expect(lifecycleStateOf(byId(restored, "G"))).toBe("ACTIVE");
    expect(byId(restored, "G").archivedReason).toBeNull();
    expect(lifecycleStateOf(byId(restored, "S1"))).toBe("ACTIVE");
    expect(lifecycleStateOf(byId(restored, "S2"))).toBe("ACTIVE");
    expect(plannerIsCompleted(byId(restored, "S1"))).toBe(true);
  });

  it("dropping a step of a goal with other open steps leaves it active", () => {
    const prev = [...goalWithOpenStep(), row("S3", { parentId: "G" })];
    const next = write(prev, (p) => trashItem(p, "S2", TRASHED_AT));
    expect(plannerIsCompleted(byId(next, "G"))).toBe(false);
    expect(lifecycleStateOf(byId(next, "G"))).toBe("ACTIVE");
  });

  it("ticking a goal with an open step does not archive it; answering the step does", () => {
    const prev = goalWithOpenStep();
    const goalTicked = write(prev, (p) =>
      p.map((r) => (r.id === "G" ? { ...r, ...done } : r)),
    );
    expect(plannerIsCompleted(byId(goalTicked, "G"))).toBe(true);
    expect(lifecycleStateOf(byId(goalTicked, "G"))).toBe("ACTIVE");

    const answered = write(goalTicked, (p) => toggleSubtaskCompletion(p, "S2"));
    expect(lifecycleStateOf(byId(answered, "G"))).toBe("ARCHIVED");
    expect(byId(answered, "G").archivedReason).toBe("COMPLETED");
  });

  it("dropping the open step of a goal ticked on its own row archives it", () => {
    const prev = goalWithOpenStep().map((r) =>
      r.id === "G" ? { ...r, ...done } : r,
    );
    const next = write(prev, (p) => trashItem(p, "S2", TRASHED_AT));
    expect(lifecycleStateOf(byId(next, "G"))).toBe("ARCHIVED");
  });

  it("completing the last step from a calendar tile completes and archives the goal", () => {
    const prev = goalWithOpenStep();
    // The tile writes the step's own window and nothing above it.
    const next = write(prev, (p) =>
      p.map((r) => (r.id === "S2" ? { ...r, ...done } : r)),
    );
    expect(plannerIsCompleted(byId(next, "G"))).toBe(true);
    expect(lifecycleStateOf(byId(next, "G"))).toBe("ARCHIVED");
  });

  it("un-completing a step of a completed goal from its tile brings the goal back", () => {
    const archived = write(goalWithOpenStep(), (p) =>
      toggleSubtaskCompletion(p, "S2"),
    );
    expect(lifecycleStateOf(byId(archived, "G"))).toBe("ARCHIVED");

    const next = write(archived, (p) =>
      p.map((r) =>
        r.id === "S1"
          ? { ...r, completedStartTime: null, completedEndTime: null }
          : r,
      ),
    );
    expect(lifecycleStateOf(byId(next, "G"))).toBe("ACTIVE");
    expect(byId(next, "G").archivedReason).toBeNull();
    expect(plannerIsCompleted(byId(next, "G"))).toBe(false);
    expect(lifecycleStateOf(byId(next, "S2"))).toBe("ACTIVE");
    expect(plannerIsCompleted(byId(next, "S2"))).toBe(true);
  });

  it("a goal that was let go stays archived when a step is un-completed", () => {
    const prev = archiveItem(goalWithOpenStep(), "G", "LET_GO");
    const next = write(prev, (p) => toggleSubtaskCompletion(p, "S1"));
    expect(lifecycleStateOf(byId(next, "G"))).toBe("ARCHIVED");
    expect(byId(next, "G").archivedReason).toBe("LET_GO");
  });

  it("does not archive a goal the user just restored from the Archive", () => {
    const archived = write(goalWithOpenStep(), (p) =>
      toggleSubtaskCompletion(p, "S2"),
    );
    const restored = write(archived, (p) => restoreItem(p, "G"));
    expect(lifecycleStateOf(byId(restored, "G"))).toBe("ACTIVE");
    expect(plannerIsCompleted(byId(restored, "G"))).toBe(false);
    expect(plannerIsCompleted(byId(restored, "S1"))).toBe(true);
    expect(plannerIsCompleted(byId(restored, "S2"))).toBe(true);

    const renamed = write(restored, (p) =>
      p.map((r) => (r.id === "G" ? { ...r, title: "again" } : r)),
    );
    expect(lifecycleStateOf(byId(renamed, "G"))).toBe("ACTIVE");
  });

  it("leaves a completed standalone task where it is", () => {
    const prev = [row("T")];
    const next = write(prev, (p) => toggleSubtaskCompletion(p, "T"));
    expect(plannerIsCompleted(byId(next, "T"))).toBe(true);
    expect(lifecycleStateOf(byId(next, "T"))).toBe("ACTIVE");
  });

  it("archives a goal that was already complete the first time it is edited", () => {
    const prev = goalWithOpenStep().map((r) =>
      r.id === "S2" || r.id === "G" ? { ...r, ...done } : r,
    );
    const next = write(prev, (p) =>
      p.map((r) => (r.id === "G" ? { ...r, notes: "n" } : r)),
    );
    expect(lifecycleStateOf(byId(next, "G"))).toBe("ARCHIVED");
  });

  it("trashing a whole goal leaves it in Trash", () => {
    const prev = goalWithOpenStep();
    const next = write(prev, (p) => trashItem(p, "G", TRASHED_AT));
    expect(lifecycleStateOf(byId(next, "G"))).toBe("TRASHED");
    expect(lifecycleStateOf(byId(next, "S1"))).toBe("TRASHED");
  });
});

describe("recomputeAncestorCompletion", () => {
  it("ignores trashed children", () => {
    const planner = trashItem(goalWithOpenStep(), "S2", TRASHED_AT);
    const next = recomputeAncestorCompletion(planner, "G");
    expect(byId(next, "G").completedStartTime).toBe(DONE_START);
    expect(byId(next, "G").completedEndTime).toBe(DONE_END);
  });

  it("returns the same array when the parent already carries its window", () => {
    const planner = goalWithOpenStep().map((r) =>
      r.id === "S2" || r.id === "G" ? { ...r, ...done } : r,
    );
    expect(recomputeAncestorCompletion(planner, "G")).toBe(planner);
  });

  it("derives a window from a step finished through its chunks", () => {
    const planner = [
      row("G", { plannerType: "goal" }),
      row("S", {
        parentId: "G",
        duration: 60,
        splitting: JSON.stringify({ minMinutes: 30, maxMinutes: 30 }),
        completedSegments: JSON.stringify([
          { start: "2026-07-05T08:00:00.000Z", end: "2026-07-05T08:30:00.000Z" },
          { start: "2026-07-06T08:00:00.000Z", end: "2026-07-06T08:30:00.000Z" },
        ]),
      }),
    ];
    const next = recomputeAncestorCompletion(planner, "G");
    expect(byId(next, "G").completedStartTime).toBe("2026-07-05T08:00:00.000Z");
    expect(byId(next, "G").completedEndTime).toBe("2026-07-06T08:30:00.000Z");
  });
});

describe("deleteGoal", () => {
  it("sends a step to Trash and leaves a root without live steps unready", () => {
    const planner = [
      row("G", { plannerType: "goal", isReady: true }),
      row("S", { parentId: "G", isReady: true }),
    ];
    let written: Planner[] = planner;
    let label: string | undefined;
    deleteGoal({
      updateAll: (update, _calendar, _t, _c, _q, _d, options) => {
        written = typeof update === "function" ? update(planner) : update;
        label = options?.label;
      },
      taskId: "S",
      title: "Step",
    });
    expect(written).toHaveLength(2);
    expect(lifecycleStateOf(byId(written, "S"))).toBe("TRASHED");
    expect(byId(written, "S").trashedAt).toEqual(expect.any(String));
    expect(byId(written, "G").isReady).toBe(false);
    expect(lifecycleStateOf(byId(written, "G"))).toBe("ACTIVE");
    expect(label).toBe("delete “Step”");
  });
});

describe("archiveCompletedGoals", () => {
  const goal = (id: string, overrides: Partial<Planner> = {}) =>
    row(id, { plannerType: "goal", ...overrides });

  it("archives an active goal left complete with every step answered", () => {
    const planner = [
      goal("G", done),
      row("S1", { parentId: "G", ...done }),
      row("S2", {
        parentId: "G",
        lifecycleState: "TRASHED",
        trashedAt: TRASHED_AT,
      }),
      row("T", done),
    ];
    const next = archiveCompletedGoals(planner);
    expect(lifecycleStateOf(next[0])).toBe("ARCHIVED");
    expect(next[0].archivedReason).toBe("COMPLETED");
    expect(lifecycleStateOf(next[1])).toBe("ARCHIVED");
    expect(next[2]).toBe(planner[2]);
    expect(next[3]).toBe(planner[3]);
  });

  it("writes nothing when no goal qualifies", () => {
    const planner = [
      goal("Open", done),
      row("o1", { parentId: "Open" }),
      goal("Paused", { ...done, lifecycleState: "PAUSED" }),
      row("p1", { parentId: "Paused", ...done, lifecycleState: "PAUSED" }),
      goal("NotDone"),
      row("n1", { parentId: "NotDone", ...done }),
      row("Task", done),
    ];
    expect(archiveCompletedGoals(planner)).toBe(planner);
  });

  it("leaves a goal restored from the Archive active", () => {
    const archived = archiveItem(
      [goal("G", done), row("S1", { parentId: "G", ...done })],
      "G",
      "COMPLETED",
    );
    const restored = restoreItem(archived, "G");
    expect(lifecycleStateOf(restored[0])).toBe("ACTIVE");
    expect(archiveCompletedGoals(restored)).toBe(restored);
  });
});
