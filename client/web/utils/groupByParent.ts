// Sibling groups keyed by parentId, with null for rows that have no parent.
// Groups keep input order unless a comparator is given. Generic over the row
// so the loose admin snapshot rows can use it as well as the real contracts.
export function groupByParent<T extends { parentId?: string | null }>(
  rows: readonly T[],
  compare?: (a: T, b: T) => number,
): Map<string | null, T[]> {
  const byParent = new Map<string | null, T[]>();
  for (const row of rows) {
    const key = row.parentId ?? null;
    const group = byParent.get(key);
    if (group) group.push(row);
    else byParent.set(key, [row]);
  }
  if (compare) {
    for (const group of byParent.values()) group.sort(compare);
  }
  return byParent;
}
