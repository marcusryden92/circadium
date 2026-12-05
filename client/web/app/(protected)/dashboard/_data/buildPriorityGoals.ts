import { format, isValid } from "date-fns";
import type { Planner, SimpleEvent, Category } from "@/types/prisma";
import { PlannerType } from "@/types/prisma";
import { plannerIsCompleted } from "@circadium/shared/domain/plannerCompletion";
import { isActive } from "@circadium/shared/domain/plannerLifecycle";
import { getEffectiveCategory } from "@circadium/shared/domain/goalPageHandlers";
import {
  getGoalDurationProgress,
  getGoalLeafCounts,
  getNextScheduledForGoal,
} from "@circadium/shared/domain/plannerStatus";
import { formatShortDate } from "@/utils/timeFormatting";
import type { DashboardGoal } from "./types";

export function buildPriorityGoals(args: {
  now: Date;
  planners: Planner[];
  categories: Category[];
  calendar: SimpleEvent[];
  plannerScores: Record<string, number>;
  queueCategoryByRootId?: Map<string, string>;
  limit?: number;
}): DashboardGoal[] {
  const {
    now,
    planners,
    categories,
    calendar,
    plannerScores,
    queueCategoryByRootId,
    limit = 3,
  } = args;
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  // Paused, parked, archived and trashed goals stay out even when the caller
  // hands over every row.
  const rootGoals = planners.filter(
    (p) =>
      p.plannerType === PlannerType.goal &&
      !p.parentId &&
      isActive(p) &&
      !plannerIsCompleted(p),
  );

  const activeRows = planners.filter(isActive);
  const hasScores = Object.keys(plannerScores).length > 0;
  const sorted = [...rootGoals].sort((a, b) => {
    if (hasScores) {
      const aScore = plannerScores[a.id] ?? -Infinity;
      const bScore = plannerScores[b.id] ?? -Infinity;
      if (aScore !== bScore) return bScore - aScore;
    }
    if (b.priority !== a.priority) return b.priority - a.priority;
    const aDl = a.deadline ? new Date(a.deadline).getTime() : Infinity;
    const bDl = b.deadline ? new Date(b.deadline).getTime() : Infinity;
    return aDl - bDl;
  });

  return sorted.slice(0, limit).map((goal) => {
    const pctRaw = getGoalDurationProgress(goal, activeRows);
    const pct = pctRaw == null ? 0 : Math.round(pctRaw * 100);
    const { done, total } = getGoalLeafCounts(goal, activeRows);
    const category = getEffectiveCategory(
      planners,
      goal.id,
      categoryById,
      queueCategoryByRootId,
    );
    const upcoming = getNextScheduledForGoal(goal, activeRows, calendar, now);

    const upcomingStart = upcoming ? new Date(upcoming.start) : null;
    const nextLabel =
      upcoming && upcomingStart && isValid(upcomingStart)
        ? `${upcoming.title} · ${format(upcomingStart, "EEE h:mm a")}`
        : undefined;

    return {
      id: goal.id,
      name: goal.title,
      pct,
      fraction: total > 0 ? `${done} / ${total}` : "—",
      categoryName: category?.name,
      categoryColor: category?.color,
      next: nextLabel,
      deadline: goal.deadline
        ? formatShortDate(goal.deadline, { fallback: undefined })
        : undefined,
    };
  });
}
