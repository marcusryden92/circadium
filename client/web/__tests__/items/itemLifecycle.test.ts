import type { Planner } from "@/types/prisma";
import {
  dayKeyFromRemindAt,
  itemViewRows,
  lifecycleView,
  remindAtFromDayKey,
  reminderPresets,
  setPausedReminder,
} from "@/app/(protected)/items/[id]/_utils/itemLifecycle";
import {
  archiveItem,
  pauseItem,
  trashItem,
} from "@circadium/shared/domain/plannerLifecycle";

function row(id: string, overrides: Partial<Planner> = {}): Planner {
  return {
    id,
    title: id,
    parentId: null,
    plannerType: "task",
    isTriaged: true,
    isReady: true,
    sortOrder: 0,
    recurrence: null,
    completedStartTime: null,
    completedEndTime: null,
    linkedItemId: null,
    ...overrides,
  } as Planner;
}

const T1 = "2026-07-01T10:00:00.000Z";
const T2 = "2026-07-02T10:00:00.000Z";

// Started goal G (S1 done) with steps S1 and S2, plus an unrelated task T and a paused item P.
function sample(): Planner[] {
  return [
    row("G", { plannerType: "goal" }),
    row("S1", {
      parentId: "G",
      completedStartTime: T1,
      completedEndTime: T2,
    }),
    row("S2", { parentId: "G" }),
    row("T"),
    row("P", { lifecycleState: "PAUSED" }),
  ];
}

const ids = (rows: Planner[]) => rows.map((r) => r.id).sort();
const byId = (rows: Planner[], id: string) => rows.find((r) => r.id === id)!;
const fmt = (d: Date) => d.toISOString().slice(0, 10);

describe("itemViewRows", () => {
  it("gives an active item the active rows", () => {
    const all = sample();
    expect(ids(itemViewRows(all, byId(all, "G")))).toEqual(["G", "S1", "S2", "T"]);
  });

  it("gives a paused goal its paused steps but not a step trashed before the pause", () => {
    const all = pauseItem(trashItem(sample(), "S2", T1), "G");
    const rows = itemViewRows(all, byId(all, "G"));
    expect(ids(rows)).toEqual(["G", "S1", "T"]);
  });

  it("gives a trashed step its own batch only", () => {
    const withChild = [...sample(), row("S1a", { parentId: "S1" })];
    const once = trashItem(withChild, "S1a", T1);
    const all = trashItem(once, "S1", T2);
    expect(ids(itemViewRows(all, byId(all, "S1")))).toEqual(["G", "S1", "S2", "T"]);
  });
});

describe("lifecycleView", () => {
  it("is null for an active item", () => {
    const all = sample();
    expect(lifecycleView(all, byId(all, "G"), fmt)).toBeNull();
  });

  it("offers Resume on a paused item and on its steps, acting on the root", () => {
    const all = pauseItem(sample(), "G");
    const goal = lifecycleView(all, byId(all, "G"), fmt)!;
    expect(goal.label).toBe("Paused");
    expect(goal.restoreLabel).toBe("Resume");
    expect(goal.restoreTargetId).toBe("G");
    expect(goal.detail).toBeNull();

    const step = lifecycleView(all, byId(all, "S1"), fmt)!;
    expect(step.restoreTargetId).toBe("G");
    expect(step.detail).toBe("Part of “G”");
  });

  it("names why an archived goal is there", () => {
    const letGo = archiveItem(sample(), "G", "LET_GO");
    expect(lifecycleView(letGo, byId(letGo, "G"), fmt)!.detail).toBe("Let go");
    const done = archiveItem(sample(), "G", "COMPLETED");
    const view = lifecycleView(done, byId(done, "G"), fmt)!;
    expect(view.label).toBe("Archive");
    expect(view.detail).toBe("Completed");
    expect(view.restoreLabel).toBe("Restore");
  });

  it("shows the purge date of a trashed item", () => {
    const all = trashItem(sample(), "T", T1);
    const view = lifecycleView(all, byId(all, "T"), fmt)!;
    expect(view.label).toBe("Trash");
    expect(view.detail).toBe("Deleted for good on 2026-07-31");
    expect(view.blockedBy).toBeNull();
    expect(view.restoreTargetId).toBe("T");
    expect(view.stepOf).toBeNull();
  });

  it("names the goal a step in Trash on its own came from, and opens it read-only with Restore", () => {
    const all = trashItem(sample(), "S1", T1);
    const step = byId(all, "S1");
    const view = lifecycleView(all, step, fmt)!;
    expect(view.label).toBe("Trash");
    expect(view.stepOf?.id).toBe("G");
    expect(view.restoreTargetId).toBe("S1");
    expect(view.restoreLabel).toBe("Restore");
    expect(view.blockedBy).toBeNull();
    expect(ids(itemViewRows(all, step))).toEqual(["G", "S1", "S2", "T"]);
  });

  it("says why a trashed step cannot come back while its parent is in Trash", () => {
    const stepFirst = trashItem(sample(), "S1", T1);
    const all = trashItem(stepFirst, "G", T2);
    const view = lifecycleView(all, byId(all, "S1"), fmt)!;
    expect(view.blockedBy?.id).toBe("G");
    expect(view.stepOf).toBeNull();
    expect(view.detail).toBe("Its parent “G” is in Trash too. Restore that first.");
  });
});

describe("reminder dates", () => {
  it("stores the start of the chosen local day and reads it back", () => {
    const stored = remindAtFromDayKey("2026-08-10")!;
    expect(new Date(stored).getHours()).toBe(0);
    expect(dayKeyFromRemindAt(stored)).toBe("2026-08-10");
    expect(dayKeyFromRemindAt(null)).toBe("");
    expect(remindAtFromDayKey("")).toBeNull();
  });

  it("offers next week and next month from today", () => {
    const now = new Date(2026, 0, 31, 15, 30);
    const { nextWeek, nextMonth } = reminderPresets(now);
    expect(dayKeyFromRemindAt(nextWeek)).toBe("2026-02-07");
    expect(dayKeyFromRemindAt(nextMonth)).toBe("2026-02-28");
  });

  it("sets, moves and clears the reminder of a paused root only", () => {
    const paused = pauseItem(sample(), "G");
    const set = setPausedReminder(paused, "G", T1);
    expect(byId(set, "G").pausedRemindAt).toBe(T1);
    expect(byId(set, "S1")).toBe(byId(paused, "S1"));
    expect(setPausedReminder(set, "G", T1)).toBe(set);
    expect(byId(setPausedReminder(set, "G", null), "G").pausedRemindAt).toBeNull();

    const active = sample();
    expect(setPausedReminder(active, "G", T1)).toBe(active);
  });
});
