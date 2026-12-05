import type { Planner } from "@/types/prisma";
import { nestRootsUnder } from "@/app/(protected)/library/_lib/bulkNest";

const TS = "2026-01-01T00:00:00.000Z";

function row(id: string, overrides: Partial<Planner> = {}): Planner {
  return {
    id,
    title: id,
    parentId: null,
    plannerType: "task",
    isTriaged: true,
    isReady: true,
    duration: 30,
    deadline: null,
    sortOrder: 0,
    recurrence: null,
    completedStartTime: null,
    completedEndTime: null,
    completedSegments: null,
    splitting: null,
    linkedItemId: null,
    categoryId: null,
    maxMinutesPerDay: null,
    color: null,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  } as Planner;
}

describe("nestRootsUnder", () => {
  it("run on every row, it keeps hidden rows and appends after a hidden step", () => {
    const trashedStep = row("goal-trashed", {
      parentId: "goal",
      sortOrder: 2048,
      lifecycleState: "TRASHED",
    });
    const paused = row("paused", { lifecycleState: "PAUSED" });
    const all = [
      row("goal", { plannerType: "goal", deadline: "2026-09-01T00:00:00.000Z" }),
      row("goal-step", { parentId: "goal", sortOrder: 1024 }),
      trashedStep,
      row("item"),
      paused,
    ];
    const { next, failures } = nestRootsUnder(
      all,
      ["item"],
      "goal",
      [],
      [],
      () => undefined,
    );
    expect(failures).toEqual([]);
    const nested = next.find((p) => p.id === "item")!;
    expect(nested.parentId).toBe("goal");
    expect(nested.sortOrder).toBeGreaterThan(2048);
    expect(next.find((p) => p.id === "goal-trashed")).toBe(trashedStep);
    expect(next.find((p) => p.id === "paused")).toBe(paused);
  });
});
