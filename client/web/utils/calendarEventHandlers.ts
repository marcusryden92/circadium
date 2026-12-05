import { SimpleEvent, PlannerType } from "@/types/prisma";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";
import { v4 as uuidv4 } from "uuid";
import React from "react";
import { getPlannerAndCalendarForCompletedTask } from "@circadium/shared/domain/goal-handlers/completeFromTile";
import { deleteGoal } from "@circadium/shared/domain/goalPageHandlers";
import { assert } from "./assert/assert";
import { plannerIdFromEventId } from "@circadium/shared/domain/planRecurrence";
import {
  isChunkEventId,
  isCompletedSegmentEventId,
  isSplitEventId,
  parseCompletedSegments,
  segmentStartFromEventId,
  serializeCompletedSegments,
} from "@circadium/shared/domain/taskSplitting";
import { postponeItem } from "@circadium/shared/domain/plannerLifecycle";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import type { UpdateAllFn } from "@circadium/shared/calendar-core/eventHandlers";

// The pure state transforms (apply*, createPlanFromSelection,
// resolveTemplateOccurrence) live in @circadium/shared/calendar-core; the
// React-typed adapters below stay here beside the calendar surface.

export const handleEventCopy = (event: TileEvent, updateAll: UpdateAllFn) => {
  assert(event, "Event undefined in handleEventCopy");
  assert(event.start, "Event.start undefined in handleEventCopy");
  assert(event.end, "Event.end undefined in handleEventCopy");

  if (event.extendedProps.PlannerType === "goal")
    throw new Error("Can't copy goal in handleEventCopy");

  const now = new Date().toISOString();

  updateAll(
    (prevPlanner) => {
      const item = prevPlanner.find(
        (p) => p.id === plannerIdFromEventId(event.id),
      );

      return item
        ? [
            ...prevPlanner,
            {
              ...item,
              id: uuidv4(),
              completedStartTime: null,
              completedEndTime: null,
              createdAt: now,
              updatedAt: now,
            },
          ]
        : prevPlanner;
    },
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    { label: historyMessages.item.duplicate(event.title) },
  );
};

export const handleUpdateTitle = (
  title: string,
  setTitle: React.Dispatch<React.SetStateAction<string>>,
  taskId: string,
  calendar: SimpleEvent[],
  updateAll: UpdateAllFn,
) => {
  const plannerId = plannerIdFromEventId(taskId);
  const updatedEvents = calendar?.map((calEvent) => {
    if (plannerIdFromEventId(calEvent.id) === plannerId) {
      return { ...calEvent, title: title };
    }
    return calEvent;
  });

  if (updatedEvents) updateAll((prev) => prev, updatedEvents);

  updateAll(
    (prev) =>
      prev.map((item) => {
        if (item.id === plannerId) {
          return { ...item, title };
        }
        return item;
      }),
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    { label: historyMessages.item.rename(title) },
  );

  setTitle(title);
};

