import { planArchiveSweep } from "@/hooks/useArchiveSweepOnLoad";
import {
  archiveOnCompletion,
  lifecycleStateOf,
  restoreItem,
} from "@circadium/shared/domain/plannerLifecycle";
import type { Planner } from "@/types/prisma";

const TS = "2026-01-01T00:00:00.000Z";
const done = {
  completedStartTime: "2026-02-01T09:00:00.000Z",
  completedEndTime: "2026-02-01T10:00:00.000Z",
};

function row(id: string, fields: Partial<Planner> = {}): Planner {
  return {
    id,
    title: id,
    parentId: null,
    plannerType: "task",
    isReady: true,
    isTriaged: true,
    duration: 30,
    sortOrder: 0,
    priority: 3,
    userId: "u",
    linkedItemId: null,
    recurrence: null,
    completedStartTime: null,
    completedEndTime: null,
    completedSegments: null,
    createdAt: TS,
    updatedAt: TS,
    ...fields,
  } as unknown as Planner;
}

const completedGoal = (): Planner[] => [
  row("G", { plannerType: "goal", ...done }),
  row("s1", { parentId: "G", ...done }),
  row("s2", { parentId: "G", ...done }),
];

describe("planArchiveSweep", () => {
  it("archives a goal left complete and active", () => {
    const next = planArchiveSweep(completedGoal());
    expect(next).not.toBeNull();
    expect(next!.map(lifecycleStateOf)).toEqual([
      "ARCHIVED",
      "ARCHIVED",
      "ARCHIVED",
    ]);
    expect(next![0].archivedReason).toBe("COMPLETED");
  });

  it("writes nothing when every goal is open, archived or already swept", () => {
    const swept = planArchiveSweep(completedGoal())!;
    expect(planArchiveSweep(swept)).toBeNull();
    expect(
      planArchiveSweep([
        row("G", { plannerType: "goal" }),
        row("s1", { parentId: "G", ...done }),
      ]),
    ).toBeNull();
  });

  it("does not catch a goal the user restored from the Archive", () => {
    const archived = archiveOnCompletion(completedGoal(), "G");
    expect(lifecycleStateOf(archived[0])).toBe("ARCHIVED");
    const restored = restoreItem(archived, "G");
    expect(lifecycleStateOf(restored[0])).toBe("ACTIVE");
    expect(planArchiveSweep(restored)).toBeNull();
  });
});
