import type {
  Planner,
  PlannerDependency,
  Queue,
} from "../../../contracts";
import { findCycleInGraph } from "../../../domain/precedence/findCycle";
import {
  purgeExpiredTrash,
  repointOnPermanentDelete,
  type PermanentDeleteResult,
} from "../../../domain/precedence/permanentDelete";
import {
  collectValidationEdges,
  contractPrecedenceEdges,
  detourComponentMap,
} from "../../../domain/precedence/validationEdges";

const TS = "2026-07-01T00:00:00.000Z";
const NOW = "2026-08-10T00:00:00.000Z";

function row(id: string, overrides: Partial<Planner> = {}): Planner {
  return {
    id,
    title: id,
    parentId: null,
    plannerType: "task",
    isReady: true,
    isTriaged: true,
    duration: 60,
    deadline: null,
    starts: null,
    recurrence: null,
    recurrenceExceptions: null,
    splitting: null,
    completedSegments: null,
    maxMinutesPerDay: null,
    earliestStartDate: null,
    allowedTimes: null,
    linkedItemId: null,
    notes: null,
    sortOrder: 0,
    completedStartTime: null,
    completedEndTime: null,
    priority: 5,
    userId: "u",
    color: null,
    locationId: null,
    useParentLocation: false,
    categoryId: null,
    createdAt: TS,
    updatedAt: TS,
    ...overrides,
  };
}

const step = (id: string, parentId: string, overrides: Partial<Planner> = {}) =>
  row(id, { parentId, isReady: null, ...overrides });

function queue(id: string, memberIds: string[]): Queue {
  return {
    id,
    title: id,
    sortOrder: 0,
    color: null,
    categoryId: null,
    userId: "u",
    createdAt: TS,
    updatedAt: TS,
    members: memberIds.map((plannerId, i) => ({
      id: `${id}-${plannerId}`,
      sortOrder: (i + 1) * 1024,
      queueId: id,
      plannerId,
      userId: "u",
      createdAt: TS,
      updatedAt: TS,
    })),
  };
}

function dep(predecessorId: string, successorId: string): PlannerDependency {
  return {
    id: `d-${predecessorId}-${successorId}`,
    predecessorId,
    successorId,
    userId: "u",
    createdAt: TS,
    updatedAt: TS,
  };
}

const pairs = (deps: PlannerDependency[]) =>
  deps.map((d) => `${d.predecessorId}->${d.successorId}`).sort();

const remove = (
  planner: Planner[],
  queues: Queue[],
  dependencies: PlannerDependency[],
  ids: string[],
) => repointOnPermanentDelete(planner, queues, dependencies, ids, NOW);

function validationCycle(planner: Planner[], queues: Queue[], dependencies: PlannerDependency[]) {
  return findCycleInGraph(
    contractPrecedenceEdges(
      collectValidationEdges(queues, dependencies, planner),
      detourComponentMap(planner),
    ),
  );
}

