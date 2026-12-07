import React from "react";
import clsx from "clsx";
import { useDraggableContext } from "@/components/draggable/DraggableContext";
import {
  dragDisableWrap,
  dragDisableWrapDragged,
} from "@/components/tasks/lumenTasks.css";

export default function DragDisableListWrapper({
  children,
  taskId,
}: {
  children: React.ReactNode;
  taskId: string;
}) {
  const { currentlyClickedItem, displayDragBox } = useDraggableContext();
  const dragged =
    taskId === currentlyClickedItem?.taskId && displayDragBox;
  return (
    <div className={clsx(dragDisableWrap, dragged && dragDisableWrapDragged)}>
      {children}
    </div>
  );
}
