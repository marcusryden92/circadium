// A prose list: "a", "a and b", "a, b and c". Empty input gives "".
export function joinWithAnd(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// The same list with each name in double quotes.
export function joinQuoted(names: readonly string[]): string {
  return joinWithAnd(names.map((n) => `"${n}"`));
}
