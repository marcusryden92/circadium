import { useCallback, useState, type MutableRefObject } from "react";
import { startOfDay } from "date-fns";

import { useCalendarActions } from "@/context/CalendarProvider";
import { dateTimeService } from "@circadium/shared/engine/utils/dateTimeService";
import {
  applyEventResize,
  applyEventStartEdit,
  applyOccurrenceMove,
} from "@circadium/shared/calendar-core/eventHandlers";
import { EventType, type Planner } from "@/types/prisma";
import type { CalendarEvent } from "@circadium/shared/calendar-core/model";
import { dateToMinutes } from "@circadium/shared/calendar-core/layout";
import {
  decideEdit,
  type AskScopeResult,
  type EditContext,
  type EditKind,
  type PendingEdit,
} from "@circadium/shared/calendar-core/edit";

import { applyCompletedLeafRetime, routeTemplateEdit } from "../../editRouting";
import type {
  PendingOccurrenceMove,
  PendingTemplateScope,
} from "../../ScopeModals";
import type { TimeSpan } from "@/components/calendar/TimeGridShell/_utils/timeGridGeometry";

// A tile held at its drop position while the scope prompt is open. The core's
// PendingEdit carries the decision; start/end carry the dropped span, which
// may cross midnight where PendingEdit's day + minutes cannot.
export interface HeldEdit {
  pending: PendingEdit;
  start: Date;
  end: Date;
}

// The drop handlers of the main calendar and the scope-prompt state they
// drive: a move or resize either applies at once or holds the tile while a
// scope prompt is open.
export function useCalendarEdits(
  getEditContext: () => EditContext,
  plannerRef: MutableRefObject<Planner[]>,
) {
  const { updateTemplateArray, updatePlannerArray, updateAll } =
    useCalendarActions();
  const [held, setHeld] = useState<HeldEdit | null>(null);
  const [pendingOccurrenceMove, setPendingOccurrenceMove] =
    useState<PendingOccurrenceMove | null>(null);
  const [pendingTemplateScope, setPendingTemplateScope] =
    useState<PendingTemplateScope | null>(null);

  // Resolving a scope prompt either way releases the held tile: an apply has
  // already rewritten the data under it, a cancel snaps it back.
  const resolveOccurrenceMove = useCallback(
    (next: PendingOccurrenceMove | null) => {
      setPendingOccurrenceMove(next);
      if (!next) setHeld(null);
    },
    [],
  );
  const resolveTemplateScope = useCallback(
    (next: PendingTemplateScope | null) => {
      setPendingTemplateScope(next);
      if (!next) setHeld(null);
    },
    [],
  );

  const release = useCallback(() => setHeld(null), []);
  const hold = useCallback(
    (
      event: CalendarEvent,
      editKind: EditKind,
      decision: AskScopeResult,
      span: TimeSpan,
    ) => {
      setHeld({
        pending: {
          event,
          editKind,
          decision,
          previewDay: startOfDay(span.start),
          previewStartMinute: dateToMinutes(span.start),
          previewEndMinute: dateToMinutes(span.end),
          revert: release,
        },
        start: span.start,
        end: span.end,
      });
    },
    [release],
  );

  // A scope prompt keeps the tile held at its drop position until it resolves;
  // every other decision applies (or drops) at once.
  const commitMove = useCallback(
    (event: CalendarEvent, span: TimeSpan) => {
      const decision = decideEdit(event, "move", getEditContext(), event.start);
      const templateDecision =
        decision.action === "reject"
          ? event.kind === EventType.template
          : "entityType" in decision && decision.entityType === "template";
      if (
        templateDecision &&
        routeTemplateEdit(
          decision,
          { mode: "move", newStart: span.start, revert: release },
          updateTemplateArray,
          (scope) => {
            if (decision.action === "askScope") {
              hold(event, "move", decision, span);
            }
            setPendingTemplateScope(scope);
          },
        )
      ) {
        return;
      }
      if (decision.action === "askScope" && decision.entityType === "plan") {
        hold(event, "move", decision, span);
        setPendingOccurrenceMove({
          planId: decision.entityId,
          planTitle: decision.entityTitle,
          occurrenceKey: decision.occurrenceKey,
          newStart: span.start,
          deltaMs: span.start.getTime() - event.start.getTime(),
          revert: release,
        });
        return;
      }
      if (
        decision.action === "apply" &&
        decision.scope === "single" &&
        decision.entityType === "plan"
      ) {
        applyOccurrenceMove(
          updatePlannerArray,
          decision.entityId,
          decision.occurrenceKey,
          span.start,
          decision.entityTitle,
        );
        return;
      }

      if (
        applyCompletedLeafRetime(
          event,
          span,
          plannerRef.current,
          updatePlannerArray,
        )
      ) {
        return;
      }

      applyEventStartEdit(updatePlannerArray, event.id, span.start, event.title);
    },
    [
      getEditContext,
      hold,
      plannerRef,
      release,
      updatePlannerArray,
      updateTemplateArray,
    ],
  );

  const commitResize = useCallback(
    (event: CalendarEvent, span: TimeSpan) => {
      if (event.kind === EventType.template) {
        const decision = decideEdit(
          event,
          "resize",
          getEditContext(),
          event.start,
        );
        if (
          routeTemplateEdit(
            decision,
            {
              mode: "resize",
              newStart: span.start,
              newDurationMinutes: dateTimeService.getDuration(
                span.start,
                span.end,
              ),
              revert: release,
            },
            updateTemplateArray,
            (scope) => {
              if (decision.action === "askScope") {
                hold(event, "resize", decision, span);
              }
              setPendingTemplateScope(scope);
            },
          )
        ) {
          return;
        }
      }

      if (
        applyCompletedLeafRetime(
          event,
          span,
          plannerRef.current,
          updatePlannerArray,
        )
      ) {
        return;
      }

      applyEventResize(updateAll, event.id, span.start, span.end, event.title);
    },
    [
      getEditContext,
      hold,
      plannerRef,
      release,
      updateAll,
      updatePlannerArray,
      updateTemplateArray,
    ],
  );

  return {
    held,
    pendingOccurrenceMove,
    pendingTemplateScope,
    resolveOccurrenceMove,
    resolveTemplateScope,
    commitMove,
    commitResize,
  };
}
