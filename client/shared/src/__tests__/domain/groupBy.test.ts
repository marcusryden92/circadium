import { groupBy } from "../../domain/groupBy";
import { groupByParent } from "../../domain/groupByParent";

describe("groupBy", () => {
  it("groups by key in first-seen order and keeps row order", () => {
    const rows = [
      { id: "a", kind: "x" },
      { id: "b", kind: "y" },
      { id: "c", kind: "x" },
    ];
    const groups = groupBy(rows, (row) => row.kind);
    expect([...groups.keys()]).toEqual(["x", "y"]);
    expect(groups.get("x")?.map((row) => row.id)).toEqual(["a", "c"]);
    expect(groups.get("y")?.map((row) => row.id)).toEqual(["b"]);
  });

  it("sorts each group with the comparator", () => {
    const groups = groupBy(
      [3, 1, 4, 2],
      (n) => n % 2,
      (a, b) => a - b,
    );
    expect(groups.get(1)).toEqual([1, 3]);
    expect(groups.get(0)).toEqual([2, 4]);
  });

  it("returns an empty map for no rows", () => {
    expect(groupBy([], () => "k").size).toBe(0);
  });

  it("keeps null as its own key", () => {
    const groups = groupBy([{ k: null }, { k: "a" }], (row) => row.k);
    expect(groups.get(null)).toHaveLength(1);
  });
});

describe("groupByParent", () => {
  it("folds missing and null parents into the null key", () => {
    const rows = [
      { id: "a" },
      { id: "b", parentId: null },
      { id: "c", parentId: "a" },
    ];
    const groups = groupByParent(rows);
    expect(groups.get(null)?.map((row) => row.id)).toEqual(["a", "b"]);
    expect(groups.get("a")?.map((row) => row.id)).toEqual(["c"]);
  });

  it("sorts siblings with the comparator", () => {
    const rows = [
      { id: "a", parentId: "p", n: 2 },
      { id: "b", parentId: "p", n: 1 },
    ];
    const groups = groupByParent(rows, (x, y) => x.n - y.n);
    expect(groups.get("p")?.map((row) => row.id)).toEqual(["b", "a"]);
  });
});
