import type { Category, CategoryTimeWindow, Planner } from "../../contracts";
import {
  countRootItemsByCategory,
  makeCategoryRow,
  nextCategorySortOrder,
  nextDenseSortOrder,
} from "../../domain/categoryTree";

const USER_ID = "user-1";
const NOW = "2026-07-05T08:00:00.000Z";

function category(
  id: string,
  parentId: string | null,
  sortOrder = 0,
): Category {
  return { id, parentId, sortOrder, name: id } as Category;
}

function item(
  id: string,
  categoryId: string | null,
  parentId: string | null = null,
): Planner {
  return { id, categoryId, parentId } as Planner;
}

describe("makeCategoryRow", () => {
  it("builds the categories page's new sub-category row", () => {
    expect(
      makeCategoryRow({
        id: "category-1",
        name: "New category",
        color: "#3b82f6",
        sortOrder: 2,
        isStrict: false,
        useTimeWindows: false,
        confineToOwnWindows: false,
        locationId: null,
        parentId: "role-1",
        userId: "",
        timeSlots: [],
        nowIso: NOW,
      }),
    ).toStrictEqual({
      id: "category-1",
      name: "New category",
      icon: null,
      color: "#3b82f6",
      sortOrder: 2,
      useTimeWindows: false,
      isStrict: false,
      confineToOwnWindows: false,
      locationId: null,
      parentId: "role-1",
      userId: "",
      timeSlots: [],
      createdAt: NOW,
      updatedAt: NOW,
    });
  });

  it("keeps the windows, flags and location it is given", () => {
    const window: CategoryTimeWindow = {
      id: "window-1",
      day: 1,
      startTime: "09:00",
      endTime: "17:00",
      recurrenceExceptions: null,
      categoryId: "work",
      userId: USER_ID,
    };
    expect(
      makeCategoryRow({
        id: "work",
        name: "Work",
        color: null,
        sortOrder: 0,
        useTimeWindows: true,
        isStrict: true,
        confineToOwnWindows: true,
        locationId: "loc-1",
        parentId: "role-1",
        userId: USER_ID,
        timeSlots: [window],
        nowIso: NOW,
      }),
    ).toStrictEqual({
      id: "work",
      name: "Work",
      icon: null,
      color: null,
      sortOrder: 0,
      useTimeWindows: true,
      isStrict: true,
      confineToOwnWindows: true,
      locationId: "loc-1",
      parentId: "role-1",
      userId: USER_ID,
      timeSlots: [window],
      createdAt: NOW,
      updatedAt: NOW,
    });
  });
});

describe("nextDenseSortOrder", () => {
  it("starts an empty list at 0", () => {
    expect(nextDenseSortOrder([])).toBe(0);
  });

  it("goes one past the highest key, not past the count", () => {
    expect(
      nextDenseSortOrder([{ sortOrder: 1 }, { sortOrder: 7 }, { sortOrder: 3 }]),
    ).toBe(8);
  });

  it("never goes below 0", () => {
    expect(nextDenseSortOrder([{ sortOrder: -4 }])).toBe(0);
  });
});

describe("nextCategorySortOrder", () => {
  const categories = [
    category("role-a", null, 0),
    category("role-b", null, 4),
    category("sub-1", "role-a", 2),
    category("sub-2", "role-a", 5),
  ];

  it("appends after the siblings under the same parent", () => {
    expect(nextCategorySortOrder(categories, "role-a")).toBe(6);
    expect(nextCategorySortOrder(categories, null)).toBe(5);
    expect(nextCategorySortOrder(categories, "role-b")).toBe(0);
  });

  it("leaves out the category being moved", () => {
    expect(nextCategorySortOrder(categories, "role-a", "sub-2")).toBe(3);
    expect(nextCategorySortOrder(categories, null, "role-b")).toBe(1);
  });
});

describe("countRootItemsByCategory", () => {
  const categories = [
    category("sub", "role"),
    category("role", null),
    category("leaf", "sub"),
    category("other", null),
    category("orphan", "missing"),
  ];
  const planner = [
    item("a", "role"),
    item("b", "sub"),
    item("c", "leaf"),
    item("d", "leaf"),
    item("child", "leaf", "c"),
    item("e", "orphan"),
    item("f", null),
    item("g", "deleted-category"),
  ];

  it("counts top-level items over each category's whole subtree", () => {
    const counts = countRootItemsByCategory(categories, planner);
    expect(Object.fromEntries(counts)).toEqual({
      role: 4,
      sub: 3,
      leaf: 2,
      other: 0,
      orphan: 1,
    });
  });

  it("keys the counts in the order of the categories list", () => {
    expect([...countRootItemsByCategory(categories, planner).keys()]).toEqual([
      "sub",
      "role",
      "leaf",
      "other",
      "orphan",
    ]);
  });
});
