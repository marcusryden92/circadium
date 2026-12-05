import type { Planner, PlannerDependency } from "@/types/prisma";
import { buildLinkTargets } from "@/app/(protected)/items/[id]/subtasks/_components/EditDrawer/_utils/buildLinkTargets";

const TS = "2026-01-01T00:00:00.000Z";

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

function dep(predecessorId: string, successorId: string): PlannerDependency {
  return {
    id: `dep-${predecessorId}-${successorId}`,
    predecessorId,
    successorId,
    userId: "u",
    createdAt: TS,
    updatedAt: TS,
  };
}

describe("buildLinkTargets", () => {
  const planner = [
    row("host", { plannerType: "goal" }),
    row("step", { parentId: "host", sortOrder: 1024 }),
    row("target"),
    row("free"),
    row("paused", { lifecycleState: "PAUSED" }),
    row("parked", { lifecycleState: "PARKED" }),
    row("trashed", { lifecycleState: "TRASHED" }),
  ];

  it("offers active items only", () => {
    const { options } = buildLinkTargets(planner, "step", [], []);
    expect(options.map((o) => o.value)).toEqual(["free", "target"]);
  });

  it("still blocks a target connected to the host through a hidden item", () => {
    const { blocked } = buildLinkTargets(planner, "step", [], [
      dep("host", "paused"),
      dep("paused", "target"),
    ]);
    expect([...blocked]).toEqual(["target"]);
  });
});
