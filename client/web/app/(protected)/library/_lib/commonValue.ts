// The value every item shares, or null when the list is empty or they differ.
export function commonValue<T, V>(
  items: readonly T[],
  get: (item: T) => V,
): V | null {
  if (items.length === 0) return null;
  const first = get(items[0]);
  return items.every((item) => get(item) === first) ? first : null;
}
