import type {
  Planner,
  PlannerDependency,
  Queue,
} from "../../contracts";
import {
  activePlanner,
  archiveItem,
  archiveOnCompletion,
  isActive,
  isParkPromptDue,
  lifecycleStateOf,
  parkItem,
  canPause,
  pauseItem,
  postponeItem,
  reactivateOnUncompletion,
  restoreBlocker,
  restoreItem,
  resumeItem,
  trashItem,
  trashPurgeAt,
  withHiddenRows,
} from "../../domain/plannerLifecycle";
import {
  PARK_PROMPT_POSTPONE_THRESHOLD,
  TRASH_RETENTION_DAYS,
} from "../../domain/plannerLifecycleConstants";
import {
  pruneDependencies,
  prunePlannerDetours,
  pruneQueueMembers,
} from "../../domain/precedence/prunePrecedenceInputs";

const TS = "2026-07-01T00:00:00.000Z";
const T1 = "2026-07-05T10:00:00.000Z";
const T2 = "2026-07-06T10:00:00.000Z";

// Rows as the fixtures build them: no lifecycle fields at all.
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

// goal G with steps S1 (which has a child S1a) and S2, plus an unrelated
// task T.
function sampleTree(): Planner[] {
  return [
    row("G", { plannerType: "goal", deadline: "2026-08-01T00:00:00.000Z" }),
    row("S1", { parentId: "G", plannerType: "goal", isReady: null, sortOrder: 1024 }),
    row("S1a", { parentId: "S1", isReady: null, sortOrder: 1024 }),
    row("S2", { parentId: "G", isReady: null, sortOrder: 2048 }),
    row("T"),
  ];
}

// sampleTree with one finished sub-step, so the goal counts as started and can
// be paused.
function startedTree(): Planner[] {
  return sampleTree().map((p) =>
    p.id === "S1a"
      ? { ...p, completedStartTime: T1, completedEndTime: T2 }
      : p,
  );
}

const byId = (planner: Planner[], id: string): Planner =>
  planner.find((p) => p.id === id)!;

const states = (planner: Planner[]): Record<string, string> =>
  Object.fromEntries(planner.map((p) => [p.id, lifecycleStateOf(p)]));

// The row with the lifecycle fields taken out, for comparing what a
// transition must leave alone.
function withoutLifecycle(p: Planner) {
  const {
    lifecycleState: _s,
    archivedReason: _a,
    pausedRemindAt: _p,
    postponeCount: _c,
    parkPromptOptOut: _o,
    trashedAt: _t,
    ...rest
  } = p;
  return rest;
}

describe("isActive and activePlanner", () => {
  it("reads a row without a state as active", () => {
    expect(isActive(row("a"))).toBe(true);
    expect(lifecycleStateOf(row("a"))).toBe("ACTIVE");
  });

  it.each(["PAUSED", "PARKED", "ARCHIVED", "TRASHED"] as const)(
    "reads a %s row as not active",
    (state) => {
      expect(isActive(row("a", { lifecycleState: state }))).toBe(false);
    },
  );

  it("returns the same array when every row is active", () => {
    const planner = [row("a"), row("b", { lifecycleState: "ACTIVE" })];
    expect(activePlanner(planner)).toBe(planner);
  });

  it("filters out non-active rows and keeps the rest by identity", () => {
    const planner = [row("a"), row("b", { lifecycleState: "PAUSED" }), row("c")];
    const active = activePlanner(planner);
    expect(active.map((p) => p.id)).toEqual(["a", "c"]);
    expect(active[0]).toBe(planner[0]);
    expect(active[1]).toBe(planner[2]);
  });
});

