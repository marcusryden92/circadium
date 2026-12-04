"use client";

import { FloatingDragPill } from "@/components/draggable/FloatingDragPill";

// The subtasks DragBox visual, fed by the categories drag state instead of
// DraggableContext.
export default function CategoryDragBox({ label }: { label: string | null }) {
  return <FloatingDragPill label={label || null} visible={!!label} />;
}
