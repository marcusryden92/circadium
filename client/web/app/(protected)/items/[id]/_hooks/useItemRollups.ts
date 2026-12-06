import { useMemo } from "react";
import {
  getEffectiveCategory,
  getSubtasksById,
} from "@circadium/shared/domain/goalPageHandlers";
import { plannerCompletedEnd } from "@circadium/shared/domain/plannerCompletion";
import {
  getGoalLeafCounts,
  getLeafDurationTotals,
  percentOf,
} from "@circadium/shared/domain/plannerStatus";
import type { Category, Planner } from "@/types/prisma";

// Everything the item detail derives from the item and its subtree: direct
// subtasks, duration and leaf-count progress, and the effective category.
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
    return getEffectiveCategory(
      planner,
      item.id,
      new Map(categories.map((c) => [c.id, c])),
      queueCategoryByRootId,
    );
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

  return {
    subtasks,
    totalDuration,
    completedDuration,
    pct: percentOf(completedDuration, totalDuration),
    category,
    completedSubtasks,
    totalSubtasks,
  };
}
