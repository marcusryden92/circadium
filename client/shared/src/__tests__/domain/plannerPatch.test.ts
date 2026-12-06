import { patchPlanner, setPlannerLocation } from "../../domain/plannerPatch";
import { newPlannerRow } from "../../domain/plannerFactory";
import type { Planner } from "../../contracts";

function row(id: string, overrides: Partial<Planner> = {}): Planner {
  return {
    ...newPlannerRow({
      id,
      title: id,
      parentId: null,
      plannerType: "task",
      isReady: true,
      isTriaged: true,
      duration: 30,
      sortOrder: 0,
      priority: 3,
      userId: "user-1",
      color: "#336699",
      useParentLocation: true,
      nowIso: "2026-07-05T08:00:00.000Z",
    }),
    ...overrides,
  };
}

const NOW = "2026-07-06T09:00:00.000Z";

describe("patchPlanner", () => {
  it("patches only the target row and stamps updatedAt", () => {
    const planner = [row("a"), row("b")];
    const next = patchPlanner(planner, "a", { duration: 45 }, NOW);
    expect(next[0]).toMatchObject({ id: "a", duration: 45, updatedAt: NOW });
    expect(next[1]).toBe(planner[1]);
  });

  it("returns an unchanged copy when the id is absent", () => {
    const planner = [row("a")];
    const next = patchPlanner(planner, "missing", { duration: 45 }, NOW);
    expect(next[0]).toBe(planner[0]);
  });
});

describe("setPlannerLocation", () => {
  it("sets the location, stops inheriting and stamps updatedAt", () => {
    const planner = [row("a", { useParentLocation: true })];
    const next = setPlannerLocation(planner, "a", "loc-1", NOW);
    expect(next[0]).toMatchObject({
      locationId: "loc-1",
      useParentLocation: false,
      updatedAt: NOW,
    });
  });

  it("clears the location to Anywhere", () => {
    const planner = [row("a", { locationId: "loc-1" })];
    const next = setPlannerLocation(planner, "a", null, NOW);
    expect(next[0].locationId).toBeNull();
    expect(next[0].useParentLocation).toBe(false);
  });
});
