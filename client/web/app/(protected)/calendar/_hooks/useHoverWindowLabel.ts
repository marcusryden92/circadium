import { useCallback, useRef, useState } from "react";

interface HoverLabel {
  name: string;
  color: string | null;
}

// The header chip reflects the category window physically under the cursor,
// resolved by hit-testing the DOM stack rather than relying on each element's
// own mouseenter. A foreground tile no longer hides the background window it
// sits on; a travel tile still wins over a window it is painted on top of
// (elementsFromPoint returns topmost-first, and the tiles carry data-hover-*
// markers). Guarded by a serialized ref so a move that doesn't change the
// label never re-renders the page (the pointer moves continuously during
// drags).
export function useHoverWindowLabel() {
  const [hoveredCategory, setHoveredCategory] = useState<HoverLabel | null>(
    null,
  );
  const lastHoverKeyRef = useRef<string>("");
  const applyHoverLabel = useCallback((next: HoverLabel | null) => {
    const key = next ? `${next.name}\u0000${next.color ?? ""}` : "";
    if (key === lastHoverKeyRef.current) return;
    lastHoverKeyRef.current = key;
    setHoveredCategory(next);
  }, []);
  const handleCalendarPointerMove = useCallback(
    (e: React.MouseEvent) => {
      const stack = document.elementsFromPoint(e.clientX, e.clientY);
      let next: HoverLabel | null = null;
      for (const el of stack) {
        if (!(el instanceof HTMLElement)) continue;
        if (el.dataset.hoverTravel !== undefined) {
          next = { name: el.dataset.hoverName ?? "Travel", color: null };
          break;
        }
        if (el.dataset.hoverWindow !== undefined) {
          next = {
            name: el.dataset.hoverName ?? "",
            color: el.dataset.hoverColor || null,
          };
          break;
        }
      }
      applyHoverLabel(next);
    },
    [applyHoverLabel],
  );
  const handleCalendarPointerLeave = useCallback(
    () => applyHoverLabel(null),
    [applyHoverLabel],
  );
  return { hoveredCategory, handleCalendarPointerMove, handleCalendarPointerLeave };
}
