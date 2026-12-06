import type { Planner, PlannerDependency, Queue } from "../../../contracts";
import {
  appendDependencyEdge,
  dependencyEdgeLabel,
  removeDependencyEdge,
} from "../../../domain/precedence/dependencyEdges";
import { describeCycleRefusal } from "../../../domain/precedence/describeCycle";

const NOW = "2026-01-01T00:00:00.000Z";

const edge = (
  id: string,
  predecessorId: string,
  successorId: string,
): PlannerDependency => ({
  id,
  predecessorId,
  successorId,
  userId: "u",
  createdAt: NOW,
  updatedAt: NOW,
});

describe("appendDependencyEdge", () => {
  it("appends a new edge stamped with the user and time", () => {
    const next = appendDependencyEdge([], "a", "b", "u1", NOW);
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({
      predecessorId: "a",
      successorId: "b",
      userId: "u1",
      createdAt: NOW,
      updatedAt: NOW,
    });
    expect(next[0].id).toBeTruthy();
  });

  it("returns the same array when the pair already exists", () => {
    const prev = [edge("e1", "a", "b")];
    expect(appendDependencyEdge(prev, "a", "b", "u", NOW)).toBe(prev);
  });

  it("treats the reverse pair as a different edge", () => {
    const prev = [edge("e1", "a", "b")];
    expect(appendDependencyEdge(prev, "b", "a", "u", NOW)).toHaveLength(2);
  });
});

describe("removeDependencyEdge", () => {
  it("drops only the edge with the given id", () => {
    const prev = [edge("e1", "a", "b"), edge("e2", "b", "c")];
    expect(removeDependencyEdge(prev, "e1").map((d) => d.id)).toEqual(["e2"]);
  });
});

describe("dependencyEdgeLabel", () => {
  const planner = [{ id: "a", title: "Alpha" }] as Planner[];

  it("returns the predecessor title", () => {
    expect(dependencyEdgeLabel("e1", [edge("e1", "a", "b")], planner)).toBe(
      "Alpha",
    );
  });

  it("is undefined for an unknown edge", () => {
    expect(dependencyEdgeLabel("zz", [edge("e1", "a", "b")], planner)).toBe(
      undefined,
    );
  });
});

describe("describeCycleRefusal", () => {
  const planner = [
    { id: "a", title: "A" },
    { id: "b", title: "B" },
  ] as Planner[];
  const cycle = [
    { fromId: "a", toId: "b", source: "dependency" },
    { fromId: "b", toId: "a", source: "dependency" },
  ] as Parameters<typeof describeCycleRefusal>[1];
  const queues: Queue[] = [];

  it("words a link refusal", () => {
    expect(describeCycleRefusal("link", cycle, planner, queues)).toBe(
      'That link would create a loop: "A" → "B" → "A"',
    );
  });

  it("words an order refusal", () => {
    expect(
      describeCycleRefusal("order", cycle, planner, queues).startsWith(
        "That order would create a loop: ",
      ),
    ).toBe(true);
  });
});
