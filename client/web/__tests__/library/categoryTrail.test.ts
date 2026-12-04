import { categoryTrail } from "@/app/(protected)/library/_lib/categoryTrail";

type Node = { id: string; parentId: string | null };

function indexOf(nodes: Node[]) {
  return new Map(nodes.map((n) => [n.id, n]));
}

describe("categoryTrail", () => {
  it("returns the root-first chain", () => {
    const index = indexOf([
      { id: "a", parentId: null },
      { id: "b", parentId: "a" },
      { id: "c", parentId: "b" },
    ]);
    expect(categoryTrail("c", index).map((n) => n.id)).toEqual(["a", "b", "c"]);
  });

  it("is empty for an unknown id", () => {
    expect(categoryTrail("x", indexOf([]))).toEqual([]);
  });

  it("stops at a parent cycle", () => {
    const index = indexOf([
      { id: "a", parentId: "b" },
      { id: "b", parentId: "a" },
    ]);
    expect(categoryTrail("a", index).map((n) => n.id)).toEqual(["b", "a"]);
  });
});