describe("pauseItem and resumeItem", () => {
  it("stamps the whole item, puts the reminder on the root only, and leaves other items alone", () => {
    const planner = startedTree();
    const paused = pauseItem(planner, "G", "2026-08-10T00:00:00.000Z");

    expect(states(paused)).toEqual({
      G: "PAUSED",
      S1: "PAUSED",
      S1a: "PAUSED",
      S2: "PAUSED",
      T: "ACTIVE",
    });
    expect(byId(paused, "G").pausedRemindAt).toBe("2026-08-10T00:00:00.000Z");
    expect(byId(paused, "S1").pausedRemindAt).toBeUndefined();
    expect(byId(paused, "T")).toBe(byId(planner, "T"));
  });

  it("never changes isReady or isTriaged", () => {
    const planner = startedTree();
    const paused = pauseItem(planner, "G");
    for (const p of paused) {
      expect(p.isReady).toBe(byId(planner, p.id).isReady);
      expect(p.isTriaged).toBe(byId(planner, p.id).isTriaged);
    }
  });

  it("pause then resume leaves every row as it was apart from the lifecycle fields", () => {
    const planner = startedTree();
    const resumed = resumeItem(pauseItem(planner, "G", T1), "G");

    expect(states(resumed)).toEqual(states(planner));
    expect(byId(resumed, "G").pausedRemindAt).toBeNull();
    for (const p of resumed) {
      expect(withoutLifecycle(p)).toEqual(withoutLifecycle(byId(planner, p.id)));
    }
    expect(byId(resumed, "T")).toBe(byId(planner, "T"));
  });

  it("keeps queue members, dependencies and detour links by reference through pause and resume", () => {
    const planner = [
      ...startedTree(),
      row("H", { plannerType: "goal" }),
      row("H1", { parentId: "H", isReady: null, linkedItemId: "G" }),
    ];
    const queues: Queue[] = [
      {
        id: "q",
        title: "q",
        sortOrder: 0,
        color: null,
        categoryId: null,
        userId: "u",
        createdAt: TS,
        updatedAt: TS,
        members: ["T", "G"].map((plannerId, i) => ({
          id: `m-${plannerId}`,
          sortOrder: i * 1024,
          queueId: "q",
          plannerId,
          userId: "u",
          createdAt: TS,
          updatedAt: TS,
        })),
      },
    ];
    const dependencies: PlannerDependency[] = [
      { id: "d1", predecessorId: "T", successorId: "S2", userId: "u", createdAt: TS, updatedAt: TS },
      { id: "d2", predecessorId: "S1a", successorId: "H", userId: "u", createdAt: TS, updatedAt: TS },
    ];

    const paused = pauseItem(planner, "G");
    // The thunk's central pruning runs on every edit; it must keep every link
    // into the paused item.
    expect(pruneQueueMembers(queues, paused)).toBe(queues);
    expect(pruneDependencies(dependencies, paused)).toBe(dependencies);
    expect(prunePlannerDetours(paused)).toBe(paused);

    const resumed = resumeItem(paused, "G");
    expect(pruneQueueMembers(queues, resumed)).toBe(queues);
    expect(pruneDependencies(dependencies, resumed)).toBe(dependencies);
    expect(prunePlannerDetours(resumed)).toBe(resumed);
    expect(byId(resumed, "H1")).toBe(byId(planner, "H1"));
  });

  it("only acts on a root in the right state", () => {
    const planner = startedTree();
    expect(pauseItem(planner, "S1")).toBe(planner);
    expect(pauseItem(planner, "missing")).toBe(planner);
    expect(resumeItem(planner, "G")).toBe(planner);
    const parked = parkItem(planner, "G");
    expect(pauseItem(parked, "G")).toBe(parked);
  });
});

