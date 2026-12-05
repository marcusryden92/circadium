import type { Planner, Queue } from "@/types/prisma";
import { findMemberCandidates } from "@/app/(protected)/queues/_components/AddMemberModal/_utils/memberCandidates";

function root(id: string, title: string, extra: Partial<Planner> = {}): Planner {
  return {
    id,
    title,
    parentId: null,
    plannerType: "task",
    isTriaged: true,
    recurrence: null,
    completedStartTime: null,
    completedEndTime: null,
    linkedItemId: null,
    ...extra,
  } as Planner;
}

function queue(id: string, plannerIds: string[]): Queue {
  return {
    id,
    title: id,
    sortOrder: 0,
    color: null,
    categoryId: null,
    userId: "u",
    createdAt: "t",
    updatedAt: "t",
    members: plannerIds.map((plannerId, i) => ({
      id: `${id}-${i}`,
      sortOrder: (i + 1) * 1024,
      queueId: id,
      plannerId,
      userId: "u",
      createdAt: "t",
      updatedAt: "t",
    })),
  };
}

const base = { dependencies: [], queueId: "q1", query: "" };

describe("findMemberCandidates", () => {
  it("lists eligible roots sorted by title", () => {
    const planner = [root("b", "Beta"), root("a", "Alpha")];
    const result = findMemberCandidates({
      ...base,
      planner,
      queues: [queue("q1", [])],
    });
    expect(result.map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("excludes nested, untriaged, completed and already-queued rows", () => {
    const planner = [
      root("ok", "Ok"),
      root("nested", "Nested", { parentId: "ok" }),
      root("draft", "Draft", { isTriaged: false }),
      root("done", "Done", {
        completedStartTime: "2026-01-01T00:00:00.000Z",
        completedEndTime: "2026-01-01T01:00:00.000Z",
      }),
      root("queued", "Queued"),
    ];
    const result = findMemberCandidates({
      ...base,
      planner,
      queues: [queue("q1", []), queue("q2", ["queued"])],
    });
    expect(result.map((p) => p.id)).toEqual(["ok"]);
  });

  it("excludes a row whose append would close a dependency cycle", () => {
    const planner = [root("a", "A"), root("b", "B")];
    const result = findMemberCandidates({
      ...base,
      planner,
      queues: [queue("q1", ["a"])],
      dependencies: [
        {
          id: "d",
          predecessorId: "b",
          successorId: "a",
          userId: "u",
          createdAt: "t",
          updatedAt: "t",
        },
      ],
    });
    expect(result.map((p) => p.id)).toEqual([]);
  });

  it("offers only active items", () => {
    const planner = [
      root("ok", "Ok"),
      root("paused", "Paused", { lifecycleState: "PAUSED" }),
      root("parked", "Parked", { lifecycleState: "PARKED" }),
      root("archived", "Archived", { lifecycleState: "ARCHIVED" }),
      root("trashed", "Trashed", { lifecycleState: "TRASHED" }),
    ];
    const result = findMemberCandidates({
      ...base,
      planner,
      queues: [queue("q1", [])],
    });
    expect(result.map((p) => p.id)).toEqual(["ok"]);
  });

  it("still excludes a row whose loop runs through a hidden item", () => {
    const planner = [
      root("a", "A"),
      root("h", "Hidden", { lifecycleState: "PAUSED" }),
      root("c", "C"),
    ];
    const edge = (id: string, predecessorId: string, successorId: string) => ({
      id,
      predecessorId,
      successorId,
      userId: "u",
      createdAt: "t",
      updatedAt: "t",
    });
    const result = findMemberCandidates({
      ...base,
      planner,
      queues: [queue("q1", ["a"])],
      dependencies: [edge("d1", "c", "h"), edge("d2", "h", "a")],
    });
    expect(result.map((p) => p.id)).toEqual([]);
  });

  it("caps the empty-query list at 30", () => {
    const planner = Array.from({ length: 40 }, (_, i) =>
      root(`p${i}`, `Item ${String(i).padStart(2, "0")}`),
    );
    const result = findMemberCandidates({
      ...base,
      planner,
      queues: [queue("q1", [])],
    });
    expect(result).toHaveLength(30);
    expect(result[0].title).toBe("Item 00");
  });

  it("ranks by match for a query and drops non-matches", () => {
    const planner = [root("a", "Write report"), root("b", "Buy milk")];
    const result = findMemberCandidates({
      ...base,
      planner,
      queues: [queue("q1", [])],
      query: "milk",
    });
    expect(result.map((p) => p.id)).toEqual(["b"]);
  });
});
