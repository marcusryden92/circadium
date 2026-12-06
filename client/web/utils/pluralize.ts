// The word for a count: "item" for exactly 1, otherwise the plural form
// (the singular with an "s" unless one is given).
export function pluralize(
  count: number,
  singular: string,
  plural: string = `${singular}s`,
): string {
  return count === 1 ? singular : plural;
}
