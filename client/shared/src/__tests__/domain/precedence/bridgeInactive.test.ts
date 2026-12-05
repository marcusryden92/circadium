import type {
  Planner,
  PlannerDependency,
  PlannerLifecycleState,
  Queue,
} from "../../../contracts";
import { activePlanner } from "../../../domain/plannerLifecycle";
import {
  bridgeInactiveEndpoints,
  bridgedDependencyId,
  detourSplicesTarget,
} from "../../../domain/precedence/bridgeInactive";
import { wouldCreateCycleAddingDependency } from "../../../domain/precedence/findCycle";
import { buildPrecedenceEdges } from "../../../engine/helpers/Scheduler/precedenceEdges";

const TS = "2026-07-01T00:00:00.000Z";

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

const inState = (id: string, lifecycleState: PlannerLifecycleState, overrides: Partial<Planner> = {}) =>
  row(id, { lifecycleState, ...overrides });

const completed = {
  completedStartTime: "2026-06-30T09:00:00.000Z",
  completedEndTime: "2026-06-30T10:00:00.000Z",
};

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

// The edges the engine would build from the bridged input, as from->to
// strings, so a test reads as the order the engine sees.
function engineOrder(planner: Planner[], queues: Queue[], dependencies: PlannerDependency[]): string[] {
  const bridged = bridgeInactiveEndpoints(planner, queues, dependencies);
  return buildPrecedenceEdges(bridged.queues, bridged.dependencies, activePlanner(planner))
    .map((e) => `${e.fromId}->${e.toId}`)
    .sort();
}

const pairs = (deps: PlannerDependency[]) =>
  deps.map((d) => `${d.predecessorId}->${d.successorId}`).sort();

