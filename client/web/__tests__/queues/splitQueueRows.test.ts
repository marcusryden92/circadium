import type { Category, Planner, Queue } from "@/types/prisma";
import {
  countVisibleMembers,
  resolveMemberCategory,
  splitQueueRows,
} from "@/app/(protected)/queues/_components/QueueMemberList/_utils/splitQueueRows";

function planner(id: string, extra: Partial<Planner> = {}): Planner {
  return {
    id,
    title: id,
    plannerType: "task",
    categoryId: null,
    completedStartTime: null,
    completedEndTime: null,
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...extra,
  } as Planner;
}

function queueOf(ids: string[], categoryId: string | null = null): Queue {
  return {
    id: "q",
    title: "q",
    sortOrder: 0,
    color: null,
    categoryId,
    userId: "u",
    createdAt: "t",
    updatedAt: "t",
    members: ids.map((plannerId, i) => ({
      id: `m${i}`,
      sortOrder: (i + 1) * 1024,
      queueId: "q",
      plannerId,
      userId: "u",
      createdAt: "t",
      updatedAt: "t",
    })),
  };
}

describe("splitQueueRows", () => {
  it("splits active and completed, keeping the full order in rows", () => {
    const rows = [
      planner("a"),
      planner("b", {
        completedStartTime: "2026-02-02T09:00:00.000Z",
        completedEndTime: "2026-02-02T10:00:00.000Z",
      }),
      planner("c"),
    ];
    const split = splitQueueRows(
      queueOf(["a", "b", "c"]),
      new Map(rows.map((p) => [p.id, p])),
    );
    expect(split.rows.map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(split.activeRows.map((p) => p.id)).toEqual(["a", "c"]);
    expect(split.completedRows.map((p) => p.id)).toEqual(["b"]);
  });

  it("orders completed rows oldest first", () => {
    const done = (id: string, end: string) =>
      planner(id, {
        completedStartTime: "2026-01-01T00:00:00.000Z",
        completedEndTime: end,
      });
    const rows = [
      done("late", "2026-03-01T00:00:00.000Z"),
      done("early", "2026-02-01T00:00:00.000Z"),
    ];
    const split = splitQueueRows(
      queueOf(["late", "early"]),
      new Map(rows.map((p) => [p.id, p])),
    );
    expect(split.completedRows.map((p) => p.id)).toEqual(["early", "late"]);
  });

  it("skips members whose planner row is missing", () => {
    const split = splitQueueRows(
      queueOf(["a", "gone"]),
      new Map([["a", planner("a")]]),
    );
    expect(split.rows.map((p) => p.id)).toEqual(["a"]);
  });

  it("keeps a non-active member in the full order but shows it nowhere", () => {
    const rows = [
      planner("a"),
      planner("paused", { lifecycleState: "PAUSED" }),
      planner("trashed", {
        lifecycleState: "TRASHED",
        completedStartTime: "2026-02-02T09:00:00.000Z",
        completedEndTime: "2026-02-02T10:00:00.000Z",
      }),
      planner("c"),
    ];
    const split = splitQueueRows(
      queueOf(["a", "paused", "trashed", "c"]),
      new Map(rows.map((p) => [p.id, p])),
    );
    expect(split.rows.map((p) => p.id)).toEqual([
      "a",
      "paused",
      "trashed",
      "c",
    ]);
    expect(split.activeRows.map((p) => p.id)).toEqual(["a", "c"]);
    expect(split.completedRows).toEqual([]);
  });
});

describe("resolveMemberCategory", () => {
  const own = { id: "own", name: "Own" } as Category;
  const inherited = { id: "q", name: "Queue" } as Category;
  const byId = new Map([[own.id, own]]);

  it("prefers the item's own category", () => {
    expect(
      resolveMemberCategory(planner("a", { categoryId: "own" }), byId, inherited),
    ).toEqual({ category: own, isInherited: false });
  });

  it("falls back to the queue category as inherited", () => {
    expect(resolveMemberCategory(planner("a"), byId, inherited)).toEqual({
      category: inherited,
      isInherited: true,
    });
  });

  it("is empty with neither", () => {
    expect(resolveMemberCategory(planner("a"), byId, undefined)).toEqual({
      category: undefined,
      isInherited: false,
    });
  });
});

describe("countVisibleMembers", () => {
  it("counts the members the list shows, completed ones included, hidden ones not", () => {
    const rows = [
      planner("a"),
      planner("b", { lifecycleState: "PAUSED" }),
      planner("c", {
        completedStartTime: "2026-02-02T09:00:00.000Z",
        completedEndTime: "2026-02-02T10:00:00.000Z",
      }),
      planner("d", { lifecycleState: "TRASHED" }),
    ];
    const counts = countVisibleMembers(
      [queueOf(["a", "b", "c", "d", "gone"])],
      new Map(rows.map((p) => [p.id, p])),
    );
    expect(counts.get("q")).toBe(2);
  });
});
