import type { Category, Planner } from "../contracts";
import { groupByParent } from "./groupByParent";

// Sibling order is alphabetical: categories carry no user-authored ordering
// (the rail's drag is folder-like — nest/unnest only, no reordering), so name
// is the one predictable sort. numeric keeps "Week 2" ahead of "Week 10";
// createdAt breaks name ties deterministically.
export function compareCategoryNames(a: Category, b: Category): number {
  const byName = a.name.localeCompare(b.name, undefined, {
    sensitivity: "base",
    numeric: true,
  });
  if (byName !== 0) return byName;
  return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
}

export type CategoryNode = Category & { children: CategoryNode[] };

// A deep category tree from a flat list. A category whose parent is missing
// from the list is left out.
export function buildCategoryTree(categories: Category[]): CategoryNode[] {
  const byParent = groupByParent(categories, compareCategoryNames);

  const buildNode = (category: Category): CategoryNode => {
    const children = (byParent.get(category.id) || []).map(buildNode);
    return { ...category, children };
  };

  return (byParent.get(null) || []).map(buildNode);
}

// A category's id followed by every descendant id.
export function getCategoryAndDescendants(
  categoryId: string,
  categories: Category[],
): string[] {
  const result: string[] = [categoryId];
  const byParent = groupByParent(categories, compareCategoryNames);

  const visit = (id: string) => {
    const children = byParent.get(id) || [];
    for (const child of children) {
      result.push(child.id);
      visit(child.id);
    }
  };

  visit(categoryId);
  return result;
}

// Whether a category may be moved under newParentId (null = top level). A
// category cannot go under itself or any of its own descendants, and the new
// parent must exist. The walk climbs from the new parent and stops on a
// revisited id, so data that already holds a cycle cannot loop it.
export function canReparentCategory(
  categories: readonly Category[],
  categoryId: string,
  newParentId: string | null,
): boolean {
  if (newParentId === null) return true;
  const byId = new Map(categories.map((c) => [c.id, c]));
  if (!byId.has(newParentId)) return false;
  const seen = new Set<string>();
  let cursor: string | null = newParentId;
  while (cursor !== null) {
    if (cursor === categoryId) return false;
    if (seen.has(cursor)) return false;
    seen.add(cursor);
    cursor = byId.get(cursor)?.parentId ?? null;
  }
  return true;
}

// Top-level items filed under each category, counting the category's whole
// subtree, keyed in the order of the categories list.
export function countRootItemsByCategory(
  categories: Category[],
  planner: Planner[],
): Map<string, number> {
  const ownCounts = new Map<string, number>();
  for (const item of planner) {
    if (item.parentId || !item.categoryId) continue;
    ownCounts.set(item.categoryId, (ownCounts.get(item.categoryId) ?? 0) + 1);
  }

  const byParent = groupByParent(categories);
  const subtreeCounts = new Map<string, number>();
  const subtreeCount = (categoryId: string): number => {
    const known = subtreeCounts.get(categoryId);
    if (known !== undefined) return known;
    let total = ownCounts.get(categoryId) ?? 0;
    for (const child of byParent.get(categoryId) || []) {
      total += subtreeCount(child.id);
    }
    subtreeCounts.set(categoryId, total);
    return total;
  };

  const counts = new Map<string, number>();
  for (const category of categories) {
    counts.set(category.id, subtreeCount(category.id));
  }
  return counts;
}

// Categories and queues keep dense integer sibling keys (0, 1, 2, ...), not
// the fractional keys planner rows use. A new row goes one past the highest
// key, or to 0 when there are none.
export function nextDenseSortOrder(
  rows: readonly { sortOrder: number }[],
): number {
  return rows.reduce((max, row) => Math.max(max, row.sortOrder), -1) + 1;
}

// The key that appends a category to the sibling group under parentId.
// excludeId leaves out a category being moved, so it does not count itself
// among its new siblings.
export function nextCategorySortOrder(
  categories: readonly Category[],
  parentId: string | null,
  excludeId?: string,
): number {
  return nextDenseSortOrder(
    categories.filter((c) => c.parentId === parentId && c.id !== excludeId),
  );
}

// The columns a Category creation path decides. No creation path sets an
// icon, so a new row starts without one.
export type NewCategoryRowFields = Omit<
  Category,
  "icon" | "createdAt" | "updatedAt"
> & { nowIso: string };

export function makeCategoryRow(fields: NewCategoryRowFields): Category {
  return {
    id: fields.id,
    name: fields.name,
    icon: null,
    color: fields.color,
    sortOrder: fields.sortOrder,
    useTimeWindows: fields.useTimeWindows,
    isStrict: fields.isStrict,
    confineToOwnWindows: fields.confineToOwnWindows,
    locationId: fields.locationId,
    parentId: fields.parentId,
    userId: fields.userId,
    timeSlots: fields.timeSlots,
    createdAt: fields.nowIso,
    updatedAt: fields.nowIso,
  };
}
