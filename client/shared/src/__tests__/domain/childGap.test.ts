import {
  boundaryGapMinutes,
  normalizeChildGapMinutes,
} from "../../domain/childGap";
import { getScheduledLeafSequence } from "../../domain/goalPageHandlers";
import { newPlannerRow } from "../../domain/plannerFactory";
import type { Planner } from "../../contracts";

function row(
  id: string,
  parentId: string | null,
  sortOrder: number,
  overrides: Partial<Planner> = {},
): Planner {
  return {
    ...newPlannerRow({
      id,
      title: id,
      parentId,
      plannerType: parentId === null ? "goal" : "task",
      isReady: true,
      isTriaged: true,
      duration: 30,
      sortOrder,
      priority: 3,
      userId: "u",
      color: null,
      useParentLocation: false,
      nowIso: "2026-01-01T00:00:00.000Z",
    }),
    ...overrides,
  };
}

describe("normalizeChildGapMinutes", () => {
  it("keeps a positive number of minutes, floored", () => {
    expect(normalizeChildGapMinutes(15)).toBe(15);
    expect(normalizeChildGapMinutes(45.9)).toBe(45);
  });

  it("reads zero, negatives and non-numbers as no gap", () => {
    expect(normalizeChildGapMinutes(0)).toBeNull();
    expect(normalizeChildGapMinutes(-5)).toBeNull();
    expect(normalizeChildGapMinutes(null)).toBeNull();
    expect(normalizeChildGapMinutes("15")).toBeNull();
    expect(normalizeChildGapMinutes(Number.NaN)).toBeNull();
  });
});

describe("boundaryGapMinutes", () => {
  // root (gap 20) -> [a (goal, gap 5) -> [a1, a2], b]
  const planners = [
    row("root", null, 0, { childGapMinutes: 20 }),
    row("a", "root", 1024, { plannerType: "goal", childGapMinutes: 5 }),
    row("a1", "a", 1024),
    row("a2", "a", 2048),
    row("b", "root", 2048),
  ];
  const byId = new Map(planners.map((p) => [p.id, p]));
  const paths = new Map<string, string[]>();
  const sequence = getScheduledLeafSequence(
    planners,
    "root",
    undefined,
    false,
    paths,
  );

  it("records each leaf's path from the walk entry down to the leaf", () => {
    expect(sequence.map((p) => p.id)).toEqual(["a1", "a2", "b"]);
    expect(paths.get("a1")).toEqual(["root", "a", "a1"]);
    expect(paths.get("b")).toEqual(["root", "b"]);
  });

  it("takes the gap of the deepest node both leaves share", () => {
    expect(boundaryGapMinutes(paths.get("a1")!, paths.get("a2")!, byId)).toBe(5);
    expect(boundaryGapMinutes(paths.get("a2")!, paths.get("b")!, byId)).toBe(20);
  });

  it("reads no gap when the paths share nothing", () => {
    expect(boundaryGapMinutes(["x", "x1"], ["y", "y1"], byId)).toBe(0);
  });
});
