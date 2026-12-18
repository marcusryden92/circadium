"use client";

import { useCallback } from "react";
import { usePointerGripDrag } from "@/components/draggable/_hooks/usePointerGripDrag";
import type { CategoryDropTarget } from "./CategoryTreeNode";

// The rail's one drag system, grip-initiated for mouse and touch alike (same
// shape as the subtasks list's useTouchDragReorder): the grip captures the
// pointer, hit-testing runs through document.elementFromPoint against the
// rows' data-category-id, and the drop feeds the page's existing performDrop
// path. Rows carry no HTML5 draggable — pointer events keep the cursor and
// the floating drag pill under our control. Folder semantics: a row is an
// "into" target, rail space outside any row is the "root" target (move to
// top level; skipped when the dragged category is already top-level).
export function useCategoryDrag({
  nodeId,
  isTopLevel,
  setDraggedId,
  setDragOver,
  onDrop,
}: {
  nodeId: string;
  isTopLevel: boolean;
  setDraggedId: (id: string | null) => void;
  setDragOver: (s: CategoryDropTarget | null) => void;
  onDrop: (sourceId: string, target: CategoryDropTarget) => void;
}) {
  const resolveTarget = useCallback(
    (x: number, y: number): CategoryDropTarget | null => {
      const el = document.elementFromPoint(x, y);
      const rowEl = el?.closest<HTMLElement>("[data-category-id]");
      if (rowEl) {
        return rowEl.dataset.categoryId !== nodeId
          ? { kind: "into", id: rowEl.dataset.categoryId as string }
          : null;
      }
      if (!isTopLevel && el?.closest("[data-category-root-zone]")) {
        return { kind: "root" };
      }
      return null;
    },
    [nodeId, isTopLevel],
  );

  return usePointerGripDrag<CategoryDropTarget>({
    acceptPointer: (e) => e.pointerType !== "mouse" || e.button === 0,
    // Canceling pointerdown suppresses the mousedown default action, so a
    // mouse drag doesn't paint a text selection across the rail.
    onPress: (e) => {
      if (e.pointerType === "mouse") e.preventDefault();
    },
    resolveTarget,
    sameTarget: (a, b) =>
      a.kind === b.kind && (a.kind !== "into" || a.id === (b as typeof a).id),
    onTargetChange: setDragOver,
    onStart: () => setDraggedId(nodeId),
    onEnd: () => {
      setDragOver(null);
      setDraggedId(null);
    },
    onDrop: (target) => onDrop(nodeId, target),
  });
}
