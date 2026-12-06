import { getCategoryAndDescendants } from "@circadium/shared/domain/categoryTree";
import { plannerCompletedEnd } from "@circadium/shared/domain/plannerCompletion";
import { isInSmartView } from "@circadium/shared/domain/plannerStatus";
import type { Category, Planner } from "@/types/prisma";
import type { Selection } from "../_components/CategoryTreeNode";

export type TypeFilter = "all" | "task" | "plan" | "goal";
export type SortKey =
  | "title"
  | "type"
  | "duration"
  | "priority"
  | "deadline"
  | "category";
export type SortDir = "asc" | "desc";
export type Readiness = "all" | "ready" | "not-ready";

export const DEFAULT_SORT_DIR: Record<SortKey, SortDir> = {
  title: "asc",
  type: "asc",
  duration: "desc",
  priority: "desc",
  deadline: "asc",
  category: "asc",
};

// Mobile sort control; "newest" stands in for the null sortKey (created-desc).
export const SORT_OPTIONS: Array<{ value: SortKey | "newest"; label: string }> =
  [
    { value: "newest", label: "Newest" },
    { value: "title", label: "Title" },
    { value: "type", label: "Type" },
    { value: "duration", label: "Duration" },
    { value: "priority", label: "Priority" },
    { value: "deadline", label: "Deadline" },
    { value: "category", label: "Category" },
  ];

export type LibraryFilterState = {
  selection: Selection;
  search: string;
  typeFilter: TypeFilter;
  readiness: Readiness;
  showCompleted: boolean;
  showDrafts: boolean;
  sortKey: SortKey | null;
  sortDir: SortDir;
};

// Items without a deadline or category always sort last, whatever the
// direction, so those branches return before the direction flip.
export function filterAndSortItems(
  rootItems: Planner[],
  state: LibraryFilterState,
  categories: Category[],
  categoryIndex: ReadonlyMap<string, Category>,
  now: Date,
): Planner[] {
  const {
    selection,
    search,
    typeFilter,
    readiness,
    showCompleted,
    showDrafts,
    sortKey,
    sortDir,
  } = state;
  let result = rootItems;

  if (selection.kind === "view") {
    result = result.filter((i) => isInSmartView(i, selection.view, now));
  } else if (selection.kind === "category") {
    const descendantIds = new Set(
      getCategoryAndDescendants(selection.id, categories),
    );
    result = result.filter(
      (i) => i.categoryId && descendantIds.has(i.categoryId),
    );
  }

  if (search.trim()) {
    const q = search.trim().toLowerCase();
    result = result.filter((i) => i.title.toLowerCase().includes(q));
  }

  if (!showCompleted) {
    result = result.filter((i) => !plannerCompletedEnd(i));
  }

  if (!showDrafts) {
    result = result.filter((i) => i.isTriaged);
  }

  if (typeFilter !== "all") {
    result = result.filter((i) => i.plannerType === typeFilter);
  }

  if (readiness !== "all") {
    const wantReady = readiness === "ready";
    result = result.filter((i) => !!i.isReady === wantReady);
  }

  return [...result].sort((a, b) => {
    if (sortKey === null) {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    let cmp = 0;
    switch (sortKey) {
      case "title":
        cmp = a.title.localeCompare(b.title);
        break;
      case "type":
        cmp = a.plannerType.localeCompare(b.plannerType);
        break;
      case "duration":
        cmp = a.duration - b.duration;
        break;
      case "priority":
        cmp = a.priority - b.priority;
        break;
      case "deadline":
        if (!a.deadline && !b.deadline) cmp = 0;
        else if (!a.deadline) return 1;
        else if (!b.deadline) return -1;
        else
          cmp = new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
        break;
      case "category": {
        const ca = a.categoryId
          ? (categoryIndex.get(a.categoryId)?.name ?? "")
          : "";
        const cb = b.categoryId
          ? (categoryIndex.get(b.categoryId)?.name ?? "")
          : "";
        if (!ca && !cb) cmp = 0;
        else if (!ca) return 1;
        else if (!cb) return -1;
        else cmp = ca.localeCompare(cb);
        break;
      }
    }
    return sortDir === "asc" ? cmp : -cmp;
  });
}
