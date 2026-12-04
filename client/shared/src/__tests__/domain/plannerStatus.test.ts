import {
  percentOf,
  subtreeHasCompletedWork,
} from "../../domain/plannerStatus";
import { newPlannerRow } from "../../domain/plannerFactory";
import type { Planner } from "../../contracts";

function row(id: string, overrides: Partial<Planner> = {}): Planner {
  return {
    ...newPlannerRow({
      id,
      title: id,
      parentId: null,
      plannerType: "goal",
      isReady: true,
      isTriaged: true,
      duration: 30,
      sortOrder: 0,
      priority: 3,
      userId: "user-1",
      color: "#336699",
      useParentLocation: false,
      nowIso: "2026-07-05T08:00:00.000Z",
    }),
    ...overrides,
  };
}

const DONE = "2026-07-06T09:00:00.000Z";

describe("subtreeHasCompletedWork", () => {
  it("is true when the root itself is completed", () => {
    const root = row("r", { completedEndTime: DONE });
    expect(subtreeHasCompletedWork([root], "r")).toBe(true);
  });

  it("is true when a descendant is completed", () => {
    const root = row("r");
    const child = row("c", { parentId: "r" });
    const grandchild = row("gc", { parentId: "c", completedEndTime: DONE });
    expect(subtreeHasCompletedWork([root, child, grandchild], "r")).toBe(true);
  });

  it("ignores completed rows outside the subtree", () => {
    const root = row("r");
    const other = row("o", { completedEndTime: DONE });
    expect(subtreeHasCompletedWork([root, other], "r")).toBe(false);
  });
});

describe("percentOf", () => {
  it("rounds to a whole percent", () => {
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(2, 3)).toBe(67);
  });

  it("is 0 when the total is 0", () => {
    expect(percentOf(5, 0)).toBe(0);
  });
});
