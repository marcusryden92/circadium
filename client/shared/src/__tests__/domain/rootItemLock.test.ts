import {
  getRootItem,
  isSubtaskCompletionLocked,
} from "../../domain/goalPageHandlers";
import { newPlannerRow } from "../../domain/plannerFactory";
import type { Planner } from "../../contracts";

function row(id: string, parentId: string | null, isReady: boolean): Planner {
  return newPlannerRow({
    id,
    title: id,
    parentId,
    plannerType: "goal",
    isReady,
    isTriaged: true,
    duration: 30,
    sortOrder: 0,
    priority: 3,
    userId: "user-1",
    color: "#336699",
    useParentLocation: false,
    nowIso: "2026-07-05T08:00:00.000Z",
  });
}

describe("getRootItem", () => {
  it("walks to the top of the parent chain", () => {
    const planner = [
      row("root", null, true),
      row("mid", "root", true),
      row("leaf", "mid", true),
    ];
    expect(getRootItem(planner, "leaf")?.id).toBe("root");
    expect(getRootItem(planner, "root")?.id).toBe("root");
  });

  it("is undefined for an unknown id", () => {
    expect(getRootItem([row("a", null, true)], "missing")).toBeUndefined();
  });
});

describe("isSubtaskCompletionLocked", () => {
  it("locks while the root is not ready", () => {
    const planner = [row("root", null, false), row("leaf", "root", true)];
    expect(isSubtaskCompletionLocked(planner, "leaf")).toBe(true);
  });

  it("unlocks once the root is ready", () => {
    const planner = [row("root", null, true), row("leaf", "root", false)];
    expect(isSubtaskCompletionLocked(planner, "leaf")).toBe(false);
  });

  it("is false for an unknown id", () => {
    expect(isSubtaskCompletionLocked([], "missing")).toBe(false);
  });
});
