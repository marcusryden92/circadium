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
