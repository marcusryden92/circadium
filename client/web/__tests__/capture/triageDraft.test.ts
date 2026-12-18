import {
  applyTriageDraft,
  seedTriageDraft,
  type TriageDraft,
} from "@/app/(protected)/capture/_utils/triageDraft";
import type { Planner } from "@/types/prisma";

// jest.config pins TZ to Europe/Stockholm for the whole suite, which is UTC+1
// on 2026-01-15; every expectation below is written against that fixed offset,
// so a UTC-based conversion fails on any machine.

const row = (over: Partial<Planner> = {}): Planner =>
  ({
    id: "p1",
    title: "jot",
    plannerType: "task",
    duration: 0,
    deadline: null,
    starts: null,
    categoryId: null,
    priority: 4,
    isReady: false,
    isTriaged: false,
    ...over,
  }) as Planner;

const draft = (over: Partial<TriageDraft> = {}): TriageDraft => ({
  type: "task",
  duration: 30,
  deadline: "",
  starts: "",
  categoryId: "",
  priority: 4,
  ...over,
});

describe("seedTriageDraft", () => {
  it("shows a plan start as local wall-clock time", () => {
    const item = row({
      plannerType: "plan",
      starts: "2026-01-15T08:30:00.000Z",
    });
    expect(seedTriageDraft(item).starts).toBe("2026-01-15T09:30");
  });

  it("shows a deadline as its local date", () => {
    const item = row({ deadline: "2026-01-14T23:30:00.000Z" });
    expect(seedTriageDraft(item).deadline).toBe("2026-01-15");
  });

  it("falls back to the default duration and the task type", () => {
    const seeded = seedTriageDraft(row({ duration: 0 }));
    expect(seeded.duration).toBe(30);
    expect(seeded.type).toBe("task");
  });

  it("starts from the item's priority, clamped into the picker's range", () => {
    expect(seedTriageDraft(row()).priority).toBe(4);
    expect(seedTriageDraft(row({ priority: 6 })).priority).toBe(6);
    expect(seedTriageDraft(row({ priority: 12 })).priority).toBe(7);
  });
});

describe("applyTriageDraft", () => {
  it("stores a picked date as local midnight", () => {
    const out = applyTriageDraft(row(), draft({ deadline: "2026-01-15" }), true);
    expect(out.deadline).toBe("2026-01-14T23:00:00.000Z");
  });

  it("stores a plan start as the picked local time", () => {
    const out = applyTriageDraft(
      row(),
      draft({ type: "plan", starts: "2026-01-15T09:30" }),
      true,
    );
    expect(out.starts).toBe("2026-01-15T08:30:00.000Z");
  });

  it("round-trips a plan start without drifting", () => {
    const item = row({ starts: "2026-01-15T08:30:00.000Z" });
    const out = applyTriageDraft(
      item,
      seedTriageDraft({ ...item, plannerType: "plan" }),
      true,
      "plan",
    );
    expect(out.starts).toBe("2026-01-15T08:30:00.000Z");
  });

  it("drops starts for non-plans and clears empty dates", () => {
    const out = applyTriageDraft(
      row(),
      draft({ type: "task", starts: "2026-01-15T09:30" }),
      false,
    );
    expect(out.starts).toBeNull();
    expect(out.deadline).toBeNull();
  });

  it("zeroes a goal's duration and marks the row triaged", () => {
    const out = applyTriageDraft(row(), draft({ type: "goal" }), false);
    expect(out.duration).toBe(0);
    expect(out.isTriaged).toBe(true);
  });

  it("lets the override force the type", () => {
    const out = applyTriageDraft(row(), draft({ type: "task" }), true, "goal");
    expect(out.plannerType).toBe("goal");
  });

  it("stores the picked priority", () => {
    const out = applyTriageDraft(row(), draft({ priority: 2 }), true);
    expect(out.priority).toBe(2);
  });
});
