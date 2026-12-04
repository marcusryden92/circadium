import React, { useEffect } from "react";
import { useDraggableContext } from "@/components/draggable/DraggableContext";
import { FloatingDragPill } from "@/components/draggable/FloatingDragPill";

export default function DragBox() {
  const { currentlyClickedItem, displayDragBox, setDisplayDragBox } =
    useDraggableContext();

  // The grip initiates the click; show the drag box immediately.
  useEffect(() => {
    setDisplayDragBox(!!currentlyClickedItem);
  }, [currentlyClickedItem, setDisplayDragBox]);

  return (
    <FloatingDragPill
      label={currentlyClickedItem ? currentlyClickedItem.taskTitle : null}
      visible={displayDragBox}
    />
  );
}
