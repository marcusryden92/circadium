import { groupBy } from "./groupBy";

// Sibling groups keyed by parentId, with null for rows that have no parent.
// Groups keep input order unless a comparator is given. Generic over the row
// so the loose admin snapshot rows can use it as well as the real contracts.
export function groupByParent<T extends { parentId?: string | null }>(
  rows: readonly T[],
  compare?: (a: T, b: T) => number,
): Map<string | null, T[]> {
  return groupBy(rows, (row) => row.parentId ?? null, compare);
}
