"use client";

import { useState, type DragEvent } from "react";

export type RowDropZone = "before" | "after";

// Transparent 1x1 GIF used as the drag image so the browser doesn't paint its
// default row screenshot; the dragging row's own dimmed styling signals the
// source.
export const TRANSPARENT_DRAG_IMAGE: HTMLImageElement | null = (() => {
  if (typeof document === "undefined") return null;
  const img = new Image();
  img.src =
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  return img;
})();

// Index at which the source row is inserted so it lands before or after the
// target, counted in the order with the source already removed (correct for
// both drag directions). Null when the source or target is not in the order.
export function rowInsertIndex(
  orderedIds: readonly string[],
  sourceId: string,
  targetId: string,
  zone: RowDropZone,
): number | null {
  if (sourceId === targetId || !orderedIds.includes(sourceId)) return null;
  const targetIdx = orderedIds
    .filter((id) => id !== sourceId)
    .indexOf(targetId);
  if (targetIdx === -1) return null;
  return zone === "before" ? targetIdx : targetIdx + 1;
}

// HTML5 drag-reorder for a list of rows. Each row spreads rowDragProps(id);
// a drop on a different row reports (sourceId, targetId, zone) where zone is
// the half of the target row the pointer was over.
export function useRowDragReorder({
  onMove,
}: {
  onMove: (sourceId: string, targetId: string, zone: RowDropZone) => void;
}) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<{
    id: string;
    zone: RowDropZone;
  } | null>(null);

  const endDrag = () => {
    setDraggedId(null);
    setDragOver(null);
  };

  const dropZoneFor = (id: string): RowDropZone | null =>
    dragOver?.id === id ? dragOver.zone : null;

  const rowDragProps = (id: string) => ({
    draggable: true as const,
    onDragStart: (e: DragEvent<HTMLElement>) => {
      e.dataTransfer.effectAllowed = "move";
      // Firefox needs data set or the drag won't start; the value is unused
      // (the source comes from draggedId state).
      e.dataTransfer.setData("text/plain", id);
      if (TRANSPARENT_DRAG_IMAGE) {
        e.dataTransfer.setDragImage(TRANSPARENT_DRAG_IMAGE, 0, 0);
      }
      setDraggedId(id);
    },
    onDragEnd: endDrag,
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!draggedId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (draggedId === id) {
        if (dragOver?.id === id) setDragOver(null);
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      const zone: RowDropZone =
        e.clientY - rect.top < rect.height / 2 ? "before" : "after";
      if (dragOver?.id !== id || dragOver.zone !== zone) {
        setDragOver({ id, zone });
      }
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      const next = e.relatedTarget as Node | null;
      if (next && e.currentTarget.contains(next)) return;
      if (dragOver?.id === id) setDragOver(null);
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      const sourceId = draggedId;
      const zone = dragOver?.zone;
      endDrag();
      if (sourceId && dragOver && zone && sourceId !== id) {
        onMove(sourceId, id, zone);
      }
    },
  });

  return { draggedId, dropZoneFor, rowDragProps };
}