// Completion feedback is React-state-driven (the optimistic override tints the
// tile) — never write colors onto the DOM node here: an imperative
// backgroundColor is invisible to React and outlives the state it stood for.
export const handleClickCompleteTask = (
  event: TileEvent,
  isCompleted: boolean,
  setIsCompleted: React.Dispatch<React.SetStateAction<boolean>>,
  calendar: SimpleEvent[],
  updateAll: UpdateAllFn,
) => {
  if (!event) return;
  const restOptions = (label: string) =>
    [undefined, undefined, undefined, undefined, { label }] as const;

  // Split-task chunks complete per-chunk: the chunk's window is appended to
  // the row's completedSegments (completed minutes are derived by summing),
  // and un-completing a frozen segment removes that entry so its minutes
  // reschedule. The row itself auto-completes when the segments cover its
  // duration — no timestamps are stamped here.
  if (isChunkEventId(event.id) || isCompletedSegmentEventId(event.id)) {
    const plannerId = plannerIdFromEventId(event.id);
    const start = event.start;
    const end = event.end;
    if (!start || !end) return;

    if (isCompletedSegmentEventId(event.id)) {
      const segmentStart = segmentStartFromEventId(event.id);
      setIsCompleted(false);
      updateAll(
        (prev) =>
          prev.map((item) =>
            item.id === plannerId
              ? {
                  ...item,
                  completedSegments: serializeCompletedSegments(
                    parseCompletedSegments(item.completedSegments).filter(
                      (s) => s.start !== segmentStart,
                    ),
                  ),
                }
              : item,
          ),
        (prev) => prev.filter((e) => e.id !== event.id),
        ...restOptions(historyMessages.item.uncomplete(event.title)),
      );
    } else {
      // A chunk that hasn't started yet completes at now, its length preserved
      // (end = now, start = now - chunk length) — same "move it to now" rule a
      // regular dynamic task follows when completed ahead of its scheduled
      // slot. A chunk in progress credits only the elapsed time (floored to
      // five minutes) so the unspent remainder reschedules; a past chunk keeps
      // its actual window.
      const now = new Date();
      let segmentStart = start;
      let segmentEnd = end;
      if (now < start) {
        segmentEnd = now;
        segmentStart = new Date(
          now.getTime() - (end.getTime() - start.getTime()),
        );
      } else if (now <= end) {
        const minEnd = new Date(start.getTime() + 5 * 60 * 1000);
        segmentEnd = now > minEnd ? now : minEnd;
      }
      setIsCompleted(true);
      updateAll(
        (prev) =>
          prev.map((item) =>
            item.id === plannerId
              ? {
                  ...item,
                  completedSegments: serializeCompletedSegments([
                    ...parseCompletedSegments(item.completedSegments),
                    {
                      start: segmentStart.toISOString(),
                      end: segmentEnd.toISOString(),
                    },
                  ]),
                }
              : item,
          ),
        (prev) => prev.filter((e) => e.id !== event.id),
        ...restOptions(historyMessages.item.complete(event.title)),
      );
    }
    return;
  }

  if (isCompleted) {
    setIsCompleted(false);

    // Remove the event from the calendar and clear completed times
    // This allows it to be rescheduled by the calendar generator
    updateAll(
      (prev) =>
        prev.map((item) =>
          item.id === event.id
            ? { ...item, completedStartTime: null, completedEndTime: null }
            : item,
        ),
      (prev) => prev.filter((e) => e.id !== event.id),
      ...restOptions(historyMessages.item.uncomplete(event.title)),
    );
  } else {
    setIsCompleted(true);
    setTimeout(() => {
      const result = getPlannerAndCalendarForCompletedTask([], calendar, event);
      if (!result) return;
      // The completion is applied to the store's own array, never to a
      // component's read of it, so rows hidden from that read are kept.
      updateAll(
        (prev) =>
          getPlannerAndCalendarForCompletedTask(prev, [], event)
            ?.manuallyUpdatedTaskArray ?? prev,
        result.manuallyUpdatedCalendar,
        ...restOptions(historyMessages.item.complete(event.title)),
      );
    }, 500);
  }
};

export const handlePostponeTask = (
  event: Pick<TileEvent, "id">,
  calendar: SimpleEvent[],
  updateAll: UpdateAllFn,
) => {
  if (!calendar) return;
  // The count rides the same update that frees the slot, so one undo step
  // reverses both. The tile is removed from the live array, not from the
  // caller's snapshot, so answering several rows in a row cannot bring back a
  // tile removed a moment earlier.
  updateAll(
    (prev) => postponeItem(prev, plannerIdFromEventId(event.id)),
    (prev) => prev.filter((e) => e.id !== event.id),
  );
};

export const handleClickDelete = (
  event: TileEvent,
  calendar: SimpleEvent[],
  updateAll: UpdateAllFn,
  plannerType: string,
  setShowPopover?: React.Dispatch<React.SetStateAction<boolean>>,
) => {
  // No imperative styling here — a red backgroundColor written onto the node
  // is invisible to React and would survive an undo of the delete.
  const updatedCalendar = calendar?.filter((e) => e.id !== event?.id);

  // Chunk/segment tiles of a split task carry composite ids that match no
  // planner row — Delete means "delete the item", so resolve to the owning
  // row (deleting a single chunk would be a no-op: the regen re-derives it).
  const rowId = isSplitEventId(event.id)
    ? plannerIdFromEventId(event.id)
    : event.id;

  setTimeout(() => {
    if (plannerType === PlannerType.goal) {
      deleteGoal({
        updateAll,
        taskId: rowId,
        manuallyUpdatedCalendar: updatedCalendar,
      });
    } else {
      updateAll(
        (prev) => prev.filter((t) => t.id !== rowId),
        (prev) => prev.filter((t) => t.id !== event.id),
        undefined,
        undefined,
        undefined,
        undefined,
        { label: historyMessages.item.delete(event.title) },
      );
    }
  }, 500);

  if (setShowPopover) setShowPopover(false);
};

export const handleDoubleClick = (
  e: React.MouseEvent,
  elementRef: React.RefObject<HTMLDivElement | null>,
  setEventRect: React.Dispatch<React.SetStateAction<DOMRect | null>>,
  setShowPopover: React.Dispatch<React.SetStateAction<boolean>>,
) => {
  e.stopPropagation();

  if (elementRef.current) {
    setEventRect(elementRef.current.getBoundingClientRect());
    setShowPopover(true);
  }
};
