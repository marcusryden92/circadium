// Buckets rows by a derived key. Groups appear in order of first occurrence and
// rows keep input order unless a comparator is given, which sorts each group.
export function groupBy<T, K>(
  rows: readonly T[],
  keyOf: (row: T) => K,
  compare?: (a: T, b: T) => number,
): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  if (compare) {
    for (const group of groups.values()) group.sort(compare);
  }
  return groups;
}
