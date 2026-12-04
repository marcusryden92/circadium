"use client";

import type { Queue } from "@/types/prisma";
import {
  rowInsertIndex,
  useRowDragReorder,
} from "@/components/draggable/useRowDragReorder";
import {
  railRow,
  railRowActive,
  railRowLabel,
  railRowCount,
} from "./QueueRail.css";

type QueueRailProps = {
  queues: Queue[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onReorder: (queueId: string, toIndex: number) => void;
};

export function QueueRail({
  queues,
  selectedId,
  onSelect,
  onReorder,
}: QueueRailProps) {
  const { draggedId, dropZoneFor, rowDragProps } = useRowDragReorder({
    onMove: (sourceId, targetId, zone) => {
      const insertIdx = rowInsertIndex(
        queues.map((q) => q.id),
        sourceId,
        targetId,
        zone,
      );
      if (insertIdx !== null) onReorder(sourceId, insertIdx);
    },
  });

  return (
    <>
      {queues.map((queue) => {
        const dropZone = dropZoneFor(queue.id);
        return (
          <div
            key={queue.id}
            className={`${railRow} ${selectedId === queue.id ? railRowActive : ""}`}
            role="button"
            tabIndex={0}
            data-dragging={draggedId === queue.id || undefined}
            data-drag-over={dropZone ?? undefined}
            {...rowDragProps(queue.id)}
            onClick={() => onSelect(queue.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(queue.id);
              }
            }}
          >
            <span className={railRowLabel}>{queue.title || "Untitled"}</span>
            <span className={railRowCount}>{queue.members.length}</span>
          </div>
        );
      })}
    </>
  );
}
