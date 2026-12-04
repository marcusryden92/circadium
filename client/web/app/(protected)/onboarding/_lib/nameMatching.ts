import type { Category } from "@/types/prisma";

// The form a user-typed name is compared in. Names are matched case- and
// edge-whitespace-insensitively everywhere in onboarding, so a role picked as
// "Self" and one typed as " self " are the same role.
export function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

export function sameName(a: string, b: string): boolean {
  return normalizeName(a) === normalizeName(b);
}

export function findByName<T extends { name: string }>(
  items: readonly T[],
  name: string,
): T | undefined {
  return items.find((item) => sameName(item.name, name));
}

// Index of the top-level category with this name, or -1.
export function findTopLevelCategoryIndex(
  categories: readonly Category[],
  name: string,
): number {
  return categories.findIndex((c) => !c.parentId && sameName(c.name, name));
}

// Index of the child of `parentId` with this name, or -1.
export function findChildCategoryIndex(
  categories: readonly Category[],
  parentId: string,
  name: string,
): number {
  return categories.findIndex(
    (c) => c.parentId === parentId && sameName(c.name, name),
  );
}
