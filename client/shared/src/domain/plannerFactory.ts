import type { Planner } from "../contracts";
import { PRIORITY_DEFAULT } from "./plannerPriority";

// The kinds a captured or brain-dumped jot can be triaged into.
export type TriageType = "task" | "plan" | "goal";

// The placeholder length of a new task or plan until the user or the
// assistant sizes it.
export const DEFAULT_ITEM_DURATION_MINUTES = 30;

// Non-goal items must carry a positive duration or the engine rejects them and
// blanks the calendar; goals are duration-exempt and size from their subtasks.
export const MIN_ITEM_DURATION_MINUTES = 15;

// The columns whose starting value depends on where a row is created. The
// creation paths disagree on these on purpose (triage state, readiness,
// duration, color, location inheritance), so each passes its own.
export type NewPlannerRowFields = Pick<
  Planner,
  | "id"
  | "title"
  | "parentId"
  | "plannerType"
  | "isReady"
  | "isTriaged"
  | "duration"
  | "sortOrder"
  | "priority"
  | "userId"
  | "color"
  | "useParentLocation"
> & { nowIso: string };

// A new Planner row. Everything a creator does not decide starts empty: no
// schedule, constraints, completion, notes, own location or category, and
// active, never postponed.
export function newPlannerRow(fields: NewPlannerRowFields): Planner {
  return {
    id: fields.id,
    title: fields.title,
    parentId: fields.parentId,
    plannerType: fields.plannerType,
    isReady: fields.isReady,
    isTriaged: fields.isTriaged,
    duration: fields.duration,
    deadline: null,
    starts: null,
    recurrence: null,
    recurrenceExceptions: null,
    splitting: null,
    completedSegments: null,
    maxMinutesPerDay: null,
    childGapMinutes: null,
    earliestStartDate: null,
    allowedTimes: null,
    linkedItemId: null,
    notes: null,
    sortOrder: fields.sortOrder,
    completedStartTime: null,
    completedEndTime: null,
    priority: fields.priority,
    userId: fields.userId,
    color: fields.color,
    locationId: null,
    useParentLocation: fields.useParentLocation,
    categoryId: null,
    lifecycleState: "ACTIVE",
    archivedReason: null,
    pausedRemindAt: null,
    postponeCount: 0,
    parkPromptOptOut: false,
    trashedAt: null,
    createdAt: fields.nowIso,
    updatedAt: fields.nowIso,
  };
}

// An inbox jot: an untriaged top-level task with no duration or color until
// triage gives it one. Ready by default; the untriaged flag, not readiness,
// keeps it a draft.
export function buildCaptureJot(
  fields: Pick<NewPlannerRowFields, "id" | "title" | "userId" | "nowIso">,
): Planner {
  return newPlannerRow({
    id: fields.id,
    title: fields.title,
    parentId: null,
    plannerType: "task",
    isReady: true,
    isTriaged: false,
    duration: 0,
    sortOrder: 0,
    priority: PRIORITY_DEFAULT,
    userId: fields.userId,
    color: null,
    useParentLocation: false,
    nowIso: fields.nowIso,
  });
}
