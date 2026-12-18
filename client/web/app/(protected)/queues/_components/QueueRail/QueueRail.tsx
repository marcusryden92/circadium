"use client";

import clsx from "clsx";
import type { Queue } from "@/types/prisma";
import { activateOnEnterOrSpace } from "@/utils/keyboard";
import {
  rowInsertIndex,
  useRowDragReorder,
} from "@/components/draggable/_hooks/useRowDragReorder";
import {
  railRow,
  railRowActive,
  railRowLabel,
  railRowCount,
} from "./QueueRail.css";

type QueueRailProps = {
  queues: Queue[];
  selectedId: string | null;
  // Members the queue's list shows, by queue id.
  memberCounts: Map<string, number>;
  onSelect: (id: string) => void;
  onReorder: (queueId: string, toIndex: number) => void;
};

export function QueueRail({
  queues,
  selectedId,
  memberCounts,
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
            className={clsx(railRow, selectedId === queue.id && railRowActive)}
            role="button"
            tabIndex={0}
            data-dragging={draggedId === queue.id || undefined}
            data-drag-over={dropZone ?? undefined}
            {...rowDragProps(queue.id)}
            onClick={() => onSelect(queue.id)}
            onKeyDown={activateOnEnterOrSpace(() => onSelect(queue.id))}
          >
            <span className={railRowLabel}>{queue.title || "Untitled"}</span>
            <span className={railRowCount}>
              {memberCounts.get(queue.id) ?? 0}
            </span>
          </div>
        );
      })}
    </>
  );
}