describe("bridgeInactiveEndpoints", () => {
  it("returns the inputs themselves when every row is active", () => {
    const planner = [row("A"), row("B")];
    const queues = [queue("q", ["A", "B"])];
    const dependencies = [dep("A", "B")];
    const result = bridgeInactiveEndpoints(planner, queues, dependencies);
    expect(result.queues).toBe(queues);
    expect(result.dependencies).toBe(dependencies);
    expect(result.bridged).toEqual([]);
  });

  it("returns the inputs themselves when no non-active row is an endpoint", () => {
    const planner = [row("A"), row("B"), inState("P", "PAUSED")];
    const queues = [queue("q", ["A", "B"])];
    const dependencies = [dep("A", "B")];
    const result = bridgeInactiveEndpoints(planner, queues, dependencies);
    expect(result.queues).toBe(queues);
    expect(result.dependencies).toBe(dependencies);
  });

  it("orders C after A in a queue when B between them is paused", () => {
    const planner = [row("A"), inState("B", "PAUSED"), row("C")];
    const queues = [queue("q", ["A", "B", "C"]), queue("other", ["A"])];
    const dependencies = [dep("A", "C")];
    const result = bridgeInactiveEndpoints(planner, queues, dependencies);

    expect(result.queues[0].members.map((m) => m.plannerId)).toEqual(["A", "C"]);
    expect(result.queues[1]).toBe(queues[1]);
    expect(result.dependencies).toBe(dependencies);
    expect(result.bridged).toEqual([]);
    expect(engineOrder(planner, queues, [])).toEqual(["A->C"]);
  });

  it("orders C after A when a dependency chain runs through a parked B", () => {
    const planner = [row("A"), inState("B", "PARKED"), row("C")];
    const result = bridgeInactiveEndpoints(planner, [], [dep("A", "B"), dep("B", "C")]);

    expect(result.bridged).toEqual([
      { dependencyId: bridgedDependencyId("A", "C"), predecessorId: "A", successorId: "C", through: ["B"] },
    ]);
    expect(pairs(result.dependencies)).toEqual(["A->C"]);
    expect(result.dependencies[0].id).toBe("bridge:A->C");
    expect(engineOrder(planner, [], [dep("A", "B"), dep("B", "C")])).toEqual(["A->C"]);
  });

  it("carries order through a chain of several non-active items", () => {
    const planner = [row("A"), inState("B", "PAUSED"), inState("C", "TRASHED"), inState("D", "ARCHIVED"), row("E")];
    const dependencies = [dep("A", "B"), dep("B", "C"), dep("C", "D"), dep("D", "E")];
    const result = bridgeInactiveEndpoints(planner, [], dependencies);
    expect(result.bridged.map((b) => [b.predecessorId, b.successorId, b.through])).toEqual([
      ["A", "E", ["B", "C", "D"]],
    ]);
  });

  it("joins every predecessor to every successor of a non-active item", () => {
    const planner = [row("A1"), row("A2"), inState("B", "PAUSED"), row("C1"), row("C2")];
    const dependencies = [dep("A1", "B"), dep("A2", "B"), dep("B", "C1"), dep("B", "C2")];
    expect(pairs(bridgeInactiveEndpoints(planner, [], dependencies).dependencies)).toEqual([
      "A1->C1",
      "A1->C2",
      "A2->C1",
      "A2->C2",
    ]);
  });

  it("bridges through a trashed step of an active goal, keeping the goal's other node-level links", () => {
    const planner = [
      row("X"),
      row("G", { plannerType: "goal" }),
      inState("G1", "TRASHED", { parentId: "G", isReady: null, trashedAt: TS }),
      row("G2", { parentId: "G", isReady: null, sortOrder: 2048 }),
      row("Y"),
    ];
    const dependencies = [dep("X", "G1"), dep("G1", "Y"), dep("X", "G2")];
    const result = bridgeInactiveEndpoints(planner, [], dependencies);
    expect(pairs(result.dependencies)).toEqual(["X->G2", "X->Y"]);
    expect(result.dependencies[0]).toBe(dependencies[2]);
  });

  it("carries order through a paused item's own step order, forwards only", () => {
    const paused = (id: string, sortOrder: number, overrides: Partial<Planner> = {}) =>
      inState(id, "PAUSED", { parentId: "P", isReady: null, sortOrder, ...overrides });
    const planner = [
      row("A"),
      inState("P", "PAUSED", { plannerType: "goal" }),
      paused("P1", 1024),
      paused("P2", 2048),
      paused("P3", 3072),
      row("C"),
      row("D"),
    ];

    // In at the root, out at a later step: C follows A.
    expect(pairs(bridgeInactiveEndpoints(planner, [], [dep("A", "P"), dep("P2", "C")]).dependencies)).toEqual([
      "A->C",
    ]);
    // In at step 3, out at step 1: step 1 runs first, so no order.
    expect(pairs(bridgeInactiveEndpoints(planner, [], [dep("A", "P3"), dep("P1", "D")]).dependencies)).toEqual([]);
    // A completed step carries none either.
    const withDoneStep = planner.map((p) => (p.id === "P2" ? { ...p, ...completed } : p));
    expect(pairs(bridgeInactiveEndpoints(withDoneStep, [], [dep("A", "P2"), dep("P2", "C")]).dependencies)).toEqual(
      [],
    );
  });

  it("bridges across a queue and a dependency in either order", () => {
    const planner = [row("A"), inState("B", "PAUSED"), row("C"), row("D")];

    const queueThenDependency = bridgeInactiveEndpoints(planner, [queue("q", ["A", "B"])], [dep("B", "C")]);
    expect(pairs(queueThenDependency.dependencies)).toEqual(["A->C"]);

    const dependencyThenQueue = bridgeInactiveEndpoints(
      planner,
      [queue("q", ["B", "D"])],
      [dep("A", "B"), dep("B", "C")],
    );
    expect(pairs(dependencyThenQueue.dependencies)).toEqual(["A->C", "A->D"]);
    expect(dependencyThenQueue.queues[0].members.map((m) => m.plannerId)).toEqual(["D"]);
  });

  it("skips a bridged pair inside one item", () => {
    const planner = [
      row("G", { plannerType: "goal" }),
      row("G1", { parentId: "G", isReady: null }),
      row("G2", { parentId: "G", isReady: null, sortOrder: 2048 }),
      inState("X", "PAUSED"),
    ];
    const result = bridgeInactiveEndpoints(planner, [], [dep("G1", "X"), dep("X", "G2")]);
    expect(result.bridged).toEqual([]);
    expect(result.dependencies).toEqual([]);
  });

  it("does not duplicate a dependency the user already has", () => {
    const planner = [row("A"), inState("B", "PAUSED"), row("C")];
    const dependencies = [dep("A", "B"), dep("B", "C"), dep("A", "C")];
    const result = bridgeInactiveEndpoints(planner, [], dependencies);
    expect(result.bridged).toEqual([]);
    expect(result.dependencies).toEqual([dependencies[2]]);
  });

  it("follows the engine's transparency for completed and unready neighbours", () => {
    const planner = [
      row("A"),
      inState("B", "PAUSED"),
      row("C", completed),
      row("U", { plannerType: "goal", isReady: false }),
      row("D"),
    ];
    const queues = [queue("q", ["A", "B", "C", "U", "D"])];
    expect(engineOrder(planner, queues, [])).toEqual(["A->D"]);
    expect(bridgeInactiveEndpoints(planner, queues, []).bridged).toEqual([]);

    // A completed predecessor bounds nothing, so nothing is carried from it.
    const fromCompleted = [row("P", completed), inState("B", "PAUSED"), row("S")];
    expect(bridgeInactiveEndpoints(fromCompleted, [], [dep("P", "B"), dep("B", "S")]).dependencies).toEqual([]);
  });

  it("ends on stale cycles among non-active items", () => {
    const planner = [row("A"), inState("B", "PAUSED"), inState("C", "PAUSED"), row("D")];
    const dependencies = [dep("A", "B"), dep("B", "C"), dep("C", "B"), dep("C", "D")];
    expect(pairs(bridgeInactiveEndpoints(planner, [], dependencies).dependencies)).toEqual(["A->D"]);
  });

  it("is deterministic in the order it adds bridged rows", () => {
    const planner = [row("Z"), row("A"), inState("B", "PAUSED"), row("C")];
    const dependencies = [dep("Z", "B"), dep("A", "B"), dep("B", "C")];
    expect(bridgeInactiveEndpoints(planner, [], dependencies).bridged.map((b) => b.predecessorId)).toEqual(["A", "Z"]);
  });
});

describe("the validation graph keeps seeing non-active rows", () => {
  it("still finds a cycle through a paused item", () => {
    const planner = [row("A"), inState("B", "PAUSED"), row("C")];
    const dependencies = [dep("A", "B"), dep("B", "C")];
    const cycle = wouldCreateCycleAddingDependency([], dependencies, "C", "A", planner);
    expect(cycle?.map((e) => e.toId)).toEqual(["A", "B", "C"]);
  });
});

describe("detourSplicesTarget", () => {
  it("splices only an active target", () => {
    expect(detourSplicesTarget(row("T"))).toBe(true);
    expect(detourSplicesTarget(inState("T", "PAUSED"))).toBe(false);
    expect(detourSplicesTarget(inState("T", "TRASHED"))).toBe(false);
    expect(detourSplicesTarget(undefined)).toBe(false);
  });
});
