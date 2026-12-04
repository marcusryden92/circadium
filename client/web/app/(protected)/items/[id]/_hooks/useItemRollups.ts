import { useMemo } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@circadium/shared/state/store";
import {
  getEffectiveCategoryId,
  getSubtasksById,
  getTaskTreeIds,
} from "@circadium/shared/domain/goalPageHandlers";
import { plannerHasFlexibleRecurrence } from "@circadium/shared/domain/planRecurrence";
import { plannerCompletedEnd } from "@circadium/shared/domain/plannerCompletion";
import {
  getGoalLeafCounts,
  getLeafDurationTotals,
  percentOf,
} from "@circadium/shared/domain/plannerStatus";
import type { Category, Planner } from "@/types/prisma";

// Everything the item detail derives from the item and its subtree: direct
// subtasks, duration and leaf-count progress, the effective category, and the
// recurring-history count the delete confirm warns about.
export function useItemRollups(
  item: Planner | undefined,
  planner: Planner[],
  categories: Category[],
  queueCategoryByRootId: Map<string, string>,
) {
  const subtasks = useMemo(() => {
    if (!item || item.plannerType !== "goal") return [];
    return getSubtasksById(planner, item.id);
  }, [planner, item]);

  const { totalDuration, completedDuration } = useMemo(() => {
    if (!item) return { totalDuration: 0, completedDuration: 0 };
    if (item.plannerType === "goal") {
      const { total, completed } = getLeafDurationTotals(item.id, planner);
      return { totalDuration: total, completedDuration: completed };
    }
    return {
      totalDuration: item.duration,
      completedDuration: plannerCompletedEnd(item) ? item.duration : 0,
    };
  }, [item, planner]);

  // Subitems inherit their category from the nearest ancestor that has one —
  // resolve the effective id, not the row's own (usually null on children).
  // Queue membership contributes the queue's category as an inherited
  // default so the badge matches the engine.
  const category = useMemo(() => {
    if (!item) return null;
    const effectiveId = getEffectiveCategoryId(
      planner,
      item.id,
      queueCategoryByRootId,
    );
    if (!effectiveId) return null;
    return categories.find((c) => c.id === effectiveId) ?? null;
  }, [item, planner, categories, queueCategoryByRootId]);

  // "Subtasks" in the item detail view refers to actionable (leaf) descendants —
  // intermediate branches aren't work you check off, so they don't count.
  const { done: completedSubtasks, total: totalSubtasks } = useMemo(
    () =>
      item && item.plannerType === "goal"
        ? getGoalLeafCounts(item, planner)
        : { done: 0, total: 0 },
    [item, planner],
  );

  // Recurring completion history lives in the occurrence log (keyed on the
  // item's tree), and deleting the item cascade-removes it. Surface the count
  // so the delete confirm can warn that history goes with it.
  const completionRows = useSelector(
    (state: RootState) => state.occurrenceCompletions.rows,
  );
  const loggedHistoryCount = useMemo(() => {
    if (!item || !plannerHasFlexibleRecurrence(item)) return 0;
    const treeIds = new Set(getTaskTreeIds(planner, item.id));
    return completionRows.filter((r) => treeIds.has(r.plannerId)).length;
  }, [item, planner, completionRows]);

  return {
    subtasks,
    totalDuration,
    completedDuration,
    pct: percentOf(completedDuration, totalDuration),
    category,
    completedSubtasks,
    totalSubtasks,
    loggedHistoryCount,
  };
}
