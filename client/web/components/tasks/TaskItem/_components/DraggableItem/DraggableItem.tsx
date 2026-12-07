import React, { useRef, useCallback } from "react";
import { useDraggableContext } from "@/components/draggable/DraggableContext";
import { useCalendarActions } from "@/context/CalendarProvider";
import { useAllPlanner } from "@/hooks/useCalendarData";
import { moveToMiddle } from "@circadium/shared/domain/goal-handlers/moveItem";
import {
  draggable,
  draggableHover,
  draggableGrabbing,
  draggableDropTarget,
  draggableSelected,
  draggableDropped,
} from "@/components/tasks/lumenTasks.css";

export default function DraggableItem({
  children,
  taskId,
  parentId,
  className,
}: {
  children: React.ReactNode;
  taskId: string;
  parentId?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  // A move is computed and validated on every row and written back whole,
  // so it must see the rows the tree hides.
  const planner = useAllPlanner();
  const { updatePlannerArray } = useCalendarActions();

  const {
    currentlyHoveredItem,
    setCurrentlyHoveredItem,
    currentlyClickedItem,
    setCurrentlyClickedItem,
    displayDragBox,
    touchDropTarget,
    focusedTask,
    droppedTask,
    flashDroppedTask,
    moveGuard,
  } = useDraggableContext();

  const handleMouseEnter = useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation();
      setCurrentlyHoveredItem(taskId);
    },
    [taskId, setCurrentlyHoveredItem],
  );

  const handleMouseLeave = useCallback(() => {
    if (parentId) {
      const parentElement = document.getElementById(`draggable-${parentId}`);
      if (parentElement?.matches(":hover")) {
        setCurrentlyHoveredItem(parentId);
        return;
      }
    }
    setCurrentlyHoveredItem("");
  }, [parentId, setCurrentlyHoveredItem]);

  const handleMouseUp = useCallback(() => {
    if (
      !currentlyClickedItem ||
      !currentlyHoveredItem ||
      !planner ||
      !displayDragBox
    )
      return;

    const moved = moveToMiddle({
      planner,
      updatePlannerArray,
      currentlyClickedItem,
      currentlyHoveredItem,
      precedence: moveGuard,
    });
    if (moved) flashDroppedTask(currentlyClickedItem.taskId);

    setCurrentlyClickedItem(null);
    setCurrentlyHoveredItem(null);
  }, [
    currentlyClickedItem,
    currentlyHoveredItem,
    planner,
    updatePlannerArray,
    setCurrentlyClickedItem,
    setCurrentlyHoveredItem,
    flashDroppedTask,
    moveGuard,
  ]);

  const isGrabbing = !!currentlyClickedItem && displayDragBox;
  const isDropTarget =
    isGrabbing &&
    ((currentlyClickedItem?.taskId !== taskId &&
      currentlyHoveredItem === taskId &&
      currentlyClickedItem?.parentId !== taskId) ||
      (touchDropTarget?.kind === "nest" && touchDropTarget.taskId === taskId));

  const isSelected = focusedTask === taskId;
  const cls = [
    draggable,
    draggableHover,
    isGrabbing ? draggableGrabbing : "",
    isDropTarget ? draggableDropTarget : "",
    isSelected && !isGrabbing ? draggableSelected : "",
    droppedTask === taskId ? draggableDropped : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={ref}
      id={`draggable-${taskId}`}
      className={cls}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onMouseUp={handleMouseUp}
    >
      {children}
    </div>
  );
}
