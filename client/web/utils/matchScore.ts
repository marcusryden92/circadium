// Rank of a search hit for the palettes and pickers: exact match first, then
// prefix, then substring (earlier is better). 0 means no match.
export function matchScore(haystack: string, needle: string): number {
  const h = haystack.toLowerCase();
  const n = needle.toLowerCase();
  if (!n) return 0;
  if (h === n) return 100;
  if (h.startsWith(n)) return 80;
  const idx = h.indexOf(n);
  if (idx >= 0) return 60 - Math.min(idx, 40);
  return 0;
}

// The rows that match a picker query, best first, capped at `limit`. Rows
// scoring 0 are dropped; ties keep their input order. The caller owns the
// empty-query case (each picker shows something different) and passes the
// already-trimmed query.
export function rankByMatch<T>(
  rows: readonly T[],
  query: string,
  scoreRow: (row: T, query: string) => number,
  limit: number,
): T[] {
  return rows
    .map((row) => ({ row, score: scoreRow(row, query) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ row }) => row);
}
