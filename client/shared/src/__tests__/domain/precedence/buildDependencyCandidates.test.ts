import type { Planner, PlannerDependency } from "../../../contracts";
import { buildDependencyCandidates } from "../../../domain/precedence/buildDependencyCandidates";

const TS = "2026-07-01T00:00:00.000Z";

function row(
  id: string,
  overrides: Partial<Planner> = {},
): Planner {
  return {
    id,
    title: id,
    parentId: null,
    plannerType: "task",
    isTriaged: true,
    sortOrder: 0,
    createdAt: TS,
    recurrence: null,
    completedStartTime: null,
    completedEndTime: null,
    completedSegments: null,
    splitting: null,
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

function build(
  planner: Planner[],
  anchorId: string,
  dependencies: PlannerDependency[] = [],
  linkedIds: string[] = [],
) {
  return buildDependencyCandidates({
    planner,
    queues: [],
    dependencies,
    anchorId,
    linkedIds: new Set(linkedIds),
  });
}

describe("buildDependencyCandidates", () => {
  it("marks a candidate that would close a loop", () => {
    // anchor A already precedes B (B depends on A); picking B as A's
    // prerequisite would close A -> B -> A.
    const planner = [row("A"), row("B"), row("C")];
    const result = build(planner, "A", [dep("A", "B")]);
    const byId = new Map(result.map((r) => [r.planner.id, r]));
    expect(byId.get("B")?.blockedReason).toBe("loop");
    expect(byId.get("C")?.blockedReason).toBeNull();
  });

  it("follows loops transitively", () => {
    const planner = [row("A"), row("B"), row("C")];
    const result = build(planner, "A", [dep("A", "B"), dep("B", "C")]);
    const byId = new Map(result.map((r) => [r.planner.id, r]));
    expect(byId.get("C")?.blockedReason).toBe("loop");
  });

  it("omits the anchor and items already linked", () => {
    const planner = [row("A"), row("B"), row("C")];
    const ids = build(planner, "A", [], ["B"]).map((r) => r.planner.id);
    expect(ids).toEqual(["C"]);
  });

  it("marks the anchor's own subtree and goal as same-goal", () => {
    const planner = [
      row("G", { plannerType: "goal" }),
      row("g1", { parentId: "G" }),
      row("g2", { parentId: "G" }),
      row("X"),
    ];
    const result = build(planner, "g1");
    const byId = new Map(result.map((r) => [r.planner.id, r]));
    expect(byId.get("G")?.blockedReason).toBe("same-goal");
    expect(byId.get("g2")?.blockedReason).toBe("same-goal");
    expect(byId.get("X")?.blockedReason).toBeNull();
    expect(byId.has("g1")).toBe(false);
  });

  it("drops completed items but keeps unfinished ones", () => {
    const planner = [
      row("A"),
      row("done", {
        completedStartTime: TS,
        completedEndTime: TS,
      }),
      row("open"),
    ];
    const ids = build(planner, "A").map((r) => r.planner.id);
    expect(ids).toEqual(["open"]);
  });

  it("drops plans and untriaged roots", () => {
    const planner = [
      row("A"),
      row("plan", { plannerType: "plan" }),
      row("jot", { isTriaged: false }),
    ];
    expect(build(planner, "A")).toEqual([]);
  });

  it("builds breadcrumbs from the ancestor titles, root first", () => {
    const planner = [
      row("A"),
      row("G", { title: "Goal", plannerType: "goal" }),
      row("S", { title: "Sub", parentId: "G", plannerType: "goal" }),
      row("I", { title: "", parentId: "S" }),
      row("U", { title: "Leaf", parentId: "G" }),
    ];
    const byId = new Map(
      build(planner, "A").map((r) => [r.planner.id, r]),
    );
    expect(byId.get("G")?.crumbs).toBe("");
    expect(byId.get("S")?.crumbs).toBe("Goal");
    expect(byId.get("I")?.crumbs).toBe("Goal \u203A Sub");
    expect(byId.get("U")?.crumbs).toBe("Goal");
  });

  it("sorts eligible rows first, then by title within each group", () => {
    const planner = [
      row("A"),
      row("b", { title: "Bravo" }),
      row("a", { title: "Alpha" }),
      row("loop", { title: "Aardvark" }),
      row("none", { title: "" }),
    ];
    const result = build(planner, "A", [dep("A", "loop")]);
    expect(result.map((r) => r.planner.id)).toEqual([
      "none",
      "a",
      "b",
      "loop",
    ]);
    expect(result.map((r) => r.blockedReason)).toEqual([
      null,
      null,
      null,
      "loop",
    ]);
  });

  it("offers only active items, while a loop through a hidden one still blocks", () => {
    // A precedes the paused H, which precedes C: picking C as A's
    // prerequisite would close A -> H -> C -> A.
    const planner = [
      row("A"),
      row("H", { lifecycleState: "PAUSED" }),
      row("T", { lifecycleState: "TRASHED" }),
      row("C"),
    ];
    const result = build(planner, "A", [dep("A", "H"), dep("H", "C")]);
    const byId = new Map(result.map((r) => [r.planner.id, r]));
    expect([...byId.keys()]).toEqual(["C"]);
    expect(byId.get("C")?.blockedReason).toBe("loop");
  });
});
