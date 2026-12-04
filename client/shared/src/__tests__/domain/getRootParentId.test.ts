import { getRootParentId } from "../../domain/goalPageHandlers";
import { newPlannerRow } from "../../domain/plannerFactory";
import type { Planner } from "../../contracts";

function row(id: string, parentId: string | null): Planner {
  return newPlannerRow({
    id,
    title: id,
    parentId,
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
  });
}

describe("getRootParentId", () => {
  it("returns the item itself for a root", () => {
    expect(getRootParentId([row("root", null)], "root")).toBe("root");
  });

  it("walks to the top of the parent chain", () => {
    const planner = [row("root", null), row("mid", "root"), row("leaf", "mid")];
    expect(getRootParentId(planner, "leaf")).toBe("root");
  });

  it("is undefined for an unknown id", () => {
    expect(getRootParentId([row("root", null)], "missing")).toBeUndefined();
  });

  it("is undefined when the chain ends at a missing parent", () => {
    expect(getRootParentId([row("leaf", "gone")], "leaf")).toBeUndefined();
  });

  it("stops on a parent cycle instead of recursing forever", () => {
    const planner = [row("a", "c"), row("b", "a"), row("c", "b")];
    expect(getRootParentId(planner, "b")).toBeUndefined();
  });

  it("stops on a row that is its own parent", () => {
    expect(getRootParentId([row("a", "a")], "a")).toBeUndefined();
  });
});
