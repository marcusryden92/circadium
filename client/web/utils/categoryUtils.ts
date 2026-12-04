import type { Category } from "@/types/prisma";
import { compareCategoryNames } from "@circadium/shared/domain/categoryTree";
import { groupByParent } from "@circadium/shared/domain/groupByParent";

export type IndentedCategory = Category & {
  depth: number;
  isLastSibling: boolean;
  prefix: string; // visual connectors like "│   ├─ "
  label: string; // prefix + name, empty prefix for depth 0
};

/**
 * Build a hierarchically ordered, indented category list from a flat array.
 * Ensures parents appear before children and provides a depth value for indentation.
 */
export function buildIndentedCategoryList(
  categories: Category[]
): IndentedCategory[] {
  const result: IndentedCategory[] = [];
  const byParent = groupByParent(categories, compareCategoryNames);

  const visit = (cat: Category, depth: number) => {
    // Determine sibling info for this node within its parent group
    const siblings = byParent.get(cat.parentId ?? null) || [];
    const index = siblings.findIndex((s) => s.id === cat.id);
    const isLastSibling = index === siblings.length - 1;

    // Build prefix and label
    const pipes = Array(Math.max(0, depth - 1))
      .fill("│   ")
      .join("");
    const connector = depth === 0 ? "" : isLastSibling ? "└─ " : "├─ ";
    const prefix = depth === 0 ? "" : `${pipes}${connector}`;

    result.push({
      ...cat,
      depth,
      isLastSibling,
      prefix,
      label: `${prefix}${cat.name}`,
    });

    const children = byParent.get(cat.id) || [];
    for (const child of children) visit(child, depth + 1);
  };

  // Roots: parentId null; if any orphan with missing parent, treat as root
  const roots = (byParent.get(null) || []).slice();

  // Include orphans (categories whose parentId not present in list)
  const knownIds = new Set(categories.map((c) => c.id));
  for (const c of categories) {
    if (c.parentId && !knownIds.has(c.parentId)) {
      if (!roots.find((r) => r.id === c.id)) roots.push(c);
    }
  }

  for (const root of roots) visit(root, 0);

  return result;
}

export type CategoryOptionRow = {
  // null is the "none" row.
  id: string | null;
  name: string;
  color: string | null;
  depth: number;
};

// The data rows of a category picker: a leading "none" row, then every
// category in tree order with its depth. Presentation (swatch, indent unit)
// stays with each picker. `filter` drops categories from the list, for
// pickers that exclude some (a category's own parent picker).
export function categoryOptions(
  categories: Category[],
  {
    noneLabel = "No category",
    filter,
  }: {
    noneLabel?: string;
    filter?: (category: IndentedCategory) => boolean;
  } = {},
): CategoryOptionRow[] {
  const rows = buildIndentedCategoryList(categories)
    .filter((c) => !filter || filter(c))
    .map((c) => ({
      id: c.id,
      name: c.name,
      color: c.color ?? null,
      depth: c.depth,
    }));
  return [{ id: null, name: noneLabel, color: null, depth: 0 }, ...rows];
}