describe("canPause", () => {
  const done = { completedStartTime: T1, completedEndTime: T2 };

  it("allows a goal with a completed step that is not itself complete", () => {
    expect(canPause(startedTree(), "G")).toBe(true);
  });

  it("refuses a goal with no completed step", () => {
    expect(canPause(sampleTree(), "G")).toBe(false);
  });

  it("refuses a finished goal", () => {
    const planner = startedTree().map((p) =>
      p.id === "G" ? { ...p, ...done } : p,
    );
    expect(canPause(planner, "G")).toBe(false);
  });

  it("refuses a plain task", () => {
    expect(canPause(sampleTree(), "T")).toBe(false);
    const finished = [row("T", done)];
    expect(canPause(finished, "T")).toBe(false);
  });

  it("allows a repeating task, goal and plan", () => {
    const recurrence = JSON.stringify({ freq: "daily", interval: 1 });
    expect(canPause([row("T", { recurrence })], "T")).toBe(true);
    expect(
      canPause([row("G", { plannerType: "goal", recurrence })], "G"),
    ).toBe(true);
    expect(
      canPause(
        [row("P", { plannerType: "plan", starts: T1, recurrence })],
        "P",
      ),
    ).toBe(true);
    expect(
      canPause([row("P", { plannerType: "plan", starts: T1 })], "P"),
    ).toBe(false);
  });

  it("never allows a step on its own", () => {
    expect(canPause(startedTree(), "S1")).toBe(false);
    expect(canPause(startedTree(), "S1a")).toBe(false);
  });

  it("refuses an item that is not active", () => {
    const paused = pauseItem(startedTree(), "G");
    expect(canPause(paused, "G")).toBe(false);
    expect(canPause(parkItem(startedTree(), "G"), "G")).toBe(false);
  });

  it("makes pauseItem return the array unchanged when not allowed", () => {
    const planner = sampleTree();
    expect(pauseItem(planner, "G")).toBe(planner);
    expect(pauseItem(planner, "T", T1)).toBe(planner);
  });
});

