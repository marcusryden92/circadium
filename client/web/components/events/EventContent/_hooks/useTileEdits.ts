import { useState } from "react";

import { useCalendarActions } from "@/context/CalendarProvider";
import { useCalendarEvents } from "@/hooks/useCalendarData";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";
import {
  handleClickDelete,
  handlePostponeTask,
} from "@/utils/calendarEventHandlers";
import {
  applyEventResize,
  applyEventStartEdit,
  applyOccurrenceDelete,
  applyOccurrenceMove,
  applySeriesMove,
} from "@circadium/shared/calendar-core/eventHandlers";
import { deleteGoal } from "@circadium/shared/domain/goalPageHandlers";
import { plannerIdFromEventId } from "@circadium/shared/domain/planRecurrence";

import type { RecurringOccurrence } from "../_utils/describeEventTile";

type ScopePrompt =
  | { mode: "delete" }
  | { mode: "move"; newStart: Date; deltaMs: number };

// Delete, postpone and time edits from a tile. An occurrence of a recurring
// row that has not been moved on its own asks whether the edit means this
// occurrence or every one. Everything else applies at once: a deleted item
// goes to Trash, where it can be restored, so there is nothing to confirm.
export function useTileEdits(
  event: TileEvent,
  recurring: RecurringOccurrence | null,
  closePopover: () => void,
) {
  const calendar = useCalendarEvents();
  const { updateAll, updatePlannerArray } = useCalendarActions();
  const [scopePrompt, setScopePrompt] = useState<ScopePrompt | null>(null);

  const deleteOccurrence = (occurrence: RecurringOccurrence) =>
    applyOccurrenceDelete(
      updateAll,
      occurrence.plan.id,
      occurrence.occurrenceKey,
      event.id,
      event.title,
    );

  const deleteSeries = (planId: string) =>
    deleteGoal({
      updateAll,
      taskId: planId,
      manuallyUpdatedCalendar: (prev) =>
        prev.filter((e) => plannerIdFromEventId(e.id) !== planId),
      title: event.title,
    });

  const moveOccurrence = (occurrence: RecurringOccurrence, newStart: Date) =>
    applyOccurrenceMove(
      updatePlannerArray,
      occurrence.plan.id,
      occurrence.occurrenceKey,
      newStart,
      event.title,
    );

  const onDelete = () => {
    closePopover();
    if (!recurring) handleClickDelete(event, updateAll);
    else if (recurring.isMoved) deleteOccurrence(recurring);
    else setScopePrompt({ mode: "delete" });
  };

  const onPostpone = () => handlePostponeTask(event, calendar, updateAll);

  const onEditStartTime = (newStart: Date) => {
    if (!event.start) return;
    if (!recurring) {
      applyEventStartEdit(updatePlannerArray, event.id, newStart, event.title);
    } else if (recurring.isMoved) {
      moveOccurrence(recurring, newStart);
    } else {
      closePopover();
      setScopePrompt({
        mode: "move",
        newStart,
        deltaMs: newStart.getTime() - new Date(event.start).getTime(),
      });
    }
  };

  // A duration change on a task or goal regens inline, so the tile may move
  // to a new slot after the edit.
  const onEditEndTime = (newEnd: Date) => {
    if (!event.start) return;
    applyEventResize(
      updateAll,
      event.id,
      new Date(event.start),
      newEnd,
      event.title,
    );
  };

  const resolveScopePrompt = (scope: "this" | "every") => {
    if (recurring && scopePrompt?.mode === "delete") {
      if (scope === "this") deleteOccurrence(recurring);
      else deleteSeries(recurring.plan.id);
    }
    if (recurring && scopePrompt?.mode === "move") {
      if (scope === "this") moveOccurrence(recurring, scopePrompt.newStart);
      else {
        applySeriesMove(
          updatePlannerArray,
          recurring.plan.id,
          scopePrompt.deltaMs,
          event.title,
        );
      }
    }
    setScopePrompt(null);
  };

  return {
    onDelete,
    onPostpone,
    onEditStartTime,
    onEditEndTime,
    scopePrompt,
    resolveScopePrompt,
    cancelScopePrompt: () => setScopePrompt(null),
  };
}
