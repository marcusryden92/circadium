/**
 * Initial Event Array Builder
 *
 * Builds the initial event array with memoized, plan, and completed items
 */

import { Planner, SimpleEvent } from "../../../contracts";
import {
  buildMemoizedEvents,
  buildPlanEvents,
  buildCompletedEvents,
  buildOccurrenceCompletedEvents,
} from "../EventAssembler";
import { taskIsSplittable } from "../../../domain/taskSplitting";
import { OccurrenceCompletionInput } from "../../models/SchedulingModels";

export function buildInitialEventArray(
  userId: string,
  planners: Planner[],
  previousCalendar: SimpleEvent[],
  currentDate: Date,
  occurrenceCompletions: OccurrenceCompletionInput[],
): {
  eventArray: SimpleEvent[];
  memoizedEventIds: Set<string>;
  previousById: Map<string, SimpleEvent>;
} {
  const eventArray: SimpleEvent[] = [];

  // Previous emits by id — event builders reuse identity fields from here so
  // an unchanged row diffs as a no-op (see stabilizeEvent).
  const previousById = new Map<string, SimpleEvent>(
    previousCalendar.map((e) => [e.id, e]),
  );

  const splitPlannerIds = new Set(
    planners.filter(taskIsSplittable).map((p) => p.id),
  );

  // Only leaves render. A row with children stands for its steps, never for
  // a block of its own: its completion window is derived from theirs
  // (recomputeAncestorCompletion), spanning the first step's start to the
  // last one's end, and whatever it rendered before it had children (a past
  // block, a logged occurrence, a completed chunk) goes with it. So every
  // builder below is handed leaf rows only.
  const parentIds = new Set<string>();
  for (const p of planners) {
    if (p.parentId) parentIds.add(p.parentId);
  }
  const leafPlanners = planners.filter((p) => !parentIds.has(p.id));

  const { events: memoizedEvents, eventIds: memoizedEventIds } =
    buildMemoizedEvents(
      previousCalendar,
      currentDate,
      splitPlannerIds,
      parentIds,
    );

  eventArray.push(...memoizedEvents);

  const planEvents = buildPlanEvents(
    userId,
    leafPlanners,
    memoizedEventIds,
    previousById,
    currentDate,
  );
  eventArray.push(...planEvents);

  const completedEvents = buildCompletedEvents(
    userId,
    leafPlanners,
    memoizedEventIds,
    previousById,
  );
  eventArray.push(...completedEvents);

  // A logged completion is resolved through its root, so this builder keeps
  // every row and is handed only the leaves' completions.
  const occurrenceCompletedEvents = buildOccurrenceCompletedEvents(
    userId,
    planners,
    occurrenceCompletions.filter((c) => !parentIds.has(c.plannerId)),
    previousById,
  );
  eventArray.push(...occurrenceCompletedEvents);

  return { eventArray, memoizedEventIds, previousById };
}