describe("trashItem and restoreItem", () => {
  it("stamps a trashed root's whole subtree with one shared trashedAt", () => {
    const trashed = trashItem(startedTree(), "G", T1);
    for (const id of ["G", "S1", "S1a", "S2"]) {
      expect(lifecycleStateOf(byId(trashed, id))).toBe("TRASHED");
      expect(byId(trashed, id).trashedAt).toBe(T1);
    }
    expect(lifecycleStateOf(byId(trashed, "T"))).toBe("ACTIVE");
  });

  it("restores only the rows of the restored batch", () => {
    const planner = startedTree();
    const stepTrashed = trashItem(planner, "S2", T1);
    const rootTrashed = trashItem(stepTrashed, "G", T2);
    expect(byId(rootTrashed, "S2").trashedAt).toBe(T1);

    const restored = restoreItem(rootTrashed, "G");
    expect(states(restored)).toEqual({
      G: "ACTIVE",
      S1: "ACTIVE",
      S1a: "ACTIVE",
      S2: "TRASHED",
      T: "ACTIVE",
    });
    expect(byId(restored, "S2")).toBe(byId(rootTrashed, "S2"));
    expect(byId(restored, "G").trashedAt).toBeNull();
  });

  it("trashes and restores a single step with its own subtree", () => {
    const planner = startedTree();
    const trashed = trashItem(planner, "S1", T1);
    expect(states(trashed)).toMatchObject({ G: "ACTIVE", S1: "TRASHED", S1a: "TRASHED", S2: "ACTIVE" });
    expect(byId(trashed, "G")).toBe(byId(planner, "G"));

    const restored = restoreItem(trashed, "S1");
    expect(states(restored)).toEqual(states(planner));
    expect(byId(restored, "S2")).toBe(byId(planner, "S2"));
  });

  it("a step trashed before its root is paused and resumed stays in Trash", () => {
    const trashed = trashItem(startedTree(), "S2", T1);
    const paused = pauseItem(trashed, "G");
    expect(lifecycleStateOf(byId(paused, "S2"))).toBe("TRASHED");
    expect(byId(paused, "S2")).toBe(byId(trashed, "S2"));

    const resumed = resumeItem(paused, "G");
    expect(lifecycleStateOf(byId(resumed, "S2"))).toBe("TRASHED");
    expect(byId(resumed, "S2").trashedAt).toBe(T1);
    expect(byId(resumed, "S2")).toBe(byId(trashed, "S2"));
  });

  it("makes a root unready when its last live step goes to Trash, and restoring does not re-ready it", () => {
    const planner = [
      row("G", { plannerType: "goal" }),
      row("S", { parentId: "G", isReady: null }),
    ];
    const trashed = trashItem(planner, "S", T1);
    expect(byId(trashed, "G").isReady).toBe(false);
    expect(lifecycleStateOf(byId(trashed, "G"))).toBe("ACTIVE");

    const restored = restoreItem(trashed, "S");
    expect(lifecycleStateOf(byId(restored, "S"))).toBe("ACTIVE");
    expect(byId(restored, "G").isReady).toBe(false);
  });

  it("leaves the root's readiness alone while a live step remains", () => {
    const planner = startedTree();
    const trashed = trashItem(planner, "S1a", T1);
    expect(byId(trashed, "G")).toBe(byId(planner, "G"));
    const both = trashItem(trashItem(planner, "S1", T1), "S2", T2);
    expect(byId(both, "G").isReady).toBe(false);
  });

  it("counts paused steps of a paused root as live", () => {
    const paused = pauseItem(startedTree(), "G");
    const trashed = trashItem(paused, "S2", T1);
    expect(byId(trashed, "G")).toBe(byId(paused, "G"));
    expect(byId(trashed, "G").isReady).toBe(true);
  });

  it("restores a step into its parent's current state", () => {
    const trashed = trashItem(startedTree(), "S2", T1);
    const paused = pauseItem(trashed, "G");
    const restored = restoreItem(paused, "S2");
    expect(lifecycleStateOf(byId(restored, "S2"))).toBe("PAUSED");

    const resumed = resumeItem(restored, "G");
    expect(lifecycleStateOf(byId(resumed, "S2"))).toBe("ACTIVE");
  });

  it("refuses to restore a step whose parent is in Trash", () => {
    const stepTrashed = trashItem(startedTree(), "S1a", T1);
    const parentTrashed = trashItem(stepTrashed, "S1", T2);
    expect(restoreBlocker(parentTrashed, "S1a")).toBe("S1");
    expect(restoreItem(parentTrashed, "S1a")).toBe(parentTrashed);
    expect(restoreBlocker(parentTrashed, "S1")).toBeNull();
  });

  it("gives a second trash in the same millisecond its own stamp", () => {
    const stepTrashed = trashItem(startedTree(), "S2", T1);
    const rootTrashed = trashItem(stepTrashed, "G", T1);
    expect(byId(rootTrashed, "G").trashedAt).toBe("2026-07-05T10:00:00.001Z");

    const restored = restoreItem(rootTrashed, "G");
    expect(lifecycleStateOf(byId(restored, "G"))).toBe("ACTIVE");
    expect(lifecycleStateOf(byId(restored, "S2"))).toBe("TRASHED");
  });

  it("trashes a paused item and restores it as active with its reminder cleared", () => {
    const paused = pauseItem(startedTree(), "G", T2);
    const trashed = trashItem(paused, "G", T1);
    expect(states(trashed)).toMatchObject({ G: "TRASHED", S1: "TRASHED", S2: "TRASHED" });

    const restored = restoreItem(trashed, "G");
    expect(states(restored)).toMatchObject({ G: "ACTIVE", S1: "ACTIVE", S2: "ACTIVE" });
    expect(byId(restored, "G").pausedRemindAt).toBeNull();
  });

  it("returns the same array for an unknown, active or already trashed item", () => {
    const planner = startedTree();
    expect(trashItem(planner, "missing", T1)).toBe(planner);
    expect(restoreItem(planner, "G")).toBe(planner);
    const trashed = trashItem(planner, "G", T1);
    expect(trashItem(trashed, "G", T2)).toBe(trashed);
  });
});

describe("parkItem, archiveItem and restoring whole items", () => {
  it("parks an active item and a paused one, dropping the reminder", () => {
    const planner = startedTree();
    expect(states(parkItem(planner, "G"))).toMatchObject({ G: "PARKED", S1a: "PARKED" });

    const parkedFromPause = parkItem(pauseItem(planner, "G", T1), "G");
    expect(states(parkedFromPause)).toMatchObject({ G: "PARKED", S1: "PARKED" });
    expect(byId(parkedFromPause, "G").pausedRemindAt).toBeNull();
  });

  it("archives with its reason on the root and restores to active without it", () => {
    const parked = parkItem(sampleTree(), "G");
    const archived = archiveItem(parked, "G", "LET_GO");
    expect(states(archived)).toMatchObject({ G: "ARCHIVED", S1: "ARCHIVED", S2: "ARCHIVED" });
    expect(byId(archived, "G").archivedReason).toBe("LET_GO");
    expect(byId(archived, "S1").archivedReason).toBeUndefined();

    const restored = restoreItem(archived, "G");
    expect(states(restored)).toMatchObject({ G: "ACTIVE", S1: "ACTIVE", S2: "ACTIVE" });
    expect(byId(restored, "G").archivedReason).toBeNull();
  });

  it("does not park or archive from Trash, and restores whole items only from the root", () => {
    const trashed = trashItem(sampleTree(), "G", T1);
    expect(parkItem(trashed, "G")).toBe(trashed);
    expect(archiveItem(trashed, "G", "LET_GO")).toBe(trashed);
    const archived = archiveItem(sampleTree(), "G", "COMPLETED");
    expect(restoreItem(archived, "S1")).toBe(archived);
  });
});

