import type { Planner, Queue } from "@/types/prisma";
import {
  buildNewQueueRow,
  plannerTitle,
  renumberQueuesDense,
  reorderedQueues,
  selectionAfterDelete,
} from "@/app/(protected)/queues/_utils/queueRows";

function queue(id: string, sortOrder: number): Queue {
  return {
    id,
    title: id,
    sortOrder,
    color: null,
    categoryId: null,
    userId: "u",
    members: [],
    createdAt: "t",
    updatedAt: "t",
  };
}

describe("buildNewQueueRow", () => {
  it("appends after the highest dense key", () => {
    const row = buildNewQueueRow({
      id: "n",
      userId: "u1",
      queues: [queue("a", 0), queue("b", 4)],
      now: "2026-01-01T00:00:00.000Z",
    });
    expect(row).toMatchObject({
      id: "n",
      title: "New queue",
      sortOrder: 5,
      userId: "u1",
      members: [],
      color: null,
      categoryId: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
  });

  it("starts at zero with no queues", () => {
    expect(
      buildNewQueueRow({ id: "n", userId: "u", queues: [], now: "t" })
        .sortOrder,
    ).toBe(0);
  });
});

describe("reorderedQueues", () => {
  const ordered = [queue("a", 0), queue("b", 1), queue("c", 2)];

  it("moves a queue to an index of the order without it", () => {
    expect(reorderedQueues(ordered, "a", 2)?.map((q) => q.id)).toEqual([
      "b",
      "c",
      "a",
    ]);
  });

  it("clamps out-of-range indexes", () => {
    expect(reorderedQueues(ordered, "c", -3)?.map((q) => q.id)).toEqual([
      "c",
      "a",
      "b",
    ]);
    expect(reorderedQueues(ordered, "a", 99)?.map((q) => q.id)).toEqual([
      "b",
      "c",
      "a",
    ]);
  });

  it("is null for an unknown id", () => {
    expect(reorderedQueues(ordered, "z", 0)).toBeNull();
  });
});

describe("renumberQueuesDense", () => {
  it("renumbers moved rows and keeps unchanged rows by identity", () => {
    const a = queue("a", 0);
    const b = queue("b", 1);
    const c = queue("c", 2);
    const result = renumberQueuesDense([a, b, c], [b, c, a]);
    expect(result.map((q) => q.sortOrder)).toEqual([2, 0, 1]);
    expect(result[0]).not.toBe(a);
    const same = renumberQueuesDense([a, b], [a, b]);
    expect(same[0]).toBe(a);
    expect(same[1]).toBe(b);
  });

  it("leaves rows outside the ordering untouched", () => {
    const x = queue("x", 7);
    expect(renumberQueuesDense([x], [queue("a", 0)])[0]).toBe(x);
  });
});

describe("selectionAfterDelete", () => {
  it("picks the first remaining queue", () => {
    const ordered = [queue("a", 0), queue("b", 1)];
    expect(selectionAfterDelete(ordered, "a")).toBe("b");
    expect(selectionAfterDelete(ordered, "b")).toBe("a");
  });

  it("is null when nothing remains", () => {
    expect(selectionAfterDelete([queue("a", 0)], "a")).toBeNull();
  });
});

describe("plannerTitle", () => {
  it("finds a title by id", () => {
    const planner = [{ id: "p", title: "Write" }] as Planner[];
    expect(plannerTitle(planner, "p")).toBe("Write");
    expect(plannerTitle(planner, "q")).toBeUndefined();
  });
});
