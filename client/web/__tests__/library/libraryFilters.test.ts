import {
  DEFAULT_SORT_DIR,
  filterAndSortItems,
  type LibraryFilterState,
} from "@/app/(protected)/library/_lib/libraryFilters";
import { countSmartViews } from "@/app/(protected)/library/_lib/libraryCounts";
import type { Category, Planner } from "@/types/prisma";

const NOW = new Date(2026, 5, 10, 12, 0, 0);

function item(fields: Partial<Planner> & { id: string }): Planner {
  return {
    title: fields.id,
    plannerType: "task",
    duration: 30,
    priority: 3,
    isTriaged: true,
    isReady: true,
    parentId: null,
    categoryId: null,
    deadline: null,
    createdAt: new Date(2026, 0, 1).toISOString(),
    ...fields,
  } as unknown as Planner;
}

function category(id: string, name: string, parentId: string | null = null) {
  return { id, name, parentId } as unknown as Category;
}

const BASE: LibraryFilterState = {
  selection: { kind: "all" },
  search: "",
  typeFilter: "all",
  readiness: "all",
  showCompleted: true,
  showDrafts: true,
  sortKey: null,
  sortDir: "asc",
};

function run(
  items: Planner[],
  state: Partial<LibraryFilterState> = {},
  categories: Category[] = [],
) {
  const index = new Map(categories.map((c) => [c.id, c]));
  return filterAndSortItems(
    items,
    { ...BASE, ...state },
    categories,
    index,
    NOW,
  ).map((i) => i.id);
}

describe("filterAndSortItems", () => {
  it("defaults to newest first and keeps ties in input order", () => {
    const items = [
      item({ id: "old", createdAt: new Date(2026, 0, 1).toISOString() }),
      item({ id: "new", createdAt: new Date(2026, 2, 1).toISOString() }),
      item({ id: "tie", createdAt: new Date(2026, 2, 1).toISOString() }),
    ];
    expect(run(items)).toEqual(["new", "tie", "old"]);
  });

  it("filters by trimmed, case-insensitive title search", () => {
    const items = [item({ id: "a", title: "Plan Trip" }), item({ id: "b" })];
    expect(run(items, { search: "  plan " })).toEqual(["a"]);
  });

  it("filters by type, readiness and drafts", () => {
    const items = [
      item({ id: "task" }),
      item({ id: "goal", plannerType: "goal", isReady: false }),
      item({ id: "draft", isTriaged: false }),
    ];
    expect(run(items, { typeFilter: "goal" })).toEqual(["goal"]);
    expect(run(items, { readiness: "not-ready" })).toEqual(["goal"]);
    expect(run(items, { showDrafts: false }).sort()).toEqual(["goal", "task"]);
  });

  it("hides completed items unless shown", () => {
    const done = item({
      id: "done",
      completedStartTime: new Date(2026, 5, 9, 9).toISOString(),
      completedEndTime: new Date(2026, 5, 9, 10).toISOString(),
    });
    const open = item({ id: "open" });
    expect(run([done, open], { showCompleted: false })).toEqual(["open"]);
    expect(run([done, open], { showCompleted: true })).toHaveLength(2);
  });

  it("scopes to a category and its descendants", () => {
    const categories = [category("p", "P"), category("c", "C", "p")];
    const items = [
      item({ id: "in-child", categoryId: "c" }),
      item({ id: "in-parent", categoryId: "p" }),
      item({ id: "none" }),
    ];
    expect(
      run(items, { selection: { kind: "category", id: "p" } }, categories).sort(),
    ).toEqual(["in-child", "in-parent"]);
    expect(
      run(items, { selection: { kind: "category", id: "c" } }, categories),
    ).toEqual(["in-child"]);
  });

  it("sorts with the per-key direction flip and stable ties", () => {
    const items = [
      item({ id: "a", duration: 10, priority: 2 }),
      item({ id: "b", duration: 30, priority: 2 }),
      item({ id: "c", duration: 20, priority: 5 }),
    ];
    expect(run(items, { sortKey: "duration", sortDir: "asc" })).toEqual([
      "a",
      "c",
      "b",
    ]);
    expect(run(items, { sortKey: "duration", sortDir: "desc" })).toEqual([
      "b",
      "c",
      "a",
    ]);
    expect(run(items, { sortKey: "priority", sortDir: "asc" })).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(run(items, { sortKey: "priority", sortDir: "desc" })).toEqual([
      "c",
      "a",
      "b",
    ]);
  });

  it("sorts missing deadlines and categories last in both directions", () => {
    const categories = [category("x", "Alpha"), category("y", "Beta")];
    const items = [
      item({ id: "none" }),
      item({
        id: "late",
        deadline: new Date(2026, 8, 1).toISOString(),
        categoryId: "y",
      }),
      item({
        id: "soon",
        deadline: new Date(2026, 6, 1).toISOString(),
        categoryId: "x",
      }),
    ];
    expect(
      run(items, { sortKey: "deadline", sortDir: "asc" }, categories),
    ).toEqual(["soon", "late", "none"]);
    expect(
      run(items, { sortKey: "deadline", sortDir: "desc" }, categories),
    ).toEqual(["late", "soon", "none"]);
    expect(
      run(items, { sortKey: "category", sortDir: "desc" }, categories),
    ).toEqual(["late", "soon", "none"]);
  });

  it("has the documented default direction per key", () => {
    expect(DEFAULT_SORT_DIR).toEqual({
      title: "asc",
      type: "asc",
      duration: "desc",
      priority: "desc",
      deadline: "asc",
      category: "asc",
    });
  });
});

describe("countSmartViews", () => {
  it("counts each view over the root items", () => {
    const items = [
      item({ id: "goal", plannerType: "goal" }),
      item({ id: "plan", plannerType: "plan", categoryId: "c" }),
      item({ id: "today", deadline: new Date(2026, 5, 10, 18).toISOString() }),
    ];
    const counts = countSmartViews(items, NOW);
    expect(counts["all-goals"]).toBe(1);
    expect(counts["all-plans"]).toBe(1);
    expect(counts.today).toBe(1);
    expect(counts.inbox).toBe(2);
    expect(counts["done-7d"]).toBe(0);
  });

  it("counts active roots in the date and type views and every lifecycle row in its own view", () => {
    const items = [
      item({ id: "goal", plannerType: "goal" }),
      item({ id: "paused", plannerType: "goal", lifecycleState: "PAUSED" }),
      item({ id: "parked", lifecycleState: "PARKED" }),
      item({ id: "archived", lifecycleState: "ARCHIVED" }),
      item({ id: "binned", lifecycleState: "TRASHED", trashedAt: "x" }),
      item({ id: "step", parentId: "goal", lifecycleState: "TRASHED", trashedAt: "y" }),
    ];
    const counts = countSmartViews(items, NOW);
    expect(counts["all-goals"]).toBe(1);
    expect(counts.inbox).toBe(1);
    expect(counts.paused).toBe(1);
    expect(counts["parking-lot"]).toBe(1);
    expect(counts.archive).toBe(1);
    expect(counts.trash).toBe(2);
  });
});