describe("postponeItem and isParkPromptDue", () => {
  it("counts a postpone on the item's root, starting from zero", () => {
    const planner = sampleTree();
    const once = postponeItem(planner, "S1a");
    expect(byId(once, "G").postponeCount).toBe(1);
    expect(byId(once, "S1a")).toBe(byId(planner, "S1a"));
    expect(byId(postponeItem(once, "G"), "G").postponeCount).toBe(2);
    expect(postponeItem(planner, "missing")).toBe(planner);
  });

  it("is due from the threshold on, for an active root that has not opted out", () => {
    const due = row("G", { postponeCount: PARK_PROMPT_POSTPONE_THRESHOLD });
    expect(isParkPromptDue(due)).toBe(true);
    expect(isParkPromptDue({ ...due, postponeCount: PARK_PROMPT_POSTPONE_THRESHOLD - 1 })).toBe(false);
    expect(isParkPromptDue({ ...due, postponeCount: undefined })).toBe(false);
    expect(isParkPromptDue({ ...due, parkPromptOptOut: true })).toBe(false);
    expect(isParkPromptDue({ ...due, lifecycleState: "PAUSED" })).toBe(false);
    expect(isParkPromptDue({ ...due, parentId: "X" })).toBe(false);
  });
});

describe("completion coupling", () => {
  const completed = {
    completedStartTime: "2026-07-03T09:00:00.000Z",
    completedEndTime: "2026-07-03T10:00:00.000Z",
  };

  const completeAll = (planner: Planner[], ids: string[]): Planner[] =>
    planner.map((p) => (ids.includes(p.id) ? { ...p, ...completed } : p));

  it("archives a root goal that has become complete, as COMPLETED", () => {
    const planner = completeAll(sampleTree(), ["G", "S1", "S1a", "S2"]);
    const archived = archiveOnCompletion(planner, "S2");
    expect(states(archived)).toMatchObject({ G: "ARCHIVED", S1: "ARCHIVED", S2: "ARCHIVED", T: "ACTIVE" });
    expect(byId(archived, "G").archivedReason).toBe("COMPLETED");
  });

  it("keeps a completed goal active while a step is still unanswered", () => {
    const open = completeAll(sampleTree(), ["G", "S1", "S1a"]);
    expect(archiveOnCompletion(open, "G")).toBe(open);

    // Dropping the open step answers it, and a plan step asks nothing.
    const dropped = trashItem(open, "S2", T1);
    expect(states(archiveOnCompletion(dropped, "G"))).toMatchObject({ G: "ARCHIVED", S2: "TRASHED" });

    const planStep = open.map((p) =>
      p.id === "S2" ? { ...p, plannerType: "plan" as const } : p,
    );
    expect(states(archiveOnCompletion(planStep, "G"))).toMatchObject({ G: "ARCHIVED" });
  });

  it("reopens a completed-archived goal on restore, keeping its steps' completion", () => {
    const archived = archiveOnCompletion(
      completeAll(sampleTree(), ["G", "S1", "S1a", "S2"]),
      "G",
    );
    const restored = restoreItem(archived, "G");
    expect(states(restored)).toMatchObject({ G: "ACTIVE", S1: "ACTIVE", S2: "ACTIVE" });
    expect(byId(restored, "G").completedEndTime).toBeNull();
    expect(byId(restored, "S2").completedEndTime).toBe(completed.completedEndTime);
    expect(archiveOnCompletion(restored, "G")).toBe(restored);
  });

  it("leaves an incomplete goal, a completed task and a non-active goal alone", () => {
    const planner = sampleTree();
    expect(archiveOnCompletion(planner, "G")).toBe(planner);

    const task = planner.map((p) => (p.id === "T" ? { ...p, ...completed } : p));
    expect(archiveOnCompletion(task, "T")).toBe(task);

    const parked = parkItem(
      planner.map((p) => (p.id === "G" ? { ...p, ...completed } : p)),
      "G",
    );
    expect(archiveOnCompletion(parked, "G")).toBe(parked);
  });

  it("returns a completed-archived goal to active when one of its steps is un-completed", () => {
    const planner = completeAll(sampleTree(), ["G", "S1", "S2"]);
    const archived = archiveOnCompletion(trashItem(planner, "S1a", T1), "G");
    const uncompleted = archived.map((p) =>
      p.id === "G" || p.id === "S2"
        ? { ...p, completedStartTime: null, completedEndTime: null }
        : p,
    );

    const reactivated = reactivateOnUncompletion(uncompleted, "S2");
    expect(states(reactivated)).toMatchObject({ G: "ACTIVE", S1: "ACTIVE", S2: "ACTIVE", S1a: "TRASHED" });
    expect(byId(reactivated, "G").archivedReason).toBeNull();
  });

  it("keeps a let-go goal archived, and ignores an item that is still complete", () => {
    const letGo = archiveItem(sampleTree(), "G", "LET_GO");
    expect(reactivateOnUncompletion(letGo, "S2")).toBe(letGo);

    const done = archiveItem(
      sampleTree().map((p) => (p.id === "S2" ? { ...p, ...completed } : p)),
      "G",
      "COMPLETED",
    );
    expect(reactivateOnUncompletion(done, "S2")).toBe(done);
  });
});

