import type { Planner, SimpleEvent, Category } from "@/types/prisma";
import { EventType, PlannerType } from "@/types/prisma";
import { dateTimeService } from "@circadium/shared/engine/utils/dateTimeService";
import { getEffectiveCategory } from "@circadium/shared/domain/goalPageHandlers";
import { plannerIsCompleted } from "@circadium/shared/domain/plannerCompletion";
import {
  isRecurrenceOccurrenceId,
  plannerIdFromEventId,
} from "@circadium/shared/domain/planRecurrence";
import { isCompletedSegmentEventId } from "@circadium/shared/domain/taskSplitting";
import { AGENDA_UNCOMPLETED_WINDOW_DAYS } from "@circadium/shared/domain/plannerLifecycleConstants";
import type { UncompletedItem, UncompletedSplit } from "./types";

// Scheduled calendar events whose end is in the past AND whose underlying
// planner isn't marked complete. Distinct from "overdue" (deadline-based) —
// these are events the engine placed on the calendar that the user never
// finished. Sorted most-recently-missed first.
//
// A split task or a recurring item places several events for one planner row.
// The list is per item: each item contributes one row for its most recently
// missed event, so the same thing never appears twice. Completing that row
// moves the next-most-recent miss up.
//
// Rows whose scheduled end is within the Agenda window come back as
// `recent`; older ones come back as `older`, for the catch-up flow.
export function buildUncompletedItems(args: {
  now: Date;
  planners: Planner[];
  categories: Category[];
  calendar: SimpleEvent[];
  queueCategoryByRootId?: Map<string, string>;
  windowDays?: number;
}): UncompletedSplit {
  const {
    now,
    planners,
    categories,
    calendar,
    queueCategoryByRootId,
    windowDays = AGENDA_UNCOMPLETED_WINDOW_DAYS,
  } = args;
  const nowMs = now.getTime();
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const plannerById = new Map(planners.map((p) => [p.id, p]));

  const latestByPlannerId = new Map<
    string,
    { event: SimpleEvent; end: Date }
  >();
  for (const event of calendar) {
    if (event.extendedProps?.eventType !== EventType.planner) continue;
    const end = new Date(event.end);
    if (end.getTime() > nowMs) continue;

    // A frozen segment is time already credited to the task.
    if (isCompletedSegmentEventId(event.id)) continue;
    // A completed occurrence carries its completion on the event; the
    // recurring row itself is never wholesale-completed.
    if (
      isRecurrenceOccurrenceId(event.id) &&
      event.extendedProps?.completedEndTime
    ) {
      continue;
    }

    const planner = plannerById.get(plannerIdFromEventId(event.id));
    if (!planner) continue;
    if (plannerIsCompleted(planner)) continue;
    // Plans are excluded: they are fixed-time anchors, not completable items.
    if (
      planner.plannerType !== PlannerType.task &&
      planner.plannerType !== PlannerType.goal
    ) {
      continue;
    }

    const current = latestByPlannerId.get(planner.id);
    if (!current || end.getTime() > current.end.getTime()) {
      latestByPlannerId.set(planner.id, { event, end });
    }
  }

  const rows: UncompletedItem[] = [];
  for (const [plannerId, { event, end }] of latestByPlannerId) {
    const planner = plannerById.get(plannerId);
    if (!planner) continue;
    const start = new Date(event.start);
    const daysAgo = Math.max(0, dateTimeService.getDaysDifference(end, now));

    const category = getEffectiveCategory(
      planners,
      planner.id,
      categoryById,
      queueCategoryByRootId,
    );

    rows.push({
      id: `uncompleted-${event.id}`,
      plannerId: planner.id,
      eventId: event.id,
      title: planner.title,
      scheduledStart: start,
      scheduledEnd: end,
      daysAgo,
      kind: planner.plannerType,
      categoryName: category?.name,
      categoryColor: category?.color,
      goalTitle: goalTitleOf(planners, planner),
    });
  }

  rows.sort((a, b) => b.scheduledEnd.getTime() - a.scheduledEnd.getTime());
  return {
    recent: rows.filter((row) => row.daysAgo <= windowDays),
    older: rows.filter((row) => row.daysAgo > windowDays),
  };
}

// The title of the top-level goal above a step. Guarded against a parent
// cycle in stale data.
function goalTitleOf(
  planners: Planner[],
  planner: Planner,
): string | undefined {
  if (!planner.parentId) return undefined;
  const byId = new Map(planners.map((p) => [p.id, p]));
  const seen = new Set<string>();
  let current: Planner | undefined = planner;
  while (current?.parentId && !seen.has(current.id)) {
    seen.add(current.id);
    current = byId.get(current.parentId);
  }
  return current && current.id !== planner.id ? current.title : undefined;
}