describe("repointOnPermanentDelete", () => {
  it("joins A to C when B between them is deleted, and describes the change", () => {
    const planner = [row("A"), row("B"), row("C", { userId: "owner" })];
    const dependencies = [dep("A", "B"), dep("B", "C")];
    const result = remove(planner, [], dependencies, ["B"]);

    expect(result.deletedIds).toEqual(["B"]);
    expect(result.planner.map((p) => p.id)).toEqual(["A", "C"]);
    expect(result.planner[0]).toBe(planner[0]);
    expect(result.repointed).toEqual([{ predecessorId: "A", successorId: "C", through: ["B"] }]);
    expect(result.refused).toEqual([]);
    expect(result.removedDependencies).toEqual(dependencies);
    expect(result.dependencies).toHaveLength(1);
    expect(result.dependencies[0]).toMatchObject({
      predecessorId: "A",
      successorId: "C",
      userId: "u",
      createdAt: NOW,
      updatedAt: NOW,
    });
    expect(result.dependencies[0].id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("returns the inputs themselves for no ids or unknown ids", () => {
    const planner = [row("A"), row("B")];
    const queues = [queue("q", ["A", "B"])];
    const dependencies = [dep("A", "B")];
    for (const ids of [[], ["missing"]]) {
      const result = remove(planner, queues, dependencies, ids);
      expect(result.planner).toBe(planner);
      expect(result.queues).toBe(queues);
      expect(result.dependencies).toBe(dependencies);
      expect(result.deletedIds).toEqual([]);
    }
  });

  it("keeps the dependency array when the deleted item had no dependencies", () => {
    const planner = [row("A"), row("B"), row("C")];
    const dependencies = [dep("A", "C")];
    const result = remove(planner, [], dependencies, ["B"]);
    expect(result.dependencies).toBe(dependencies);
  });

  it("carries order through a chain of deleted items", () => {
    const planner = [row("A"), row("B1"), row("B2"), row("C")];
    const result = remove(planner, [], [dep("A", "B1"), dep("B1", "B2"), dep("B2", "C")], ["B1", "B2"]);
    expect(result.repointed).toEqual([{ predecessorId: "A", successorId: "C", through: ["B1", "B2"] }]);
    expect(pairs(result.dependencies)).toEqual(["A->C"]);
  });

  it("joins every predecessor to every successor", () => {
    const planner = [row("A1"), row("A2"), row("B"), row("C1"), row("C2")];
    const dependencies = [dep("A1", "B"), dep("A2", "B"), dep("B", "C1"), dep("B", "C2")];
    expect(pairs(remove(planner, [], dependencies, ["B"]).dependencies)).toEqual([
      "A1->C1",
      "A1->C2",
      "A2->C1",
      "A2->C2",
    ]);
  });

  it("adds one dependency for a pair reached along several paths", () => {
    const planner = [row("A"), row("B1"), row("B2"), row("C")];
    const dependencies = [dep("A", "B1"), dep("B1", "C"), dep("A", "B2"), dep("B2", "C")];
    const result = remove(planner, [], dependencies, ["B1", "B2"]);
    expect(pairs(result.dependencies)).toEqual(["A->C"]);
    expect(result.repointed).toHaveLength(1);
  });

  it("skips a pair the user already has", () => {
    const planner = [row("A"), row("B"), row("C")];
    const dependencies = [dep("A", "B"), dep("B", "C"), dep("A", "C")];
    const result = remove(planner, [], dependencies, ["B"]);
    expect(result.dependencies).toEqual([dependencies[2]]);
    expect(result.refused).toEqual([{ predecessorId: "A", successorId: "C", through: ["B"], reason: "exists" }]);
  });

  it("skips a pair that would join an item to itself", () => {
    const planner = [row("A"), row("B")];
    const result = remove(planner, [], [dep("A", "B"), dep("B", "A")], ["B"]);
    expect(result.dependencies).toEqual([]);
    expect(result.refused.map((r) => r.reason)).toEqual(["same-item"]);
  });

  it("skips a pair inside one goal", () => {
    const planner = [row("G", { plannerType: "goal" }), step("G1", "G"), step("G2", "G", { sortOrder: 2048 }), row("B")];
    const result = remove(planner, [], [dep("G1", "B"), dep("B", "G2")], ["B"]);
    expect(result.dependencies).toEqual([]);
    expect(result.refused).toEqual([
      { predecessorId: "G1", successorId: "G2", through: ["B"], reason: "same-item" },
    ]);
  });

  it("refuses a pair that would close a cycle with an existing dependency", () => {
    const planner = [row("A"), row("B"), row("C")];
    const dependencies = [dep("A", "B"), dep("B", "C"), dep("C", "A")];
    const result = remove(planner, [], dependencies, ["B"]);
    expect(result.dependencies).toEqual([dependencies[2]]);
    expect(result.refused.map((r) => r.reason)).toEqual(["cycle"]);
  });

  it("refuses a pair that would close a cycle with a queue", () => {
    const planner = [row("A"), row("B"), row("C")];
    const queues = [queue("q", ["C", "A"])];
    const result = remove(planner, queues, [dep("A", "B"), dep("B", "C")], ["B"]);
    expect(result.dependencies).toEqual([]);
    expect(result.refused.map((r) => r.reason)).toEqual(["cycle"]);
    expect(result.queues).toBe(queues);
  });

  it("refuses a pair that would close a cycle through a detour link", () => {
    const planner = [
      row("A"),
      row("B"),
      row("C"),
      row("H", { plannerType: "goal" }),
      step("H1", "H", { linkedItemId: "A" }),
    ];
    const result = remove(planner, [], [dep("A", "B"), dep("B", "C"), dep("C", "H")], ["B"]);
    expect(pairs(result.dependencies)).toEqual(["C->H"]);
    expect(result.refused.map((r) => r.reason)).toEqual(["cycle"]);
  });

  it("checks each new pair against the pairs already added", () => {
    const planner = [row("A"), row("B"), row("C"), row("D")];
    const dependencies = [dep("A", "B"), dep("B", "C"), dep("C", "D"), dep("D", "A")];
    const result = remove(planner, [], dependencies, ["B", "D"]);
    expect(pairs(result.dependencies)).toEqual(["A->C"]);
    expect(result.refused).toEqual([{ predecessorId: "C", successorId: "A", through: ["D"], reason: "cycle" }]);
    expect(validationCycle(result.planner, result.queues, result.dependencies)).toBeNull();
  });

  it("refuses a pair whose end is not a valid dependency endpoint", () => {
    const planner = [row("A"), row("B"), row("U", { isTriaged: false }), row("P", { plannerType: "plan" })];
    const result = remove(planner, [], [dep("A", "B"), dep("B", "U"), dep("B", "P")], ["B"]);
    expect(result.dependencies).toEqual([]);
    expect(result.refused.map((r) => [r.successorId, r.reason])).toEqual([
      ["U", "invalid-endpoint"],
      ["P", "invalid-endpoint"],
    ]);
  });

  it("repoints through a deleted step and a deleted root alike", () => {
    const planner = [
      row("X"),
      row("G", { plannerType: "goal" }),
      step("G1", "G"),
      step("G2", "G", { sortOrder: 2048 }),
      row("R", { plannerType: "goal" }),
      step("R1", "R"),
      row("Y"),
      row("Z"),
    ];
    const dependencies = [dep("X", "G1"), dep("G1", "Y"), dep("X", "R"), dep("R", "Z")];
    const result = remove(planner, [], dependencies, ["G1", "R"]);
    expect(result.deletedIds.sort()).toEqual(["G1", "R", "R1"]);
    expect(pairs(result.dependencies)).toEqual(["X->Y", "X->Z"]);
    expect(result.planner.find((p) => p.id === "G")).toBe(planner[1]);
  });

  it("does not join order that ran between two different deleted nodes of one item", () => {
    const planner = [row("X"), row("R", { plannerType: "goal" }), step("R1", "R"), row("Y")];
    const dependencies = [dep("X", "R"), dep("R1", "Y")];
    const result = remove(planner, [], dependencies, ["R"]);
    expect(result.dependencies).toEqual([]);
    expect(result.repointed).toEqual([]);
    expect(result.removedDependencies).toEqual(dependencies);
  });

  it("drops deleted items from their queues without turning queue order into dependencies", () => {
    const planner = [row("A"), row("B"), row("C"), row("D")];
    const queues = [queue("q", ["A", "B", "C"]), queue("other", ["D"])];
    const dependencies = [dep("B", "D")];
    const result = remove(planner, queues, dependencies, ["B"]);
    expect(result.queues[0].members.map((m) => m.plannerId)).toEqual(["A", "C"]);
    expect(result.queues[1]).toBe(queues[1]);
    expect(result.removedQueueMembers).toEqual([{ queueId: "q", plannerId: "B" }]);
    expect(result.dependencies).toEqual([]);
    expect(result.repointed).toEqual([]);
  });

  it("clears the link of a surviving detour placeholder", () => {
    const planner = [
      row("B"),
      row("H", { plannerType: "goal" }),
      step("H1", "H", { linkedItemId: "B" }),
      row("D", { plannerType: "goal" }),
      step("D1", "D", { linkedItemId: "B" }),
    ];
    const result = remove(planner, [], [], ["B", "D"]);
    expect(result.clearedDetourPlaceholderIds).toEqual(["H1"]);
    expect(result.planner.map((p) => [p.id, p.linkedItemId])).toEqual([
      ["H", null],
      ["H1", null],
    ]);
    expect(result.planner[0]).toBe(planner[1]);
  });
});

// A small seeded generator, so a failure names a seed that reproduces it.
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface World {
  planner: Planner[];
  queues: Queue[];
  dependencies: PlannerDependency[];
  rootOf: Map<string, string>;
}

// Roots R0..Rn, some goals with steps and nested steps. With `consistent`,
// every dependency and queue runs from a lower-numbered root to a higher one,
// so the data is acyclic as the app keeps it; without it, order is random and
// may hold the stale cycles an older client or a race could leave behind.
function randomWorld(rand: () => number, consistent: boolean): World {
  const planner: Planner[] = [];
  const rootOf = new Map<string, string>();
  const rank = new Map<string, number>();
  const rootCount = 4 + Math.floor(rand() * 5);
  for (let r = 0; r < rootCount; r++) {
    const rootId = `R${r}`;
    const isGoal = rand() < 0.6;
    planner.push(row(rootId, { plannerType: isGoal ? "goal" : "task" }));
    rootOf.set(rootId, rootId);
    rank.set(rootId, r);
    if (!isGoal) continue;
    const stepCount = 1 + Math.floor(rand() * 3);
    for (let s = 0; s < stepCount; s++) {
      const stepId = `${rootId}.${s}`;
      const nested = rand() < 0.3;
      planner.push(step(stepId, rootId, { plannerType: nested ? "goal" : "task", sortOrder: (s + 1) * 1024 }));
      rootOf.set(stepId, rootId);
      if (!nested) continue;
      for (let c = 0; c < 2; c++) {
        planner.push(step(`${stepId}.${c}`, stepId, { sortOrder: (c + 1) * 1024 }));
        rootOf.set(`${stepId}.${c}`, rootId);
      }
    }
  }

  const ids = planner.map((p) => p.id);
  const pick = () => ids[Math.floor(rand() * ids.length)];
  const rankOf = (id: string) => rank.get(rootOf.get(id)!)!;
  const dependencies: PlannerDependency[] = [];
  const seen = new Set<string>();
  const wanted = rootCount * 2;
  for (let attempt = 0; attempt < wanted * 4 && dependencies.length < wanted; attempt++) {
    let predecessorId = pick();
    let successorId = pick();
    if (rankOf(predecessorId) === rankOf(successorId)) continue;
    if (consistent && rankOf(predecessorId) > rankOf(successorId)) {
      [predecessorId, successorId] = [successorId, predecessorId];
    }
    const key = `${predecessorId}>${successorId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    dependencies.push(dep(predecessorId, successorId));
  }

  const roots = planner.filter((p) => p.parentId == null).map((p) => p.id);
  const queued = roots.filter(() => rand() < 0.6);
  const first = queued.filter(() => rand() < 0.5);
  const second = queued.filter((id) => !first.includes(id));
  const queues: Queue[] = [];
  for (const [name, members] of [["q1", first], ["q2", second]] as const) {
    if (members.length < 2) continue;
    const ordered = consistent
      ? [...members].sort((a, b) => rankOf(a) - rankOf(b))
      : [...members].sort(() => rand() - 0.5);
    queues.push(queue(name, ordered));
  }
  return { planner, queues, dependencies, rootOf };
}

function pickDeletions(rand: () => number, world: World): string[] {
  const ids = world.planner.map((p) => p.id);
  const count = 1 + Math.floor(rand() * 3);
  return Array.from({ length: count }, () => ids[Math.floor(rand() * ids.length)]);
}

function reaches(dependencies: PlannerDependency[], fromId: string, toId: string): boolean {
  const stack = [fromId];
  const seen = new Set<string>();
  while (stack.length > 0) {
    const id = stack.pop()!;
    for (const d of dependencies) {
      if (d.predecessorId !== id || seen.has(d.successorId)) continue;
      if (d.successorId === toId) return true;
      seen.add(d.successorId);
      stack.push(d.successorId);
    }
  }
  return false;
}

// Everything a permanent delete must guarantee whatever the input.
function structuralProblems(world: World, result: PermanentDeleteResult): string[] {
  const problems: string[] = [];
  const deleted = new Set(result.deletedIds);
  const surviving = new Set(result.planner.map((p) => p.id));
  const seenPairs = new Set<string>();
  for (const d of result.dependencies) {
    const key = `${d.predecessorId}->${d.successorId}`;
    if (seenPairs.has(key)) problems.push(`duplicate ${key}`);
    seenPairs.add(key);
    if (!surviving.has(d.predecessorId) || !surviving.has(d.successorId)) problems.push(`dangling ${key}`);
    if (world.rootOf.get(d.predecessorId) === world.rootOf.get(d.successorId)) problems.push(`same item ${key}`);
  }
  for (const r of result.repointed) {
    if (!reaches(world.dependencies, r.predecessorId, r.successorId)) {
      problems.push(`repointed ${r.predecessorId}->${r.successorId} with no original path`);
    }
  }
  for (const q of result.queues) {
    for (const m of q.members) if (deleted.has(m.plannerId)) problems.push(`queued ${m.plannerId}`);
  }
  return problems;
}

describe("repointOnPermanentDelete on random graphs", () => {
  it("never creates a cycle, a duplicate or a same-item edge, and keeps every order consistent data carried", () => {
    let repointed = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const rand = seededRandom(seed);
      const world = randomWorld(rand, true);
      expect(validationCycle(world.planner, world.queues, world.dependencies)).toBeNull();
      const result = remove(world.planner, world.queues, world.dependencies, pickDeletions(rand, world));
      repointed += result.repointed.length;
      const problems = structuralProblems(world, result);
      if (validationCycle(result.planner, result.queues, result.dependencies)) problems.push("cycle");
      for (const r of result.refused) {
        if (r.reason !== "exists") problems.push(`refused ${r.predecessorId}->${r.successorId}: ${r.reason}`);
      }

      // Every path X -> (one deleted endpoint, repeated) -> Y survives as X -> Y.
      const deleted = new Set(result.deletedIds);
      const resultPairs = new Set(result.dependencies.map((d) => `${d.predecessorId}->${d.successorId}`));
      for (const into of world.dependencies) {
        if (deleted.has(into.predecessorId) || !deleted.has(into.successorId)) continue;
        const stack = [into.successorId];
        const seen = new Set<string>();
        while (stack.length > 0) {
          const id = stack.pop()!;
          if (seen.has(id)) continue;
          seen.add(id);
          for (const out of world.dependencies) {
            if (out.predecessorId !== id) continue;
            if (deleted.has(out.successorId)) stack.push(out.successorId);
            else if (!resultPairs.has(`${into.predecessorId}->${out.successorId}`)) {
              problems.push(`lost ${into.predecessorId}->${out.successorId}`);
            }
          }
        }
      }
      expect({ seed, problems }).toEqual({ seed, problems: [] });
    }
    expect(repointed).toBeGreaterThan(100);
  });

  it("never adds a cycle to stale data that the deletion alone leaves acyclic", () => {
    let checked = 0;
    let refusedForCycle = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const rand = seededRandom(seed * 7919);
      const world = randomWorld(rand, false);
      const result = remove(world.planner, world.queues, world.dependencies, pickDeletions(rand, world));
      const problems = structuralProblems(world, result);
      const originalIds = new Set(world.dependencies.map((d) => d.id));
      const withoutRepoints = result.dependencies.filter((d) => originalIds.has(d.id));
      if (!validationCycle(result.planner, result.queues, withoutRepoints)) {
        checked++;
        refusedForCycle += result.refused.filter((r) => r.reason === "cycle").length;
        if (validationCycle(result.planner, result.queues, result.dependencies)) problems.push("cycle");
      }
      expect({ seed, problems }).toEqual({ seed, problems: [] });
    }
    expect(checked).toBeGreaterThan(50);
    expect(refusedForCycle).toBeGreaterThan(0);
  });
});

describe("purgeExpiredTrash", () => {
  const now = new Date(NOW);
  const trashed = (id: string, trashedAt: string, overrides: Partial<Planner> = {}) =>
    row(id, { lifecycleState: "TRASHED", trashedAt, ...overrides });

  it("deletes rows trashed at least the retention period ago, repointing through them", () => {
    const planner = [
      row("A"),
      trashed("B", "2026-07-01T00:00:00.000Z"),
      row("C"),
      trashed("Edge", "2026-07-11T00:00:00.000Z"),
      trashed("Recent", "2026-07-11T00:00:00.001Z"),
    ];
    const result = purgeExpiredTrash(planner, [], [dep("A", "B"), dep("B", "C")], now);
    expect(result.deletedIds.sort()).toEqual(["B", "Edge"]);
    expect(result.planner.map((p) => p.id)).toEqual(["A", "C", "Recent"]);
    expect(pairs(result.dependencies)).toEqual(["A->C"]);
    expect(result.dependencies[0].createdAt).toBe(NOW);
  });

  it("deletes a trashed goal with every step stamped alongside it", () => {
    const stamp = "2026-07-01T00:00:00.000Z";
    const planner = [
      trashed("G", stamp, { plannerType: "goal" }),
      trashed("G1", stamp, { parentId: "G", isReady: null }),
      row("T"),
    ];
    const result = purgeExpiredTrash(planner, [], [], now);
    expect(result.deletedIds.sort()).toEqual(["G", "G1"]);
    expect(result.planner).toEqual([planner[2]]);
  });

  it("deletes an expired trashed step and leaves its goal untouched", () => {
    const planner = [
      row("G", { plannerType: "goal", isReady: false }),
      trashed("G1", "2026-07-01T00:00:00.000Z", { parentId: "G", isReady: null }),
    ];
    const result = purgeExpiredTrash(planner, [], [], now);
    expect(result.planner).toEqual([planner[0]]);
    expect(result.planner[0]).toBe(planner[0]);
  });

  it("returns the inputs themselves when nothing has expired", () => {
    const planner = [
      row("A"),
      trashed("Recent", "2026-08-01T00:00:00.000Z"),
      trashed("Unreadable", "later"),
      row("Restored", { trashedAt: "2026-01-01T00:00:00.000Z" }),
    ];
    const queues = [queue("q", ["A", "Recent"])];
    const dependencies = [dep("A", "Recent")];
    const result = purgeExpiredTrash(planner, queues, dependencies, now);
    expect(result.planner).toBe(planner);
    expect(result.queues).toBe(queues);
    expect(result.dependencies).toBe(dependencies);
  });
});