describe("trashPurgeAt", () => {
  it("is the trash stamp plus the retention period", () => {
    const trashed = row("a", { lifecycleState: "TRASHED", trashedAt: T1 });
    expect(trashPurgeAt(trashed)?.toISOString()).toBe(
      new Date(Date.parse(T1) + TRASH_RETENTION_DAYS * 86_400_000).toISOString(),
    );
  });

  it("is null for a row not in Trash or with an unreadable stamp", () => {
    expect(trashPurgeAt(row("a", { trashedAt: T1 }))).toBeNull();
    expect(trashPurgeAt(row("a", { lifecycleState: "TRASHED", trashedAt: "soon" }))).toBeNull();
    expect(trashPurgeAt(row("a", { lifecycleState: "TRASHED" }))).toBeNull();
  });
});

describe("withHiddenRows", () => {
  const all = [
    row("A"),
    row("P", { lifecycleState: "PAUSED" }),
    row("p1", { parentId: "P", lifecycleState: "PAUSED" }),
    row("G", { plannerType: "goal" }),
    row("g1", { parentId: "G" }),
    row("gT", { parentId: "G", lifecycleState: "TRASHED", trashedAt: T1 }),
  ];

  it("returns the edit itself when there is nothing hidden to carry", () => {
    const visible = [row("A")];
    expect(withHiddenRows([row("A")], visible)).toBe(visible);
  });

  it("carries every hidden row back, untouched, after an edit of the active rows", () => {
    const edited = activePlanner(all).map((p) =>
      p.id === "A" ? { ...p, title: "A2" } : p,
    );
    const next = withHiddenRows(all, edited);
    expect(next.map((p) => p.id).sort()).toEqual(
      ["A", "G", "P", "g1", "gT", "p1"].sort(),
    );
    for (const id of ["P", "p1", "gT"]) {
      expect(next.find((p) => p.id === id)).toBe(all.find((p) => p.id === id));
    }
    expect(next.find((p) => p.id === "A")?.title).toBe("A2");
  });

  it("drops a hidden row whose parent the edit removed", () => {
    const withoutGoal = activePlanner(all).filter(
      (p) => p.id !== "G" && p.parentId !== "G",
    );
    const next = withHiddenRows(all, withoutGoal);
    expect(next.map((p) => p.id).sort()).toEqual(["A", "P", "p1"]);
  });
});
