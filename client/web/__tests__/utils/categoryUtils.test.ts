import type { Category } from "@/types/prisma";
import { categoryOptions } from "@/utils/categoryUtils";

function category(id: string, name: string, parentId: string | null): Category {
  return { id, name, parentId, color: "#112233" } as unknown as Category;
}

const CATEGORIES = [
  category("work", "Work", null),
  category("home", "Home", null),
  category("proj", "Project", "work"),
];

describe("categoryOptions", () => {
  it("leads with the none row, then the tree in name order with depths", () => {
    expect(categoryOptions(CATEGORIES)).toEqual([
      { id: null, name: "No category", color: null, depth: 0 },
      { id: "home", name: "Home", color: "#112233", depth: 0 },
      { id: "work", name: "Work", color: "#112233", depth: 0 },
      { id: "proj", name: "Project", color: "#112233", depth: 1 },
    ]);
  });

  it("uses the given none label", () => {
    expect(categoryOptions([], { noneLabel: "Top-level" })).toEqual([
      { id: null, name: "Top-level", color: null, depth: 0 },
    ]);
  });

  it("drops categories rejected by the filter", () => {
    const ids = categoryOptions(CATEGORIES, {
      filter: (c) => c.id !== "home",
    }).map((o) => o.id);
    expect(ids).toEqual([null, "work", "proj"]);
  });
});
