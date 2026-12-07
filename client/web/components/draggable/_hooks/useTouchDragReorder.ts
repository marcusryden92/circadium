"use client";

import { useCallback, useRef } from "react";

import { useCalendarActions } from "@/context/CalendarProvider";
import { useAllPlanner } from "@/hooks/useCalendarData";
import { usePlannerView } from "@/hooks/usePlannerView";
import { useDraggableContext } from "@/components/draggable/DraggableContext";
import { moveToEdge, moveToMiddle } from "@circadium/shared/domain/goal-handlers/moveItem";
import {
  resolveTouchDropTarget,
  TouchDropTarget,
} from "@/components/draggable/_utils/touchDropResolution";
import { usePointerGripDrag } from "@/components/draggable/_hooks/usePointerGripDrag";

interface UseTouchDragReorderProps {
  taskId: string;
  taskTitle: string;
  parentId: string | null;
  onDragStart: () => void;
}

// Touch counterpart to the mouse drag in TaskItem/DraggableItem/TaskDivider.
// Touch pointers are implicitly captured to the grip, so hover targets never
// fire; hit-testing runs through document.elementFromPoint instead, and the
// result feeds the same moveToEdge/moveToMiddle handlers as a mouse drop.
export function useTouchDragReorder({
  taskId,
  taskTitle,
  parentId,
  onDragStart,
}: UseTouchDragReorderProps) {
  const planner = usePlannerView();
  const { updatePlannerArray } = useCalendarActions();
  const {
    setCurrentlyClickedItem,
    setTouchDropTarget,
    flashDroppedTask,
    moveGuard,
  } = useDraggableContext();

  const plannerRef = useRef(planner);
  plannerRef.current = planner;
  // Drop resolution follows the rendered rows; the move itself is computed,
  // validated and written on every row so hidden ones survive it.
  const allPlanner = useAllPlanner();
  const allPlannerRef = useRef(allPlanner);
  allPlannerRef.current = allPlanner;

  const resolveTarget = useCallback(
    (x: number, y: number): TouchDropTarget => {
      const el = document.elementFromPoint(x, y);

      const divider = el?.closest<HTMLElement>("[data-divider-target]");
      if (divider) {
        return {
          taskId: divider.dataset.dividerTarget as string,
          kind: divider.dataset.dividerLocation === "bottom" ? "bottom" : "top",
        };
      }
      const rowEl = el?.closest<HTMLElement>('[id^="draggable-"]');
      if (!rowEl) return null;
      const rect = rowEl.getBoundingClientRect();
      // The nested list wrapper is the row's next sibling; a collapsed
      // subtree animates to height 0, so offsetHeight doubles as the
      // expansion check.
      const listWrapper = rowEl.nextElementSibling as HTMLElement | null;
      return resolveTouchDropTarget({
        planner: plannerRef.current,
        draggedId: taskId,
        draggedParentId: parentId,
        rowTaskId: rowEl.id.slice("draggable-".length),
        rowTop: rect.top,
        rowHeight: rect.height,
        clientY: y,
        childrenExpanded: !!listWrapper && listWrapper.offsetHeight > 0,
      });
    },
    [taskId, parentId],
  );

  return usePointerGripDrag<NonNullable<TouchDropTarget>>({
    acceptPointer: (e) => e.pointerType === "touch",
    resolveTarget,
    sameTarget: (a, b) => a.taskId === b.taskId && a.kind === b.kind,
    onTargetChange: setTouchDropTarget,
    onStart: () => {
      onDragStart();
      setCurrentlyClickedItem({
        taskId,
        taskTitle,
        parentId: parentId || "",
      });
    },
    onEnd: () => {
      setTouchDropTarget(null);
      setCurrentlyClickedItem(null);
    },
    onDrop: (target) => {
      const clickedItem = { taskId, taskTitle };
      const moved =
        target.kind === "nest"
          ? moveToMiddle({
              planner: allPlannerRef.current,
              updatePlannerArray,
              currentlyClickedItem: clickedItem,
              currentlyHoveredItem: target.taskId,
              precedence: moveGuard,
            })
          : moveToEdge({
              planner: allPlannerRef.current,
              updatePlannerArray,
              currentlyClickedItem: clickedItem,
              targetId: target.taskId,
              mouseLocationInItem: target.kind,
              precedence: moveGuard,
            });
      if (moved) flashDroppedTask(taskId);
    },
  });
}
