import type { Category, Planner } from "../../contracts";
import { getEffectiveCategory } from "../../domain/goalPageHandlers";

function category(id: string): Category {
  return { id, name: id } as Category;
}

function item(
  id: string,
  categoryId: string | null,
  parentId: string | null = null,
): Planner {
  return { id, categoryId, parentId } as Planner;
}

const categoryById = new Map([category("work"), category("chores")].map((c) => [c.id, c]));

describe("getEffectiveCategory", () => {
  it("returns the item's own category", () => {
    const planner = [item("a", "work")];
    expect(getEffectiveCategory(planner, "a", categoryById)?.id).toBe("work");
  });

  it("inherits from the nearest ancestor that has one", () => {
    const planner = [
      item("root", "work"),
      item("mid", null, "root"),
      item("leaf", null, "mid"),
    ];
    expect(getEffectiveCategory(planner, "leaf", categoryById)?.id).toBe(
      "work",
    );
  });

  it("falls back to the queue category of the chain's root", () => {
    const planner = [item("root", null), item("leaf", null, "root")];
    const queueCategoryByRootId = new Map([["root", "chores"]]);
    expect(
      getEffectiveCategory(planner, "leaf", categoryById, queueCategoryByRootId)
        ?.id,
    ).toBe("chores");
  });

  it("prefers the item's own chain over the queue category", () => {
    const planner = [item("root", "work")];
    const queueCategoryByRootId = new Map([["root", "chores"]]);
    expect(
      getEffectiveCategory(planner, "root", categoryById, queueCategoryByRootId)
        ?.id,
    ).toBe("work");
  });

  it("is null when nothing resolves or the category is unknown", () => {
    const planner = [item("a", null), item("b", "deleted")];
    expect(getEffectiveCategory(planner, "a", categoryById)).toBeNull();
    expect(getEffectiveCategory(planner, "b", categoryById)).toBeNull();
  });
});
