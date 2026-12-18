"use client";

import { useCallback } from "react";
import { useTheme } from "../ThemeProvider";
import { categoryColor, type CategoryLike } from "@/lib/theme";

// For components that resolve many categories per render (inside loops and
// memos), where the single-category hook cannot be called.
export function useCategoryColorResolver(): (
  category: CategoryLike | undefined | null,
) => string {
  const { dark } = useTheme();
  return useCallback(
    (category: CategoryLike | undefined | null) =>
      categoryColor(category, dark ? "dark" : "light"),
    [dark],
  );
}

export function useResolvedCategoryColor(
  category: CategoryLike | undefined | null,
): string {
  return useCategoryColorResolver()(category);
}
