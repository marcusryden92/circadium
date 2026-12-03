import type { Category } from "../contracts";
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
