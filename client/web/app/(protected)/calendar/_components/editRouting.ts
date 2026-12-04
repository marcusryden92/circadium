import type {
  EditContext,
  EditDecision,
} from "@circadium/shared/calendar-core/edit";
import type { CalendarEvent } from "@circadium/shared/calendar-core/model";
import {
  applyCompletedWindowEdit,
  applyTemplateOccurrenceDelete,
  applyTemplateOccurrenceMove,
  applyTemplateOccurrenceResize,
  resolveTemplateOccurrence,
  type UpdatePlannerArrayFn,
  type UpdateTemplateArrayFn,
} from "@circadium/shared/calendar-core/eventHandlers";
import {
  occurrenceKeyFromEventId,
  plannerIdFromEventId,
  planIsRecurring,
  hasMovedException,
} from "@circadium/shared/domain/planRecurrence";
import { EventTemplate, EventType, Planner, PlannerType } from "@/types/prisma";
import type { PendingTemplateScope } from "./ScopeModals";

// The recurrence lookups decideEdit needs, resolved against the live template
// and planner arrays.
export function buildEditContext(
  templates: EventTemplate[],
  planner: Planner[],
): EditContext {
  return {
    hasMovedException,
    planIsRecurring,
    resolveTemplateOccurrence: (eventId, startForKey) => {
      const result = resolveTemplateOccurrence(eventId, templates, startForKey);
      if (!result) return null;
      const tmpl = templates.find((t) => t.id === result.templateId);
      return {
        ...result,
        recurrenceExceptions: tmpl?.recurrenceExceptions ?? null,
      };
    },
    resolvePlanOccurrence: (eventId) => {
      const key = occurrenceKeyFromEventId(eventId);
      if (key === null) return null;
      const planId = plannerIdFromEventId(eventId);
      const plan = planner.find((p) => p.id === planId);
      if (!plan) return null;
      return {
        planId,
        planTitle: plan.title,
        occurrenceKey: key,
        recurrenceExceptions: plan.recurrenceExceptions,
        recurrence: plan.recurrence,
      };
    },
  };
}

// A completed whole-item dynamic tile (task / goal leaf) renders from its
// completion window, so dragging or resizing it re-times completion rather than
// editing starts/duration. Split segments and recurrence occurrences carry
// composite ids (plannerId !== event.id) and are handled elsewhere; plans never
// complete to a window.
export function completedLeafRow(
  eventId: string,
  completedEndTime: unknown,
  planner: Planner[],
): Planner | null {
  const plannerId = plannerIdFromEventId(eventId);
  if (plannerId !== eventId) return null;
  if (!completedEndTime) return null;
  const row = planner.find((p) => p.id === plannerId);
  if (!row || row.plannerType === PlannerType.plan) return null;
  if (planner.some((p) => p.parentId === plannerId)) return null;
  return row;
}

export type TemplateEdit =
  | { mode: "move"; newStart: Date; revert: () => void }
  | {
      mode: "resize";
      newStart: Date;
      newDurationMinutes: number;
      revert: () => void;
    }
  | { mode: "delete" };

// Routes a template edit's decision: a reject drops it, a customized
// occurrence applies at once as "just this one", and an uncustomized one raises
// the scope prompt through openScope. False means the decision is none of
// those, so the caller keeps handling the edit.
export function routeTemplateEdit(
  decision: EditDecision,
  edit: TemplateEdit,
  updateTemplateArray: UpdateTemplateArrayFn,
  openScope: (scope: PendingTemplateScope) => void,
): boolean {
  if (decision.action === "reject") return true;
  if (decision.action === "apply" && decision.scope === "single") {
    if (edit.mode === "move") {
      applyTemplateOccurrenceMove(
        updateTemplateArray,
        decision.entityId,
        decision.occurrenceKey,
        edit.newStart,
      );
    } else if (edit.mode === "resize") {
      applyTemplateOccurrenceResize(
        updateTemplateArray,
        decision.entityId,
        decision.occurrenceKey,
        edit.newStart,
        edit.newDurationMinutes,
      );
    } else {
      applyTemplateOccurrenceDelete(
        updateTemplateArray,
        decision.entityId,
        decision.occurrenceKey,
      );
    }
    return true;
  }
  if (decision.action === "askScope") {
    const base = {
      templateId: decision.entityId,
      templateTitle: decision.entityTitle,
      occurrenceKey: decision.occurrenceKey,
    };
    openScope(
      edit.mode === "delete" ? { mode: "delete", ...base } : { ...edit, ...base },
    );
    return true;
  }
  return false;
}

// Re-times a completed whole-item leaf to the dropped span. False when the
// event is not one, so the caller applies its ordinary edit.
export function applyCompletedLeafRetime(
  event: CalendarEvent,
  span: { start: Date; end: Date },
  planner: Planner[],
  updatePlannerArray: UpdatePlannerArrayFn,
): boolean {
  const completed = completedLeafRow(
    event.id,
    event.kind === EventType.planner ? event.props?.completedEndTime : null,
    planner,
  );
  if (!completed) return false;
  applyCompletedWindowEdit(
    updatePlannerArray,
    completed.id,
    span.start,
    span.end,
    completed.title,
  );
  return true;
}
