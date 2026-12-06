type NounTarget = { parentId: string | null } | null | undefined;

// Top-level categories are surfaced as "roles"; nested ones stay "categories".
// A missing category reads as a role, the wording of the empty state.
export function categoryNoun(category: NounTarget): "role" | "category" {
  return category?.parentId ? "category" : "role";
}

export function categoryNounTitle(category: NounTarget): "Role" | "Category" {
  return category?.parentId ? "Category" : "Role";
}

// What a category's own children are called: a role holds "categories", a
// category holds "sub-categories".
export function childCategoryNoun(category: NounTarget, count: number): string {
  const isRole = categoryNoun(category) === "role";
  if (count === 1) return isRole ? "category" : "sub-category";
  return isRole ? "categories" : "sub-categories";
}
