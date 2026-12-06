// The chain from the root category down to the one with this id. A parent
// cycle in the data ends the walk instead of looping forever.
export function categoryTrail<C extends { id: string; parentId?: string | null }>(
  id: string,
  index: ReadonlyMap<string, C>,
): C[] {
  const trail: C[] = [];
  const seen = new Set<string>();
  let cur = index.get(id);
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    trail.unshift(cur);
    cur = cur.parentId ? index.get(cur.parentId) : undefined;
  }
  return trail;
}
