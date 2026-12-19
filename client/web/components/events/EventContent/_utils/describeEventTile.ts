import { PlannerType } from "@/types/prisma";
import type { OccurrenceCompletion, Planner } from "@/types/prisma";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";
import {
  hasMovedException,
  isRecurrenceOccurrenceId,
  occurrenceKey as makeOccurrenceKey,
  occurrenceKeyFromEventId,
  plannerIdFromEventId,
  planIsRecurring,
} from "@circadium/shared/domain/planRecurrence";
import {
  isChunkEventId,
  isCompletedSegmentEventId,
} from "@circadium/shared/domain/taskSplitting";

export interface OccurrenceLogTarget {
  plannerId: string;
  occurrenceKey: string;
}

export interface RecurringOccurrence {
  plan: Planner;
  occurrenceKey: string;
  // Already moved on its own, so editing it again always means "just this
  // one" and skips the scope prompt.
  isMoved: boolean;
}

export interface EventTileInfo {
  // Set when the tile is one occurrence of a recurring row (a plan, or a
  // flexibly repeating task or goal).
  recurring: RecurringOccurrence | null;
  // A per-period occurrence of a flexibly repeating task or goal. It completes
  // to the occurrence log, never to the row's completion columns: the row is a
  // template for its periods, not a single task.
  isFlexibleOccurrence: boolean;
  isPlanTile: boolean;
  isTaskOrGoal: boolean;
  // Only recurring plans offer a check-off ("did this actually happen?",
  // feeding habit tracking); a one-off plan is purely fixed-time.
  isCheckablePlan: boolean;
  // Where a completion lands in the occurrence log. Null for row-level
  // completion, and for a plan with nothing to key on.
  logTarget: OccurrenceLogTarget | null;
  // Completion as the data has it, before any optimistic override.
  completedInData: boolean;
  // Engine-materialized slices of a split task have no times of their own: a
  // form "end" edit on a chunk would write the chunk's length into the task's
  // total duration.
  timesEditable: boolean;
}

// Plans check off by the occurrence key when recurring and by the anchor
// instant when one-off; flexible occurrences log under their period key.
function logTargetFor(
  row: Planner | undefined,
  occurrenceKey: string | null,
  isPlanTile: boolean,
  isFlexibleOccurrence: boolean,
): OccurrenceLogTarget | null {
  if (!row) return null;
  if (isPlanTile) {
    const key =
      occurrenceKey ??
      (row.starts ? makeOccurrenceKey(new Date(row.starts)) : null);
    return key ? { plannerId: row.id, occurrenceKey: key } : null;
  }
  if (isFlexibleOccurrence && occurrenceKey) {
    return { plannerId: row.id, occurrenceKey };
  }
  return null;
}

export function describeEventTile(
  event: TileEvent,
  planner: Planner[],
  completionRows: OccurrenceCompletion[],
): EventTileInfo {
  const { plannerType, isTemplateItem, completedStartTime, completedEndTime } =
    event.extendedProps;
  const row = planner.find((p) => p.id === plannerIdFromEventId(event.id));
  const occurrenceKey = occurrenceKeyFromEventId(event.id);

  const recurring =
    row && occurrenceKey !== null && planIsRecurring(row)
      ? {
          plan: row,
          occurrenceKey,
          isMoved: hasMovedException(row.recurrenceExceptions, occurrenceKey),
        }
      : null;
  const isFlexibleOccurrence =
    isRecurrenceOccurrenceId(event.id) &&
    !!row &&
    row.plannerType !== PlannerType.plan;
  const isPlanTile = plannerType === PlannerType.plan && !isTemplateItem;

  const logTarget = logTargetFor(
    row,
    occurrenceKey,
    isPlanTile,
    isFlexibleOccurrence,
  );
  // Row-level completion never applies to a plan, so its check-off lives only
  // in the log.
  const completedInData = isPlanTile
    ? logTarget !== null &&
      completionRows.some(
        (r) =>
          r.plannerId === logTarget.plannerId &&
          r.occurrenceKey === logTarget.occurrenceKey,
      )
    : !!(completedStartTime && completedEndTime);

  return {
    recurring,
    isFlexibleOccurrence,
    isPlanTile,
    isTaskOrGoal:
      plannerType === PlannerType.task || plannerType === PlannerType.goal,
    isCheckablePlan: isPlanTile && !!row && planIsRecurring(row),
    logTarget,
    completedInData,
    timesEditable:
      !isChunkEventId(event.id) &&
      !isCompletedSegmentEventId(event.id) &&
      !isTemplateItem,
  };
}
